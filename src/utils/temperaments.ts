import { NoteName, TemperamentInfo } from '../types/tuner';

export const NOTE_NAMES: NoteName[] = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];

export const SOLFEGE_MAP: Record<NoteName, string> = {
  'C': 'Do',
  'C#': 'Do♯',
  'D': 'Ré',
  'D#': 'Ré♯',
  'E': 'Mi',
  'F': 'Fa',
  'F#': 'Fa♯',
  'G': 'Sol',
  'G#': 'Sol♯',
  'A': 'La',
  'A#': 'La♯',
  'B': 'Si'
};

/**
 * Historical Temperaments with cents offset relative to 12-TET.
 * Offsets are calibrated for the 12 chromatic chromatic degrees starting from Root (0 = Root, 1 = Root + m2, etc.)
 */
export const TEMPERAMENTS: TemperamentInfo[] = [
  {
    id: 'equal',
    name: 'Tempérament Égal (12-TET)',
    shortName: 'Égal 12-TET',
    era: 'Moderne (Standard universel)',
    description: 'Divise l\'octave en 12 demi-tons mathématiquement identiques de 100 cents. Permet de moduler dans toutes les tonalités sans aucune discordance.',
    musicalUse: 'Musique pop, rock, jazz, orchestre moderne, piano contemporain.',
    offsetsFromTET: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0]
  },
  {
    id: 'pythagorean',
    name: 'Tempérament Pythagoricien',
    shortName: 'Pythagore',
    era: 'Antiquité & Moyen Âge (VIe siècle av. J.-C.)',
    description: 'Construit exclusivement sur des quintes pures (rapport 3:2). Les octaves et les quintes sont sublimes et éclatantes, mais les tierces majeures sonnent très tendues (+21.5 cents).',
    musicalUse: 'Chant grégorien, musique médiévale, polyphonies anciennes.',
    offsetsFromTET: [0, -10, 4, -6, 8, -2, 12, 2, -8, 6, -4, 10]
  },
  {
    id: 'just',
    name: 'Intonation Juste (Zarlino)',
    shortName: 'Juste / Harmonique',
    era: 'Renaissance (Gioseffo Zarlino, 1558)',
    description: 'Privilégie les rapports harmoniques les plus purs et naturels (quintes 3:2 et tierces majeures 5:4 sans aucun battement). La consonance est d\'une pureté cristalline dans la tonalité mère.',
    musicalUse: 'Ensembles vocaux a cappella, choeurs classiques, quatuors à cordes.',
    offsetsFromTET: [0, 12, 4, 16, -14, -2, -10, 2, 14, -16, -4, -12]
  },
  {
    id: 'meantone',
    name: 'Mésotonique 1/4 de comma',
    shortName: 'Mésotonique',
    era: 'Renaissance & Début Baroque (Pietro Aaron, 1523)',
    description: 'Tempérament star de la Renaissance : les 8 tierces majeures principales sont parfaitement pures (400 cents), les quintes sont légèrement comprimées (-5.4 cents). Comporte une quinte du loup.',
    musicalUse: 'Musique de clavecin élisabéthaine, Sweelinck, Frescobaldi, musique d\'orgue de la Renaissance.',
    offsetsFromTET: [0, -24, -7, 10, -14, 3, -21, -3, -27, -10, 7, -17]
  },
  {
    id: 'werckmeister3',
    name: 'Werckmeister III',
    shortName: 'Werckmeister III',
    era: 'Baroque moyen (Andreas Werckmeister, 1691)',
    description: 'Tempérament "bien tempéré" pionnier. Il tempère 4 quintes (C-G, G-D, D-A, B-F#) d\'un quart de comma ditonique et laisse les autres pures. Chaque tonalité a un caractère émotionnel unique.',
    musicalUse: 'Clavier bien tempéré de J.S. Bach, Buxtehude, orgues d\'Allemagne du Nord.',
    offsetsFromTET: [0, -10, -8, -6, -10, -2, -12, -4, -8, -10, -4, -8]
  },
  {
    id: 'kirnberger3',
    name: 'Kirnberger III',
    shortName: 'Kirnberger III',
    era: 'Baroque tardif / Classicisme (Johann Kirnberger, 1779)',
    description: 'Créé par un illustre élève de J.S. Bach. 4 quintes sont tempérées d\'un quart de comma syntonique pour obtenir une tierce C-E absolument pure, avec une circulation aisée entre les tons.',
    musicalUse: 'Répertoire de Jean-Sébastien Bach, musique de chambre baroque.',
    offsetsFromTET: [0, -10, -7, -4, -14, -2, -10, -3, -7, -10, -4, -12]
  },
  {
    id: 'vallotti',
    name: 'Vallotti',
    shortName: 'Vallotti',
    era: 'XVIIIe siècle (Francesco Antonio Vallotti)',
    description: 'Considéré comme l\'un des tempéraments les plus équilibrés et agréables pour la musique baroque tardive. Les six quintes naturelles (F-C-G-D-A-E-B) sont tempérées uniformément de 1/6 de comma.',
    musicalUse: 'Musique baroque italienne, Vivaldi, Haendel, clavecin et ensemble baroque.',
    offsetsFromTET: [0, -6, -4, -2, -6, 2, -8, -2, -4, -6, 0, -8]
  }
];

