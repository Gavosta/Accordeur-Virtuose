import { initializeApp, getApps } from 'firebase/app';
import {
  getAuth,
  signInWithPopup,
  GoogleAuthProvider,
  onAuthStateChanged,
  User
} from 'firebase/auth';
import firebaseConfig from '../../firebase-applet-config.json';
import { CloudSyncPayload, tunerDatabase } from './tunerDatabase';
import { sessionRecorderDB } from './sessionRecorderStorage';
import { offlineSyncManager } from './offlineSyncManager';
import { TunerSettings } from '../types/tuner';

export const DRIVE_APPDATA_SCOPE = 'https://www.googleapis.com/auth/drive.appdata';
const BACKUP_FILE_NAME = 'accordeur-virtuose-user-data.json';
const TAKE_FILE_PREFIX = 'accordeur-take-';
const TAKE_FILE_SUFFIX = '.audio';

// Used strictly for Google Sign-In OAuth (NO Firebase database/storage is used)
const app = getApps().length > 0 ? getApps()[0] : initializeApp(firebaseConfig);
const auth = getAuth(app);

const provider = new GoogleAuthProvider();
provider.addScope(DRIVE_APPDATA_SCOPE);

// Strictly in-memory OAuth access token cache (never stored in localStorage/sessionStorage)
let isSigningIn = false;
let cachedAccessToken: string | null = null;

export interface GoogleUserProfile {
  uid: string;
  email: string | null;
  displayName: string | null;
  photoURL: string | null;
}

export interface DriveBackupMetadata {
  id: string;
  name: string;
  modifiedTime?: string;
  size?: string;
}

export interface FullDriveSyncResult {
  metadata: DriveBackupMetadata;
  mergedPayload: CloudSyncPayload;
  songsCount: number;
  instrumentsCount: number;
  sessionsCount: number;
  recordingsCount: number;
  uploadedTakesCount: number;
  downloadedTakesCount: number;
}

export function initGoogleAuth(
  onAuthSuccess?: (user: GoogleUserProfile, hasToken: boolean) => void,
  onAuthSignedOut?: () => void
): () => void {
  return onAuthStateChanged(auth, (user: User | null) => {
    if (user) {
      const profile: GoogleUserProfile = {
        uid: user.uid,
        email: user.email,
        displayName: user.displayName,
        photoURL: user.photoURL
      };
      if (cachedAccessToken) {
        onAuthSuccess?.(profile, true);
      } else if (!isSigningIn) {
        cachedAccessToken = null;
        onAuthSuccess?.(profile, false);
      }
    } else {
      cachedAccessToken = null;
      onAuthSignedOut?.();
    }
  });
}

export async function signInWithGoogleDrive(): Promise<{
  user: GoogleUserProfile;
  accessToken: string;
}> {
  try {
    isSigningIn = true;
    const result = await signInWithPopup(auth, provider);
    const credential = GoogleAuthProvider.credentialFromResult(result);
    if (!credential?.accessToken) {
      throw new Error("Impossible d'obtenir le jeton d'accès Google Drive.");
    }

    cachedAccessToken = credential.accessToken;
    return {
      user: {
        uid: result.user.uid,
        email: result.user.email,
        displayName: result.user.displayName,
        photoURL: result.user.photoURL
      },
      accessToken: cachedAccessToken
    };
  } finally {
    isSigningIn = false;
  }
}

export async function signOutGoogleDrive(): Promise<void> {
  cachedAccessToken = null;
  await auth.signOut();
}

export function getCachedDriveToken(): string | null {
  return cachedAccessToken;
}

async function ensureFreshToken(): Promise<string> {
  if (cachedAccessToken) return cachedAccessToken;
  const res = await signInWithGoogleDrive();
  return res.accessToken;
}

