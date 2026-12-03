/**
 * Offline-First Network & Pending Sync Tracker
 *
 * - Monitors browser/mobile connectivity (Wi-Fi, Mobile Data, Offline)
 * - Tracks pending local modifications (tabs, lyrics, recordings, tunings, sessions, settings)
 *   so everything works 100% offline and prompts/syncs as soon as Wi-Fi or mobile data reconnects.
 */

const PENDING_COUNT_KEY = 'accordeur_virtuose_pending_sync_count_v1';
const LAST_SYNCED_KEY = 'accordeur_virtuose_last_drive_sync_v1';

export type NetworkMode = 'wifi' | 'cellular' | 'online' | 'offline';

export interface OfflineSyncSnapshot {
  isOnline: boolean;
  networkMode: NetworkMode;
  networkLabel: string;
  pendingCount: number;
  lastSyncedAt: string | null;
}

function detectNetworkState(): { isOnline: boolean; networkMode: NetworkMode; networkLabel: string } {
  const isOnline = typeof navigator !== 'undefined' ? navigator.onLine : true;
  if (!isOnline) {
    return { isOnline: false, networkMode: 'offline', networkLabel: 'Hors-ligne (local)' };
  }

  const nav = navigator as unknown as {
    connection?: { type?: string; effectiveType?: string; addEventListener?: (e: string, fn: () => void) => void };
  };
  const conn = nav.connection;
  if (conn?.type === 'wifi' || conn?.type === 'ethernet') {
    return { isOnline: true, networkMode: 'wifi', networkLabel: 'Wi-Fi connecté' };
  }
  if (conn?.type === 'cellular') {
    const speed = conn.effectiveType ? ` (${conn.effectiveType.toUpperCase()})` : '';
    return { isOnline: true, networkMode: 'cellular', networkLabel: `Données mobiles${speed}` };
  }
  return { isOnline: true, networkMode: 'online', networkLabel: 'Wi-Fi / Mobile connecté' };
}

class OfflineSyncManager {
  private listeners: Set<(snap: OfflineSyncSnapshot) => void> = new Set();
  private pendingCount = 0;
  private lastSyncedAt: string | null = null;
  private suppressed = false;

  constructor() {
    try {
      const rawPending = localStorage.getItem(PENDING_COUNT_KEY);
      if (rawPending) this.pendingCount = Math.max(0, parseInt(rawPending, 10) || 0);
      this.lastSyncedAt = localStorage.getItem(LAST_SYNCED_KEY);
    } catch {
      // Ignore storage errors
    }

    if (typeof window !== 'undefined') {
      const handleNetChange = () => this.notify();
      window.addEventListener('online', handleNetChange);
      window.addEventListener('offline', handleNetChange);
      document.addEventListener('visibilitychange', () => {
        if (document.visibilityState === 'visible') handleNetChange();
      });

      const nav = navigator as unknown as {
        connection?: { addEventListener?: (e: string, fn: () => void) => void };
      };
      nav.connection?.addEventListener?.('change', handleNetChange);
    }
  }

  public getSnapshot(): OfflineSyncSnapshot {
    const net = detectNetworkState();
    return {
      ...net,
      pendingCount: this.pendingCount,
      lastSyncedAt: this.lastSyncedAt
    };
  }

  /**
   * Suppress dirty tracking during initial hydration or cloud restore
   */
  public runWithoutDirtyTracking<T>(fn: () => T): T {
    this.suppressed = true;
    try {
      return fn();
    } finally {
      this.suppressed = false;
    }
  }

  public markLocalChange(): void {
    if (this.suppressed) return;
    this.pendingCount += 1;
    try {
      localStorage.setItem(PENDING_COUNT_KEY, String(this.pendingCount));
    } catch {
      // Ignore
    }
    this.notify();
  }

  public markSynced(isoDate?: string): void {
    this.pendingCount = 0;
    this.lastSyncedAt = isoDate || new Date().toISOString();
    try {
      localStorage.setItem(PENDING_COUNT_KEY, '0');
      localStorage.setItem(LAST_SYNCED_KEY, this.lastSyncedAt);
    } catch {
      // Ignore
    }
    this.notify();
  }

  public subscribe(fn: (snap: OfflineSyncSnapshot) => void): () => void {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  }

  private notify(): void {
    const snap = this.getSnapshot();
    this.listeners.forEach((fn) => fn(snap));
  }
}

export const offlineSyncManager = new OfflineSyncManager();
