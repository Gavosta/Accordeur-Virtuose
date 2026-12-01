import { NoteName } from '../types/tuner';

export interface UltimateChordEntry {
  key: string; // e.g. "Ab", "A", "Bb", "B", "C", "Db", "D", "Eb", "E", "F", "F#", "G"
  type: string; // "Major" | "Minor" | "6" | "7" | "9" | "m6" | "m7" | "maj7" | "dim" | "aug" | "sus4"
  symbol: string; // e.g. "Abm7", "Cmaj7", "D+"
  baseFret: number; // 1 = nut, >1 = starts at that fret (e.g. 3fr, 4fr)
  frets: number[]; // 6 strings [s6, s5, s4, s3, s2, s1] -1=mute (x), 0=open (o), >0=fret
  fingers?: number[];
  notes?: { note: NoteName; octave: number }[];
}

export const CHART_KEYS = [
  'Ab', 'A', 'Bb', 'B', 'C', 'Db', 'D', 'Eb', 'E', 'F', 'F#', 'G'
];

export const CHROMATIC_KEYS = [
  'C', 'Db', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'Ab', 'A', 'Bb', 'B'
];

export const CHART_TYPES = [
  'Major', 'Minor', '6', '7', '9', 'm6', 'm7', 'maj7', 'dim', 'aug', 'sus4'
];