async function listAppDataFiles(token: string): Promise<DriveBackupMetadata[]> {
  const url =
    'https://www.googleapis.com/drive/v3/files?spaces=appDataFolder&pageSize=100&fields=files(id,name,modifiedTime,size)&orderBy=modifiedTime desc';
  const response = await fetch(url, {
    headers: { Authorization: `Bearer ${token}` }
  });

  if (response.status === 401) {
    cachedAccessToken = null;
    throw new Error('Session Google Drive expirée. Veuillez vous reconnecter.');
  }
  if (!response.ok) {
    const errText = await response.text();
    throw new Error(`Erreur Google Drive (${response.status}): ${errText}`);
  }

  const data = await response.json();
  return (data.files || []) as DriveBackupMetadata[];
}

/**
 * Find the app's private backup file in the user's Google Drive appDataFolder
 */
export async function getDriveBackupMetadata(tokenOverride?: string): Promise<DriveBackupMetadata | null> {
  const token = tokenOverride || (await ensureFreshToken());
  const query = encodeURIComponent(`name='${BACKUP_FILE_NAME}' and trashed=false`);
  const url = `https://www.googleapis.com/drive/v3/files?spaces=appDataFolder&q=${query}&fields=files(id,name,modifiedTime,size)&orderBy=modifiedTime desc`;

  const response = await fetch(url, {
    headers: { Authorization: `Bearer ${token}` }
  });

  if (response.status === 401) {
    cachedAccessToken = null;
    throw new Error('Session Google Drive expirée. Veuillez vous reconnecter.');
  }

  if (!response.ok) {
    const errText = await response.text();
    throw new Error(`Erreur Google Drive (${response.status}): ${errText}`);
  }

  const data = await response.json();
  const files = (data.files || []) as DriveBackupMetadata[];
  return files.length > 0 ? files[0] : null;
}

async function uploadAudioTakeToDrive(recordingId: string, blob: Blob, token: string): Promise<void> {
  const fileName = `${TAKE_FILE_PREFIX}${recordingId}${TAKE_FILE_SUFFIX}`;
  const metadata = {
    name: fileName,
    parents: ['appDataFolder'],
    mimeType: blob.type || 'audio/webm'
  };

  const form = new FormData();
  form.append('metadata', new Blob([JSON.stringify(metadata)], { type: 'application/json' }));
  form.append('file', blob);

  const response = await fetch(
    'https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&fields=id,name',
    {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}` },
      body: form
    }
  );

  if (response.status === 401) {
    cachedAccessToken = null;
    throw new Error('Session Google Drive expirée. Veuillez vous reconnecter.');
  }
  if (!response.ok) {
    const errText = await response.text();
    throw new Error(`Échec envoi audio Drive (${response.status}): ${errText}`);
  }
}

async function downloadAudioTakeFromDrive(fileId: string, token: string): Promise<Blob> {
  const response = await fetch(`https://www.googleapis.com/drive/v3/files/${fileId}?alt=media`, {
    headers: { Authorization: `Bearer ${token}` }
  });
  if (response.status === 401) {
    cachedAccessToken = null;
    throw new Error('Session Google Drive expirée. Veuillez vous reconnecter.');
  }
  if (!response.ok) {
    throw new Error(`Échec téléchargement audio Drive (${response.status})`);
  }
  return await response.blob();
}

/**
 * Save/Update user data JSON directly to user's Google Drive appDataFolder
 */
