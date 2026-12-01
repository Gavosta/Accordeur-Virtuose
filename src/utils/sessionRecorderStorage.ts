/**
 * Persistent Storage for Music Sessions & Recorded Takes
 * Uses IndexedDB for audio Blobs and localStorage for metadata indexing.
 */

export interface RecordedChordEvent {
  timeSec: number;
  timeFormatted: string; // e.g. "00:04"
  chordSymbol: string; // e.g. "C", "Am7"
  chordName: string; // e.g. "Do Majeur"
  confidence: number;
}

export interface MusicSessionRecord {
  id: string;
  title: string;
  createdAt: string; // ISO date
  durationSec: number;
  instrumentName: string;
  detectedChords: RecordedChordEvent[];
  audioBlobUrl?: string;
  audioMimeType?: string;
}

const DB_NAME = 'accordeur_virtuose_sessions_db';
const STORE_NAME = 'audio_takes';
const METADATA_KEY = 'accordeur_virtuose_sessions_meta';

class SessionRecorderDB {
  private db: IDBDatabase | null = null;

  private async openDB(): Promise<IDBDatabase> {
    if (this.db) return this.db;

    return new Promise((resolve, reject) => {
      const request = indexedDB.open(DB_NAME, 1);
      request.onupgradeneeded = () => {
        const db = request.result;
        if (!db.objectStoreNames.contains(STORE_NAME)) {
          db.createObjectStore(STORE_NAME, { keyPath: 'id' });
        }
      };
      request.onsuccess = () => {
        this.db = request.result;
        resolve(this.db);
      };
      request.onerror = () => reject(request.error);
    });
  }

  public async saveAudioTake(id: string, blob: Blob): Promise<void> {
    const db = await this.openDB();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      const store = tx.objectStore(STORE_NAME);
      const req = store.put({ id, blob, createdAt: Date.now() });
      req.onsuccess = () => resolve();
      req.onerror = () => reject(req.error);
    });
  }

  public async getAudioTake(id: string): Promise<Blob | null> {
    const db = await this.openDB();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const store = tx.objectStore(STORE_NAME);
      const req = store.get(id);
      req.onsuccess = () => {
        resolve(req.result ? req.result.blob : null);
      };
      req.onerror = () => reject(req.error);
    });
  }

  public async deleteAudioTake(id: string): Promise<void> {
    const db = await this.openDB();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      const store = tx.objectStore(STORE_NAME);
      const req = store.delete(id);
      req.onsuccess = () => resolve();
      req.onerror = () => reject(req.error);
    });
  }

  // Metadata management
  public getSessionsList(): MusicSessionRecord[] {
    try {
      const raw = localStorage.getItem(METADATA_KEY);
      return raw ? JSON.parse(raw) : [];
    } catch {
      return [];
    }
  }

  public saveSessionMetadata(session: MusicSessionRecord): void {
    try {
      const current = this.getSessionsList();
      const updated = [session, ...current.filter(s => s.id !== session.id)].slice(0, 30);
      localStorage.setItem(METADATA_KEY, JSON.stringify(updated));
    } catch (e) {
      console.warn('Failed to save session metadata', e);
    }
  }

  public deleteSession(id: string): void {
    try {
      const current = this.getSessionsList();
      const updated = current.filter(s => s.id !== id);
      localStorage.setItem(METADATA_KEY, JSON.stringify(updated));
      this.deleteAudioTake(id).catch(() => {});
    } catch (e) {
      console.warn('Failed to delete session', e);
    }
  }
}

export const sessionRecorderDB = new SessionRecorderDB();