// Helper to calculate standard fret positions for 132 chords
export function getUltimateChartChord(keyName: string, typeName: string): UltimateChordEntry {
  const rootMidiOffsets: Record<string, number> = {
    'C': 0, 'Db': 1, 'D': 2, 'Eb': 3, 'E': 4, 'F': 5,
    'F#': 6, 'G': 7, 'Ab': 8, 'A': 9, 'Bb': 10, 'B': 11
  };

  const rootOffset = rootMidiOffsets[keyName] ?? 0;

  // Specific high-accuracy fret definitions for standard guitar shapes
  // 1. Open positions for open keys
  if (keyName === 'C') {
    switch (typeName) {
      case 'Major': return { key: keyName, type: typeName, symbol: 'C', baseFret: 1, frets: [-1, 3, 2, 0, 1, 0] };
      case 'Minor': return { key: keyName, type: typeName, symbol: 'Cm', baseFret: 3, frets: [-1, 3, 5, 5, 4, 3] };
      case '6': return { key: keyName, type: typeName, symbol: 'C6', baseFret: 1, frets: [-1, 3, 2, 2, 1, 0] };
      case '7': return { key: keyName, type: typeName, symbol: 'C7', baseFret: 1, frets: [-1, 3, 2, 3, 1, 0] };
      case '9': return { key: keyName, type: typeName, symbol: 'C9', baseFret: 3, frets: [-1, 3, 2, 3, 3, 3] };
      case 'm6': return { key: keyName, type: typeName, symbol: 'Cm6', baseFret: 3, frets: [-1, 3, 5, 3, 4, 5] };
      case 'm7': return { key: keyName, type: typeName, symbol: 'Cm7', baseFret: 3, frets: [-1, 3, 5, 3, 4, 3] };
      case 'maj7': return { key: keyName, type: typeName, symbol: 'Cmaj7', baseFret: 1, frets: [-1, 3, 2, 0, 0, 0] };
      case 'dim': return { key: keyName, type: typeName, symbol: 'Cdim', baseFret: 3, frets: [-1, 3, 4, 3, 4, -1] };
      case 'aug': return { key: keyName, type: typeName, symbol: 'C+', baseFret: 1, frets: [-1, 3, 2, 1, 1, 0] };
      case 'sus4': return { key: keyName, type: typeName, symbol: 'Csus4', baseFret: 1, frets: [-1, 3, 3, 0, 1, 1] };
    }
  }

  if (keyName === 'A') {
    switch (typeName) {
      case 'Major': return { key: keyName, type: typeName, symbol: 'A', baseFret: 1, frets: [-1, 0, 2, 2, 2, 0] };
      case 'Minor': return { key: keyName, type: typeName, symbol: 'Am', baseFret: 1, frets: [-1, 0, 2, 2, 1, 0] };
      case '6': return { key: keyName, type: typeName, symbol: 'A6', baseFret: 1, frets: [-1, 0, 2, 2, 2, 2] };
      case '7': return { key: keyName, type: typeName, symbol: 'A7', baseFret: 1, frets: [-1, 0, 2, 0, 2, 0] };
      case '9': return { key: keyName, type: typeName, symbol: 'A9', baseFret: 1, frets: [-1, 0, 2, 4, 2, 3] };
      case 'm6': return { key: keyName, type: typeName, symbol: 'Am6', baseFret: 1, frets: [-1, 0, 2, 2, 1, 2] };
      case 'm7': return { key: keyName, type: typeName, symbol: 'Am7', baseFret: 1, frets: [-1, 0, 2, 0, 1, 0] };
      case 'maj7': return { key: keyName, type: typeName, symbol: 'Amaj7', baseFret: 1, frets: [-1, 0, 2, 1, 2, 0] };
      case 'dim': return { key: keyName, type: typeName, symbol: 'Adim', baseFret: 1, frets: [-1, 0, 1, 2, 1, -1] };
      case 'aug': return { key: keyName, type: typeName, symbol: 'A+', baseFret: 1, frets: [-1, 0, 3, 2, 2, 1] };
      case 'sus4': return { key: keyName, type: typeName, symbol: 'Asus4', baseFret: 1, frets: [-1, 0, 2, 2, 3, 0] };
    }
  }

  if (keyName === 'G') {
    switch (typeName) {
      case 'Major': return { key: keyName, type: typeName, symbol: 'G', baseFret: 1, frets: [3, 2, 0, 0, 0, 3] };
      case 'Minor': return { key: keyName, type: typeName, symbol: 'Gm', baseFret: 3, frets: [3, 5, 5, 3, 3, 3] };
      case '6': return { key: keyName, type: typeName, symbol: 'G6', baseFret: 1, frets: [3, 2, 0, 0, 0, 0] };
      case '7': return { key: keyName, type: typeName, symbol: 'G7', baseFret: 1, frets: [3, 2, 0, 0, 0, 1] };
      case '9': return { key: keyName, type: typeName, symbol: 'G9', baseFret: 1, frets: [3, 0, 0, 2, 0, 1] };
      case 'm6': return { key: keyName, type: typeName, symbol: 'Gm6', baseFret: 3, frets: [3, -1, 3, 3, 3, 3] };
      case 'm7': return { key: keyName, type: typeName, symbol: 'Gm7', baseFret: 3, frets: [3, 5, 3, 3, 3, 3] };
      case 'maj7': return { key: keyName, type: typeName, symbol: 'Gmaj7', baseFret: 1, frets: [3, 2, 0, 0, 0, 2] };
      case 'dim': return { key: keyName, type: typeName, symbol: 'Gdim', baseFret: 2, frets: [-1, -1, 2, 3, 2, 3] };
      case 'aug': return { key: keyName, type: typeName, symbol: 'G+', baseFret: 1, frets: [3, 2, 1, 0, 0, 3] };
      case 'sus4': return { key: keyName, type: typeName, symbol: 'Gsus4', baseFret: 1, frets: [3, 3, 0, 0, 1, 3] };
    }
  }

  if (keyName === 'E') {
    switch (typeName) {
      case 'Major': return { key: keyName, type: typeName, symbol: 'E', baseFret: 1, frets: [0, 2, 2, 1, 0, 0] };
      case 'Minor': return { key: keyName, type: typeName, symbol: 'Em', baseFret: 1, frets: [0, 2, 2, 0, 0, 0] };
      case '6': return { key: keyName, type: typeName, symbol: 'E6', baseFret: 1, frets: [0, 2, 2, 1, 2, 0] };
      case '7': return { key: keyName, type: typeName, symbol: 'E7', baseFret: 1, frets: [0, 2, 0, 1, 0, 0] };
      case '9': return { key: keyName, type: typeName, symbol: 'E9', baseFret: 1, frets: [0, 2, 0, 1, 0, 2] };
      case 'm6': return { key: keyName, type: typeName, symbol: 'Em6', baseFret: 1, frets: [0, 2, 2, 0, 2, 0] };
      case 'm7': return { key: keyName, type: typeName, symbol: 'Em7', baseFret: 1, frets: [0, 2, 0, 0, 0, 0] };
      case 'maj7': return { key: keyName, type: typeName, symbol: 'Emaj7', baseFret: 1, frets: [0, 2, 1, 1, 0, 0] };
      case 'dim': return { key: keyName, type: typeName, symbol: 'Edim', baseFret: 1, frets: [-1, -1, 2, 3, 2, 3] };
      case 'aug': return { key: keyName, type: typeName, symbol: 'E+', baseFret: 1, frets: [0, 3, 2, 1, 1, 0] };
      case 'sus4': return { key: keyName, type: typeName, symbol: 'Esus4', baseFret: 1, frets: [0, 2, 2, 2, 0, 0] };
    }
  }

  if (keyName === 'D') {
    switch (typeName) {
      case 'Major': return { key: keyName, type: typeName, symbol: 'D', baseFret: 1, frets: [-1, -1, 0, 2, 3, 2] };
      case 'Minor': return { key: keyName, type: typeName, symbol: 'Dm', baseFret: 1, frets: [-1, -1, 0, 2, 3, 1] };
      case '6': return { key: keyName, type: typeName, symbol: 'D6', baseFret: 1, frets: [-1, -1, 0, 2, 0, 2] };
      case '7': return { key: keyName, type: typeName, symbol: 'D7', baseFret: 1, frets: [-1, -1, 0, 2, 1, 2] };
      case '9': return { key: keyName, type: typeName, symbol: 'D9', baseFret: 4, frets: [-1, 5, 4, 5, 5, 5] };
      case 'm6': return { key: keyName, type: typeName, symbol: 'Dm6', baseFret: 1, frets: [-1, -1, 0, 2, 0, 1] };
      case 'm7': return { key: keyName, type: typeName, symbol: 'Dm7', baseFret: 1, frets: [-1, -1, 0, 2, 1, 1] };
      case 'maj7': return { key: keyName, type: typeName, symbol: 'Dmaj7', baseFret: 1, frets: [-1, -1, 0, 2, 2, 2] };
      case 'dim': return { key: keyName, type: typeName, symbol: 'Ddim', baseFret: 1, frets: [-1, -1, 0, 1, 3, 1] };
      case 'aug': return { key: keyName, type: typeName, symbol: 'D+', baseFret: 1, frets: [-1, -1, 0, 3, 3, 2] };
      case 'sus4': return { key: keyName, type: typeName, symbol: 'Dsus4', baseFret: 1, frets: [-1, -1, 0, 2, 3, 3] };
    }
  }

  // Barre shapes based on Root String (E-shape on 6th string, A-shape on 5th string)
  // E-string root fret: (rootOffset - 4 + 12) % 12
  const eFret = (rootOffset - 4 + 12) % 12 || 12;
  // A-string root fret: (rootOffset - 9 + 12) % 12
  const aFret = (rootOffset - 9 + 12) % 12 || 12;

  // Prefer the shape that sits comfortably in lower frets (1-8)
  const useEShape = eFret <= 8 || aFret > 8;
  const f = useEShape ? eFret : aFret;
  const suffix = typeName === 'Major' ? '' : typeName === 'aug' ? '+' : typeName;
  const symbol = `${keyName}${suffix}`;

  if (useEShape) {
    switch (typeName) {
      case 'Major': return { key: keyName, type: typeName, symbol, baseFret: f, frets: [f, f + 2, f + 2, f + 1, f, f] };
      case 'Minor': return { key: keyName, type: typeName, symbol, baseFret: f, frets: [f, f + 2, f + 2, f, f, f] };
      case '6': return { key: keyName, type: typeName, symbol, baseFret: f, frets: [f, -1, f + 2, f + 3, f + 2, -1] };
      case '7': return { key: keyName, type: typeName, symbol, baseFret: f, frets: [f, f + 2, f, f + 1, f, f] };
      case '9': return { key: keyName, type: typeName, symbol, baseFret: f, frets: [f, f + 2, f + 2, f + 1, f + 2, f + 2] };
      case 'm6': return { key: keyName, type: typeName, symbol, baseFret: f, frets: [f, -1, f + 2, f + 3, f + 1, -1] };
      case 'm7': return { key: keyName, type: typeName, symbol, baseFret: f, frets: [f, f + 2, f, f, f, f] };
      case 'maj7': return { key: keyName, type: typeName, symbol, baseFret: f, frets: [f, -1, f + 1, f + 1, f - 1, -1] };
      case 'dim': return { key: keyName, type: typeName, symbol, baseFret: f, frets: [f, f + 3, f + 2, f + 3, -1, -1] };
      case 'aug': return { key: keyName, type: typeName, symbol, baseFret: f, frets: [f, -1, f + 2, f + 1, f + 1, -1] };
      case 'sus4': return { key: keyName, type: typeName, symbol, baseFret: f, frets: [f, f + 2, f + 2, f + 2, f, f] };
    }
  } else {
    switch (typeName) {
      case 'Major': return { key: keyName, type: typeName, symbol, baseFret: f, frets: [-1, f, f + 2, f + 2, f + 2, f] };
      case 'Minor': return { key: keyName, type: typeName, symbol, baseFret: f, frets: [-1, f, f + 2, f + 2, f + 1, f] };
      case '6': return { key: keyName, type: typeName, symbol, baseFret: f, frets: [-1, f, f + 4, f + 2, f + 5, -1] };
      case '7': return { key: keyName, type: typeName, symbol, baseFret: f, frets: [-1, f, f + 2, f, f + 2, f] };
      case '9': return { key: keyName, type: typeName, symbol, baseFret: f, frets: [-1, f, f - 1, f, f, -1] };
      case 'm6': return { key: keyName, type: typeName, symbol, baseFret: f, frets: [-1, f, f + 2, f + 2, f + 1, f + 2] };
      case 'm7': return { key: keyName, type: typeName, symbol, baseFret: f, frets: [-1, f, f, f + 2, f + 1, f] };
      case 'maj7': return { key: keyName, type: typeName, symbol, baseFret: f, frets: [-1, f, f + 2, f + 1, f + 2, f] };
      case 'dim': return { key: keyName, type: typeName, symbol, baseFret: f, frets: [-1, f, f + 1, f, f + 1, -1] };
      case 'aug': return { key: keyName, type: typeName, symbol, baseFret: f, frets: [-1, f, f + 2, f + 1, f + 2, -1] };
      case 'sus4': return { key: keyName, type: typeName, symbol, baseFret: f, frets: [-1, f, f + 2, f + 2, f + 3, f] };
    }
  }

  return { key: keyName, type: typeName, symbol, baseFret: 1, frets: [-1, 0, 2, 2, 1, 0] };
}