export function getTemperamentById(id: string): TemperamentInfo {
  return TEMPERAMENTS.find(t => t.id === id) || TEMPERAMENTS[0];
}

/**
 * Returns the note index 0-11
 */
export function getNoteIndex(note: NoteName): number {
  return NOTE_NAMES.indexOf(note);
}

/**
 * Get cent offset for a specific note in a given temperament and root
 */
export function getCentOffsetForNote(
  note: NoteName,
  temperament: TemperamentInfo,
  rootNote: NoteName = 'C'
): number {
  if (temperament.id === 'equal') return 0;

  const noteIdx = getNoteIndex(note);
  const rootIdx = getNoteIndex(rootNote);
  // Interval from root (0 to 11)
  const interval = (noteIdx - rootIdx + 12) % 12;

  // Root note offset reference
  const offset = temperament.offsetsFromTET[interval] || 0;
  return offset;
}

/**
 * Calculate standard 12-TET frequency of a note and octave with given A4
 */
export function getStandardFrequency(note: NoteName, octave: number, a4 = 440): number {
  // A4 is note index 9, octave 4
  const noteIdx = getNoteIndex(note);
  // Semitones distance from A4
  const semitonesFromA4 = (octave - 4) * 12 + (noteIdx - 9);
  return a4 * Math.pow(2, semitonesFromA4 / 12);
}

/**
 * Calculate the true frequency of a note considering temperament and root
 */
export function getTemperamentFrequency(
  note: NoteName,
  octave: number,
  a4 = 440,
  temperamentId = 'equal',
  rootNote: NoteName = 'C'
): number {
  const baseFreq = getStandardFrequency(note, octave, a4);
  const temp = getTemperamentById(temperamentId);
  const centsOffset = getCentOffsetForNote(note, temp, rootNote);
  
  // Also adjust so that A4 retains exactly the designated a4 frequency if A4 is used
  // Or keep standard cent offset from 12-TET:
  // f = baseFreq * 2^(cents / 1200)
  return baseFreq * Math.pow(2, centsOffset / 1200);
}

/**
 * Convert a detected frequency into the closest note, octave, and cent difference
 * under the active temperament
 */
export function frequencyToPitch(
  freq: number,
  a4 = 440,
  temperamentId = 'equal',
  rootNote: NoteName = 'C'
): { note: NoteName; octave: number; cents: number; targetFrequency: number } | null {
  if (freq < 15 || freq > 8000 || isNaN(freq)) return null;

  // First approximation using 12-TET
  // Number of semitones from A4: 12 * log2(freq / a4)
  const semitonesFromA4 = 12 * (Math.log(freq / a4) / Math.LN2);
  const roundedSemitones = Math.round(semitonesFromA4);
  
  // Calculate candidate note and octave
  let noteIndex = (9 + (roundedSemitones % 12) + 12) % 12;
  let octave = 4 + Math.floor((9 + roundedSemitones) / 12);
  let candidateNote = NOTE_NAMES[noteIndex];

  // Refine against candidate notes (candidate, candidate - 1, candidate + 1)
  // taking temperament into account
  const candidates: { note: NoteName; octave: number; targetFreq: number; cents: number }[] = [];

  for (let offset = -1; offset <= 1; offset++) {
    const totalSemitones = roundedSemitones + offset;
    const nIdx = (9 + (totalSemitones % 12) + 12) % 12;
    const oct = 4 + Math.floor((9 + totalSemitones) / 12);
    const nName = NOTE_NAMES[nIdx];
    const targetFreq = getTemperamentFrequency(nName, oct, a4, temperamentId, rootNote);
    
    // Cents difference: 1200 * log2(freq / targetFreq)
    const cents = 1200 * (Math.log(freq / targetFreq) / Math.LN2);
    candidates.push({ note: nName, octave: oct, targetFreq, cents });
  }

  // Find candidate with smallest absolute cents deviation
  let best = candidates[0];
  let minDiff = Math.abs(candidates[0].cents);

  for (let i = 1; i < candidates.length; i++) {
    const diff = Math.abs(candidates[i].cents);
    if (diff < minDiff) {
      minDiff = diff;
      best = candidates[i];
    }
  }

  // Clamp cents between -50 and 50
  const clampedCents = Math.max(-50, Math.min(50, best.cents));

  return {
    note: best.note,
    octave: best.octave,
    cents: clampedCents,
    targetFrequency: best.targetFreq
  };
}
