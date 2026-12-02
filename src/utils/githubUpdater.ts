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

export function getDefaultGithubRepo(): string {
  const envRepo = (import.meta.env.VITE_GITHUB_REPO as string | undefined)?.trim();
  try {
    const saved = localStorage.getItem(GITHUB_REPO_STORAGE_KEY)?.trim();
    if (saved) return saved;
  } catch {
    // Ignore
  }
  return envRepo || 'Beauparlant224/Accordeur-Virtuose';
}

export function setSavedGithubRepo(repo: string): void {
  const cleaned = repo
    .trim()
    .replace(/^https?:\/\/github\.com\//i, '')
    .replace(/\.git$/i, '')
    .replace(/^\/+|\/+$/g, '');
  try {
    if (cleaned) {
      localStorage.setItem(GITHUB_REPO_STORAGE_KEY, cleaned);
    }
  } catch {
    // Ignore
  }
}

export async function getCurrentInstalledVersionInfo(): Promise<{
  version: string;
  isNativeAndroid: boolean;
  isUsingOtaBundle: boolean;
}> {
  const buildVersion = (import.meta.env.VITE_APP_VERSION as string | undefined)?.trim() || '1.0.0';
  const isNative = Capacitor.isNativePlatform();

  if (isNative) {
    try {
      const info = await GithubOta.getInstalledBundleInfo();
      return {
        version: info.activeVersion || buildVersion,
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
  const len = Math.max(a.length, b.length);
  for (let i = 0; i < len; i++) {
    const av = a[i] || 0;
    const bv = b[i] || 0;
    if (av > bv) return true;
    if (av < bv) return false;
  }
  return candidate !== current && candidate.length > 0;
}

/**
 * Check GitHub Releases API for the latest APK + OTA web bundle
 */
export async function checkGithubReleaseUpdate(repoOverride?: string): Promise<GithubReleaseUpdateInfo> {
  const repo = (repoOverride || getDefaultGithubRepo()).trim();
  const envInfo = await getCurrentInstalledVersionInfo();

  if (!repo || !repo.includes('/')) {
    throw new Error('Dépôt GitHub invalide (format attendu : utilisateur/depot).');
  }

  const apiUrl = `https://api.github.com/repos/${repo}/releases/latest`;
  const response = await fetch(apiUrl, {
    headers: {
      Accept: 'application/vnd.github+json'
    },
    cache: 'no-store'
  });

  if (response.status === 404) {
    throw new Error(`Aucune Release publiée trouvée sur github.com/${repo}.`);
  }

  if (!response.ok) {
    throw new Error(`Erreur GitHub (${response.status}) lors de la vérification.`);
  }

  const release = await response.json();
  const assets: Array<{ name: string; browser_download_url: string }> = release.assets || [];

  const bundleAsset = assets.find(a => a.name === 'web-update-bundle.zip');
  const apkAsset = assets.find(a => a.name.endsWith('.apk'));
  const manifestAsset = assets.find(a => a.name === 'update-manifest.json');

  let latestVersion: string = (release.tag_name || release.name || envInfo.version).toString();
  let releaseNotes: string = release.body || '';
  let publishedAt: string = release.published_at || new Date().toISOString();

  // Read embedded version inside update-manifest.json if available
  if (manifestAsset?.browser_download_url) {
    try {
      const mRes = await fetch(manifestAsset.browser_download_url, { cache: 'no-store' });
      if (mRes.ok) {
        const manifest = await mRes.json();
        if (manifest.version) latestVersion = String(manifest.version);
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
    releaseHtmlUrl: release.html_url || `https://github.com/${repo}/releases`,
    bundleUrl: bundleAsset?.browser_download_url || null,
    apkUrl: apkAsset?.browser_download_url || null,
    repo
  };
}

/**
 * Apply Over-The-Air update inside the installed app without re-downloading the APK
 */
export async function applyGithubOtaUpdate(info: GithubReleaseUpdateInfo): Promise<string> {
  if (Capacitor.isNativePlatform()) {
    if (!info.bundleUrl) {
      throw new Error('Aucun paquet de mise à jour OTA trouvé dans cette Release GitHub.');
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