export async function uploadUserBackupToDrive(
  payload: CloudSyncPayload,
  tokenOverride?: string,
  existingMeta?: DriveBackupMetadata | null
): Promise<DriveBackupMetadata> {
  const token = tokenOverride || (await ensureFreshToken());
  const existing = existingMeta !== undefined ? existingMeta : await getDriveBackupMetadata(token);

  const metadata = existing
    ? { name: BACKUP_FILE_NAME, mimeType: 'application/json' }
    : { name: BACKUP_FILE_NAME, parents: ['appDataFolder'], mimeType: 'application/json' };

  const boundary = 'accordeur_virtuose_boundary_' + Date.now();
  const body =
    `--${boundary}\r\n` +
    `Content-Type: application/json; charset=UTF-8\r\n\r\n` +
    `${JSON.stringify(metadata)}\r\n` +
    `--${boundary}\r\n` +
    `Content-Type: application/json; charset=UTF-8\r\n\r\n` +
    `${JSON.stringify(payload)}\r\n` +
    `--${boundary}--`;

  const uploadUrl = existing
    ? `https://www.googleapis.com/upload/drive/v3/files/${existing.id}?uploadType=multipart&fields=id,name,modifiedTime,size`
    : `https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&fields=id,name,modifiedTime,size`;

  const response = await fetch(uploadUrl, {
    method: existing ? 'PATCH' : 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': `multipart/related; boundary=${boundary}`
    },
    body
  });

  if (response.status === 401) {
    cachedAccessToken = null;
    throw new Error('Session Google Drive expirée. Veuillez vous reconnecter.');
  }

  if (!response.ok) {
    const errText = await response.text();
    throw new Error(`Échec sauvegarde Google Drive (${response.status}): ${errText}`);
  }

  return (await response.json()) as DriveBackupMetadata;
}

/**
 * Download user backup JSON from user's Google Drive appDataFolder
 */
export async function downloadUserBackupFromDrive(
  tokenOverride?: string
): Promise<{ metadata: DriveBackupMetadata; payload: CloudSyncPayload } | null> {
  const token = tokenOverride || (await ensureFreshToken());
  const existing = await getDriveBackupMetadata(token);
  if (!existing) return null;

  const response = await fetch(
    `https://www.googleapis.com/drive/v3/files/${existing.id}?alt=media`,
    {
      headers: { Authorization: `Bearer ${token}` }
    }
  );

  if (response.status === 401) {
    cachedAccessToken = null;
    throw new Error('Session Google Drive expirée. Veuillez vous reconnecter.');
  }

  if (!response.ok) {
    const errText = await response.text();
    throw new Error(`Échec lecture Google Drive (${response.status}): ${errText}`);
  }

  const payload = (await response.json()) as CloudSyncPayload;
  return { metadata: existing, payload };
}

/**
 * Full bidirectional synchronization between local offline storage (IndexedDB/localStorage)
 * and the user's personal Google Drive appDataFolder (tabs, lyrics, tunings, logs, settings, and studio recordings).
 */
