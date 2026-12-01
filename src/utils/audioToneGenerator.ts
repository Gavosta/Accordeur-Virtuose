/**
 * Studio-Grade High-Fidelity Acoustic Audio Synthesizer
 * 
 * 100% Native Web Audio Graph implementation:
 * - Anti-pop & de-clicking architecture: 15ms smooth gain fade on note transitions
 * - Lookahead scheduling: guarantees events are never in the past even during AudioContext resume
 * - Authentic physical acoustic simulation:
 *   * Dual-harmonic string core (triangular displacement + bronze shimmer)
 *   * Dynamic low-pass damping envelope (high frequencies decay faster naturally)
 *   * Wood soundbox body resonance (Helmholtz air cavity + spruce top plate)
 *   * Acoustic transient wood tap
 * - Studio limiter / compressor preventing clipping or distortion
 */

import { NoteName } from '../types/tuner';
import { getTemperamentFrequency } from './temperaments';

export type InstrumentTimbre = 
  | 'guitar' 
  | 'piano' 
  | 'violin' 
  | 'bass' 
  | 'diapason' 
  | 'harpsichord' 
  | 'ukulele';

interface ActiveVoice {
  gainNode: GainNode;
  stopNodes: { stop?: (when?: number) => void }[];
  stopAtTime: number;
}

export class ToneGenerator {
  private ctx: AudioContext | null = null;
  private masterCompressor: DynamicsCompressorNode | null = null;
  private masterGain: GainNode | null = null;
  private activeVoices: ActiveVoice[] = [];
  private pendingTimeouts: number[] = [];
  
  // Drone state
  private isDroneActive = false;
  private droneOscillators: { osc: OscillatorNode; gain: GainNode }[] = [];
  private droneMasterGain: GainNode | null = null;

  public initContext(): AudioContext {
    if (!this.ctx || this.ctx.state === 'closed') {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      this.ctx = new AudioCtx();

      // Master Studio Limiter / Compressor to avoid any clipping or distortion
      this.masterCompressor = this.ctx.createDynamicsCompressor();
      this.masterCompressor.threshold.setValueAtTime(-4, this.ctx.currentTime);
      this.masterCompressor.knee.setValueAtTime(6, this.ctx.currentTime);
      this.masterCompressor.ratio.setValueAtTime(8, this.ctx.currentTime);
      this.masterCompressor.attack.setValueAtTime(0.002, this.ctx.currentTime);
      this.masterCompressor.release.setValueAtTime(0.08, this.ctx.currentTime);

      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.setValueAtTime(0.85, this.ctx.currentTime);

      this.masterCompressor.connect(this.masterGain);
      this.masterGain.connect(this.ctx.destination);
    }

    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }

    return this.ctx;
  }

  public async ensureAudioContextReady(): Promise<AudioContext> {
    const ctx = this.initContext();
    if (ctx.state === 'suspended') {
      try {
        await ctx.resume();
      } catch {}
    }
    return ctx;
  }

  /**
   * Helper to get safe scheduling start time (prevents past-timestamp drops)
   */
  private getSafeStartTime(requestedTime?: number): number {
    const ctx = this.initContext();
    const minLead = 0.02; // 20ms lead time for rock-solid scheduling
    if (requestedTime !== undefined) {
      return Math.max(requestedTime, ctx.currentTime + 0.005);
    }
    return ctx.currentTime + minLead;
  }

  /**
   * Register a voice for smooth de-clicked stopping
   */
  private registerVoice(gainNode: GainNode, stopNodes: { stop?: (when?: number) => void }[], durationSec: number, startTime: number): void {
    const voice: ActiveVoice = {
      gainNode,
      stopNodes,
      stopAtTime: startTime + durationSec
    };
    this.activeVoices.push(voice);

    // Clean up expired voices
    const timeoutId = window.setTimeout(() => {
      this.activeVoices = this.activeVoices.filter(v => v !== voice);
    }, (durationSec + 0.2) * 1000);
    this.pendingTimeouts.push(timeoutId);
  }

  /**
   * Smoothly fade out and stop all active voices without any click or snap
   */
  public stopTone(): void {
    this.pendingTimeouts.forEach(t => clearTimeout(t));
    this.pendingTimeouts = [];

    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    const fadeDuration = 0.018; // 18ms micro-fade prevents any click

    this.activeVoices.forEach(voice => {
      try {
        // Quick exponential fade to silence
        voice.gainNode.gain.cancelScheduledValues(now);
        voice.gainNode.gain.setValueAtTime(Math.max(voice.gainNode.gain.value, 0.0001), now);
        voice.gainNode.gain.exponentialRampToValueAtTime(0.0001, now + fadeDuration);

        // Stop nodes right after fade finishes
        voice.stopNodes.forEach(node => {
          if (node.stop) {
            try {
              node.stop(now + fadeDuration + 0.005);
            } catch {}
          }
        });
      } catch {}
    });
    this.activeVoices = [];

    if (this.droneMasterGain && this.ctx) {
      try {
        this.droneMasterGain.gain.cancelScheduledValues(now);
        this.droneMasterGain.gain.setValueAtTime(Math.max(this.droneMasterGain.gain.value, 0.0001), now);
        this.droneMasterGain.gain.exponentialRampToValueAtTime(0.0001, now + fadeDuration);
      } catch {}
    }
  }

  /**
   * Play Acoustic Guitar
   * Models the physical string pluck with dual-core harmonics, frequency-dependent damping,
   * acoustic spruce body resonance and wood thump.
   */
  public playGuitar(frequency: number, durationSec = 2.4, volume = 0.6, startTime?: number): void {
    if (!Number.isFinite(frequency) || frequency <= 10) return;

    const ctx = this.initContext();
    const now = this.getSafeStartTime(startTime);

    // 1. Dual harmonic oscillators for warm bronze string sound
    const osc1 = ctx.createOscillator(); // Fundamental string core
    const osc2 = ctx.createOscillator(); // Inharmonic overtone & shimmer
    osc1.type = 'triangle';
    osc2.type = 'sawtooth';
    osc1.frequency.setValueAtTime(frequency, now);
    osc2.frequency.setValueAtTime(frequency * 2.002, now);

    const osc1Gain = ctx.createGain();
    const osc2Gain = ctx.createGain();
    osc1Gain.gain.setValueAtTime(0.75, now);
    osc2Gain.gain.setValueAtTime(0.18, now);

    osc1.connect(osc1Gain);
    osc2.connect(osc2Gain);

    // 2. Frequency-dependent damping filter (plucked attack is bright, high harmonics decay quickly)
    const dampingFilter = ctx.createBiquadFilter();
    dampingFilter.type = 'lowpass';
    const startFilterFreq = Math.min(8500, Math.max(900, frequency * 6));
    const endFilterFreq = Math.max(220, Math.min(startFilterFreq * 0.4, frequency * 1.5));
    dampingFilter.frequency.setValueAtTime(startFilterFreq, now);
    dampingFilter.frequency.exponentialRampToValueAtTime(endFilterFreq, now + durationSec * 0.45);
    dampingFilter.Q.setValueAtTime(1.5, now);

    // 3. Guitar spruce top body resonance (115 Hz cavity + 230 Hz top plate)
    const bodyResonance = ctx.createBiquadFilter();
    bodyResonance.type = 'peaking';
    bodyResonance.frequency.setValueAtTime(115, now);
    bodyResonance.gain.setValueAtTime(3.2, now);
    bodyResonance.Q.setValueAtTime(2.0, now);

    const midBody = ctx.createBiquadFilter();
    midBody.type = 'peaking';
    midBody.frequency.setValueAtTime(230, now);
    midBody.gain.setValueAtTime(2.0, now);
    midBody.Q.setValueAtTime(1.5, now);

    // 4. Amplitude Envelope
    const noteGain = ctx.createGain();
    const peakVolume = Math.min(0.85, Math.max(0.1, volume));
    noteGain.gain.setValueAtTime(0.0001, now);
    noteGain.gain.linearRampToValueAtTime(peakVolume, now + 0.005); // Fast pick attack
    noteGain.gain.exponentialRampToValueAtTime(peakVolume * 0.45, now + 0.12); // Initial transient decay
    noteGain.gain.exponentialRampToValueAtTime(0.0001, now + durationSec); // Natural sustain tail

    // 5. Wood Thump Transient
    const thumpOsc = ctx.createOscillator();
    const thumpGain = ctx.createGain();
    thumpOsc.type = 'sine';
    thumpOsc.frequency.setValueAtTime(105, now);
    thumpGain.gain.setValueAtTime(peakVolume * 0.25, now);
    thumpGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.045);
    thumpOsc.connect(thumpGain);
    thumpGain.connect(this.masterCompressor!);

    // Audio Graph
    osc1Gain.connect(dampingFilter);
    osc2Gain.connect(dampingFilter);
    dampingFilter.connect(bodyResonance);
    bodyResonance.connect(midBody);
    midBody.connect(noteGain);
    noteGain.connect(this.masterCompressor!);

    osc1.start(now);
    osc2.start(now);
    thumpOsc.start(now);

    const stopTime = now + durationSec + 0.05;
    osc1.stop(stopTime);
    osc2.stop(stopTime);
    thumpOsc.stop(now + 0.05);

    this.registerVoice(noteGain, [osc1, osc2, thumpOsc], durationSec, now);
  }

  /**
   * Play Deep Acoustic Bass
   */
  public playBass(frequency: number, durationSec = 2.4, volume = 0.65, startTime?: number): void {
    if (!Number.isFinite(frequency) || frequency <= 10) return;

    const ctx = this.initContext();
    const now = this.getSafeStartTime(startTime);

    const osc1 = ctx.createOscillator();
    const osc2 = ctx.createOscillator();
    osc1.type = 'triangle';
    osc2.type = 'sine';
    osc1.frequency.setValueAtTime(frequency, now);
    osc2.frequency.setValueAtTime(frequency * 0.5, now); // Deep sub octave

    const gain1 = ctx.createGain();
    const gain2 = ctx.createGain();
    gain1.gain.setValueAtTime(0.7, now);
    gain2.gain.setValueAtTime(0.35, now);

    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    const startFilterFreq = Math.min(2200, Math.max(300, frequency * 4));
    const endFilterFreq = Math.max(90, Math.min(startFilterFreq * 0.5, frequency * 1.5));
    filter.frequency.setValueAtTime(startFilterFreq, now);
    filter.frequency.exponentialRampToValueAtTime(endFilterFreq, now + durationSec);

    const bassBody = ctx.createBiquadFilter();
    bassBody.type = 'lowshelf';
    bassBody.frequency.setValueAtTime(100, now);
    bassBody.gain.setValueAtTime(4.0, now);

    const master = ctx.createGain();
    const peak = Math.min(0.85, Math.max(0.1, volume));
    master.gain.setValueAtTime(0.0001, now);
    master.gain.linearRampToValueAtTime(peak, now + 0.012);
    master.gain.exponentialRampToValueAtTime(0.0001, now + durationSec);

    osc1.connect(gain1);
    osc2.connect(gain2);
    gain1.connect(filter);
    gain2.connect(filter);
    filter.connect(bassBody);
    bassBody.connect(master);
    master.connect(this.masterCompressor!);

    osc1.start(now);
    osc2.start(now);
    osc1.stop(now + durationSec + 0.05);
    osc2.stop(now + durationSec + 0.05);

    this.registerVoice(master, [osc1, osc2], durationSec, now);
  }

  /**
   * Play Grand Piano
   */
  public playPiano(frequency: number, durationSec = 2.6, volume = 0.6, startTime?: number): void {
    if (!Number.isFinite(frequency) || frequency <= 10) return;

    const ctx = this.initContext();
    const now = this.getSafeStartTime(startTime);

    const detunes = [-1.0, 0, 0.9];
    const noteGain = ctx.createGain();
    const peakVol = Math.min(0.85, Math.max(0.1, volume));
    noteGain.gain.setValueAtTime(0.0001, now);
    noteGain.gain.linearRampToValueAtTime(peakVol, now + 0.008);
    noteGain.gain.exponentialRampToValueAtTime(peakVol * 0.5, now + 0.15);
    noteGain.gain.exponentialRampToValueAtTime(0.0001, now + durationSec);

    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    const startFilterFreq = Math.min(9000, Math.max(800, frequency * 6));
    const endFilterFreq = Math.max(260, Math.min(startFilterFreq * 0.5, frequency * 1.6));
    filter.frequency.setValueAtTime(startFilterFreq, now);
    filter.frequency.exponentialRampToValueAtTime(endFilterFreq, now + durationSec);

    const stopNodes: { stop?: (when?: number) => void }[] = [];

    detunes.forEach((detuneVal, idx) => {
      const osc = ctx.createOscillator();
      osc.type = idx === 1 ? 'triangle' : 'sine';
      osc.frequency.setValueAtTime(frequency, now);
      osc.detune.setValueAtTime(detuneVal, now);

      const oscGain = ctx.createGain();
      oscGain.gain.setValueAtTime(1 / detunes.length, now);

      osc.connect(oscGain);
      oscGain.connect(filter);
      osc.start(now);
      osc.stop(now + durationSec + 0.05);
      stopNodes.push(osc);
    });

    filter.connect(noteGain);
    noteGain.connect(this.masterCompressor!);

    this.registerVoice(noteGain, stopNodes, durationSec, now);
  }

  /**
   * Play Ukulele
   */
  public playUkulele(frequency: number, durationSec = 2.0, volume = 0.6, startTime?: number): void {
    if (!Number.isFinite(frequency) || frequency <= 10) return;

    const ctx = this.initContext();
    const now = this.getSafeStartTime(startTime);

    const osc1 = ctx.createOscillator();
    const osc2 = ctx.createOscillator();
    osc1.type = 'triangle';
    osc2.type = 'sine';
    osc1.frequency.setValueAtTime(frequency, now);
    osc2.frequency.setValueAtTime(frequency * 2, now);

    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(Math.min(6000, Math.max(200, frequency * 1.8)), now);
    filter.Q.setValueAtTime(1.2, now);

    const ukeBody = ctx.createBiquadFilter();
    ukeBody.type = 'peaking';
    ukeBody.frequency.setValueAtTime(290, now);
    ukeBody.gain.setValueAtTime(3.5, now);
    ukeBody.Q.setValueAtTime(2.2, now);

    const gain = ctx.createGain();
    const peak = Math.min(0.85, Math.max(0.1, volume));
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(peak, now + 0.006);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + durationSec);

    osc1.connect(filter);
    osc2.connect(filter);
    filter.connect(ukeBody);
    ukeBody.connect(gain);
    gain.connect(this.masterCompressor!);

    osc1.start(now);
    osc2.start(now);
    osc1.stop(now + durationSec + 0.05);
    osc2.stop(now + durationSec + 0.05);

    this.registerVoice(gain, [osc1, osc2], durationSec, now);
  }

  /**
   * Play Concert Violin
   */
  public playViolin(frequency: number, durationSec = 2.4, volume = 0.55, startTime?: number): void {
    if (!Number.isFinite(frequency) || frequency <= 10) return;

    const ctx = this.initContext();
    const now = this.getSafeStartTime(startTime);

    const osc = ctx.createOscillator();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(frequency, now);

    // Natural human vibrato
    const vibratoLfo = ctx.createOscillator();
    vibratoLfo.frequency.setValueAtTime(5.2, now);
    const vibratoGain = ctx.createGain();
    vibratoGain.gain.setValueAtTime(0.0001, now);
    vibratoGain.gain.linearRampToValueAtTime(frequency * 0.012, now + 0.4);
    vibratoLfo.connect(vibratoGain);
    vibratoGain.connect(osc.frequency);
    vibratoLfo.start(now);
    vibratoLfo.stop(now + durationSec + 0.05);

    const fHole = ctx.createBiquadFilter();
    fHole.type = 'peaking';
    fHole.frequency.setValueAtTime(280, now);
    fHole.gain.setValueAtTime(3.5, now);

    const bridge = ctx.createBiquadFilter();
    bridge.type = 'peaking';
    bridge.frequency.setValueAtTime(2800, now);
    bridge.gain.setValueAtTime(3.0, now);

    const gain = ctx.createGain();
    const peak = Math.min(0.8, Math.max(0.1, volume));
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(peak, now + 0.08);
    gain.gain.setValueAtTime(peak, now + durationSec - 0.2);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + durationSec);

    osc.connect(fHole);
    fHole.connect(bridge);
    bridge.connect(gain);
    gain.connect(this.masterCompressor!);

    osc.start(now);
    osc.stop(now + durationSec + 0.05);

    this.registerVoice(gain, [osc, vibratoLfo], durationSec, now);
  }

  /**
   * Play Orchestral Diapason / Tuning Fork
   */
  public playDiapason(frequency: number, durationSec = 2.6, volume = 0.55, startTime?: number): void {
    if (!Number.isFinite(frequency) || frequency <= 10) return;

    const ctx = this.initContext();
    const now = this.getSafeStartTime(startTime);

    const osc = ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(frequency, now);

    const ping = ctx.createOscillator();
    ping.type = 'sine';
    ping.frequency.setValueAtTime(frequency * 6.27, now);

    const gain = ctx.createGain();
    const pingGain = ctx.createGain();
    const peak = Math.min(0.8, Math.max(0.1, volume));

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(peak, now + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + durationSec);

    pingGain.gain.setValueAtTime(peak * 0.18, now);
    pingGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.06);

    osc.connect(gain);
    ping.connect(pingGain);
    gain.connect(this.masterCompressor!);
    pingGain.connect(this.masterCompressor!);

    osc.start(now);
    ping.start(now);
    osc.stop(now + durationSec + 0.05);
    ping.stop(now + 0.08);

    this.registerVoice(gain, [osc, ping], durationSec, now);
  }

  /**
   * Play Baroque Harpsichord
   */
  public playHarpsichord(frequency: number, durationSec = 1.8, volume = 0.5, startTime?: number): void {
    if (!Number.isFinite(frequency) || frequency <= 10) return;

    const ctx = this.initContext();
    const now = this.getSafeStartTime(startTime);

    const osc = ctx.createOscillator();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(frequency, now);

    const filter = ctx.createBiquadFilter();
    filter.type = 'highpass';
    filter.frequency.setValueAtTime(200, now);

    const gain = ctx.createGain();
    const peak = Math.min(0.75, Math.max(0.1, volume));
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(peak, now + 0.003);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + durationSec);

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(this.masterCompressor!);

    osc.start(now);
    osc.stop(now + durationSec + 0.05);

    this.registerVoice(gain, [osc], durationSec, now);
  }

  /**
   * General Tone Dispatcher
   */
  public playTone(
    frequency: number,
    durationMs = 2200,
    timbre: InstrumentTimbre | 'acoustic' | 'sine' | 'reed' = 'guitar',
    volume = 0.55,
    stopPrevious = true
  ): void {
    if (!Number.isFinite(frequency) || frequency <= 10) return;

    if (stopPrevious) {
      this.stopTone();
    }

    const durationSec = durationMs / 1000;

    switch (timbre) {
      case 'piano':
        this.playPiano(frequency, durationSec, volume);
        break;
      case 'violin':
        this.playViolin(frequency, durationSec, volume);
        break;
      case 'bass':
        this.playBass(frequency, durationSec, volume);
        break;
      case 'diapason':
      case 'sine':
        this.playDiapason(frequency, durationSec, volume);
        break;
      case 'harpsichord':
      case 'reed':
        this.playHarpsichord(frequency, durationSec, volume);
        break;
      case 'ukulele':
        this.playUkulele(frequency, durationSec, volume);
        break;
      case 'guitar':
      case 'acoustic':
      default:
        this.playGuitar(frequency, durationSec, volume);
        break;
    }
  }

  /**
   * Polyphonic Strummed Chord Player
   * Uses sample-accurate Web Audio timing so chords sound 100% natural with zero stutter or pops!
   */
  public playChord(
    notes: { note: NoteName; octave: number }[],
    timbre: InstrumentTimbre = 'guitar',
    isArpeggio = false,
    a4Frequency = 440
  ): void {
    if (!notes || notes.length === 0) return;

    this.stopTone();
    const ctx = this.initContext();
    const baseStartTime = this.getSafeStartTime();

    const chordVolume = Math.min(0.48, 0.70 / Math.sqrt(notes.length));
    const delayStepSec = isArpeggio ? 0.20 : 0.032; // 32ms realistic guitar strum, 200ms arpeggio

    notes.forEach((item, idx) => {
      if (!item.note || typeof item.octave !== 'number') return;
      const freq = getTemperamentFrequency(item.note, item.octave, a4Frequency);
      if (!Number.isFinite(freq) || freq <= 10) return;

      const noteTime = baseStartTime + (idx * delayStepSec);
      const durationSec = isArpeggio ? 2.0 : 2.5;

      switch (timbre) {
        case 'piano':
          this.playPiano(freq, durationSec, chordVolume, noteTime);
          break;
        case 'ukulele':
          this.playUkulele(freq, durationSec, chordVolume, noteTime);
          break;
        case 'bass':
          this.playBass(freq, durationSec, chordVolume, noteTime);
          break;
        case 'violin':
          this.playViolin(freq, durationSec, chordVolume, noteTime);
          break;
        case 'guitar':
        default:
          this.playGuitar(freq, durationSec, chordVolume, noteTime);
          break;
      }
    });
  }

  /**
   * Continuous drone for ear training and pitch intonation
   */
  public startDrone(
    frequency: number,
    timbre: InstrumentTimbre | 'acoustic' | 'sine' | 'reed' = 'guitar',
    volume = 0.35
  ): void {
    if (!Number.isFinite(frequency) || frequency <= 10) return;

    this.stopTone();
    const ctx = this.initContext();
    const now = this.getSafeStartTime();

    this.droneMasterGain = ctx.createGain();
    this.droneMasterGain.gain.setValueAtTime(0.0001, now);
    this.droneMasterGain.gain.linearRampToValueAtTime(volume * 0.55, now + 0.12);
    this.droneMasterGain.connect(this.masterCompressor!);

    const partials = [
      { mult: 1, gain: 0.7 },
      { mult: 2, gain: 0.28 },
      { mult: 3, gain: 0.14 }
    ];

    partials.forEach(({ mult, gain }) => {
      const osc = ctx.createOscillator();
      const pGain = ctx.createGain();
      osc.type = mult === 1 ? 'triangle' : 'sine';
      osc.frequency.setValueAtTime(frequency * mult, now);
      pGain.gain.setValueAtTime(gain, now);

      osc.connect(pGain);
      pGain.connect(this.droneMasterGain!);
      osc.start(now);
      this.droneOscillators.push({ osc, gain: pGain });
    });

    this.isDroneActive = true;
  }
}

export const toneGenerator = new ToneGenerator();
