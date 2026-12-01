import { NoteName, NotationSystem } from '../types/tuner';
import { NOTE_NAMES, SOLFEGE_MAP, getTemperamentFrequency } from './temperaments';

export type ChordQuality = 
  | 'major' 
  | 'minor' 
  | '7' 
  | 'maj7' 
  | 'm7' 
  | 'sus4' 
  | 'sus2' 
  | 'dim' 
  | 'm7b5' 
  | 'aug' 
  | '9' 
  | 'add9' 
  | '5'
  | '6'
  | 'm6';

export type ChordInstrumentId = 'guitar' | 'ukulele' | 'bass' | 'piano' | 'mandolin';

export interface ChordVoicing {
  positionName: string; // e.g. "Position ouverte", "Barré case 3"
  frets: number[]; // -1 = muted (X), 0 = open (O), 1..18 = fret number
  fingers?: number[]; // 1=index, 2=middle, 3=ring, 4=pinky, 0=none
  baseFret: number; // 1 = nut, >1 = higher up neck
  barres?: { fret: number; fromString: number; toString: number }[];
  notes: { note: NoteName; octave: number }[];
}

export interface ChordDefinition {
  root: NoteName;
  quality: ChordQuality;
  name: string; // e.g. "C Maj7" or "Do Maj7"
  symbol: string; // e.g. "C", "Cm", "C7", "Cmaj7"
  qualityLabel: string; // e.g. "Majeur", "Mineur", "7ème dominante"
  formula: string; // e.g. "1 - 3 - 5 - 7"
  intervalsFrench: string[]; // e.g. ["Tonique", "Tierce Majeure", "Quinte Juste", "Septième Majeure"]
  notesList: NoteName[]; // constituent pitch classes
  voicings: Record<ChordInstrumentId, ChordVoicing[]>;
}

export interface ChordQualityInfo {
  id: ChordQuality;
  label: string;
  suffix: string;
  intervals: number[]; // semitones from root
  formula: string;
  category: 'triad' | 'seventh' | 'suspended' | 'extended';
}

export const CHORD_QUALITIES: ChordQualityInfo[] = [
  { id: 'major', label: 'Majeur', suffix: '', intervals: [0, 4, 7], formula: '1 - 3 - 5', category: 'triad' },
  { id: 'minor', label: 'Mineur', suffix: 'm', intervals: [0, 3, 7], formula: '1 - ♭3 - 5', category: 'triad' },
  { id: '7', label: '7ème de dominante', suffix: '7', intervals: [0, 4, 7, 10], formula: '1 - 3 - 5 - ♭7', category: 'seventh' },
  { id: 'maj7', label: 'Majeur 7', suffix: 'maj7', intervals: [0, 4, 7, 11], formula: '1 - 3 - 5 - 7', category: 'seventh' },
  { id: 'm7', label: 'Mineur 7', suffix: 'm7', intervals: [0, 3, 7, 10], formula: '1 - ♭3 - 5 - ♭7', category: 'seventh' },
  { id: 'sus4', label: 'Suspendu 4 (Sus4)', suffix: 'sus4', intervals: [0, 5, 7], formula: '1 - 4 - 5', category: 'suspended' },
  { id: 'sus2', label: 'Suspendu 2 (Sus2)', suffix: 'sus2', intervals: [0, 2, 7], formula: '1 - 2 - 5', category: 'suspended' },
  { id: 'dim', label: 'Diminué (°)', suffix: 'dim', intervals: [0, 3, 6], formula: '1 - ♭3 - ♭5', category: 'triad' },
  { id: 'm7b5', label: 'Demi-diminué (ø)', suffix: 'm7♭5', intervals: [0, 3, 6, 10], formula: '1 - ♭3 - ♭5 - ♭7', category: 'seventh' },
  { id: 'aug', label: 'Augmenté (+)', suffix: 'aug', intervals: [0, 4, 8], formula: '1 - 3 - ♯5', category: 'triad' },
  { id: '9', label: '9ème dominante', suffix: '9', intervals: [0, 4, 7, 10, 14], formula: '1 - 3 - 5 - ♭7 - 9', category: 'extended' },
  { id: 'add9', label: 'Add 9', suffix: 'add9', intervals: [0, 4, 7, 14], formula: '1 - 3 - 5 - 9', category: 'extended' },
  { id: '6', label: '6ème', suffix: '6', intervals: [0, 4, 7, 9], formula: '1 - 3 - 5 - 6', category: 'extended' },
  { id: 'm6', label: 'Mineur 6', suffix: 'm6', intervals: [0, 3, 7, 9], formula: '1 - ♭3 - 5 - 6', category: 'extended' },
  { id: '5', label: 'Power Chord (5)', suffix: '5', intervals: [0, 7], formula: '1 - 5', category: 'triad' }
];