// ---------------------------------------------------------------------------
// HARMONIZED KEY CHORDS (Accords par Gamme / Tonalité)
// ---------------------------------------------------------------------------
export interface KeyScaleChords {
  key: string; // "C", "G", "D", "A", "E", "F", "Am", "Em", "Dm"
  name: string; // "Do Majeur (C)", "Sol Majeur (G)"
  mode: 'major' | 'minor';
  chords: {
    degree: string; // "I", "ii", "iii", "IV", "V", "vi", "vii°"
    role: string; // "Tonique", "Sous-Dominante", "Dominante", etc.
    entry: UltimateChordEntry;
  }[];
  popularProgressions: {
    name: string;
    degrees: string[];
    chordSymbols: string[];
  }[];
}

export const HARMONIZED_KEY_CHORDS: KeyScaleChords[] = [
  {
    key: 'C',
    name: 'Do Majeur (C)',
    mode: 'major',
    chords: [
      { degree: 'I', role: 'Tonique', entry: getUltimateChartChord('C', 'Major') },
      { degree: 'ii', role: 'Sous-dominante', entry: getUltimateChartChord('D', 'Minor') },
      { degree: 'iii', role: 'Médiante', entry: getUltimateChartChord('E', 'Minor') },
      { degree: 'IV', role: 'Sous-dominante', entry: getUltimateChartChord('F', 'Major') },
      { degree: 'V', role: 'Dominante', entry: getUltimateChartChord('G', 'Major') },
      { degree: 'vi', role: 'Relative mineure', entry: getUltimateChartChord('A', 'Minor') },
      { degree: 'vii°', role: 'Sensible', entry: getUltimateChartChord('B', 'dim') }
    ],
    popularProgressions: [
      { name: 'Pop 4-Chords (I - V - vi - IV)', degrees: ['I', 'V', 'vi', 'IV'], chordSymbols: ['C', 'G', 'Am', 'F'] },
      { name: 'Classique 50s (I - vi - IV - V)', degrees: ['I', 'vi', 'IV', 'V'], chordSymbols: ['I', 'vi', 'IV', 'V'] },
      { name: 'Folk / Blues (I - IV - V)', degrees: ['I', 'IV', 'V'], chordSymbols: ['C', 'F', 'G'] },
      { name: 'Jazz (ii - V - I)', degrees: ['ii', 'V', 'I'], chordSymbols: ['Dm', 'G', 'C'] }
    ]
  },
  {
    key: 'G',
    name: 'Sol Majeur (G)',
    mode: 'major',
    chords: [
      { degree: 'I', role: 'Tonique', entry: getUltimateChartChord('G', 'Major') },
      { degree: 'ii', role: 'Sous-dominante', entry: getUltimateChartChord('A', 'Minor') },
      { degree: 'iii', role: 'Médiante', entry: getUltimateChartChord('B', 'Minor') },
      { degree: 'IV', role: 'Sous-dominante', entry: getUltimateChartChord('C', 'Major') },
      { degree: 'V', role: 'Dominante', entry: getUltimateChartChord('D', 'Major') },
      { degree: 'vi', role: 'Relative mineure', entry: getUltimateChartChord('E', 'Minor') },
      { degree: 'vii°', role: 'Sensible', entry: getUltimateChartChord('F#', 'dim') }
    ],
    popularProgressions: [
      { name: 'Pop 4-Chords (I - V - vi - IV)', degrees: ['I', 'V', 'vi', 'IV'], chordSymbols: ['G', 'D', 'Em', 'C'] },
      { name: 'Folk Classique (I - IV - V)', degrees: ['I', 'IV', 'V'], chordSymbols: ['G', 'C', 'D'] },
      { name: 'Acoustique doux (I - vi - IV - V)', degrees: ['I', 'vi', 'IV', 'V'], chordSymbols: ['G', 'Em', 'C', 'D'] }
    ]
  },
  {
    key: 'D',
    name: 'Ré Majeur (D)',
    mode: 'major',
    chords: [
      { degree: 'I', role: 'Tonique', entry: getUltimateChartChord('D', 'Major') },
      { degree: 'ii', role: 'Sous-dominante', entry: getUltimateChartChord('E', 'Minor') },
      { degree: 'iii', role: 'Médiante', entry: getUltimateChartChord('F#', 'Minor') },
      { degree: 'IV', role: 'Sous-dominante', entry: getUltimateChartChord('G', 'Major') },
      { degree: 'V', role: 'Dominante', entry: getUltimateChartChord('A', 'Major') },
      { degree: 'vi', role: 'Relative mineure', entry: getUltimateChartChord('B', 'Minor') },
      { degree: 'vii°', role: 'Sensible', entry: getUltimateChartChord('C#', 'dim') }
    ],
    popularProgressions: [
      { name: 'Pop Rock (I - V - vi - IV)', degrees: ['I', 'V', 'vi', 'IV'], chordSymbols: ['D', 'A', 'Bm', 'G'] },
      { name: 'Country / Folk (I - IV - V)', degrees: ['I', 'IV', 'V'], chordSymbols: ['D', 'G', 'A'] }
    ]
  },
  {
    key: 'A',
    name: 'La Majeur (A)',
    mode: 'major',
    chords: [
      { degree: 'I', role: 'Tonique', entry: getUltimateChartChord('A', 'Major') },
      { degree: 'ii', role: 'Sous-dominante', entry: getUltimateChartChord('B', 'Minor') },
      { degree: 'iii', role: 'Médiante', entry: getUltimateChartChord('C#', 'Minor') },
      { degree: 'IV', role: 'Sous-dominante', entry: getUltimateChartChord('D', 'Major') },
      { degree: 'V', role: 'Dominante', entry: getUltimateChartChord('E', 'Major') },
      { degree: 'vi', role: 'Relative mineure', entry: getUltimateChartChord('F#', 'Minor') },
      { degree: 'vii°', role: 'Sensible', entry: getUltimateChartChord('G#', 'dim') }
    ],
    popularProgressions: [
      { name: 'Rock n Roll (I - IV - V)', degrees: ['I', 'IV', 'V'], chordSymbols: ['A', 'D', 'E'] },
      { name: 'Pop Ballad (I - V - vi - IV)', degrees: ['I', 'V', 'vi', 'IV'], chordSymbols: ['A', 'E', 'F#m', 'D'] }
    ]
  },
  {
    key: 'E',
    name: 'Mi Majeur (E)',
    mode: 'major',
    chords: [
      { degree: 'I', role: 'Tonique', entry: getUltimateChartChord('E', 'Major') },
      { degree: 'ii', role: 'Sous-dominante', entry: getUltimateChartChord('F#', 'Minor') },
      { degree: 'iii', role: 'Médiante', entry: getUltimateChartChord('G#', 'Minor') },
      { degree: 'IV', role: 'Sous-dominante', entry: getUltimateChartChord('A', 'Major') },
      { degree: 'V', role: 'Dominante', entry: getUltimateChartChord('B', 'Major') },
      { degree: 'vi', role: 'Relative mineure', entry: getUltimateChartChord('C#', 'Minor') },
      { degree: 'vii°', role: 'Sensible', entry: getUltimateChartChord('D#', 'dim') }
    ],
    popularProgressions: [
      { name: 'Blues / Rock (I - IV - V)', degrees: ['I', 'IV', 'V'], chordSymbols: ['E', 'A', 'B'] },
      { name: 'Epic Anthem (I - V - vi - IV)', degrees: ['I', 'V', 'vi', 'IV'], chordSymbols: ['E', 'B', 'C#m', 'A'] }
    ]
  },
  {
    key: 'F',
    name: 'Fa Majeur (F)',
    mode: 'major',
    chords: [
      { degree: 'I', role: 'Tonique', entry: getUltimateChartChord('F', 'Major') },
      { degree: 'ii', role: 'Sous-dominante', entry: getUltimateChartChord('G', 'Minor') },
      { degree: 'iii', role: 'Médiante', entry: getUltimateChartChord('A', 'Minor') },
      { degree: 'IV', role: 'Sous-dominante', entry: getUltimateChartChord('Bb', 'Major') },
      { degree: 'V', role: 'Dominante', entry: getUltimateChartChord('C', 'Major') },
      { degree: 'vi', role: 'Relative mineure', entry: getUltimateChartChord('D', 'Minor') },
      { degree: 'vii°', role: 'Sensible', entry: getUltimateChartChord('E', 'dim') }
    ],
    popularProgressions: [
      { name: 'Standard (I - IV - V)', degrees: ['I', 'IV', 'V'], chordSymbols: ['F', 'Bb', 'C'] },
      { name: 'Pop Ballad (I - V - vi - IV)', degrees: ['I', 'V', 'vi', 'IV'], chordSymbols: ['F', 'C', 'Dm', 'Bb'] }
    ]
  },
  {
    key: 'Am',
    name: 'La Mineur (Am)',
    mode: 'minor',
    chords: [
      { degree: 'i', role: 'Tonique mineure', entry: getUltimateChartChord('A', 'Minor') },
      { degree: 'ii°', role: 'Diminué', entry: getUltimateChartChord('B', 'dim') },
      { degree: 'III', role: 'Relative majeure', entry: getUltimateChartChord('C', 'Major') },
      { degree: 'iv', role: 'Sous-dominante mineure', entry: getUltimateChartChord('D', 'Minor') },
      { degree: 'v / V7', role: 'Dominante', entry: getUltimateChartChord('E', '7') },
      { degree: 'VI', role: 'Sous-médiante', entry: getUltimateChartChord('F', 'Major') },
      { degree: 'VII', role: 'Sous-tonique', entry: getUltimateChartChord('G', 'Major') }
    ],
    popularProgressions: [
      { name: 'Andalouse / Flamenco (i - VII - VI - V)', degrees: ['i', 'VII', 'VI', 'V'], chordSymbols: ['Am', 'G', 'F', 'E'] },
      { name: 'Pop Triste (i - VI - III - VII)', degrees: ['i', 'VI', 'III', 'VII'], chordSymbols: ['Am', 'F', 'C', 'G'] },
      { name: 'Mineur Classique (i - iv - V7)', degrees: ['i', 'iv', 'V7'], chordSymbols: ['Am', 'Dm', 'E7'] }
    ]
  },
  {
    key: 'Em',
    name: 'Mi Mineur (Em)',
    mode: 'minor',
    chords: [
      { degree: 'i', role: 'Tonique mineure', entry: getUltimateChartChord('E', 'Minor') },
      { degree: 'ii°', role: 'Diminué', entry: getUltimateChartChord('F#', 'dim') },
      { degree: 'III', role: 'Relative majeure', entry: getUltimateChartChord('G', 'Major') },
      { degree: 'iv', role: 'Sous-dominante mineure', entry: getUltimateChartChord('A', 'Minor') },
      { degree: 'v / V7', role: 'Dominante', entry: getUltimateChartChord('B', '7') },
      { degree: 'VI', role: 'Sous-médiante', entry: getUltimateChartChord('C', 'Major') },
      { degree: 'VII', role: 'Sous-tonique', entry: getUltimateChartChord('D', 'Major') }
    ],
    popularProgressions: [
      { name: 'Rock Sombre (i - VI - III - VII)', degrees: ['i', 'VI', 'III', 'VII'], chordSymbols: ['Em', 'C', 'G', 'D'] },
      { name: 'Ballad acoustique (i - iv - V7)', degrees: ['i', 'iv', 'V7'], chordSymbols: ['Em', 'Am', 'B7'] }
    ]
  },
  {
    key: 'Dm',
    name: 'Ré Mineur (Dm)',
    mode: 'minor',
    chords: [
      { degree: 'i', role: 'Tonique mineure', entry: getUltimateChartChord('D', 'Minor') },
      { degree: 'ii°', role: 'Diminué', entry: getUltimateChartChord('E', 'dim') },
      { degree: 'III', role: 'Relative majeure', entry: getUltimateChartChord('F', 'Major') },
      { degree: 'iv', role: 'Sous-dominante mineure', entry: getUltimateChartChord('G', 'Minor') },
      { degree: 'v / V7', role: 'Dominante', entry: getUltimateChartChord('A', '7') },
      { degree: 'VI', role: 'Sous-médiante', entry: getUltimateChartChord('Bb', 'Major') },
      { degree: 'VII', role: 'Sous-tonique', entry: getUltimateChartChord('C', 'Major') }
    ],
    popularProgressions: [
      { name: 'Triste & Émouvant (i - VI - III - VII)', degrees: ['i', 'VI', 'III', 'VII'], chordSymbols: ['Dm', 'Bb', 'F', 'C'] },
      { name: 'Classique Baroque (i - iv - V7)', degrees: ['i', 'iv', 'V7'], chordSymbols: ['Dm', 'Gm', 'A7'] }
    ]
  }
];

