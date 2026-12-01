import { NoteName, TransposingInstrument } from '../types/tuner';
import { NOTE_NAMES, SOLFEGE_MAP } from './temperaments';

export const TRANSPOSING_INSTRUMENTS: TransposingInstrument[] = [
  {
    id: 'concert-c',
    name: 'Concert Ut / C (Non transpositeur)',
    keyName: 'Ut / C',
    keyNote: 'C',
    semitonesFromConcert: 0,
    category: 'woodwind',
    description: 'Flûte traversière, Violon, Violoncelle, Piano, Guitare, Hautbois, Trombone.'
  },
  {
    id: 'trumpet-clarinet-bb',
    name: 'Si♭ (B♭) - Trompette & Clarinette',
    keyName: 'Si♭ / B♭',
    keyNote: 'A#',
    semitonesFromConcert: -2,
    category: 'brass',
    description: 'Trompette en Sib, Clarinette Sib, Bugle. Jouer un Do produit un Sib réel (-2 demi-tons).'
  },
  {
    id: 'tenor-sax-bb',
    name: 'Si♭ (B♭) - Saxophone Ténor & Soprano',
    keyName: 'Si♭ / B♭ (Basse)',
    keyNote: 'A#',
    semitonesFromConcert: -14, // 1 octave + major second lower
    category: 'woodwind',
    description: 'Saxophone Ténor, Clarinette Basse. Jouer un Do produit un Sib une neuvième majeure plus bas.'
  },
  {
    id: 'alto-sax-eb',
    name: 'Mi♭ (E♭) - Saxophone Alto & Cornet',
    keyName: 'Mi♭ / E♭',
    keyNote: 'D#',
    semitonesFromConcert: -9, // major sixth lower
    category: 'woodwind',
    description: 'Saxophone Alto, Cornet Mib. Jouer un Do produit un Mib réel (-9 demi-tons / +3).'
  },
  {
    id: 'bari-sax-eb',
    name: 'Mi♭ (E♭) - Saxophone Baryton',
    keyName: 'Mi♭ / E♭ (Grave)',
    keyNote: 'D#',
    semitonesFromConcert: -21,
    category: 'woodwind',
    description: 'Saxophone Baryton. Une octave plus grave que le saxophone alto.'
  },
  {
    id: 'french-horn-f',
    name: 'Fa (F) - Cor d\'harmonie & Cor Anglais',
    keyName: 'Fa / F',
    keyNote: 'F',
    semitonesFromConcert: -7, // perfect fifth lower
    category: 'brass',
    description: 'Cor d\'harmonie en Fa, Cor Anglais. Jouer un Do produit un Fa réel une quinte plus bas.'
  },
  {
    id: 'clarinet-a',
    name: 'La (A) - Clarinette en La',
    keyName: 'La / A',
    keyNote: 'A',
    semitonesFromConcert: -3, // minor third lower
    category: 'woodwind',
    description: 'Clarinette en La (orchestre symphonique). Jouer un Do produit un La réel.'
  },
  {
    id: 'alto-flute-g',
    name: 'Sol (G) - Flûte Alto',
    keyName: 'Sol / G',
    keyNote: 'G',
    semitonesFromConcert: -5, // perfect fourth lower
    category: 'woodwind',
    description: 'Flûte alto en Sol. Jouer un Do produit un Sol réel.'
  }
];

export const GUITAR_CAPOS = [
  { fret: 0, label: 'Sans Capodastre (Standard)', semitones: 0 },
  { fret: 1, label: 'Capo 1re Case (+1 demi-ton)', semitones: 1 },
  { fret: 2, label: 'Capo 2e Case (+2 demi-tons)', semitones: 2 },
  { fret: 3, label: 'Capo 3e Case (+3 demi-tons)', semitones: 3 },
  { fret: 4, label: 'Capo 4e Case (+4 demi-tons)', semitones: 4 },
  { fret: 5, label: 'Capo 5e Case (+5 demi-tons)', semitones: 5 },
  { fret: 6, label: 'Capo 6e Case (+6 demi-tons)', semitones: 6 },
  { fret: 7, label: 'Capo 7e Case (+7 demi-tons)', semitones: 7 },
  { fret: 8, label: 'Capo 8e Case (+8 demi-tons)', semitones: 8 }
];

/**
 * Transpose a note by a number of semitones
 */
export function transposeNote(note: NoteName, semitones: number): NoteName {
  const currentIdx = NOTE_NAMES.indexOf(note);
  if (currentIdx === -1) return note;
  const newIdx = (currentIdx + (semitones % 12) + 12) % 12;
  return NOTE_NAMES[newIdx];
}

/**
 * Common musical keys for transposition
 */
export const TONALITIES: { note: NoteName; mode: 'major' | 'minor'; label: string; solfege: string }[] = [
  { note: 'C', mode: 'major', label: 'C Maj (Do Majeur)', solfege: 'Do Majeur' },
  { note: 'C#', mode: 'major', label: 'C# / Db Maj', solfege: 'Do# / Ré♭ Maj' },
  { note: 'D', mode: 'major', label: 'D Maj (Ré Majeur)', solfege: 'Ré Majeur' },
  { note: 'D#', mode: 'major', label: 'Eb Maj (Mi♭ Majeur)', solfege: 'Mi♭ Majeur' },
  { note: 'E', mode: 'major', label: 'E Maj (Mi Majeur)', solfege: 'Mi Majeur' },
  { note: 'F', mode: 'major', label: 'F Maj (Fa Majeur)', solfege: 'Fa Majeur' },
  { note: 'F#', mode: 'major', label: 'F# / Gb Maj', solfege: 'Fa# / Sol♭ Maj' },
  { note: 'G', mode: 'major', label: 'G Maj (Sol Majeur)', solfege: 'Sol Majeur' },
  { note: 'G#', mode: 'major', label: 'Ab Maj (La♭ Majeur)', solfege: 'La♭ Majeur' },
  { note: 'A', mode: 'major', label: 'A Maj (La Majeur)', solfege: 'La Majeur' },
  { note: 'A#', mode: 'major', label: 'Bb Maj (Si♭ Majeur)', solfege: 'Si♭ Majeur' },
  { note: 'B', mode: 'major', label: 'B Maj (Si Majeur)', solfege: 'Si Majeur' }
];

const FLAT_TO_SHARP_MAP: Record<string, NoteName> = {
  'C': 'C', 'C#': 'C#', 'Db': 'C#',
  'D': 'D', 'D#': 'D#', 'Eb': 'D#',
  'E': 'E', 'F': 'F', 'F#': 'F#', 'Gb': 'F#',
  'G': 'G', 'G#': 'G#', 'Ab': 'G#',
  'A': 'A', 'A#': 'A#', 'Bb': 'A#',
  'B': 'B'
};

/**
 * Transpose chord string like "Am", "F#m7", "Cmaj7/G"
 */
export function transposeChordString(chordText: string, semitones: number): string {
  // Regex to match root note and optional sharp/flat
  const chordRegex = /\b([A-G][#b]?)([^/\s]*)(?:\/([A-G][#b]?))?\b/g;

  return chordText.replace(chordRegex, (_match, root, quality, bass) => {
    const mappedRoot = FLAT_TO_SHARP_MAP[root] || 'C';
    const transposedRoot = transposeNote(mappedRoot, semitones);

    let transposedBass = '';
    if (bass) {
      const mappedBass = FLAT_TO_SHARP_MAP[bass] || 'C';
      transposedBass = '/' + transposeNote(mappedBass, semitones);
    }

    return `${transposedRoot}${quality || ''}${transposedBass}`;
  });
}