export const CHORD_INSTRUMENTS: { id: ChordInstrumentId; name: string; icon: string; stringCount: number; tuning: string }[] = [
  { id: 'guitar', name: 'Guitare', icon: 'guitar', stringCount: 6, tuning: 'E A D G B E' },
  { id: 'ukulele', name: 'Ukulélé', icon: 'ukulele', stringCount: 4, tuning: 'G C E A' },
  { id: 'bass', name: 'Basse (4 cordes)', icon: 'bass', stringCount: 4, tuning: 'E A D G' },
  { id: 'piano', name: 'Piano & Clavier', icon: 'piano', stringCount: 0, tuning: 'Touches Clavier' },
  { id: 'mandolin', name: 'Mandoline', icon: 'mandolin', stringCount: 4, tuning: 'G D A E' }
];

/**
 * Standard chord shapes library for Guitare (E A D G B E)
 * [string6 (low E), string5 (A), string4 (D), string3 (G), string2 (B), string1 (high E)]
 */
const GUITAR_SHAPES: Record<string, { frets: number[]; fingers?: number[]; baseFret?: number; barres?: { fret: number; fromString: number; toString: number }[] }> = {
  // C
  'C_major': { frets: [-1, 3, 2, 0, 1, 0], fingers: [0, 3, 2, 0, 1, 0], baseFret: 1 },
  'C_minor': { frets: [-1, 3, 5, 5, 4, 3], fingers: [0, 1, 3, 4, 2, 1], baseFret: 3, barres: [{ fret: 3, fromString: 1, toString: 5 }] },
  'C_7': { frets: [-1, 3, 2, 3, 1, 0], fingers: [0, 3, 2, 4, 1, 0], baseFret: 1 },
  'C_maj7': { frets: [-1, 3, 2, 0, 0, 0], fingers: [0, 3, 2, 0, 0, 0], baseFret: 1 },
  'C_m7': { frets: [-1, 3, 5, 3, 4, 3], fingers: [0, 1, 3, 1, 2, 1], baseFret: 3, barres: [{ fret: 3, fromString: 1, toString: 5 }] },
  'C_sus4': { frets: [-1, 3, 3, 0, 1, 1], fingers: [0, 3, 4, 0, 1, 1], baseFret: 1 },
  'C_sus2': { frets: [-1, 3, 0, 0, 1, 3], fingers: [0, 2, 0, 0, 1, 3], baseFret: 1 },
  'C_dim': { frets: [-1, -1, 1, 2, 1, 2], fingers: [0, 0, 1, 3, 2, 4], baseFret: 1 },
  'C_m7b5': { frets: [-1, 3, 4, 3, 4, -1], fingers: [0, 1, 3, 2, 4, 0], baseFret: 3 },
  'C_aug': { frets: [-1, 3, 2, 1, 1, 0], fingers: [0, 3, 2, 1, 1, 0], baseFret: 1 },
  'C_9': { frets: [-1, 3, 2, 3, 3, 3], fingers: [0, 1, 2, 3, 3, 3], baseFret: 3 },
  'C_add9': { frets: [-1, 3, 2, 0, 3, 0], fingers: [0, 2, 1, 0, 3, 0], baseFret: 1 },
  'C_5': { frets: [-1, 3, 5, 5, -1, -1], fingers: [0, 1, 3, 4, 0, 0], baseFret: 3 },
  'C_6': { frets: [-1, 3, 2, 2, 1, 0], fingers: [0, 3, 2, 2, 1, 0], baseFret: 1 },
  'C_m6': { frets: [-1, 3, 1, 2, 1, -1], fingers: [0, 3, 1, 2, 1, 0], baseFret: 1 },

  // D
  'D_major': { frets: [-1, -1, 0, 2, 3, 2], fingers: [0, 0, 0, 1, 3, 2], baseFret: 1 },
  'D_minor': { frets: [-1, -1, 0, 2, 3, 1], fingers: [0, 0, 0, 2, 3, 1], baseFret: 1 },
  'D_7': { frets: [-1, -1, 0, 2, 1, 2], fingers: [0, 0, 0, 2, 1, 3], baseFret: 1 },
  'D_maj7': { frets: [-1, -1, 0, 2, 2, 2], fingers: [0, 0, 0, 1, 2, 3], baseFret: 1 },
  'D_m7': { frets: [-1, -1, 0, 2, 1, 1], fingers: [0, 0, 0, 2, 1, 1], baseFret: 1, barres: [{ fret: 1, fromString: 1, toString: 2 }] },
  'D_sus4': { frets: [-1, -1, 0, 2, 3, 3], fingers: [0, 0, 0, 1, 3, 4], baseFret: 1 },
  'D_sus2': { frets: [-1, -1, 0, 2, 3, 0], fingers: [0, 0, 0, 1, 3, 0], baseFret: 1 },
  'D_dim': { frets: [-1, -1, 0, 1, 3, 1], fingers: [0, 0, 0, 1, 3, 2], baseFret: 1 },
  'D_m7b5': { frets: [-1, -1, 0, 1, 1, 1], fingers: [0, 0, 0, 1, 1, 1], baseFret: 1 },
  'D_aug': { frets: [-1, -1, 0, 3, 3, 2], fingers: [0, 0, 0, 2, 3, 1], baseFret: 1 },
  'D_9': { frets: [-1, 5, 4, 5, 5, 0], fingers: [0, 2, 1, 3, 4, 0], baseFret: 4 },
  'D_add9': { frets: [-1, -1, 0, 2, 5, 2], fingers: [0, 0, 0, 1, 4, 2], baseFret: 1 },
  'D_5': { frets: [-1, -1, 0, 2, 3, -1], fingers: [0, 0, 0, 1, 2, 0], baseFret: 1 },
  'D_6': { frets: [-1, -1, 0, 2, 0, 2], fingers: [0, 0, 0, 1, 0, 2], baseFret: 1 },
  'D_m6': { frets: [-1, -1, 0, 2, 0, 1], fingers: [0, 0, 0, 2, 0, 1], baseFret: 1 },

  // E
  'E_major': { frets: [0, 2, 2, 1, 0, 0], fingers: [0, 2, 3, 1, 0, 0], baseFret: 1 },
  'E_minor': { frets: [0, 2, 2, 0, 0, 0], fingers: [0, 2, 3, 0, 0, 0], baseFret: 1 },
  'E_7': { frets: [0, 2, 0, 1, 0, 0], fingers: [0, 2, 0, 1, 0, 0], baseFret: 1 },
  'E_maj7': { frets: [0, 2, 1, 1, 0, 0], fingers: [0, 3, 1, 2, 0, 0], baseFret: 1 },
  'E_m7': { frets: [0, 2, 0, 0, 0, 0], fingers: [0, 2, 0, 0, 0, 0], baseFret: 1 },
  'E_sus4': { frets: [0, 2, 2, 2, 0, 0], fingers: [0, 2, 3, 4, 0, 0], baseFret: 1 },
  'E_sus2': { frets: [0, 2, 4, 4, 0, 0], fingers: [0, 1, 3, 4, 0, 0], baseFret: 1 },
  'E_dim': { frets: [0, 1, 2, 0, -1, -1], fingers: [0, 1, 2, 0, 0, 0], baseFret: 1 },
  'E_m7b5': { frets: [0, 1, 0, 0, -1, -1], fingers: [0, 1, 0, 0, 0, 0], baseFret: 1 },
  'E_aug': { frets: [0, 3, 2, 1, 1, 0], fingers: [0, 4, 3, 1, 2, 0], baseFret: 1 },
  'E_9': { frets: [0, 2, 0, 1, 0, 2], fingers: [0, 2, 0, 1, 0, 3], baseFret: 1 },
  'E_add9': { frets: [0, 2, 2, 1, 0, 2], fingers: [0, 2, 3, 1, 0, 4], baseFret: 1 },
  'E_5': { frets: [0, 2, 2, -1, -1, -1], fingers: [0, 1, 2, 0, 0, 0], baseFret: 1 },
  'E_6': { frets: [0, 2, 2, 1, 2, 0], fingers: [0, 2, 3, 1, 4, 0], baseFret: 1 },
  'E_m6': { frets: [0, 2, 2, 0, 2, 0], fingers: [0, 2, 3, 0, 4, 0], baseFret: 1 },

  // F
  'F_major': { frets: [1, 3, 3, 2, 1, 1], fingers: [1, 3, 4, 2, 1, 1], baseFret: 1, barres: [{ fret: 1, fromString: 1, toString: 6 }] },
  'F_minor': { frets: [1, 3, 3, 1, 1, 1], fingers: [1, 3, 4, 1, 1, 1], baseFret: 1, barres: [{ fret: 1, fromString: 1, toString: 6 }] },
  'F_7': { frets: [1, 3, 1, 2, 1, 1], fingers: [1, 3, 1, 2, 1, 1], baseFret: 1, barres: [{ fret: 1, fromString: 1, toString: 6 }] },
  'F_maj7': { frets: [-1, -1, 3, 2, 1, 0], fingers: [0, 0, 3, 2, 1, 0], baseFret: 1 },
  'F_m7': { frets: [1, 3, 1, 1, 1, 1], fingers: [1, 3, 1, 1, 1, 1], baseFret: 1, barres: [{ fret: 1, fromString: 1, toString: 6 }] },
  'F_sus4': { frets: [1, 3, 3, 3, 1, 1], fingers: [1, 2, 3, 4, 1, 1], baseFret: 1, barres: [{ fret: 1, fromString: 1, toString: 6 }] },
  'F_5': { frets: [1, 3, 3, -1, -1, -1], fingers: [1, 3, 4, 0, 0, 0], baseFret: 1 },

  // G
  'G_major': { frets: [3, 2, 0, 0, 0, 3], fingers: [2, 1, 0, 0, 0, 3], baseFret: 1 },
  'G_minor': { frets: [3, 5, 5, 3, 3, 3], fingers: [1, 3, 4, 1, 1, 1], baseFret: 3, barres: [{ fret: 3, fromString: 1, toString: 6 }] },
  'G_7': { frets: [3, 2, 0, 0, 0, 1], fingers: [3, 2, 0, 0, 0, 1], baseFret: 1 },
  'G_maj7': { frets: [3, 2, 0, 0, 0, 2], fingers: [3, 2, 0, 0, 0, 1], baseFret: 1 },
  'G_m7': { frets: [3, 5, 3, 3, 3, 3], fingers: [1, 3, 1, 1, 1, 1], baseFret: 3, barres: [{ fret: 3, fromString: 1, toString: 6 }] },
  'G_sus4': { frets: [3, 3, 0, 0, 1, 3], fingers: [2, 3, 0, 0, 1, 4], baseFret: 1 },
  'G_sus2': { frets: [3, 0, 0, 0, 3, 3], fingers: [1, 0, 0, 0, 3, 4], baseFret: 1 },
  'G_5': { frets: [3, 5, 5, -1, -1, -1], fingers: [1, 3, 4, 0, 0, 0], baseFret: 3 },
  'G_add9': { frets: [3, 2, 0, 2, 0, 3], fingers: [3, 2, 0, 1, 0, 4], baseFret: 1 },

  // A
  'A_major': { frets: [-1, 0, 2, 2, 2, 0], fingers: [0, 0, 1, 2, 3, 0], baseFret: 1 },
  'A_minor': { frets: [-1, 0, 2, 2, 1, 0], fingers: [0, 0, 2, 3, 1, 0], baseFret: 1 },
  'A_7': { frets: [-1, 0, 2, 0, 2, 0], fingers: [0, 0, 2, 0, 3, 0], baseFret: 1 },
  'A_maj7': { frets: [-1, 0, 2, 1, 2, 0], fingers: [0, 0, 2, 1, 3, 0], baseFret: 1 },
  'A_m7': { frets: [-1, 0, 2, 0, 1, 0], fingers: [0, 0, 2, 0, 1, 0], baseFret: 1 },
  'A_sus4': { frets: [-1, 0, 2, 2, 3, 0], fingers: [0, 0, 1, 2, 4, 0], baseFret: 1 },
  'A_sus2': { frets: [-1, 0, 2, 2, 0, 0], fingers: [0, 0, 1, 2, 0, 0], baseFret: 1 },
  'A_5': { frets: [-1, 0, 2, 2, -1, -1], fingers: [0, 0, 1, 2, 0, 0], baseFret: 1 },
  'A_9': { frets: [-1, 0, 2, 4, 2, 0], fingers: [0, 0, 1, 3, 2, 0], baseFret: 1 },

  // B
  'B_major': { frets: [-1, 2, 4, 4, 4, 2], fingers: [0, 1, 2, 3, 4, 1], baseFret: 2, barres: [{ fret: 2, fromString: 1, toString: 5 }] },
  'B_minor': { frets: [-1, 2, 4, 4, 3, 2], fingers: [0, 1, 3, 4, 2, 1], baseFret: 2, barres: [{ fret: 2, fromString: 1, toString: 5 }] },
  'B_7': { frets: [-1, 2, 1, 2, 0, 2], fingers: [0, 2, 1, 3, 0, 4], baseFret: 1 },
  'B_maj7': { frets: [-1, 2, 4, 3, 4, 2], fingers: [0, 1, 3, 2, 4, 1], baseFret: 2, barres: [{ fret: 2, fromString: 1, toString: 5 }] },
  'B_m7': { frets: [-1, 2, 4, 2, 3, 2], fingers: [0, 1, 3, 1, 2, 1], baseFret: 2, barres: [{ fret: 2, fromString: 1, toString: 5 }] },
  'B_5': { frets: [-1, 2, 4, 4, -1, -1], fingers: [0, 1, 3, 4, 0, 0], baseFret: 2 }
};

