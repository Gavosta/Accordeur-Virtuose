import { initializeApp, getApps } from 'firebase/app';
import {
  getAuth,
  signInWithPopup,
  GoogleAuthProvider,
  onAuthStateChanged,
  User
} from 'firebase/auth';
import firebaseConfig from '../../firebase-applet-config.json';
import { CloudSyncPayload } from './tunerDatabase';

export const DRIVE_APPDATA_SCOPE = 'https://www.googleapis.com/auth/drive.appdata';
const BACKUP_FILE_NAME = 'accordeur-virtuose-user-data.json';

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

/**
 * Find the app's private backup file in the user's Google Drive appDataFolder
 */
export async function getDriveBackupMetadata(tokenOverride?: string): Promise<DriveBackupMetadata | null> {
  const token = tokenOverride || (await ensureFreshToken());
  const query = encodeURIComponent(`name='${BACKUP_FILE_NAME}' and trashed=false`);
  const url = `https://www.googleapis.com/drive/v3/files?spaces=appDataFolder&q=${query}&fields=files(id,name,modifiedTime,size)&orderBy=modifiedTime desc`;

  const response = await fetch(url, {
    headers: {
      Authorization: `Bearer ${token}`
    }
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

/**
 * Save/Update all user data (tabs, lyrics, custom tunings, logs, settings) directly to user's Google Drive appDataFolder
 */
export async function uploadUserBackupToDrive(
  payload: CloudSyncPayload,
  tokenOverride?: string
): Promise<DriveBackupMetadata> {
  const token = tokenOverride || (await ensureFreshToken());
  const existing = await getDriveBackupMetadata(token);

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
      headers: {
        Authorization: `Bearer ${token}`
      }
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
 * Delete user's backup file from Google Drive appDataFolder
 */
export async function deleteUserBackupFromDrive(
  fileId: string,
  tokenOverride?: string
): Promise<void> {
  const token = tokenOverride || (await ensureFreshToken());
  const response = await fetch(`https://www.googleapis.com/drive/v3/files/${fileId}`, {
    method: 'DELETE',
    headers: {
      Authorization: `Bearer ${token}`
    }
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
