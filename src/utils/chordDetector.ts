import { NoteName, NotationSystem } from '../types/tuner';
import { ChordQuality, getChordDetails } from './chordDatabase';
import { NOTE_NAMES, SOLFEGE_MAP } from './temperaments';

export interface LiveChordResult {
  root: NoteName;
  quality: ChordQuality;
  chordName: string; // e.g. "Do Majeur" or "C Major"
  symbol: string; // e.g. "C", "Am7", "G7"
  confidence: number; // 0 to 1
  chroma: number[]; // 12-element normalized chromagram [C, C#, D, ...]
  notes: NoteName[];
  bassNote?: NoteName;
  volumeRms: number;
}

interface ChordTemplate {
  quality: ChordQuality;
  label: string;
  suffix: string;
  pattern: number[]; // 12 elements relative to root
}

const CHORD_TEMPLATES: ChordTemplate[] = [
  { quality: 'major', label: 'Majeur', suffix: '', pattern: [1.0, 0, 0, 0, 0.8, 0, 0, 0.85, 0, 0, 0, 0] },
  { quality: 'minor', label: 'Mineur', suffix: 'm', pattern: [1.0, 0, 0, 0.8, 0, 0, 0, 0.85, 0, 0, 0, 0] },
  { quality: '7', label: '7ème dominante', suffix: '7', pattern: [1.0, 0, 0, 0, 0.75, 0, 0, 0.8, 0, 0, 0.75, 0] },
  { quality: 'm7', label: 'Mineur 7', suffix: 'm7', pattern: [1.0, 0, 0, 0.75, 0, 0, 0, 0.8, 0, 0, 0.75, 0] },
  { quality: 'maj7', label: 'Majeur 7', suffix: 'maj7', pattern: [1.0, 0, 0, 0, 0.75, 0, 0, 0.8, 0, 0, 0, 0.75] },
  { quality: 'sus4', label: 'Suspendu 4', suffix: 'sus4', pattern: [1.0, 0, 0, 0, 0, 0.85, 0, 0.85, 0, 0, 0, 0] },
  { quality: 'sus2', label: 'Suspendu 2', suffix: 'sus2', pattern: [1.0, 0, 0.85, 0, 0, 0, 0, 0.85, 0, 0, 0, 0] },
  { quality: '5', label: 'Power Chord', suffix: '5', pattern: [1.0, 0, 0, 0, 0, 0, 0, 0.95, 0, 0, 0, 0] },
  { quality: 'dim', label: 'Diminué', suffix: 'dim', pattern: [1.0, 0, 0, 0.8, 0, 0, 0.8, 0, 0, 0, 0, 0] }
];

export class RealtimeChordDetector {
  private analyser: AnalyserNode | null = null;
  private freqData: Float32Array = new Float32Array(0);
  private timeData: Float32Array = new Float32Array(0);
  private sampleRate = 44100;
  
  // Smoothing & hysteresis
  private lastResult: LiveChordResult | null = null;
  private stableCount = 0;
  private readonly MIN_CONFIDENCE = 0.58;
  private readonly MIN_RMS = 0.015;

  public setup(analyser: AnalyserNode, sampleRate = 44100): void {
    this.analyser = analyser;
    this.sampleRate = sampleRate;
    this.freqData = new Float32Array(analyser.frequencyBinCount);
    this.timeData = new Float32Array(analyser.fftSize);
  }

