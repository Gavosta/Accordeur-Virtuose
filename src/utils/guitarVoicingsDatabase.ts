import { NoteName } from '../types/tuner';
import { ChordQuality } from './chordDatabase';
import { NOTE_NAMES } from './temperaments';

export interface GuitarChordVoicing {
  id: string;
  fretLabel: string; // e.g. "1 fret", "3 fret", "5 fret", "7 fret", "10 fret"
  baseFret: number;
  frets: number[]; // [s6, s5, s4, s3, s2, s1] -1 = muted (X), 0 = open (O), >0 = fret
  fingers: number[]; // [f6, f5, f4, f3, f2, f1] 0 = none, 1 = index, 2 = middle, 3 = ring, 4 = pinky
  barre?: { fret: number; fromString: number; toString: number }; // 1=high E, 6=low E
  name?: string;
  notes: { note: NoteName; octave: number }[];
}

const GUITAR_TUNING_MIDI = [40, 45, 50, 55, 59, 64]; // E2, A2, D3, G3, B3, E4

function getNoteFromMidi(midi: number): { note: NoteName; octave: number } {
  const noteIdx = midi % 12;
  const octave = Math.floor(midi / 12) - 1;
  return { note: NOTE_NAMES[noteIdx], octave };
}

function computeVoicingNotes(frets: number[]): { note: NoteName; octave: number }[] {
  const notes: { note: NoteName; octave: number }[] = [];
  frets.forEach((f, strIdx) => {
    if (f >= 0) {
      const midi = GUITAR_TUNING_MIDI[strIdx] + f;
      notes.push(getNoteFromMidi(midi));
    }
  });
  return notes;
}

