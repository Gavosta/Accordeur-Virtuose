/**
 * High-Precision Web Audio Metronome Engine
 * 
 * Features:
 * 1. Lookahead Web Audio scheduler based on audioContext.currentTime (zero drift)
 * 2. Accent on beat 1
 * 3. 4 Realistic click sound models: Woodblock, Mechanical, Digital Studio, Drumsticks
 * 4. Subdivisions: Quarter, Eighths, Triplets, Sixteenths
 * 5. Visual beat callback synchronized with audio
 */

export type MetronomeSound = 'wood' | 'mechanical' | 'digital' | 'drumsticks';
export type Subdivision = 1 | 2 | 3 | 4; // 1 = quarter, 2 = eighths, 3 = triplets, 4 = sixteenths

export interface MetronomeState {
  isPlaying: boolean;
  bpm: number;
  beatsPerMeasure: number; // e.g. 4 for 4/4, 3 for 3/4
  beatUnit: number; // e.g. 4 for 4/4, 8 for 6/8
  subdivision: Subdivision;
  sound: MetronomeSound;
  volume: number; // 0 to 1
  currentBeat: number; // 0 to beatsPerMeasure - 1
  isAccented: boolean;
}

export class MetronomeEngine {
  private ctx: AudioContext | null = null;
  private isRunning = false;
  private bpm = 120;
  private beatsPerMeasure = 4;
  private beatUnit = 4;
  private subdivision: Subdivision = 1;
  private sound: MetronomeSound = 'wood';
  private volume = 0.8;

  // Lookahead timing state
  private lookaheadMs = 25;
  private scheduleAheadSec = 0.1;
  private nextNoteTime = 0;
  private currentSubBeat = 0; // sub-beat index in measure
  private timerId: number | null = null;

  // Callback to inform UI of beat flash
  private onBeatCallback: ((beatIndex: number, isAccent: boolean, isSub: boolean) => void) | null = null;

