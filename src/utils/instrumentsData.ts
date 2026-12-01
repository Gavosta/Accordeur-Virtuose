import { InstrumentPreset, InstrumentString, NoteName } from '../types/tuner';
import { tunerDatabase } from './tunerDatabase';

export const DEFAULT_INSTRUMENTS: InstrumentPreset[] = [
  {
    id: 'chromatic',
    name: 'Mode Chromatique Libre',
    category: 'chromatic',
    description: 'Détection universelle automatique pour tous les instruments, voix et instruments à vent.',
    strings: []
  },
  {
    id: 'guitar-standard',
    name: 'Guitare (Standard EADGBE)',
    category: 'guitar',
    description: 'L\'accordage standard classique pour guitare acoustique, électrique et classique.',
    strings: [
      { id: 'g6', name: '6e Corde', note: 'E', octave: 2 },
      { id: 'g5', name: '5e Corde', note: 'A', octave: 2 },
      { id: 'g4', name: '4e Corde', note: 'D', octave: 3 },
      { id: 'g3', name: '3e Corde', note: 'G', octave: 3 },
      { id: 'g2', name: '2e Corde', note: 'B', octave: 3 },
      { id: 'g1', name: '1re Corde', note: 'E', octave: 4 }
    ]
  },
  {
    id: 'guitar-drop-d',
    name: 'Guitare (Drop D)',
    category: 'guitar',
    description: 'Corde de Mi grave descendue en Ré pour des power chords puissants et un son lourd.',
    strings: [
      { id: 'gd6', name: '6e Corde', note: 'D', octave: 2 },
      { id: 'gd5', name: '5e Corde', note: 'A', octave: 2 },
      { id: 'gd4', name: '4e Corde', note: 'D', octave: 3 },
      { id: 'gd3', name: '3e Corde', note: 'G', octave: 3 },
      { id: 'gd2', name: '2e Corde', note: 'B', octave: 3 },
      { id: 'gd1', name: '1re Corde', note: 'E', octave: 4 }
    ]
  },
  {
    id: 'guitar-dadgad',
    name: 'Guitare (DADGAD)',
    category: 'guitar',
    description: 'Accordage modal celtique très populaire en fingerpicking et musique folk.',
    strings: [
      { id: 'gdad6', name: '6e Corde', note: 'D', octave: 2 },
      { id: 'gdad5', name: '5e Corde', note: 'A', octave: 2 },
      { id: 'gdad4', name: '4e Corde', note: 'D', octave: 3 },
      { id: 'gdad3', name: '3e Corde', note: 'G', octave: 3 },
      { id: 'gdad2', name: '2e Corde', note: 'A', octave: 3 },
      { id: 'gdad1', name: '1re Corde', note: 'D', octave: 4 }
    ]
  },
  {
    id: 'guitar-open-g',
    name: 'Guitare (Open G)',
    category: 'guitar',
    description: 'Accord de Sol majeur à vide, idéal pour le blues au bottleneck et les Rolling Stones.',
    strings: [
      { id: 'gog6', name: '6e Corde', note: 'D', octave: 2 },
      { id: 'gog5', name: '5e Corde', note: 'G', octave: 2 },
      { id: 'gog4', name: '4e Corde', note: 'D', octave: 3 },
      { id: 'gog3', name: '3e Corde', note: 'G', octave: 3 },
      { id: 'gog2', name: '2e Corde', note: 'B', octave: 3 },
      { id: 'gog1', name: '1re Corde', note: 'D', octave: 4 }
    ]
  },
  {
    id: 'guitar-open-d',
    name: 'Guitare (Open D)',
    category: 'guitar',
    description: 'Accord de Ré majeur à vide, riche et résonant pour le slide et les ballades.',
    strings: [
      { id: 'god6', name: '6e Corde', note: 'D', octave: 2 },
      { id: 'god5', name: '5e Corde', note: 'A', octave: 2 },
      { id: 'god4', name: '4e Corde', note: 'D', octave: 3 },
      { id: 'god3', name: '3e Corde', note: 'F#', octave: 3 },
      { id: 'god2', name: '2e Corde', note: 'A', octave: 3 },
      { id: 'god1', name: '1re Corde', note: 'D', octave: 4 }
    ]
  },
  {
    id: 'guitar-half-step',
    name: 'Guitare (Eb Standard - 1/2 ton bas)',
    category: 'guitar',
    description: 'Accordage un demi-ton plus bas prisé par Jimi Hendrix, Stevie Ray Vaughan et Guns N\' Roses.',
    strings: [
      { id: 'geb6', name: '6e Corde', note: 'D#', octave: 2 },
      { id: 'geb5', name: '5e Corde', note: 'G#', octave: 2 },
      { id: 'geb4', name: '4e Corde', note: 'C#', octave: 3 },
      { id: 'geb3', name: '3e Corde', note: 'F#', octave: 3 },
      { id: 'geb2', name: '2e Corde', note: 'A#', octave: 3 },
      { id: 'geb1', name: '1re Corde', note: 'D#', octave: 4 }
    ]
  },
  {
    id: 'bass-4',
    name: 'Basse 4 Cordes (Standard EADG)',
    category: 'bass',
    description: 'Accordage standard pour basse électrique et électro-acoustique 4 cordes.',
    strings: [
      { id: 'b4', name: '4e Corde', note: 'E', octave: 1 },
      { id: 'b3', name: '3e Corde', note: 'A', octave: 1 },
      { id: 'b2', name: '2e Corde', note: 'D', octave: 2 },
      { id: 'b1', name: '1re Corde', note: 'G', octave: 2 }
    ]
  },
  {
    id: 'bass-5',
    name: 'Basse 5 Cordes (Si grave)',
    category: 'bass',
    description: 'Basse avec corde de Si grave supplémentaire pour des fréquences ultra-basses profondes.',
    strings: [
      { id: 'b5_5', name: '5e Corde', note: 'B', octave: 0 },
      { id: 'b5_4', name: '4e Corde', note: 'E', octave: 1 },
      { id: 'b5_3', name: '3e Corde', note: 'A', octave: 1 },
      { id: 'b5_2', name: '2e Corde', note: 'D', octave: 2 },
      { id: 'b5_1', name: '1re Corde', note: 'G', octave: 2 }
    ]
  },
  {
    id: 'violin',
    name: 'Violon (GDAE)',
    category: 'strings',
    description: 'Accordé en quintes pures descendantes Sol-Ré-La-Mi.',
    strings: [
      { id: 'v4', name: '4e Corde (Sol)', note: 'G', octave: 3 },
      { id: 'v3', name: '3e Corde (Ré)', note: 'D', octave: 4 },
      { id: 'v2', name: '2e Corde (La)', note: 'A', octave: 4 },
      { id: 'v1', name: '1re Corde (Mi)', note: 'E', octave: 5 }
    ]
  },
  {
    id: 'viola',
    name: 'Alto (CGDA)',
    category: 'strings',
    description: 'Une quinte plus grave que le violon : Do-Sol-Ré-La.',
    strings: [
      { id: 'va4', name: '4e Corde (Do)', note: 'C', octave: 3 },
      { id: 'va3', name: '3e Corde (Sol)', note: 'G', octave: 3 },
      { id: 'va2', name: '2e Corde (Ré)', note: 'D', octave: 4 },
      { id: 'va1', name: '1re Corde (La)', note: 'A', octave: 4 }
    ]
  },
  {
    id: 'cello',
    name: 'Violoncelle (CGDA)',
    category: 'strings',
    description: 'Une octave plus grave que l\'alto : Do-Sol-Ré-La en basse.',
    strings: [
      { id: 'c4', name: '4e Corde (Do)', note: 'C', octave: 2 },
      { id: 'c3', name: '3e Corde (Sol)', note: 'G', octave: 2 },
      { id: 'c2', name: '2e Corde (Ré)', note: 'D', octave: 3 },
      { id: 'c1', name: '1re Corde (La)', note: 'A', octave: 3 }
    ]
  },
  {
    id: 'double-bass',
    name: 'Contrebasse (EADG)',
    category: 'strings',
    description: 'Accordée en quartes comme la basse électrique pour faciliter les doigtés.',
    strings: [
      { id: 'db4', name: '4e Corde (Mi)', note: 'E', octave: 1 },
      { id: 'db3', name: '3e Corde (La)', note: 'A', octave: 1 },
      { id: 'db2', name: '2e Corde (Ré)', note: 'D', octave: 2 },
      { id: 'db1', name: '1re Corde (Sol)', note: 'G', octave: 2 }
    ]
  },
  {
    id: 'ukulele-standard',
    name: 'Ukulélé (GCEA - Sol aigu)',
    category: 'folk',
    description: 'Accordage hawaïen rentrant standard (High G).',
    strings: [
      { id: 'u4', name: '4e Corde (Sol)', note: 'G', octave: 4 },
      { id: 'u3', name: '3e Corde (Do)', note: 'C', octave: 4 },
      { id: 'u2', name: '2e Corde (Mi)', note: 'E', octave: 4 },
      { id: 'u1', name: '1re Corde (La)', note: 'A', octave: 4 }
    ]
  },
  {
    id: 'ukulele-low-g',
    name: 'Ukulélé (Low G)',
    category: 'folk',
    description: 'Ukulélé avec 4e corde en Sol grave pour un registre étendu plus chaud.',
    strings: [
      { id: 'ulg4', name: '4e Corde (Sol grave)', note: 'G', octave: 3 },
      { id: 'ulg3', name: '3e Corde (Do)', note: 'C', octave: 4 },
      { id: 'ulg2', name: '2e Corde (Mi)', note: 'E', octave: 4 },
      { id: 'ulg1', name: '1re Corde (La)', note: 'A', octave: 4 }
    ]
  },
  {
    id: 'mandolin',
    name: 'Mandoline (GDAE)',
    category: 'folk',
    description: 'Accordée comme le violon (en doubles cordes Sol-Ré-La-Mi).',
    strings: [
      { id: 'm4', name: '4e Chœur (Sol)', note: 'G', octave: 3 },
      { id: 'm3', name: '3e Chœur (Ré)', note: 'D', octave: 4 },
      { id: 'm2', name: '2e Chœur (La)', note: 'A', octave: 4 },
      { id: 'm1', name: '1re Chœur (Mi)', note: 'E', octave: 5 }
    ]
  },
  {
    id: 'banjo-5',
    name: 'Banjo 5 Cordes (Open G)',
    category: 'folk',
    description: 'Accordage bluegrass classique avec chanterelle en Sol aigu.',
    strings: [
      { id: 'bj5', name: '5e Corde (Chanterelle)', note: 'G', octave: 4 },
      { id: 'bj4', name: '4e Corde', note: 'D', octave: 3 },
      { id: 'bj3', name: '3e Corde', note: 'G', octave: 3 },
      { id: 'bj2', name: '2e Corde', note: 'B', octave: 3 },
      { id: 'bj1', name: '1re Corde', note: 'D', octave: 4 }
    ]
  }
];

export function getSavedCustomTunings(): InstrumentPreset[] {
  return tunerDatabase.getCustomInstruments();
}

export function saveCustomTuning(preset: InstrumentPreset): void {
  tunerDatabase.saveCustomInstrument(preset);
}

export function deleteCustomTuning(id: string): void {
  tunerDatabase.deleteCustomInstrument(id);
}

export function getAllInstruments(): InstrumentPreset[] {
  const custom = getSavedCustomTunings();
  return [...DEFAULT_INSTRUMENTS, ...custom];
}
