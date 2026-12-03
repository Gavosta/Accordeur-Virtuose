/**
 * Persistent Offline-First Storage for Music Sessions & Recorded Audio Takes
 * Uses IndexedDB for audio Blobs and localStorage for metadata & deletion tracking.
 */

import { offlineSyncManager } from './offlineSyncManager';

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
const DELETED_KEY = 'accordeur_virtuose_deleted_recordings_v1';

class SessionRecorderDB {
  private db: IDBDatabase | null = null;
  private listeners: Set<() => void> = new Set();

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

  public async getAllAudioTakeIds(): Promise<string[]> {
    const db = await this.openDB();
    return new Promise((resolve) => {
      try {
        const tx = db.transaction(STORE_NAME, 'readonly');
        const store = tx.objectStore(STORE_NAME);
        const req = store.getAllKeys();
        req.onsuccess = () => resolve((req.result as string[]) || []);
        req.onerror = () => resolve([]);
      } catch {
        resolve([]);
      }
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

  public getDeletedRecordingIds(): string[] {
    try {
      const raw = localStorage.getItem(DELETED_KEY);
      return raw ? JSON.parse(raw) : [];
    } catch {
      return [];
    }
  }

  public saveSessionMetadata(session: MusicSessionRecord): void {
    try {
      const current = this.getSessionsList();
      const updated = [session, ...current.filter((s) => s.id !== session.id)].slice(0, 50);
      localStorage.setItem(METADATA_KEY, JSON.stringify(updated));

      const deleted = new Set(this.getDeletedRecordingIds());
      if (deleted.has(session.id)) {
        deleted.delete(session.id);
        localStorage.setItem(DELETED_KEY, JSON.stringify(Array.from(deleted)));
      }

      offlineSyncManager.markLocalChange();
      this.notify();
    } catch (e) {
      console.warn('Failed to save session metadata', e);
    }
  }

  public deleteSession(id: string): void {
    try {
      const current = this.getSessionsList();
      const updated = current.filter((s) => s.id !== id);
      localStorage.setItem(METADATA_KEY, JSON.stringify(updated));

      const deleted = new Set(this.getDeletedRecordingIds());
      deleted.add(id);
      localStorage.setItem(DELETED_KEY, JSON.stringify(Array.from(deleted)));

      this.deleteAudioTake(id).catch(() => {});
      offlineSyncManager.markLocalChange();
      this.notify();
    } catch (e) {
      console.warn('Failed to delete session', e);
    }
  }

  public replaceAllMetadata(records: MusicSessionRecord[], deletedIds: string[]): void {
    try {
      localStorage.setItem(METADATA_KEY, JSON.stringify(records.slice(0, 50)));
      localStorage.setItem(DELETED_KEY, JSON.stringify(deletedIds));
      this.notify();
    } catch (e) {
      console.warn('Failed to update merged recordings metadata', e);
    }
  }

  public subscribe(fn: () => void): () => void {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  }

  private notify(): void {
    this.listeners.forEach((fn) => fn());
  }
}

export const sessionRecorderDB = new SessionRecorderDB();