export interface TonalityOption {
  id: string;        // e.g. "C", "G", "Am", "F#m"
  root: string;      // Normalized chart key e.g. "C", "F#", "Bb"
  mode: 'major' | 'minor';
  label: string;     // Display label e.g. "G (Sol Majeur)"
  semitone: number;  // 0..11 relative to C
}

export const ALL_TONALITY_OPTIONS: TonalityOption[] = [
  // Major Keys
  { id: 'C', root: 'C', mode: 'major', label: 'C — Do Majeur', semitone: 0 },
  { id: 'Db', root: 'Db', mode: 'major', label: 'C# / Db — Ré♭ Majeur', semitone: 1 },
  { id: 'D', root: 'D', mode: 'major', label: 'D — Ré Majeur', semitone: 2 },
  { id: 'Eb', root: 'Eb', mode: 'major', label: 'Eb — Mi♭ Majeur', semitone: 3 },
  { id: 'E', root: 'E', mode: 'major', label: 'E — Mi Majeur', semitone: 4 },
  { id: 'F', root: 'F', mode: 'major', label: 'F — Fa Majeur', semitone: 5 },
  { id: 'F#', root: 'F#', mode: 'major', label: 'F# / Gb — Fa♯ Majeur', semitone: 6 },
  { id: 'G', root: 'G', mode: 'major', label: 'G — Sol Majeur', semitone: 7 },
  { id: 'Ab', root: 'Ab', mode: 'major', label: 'Ab — La♭ Majeur', semitone: 8 },
  { id: 'A', root: 'A', mode: 'major', label: 'A — La Majeur', semitone: 9 },
  { id: 'Bb', root: 'Bb', mode: 'major', label: 'Bb — Si♭ Majeur', semitone: 10 },
  { id: 'B', root: 'B', mode: 'major', label: 'B — Si Majeur', semitone: 11 },
  // Minor Keys
  { id: 'Cm', root: 'C', mode: 'minor', label: 'Cm — Do Mineur', semitone: 0 },
  { id: 'Dbm', root: 'Db', mode: 'minor', label: 'C#m — Do♯ Mineur', semitone: 1 },
  { id: 'Dm', root: 'D', mode: 'minor', label: 'Dm — Ré Mineur', semitone: 2 },
  { id: 'Ebm', root: 'Eb', mode: 'minor', label: 'Ebm — Mi♭ Mineur', semitone: 3 },
  { id: 'Em', root: 'E', mode: 'minor', label: 'Em — Mi Mineur', semitone: 4 },
  { id: 'Fm', root: 'F', mode: 'minor', label: 'Fm — Fa Mineur', semitone: 5 },
  { id: 'F#m', root: 'F#', mode: 'minor', label: 'F#m — Fa♯ Mineur', semitone: 6 },
  { id: 'Gm', root: 'G', mode: 'minor', label: 'Gm — Sol Mineur', semitone: 7 },
  { id: 'Abm', root: 'Ab', mode: 'minor', label: 'G#m / Abm — Sol♯ Mineur', semitone: 8 },
  { id: 'Am', root: 'A', mode: 'minor', label: 'Am — La Mineur', semitone: 9 },
  { id: 'Bbm', root: 'Bb', mode: 'minor', label: 'Bbm — Si♭ Mineur', semitone: 10 },
  { id: 'Bm', root: 'B', mode: 'minor', label: 'Bm — Si Mineur', semitone: 11 }
];