/**
 * Standard chord shapes library for Ukulélé (G C E A)
 * [string4 (G), string3 (C), string2 (E), string1 (A)]
 */
const UKULELE_SHAPES: Record<string, { frets: number[]; fingers?: number[]; baseFret?: number }> = {
  'C_major': { frets: [0, 0, 0, 3], fingers: [0, 0, 0, 3], baseFret: 1 },
  'C_minor': { frets: [0, 3, 3, 3], fingers: [0, 1, 2, 3], baseFret: 1 },
  'C_7': { frets: [0, 0, 0, 1], fingers: [0, 0, 0, 1], baseFret: 1 },
  'C_maj7': { frets: [0, 0, 0, 2], fingers: [0, 0, 0, 2], baseFret: 1 },
  'C_m7': { frets: [3, 3, 3, 3], fingers: [1, 1, 1, 1], baseFret: 3 },
  'C_sus4': { frets: [0, 0, 1, 3], fingers: [0, 0, 1, 3], baseFret: 1 },
  'C_5': { frets: [0, 0, 3, 3], fingers: [0, 0, 2, 3], baseFret: 1 },

  'D_major': { frets: [2, 2, 2, 0], fingers: [1, 2, 3, 0], baseFret: 1 },
  'D_minor': { frets: [2, 2, 1, 0], fingers: [2, 3, 1, 0], baseFret: 1 },
  'D_7': { frets: [2, 2, 2, 3], fingers: [1, 2, 3, 4], baseFret: 1 },
  'D_maj7': { frets: [2, 2, 2, 4], fingers: [1, 2, 3, 4], baseFret: 1 },
  'D_m7': { frets: [2, 2, 1, 3], fingers: [2, 3, 1, 4], baseFret: 1 },

  'E_major': { frets: [4, 4, 4, 2], fingers: [2, 3, 4, 1], baseFret: 1 },
  'E_minor': { frets: [0, 4, 3, 2], fingers: [0, 3, 2, 1], baseFret: 1 },
  'E_7': { frets: [1, 2, 0, 2], fingers: [1, 2, 0, 3], baseFret: 1 },
  'E_maj7': { frets: [1, 3, 0, 2], fingers: [1, 3, 0, 2], baseFret: 1 },
  'E_m7': { frets: [0, 2, 0, 2], fingers: [0, 1, 0, 2], baseFret: 1 },

  'F_major': { frets: [2, 0, 1, 0], fingers: [2, 0, 1, 0], baseFret: 1 },
  'F_minor': { frets: [1, 0, 1, 3], fingers: [1, 0, 2, 4], baseFret: 1 },
  'F_7': { frets: [2, 3, 1, 0], fingers: [2, 4, 1, 0], baseFret: 1 },
  'F_maj7': { frets: [2, 4, 1, 0], fingers: [2, 4, 1, 0], baseFret: 1 },
  'F_m7': { frets: [1, 3, 1, 3], fingers: [1, 3, 2, 4], baseFret: 1 },

  'G_major': { frets: [0, 2, 3, 2], fingers: [0, 1, 3, 2], baseFret: 1 },
  'G_minor': { frets: [0, 2, 3, 1], fingers: [0, 2, 3, 1], baseFret: 1 },
  'G_7': { frets: [0, 2, 1, 2], fingers: [0, 2, 1, 3], baseFret: 1 },
  'G_maj7': { frets: [0, 2, 2, 2], fingers: [0, 1, 2, 3], baseFret: 1 },
  'G_m7': { frets: [0, 2, 1, 1], fingers: [0, 2, 1, 1], baseFret: 1 },

  'A_major': { frets: [2, 1, 0, 0], fingers: [2, 1, 0, 0], baseFret: 1 },
  'A_minor': { frets: [2, 0, 0, 0], fingers: [2, 0, 0, 0], baseFret: 1 },
  'A_7': { frets: [0, 1, 0, 0], fingers: [0, 1, 0, 0], baseFret: 1 },
  'A_maj7': { frets: [1, 1, 0, 0], fingers: [1, 2, 0, 0], baseFret: 1 },
  'A_m7': { frets: [0, 0, 0, 0], fingers: [0, 0, 0, 0], baseFret: 1 },

  'B_major': { frets: [4, 3, 2, 2], fingers: [3, 2, 1, 1], baseFret: 1 },
  'B_minor': { frets: [4, 2, 2, 2], fingers: [3, 1, 1, 1], baseFret: 1 },
  'B_7': { frets: [2, 3, 2, 2], fingers: [1, 2, 1, 1], baseFret: 1 }
};

