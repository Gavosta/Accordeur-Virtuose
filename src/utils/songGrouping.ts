import { SongData } from './songTabsParser';

export interface SongGroup {
  groupKey: string;
  baseTitle: string;
  artist: string;
  versions: SongData[];
}

export const COMMON_VERSION_PRESETS = [
  { id: 'Accords & Paroles', label: 'Accords & Paroles', icon: '🎶', short: 'Accords' },
  { id: 'Solo', label: 'Solo Guitare', icon: '🎸', short: 'Solo' },
  { id: 'Intro', label: 'Intro / Riff', icon: '⚡', short: 'Intro' },
  { id: 'Fingerstyle', label: 'Fingerstyle / Picking', icon: '🎼', short: 'Fingerstyle' },
  { id: 'Rythmique', label: 'Rythmique & Strumming', icon: '🥁', short: 'Rythmique' },
  { id: 'Acoustique', label: 'Version Acoustique', icon: '🪕', short: 'Acoustique' },
  { id: 'Autre', label: 'Autre version', icon: '🏷️', short: 'Autre' },
] as const;

/**
 * Normalizes title and artist to create a canonical group key
 */
export function computeSongGroupKey(title: string, artist: string): string {
  const cleanTitle = extractCleanTitle(title);
  const normTitle = cleanTitle.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]/g, '');
  const normArtist = (artist || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]/g, '');
  return `${normTitle || 'morceau'}___${normArtist || 'artiste'}`;
}

/**
 * Extracts clean base title by stripping trailing version indications like (Solo), [Intro], - Solo, etc.
 */
export function extractCleanTitle(rawTitle: string): string {
  if (!rawTitle) return '';
  let clean = rawTitle.trim();
  
  // Patterns like "Title (Solo)", "Title - Solo", "Title [Intro]", "Title (Version Acoustique)"
  clean = clean.replace(/\s*[\(\[\-–]\s*(?:solo|intro|outro|riff|fingerstyle|picking|acoustique|acoustic|rythmique|strumming|tab\s*complète|accords|version\s*\d+|partie\s*\d+)[^\)\]]*[\)\]]?\s*$/i, '');
  
  return clean.trim() || rawTitle.trim();
}

/**
 * Detects suggested version type from a raw title or explicit type
 */
export function detectVersionType(rawTitle: string, explicitVersion?: string): string {
  if (explicitVersion && explicitVersion.trim()) {
    return explicitVersion.trim();
  }

  const lower = (rawTitle || '').toLowerCase();
  if (/\bsolo\b/i.test(lower)) return 'Solo';
  if (/\bintro\b/i.test(lower)) return 'Intro';
  if (/\briff\b/i.test(lower)) return 'Intro';
  if (/\bfingerstyle\b|\bpicking\b/i.test(lower)) return 'Fingerstyle';
  if (/\bacousti/i.test(lower)) return 'Acoustique';
  if (/\brythmi/i.test(lower)) return 'Rythmique';
  
  return 'Accords & Paroles';
}

/**
 * Groups a flat array of songs into SongGroups, clustering companion tabs of the same song together
 */
export function groupSongs(songs: SongData[]): SongGroup[] {
  const groupMap = new Map<string, SongGroup>();

  songs.forEach((song) => {
    const groupKey = song.groupKey || computeSongGroupKey(song.title, song.artist);
    const baseTitle = extractCleanTitle(song.title);

    if (!groupMap.has(groupKey)) {
      groupMap.set(groupKey, {
        groupKey,
        baseTitle: baseTitle || song.title,
        artist: song.artist,
        versions: []
      });
    }

    const group = groupMap.get(groupKey)!;
    // Keep most descriptive title
    if (baseTitle && baseTitle.length > 0 && group.baseTitle.length < baseTitle.length) {
      group.baseTitle = baseTitle;
    }
    group.versions.push(song);
  });

  // Sort versions within each group: 'Accords & Paroles' first, then 'Intro', 'Solo', etc.
  const rankVersion = (vType?: string) => {
    if (!vType || vType === 'Accords & Paroles' || vType.toLowerCase().includes('accord')) return 0;
    if (vType === 'Intro' || vType.toLowerCase().includes('intro')) return 1;
    if (vType === 'Solo' || vType.toLowerCase().includes('solo')) return 2;
    if (vType === 'Fingerstyle') return 3;
    if (vType === 'Rythmique') return 4;
    return 5;
  };

  groupMap.forEach((group) => {
    group.versions.sort((a, b) => {
      const typeA = detectVersionType(a.title, a.versionType);
      const typeB = detectVersionType(b.title, b.versionType);
      return rankVersion(typeA) - rankVersion(typeB);
    });
  });

  return Array.from(groupMap.values());
}

/**
 * Find the group containing the specified song
 */
export function findSongGroup(songId: string, allSongs: SongData[]): SongGroup | undefined {
  const groups = groupSongs(allSongs);
  return groups.find(g => g.versions.some(v => v.id === songId));
}