const NOTE_TO_SEMITONE: Record<string, number> = {
  'C': 0, 'B#': 0,
  'C#': 1, 'Db': 1,
  'D': 2,
  'D#': 3, 'Eb': 3,
  'E': 4, 'Fb': 4,
  'F': 5, 'E#': 5,
  'F#': 6, 'Gb': 6,
  'G': 7,
  'G#': 8, 'Ab': 8,
  'A': 9,
  'A#': 10, 'Bb': 10,
  'B': 11, 'Cb': 11
};

export function normalizeTonalityId(rawKey?: string): string {
  if (!rawKey) return 'C';
  const cleaned = rawKey.trim().replace(/\s+/g, '');
  const match = cleaned.match(/^([A-G][b#]?)(m|min|minor|maj|major)?/i);
  if (!match) return 'C';

  const semitone = NOTE_TO_SEMITONE[match[1]] ?? 0;
  const q = (match[2] || '').toLowerCase();
  const isMinor = q === 'm' || q === 'min' || q === 'minor';

  const found = ALL_TONALITY_OPTIONS.find(
    opt => opt.semitone === semitone && opt.mode === (isMinor ? 'minor' : 'major')
  );
  return found ? found.id : 'C';
}

export function shiftTonalityBySemitones(baseKeyId: string, semitones: number): TonalityOption {
  const normalized = normalizeTonalityId(baseKeyId);
  const baseOpt = ALL_TONALITY_OPTIONS.find(o => o.id === normalized) || ALL_TONALITY_OPTIONS[0];
  const targetSemitone = ((baseOpt.semitone + semitones) % 12 + 12) % 12;
  return (
    ALL_TONALITY_OPTIONS.find(o => o.semitone === targetSemitone && o.mode === baseOpt.mode) ||
    ALL_TONALITY_OPTIONS[0]
  );
}

export function getShortestSemitoneShift(fromKeyId: string, toKeyId: string): number {
  const fromOpt = ALL_TONALITY_OPTIONS.find(o => o.id === normalizeTonalityId(fromKeyId)) || ALL_TONALITY_OPTIONS[0];
  const toOpt = ALL_TONALITY_OPTIONS.find(o => o.id === normalizeTonalityId(toKeyId)) || ALL_TONALITY_OPTIONS[0];
  let diff = (toOpt.semitone - fromOpt.semitone + 12) % 12;
  if (diff > 6) diff -= 12;
  return diff;
}

export interface KeyChordItem {
  degree: string;
  role: string;
  category: 'diatonic' | 'extension';
  entry: UltimateChordEntry;
}

/**
 * Generates ALL possible diatonic and harmonically compatible chords (with fret shapes)
 * for any of the 24 Major or Minor keys.
 */
export function getAllPossibleChordsForKey(keyId: string): {
  tonality: TonalityOption;
  diatonic: KeyChordItem[];
  extensions: KeyChordItem[];
} {
  const normalized = normalizeTonalityId(keyId);
  const tonality = ALL_TONALITY_OPTIONS.find(o => o.id === normalized) || ALL_TONALITY_OPTIONS[0];
  const rootSemitone = tonality.semitone;

  const getKeyAtInterval = (semitoneOffset: number): string => {
    return CHROMATIC_KEYS[(rootSemitone + semitoneOffset) % 12];
  };

  if (tonality.mode === 'major') {
    const I = getKeyAtInterval(0);
    const ii = getKeyAtInterval(2);
    const iii = getKeyAtInterval(4);
    const IV = getKeyAtInterval(5);
    const V = getKeyAtInterval(7);
    const vi = getKeyAtInterval(9);
    const vii = getKeyAtInterval(11);

    const diatonic: KeyChordItem[] = [
      { degree: 'I', role: 'Tonique', category: 'diatonic', entry: getUltimateChartChord(I, 'Major') },
      { degree: 'ii', role: 'Sus-tonique', category: 'diatonic', entry: getUltimateChartChord(ii, 'Minor') },
      { degree: 'iii', role: 'Médiante', category: 'diatonic', entry: getUltimateChartChord(iii, 'Minor') },
      { degree: 'IV', role: 'Sous-dominante', category: 'diatonic', entry: getUltimateChartChord(IV, 'Major') },
      { degree: 'V', role: 'Dominante', category: 'diatonic', entry: getUltimateChartChord(V, 'Major') },
      { degree: 'vi', role: 'Relative mineure', category: 'diatonic', entry: getUltimateChartChord(vi, 'Minor') },
      { degree: 'vii°', role: 'Sensible', category: 'diatonic', entry: getUltimateChartChord(vii, 'dim') }
    ];

    const extensions: KeyChordItem[] = [
      { degree: 'Imaj7', role: 'Tonique 7e Maj', category: 'extension', entry: getUltimateChartChord(I, 'maj7') },
      { degree: 'I6', role: 'Tonique 6e', category: 'extension', entry: getUltimateChartChord(I, '6') },
      { degree: 'Isus4', role: 'Tonique sus4', category: 'extension', entry: getUltimateChartChord(I, 'sus4') },
      { degree: 'ii7', role: 'Sous-dom. m7', category: 'extension', entry: getUltimateChartChord(ii, 'm7') },
      { degree: 'iii7', role: 'Médiante m7', category: 'extension', entry: getUltimateChartChord(iii, 'm7') },
      { degree: 'IVmaj7', role: 'IV 7e Maj', category: 'extension', entry: getUltimateChartChord(IV, 'maj7') },
      { degree: 'IV6', role: 'IV 6e', category: 'extension', entry: getUltimateChartChord(IV, '6') },
      { degree: 'V7', role: 'Dominante 7', category: 'extension', entry: getUltimateChartChord(V, '7') },
      { degree: 'V9', role: 'Dominante 9', category: 'extension', entry: getUltimateChartChord(V, '9') },
      { degree: 'Vsus4', role: 'Dominante sus4', category: 'extension', entry: getUltimateChartChord(V, 'sus4') },
      { degree: 'vi7', role: 'Relative m7', category: 'extension', entry: getUltimateChartChord(vi, 'm7') },
      { degree: 'I+', role: 'Augmenté (passage)', category: 'extension', entry: getUltimateChartChord(I, 'aug') }
    ];

    return { tonality, diatonic, extensions };
  }

  // Natural / Harmonic Minor mode
  const i = getKeyAtInterval(0);
  const ii = getKeyAtInterval(2);
  const III = getKeyAtInterval(3);
  const iv = getKeyAtInterval(5);
  const v = getKeyAtInterval(7);
  const VI = getKeyAtInterval(8);
  const VII = getKeyAtInterval(10);

  const diatonic: KeyChordItem[] = [
    { degree: 'i', role: 'Tonique mineure', category: 'diatonic', entry: getUltimateChartChord(i, 'Minor') },
    { degree: 'ii°', role: 'Diminué', category: 'diatonic', entry: getUltimateChartChord(ii, 'dim') },
    { degree: 'III', role: 'Relative majeure', category: 'diatonic', entry: getUltimateChartChord(III, 'Major') },
    { degree: 'iv', role: 'Sous-dominante', category: 'diatonic', entry: getUltimateChartChord(iv, 'Minor') },
    { degree: 'v', role: 'Dominante min.', category: 'diatonic', entry: getUltimateChartChord(v, 'Minor') },
    { degree: 'VI', role: 'Sous-médiante', category: 'diatonic', entry: getUltimateChartChord(VI, 'Major') },
    { degree: 'VII', role: 'Sous-tonique', category: 'diatonic', entry: getUltimateChartChord(VII, 'Major') }
  ];

  const extensions: KeyChordItem[] = [
    { degree: 'V7', role: 'Dominante harm. 7', category: 'extension', entry: getUltimateChartChord(v, '7') },
    { degree: 'V', role: 'Dominante majeure', category: 'extension', entry: getUltimateChartChord(v, 'Major') },
    { degree: 'im7', role: 'Tonique m7', category: 'extension', entry: getUltimateChartChord(i, 'm7') },
    { degree: 'im6', role: 'Tonique m6', category: 'extension', entry: getUltimateChartChord(i, 'm6') },
    { degree: 'isus4', role: 'Tonique sus4', category: 'extension', entry: getUltimateChartChord(i, 'sus4') },
    { degree: 'IIImaj7', role: 'III 7e Maj', category: 'extension', entry: getUltimateChartChord(III, 'maj7') },
    { degree: 'iv7', role: 'Sous-dom. m7', category: 'extension', entry: getUltimateChartChord(iv, 'm7') },
    { degree: 'VImaj7', role: 'VI 7e Maj', category: 'extension', entry: getUltimateChartChord(VI, 'maj7') },
    { degree: 'VII7', role: 'VII 7e', category: 'extension', entry: getUltimateChartChord(VII, '7') },
    { degree: 'V9', role: 'Dominante 9', category: 'extension', entry: getUltimateChartChord(v, '9') }
  ];

  return { tonality, diatonic, extensions };
}