/**
 * Standard shapes for Bass (E A D G) - root + octave / fifth voicings
 */
const BASS_SHAPES: Record<string, { frets: number[]; fingers?: number[]; baseFret?: number }> = {
  'C_major': { frets: [-1, 3, 2, 5], fingers: [0, 2, 1, 4], baseFret: 2 },
  'C_minor': { frets: [-1, 3, 1, 5], fingers: [0, 3, 1, 4], baseFret: 1 },
  'D_major': { frets: [-1, 5, 4, 7], fingers: [0, 2, 1, 4], baseFret: 4 },
  'D_minor': { frets: [-1, 5, 3, 7], fingers: [0, 3, 1, 4], baseFret: 3 },
  'E_major': { frets: [0, 2, 2, 1], fingers: [0, 2, 3, 1], baseFret: 1 },
  'E_minor': { frets: [0, 2, 2, 0], fingers: [0, 2, 3, 0], baseFret: 1 },
  'F_major': { frets: [1, 3, 3, 2], fingers: [1, 3, 4, 2], baseFret: 1 },
  'G_major': { frets: [3, 2, 0, 0], fingers: [2, 1, 0, 0], baseFret: 1 },
  'A_major': { frets: [-1, 0, 2, 2], fingers: [0, 0, 1, 2], baseFret: 1 },
  'A_minor': { frets: [-1, 0, 2, 1], fingers: [0, 0, 2, 1], baseFret: 1 },
  'B_minor': { frets: [-1, 2, 4, 4], fingers: [0, 1, 3, 4], baseFret: 1 }
};

