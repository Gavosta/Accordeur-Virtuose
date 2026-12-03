export type NotationSystem = 'solfege' | 'international';

export type NoteName = 'C' | 'C#' | 'D' | 'D#' | 'E' | 'F' | 'F#' | 'G' | 'G#' | 'A' | 'A#' | 'B';

export interface NoteInfo {
  name: NoteName;
  octave: number;
  frequency: number;
  solfege: string;
  international: string;
}

export interface PitchDetectionResult {
  frequency: number;
  note: NoteName;
  octave: number;
  cents: number;
  targetFrequency: number;
  clarity: number; // 0 to 1
  volume: number; // dB or RMS
  inTune: boolean;
  solfege: string;
  displayNote: string;
  isHolding?: boolean;
  trendCentsPerSec?: number;
}

export interface InstrumentString {
  id: string;
  name: string;
  note: NoteName;
  octave: number;
  targetFrequency?: number;
}

export interface InstrumentPreset {
  id: string;
  name: string;
  category: 'guitar' | 'bass' | 'strings' | 'folk' | 'chromatic' | 'custom';
  strings: InstrumentString[];
  description?: string;
  isCustom?: boolean;
}

export interface TemperamentInfo {
  id: string;
  name: string;
  shortName: string;
  era: string;
  description: string;
  musicalUse: string;
  // Offset in cents from 12-TET for each note relative to root (index 0 is root note)
  // [C, C#, D, D#, E, F, F#, G, G#, A, A#, B]
  offsetsFromTET: number[];
}

export interface StringTuningRecord {
  stringId?: string;
  stringName: string;
  note: NoteName;
  octave: number;
  measuredFrequency: number;
  targetFrequency: number;
  centsDeviation: number;
}

export interface TuningSessionRecord {
  id: string;
  timestamp: number;
  instrumentId: string;
  instrumentName: string;
  temperamentId: string;
  temperamentName: string;
  a4Frequency: number;
  strings: StringTuningRecord[];
  averageCentsDeviation: number;
  maxCentsDeviation: number;
  stabilityStatus: 'optimal' | 'slight_drift' | 'detuned';
  notes?: string;
}

export interface TransposingInstrument {
  id: string;
  name: string;
  keyName: string;
  keyNote: NoteName;
  semitonesFromConcert: number; // e.g. Bb is -2 semitones: when instrument plays C, concert pitch is Bb (-2)
  category: 'brass' | 'woodwind' | 'capo' | 'custom';
  description: string;
}

export interface TunerSettings {
  a4Frequency: number; // default 440 Hz
  temperamentId: string;
  temperamentRoot: NoteName;
  notation: NotationSystem;
  toleranceCents: number; // e.g. 3
  displayMode: 'needle' | 'strobe' | 'both';
  sensitivity: number; // 0 to 1
  autoStringDetect: boolean;
  transpositionKey: NoteName; // default 'C'
  transpositionSemitones: number; // default 0
  transpositionInstrumentId?: string;
}

