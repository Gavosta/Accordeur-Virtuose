import { StringTuningRecord, TuningSessionRecord } from '../types/tuner';
import { tunerDatabase } from './tunerDatabase';

export function getTuningSessions(): TuningSessionRecord[] {
  const sessions = tunerDatabase.getSessions();
  if (sessions.length === 0) {
    // Seed initial historical demo sessions if empty
    const now = Date.now();
    const oneDay = 24 * 60 * 60 * 1000;
    
    const seedData: TuningSessionRecord[] = [
      {
        id: 'seed-3',
        timestamp: now - (5 * oneDay),
        instrumentId: 'guitar-standard',
        instrumentName: 'Guitare (Standard EADGBE)',
        temperamentId: 'equal',
        temperamentName: 'Tempérament Égal (12-TET)',
        a4Frequency: 440,
        averageCentsDeviation: 5.2,
        maxCentsDeviation: 8.5,
        stabilityStatus: 'slight_drift',
        notes: 'Cordes neuves montées, stabilisation en cours.',
        strings: [
          { stringName: '1re Corde (Mi)', note: 'E', octave: 4, measuredFrequency: 328.1, targetFrequency: 329.6, centsDeviation: -8.0 },
          { stringName: '2e Corde (Si)', note: 'B', octave: 3, measuredFrequency: 245.9, targetFrequency: 246.9, centsDeviation: -7.2 },
          { stringName: '3e Corde (Sol)', note: 'G', octave: 3, measuredFrequency: 195.4, targetFrequency: 196.0, centsDeviation: -5.3 },
          { stringName: '4e Corde (Ré)', note: 'D', octave: 3, measuredFrequency: 146.5, targetFrequency: 146.8, centsDeviation: -3.8 },
          { stringName: '5e Corde (La)', note: 'A', octave: 2, measuredFrequency: 109.7, targetFrequency: 110.0, centsDeviation: -4.5 },
          { stringName: '6e Corde (Mi)', note: 'E', octave: 2, measuredFrequency: 82.2, targetFrequency: 82.4, centsDeviation: -2.6 }
        ]
      },
      {
        id: 'seed-2',
        timestamp: now - (2 * oneDay),
        instrumentId: 'guitar-standard',
        instrumentName: 'Guitare (Standard EADGBE)',
        temperamentId: 'equal',
        temperamentName: 'Tempérament Égal (12-TET)',
        a4Frequency: 440,
        averageCentsDeviation: 2.1,
        maxCentsDeviation: 3.4,
        stabilityStatus: 'optimal',
        notes: 'Vérification avant répétition. Excellente tenue de l\'accord.',
        strings: [
          { stringName: '1re Corde (Mi)', note: 'E', octave: 4, measuredFrequency: 329.2, targetFrequency: 329.6, centsDeviation: -2.3 },
          { stringName: '2e Corde (Si)', note: 'B', octave: 3, measuredFrequency: 246.5, targetFrequency: 246.9, centsDeviation: -3.0 },
          { stringName: '3e Corde (Sol)', note: 'G', octave: 3, measuredFrequency: 196.1, targetFrequency: 196.0, centsDeviation: 1.1 },
          { stringName: '4e Corde (Ré)', note: 'D', octave: 3, measuredFrequency: 147.0, targetFrequency: 146.8, centsDeviation: 2.0 },
          { stringName: '5e Corde (La)', note: 'A', octave: 2, measuredFrequency: 110.1, targetFrequency: 110.0, centsDeviation: 1.4 },
          { stringName: '6e Corde (Mi)', note: 'E', octave: 2, measuredFrequency: 82.5, targetFrequency: 82.4, centsDeviation: 1.8 }
        ]
      },
      {
        id: 'seed-1',
        timestamp: now - (4 * 3600 * 1000),
        instrumentId: 'guitar-standard',
        instrumentName: 'Guitare (Standard EADGBE)',
        temperamentId: 'equal',
        temperamentName: 'Tempérament Égal (12-TET)',
        a4Frequency: 440,
        averageCentsDeviation: 0.8,
        maxCentsDeviation: 1.5,
        stabilityStatus: 'optimal',
        notes: 'Accordage méticuleux en studio.',
        strings: [
          { stringName: '1re Corde (Mi)', note: 'E', octave: 4, measuredFrequency: 329.5, targetFrequency: 329.6, centsDeviation: -0.6 },
          { stringName: '2e Corde (Si)', note: 'B', octave: 3, measuredFrequency: 247.0, targetFrequency: 246.9, centsDeviation: 0.8 },
          { stringName: '3e Corde (Sol)', note: 'G', octave: 3, measuredFrequency: 196.0, targetFrequency: 196.0, centsDeviation: 0.2 },
          { stringName: '4e Corde (Ré)', note: 'D', octave: 3, measuredFrequency: 146.9, targetFrequency: 146.8, centsDeviation: 1.1 },
          { stringName: '5e Corde (La)', note: 'A', octave: 2, measuredFrequency: 110.0, targetFrequency: 110.0, centsDeviation: 0.3 },
          { stringName: '6e Corde (Mi)', note: 'E', octave: 2, measuredFrequency: 82.4, targetFrequency: 82.4, centsDeviation: 0.1 }
        ]
      }
    ];

    seedData.forEach(s => tunerDatabase.saveSession(s));
    return seedData;
  }

  return sessions;
}

export function saveTuningSession(session: Omit<TuningSessionRecord, 'id' | 'timestamp'>): TuningSessionRecord {
  // Synchronous cache update & async IndexedDB persist
  const newRecord: TuningSessionRecord = {
    ...session,
    id: `session_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
    timestamp: Date.now()
  };

  tunerDatabase.saveSession(newRecord);
  return newRecord;
}

export function deleteTuningSession(id: string): void {
  tunerDatabase.deleteSession(id);
}

export function clearAllTuningSessions(): void {
  tunerDatabase.clearSessions();
}

export function exportTuningLogsCSV(): string {
  const sessions = getTuningSessions();
  if (sessions.length === 0) return '';

  const headers = ['Date', 'Heure', 'Instrument', 'Tempérament', 'Diapason_A4', 'Corde', 'Note', 'Octave', 'Freq_Mesurée_Hz', 'Freq_Cible_Hz', 'Déviation_Cents'];
  const rows: string[] = [headers.join(',')];

  sessions.forEach(sess => {
    const d = new Date(sess.timestamp);
    const dateStr = d.toLocaleDateString('fr-FR');
    const timeStr = d.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' });

    sess.strings.forEach(str => {
      rows.push([
        `"${dateStr}"`,
        `"${timeStr}"`,
        `"${sess.instrumentName.replace(/"/g, '""')}"`,
        `"${sess.temperamentName.replace(/"/g, '""')}"`,
        sess.a4Frequency,
        `"${str.stringName}"`,
        str.note,
        str.octave,
        str.measuredFrequency.toFixed(2),
        str.targetFrequency.toFixed(2),
        str.centsDeviation.toFixed(1)
      ].join(','));
    });
  });

  return rows.join('\n');
}
