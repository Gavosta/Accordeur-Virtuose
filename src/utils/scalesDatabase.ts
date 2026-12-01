import { NoteName } from '../types/tuner';
import { NOTE_NAMES, SOLFEGE_MAP } from './temperaments';

export interface ScaleDefinition {
  id: string;
  name: string;
  frenchName: string;
  category: 'major' | 'minor' | 'pentatonic' | 'modes';
  intervals: number[]; // semitone offsets from root [0, 2, 4, 5, 7, 9, 11]
  degrees: string[]; // ['1', '2', '3', '4', '5', '6', '7']
  description: string;
}

export const SCALE_DEFINITIONS: ScaleDefinition[] = [
  {
    id: 'major',
    name: 'Major (Ionian)',
    frenchName: 'Majeure (Ionien)',
    category: 'major',
    intervals: [0, 2, 4, 5, 7, 9, 11],
    degrees: ['1', '2', '3', '4', '5', '6', '7'],
    description: 'La gamme fondamentale de la musique occidentale. Lumineuse et résolue.'
  },
  {
    id: 'minor_natural',
    name: 'Natural Minor (Aeolian)',
    frenchName: 'Mineure Naturelle',
    category: 'minor',
    intervals: [0, 2, 3, 5, 7, 8, 10],
    degrees: ['1', '2', '♭3', '4', '5', '♭6', '♭7'],
    description: 'Gamme mélancolique standard (mode éolien relatif).'
  },
  {
    id: 'pentatonic_major',
    name: 'Major Pentatonic',
    frenchName: 'Pentatonique Majeure',
    category: 'pentatonic',
    intervals: [0, 2, 4, 7, 9],
    degrees: ['1', '2', '3', '5', '6'],
    description: '5 notes essentielles. Reine de la country, du blues et du rock mélodique.'
  },
  {
    id: 'pentatonic_minor',
    name: 'Minor Pentatonic',
    frenchName: 'Pentatonique Mineure',
    category: 'pentatonic',
    intervals: [0, 3, 5, 7, 10],
    degrees: ['1', '♭3', '4', '5', '♭7'],
    description: 'La gamme la plus célèbre de la guitare rock, blues et solo.'
  },
  {
    id: 'blues',
    name: 'Blues Scale',
    frenchName: 'Gamme Blues',
    category: 'pentatonic',
    intervals: [0, 3, 5, 6, 7, 10],
    degrees: ['1', '♭3', '4', '♭5', '5', '♭7'],
    description: 'Pentatonique mineure enrichie de la "blue note" (triton ♭5).'
  },
  {
    id: 'minor_harmonic',
    name: 'Harmonic Minor',
    frenchName: 'Mineure Harmonique',
    category: 'minor',
    intervals: [0, 2, 3, 5, 7, 8, 11],
    degrees: ['1', '2', '♭3', '4', '5', '♭6', '7'],
    description: 'Septième majeure apportant une tension néo-classique et hispanique.'
  },
  {
    id: 'minor_melodic',
    name: 'Melodic Minor',
    frenchName: 'Mineure Mélodique',
    category: 'minor',
    intervals: [0, 2, 3, 5, 7, 9, 11],
    degrees: ['1', '2', '♭3', '4', '5', '6', '7'],
    description: 'Gamme de jazz moderne avec sixte et septième majeures.'
  },
  {
    id: 'dorian',
    name: 'Dorian Mode',
    frenchName: 'Dorien (Mode de Ré)',
    category: 'modes',
    intervals: [0, 2, 3, 5, 7, 9, 10],
    degrees: ['1', '2', '♭3', '4', '5', '6', '♭7'],
    description: 'Mineur avec sixte majeure. Son funk, fusion et Santana.'
  },
  {
    id: 'mixolydian',
    name: 'Mixolydian Mode',
    frenchName: 'Mixolydien (Mode de Sol)',
    category: 'modes',
    intervals: [0, 2, 4, 5, 7, 9, 10],
    degrees: ['1', '2', '3', '4', '5', '6', '♭7'],
    description: 'Majeur avec septième mineure. Idéal sur les accords 7èmes de blues/rock.'
  }
];

export interface ScaleNoteInfo {
  note: NoteName;
  degree: string;
  isRoot: boolean;
  semitonesFromRoot: number;
}

export function getScaleNotes(root: NoteName, scaleId: string): ScaleNoteInfo[] {
  const scale = SCALE_DEFINITIONS.find(s => s.id === scaleId) || SCALE_DEFINITIONS[0];
  const rootIndex = NOTE_NAMES.indexOf(root);

  return scale.intervals.map((interval, idx) => {
    const noteIdx = (rootIndex + interval) % 12;
    return {
      note: NOTE_NAMES[noteIdx],
      degree: scale.degrees[idx],
      isRoot: idx === 0,
      semitonesFromRoot: interval
    };
  });
}