  private initContext(): AudioContext {
    if (!this.ctx || this.ctx.state === 'closed') {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  public setOnBeatCallback(cb: (beatIndex: number, isAccent: boolean, isSub: boolean) => void): void {
    this.onBeatCallback = cb;
  }

  public setBpm(newBpm: number): void {
    this.bpm = Math.max(30, Math.min(300, newBpm));
  }

  public setTimeSignature(beats: number, unit = 4): void {
    this.beatsPerMeasure = Math.max(1, Math.min(16, beats));
    this.beatUnit = unit;
  }

  public setSubdivision(sub: Subdivision): void {
    this.subdivision = sub;
  }

  public setSound(s: MetronomeSound): void {
    this.sound = s;
  }

  public setVolume(vol: number): void {
    this.volume = Math.max(0, Math.min(1, vol));
  }

  public start(): void {
    if (this.isRunning) return;

    const ctx = this.initContext();
    this.isRunning = true;
    this.currentSubBeat = 0;
    this.nextNoteTime = ctx.currentTime + 0.05;

    this.scheduler();
    this.timerId = window.setInterval(() => this.scheduler(), this.lookaheadMs);
  }

  public stop(): void {
    this.isRunning = false;
    if (this.timerId !== null) {
      clearInterval(this.timerId);
      this.timerId = null;
    }
    this.currentSubBeat = 0;
  }

  public toggle(): boolean {
    if (this.isRunning) {
      this.stop();
      return false;
    } else {
      this.start();
      return true;
    }
  }

  public getIsRunning(): boolean {
    return this.isRunning;
  }

  /**
   * Lookahead scheduling loop
   */
  private scheduler(): void {
    if (!this.ctx) return;

    while (this.nextNoteTime < this.ctx.currentTime + this.scheduleAheadSec) {
      this.scheduleClick(this.nextNoteTime, this.currentSubBeat);
      this.advanceNote();
    }
  }

  /**
   * Advance to the next sub-beat
   */
  private advanceNote(): void {
    // Duration of a quarter note in seconds: 60 / BPM
    const secondsPerQuarter = 60.0 / this.bpm;
    // Adapt to beat unit (e.g. for 6/8, an eighth note is half a quarter note)
    const unitMultiplier = 4 / this.beatUnit;
    const secondsPerMainBeat = secondsPerQuarter * unitMultiplier;
    const secondsPerSubBeat = secondsPerMainBeat / this.subdivision;

    this.nextNoteTime += secondsPerSubBeat;

    const totalSubBeatsPerMeasure = this.beatsPerMeasure * this.subdivision;
    this.currentSubBeat = (this.currentSubBeat + 1) % totalSubBeatsPerMeasure;
  }

  /**
   * Synthesize click sounds accurately scheduled at time t
   */
  private scheduleClick(time: number, subBeatIndex: number): void {
    if (!this.ctx) return;

    const isMainBeat = subBeatIndex % this.subdivision === 0;
    const mainBeatIndex = Math.floor(subBeatIndex / this.subdivision);
    const isFirstBeat = isMainBeat && mainBeatIndex === 0;

    // Dispatch visual beat callback at precisely this time
    if (this.onBeatCallback) {
      const delayMs = Math.max(0, (time - this.ctx.currentTime) * 1000);
      setTimeout(() => {
        if (this.isRunning && this.onBeatCallback) {
          this.onBeatCallback(mainBeatIndex, isFirstBeat, !isMainBeat);
        }
      }, delayMs);
    }

    // Play click according to chosen sound model
    switch (this.sound) {
      case 'wood':
        this.playWoodblock(time, isFirstBeat, isMainBeat);
        break;
      case 'mechanical':
        this.playMechanical(time, isFirstBeat, isMainBeat);
        break;
      case 'digital':
        this.playDigital(time, isFirstBeat, isMainBeat);
        break;
      case 'drumsticks':
        this.playDrumsticks(time, isFirstBeat, isMainBeat);
        break;
    }
  }

  /**
   * 1. Woodblock: Warm, resonant acoustic wood strike
   */
  private playWoodblock(time: number, isAccent: boolean, isMainBeat: boolean): void {
    if (!this.ctx) return;

    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();

    // High pitch for beat 1, medium for main beats, lower for subdivisions
    const freq = isAccent ? 1200 : isMainBeat ? 860 : 700;
    osc.frequency.setValueAtTime(freq, time);
    // Slight pitch drop on impact
    osc.frequency.exponentialRampToValueAtTime(freq * 0.7, time + 0.035);

    const amp = (isAccent ? 1.0 : isMainBeat ? 0.75 : 0.45) * this.volume;
    gain.gain.setValueAtTime(amp, time);
    gain.gain.exponentialRampToValueAtTime(0.0001, time + 0.05);

    // Resonant bandpass filter
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(freq, time);
    filter.Q.setValueAtTime(4.0, time);

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(this.ctx.destination);

    osc.start(time);
    osc.stop(time + 0.06);
  }

  /**
   * 2. Mechanical: Vintage pendulum tick-tock
   */
  private playMechanical(time: number, isAccent: boolean, isMainBeat: boolean): void {
    if (!this.ctx) return;

    // Noise burst for mechanical latch
    const bufferSize = Math.floor(this.ctx.sampleRate * 0.03);
    const noiseBuffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
    const output = noiseBuffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      output[i] = (Math.random() * 2 - 1) * Math.exp(-i / (this.ctx.sampleRate * 0.004));
    }

    const whiteNoise = this.ctx.createBufferSource();
    whiteNoise.buffer = noiseBuffer;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    const centerFreq = isAccent ? 2200 : isMainBeat ? 1600 : 1200;
    filter.frequency.setValueAtTime(centerFreq, time);
    filter.Q.setValueAtTime(3.5, time);

    const gain = this.ctx.createGain();
    const amp = (isAccent ? 0.9 : isMainBeat ? 0.7 : 0.4) * this.volume;
    gain.gain.setValueAtTime(amp, time);
    gain.gain.exponentialRampToValueAtTime(0.0001, time + 0.03);

    whiteNoise.connect(filter);
    filter.connect(gain);
    gain.connect(this.ctx.destination);

    whiteNoise.start(time);
  }

  /**
   * 3. Digital: Clean modern DAW sine pulse
   */
  private playDigital(time: number, isAccent: boolean, isMainBeat: boolean): void {
    if (!this.ctx) return;

    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();

    osc.type = 'sine';
    const freq = isAccent ? 2000 : isMainBeat ? 1200 : 900;
    osc.frequency.setValueAtTime(freq, time);

    const amp = (isAccent ? 0.95 : isMainBeat ? 0.7 : 0.4) * this.volume;
    gain.gain.setValueAtTime(0.001, time);
    gain.gain.linearRampToValueAtTime(amp, time + 0.002);
    gain.gain.exponentialRampToValueAtTime(0.0001, time + 0.04);

    osc.connect(gain);
    gain.connect(this.ctx.destination);

    osc.start(time);
    osc.stop(time + 0.045);
  }

  /**
   * 4. Drumsticks: Natural wooden stick count-in
   */
  private playDrumsticks(time: number, isAccent: boolean, isMainBeat: boolean): void {
    if (!this.ctx) return;

    const osc = this.ctx.createOscillator();
    osc.type = 'triangle';
    const freq = isAccent ? 3200 : isMainBeat ? 2600 : 2100;
    osc.frequency.setValueAtTime(freq, time);
    osc.frequency.exponentialRampToValueAtTime(freq * 0.6, time + 0.02);

    const gain = this.ctx.createGain();
    const amp = (isAccent ? 0.85 : isMainBeat ? 0.65 : 0.35) * this.volume;
    gain.gain.setValueAtTime(amp, time);
    gain.gain.exponentialRampToValueAtTime(0.0001, time + 0.025);

    osc.connect(gain);
    gain.connect(this.ctx.destination);

    osc.start(time);
    osc.stop(time + 0.03);
  }
}

export const metronomeEngine = new MetronomeEngine();
