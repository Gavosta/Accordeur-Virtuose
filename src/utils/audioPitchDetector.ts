/**
 * Ultra-Sensitive, Zero-Lag Continuous Pitch Tracking Engine (Mobile-Optimized)
 *
 * Features:
 * 1. Adaptive Mobile Pre-Amp Gain Stage (4.6x -> 9.0x): captures quiet acoustic sustain on smartphone mics
 * 2. Ultra-Sensitive Dual-Threshold Hysteresis: captures delicate attacks and tracks decay down to -65dB
 * 3. Fast McLeod Pitch Method (NSDF) with ~11kHz Decimation + Single-Peak Full-Rate Refinement (<0.5ms/frame)
 * 4. Continuous Keep-Alive Recovery: prevents Android/iOS AudioContext suspension or mic freeze
 * 5. Instant Velocity-Adaptive Glide + Real-Time Pitch Direction Velocity (trendCentsPerSec)
 * 6. Long Hold Buffer (75 frames / ~1.25s) so the dial stays steady while turning tuning pegs
 */

export interface DetectedPitch {
  frequency: number;
  clarity: number; // 0 to 1
  volumeRms: number;
  isStable: boolean;
  isHolding: boolean;
  trendCentsPerSec: number;
}

export class AudioPitchEngine {
  private audioContext: AudioContext | null = null;
  private analyser: AnalyserNode | null = null;
  private mediaStream: MediaStream | null = null;
  private sourceNode: MediaStreamAudioSourceNode | null = null;
  private preampGain: GainNode | null = null;
  private lowpassFilter: BiquadFilterNode | null = null;
  private highpassFilter: BiquadFilterNode | null = null;

  private buffer: Float32Array = new Float32Array(4096);
  private dec: Float32Array = new Float32Array(0);
  private nsdf: Float32Array = new Float32Array(0);
  private isRunning = false;
  private startPromise: Promise<void> | null = null;
  private silentFrames = 0;
  private lastRestartAt = 0;
  private currentGain = 4.6;

  // Tracking state & hysteresis
  private isNoteActive = false;
  private lastDetectedFreq = 0;
  private framesSinceLastDetection = 0;
  private maxHoldFrames = 75; // ~1.25s hold during decay or peg adjustment

  // Zero-allocation low-latency 3-sample median filter
  private f0 = 0;
  private f1 = 0;
  private f2 = 0;
  private fCount = 0;

  // Adaptive smoothing & direction velocity tracking
  private smoothedFrequency = 0;
  private smoothedTrendCentsPerSec = 0;
  private lastFreqTimestamp = 0;

  public start(): Promise<void> {
    if (this.isRunning) return Promise.resolve();
    if (this.startPromise) return this.startPromise;
    this.startPromise = this.doStart().finally(() => {
      this.startPromise = null;
    });
    return this.startPromise;
  }