export async function performFullBidirectionalDriveSync(
  localSettings: TunerSettings,
  localInstrumentId: string,
  tokenOverride?: string
): Promise<FullDriveSyncResult> {
  const token = tokenOverride || (await ensureFreshToken());
  const allDriveFiles = await listAppDataFiles(token);

  const mainFile = allDriveFiles.find((f) => f.name === BACKUP_FILE_NAME) || null;
  const remoteTakeMap = new Map<string, DriveBackupMetadata>();
  for (const f of allDriveFiles) {
    if (f.name.startsWith(TAKE_FILE_PREFIX) && f.name.endsWith(TAKE_FILE_SUFFIX)) {
      const recId = f.name.slice(TAKE_FILE_PREFIX.length, f.name.length - TAKE_FILE_SUFFIX.length);
      remoteTakeMap.set(recId, f);
    }
  }

  let remotePayload: CloudSyncPayload | null = null;
  if (mainFile) {
    const res = await fetch(`https://www.googleapis.com/drive/v3/files/${mainFile.id}?alt=media`, {
      headers: { Authorization: `Bearer ${token}` }
    });
    if (res.ok) {
      remotePayload = (await res.json()) as CloudSyncPayload;
    }
  }

  // Merge JSON data locally (caches everything in IndexedDB + localStorage for offline access)
  const mergeRes = await tunerDatabase.mergeCloudSyncPayload(
    remotePayload,
    localSettings,
    localInstrumentId
  );

  const deletedRecIds = new Set(mergeRes.mergedPayload.deletedRecordingIds || []);
  const localTakeIds = new Set(await sessionRecorderDB.getAllAudioTakeIds());
  let uploadedTakesCount = 0;
  let downloadedTakesCount = 0;

  // 1. Delete remote audio takes whose recordings were deleted by user
  for (const [recId, fileMeta] of remoteTakeMap.entries()) {
    if (deletedRecIds.has(recId)) {
      await deleteUserBackupFromDrive(fileMeta.id, token);
      remoteTakeMap.delete(recId);
    }
  }

  // 2. Sync audio take Blobs incrementally (upload missing local takes, download missing remote takes for offline playback)
  for (const rec of mergeRes.mergedPayload.recordings || []) {
    const hasLocal = localTakeIds.has(rec.id);
    const remoteFile = remoteTakeMap.get(rec.id);

    if (hasLocal && !remoteFile) {
      const blob = await sessionRecorderDB.getAudioTake(rec.id);
      if (blob) {
        await uploadAudioTakeToDrive(rec.id, blob, token);
        uploadedTakesCount++;
      }
    } else if (!hasLocal && remoteFile) {
      const blob = await downloadAudioTakeFromDrive(remoteFile.id, token);
      await sessionRecorderDB.saveAudioTake(rec.id, blob);
      downloadedTakesCount++;
    }
  }

  // 3. Upload merged JSON manifest back to Google Drive
  const savedMeta = await uploadUserBackupToDrive(mergeRes.mergedPayload, token, mainFile);
  offlineSyncManager.markSynced(savedMeta.modifiedTime || new Date().toISOString());

  return {
    metadata: savedMeta,
    mergedPayload: mergeRes.mergedPayload,
    songsCount: mergeRes.songsCount,
    instrumentsCount: mergeRes.instrumentsCount,
    sessionsCount: mergeRes.sessionsCount,
    recordingsCount: mergeRes.recordingsCount,
    uploadedTakesCount,
    downloadedTakesCount
  };
}

/**
 * Also download all remote audio takes when user explicitly restores from Google Drive
 */
export async function restoreAudioTakesFromDrive(
  recordingIds: string[],
  tokenOverride?: string
): Promise<number> {
  const token = tokenOverride || (await ensureFreshToken());
  const allDriveFiles = await listAppDataFiles(token);
  const remoteTakeMap = new Map<string, DriveBackupMetadata>();
  for (const f of allDriveFiles) {
    if (f.name.startsWith(TAKE_FILE_PREFIX) && f.name.endsWith(TAKE_FILE_SUFFIX)) {
      const recId = f.name.slice(TAKE_FILE_PREFIX.length, f.name.length - TAKE_FILE_SUFFIX.length);
      remoteTakeMap.set(recId, f);
    }
  }

  let restored = 0;
  for (const recId of recordingIds) {
    const fileMeta = remoteTakeMap.get(recId);
    if (fileMeta) {
      const blob = await downloadAudioTakeFromDrive(fileMeta.id, token);
      await sessionRecorderDB.saveAudioTake(recId, blob);
      restored++;
    }
  }
  return restored;
}

/**
 * Delete user's backup file (and audio takes) from Google Drive appDataFolder
 */
export async function deleteUserBackupFromDrive(
  fileId: string,
  tokenOverride?: string
): Promise<void> {
  const token = tokenOverride || (await ensureFreshToken());
  const response = await fetch(`https://www.googleapis.com/drive/v3/files/${fileId}`, {
    method: 'DELETE',
    headers: { Authorization: `Bearer ${token}` }
  });

  if (response.status === 401) {
    cachedAccessToken = null;
    throw new Error('Session Google Drive expirée. Veuillez vous reconnecter.');
  }

  if (!response.ok && response.status !== 404) {
    const errText = await response.text();
    throw new Error(`Échec suppression Google Drive (${response.status}): ${errText}`);
  }
}

export async function deleteAllDriveAppData(tokenOverride?: string): Promise<void> {
  const token = tokenOverride || (await ensureFreshToken());
  const files = await listAppDataFiles(token);
  for (const file of files) {
    await deleteUserBackupFromDrive(file.id, token);
  }
}