/**
 * Compute pitch classes and notes for any chord root + quality
 */
export function getChordNotes(root: NoteName, quality: ChordQuality): NoteName[] {
  const qInfo = CHORD_QUALITIES.find(q => q.id === quality) || CHORD_QUALITIES[0];
  const rootIdx = NOTE_NAMES.indexOf(root);

  return qInfo.intervals.map(interval => {
    const noteIdx = (rootIdx + interval) % 12;
    return NOTE_NAMES[noteIdx];
  });
}

/**
 * Transpose guitar frets shape to match any root note via barre transposition
 */
function deriveTransposedGuitarVoicing(root: NoteName, quality: ChordQuality): ChordVoicing {
  const rootIdx = NOTE_NAMES.indexOf(root);

  // Try direct shape first (C, D, E, F, G, A, B)
  const key = `${root}_${quality}`;
  if (GUITAR_SHAPES[key]) {
    const s = GUITAR_SHAPES[key];
    return {
      positionName: s.baseFret && s.baseFret > 1 ? `Position Case ${s.baseFret}` : 'Position Ouverte',
      frets: s.frets,
      fingers: s.fingers,
      baseFret: s.baseFret || 1,
      barres: s.barres,
      notes: computeGuitarFretNotes(s.frets)
    };
  }

  // Derive barre shape from E (root on 6th string) or A (root on 5th string)
  // Root on 6th string (E = 0, F = 1, F# = 2, G = 3, G# = 4, A = 5, Bb = 6, B = 7...)
  const eRootIdx = NOTE_NAMES.indexOf('E');
  const shiftFromE = (rootIdx - eRootIdx + 12) % 12;

  const baseEKey = `E_${quality}`;
  const baseShapeE = GUITAR_SHAPES[baseEKey] || GUITAR_SHAPES['E_major'];

  const barreFrets = baseShapeE.frets.map(f => (f === -1 ? -1 : f + shiftFromE));
  return {
    positionName: `Barré Case ${shiftFromE}`,
    frets: barreFrets,
    baseFret: Math.max(1, shiftFromE),
    barres: shiftFromE > 0 ? [{ fret: shiftFromE, fromString: 1, toString: 6 }] : undefined,
    notes: computeGuitarFretNotes(barreFrets)
  };
}