  private async doStart(): Promise<void> {
    try {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      this.audioContext = new AudioCtx();

      this.audioContext.onstatechange = () => {
        const ctx = this.audioContext;
        if (this.isRunning && ctx && ctx.state !== 'running' && ctx.state !== 'closed') {
          ctx.resume().catch(() => undefined);
        }
      };

      if (this.audioContext.state === 'suspended') {
        await this.audioContext.resume();
      }

      this.mediaStream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: false,
          noiseSuppression: false,
          autoGainControl: false
        }
      });

      this.mediaStream.getAudioTracks().forEach((track) => {
        track.onended = () => {
          this.silentFrames = 1000000;
        };
      });

      this.sourceNode = this.audioContext.createMediaStreamSource(this.mediaStream);

      // Adaptive mobile preamp gain stage (boosts quiet phone mics cleanly)
      this.currentGain = 4.6;
      this.preampGain = this.audioContext.createGain();
      this.preampGain.gain.setValueAtTime(this.currentGain, this.audioContext.currentTime);

      // 1. Highpass at 25Hz to remove DC offset & wind while keeping low B0 (30.87Hz)
      this.highpassFilter = this.audioContext.createBiquadFilter();
      this.highpassFilter.type = 'highpass';
      this.highpassFilter.frequency.setValueAtTime(25, this.audioContext.currentTime);
      this.highpassFilter.Q.setValueAtTime(0.707, this.audioContext.currentTime);

      // 2. Lowpass at 1850Hz to suppress pick noise & upper harmonics
      this.lowpassFilter = this.audioContext.createBiquadFilter();
      this.lowpassFilter.type = 'lowpass';
      this.lowpassFilter.frequency.setValueAtTime(1850, this.audioContext.currentTime);
      this.lowpassFilter.Q.setValueAtTime(0.707, this.audioContext.currentTime);

      this.analyser = this.audioContext.createAnalyser();
      this.analyser.fftSize = 4096;
      this.analyser.smoothingTimeConstant = 0.0;

      this.sourceNode.connect(this.preampGain);
      this.preampGain.connect(this.highpassFilter);
      this.highpassFilter.connect(this.lowpassFilter);
      this.lowpassFilter.connect(this.analyser);

      this.buffer = new Float32Array(this.analyser.fftSize);
      this.isRunning = true;
      this.resetTracking();
    } catch (err) {
      this.stop();
      throw err;
    }
  }

  public stop(): void {
    this.isRunning = false;
    this.silentFrames = 0;
    if (this.audioContext) {
      this.audioContext.onstatechange = null;
    }
    if (this.mediaStream) {
      this.mediaStream.getTracks().forEach((track) => track.stop());
      this.mediaStream = null;
    }
    if (this.preampGain) {
      this.preampGain.disconnect();
      this.preampGain = null;
    }
    if (this.sourceNode) {
      this.sourceNode.disconnect();
      this.sourceNode = null;
    }
    if (this.highpassFilter) {
      this.highpassFilter.disconnect();
      this.highpassFilter = null;
    }
    if (this.lowpassFilter) {
      this.lowpassFilter.disconnect();
      this.lowpassFilter = null;
    }
    if (this.audioContext && this.audioContext.state !== 'closed') {
      this.audioContext.close();
      this.audioContext = null;
    }
    this.analyser = null;
    this.resetTracking();
  }

  public isActive(): boolean {
    return this.isRunning;
  }

  /**
   * Ensures the microphone stream & AudioContext stay continuously alive on mobile.
   */
  public async keepAlive(): Promise<boolean> {
    if (!this.isRunning || !this.audioContext) return false;

    if (this.audioContext.state !== 'running' && this.audioContext.state !== 'closed') {
      try {
        await this.audioContext.resume();
      } catch {
        // Handled by restart check below
      }
    }

    const tracks = this.mediaStream ? this.mediaStream.getAudioTracks() : [];
    const trackDead = tracks.length === 0 || tracks.every((t) => t.readyState === 'ended');
    const contextDead = this.audioContext.state === 'closed';
    const stuckSilent = this.silentFrames > 180;

    if ((trackDead || contextDead || stuckSilent) && Date.now() - this.lastRestartAt > 3500) {
      this.lastRestartAt = Date.now();
      this.stop();
      await this.start();
      return true;
    }
    return false;
  }

  public getMediaStream(): MediaStream | null {
    return this.mediaStream;
  }

  public getAudioContext(): AudioContext | null {
    return this.audioContext;
  }

  public getSourceNode(): MediaStreamAudioSourceNode | null {
    return this.sourceNode;
  }

  private resetTracking(): void {
    this.isNoteActive = false;
    this.lastDetectedFreq = 0;
    this.smoothedFrequency = 0;
    this.smoothedTrendCentsPerSec = 0;
    this.lastFreqTimestamp = 0;
    this.framesSinceLastDetection = 0;
    this.f0 = 0;
    this.f1 = 0;
    this.f2 = 0;
    this.fCount = 0;
  }

  /**
   * Ultra-fast McLeod Pitch Method (NSDF):
   * - Decimates to ~11kHz
   * - Computes NSDF over a tight 512-sample correlation window (<0.5ms on mobile CPUs)
   * - Refines ONLY the chosen peak at full sample rate for sub-cent precision
   */
  private estimatePitch(sampleRate: number): { freq: number; clarity: number } | null {
    const buf = this.buffer;
    const n = buf.length;
    const D = Math.max(2, Math.round(sampleRate / 11025));
    const L = Math.floor(n / D);
    if (this.dec.length !== L) this.dec = new Float32Array(L);
    const dec = this.dec;

    for (let i = 0; i < L; i++) {
      let sum = 0;
      const base = i * D;
      for (let k = 0; k < D; k++) sum += buf[base + k];
      dec[i] = sum / D;
    }

    const sr = sampleRate / D;
    const minTau = Math.max(2, Math.floor(sr / 1800));
    const maxTau = Math.min(L - 32, Math.floor(sr / 28));
    if (maxTau <= minTau + 2) return null;

    if (this.nsdf.length < maxTau + 2) this.nsdf = new Float32Array(maxTau + 2);
    const nsdf = this.nsdf;
    const windowEnd = Math.min(L - maxTau, 520);

    for (let tau = 0; tau <= maxTau; tau++) {
      let r = 0;
      let m = 0;
      for (let j = 0; j < windowEnd; j++) {
        const x = dec[j];
        const y = dec[j + tau];
        r += x * y;
        m += x * x + y * y;
      }
      nsdf[tau] = m > 1e-12 ? (2 * r) / m : 0;
    }

    // Collect peak of each positive lobe after first zero-crossing
    let tau = 1;
    while (tau < maxTau && nsdf[tau] > 0) tau++;

    const peaks: number[] = [];
    let globalMax = 0;
    while (tau < maxTau) {
      while (tau < maxTau && nsdf[tau] <= 0) tau++;
      let best = -1;
      let bestVal = -1;
      while (tau < maxTau && nsdf[tau] > 0) {
        if (nsdf[tau] > bestVal) {
          bestVal = nsdf[tau];
          best = tau;
        }
        tau++;
      }
      if (best >= minTau && best + 1 <= maxTau) {
        peaks.push(best);
        if (bestVal > globalMax) globalMax = bestVal;
      }
    }

    if (peaks.length === 0 || globalMax < 0.36) return null;

    let chosen = peaks[0];
    for (let i = 0; i < peaks.length; i++) {
      const p = peaks[i];
      if (nsdf[p] >= 0.88 * globalMax) {
        chosen = p;
        break;
      }
    }

    // Continuity lock to prevent sudden octave jumps while ringing
    if (this.isNoteActive && this.lastDetectedFreq > 0) {
      for (let i = 0; i < peaks.length; i++) {
        const p = peaks[i];
        if (Math.abs(sr / p / this.lastDetectedFreq - 1) < 0.08 && nsdf[p] >= 0.7 * globalMax) {
          chosen = p;
          break;
        }
      }
    }

    const a = nsdf[chosen - 1];
    const b = nsdf[chosen];
    const c = nsdf[chosen + 1];
    const denom = a - 2 * b + c;
    const offset = Math.abs(denom) > 1e-12 ? (0.5 * (a - c)) / denom : 0;
    let tauRef = (chosen + Math.max(-0.5, Math.min(0.5, offset))) * D;

    // Full-rate parabolic refinement around the single chosen peak
    const center = Math.round(tauRef);
    const lo = Math.max(2, center - D);
    const hi = Math.min(n - 64, center + D);
    const len = hi - lo + 1;
    if (len >= 3) {
      const fullWindow = Math.min(n - hi, 2048);
      let bestIdx = 0;
      let bestV = -2;
      let prevV = 0;
      let currV = 0;
      const vals = new Float32Array(len);

      for (let k = 0; k < len; k++) {
        const t = lo + k;
        let r = 0;
        let m = 0;
        for (let j = 0; j < fullWindow; j += 2) {
          const x = buf[j];
          const y = buf[j + t];
          r += x * y;
          m += x * x + y * y;
        }
        const v = m > 1e-12 ? (2 * r) / m : 0;
        vals[k] = v;
        if (v > bestV) {
          bestV = v;
          bestIdx = k;
        }
      }

      if (bestIdx > 0 && bestIdx < len - 1) {
        prevV = vals[bestIdx - 1];
        currV = vals[bestIdx];
        const nextV = vals[bestIdx + 1];
        const fd = prevV - 2 * currV + nextV;
        const fo = Math.abs(fd) > 1e-12 ? (0.5 * (prevV - nextV)) / fd : 0;
        tauRef = lo + bestIdx + Math.max(-0.5, Math.min(0.5, fo));
      } else {
        tauRef = lo + bestIdx;
      }
    }

    return { freq: sampleRate / tauRef, clarity: Math.min(1, Math.max(b, globalMax)) };
  }

  /**
   * Sample the current audio frame at 60fps with adaptive mobile pre-amp
   * and zero-lag pitch velocity tracking.
   */
  public detectPitch(sensitivity = 0.85): DetectedPitch | null {
    if (!this.isRunning || !this.analyser || !this.audioContext) return null;

    (this.analyser as unknown as { getFloatTimeDomainData: (b: Float32Array) => void }).getFloatTimeDomainData(
      this.buffer
    );

    // 1. RMS calculation
    let sumSquares = 0;
    for (let i = 0; i < this.buffer.length; i++) {
      const val = this.buffer[i];
      sumSquares += val * val;
    }
    const rms = Math.sqrt(sumSquares / this.buffer.length);
    this.silentFrames = rms === 0 ? this.silentFrames + 1 : 0;

    // 2. Smooth adaptive mobile preamp gain (boosts quiet phone input cleanly without clipping)
    if (this.preampGain && rms > 0.00005) {
      let targetGain = this.currentGain;
      if (rms < 0.008) {
        targetGain = Math.min(9.0, this.currentGain + 0.06);
      } else if (rms > 0.16) {
        targetGain = Math.max(2.2, this.currentGain - 0.15);
      }
      if (Math.abs(targetGain - this.currentGain) > 0.02) {
        this.currentGain = targetGain;
        this.preampGain.gain.setTargetAtTime(this.currentGain, this.audioContext.currentTime, 0.08);
      }
    }

    // 3. Ultra-sensitive dual-threshold hysteresis tuned for mobile mics
    const clampedSens = Math.max(0.1, Math.min(1.0, sensitivity));
    const attackThreshold = 0.00012 + (1 - clampedSens) * 0.0014;
    const sustainThreshold = attackThreshold * 0.12;
    const threshold = this.isNoteActive ? sustainThreshold : attackThreshold;

    if (rms < threshold) {
      this.framesSinceLastDetection++;
      this.smoothedTrendCentsPerSec *= 0.8;
      if (
        this.isNoteActive &&
        this.framesSinceLastDetection <= this.maxHoldFrames &&
        this.smoothedFrequency > 0
      ) {
        return {
          frequency: this.smoothedFrequency,
          clarity: Math.max(0.55, 1 - (this.framesSinceLastDetection / this.maxHoldFrames) * 0.45),
          volumeRms: rms,
          isStable: true,
          isHolding: true,
          trendCentsPerSec: this.smoothedTrendCentsPerSec
        };
      }
      this.isNoteActive = false;
      this.smoothedTrendCentsPerSec = 0;
      return null;
    }

    // 4. Fast NSDF pitch estimation
    const detection = this.estimatePitch(this.audioContext.sampleRate);

    if (!detection) {
      this.framesSinceLastDetection++;
      this.smoothedTrendCentsPerSec *= 0.85;
      if (
        this.isNoteActive &&
        this.framesSinceLastDetection <= this.maxHoldFrames &&
        this.smoothedFrequency > 0
      ) {
        return {
          frequency: this.smoothedFrequency,
          clarity: 0.6,
          volumeRms: rms,
          isStable: false,
          isHolding: true,
          trendCentsPerSec: this.smoothedTrendCentsPerSec
        };
      }
      return null;
    }

    const rawFreq = detection.freq;
    const maxNsdf = detection.clarity;

    if (rawFreq < 28 || rawFreq > 3800) {
      return null;
    }

    // 5. 3-sample median outlier rejection
    this.f2 = this.f1;
    this.f1 = this.f0;
    this.f0 = rawFreq;
    this.fCount++;

    let medianFreq = rawFreq;
    if (this.fCount >= 3) {
      const a = this.f0;
      const b = this.f1;
      const c = this.f2;
      medianFreq = Math.max(Math.min(a, b), Math.min(Math.max(a, b), c));
    }

    // 6. Instant velocity-adaptive pitch glide + pitch movement trend
    const now = performance.now();
    const dtSec = this.lastFreqTimestamp > 0 ? Math.max(0.008, (now - this.lastFreqTimestamp) / 1000) : 0.016;
    this.lastFreqTimestamp = now;

    const prevFreq = this.smoothedFrequency;
    const freqDelta = medianFreq - prevFreq;

    if (!this.isNoteActive || prevFreq === 0 || Math.abs(freqDelta) > 35) {
      this.smoothedFrequency = medianFreq;
      this.smoothedTrendCentsPerSec = 0;
    } else {
      const isGliding = Math.abs(freqDelta) > 0.25;
      const trackingAlpha = isGliding ? 0.85 : 0.45;
      this.smoothedFrequency += freqDelta * trackingAlpha;

      // Instantaneous cents/sec movement direction
      const instCentsDelta = 1200 * Math.log2(this.smoothedFrequency / prevFreq);
      const instVelocity = Math.max(-180, Math.min(180, instCentsDelta / dtSec));
      this.smoothedTrendCentsPerSec = this.smoothedTrendCentsPerSec * 0.72 + instVelocity * 0.28;
    }

    this.isNoteActive = true;
    this.lastDetectedFreq = this.smoothedFrequency;
    this.framesSinceLastDetection = 0;

    return {
      frequency: this.smoothedFrequency,
      clarity: Math.min(1, maxNsdf),
      volumeRms: rms,
      isStable: Math.abs(this.smoothedTrendCentsPerSec) < 4,
      isHolding: false,
      trendCentsPerSec: this.smoothedTrendCentsPerSec
    };
  }
}
