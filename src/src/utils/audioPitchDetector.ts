/**
 * Ultra-Sensitive, High-Precision Continuous Pitch Tracking Engine
 * 
 * Features:
 * 1. Pre-Amp Gain Stage: boosts quiet acoustic string sustain before analysis
 * 2. Ultra-Sensitive Dual-Threshold Hysteresis: captures delicate acoustic attacks and tracks down to deep acoustic decay (-55dB)
 * 3. Fast Normalized Square Difference Function (NSDF) with Sub-Cent Parabolic Interpolation
 * 4. Instant Pitch-Glide Tracking: follows machine-head/peg adjustments with zero lag
 * 5. Low-Latency 3-Sample Median Outlier Rejection: strips nut friction clicks and pick scratches in 16ms
 * 6. Visual Note Hold Buffer: keeps continuous 60fps tracking during peg adjustments
 */

export interface DetectedPitch {
  frequency: number;
  clarity: number; // 0 to 1
  volumeRms: number;
  isStable: boolean;
}

export class AudioPitchEngine {
  private audioContext: AudioContext | null = null;
  private analyser: AnalyserNode | null = null;
  private mediaStream: MediaStream | null = null;
  private sourceNode: MediaStreamAudioSourceNode | null = null;
  private preampGain: GainNode | null = null;
  private lowpassFilter: BiquadFilterNode | null = null;
  private highpassFilter: BiquadFilterNode | null = null;
  
  private buffer: Float32Array = new Float32Array(2048);
  private isRunning = false;
  private startPromise: Promise<void> | null = null;
  private silentFrames = 0; // consecutive frames where the mic delivers pure digital silence
  private lastRestartAt = 0;
  
  // Tracking state & hysteresis
  private isNoteActive = false;
  private lastDetectedFreq = 0;
  private framesSinceLastDetection = 0;
  private maxHoldFrames = 28; // ~460ms hold during acoustic decay or peg adjustment
  
  // Zero-allocation low-latency 3-sample median filter
  private f0 = 0;
  private f1 = 0;
  private f2 = 0;
  private fCount = 0;

  // Adaptive smoothing & velocity tracking
  private smoothedFrequency = 0;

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
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      this.audioContext = new AudioCtx();

      // Android / iOS can suspend or "interrupt" the audio context (screen lock, call, app switch).
      // Resume it automatically so listening never stays frozen.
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

      this.mediaStream.getAudioTracks().forEach(track => {
        track.onended = () => {
          // Microphone was taken away (another app, device change): restart on next keep-alive check
          this.silentFrames = 1000000;
        };
      });

      this.sourceNode = this.audioContext.createMediaStreamSource(this.mediaStream);

      // Pre-amp gain stage: boosts subtle acoustic vibrations for sensitive listening
      this.preampGain = this.audioContext.createGain();
      this.preampGain.gain.setValueAtTime(2.4, this.audioContext.currentTime);

      // 1. Highpass filter at 26Hz to cut DC rumble and wind while preserving low B0 on 5-string bass (~30.8Hz)
      this.highpassFilter = this.audioContext.createBiquadFilter();
      this.highpassFilter.type = 'highpass';
      this.highpassFilter.frequency.setValueAtTime(26, this.audioContext.currentTime);
      this.highpassFilter.Q.setValueAtTime(0.707, this.audioContext.currentTime);

      // 2. Lowpass filter at 1700Hz to remove harsh metallic harmonics and isolate fundamental
      this.lowpassFilter = this.audioContext.createBiquadFilter();
      this.lowpassFilter.type = 'lowpass';
      this.lowpassFilter.frequency.setValueAtTime(1700, this.audioContext.currentTime);
      this.lowpassFilter.Q.setValueAtTime(0.707, this.audioContext.currentTime);

      this.analyser = this.audioContext.createAnalyser();
      this.analyser.fftSize = 2048; // 46ms at 44.1kHz, perfect balance of low-latency and bass resolution
      this.analyser.smoothingTimeConstant = 0.02;