/**
 * Derive Ukulele voicing
 */
function deriveTransposedUkuleleVoicing(root: NoteName, quality: ChordQuality): ChordVoicing {
  const key = `${root}_${quality}`;
  if (UKULELE_SHAPES[key]) {
    const s = UKULELE_SHAPES[key];
    return {
      positionName: s.baseFret && s.baseFret > 1 ? `Position Case ${s.baseFret}` : 'Position Ouverte',
      frets: s.frets,
      fingers: s.fingers,
      baseFret: s.baseFret || 1,
      notes: computeUkuleleFretNotes(s.frets)
    };
  }

  const rootIdx = NOTE_NAMES.indexOf(root);
  const cRootIdx = NOTE_NAMES.indexOf('C');
  const shift = (rootIdx - cRootIdx + 12) % 12;

  const baseKey = `C_${quality}`;
  const baseShape = UKULELE_SHAPES[baseKey] || UKULELE_SHAPES['C_major'];
  const shiftedFrets = baseShape.frets.map(f => (f === -1 ? -1 : f + shift));

  return {
    positionName: `Position Case ${shift || 1}`,
    frets: shiftedFrets,
    baseFret: Math.max(1, shift),
    notes: computeUkuleleFretNotes(shiftedFrets)
  };
}

/**
 * Derive Bass voicing
 */