  /**
   * Main Chord Detection Frame Analysis:
   * Computes the 12-bin Chromagram (Pitch Class Profile) and matches template similarity
   */
  public detectChord(notation: NotationSystem = 'solfege'): LiveChordResult | null {
    if (!this.analyser) return null;

    (this.analyser as AnalyserNode).getFloatFrequencyData(this.freqData as any);
    (this.analyser as AnalyserNode).getFloatTimeDomainData(this.timeData as any);

    // 1. Calculate RMS volume to gate out room silence
    let sumSquares = 0;
    for (let i = 0; i < this.timeData.length; i++) {
      sumSquares += this.timeData[i] * this.timeData[i];
    }
    const volumeRms = Math.sqrt(sumSquares / this.timeData.length);

    if (volumeRms < this.MIN_RMS) {
      this.lastResult = null;
      this.stableCount = 0;
      return null;
    }

    // 2. Compute 12-bin Chromagram (Pitch Class Profile)
    // Folds frequencies from 65 Hz (C2) to 1600 Hz (G6) into the 12 chromatic degrees
    const chroma = new Float32Array(12);
    const binSize = this.sampleRate / this.analyser.fftSize;

    const minFreq = 65;
    const maxFreq = 1600;
    const startBin = Math.max(1, Math.floor(minFreq / binSize));
    const endBin = Math.min(this.freqData.length - 1, Math.ceil(maxFreq / binSize));

    let lowestSignificantFreq = 0;

    for (let i = startBin; i <= endBin; i++) {
      const db = this.freqData[i];
      if (db < -60) continue; // Noise floor cutoff

      // Convert dB to linear magnitude
      const mag = Math.pow(10, db / 20);
      const freq = i * binSize;

      // Note number relative to A4 (440Hz, note 69)
      const noteNum = 12 * Math.log2(freq / 440) + 69;
      const pitchClass = Math.round(noteNum) % 12;
      const validClass = (pitchClass + 12) % 12;

      // Weight lower frequencies slightly to help detect chord root note
      const octaveWeight = freq < 300 ? 1.4 : freq < 800 ? 1.0 : 0.7;
      chroma[validClass] += mag * octaveWeight;

      if (!lowestSignificantFreq && mag > 0.04 && freq > 70) {
        lowestSignificantFreq = freq;
      }
    }

    // Normalize Chroma vector
    let maxChroma = 0;
    for (let i = 0; i < 12; i++) {
      if (chroma[i] > maxChroma) maxChroma = chroma[i];
    }

    if (maxChroma < 0.0001) return null;

    const normalizedChroma: number[] = [];
    for (let i = 0; i < 12; i++) {
      normalizedChroma[i] = chroma[i] / maxChroma;
    }

    // 3. Match against all 12 Root Notes x 9 Chord Templates
    let bestScore = -1;
    let bestRoot: NoteName = 'C';
    let bestTemplate: ChordTemplate = CHORD_TEMPLATES[0];

    // Detect bass note
    let bassNote: NoteName | undefined;
    if (lowestSignificantFreq > 0) {
      const bassNoteNum = Math.round(12 * Math.log2(lowestSignificantFreq / 440) + 69);
      const bassClass = (bassNoteNum % 12 + 12) % 12;
      bassNote = NOTE_NAMES[bassClass];
    }

    for (let rootIdx = 0; rootIdx < 12; rootIdx++) {
      const rootCandidate = NOTE_NAMES[rootIdx];
      const isBassMatch = bassNote === rootCandidate;

      for (const tmpl of CHORD_TEMPLATES) {
        let dotProduct = 0;
        let normTmpl = 0;
        let normChroma = 0;

        for (let i = 0; i < 12; i++) {
          const chromaVal = normalizedChroma[(rootIdx + i) % 12];
          const tmplVal = tmpl.pattern[i];

          dotProduct += chromaVal * tmplVal;
          normTmpl += tmplVal * tmplVal;
          normChroma += chromaVal * chromaVal;
        }

        // Cosine similarity
        let similarity = dotProduct / (Math.sqrt(normTmpl) * Math.sqrt(normChroma) || 1);

        // Small bonus if bass note matches root
        if (isBassMatch) {
          similarity += 0.06;
        }

        if (similarity > bestScore) {
          bestScore = similarity;
          bestRoot = rootCandidate;
          bestTemplate = tmpl;
        }
      }
    }

    if (bestScore < this.MIN_CONFIDENCE) {
      return null;
    }

    // 4. Stable result smoothing
    const rootLabel = notation === 'solfege' ? SOLFEGE_MAP[bestRoot] : bestRoot;
    const symbol = `${notation === 'solfege' ? SOLFEGE_MAP[bestRoot] : bestRoot}${bestTemplate.suffix}`;
    const chordDetails = getChordDetails(bestRoot, bestTemplate.quality, notation);

    const result: LiveChordResult = {
      root: bestRoot,
      quality: bestTemplate.quality,
      chordName: `${rootLabel} ${bestTemplate.label}`,
      symbol,
      confidence: Math.min(0.99, bestScore),
      chroma: normalizedChroma,
      notes: chordDetails.notesList,
      bassNote,
      volumeRms
    };

    if (this.lastResult && this.lastResult.symbol === symbol) {
      this.stableCount++;
    } else {
      this.stableCount = 1;
    }
    this.lastResult = result;

    return result;
  }
}

export const realtimeChordDetector = new RealtimeChordDetector();
