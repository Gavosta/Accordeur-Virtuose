import { Capacitor, registerPlugin } from '@capacitor/core';

const GITHUB_REPO_STORAGE_KEY = 'accordeur_virtuose_github_repo';

interface GithubOtaPluginInterface {
  getInstalledBundleInfo(): Promise<{
    activeVersion: string;
    isUsingOtaBundle: boolean;
    bundlePath: string;
  }>;
  installWebBundle(options: { url: string; version: string }): Promise<{
    success: boolean;
    version: string;
    bundlePath: string;
  }>;
  resetToBuiltInBundle(): Promise<{ success: boolean }>;
}

const GithubOta = registerPlugin<GithubOtaPluginInterface>('GithubOta');

export interface GithubReleaseUpdateInfo {
  hasUpdate: boolean;
  currentVersion: string;
  latestVersion: string;
  publishedAt: string;
  releaseNotes: string;
  releaseHtmlUrl: string;
  bundleUrl: string | null;
  apkUrl: string | null;
  repo: string;
}

const DEFAULT_GITHUB_REPO = 'Gavosta/Accordeur-Virtuose';
const DEFAULT_APP_VERSION = '1.0.0';

function sanitizeRepo(raw: string | undefined | null): string | null {
  if (!raw) return null;
  const trimmed = raw
    .trim()
    .replace(/^https?:\/\/github\.com\//i, '')
    .replace(/\.git$/i, '')
    .replace(/\/releases.*$/i, '')
    .replace(/^\/+|\/+$/g, '');
  if (
    !trimmed ||
    trimmed === 'VITE_GITHUB_REPO' ||
    trimmed.startsWith('MY_') ||
    !/^[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+$/.test(trimmed)
  ) {
    return null;
  }
  return trimmed;
}

function sanitizeVersion(raw: string | undefined | null): string | null {
  if (!raw) return null;
  const trimmed = raw.trim().replace(/^v/i, '');
  if (
    !trimmed ||
    trimmed.toUpperCase() === 'VITE_APP_VERSION' ||
    trimmed.startsWith('MY_') ||
    !/^\d+(?:\.\d+)*$/.test(trimmed)
  ) {
    return null;
  }
  return trimmed;
}

export function getConfiguredGithubRepo(): string {
  try {
    localStorage.removeItem(GITHUB_REPO_STORAGE_KEY);
  } catch {
    // Ignore
  }
  const envRepo = sanitizeRepo(import.meta.env.VITE_GITHUB_REPO as string | undefined);
  return envRepo || DEFAULT_GITHUB_REPO;
}

export async function getCurrentInstalledVersionInfo(): Promise<{
  version: string;
  isNativeAndroid: boolean;
  isUsingOtaBundle: boolean;
}> {
  const buildVersion =
    sanitizeVersion(import.meta.env.VITE_APP_VERSION as string | undefined) || DEFAULT_APP_VERSION;
  const isNative = Capacitor.isNativePlatform();

  if (isNative) {
    try {
      const info = await GithubOta.getInstalledBundleInfo();
      return {
        version: sanitizeVersion(info.activeVersion) || buildVersion,
        isNativeAndroid: true,
        isUsingOtaBundle: Boolean(info.isUsingOtaBundle)
      };
    } catch {
      return {
        version: buildVersion,
        isNativeAndroid: true,
        isUsingOtaBundle: false
      };
    }
  }

  return {
    version: buildVersion,
    isNativeAndroid: false,
    isUsingOtaBundle: false
  };
}

function parseVersionScore(ver: string): number[] {
  return ver
    .replace(/^v/i, '')
    .split(/[^0-9]+/)
    .filter(Boolean)
    .map(n => parseInt(n, 10) || 0);
}

function isVersionNewer(candidate: string, current: string): boolean {
  const a = parseVersionScore(candidate);
  const b = parseVersionScore(current);
  if (a.length === 0) return false;
  const len = Math.max(a.length, b.length);
  for (let i = 0; i < len; i++) {
    const av = a[i] || 0;
    const bv = b[i] || 0;
    if (av > bv) return true;
    if (av < bv) return false;
  }
  return false;
}

/**
 * Check latest published app release + OTA web bundle
 */
export async function checkGithubReleaseUpdate(): Promise<GithubReleaseUpdateInfo> {
  const repo = getConfiguredGithubRepo();
  const envInfo = await getCurrentInstalledVersionInfo();

  const apiUrl = `https://api.github.com/repos/${repo}/releases/latest`;
  const response = await fetch(apiUrl, {
    headers: {
      Accept: 'application/vnd.github+json'
    },
    cache: 'no-store'
  });

  if (response.status === 404) {
    throw new Error('Aucune mise à jour publiée disponible pour le moment.');
  }

  if (!response.ok) {
    throw new Error('Impossible de contacter le serveur de mise à jour pour le moment.');
  }

  const release = await response.json();
  const assets: Array<{ name: string; browser_download_url: string }> = release.assets || [];

  const bundleAsset = assets.find(a => a.name === 'web-update-bundle.zip');
  const apkAsset = assets.find(a => a.name.endsWith('.apk'));
  const manifestAsset = assets.find(a => a.name === 'update-manifest.json');

  const nameVersionMatch = typeof release.name === 'string' ? release.name.match(/v?(\d+\.\d+\.\d+)/i) : null;
  let latestVersion: string =
    sanitizeVersion(release.tag_name) ||
    (nameVersionMatch ? nameVersionMatch[1] : null) ||
    envInfo.version;
  let releaseNotes: string = release.body || '';
  let publishedAt: string = release.published_at || new Date().toISOString();

  // Read embedded version inside update-manifest.json if available
  if (manifestAsset?.browser_download_url) {
    try {
      const mRes = await fetch(manifestAsset.browser_download_url, { cache: 'no-store' });
      if (mRes.ok) {
        const manifest = await mRes.json();
        if (manifest.version) latestVersion = sanitizeVersion(String(manifest.version)) || latestVersion;
        if (manifest.releaseNotes) releaseNotes = String(manifest.releaseNotes);
        if (manifest.publishedAt) publishedAt = String(manifest.publishedAt);
      }
    } catch {
      // Fallback to release tag/name
    }
  }

  const hasUpdate = isVersionNewer(latestVersion, envInfo.version);

  return {
    hasUpdate,
    currentVersion: envInfo.version,
    latestVersion,
    publishedAt,
    releaseNotes,
    releaseHtmlUrl: '',
    bundleUrl: bundleAsset?.browser_download_url || null,
    apkUrl: apkAsset?.browser_download_url || null,
    repo: ''
  };
}

/**
 * Apply Over-The-Air update inside the installed app without re-downloading the APK
 */
export async function applyGithubOtaUpdate(info: GithubReleaseUpdateInfo): Promise<string> {
  if (Capacitor.isNativePlatform()) {
    if (!info.bundleUrl) {
      throw new Error('Aucun paquet de mise à jour disponible dans cette version.');
    }
    const result = await GithubOta.installWebBundle({
      url: info.bundleUrl,
      version: info.latestVersion
    });
    return `Mise à jour ${result.version} appliquée en direct !`;
  }

  // Web / PWA fallback: clear caches and reload cleanly
  if ('caches' in window) {
    const keys = await caches.keys();
    await Promise.all(keys.map(k => caches.delete(k)));
  }
  window.location.reload();
  return 'Rechargement de la dernière version web...';
}

export async function resetToBuiltInApkBundle(): Promise<void> {
  if (Capacitor.isNativePlatform()) {
    await GithubOta.resetToBuiltInBundle();
  }
}