function deriveTransposedBassVoicing(root: NoteName, quality: ChordQuality): ChordVoicing {
  const key = `${root}_${quality}`;
  if (BASS_SHAPES[key]) {
    const s = BASS_SHAPES[key];
    return {
      positionName: 'Position Standard',
      frets: s.frets,
      fingers: s.fingers,
      baseFret: s.baseFret || 1,
      notes: computeBassFretNotes(s.frets)
    };
  }

  const rootIdx = NOTE_NAMES.indexOf(root);
  // Root on 4th string (E)
  const eRootIdx = NOTE_NAMES.indexOf('E');
  const fretOnE = (rootIdx - eRootIdx + 12) % 12;
  const isMinor = quality.includes('m') && !quality.includes('maj');

  const frets = [fretOnE, fretOnE + 2, isMinor ? fretOnE + (fretOnE > 7 ? -2 : 0) : fretOnE + 2, -1];
  return {
    positionName: `Fondamentale Case ${fretOnE}`,
    frets,
    baseFret: Math.max(1, fretOnE),
    notes: computeBassFretNotes(frets)
  };
}

/**
 * Calculate precise notes for standard guitar strings
 */
function computeGuitarFretNotes(frets: number[]): { note: NoteName; octave: number }[] {
  // Strings: E2, A2, D3, G3, B3, E4
  const openStrings: { note: NoteName; octave: number; semitones: number }[] = [
    { note: 'E', octave: 2, semitones: 40 },
    { note: 'A', octave: 2, semitones: 45 },
    { note: 'D', octave: 3, semitones: 50 },
    { note: 'G', octave: 3, semitones: 55 },
    { note: 'B', octave: 3, semitones: 59 },
    { note: 'E', octave: 4, semitones: 64 }
  ];

  const result: { note: NoteName; octave: number }[] = [];
  frets.forEach((f, idx) => {
    if (f >= 0 && openStrings[idx]) {
      const totalSemi = openStrings[idx].semitones + f;
      const noteIdx = totalSemi % 12;
      const octave = Math.floor(totalSemi / 12) - 1;
      result.push({ note: NOTE_NAMES[noteIdx], octave });
    }
  });
  return result;
}