// Hand-curated popular open & variation voicings for key roots
const CURATED_VOICINGS: Record<string, GuitarChordVoicing[]> = {
  // G Major (matches user's screenshot exactly!)
  'G_major': [
    {
      id: 'g_open_1',
      fretLabel: '1 fret',
      baseFret: 1,
      frets: [3, 2, 0, 0, 0, 3],
      fingers: [2, 1, 0, 0, 0, 3],
      name: 'Position Ouverte (Standard)',
      notes: []
    },
    {
      id: 'g_open_2',
      fretLabel: '1 fret',
      baseFret: 1,
      frets: [3, 2, 0, 0, 3, 3],
      fingers: [2, 1, 0, 0, 3, 4],
      name: 'Position Ouverte Folk (avec Ré)',
      notes: []
    },
    {
      id: 'g_open_3',
      fretLabel: '1 fret',
      baseFret: 1,
      frets: [3, -1, 0, 0, 0, 3],
      fingers: [2, 0, 0, 0, 0, 3],
      name: 'Position Ouverte (La étouffé)',
      notes: []
    },
    {
      id: 'g_barre_3',
      fretLabel: '3 fret',
      baseFret: 3,
      frets: [3, 5, 5, 4, 3, 3],
      fingers: [1, 3, 4, 2, 1, 1],
      barre: { fret: 3, fromString: 1, toString: 6 },
      name: 'Grand Barré (Forme en Mi)',
      notes: []
    },
    {
      id: 'g_barre_3_triad',
      fretLabel: '3 fret',
      baseFret: 3,
      frets: [-1, -1, 5, 4, 3, 3],
      fingers: [0, 0, 3, 2, 1, 1],
      barre: { fret: 3, fromString: 1, toString: 2 },
      name: 'Triade 4 cordes (Case 3)',
      notes: []
    },
    {
      id: 'g_shape_c_5',
      fretLabel: '5 fret',
      baseFret: 5,
      frets: [-1, 10, 9, 7, 8, 7],
      fingers: [0, 4, 3, 1, 2, 1],
      barre: { fret: 7, fromString: 1, toString: 3 },
      name: 'Forme en Do (Case 5-7)',
      notes: []
    },
    {
      id: 'g_shape_d_7',
      fretLabel: '7 fret',
      baseFret: 7,
      frets: [-1, -1, 5, 7, 8, 7],
      fingers: [0, 0, 1, 2, 4, 3],
      name: 'Forme en Ré (Case 7)',
      notes: []
    },
    {
      id: 'g_barre_10',
      fretLabel: '10 fret',
      baseFret: 10,
      frets: [-1, 10, 12, 12, 12, 10],
      fingers: [0, 1, 2, 3, 4, 1],
      barre: { fret: 10, fromString: 1, toString: 5 },
      name: 'Barré Case 10 (Forme en La)',
      notes: []
    },
    {
      id: 'g_triad_12',
      fretLabel: '12 fret',
      baseFret: 12,
      frets: [-1, -1, -1, 12, 12, 10],
      fingers: [0, 0, 0, 3, 4, 1],
      name: 'Triade Aiguë (Case 12)',
      notes: []
    }
  ],

  // C Major
  'C_major': [
    {
      id: 'c_open_1',
      fretLabel: '1 fret',
      baseFret: 1,
      frets: [-1, 3, 2, 0, 1, 0],
      fingers: [0, 3, 2, 0, 1, 0],
      name: 'Position Ouverte Standard',
      notes: []
    },
    {
      id: 'c_open_g_bass',
      fretLabel: '1 fret',
      baseFret: 1,
      frets: [3, 3, 2, 0, 1, 0],
      fingers: [3, 4, 2, 0, 1, 0],
      name: 'Do Basse Sol (C/G)',
      notes: []
    },
    {
      id: 'c_barre_3',
      fretLabel: '3 fret',
      baseFret: 3,
      frets: [-1, 3, 5, 5, 5, 3],
      fingers: [0, 1, 2, 3, 4, 1],
      barre: { fret: 3, fromString: 1, toString: 5 },
      name: 'Barré Case 3 (Forme en La)',
      notes: []
    },
    {
      id: 'c_barre_8',
      fretLabel: '8 fret',
      baseFret: 8,
      frets: [8, 10, 10, 9, 8, 8],
      fingers: [1, 3, 4, 2, 1, 1],
      barre: { fret: 8, fromString: 1, toString: 6 },
      name: 'Grand Barré Case 8 (Forme en Mi)',
      notes: []
    },
    {
      id: 'c_shape_d_10',
      fretLabel: '10 fret',
      baseFret: 10,
      frets: [-1, -1, 10, 12, 13, 12],
      fingers: [0, 0, 1, 2, 4, 3],
      name: 'Forme en Ré (Case 10)',
      notes: []
    }
  ],

  // D Major
  'D_major': [
    {
      id: 'd_open',
      fretLabel: '1 fret',
      baseFret: 1,
      frets: [-1, -1, 0, 2, 3, 2],
      fingers: [0, 0, 0, 1, 3, 2],
      name: 'Position Ouverte Standard',
      notes: []
    },
    {
      id: 'd_barre_5',
      fretLabel: '5 fret',
      baseFret: 5,
      frets: [-1, 5, 7, 7, 7, 5],
      fingers: [0, 1, 2, 3, 4, 1],
      barre: { fret: 5, fromString: 1, toString: 5 },
      name: 'Barré Case 5 (Forme en La)',
      notes: []
    },
    {
      id: 'd_shape_c_7',
      fretLabel: '7 fret',
      baseFret: 7,
      frets: [-1, -1, 7, 7, 7, 10],
      fingers: [0, 0, 1, 1, 1, 4],
      barre: { fret: 7, fromString: 2, toString: 4 },
      name: 'Triade Case 7',
      notes: []
    },
    {
      id: 'd_barre_10',
      fretLabel: '10 fret',
      baseFret: 10,
      frets: [10, 12, 12, 11, 10, 10],
      fingers: [1, 3, 4, 2, 1, 1],
      barre: { fret: 10, fromString: 1, toString: 6 },
      name: 'Grand Barré Case 10 (Forme en Mi)',
      notes: []
    }
  ],

  // A Minor
  'A_minor': [
    {
      id: 'am_open',
      fretLabel: '1 fret',
      baseFret: 1,
      frets: [-1, 0, 2, 2, 1, 0],
      fingers: [0, 0, 2, 3, 1, 0],
      name: 'Position Ouverte Standard',
      notes: []
    },
    {
      id: 'am_barre_5',
      fretLabel: '5 fret',
      baseFret: 5,
      frets: [5, 7, 7, 5, 5, 5],
      fingers: [1, 3, 4, 1, 1, 1],
      barre: { fret: 5, fromString: 1, toString: 6 },
      name: 'Grand Barré Case 5 (Forme en Mi m)',
      notes: []
    },
    {
      id: 'am_barre_12',
      fretLabel: '12 fret',
      baseFret: 12,
      frets: [-1, 12, 14, 14, 13, 12],
      fingers: [0, 1, 3, 4, 2, 1],
      barre: { fret: 12, fromString: 1, toString: 5 },
      name: 'Barré Case 12 (Forme en La m)',
      notes: []
    }
  ],

  // E Minor
  'E_minor': [
    {
      id: 'em_open',
      fretLabel: '1 fret',
      baseFret: 1,
      frets: [0, 2, 2, 0, 0, 0],
      fingers: [0, 2, 3, 0, 0, 0],
      name: 'Position Ouverte Standard',
      notes: []
    },
    {
      id: 'em_barre_7',
      fretLabel: '7 fret',
      baseFret: 7,
      frets: [-1, 7, 9, 9, 8, 7],
      fingers: [0, 1, 3, 4, 2, 1],
      barre: { fret: 7, fromString: 1, toString: 5 },
      name: 'Barré Case 7 (Forme en La m)',
      notes: []
    },
    {
      id: 'em_barre_12',
      fretLabel: '12 fret',
      baseFret: 12,
      frets: [12, 14, 14, 12, 12, 12],
      fingers: [1, 3, 4, 1, 1, 1],
      barre: { fret: 12, fromString: 1, toString: 6 },
      name: 'Octave Ouverte Case 12',
      notes: []
    }
  ]
};