      // Audio Graph: Source -> Preamp -> Highpass -> Lowpass -> Analyser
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
      this.mediaStream.getTracks().forEach(track => track.stop());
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
   * Called regularly by the app while the tuner is on. Makes sure the microphone
   * keeps delivering audio: resumes a suspended context and restarts the whole
   * engine if the microphone stream died or has been silent for several seconds.
   * Returns true if the engine had to be restarted.
   */
  public async keepAlive(): Promise<boolean> {
    if (!this.isRunning || !this.audioContext) return false;

    if (this.audioContext.state !== 'running' && this.audioContext.state !== 'closed') {
      try {
        await this.audioContext.resume();
      } catch {
        // handled below by the restart logic
      }
    }

    const tracks = this.mediaStream ? this.mediaStream.getAudioTracks() : [];
    const trackDead = tracks.length === 0 || tracks.every(t => t.readyState === 'ended');
    const contextDead = this.audioContext.state === 'closed';
    const stuckSilent = this.silentFrames > 120; // ~4 s of exact digital silence

    if ((trackDead || contextDead || stuckSilent) && Date.now() - this.lastRestartAt > 4000) {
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
    this.framesSinceLastDetection = 0;
    this.f0 = 0;
    this.f1 = 0;
    this.f2 = 0;
    this.fCount = 0;
  }

  /**
   * Sample the current audio frame and detect fundamental frequency.
   * Continuous, ultra-sensitive tracking during machine-head tuning adjustments.
   */
  public detectPitch(sensitivity = 0.6): DetectedPitch | null {
    if (!this.isRunning || !this.analyser || !this.audioContext) return null;

    (this.analyser as unknown as { getFloatTimeDomainData: (b: Float32Array) => void }).getFloatTimeDomainData(this.buffer);

    // 1. Calculate RMS volume
    let sumSquares = 0;
    for (let i = 0; i < this.buffer.length; i++) {
      const val = this.buffer[i];
      sumSquares += val * val;
    }
    const rms = Math.sqrt(sumSquares / this.buffer.length);
    this.silentFrames = rms === 0 ? this.silentFrames + 1 : 0;

    // 2. Ultra-Sensitive Dual-Threshold Hysteresis:
    // User sensitivity slider (0.1 to 1.0)
    // Attack threshold (to trigger from silence)
    const attackThreshold = 0.0006 + (1 - sensitivity) * 0.006;
    // Sustain threshold (much lower, keeps tracking ringing note down to -55dB)
    const sustainThreshold = attackThreshold * 0.18;

    const threshold = this.isNoteActive ? sustainThreshold : attackThreshold;

    if (rms < threshold) {
      this.framesSinceLastDetection++;
      // If we recently had a valid note, hold it to prevent visual needle snapping
      if (this.isNoteActive && this.framesSinceLastDetection <= this.maxHoldFrames && this.smoothedFrequency > 0) {
        return {
          frequency: this.smoothedFrequency,
          clarity: Math.max(0.6, 1 - (this.framesSinceLastDetection / this.maxHoldFrames) * 0.4),
          volumeRms: rms,
          isStable: true
        };
      }
      this.isNoteActive = false;
      return null;
    }

    // 3. Fast Normalized Square Difference Function (NSDF)
    const sampleRate = this.audioContext.sampleRate;
    const bufferLen = this.buffer.length;
    const windowSize = Math.floor(bufferLen / 2); // 1024 samples

    // Min & max periods for musical instruments (28 Hz to 3500 Hz)
    const minTau = Math.max(4, Math.floor(sampleRate / 3500));
    const maxTau = Math.min(windowSize - 1, Math.floor(sampleRate / 28));

    // Calculate energy term for lag 0
    let m0 = 0;
    for (let i = 0; i < windowSize; i++) {
      m0 += this.buffer[i] * this.buffer[i];
    }

    // Fast search for candidate period
    let bestTau = -1;
    let maxNsdf = -1;
    let inPosSlope = false;
    let prevVal = 0;
    const clarityCutoff = 0.52; // sensitive cutoff for soft acoustic notes

    for (let tau = minTau; tau < maxTau; tau++) {
      // Cross-correlation at lag tau with 2x stride for high speed
      let rTau = 0;
      for (let i = 0; i < windowSize; i += 2) {
        rTau += this.buffer[i] * this.buffer[i + tau];
      }
      rTau *= 2; // compensate for stride

      const nsdf = (2 * rTau) / (m0 + m0 + 1e-9);

      // Detect peak (zero-crossing from positive to negative derivative)
      if (nsdf > prevVal) {
        inPosSlope = true;
      } else if (inPosSlope && prevVal > clarityCutoff) {
        const candidateTau = tau - 1;

        // Sub-harmonic sanity check: if note is already active, favor continuous pitch
        if (this.isNoteActive && this.lastDetectedFreq > 0) {
          const candidateFreq = sampleRate / candidateTau;
          const ratio = candidateFreq / this.lastDetectedFreq;
          if (Math.abs(ratio - 1.0) < 0.16) {
            bestTau = candidateTau;
            maxNsdf = prevVal;
            break;
          }
        }

        if (prevVal > maxNsdf) {
          maxNsdf = prevVal;
          bestTau = candidateTau;
          if (maxNsdf > 0.86) {
            break;
          }
        }
        inPosSlope = false;
      }
      prevVal = nsdf;
    }

    if (bestTau === -1 || maxNsdf < 0.45) {
      this.framesSinceLastDetection++;
      if (this.isNoteActive && this.framesSinceLastDetection <= this.maxHoldFrames && this.smoothedFrequency > 0) {
        return {
          frequency: this.smoothedFrequency,
          clarity: 0.65,
          volumeRms: rms,
          isStable: false
        };
      }
      return null;
    }

    // 4. Sub-Cent Parabolic Interpolation around the peak
    let alphaCorr = 0;
    let betaCorr = 0;
    let gammaCorr = 0;

    for (let i = 0; i < windowSize; i++) {
      alphaCorr += this.buffer[i] * this.buffer[i + bestTau - 1];
      betaCorr += this.buffer[i] * this.buffer[i + bestTau];
      gammaCorr += this.buffer[i] * this.buffer[i + bestTau + 1];
    }

    const denom = 2 * (2 * betaCorr - alphaCorr - gammaCorr);
    let delta = 0;
    if (Math.abs(denom) > 1e-9) {
      delta = (alphaCorr - gammaCorr) / denom;
    }
    const refinedTau = bestTau + Math.max(-0.5, Math.min(0.5, delta));
    const rawFreq = sampleRate / refinedTau;

    // Validate frequency range
    if (rawFreq < 28 || rawFreq > 3800) {
      return null;
    }

    // 5. Zero-allocation 3-sample median filter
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

    // 6. Instant Velocity-Adaptive Pitch Glide Tracking
    // When turning a machine head/peg, follow immediately with alpha=0.85
    const freqDelta = medianFreq - this.smoothedFrequency;

    if (!this.isNoteActive || this.smoothedFrequency === 0 || Math.abs(freqDelta) > 35) {
      // New note: lock immediately
      this.smoothedFrequency = medianFreq;
    } else {
      // User is adjusting peg: ultra-responsive tracking with zero lag
      const isGliding = Math.abs(freqDelta) > 0.35;
      const trackingAlpha = isGliding ? 0.85 : 0.34;
      this.smoothedFrequency += freqDelta * trackingAlpha;
    }

    this.isNoteActive = true;
    this.lastDetectedFreq = this.smoothedFrequency;
    this.framesSinceLastDetection = 0;

    return {
      frequency: this.smoothedFrequency,
      clarity: Math.min(1, maxNsdf),
      volumeRms: rms,
      isStable: Math.abs(freqDelta) < 0.4
    };
  }
}