function computeUkuleleFretNotes(frets: number[]): { note: NoteName; octave: number }[] {
  // G4 (67), C4 (60), E4 (64), A4 (69)
  const openStrings = [67, 60, 64, 69];
  const result: { note: NoteName; octave: number }[] = [];
  frets.forEach((f, idx) => {
    if (f >= 0) {
      const semi = openStrings[idx] + f;
      result.push({ note: NOTE_NAMES[semi % 12], octave: Math.floor(semi / 12) - 1 });
    }
  });
  return result;
}

function computeBassFretNotes(frets: number[]): { note: NoteName; octave: number }[] {
  // E1 (28), A1 (33), D2 (38), G2 (43)
  const openStrings = [28, 33, 38, 43];
  const result: { note: NoteName; octave: number }[] = [];
  frets.forEach((f, idx) => {
    if (f >= 0) {
      const semi = openStrings[idx] + f;
      result.push({ note: NOTE_NAMES[semi % 12], octave: Math.floor(semi / 12) - 1 });
    }
  });
  return result;
}

/**
 * Master Chord Lookup: generates complete chord details for any root and quality
 */
export function getChordDetails(
  root: NoteName, 
  quality: ChordQuality, 
  notation: NotationSystem = 'solfege'
): ChordDefinition {
  const qInfo = CHORD_QUALITIES.find(q => q.id === quality) || CHORD_QUALITIES[0];
  const rootLabel = notation === 'solfege' ? SOLFEGE_MAP[root] : root;
  const notesList = getChordNotes(root, quality);

  const guitarVoicing = deriveTransposedGuitarVoicing(root, quality);
  const ukuleleVoicing = deriveTransposedUkuleleVoicing(root, quality);
  const bassVoicing = deriveTransposedBassVoicing(root, quality);

  // Piano voicing (keyboard keys in octave 4)
  const pianoVoicing: ChordVoicing = {
    positionName: 'Accord Fondamental Clavier',
    frets: [],
    baseFret: 1,
    notes: notesList.map((n, idx) => ({
      note: n,
      octave: idx === 0 ? 4 : (NOTE_NAMES.indexOf(n) < NOTE_NAMES.indexOf(root) ? 5 : 4)
    }))
  };

  const mandolinVoicing: ChordVoicing = {
    positionName: 'Accord Mandoline',
    frets: [ukuleleVoicing.frets[0] || 0, ukuleleVoicing.frets[1] || 2, ukuleleVoicing.frets[2] || 3, ukuleleVoicing.frets[3] || 2],
    baseFret: 1,
    notes: ukuleleVoicing.notes
  };

  return {
    root,
    quality,
    name: `${rootLabel} ${qInfo.label}`,
    symbol: `${notation === 'solfege' ? SOLFEGE_MAP[root] : root}${qInfo.suffix}`,
    qualityLabel: qInfo.label,
    formula: qInfo.formula,
    intervalsFrench: qInfo.intervals.map(semi => {
      switch (semi) {
        case 0: return 'Tonique (1)';
        case 2: return 'Seconde (2)';
        case 3: return 'Tierce Mineure (♭3)';
        case 4: return 'Tierce Majeure (3)';
        case 5: return 'Quarte Juste (4)';
        case 6: return 'Quinte Diminuée (♭5)';
        case 7: return 'Quinte Juste (5)';
        case 8: return 'Quinte Augmentée (♯5)';
        case 9: return 'Sixte (6)';
        case 10: return 'Septième Mineure (♭7)';
        case 11: return 'Septième Majeure (7)';
        case 14: return 'Neuvième (9)';
        default: return `Intervalle +${semi}`;
      }
    }),
    notesList,
    voicings: {
      guitar: [guitarVoicing],
      ukulele: [ukuleleVoicing],
      bass: [bassVoicing],
      piano: [pianoVoicing],
      mandolin: [mandolinVoicing]
    }
  };
}