/**
 * Generate all CAGED and neck voicings for ANY given Root and Quality
 */
export function getGuitarVoicingsForChord(root: NoteName, quality: ChordQuality): GuitarChordVoicing[] {
  const key = `${root}_${quality}`;
  if (CURATED_VOICINGS[key]) {
    // Populate notes
    return CURATED_VOICINGS[key].map(v => ({
      ...v,
      notes: v.notes.length > 0 ? v.notes : computeVoicingNotes(v.frets)
    }));
  }

  // Algorithmic CAGED Generator across the entire neck
  const rootIndex = NOTE_NAMES.indexOf(root);
  const voicings: GuitarChordVoicing[] = [];

  // 1. E-shape barre (Root on string 6)
  const eRootFret = (rootIndex - 4 + 12) % 12;
  const eFret = eRootFret === 0 ? 12 : eRootFret;

  // Major / Minor / 7 / m7 / maj7 / sus4 / dim / 5
  if (quality === 'major') {
    voicings.push({
      id: `${key}_e_shape`,
      fretLabel: `${eFret} fret`,
      baseFret: eFret,
      frets: [eFret, eFret + 2, eFret + 2, eFret + 1, eFret, eFret],
      fingers: [1, 3, 4, 2, 1, 1],
      barre: { fret: eFret, fromString: 1, toString: 6 },
      name: `Grand Barré Case ${eFret} (Forme en Mi)`,
      notes: []
    });
  } else if (quality === 'minor') {
    voicings.push({
      id: `${key}_e_shape_m`,
      fretLabel: `${eFret} fret`,
      baseFret: eFret,
      frets: [eFret, eFret + 2, eFret + 2, eFret, eFret, eFret],
      fingers: [1, 3, 4, 1, 1, 1],
      barre: { fret: eFret, fromString: 1, toString: 6 },
      name: `Grand Barré Case ${eFret} (Forme en Mi m)`,
      notes: []
    });
  } else if (quality === '7') {
    voicings.push({
      id: `${key}_e_shape_7`,
      fretLabel: `${eFret} fret`,
      baseFret: eFret,
      frets: [eFret, eFret + 2, eFret, eFret + 1, eFret, eFret],
      fingers: [1, 3, 1, 2, 1, 1],
      barre: { fret: eFret, fromString: 1, toString: 6 },
      name: `Barré 7ème Case ${eFret}`,
      notes: []
    });
  } else if (quality === 'm7') {
    voicings.push({
      id: `${key}_e_shape_m7`,
      fretLabel: `${eFret} fret`,
      baseFret: eFret,
      frets: [eFret, eFret + 2, eFret, eFret, eFret, eFret],
      fingers: [1, 3, 1, 1, 1, 1],
      barre: { fret: eFret, fromString: 1, toString: 6 },
      name: `Barré Mineur 7 Case ${eFret}`,
      notes: []
    });
  } else if (quality === 'maj7') {
    voicings.push({
      id: `${key}_e_shape_maj7`,
      fretLabel: `${eFret} fret`,
      baseFret: eFret,
      frets: [eFret, -1, eFret + 1, eFret + 1, eFret - 1, -1],
      fingers: [2, 0, 3, 4, 1, 0],
      name: `Forme Majeur 7 Case ${eFret}`,
      notes: []
    });
  } else if (quality === '5') {
    voicings.push({
      id: `${key}_e_power`,
      fretLabel: `${eFret} fret`,
      baseFret: eFret,
      frets: [eFret, eFret + 2, eFret + 2, -1, -1, -1],
      fingers: [1, 3, 4, 0, 0, 0],
      name: `Power Chord Case ${eFret}`,
      notes: []
    });
  }

  // 2. A-shape barre (Root on string 5)
  const aRootFret = (rootIndex - 9 + 12) % 12;
  const aFret = aRootFret === 0 ? 12 : aRootFret;

  if (quality === 'major') {
    voicings.push({
      id: `${key}_a_shape`,
      fretLabel: `${aFret} fret`,
      baseFret: aFret,
      frets: [-1, aFret, aFret + 2, aFret + 2, aFret + 2, aFret],
      fingers: [0, 1, 2, 3, 4, 1],
      barre: { fret: aFret, fromString: 1, toString: 5 },
      name: `Barré Case ${aFret} (Forme en La)`,
      notes: []
    });
  } else if (quality === 'minor') {
    voicings.push({
      id: `${key}_a_shape_m`,
      fretLabel: `${aFret} fret`,
      baseFret: aFret,
      frets: [-1, aFret, aFret + 2, aFret + 2, aFret + 1, aFret],
      fingers: [0, 1, 3, 4, 2, 1],
      barre: { fret: aFret, fromString: 1, toString: 5 },
      name: `Barré Case ${aFret} (Forme en La m)`,
      notes: []
    });
  } else if (quality === '7') {
    voicings.push({
      id: `${key}_a_shape_7`,
      fretLabel: `${aFret} fret`,
      baseFret: aFret,
      frets: [-1, aFret, aFret + 2, aFret, aFret + 2, aFret],
      fingers: [0, 1, 3, 1, 4, 1],
      barre: { fret: aFret, fromString: 1, toString: 5 },
      name: `Barré 7ème Case ${aFret}`,
      notes: []
    });
  } else if (quality === 'm7') {
    voicings.push({
      id: `${key}_a_shape_m7`,
      fretLabel: `${aFret} fret`,
      baseFret: aFret,
      frets: [-1, aFret, aFret, aFret + 2, aFret + 1, aFret],
      fingers: [0, 1, 1, 3, 2, 1],
      barre: { fret: aFret, fromString: 1, toString: 5 },
      name: `Barré Mineur 7 Case ${aFret}`,
      notes: []
    });
  } else if (quality === 'maj7') {
    voicings.push({
      id: `${key}_a_shape_maj7`,
      fretLabel: `${aFret} fret`,
      baseFret: aFret,
      frets: [-1, aFret, aFret + 2, aFret + 1, aFret + 2, aFret],
      fingers: [0, 1, 3, 2, 4, 1],
      barre: { fret: aFret, fromString: 1, toString: 5 },
      name: `Barré Majeur 7 Case ${aFret}`,
      notes: []
    });
  } else if (quality === 'sus4') {
    voicings.push({
      id: `${key}_a_sus4`,
      fretLabel: `${aFret} fret`,
      baseFret: aFret,
      frets: [-1, aFret, aFret + 2, aFret + 2, aFret + 3, aFret],
      fingers: [0, 1, 2, 3, 4, 1],
      name: `Suspendu 4 Case ${aFret}`,
      notes: []
    });
  } else if (quality === 'sus2') {
    voicings.push({
      id: `${key}_a_sus2`,
      fretLabel: `${aFret} fret`,
      baseFret: aFret,
      frets: [-1, aFret, aFret + 2, aFret + 2, aFret, aFret],
      fingers: [0, 1, 3, 4, 1, 1],
      name: `Suspendu 2 Case ${aFret}`,
      notes: []
    });
  }

  // 3. D-shape voicing (Root on string 4)
  const dRootFret = (rootIndex - 2 + 12) % 12;
  const dFret = dRootFret === 0 ? 12 : dRootFret;
  if (dFret <= 11) {
    if (quality === 'major') {
      voicings.push({
        id: `${key}_d_shape`,
        fretLabel: `${dFret} fret`,
        baseFret: dFret,
        frets: [-1, -1, dFret, dFret + 2, dFret + 3, dFret + 2],
        fingers: [0, 0, 1, 2, 4, 3],
        name: `Forme en Ré Case ${dFret}`,
        notes: []
      });
    } else if (quality === 'minor') {
      voicings.push({
        id: `${key}_d_shape_m`,
        fretLabel: `${dFret} fret`,
        baseFret: dFret,
        frets: [-1, -1, dFret, dFret + 2, dFret + 3, dFret + 1],
        fingers: [0, 0, 1, 3, 4, 2],
        name: `Forme en Ré m Case ${dFret}`,
        notes: []
      });
    }
  }

  // 4. Triad voicing on top 3 strings
  const triadFret = Math.min(14, Math.max(1, eFret));
  voicings.push({
    id: `${key}_triad_treble`,
    fretLabel: `${triadFret} fret`,
    baseFret: triadFret,
    frets: [-1, -1, -1, triadFret + 1, triadFret, triadFret],
    fingers: [0, 0, 0, 2, 1, 1],
    barre: { fret: triadFret, fromString: 1, toString: 2 },
    name: `Triade aiguë Case ${triadFret}`,
    notes: []
  });

  // Sort by baseFret ascending
  voicings.sort((a, b) => a.baseFret - b.baseFret);

  // Compute notes for all
  return voicings.map(v => ({
    ...v,
    notes: computeVoicingNotes(v.frets)
  }));
}
