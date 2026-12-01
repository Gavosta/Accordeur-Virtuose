import { NoteName } from '../types/tuner';
import { NOTE_NAMES } from './temperaments';

export interface ChordTokenPosition {
  chord: string;
  index: number;
}

export interface SongLine {
  type: 
    | 'chords-and-lyrics'     // Inline bracketed chords e.g. [G]Mama [D]take
    | 'chords-above-lyrics'   // Chords line positioned directly above lyric line
    | 'chord-line'            // Standalone chords e.g. G   D   Em   C
    | 'tab-block'             // Guitar tablature block e.g. e|---0---| B|---1---|
    | 'lyrics-only'           // Plain text or lyrics
    | 'section-header'        // [Verse 1], [Chorus], [Solo], # --- Page ---
    | 'empty';
  content?: string;
  items?: { chord?: string; text: string }[];
  chordLine?: string;
  lyricLine?: string;
  chords?: ChordTokenPosition[];
  tabLines?: string[];
}

export interface SongData {
  id: string;
  title: string;
  artist: string;
  rawText: string;
  capo?: number;
  key?: string;
  scrollSpeed?: number;
  updatedAt?: number;
  createdAt?: number;
  isCustom?: boolean;
  tags?: string[];
  versionType?: string; // e.g. "Accords & Paroles", "Solo", "Intro", "Fingerstyle", "Rythmique", "Autre"
  groupKey?: string;    // Identifier uniting multiple versions/parts of the same song
}

export const CHORD_REGEX = /^[A-G][b#]?(?:m|maj|min|dim|aug|sus[24]?|add[0-9]|maj7|m7|min7|m6|6|7|9|11|13|dim7|°|\+)?(?:\/[A-G][b#]?)?$/;

/**
 * Checks if a string line is a guitar tablature line (e.g. e|---0---2---|, |--, fret notation)
 */
export function isTabLine(line: string): boolean {
  const trimmed = line.trim();
  if (!trimmed) return false;
  // Tab string names: e|, B|, G|, D|, A|, E|
  if (/^[eEaAdDgGbB]\s*\|/.test(trimmed)) return true;
  // Standard tab boundaries or dash series
  if (trimmed.includes('---') || trimmed.includes('|--') || trimmed.includes('--|') || /\|\s*-{2,}/.test(trimmed)) return true;
  // Fret numbers and dashes representation
  if (/^[0-9\s\|\-hpbr\/\\]{6,}$/.test(trimmed) && (trimmed.includes('-') || trimmed.includes('|'))) return true;
  return false;
}

/**
 * Checks if a text line is predominantly made of chord symbols
 */
export function isChordLine(line: string): boolean {
  const trimmed = line.trim();
  if (!trimmed) return false;
  if (isTabLine(line)) return false;
  if (/^\[.*\]$/.test(trimmed)) return false;
  if (trimmed.startsWith('#')) return false;

  const tokens = trimmed.split(/\s+/).filter(Boolean);
  if (tokens.length === 0) return false;

  let chordCount = 0;
  for (const token of tokens) {
    const cleanToken = token.replace(/^[\[\(\{]+/, '').replace(/[\]\)\},.:]+$/, '');
    if (CHORD_REGEX.test(cleanToken)) {
      chordCount++;
    }
  }

  // If at least 50% of tokens are valid chords (or all tokens if 1 or 2 tokens)
  return tokens.length <= 2 ? chordCount > 0 : (chordCount / tokens.length >= 0.5);
}

/**
 * Extract chord tokens with character column index from a chord line
 */
export function extractChordTokenPositions(chordLine: string): ChordTokenPosition[] {
  const regex = /\b([A-G][b#]?(?:m|maj|min|dim|aug|sus[24]?|add[0-9]|maj7|m7|min7|m6|6|7|9|11|13|dim7|°|\+)?(?:\/[A-G][b#]?)?)\b/g;
  const positions: ChordTokenPosition[] = [];
  let m: RegExpExecArray | null;
  while ((m = regex.exec(chordLine)) !== null) {
    positions.push({ chord: m[1], index: m.index });
  }
  return positions;
}

// Transpose a single chord string (e.g. "G" -> "A", "Am7" -> "Bm7", "F#/Bb" -> "G/B")
export function transposeChord(chord: string, semitones: number): string {
  if (!chord || semitones === 0) return chord;

  const transposeNote = (note: string): string => {
    let clean = note.toUpperCase();
    if (clean === 'DB') clean = 'C#';
    if (clean === 'EB') clean = 'D#';
    if (clean === 'GB') clean = 'F#';
    if (clean === 'AB') clean = 'G#';
    if (clean === 'BB') clean = 'A#';

    const idx = NOTE_NAMES.indexOf(clean as NoteName);
    if (idx === -1) return note;

    const newIdx = (idx + semitones + 120) % 12;
    return NOTE_NAMES[newIdx];
  };

  return chord.replace(/([A-G][b#]?)/g, (match) => {
    return transposeNote(match);
  });
}

/**
 * Transpose guitar tablature fret numbers by semitones while preserving tab dashes & column alignment.
 * e.g. e|---3---2---0---| (+2) -> e|---5---4---2---|
 */
export function transposeTabLine(line: string, semitones: number): string {
  if (semitones === 0 || !isTabLine(line)) return line;

  const pipeIdx = line.indexOf('|');
  const prefix = pipeIdx >= 0 ? line.slice(0, pipeIdx + 1) : '';
  const body = pipeIdx >= 0 ? line.slice(pipeIdx + 1) : line;

  // Replace fret numbers (1-2 digits) while adjusting adjacent dashes to keep spacing consistent
  const shiftedBody = body.replace(/(\d{1,2})(-?)/g, (_match, numStr: string, trailingDash: string) => {
    const origFret = parseInt(numStr, 10);
    if (Number.isNaN(origFret) || origFret > 24) return `${numStr}${trailingDash}`;

    let nextFret = origFret + semitones;
    while (nextFret < 0) nextFret += 12;
    while (nextFret > 24) nextFret -= 12;

    const nextStr = String(nextFret);
    if (nextStr.length > numStr.length && trailingDash === '-') {
      // Absorb one trailing dash to preserve column width
      return nextStr;
    }
    if (nextStr.length < numStr.length) {
      // Restore one dash to preserve column width
      return `${nextStr}-${trailingDash}`;
    }
    return `${nextStr}${trailingDash}`;
  });

  return `${prefix}${shiftedBody}`;
}

// Transpose entire song raw text (bracketed chords [G], plain chord lines, and optionally tablature frets)
export function transposeSongText(
  rawText: string,
  semitones: number,
  options?: { transposeTabFrets?: boolean }
): string {
  if (semitones === 0) return rawText;

  const transposeTabs = options?.transposeTabFrets ?? true;
  const lines = rawText.split('\n');
  const transposedLines: string[] = [];

  for (const line of lines) {
    // 0. If line is a guitar tablature line
    if (isTabLine(line)) {
      transposedLines.push(transposeTabs ? transposeTabLine(line, semitones) : line);
      continue;
    }

    // 1. If line contains bracketed chords e.g. [G] or [Am7]
    if (/\[[A-G][b#]?[^\]]*\]/.test(line)) {
      const transLine = line.replace(/\[([A-G][b#]?[^\]]*)\]/g, (_, chord) => {
        return `[${transposeChord(chord, semitones)}]`;
      });
      transposedLines.push(transLine);
      continue;
    }

    // 2. If line is a plain chord line e.g. "G         D         Em"
    if (isChordLine(line)) {
      const transLine = line.replace(/\b([A-G][b#]?(?:m|maj|min|dim|aug|sus[24]?|add[0-9]|maj7|m7|min7|m6|6|7|9|11|13|dim7|°|\+)?(?:\/[A-G][b#]?)?)\b/g, (c) => {
        return transposeChord(c, semitones);
      });
      transposedLines.push(transLine);
      continue;
    }

    transposedLines.push(line);
  }

  return transposedLines.join('\n');
}

// Parse raw song text into structured lines for interactive display
export function parseSongText(rawText: string): SongLine[] {
  const rawLines = rawText.split('\n');
  const parsedLines: SongLine[] = [];

  let i = 0;
  while (i < rawLines.length) {
    const line = rawLines[i];
    const trimmed = line.trim();

    // 1. Empty line
    if (!trimmed) {
      parsedLines.push({ type: 'empty' });
      i++;
      continue;
    }

    // 2. Section headers like [Verse 1], [Chorus], [Intro], [Solo], # --- Page 1 ---
    if (/^\[(Verse|Chorus|Intro|Bridge|Outro|Couplet|Refrain|Solo|Pont|Page|Riff)[^\]]*\]$/i.test(trimmed) || /^#\s*---\s*Page/i.test(trimmed)) {
      parsedLines.push({
        type: 'section-header',
        content: trimmed.replace(/^[\[#\s\-]+|[\]#\s\-]+$/g, '').trim()
      });
      i++;
      continue;
    }

    // 3. Tablature block detection (accumulate consecutive tab lines into a single tab-block)
    if (isTabLine(line)) {
      const tabLines: string[] = [];
      while (i < rawLines.length && (isTabLine(rawLines[i]) || (!rawLines[i].trim() && i + 1 < rawLines.length && isTabLine(rawLines[i + 1])))) {
        if (!rawLines[i].trim()) {
          // preserve blank line only if next line is also tab
          tabLines.push('');
        } else {
          tabLines.push(rawLines[i]);
        }
        i++;
      }
      parsedLines.push({
        type: 'tab-block',
        tabLines
      });
      continue;
    }

    // 4. Bracketed chords inside lyrics e.g. "Mama [G]take this [D]badge off of [Am]me"
    if (/\[[A-G][b#]?[^\]]*\]/.test(line)) {
      const parts: { chord?: string; text: string }[] = [];
      const regex = /\[([A-G][b#]?[^\]]*)\]([^\[]*)/g;
      let match: RegExpExecArray | null;

      const firstBracket = line.indexOf('[');
      if (firstBracket > 0) {
        parts.push({ text: line.substring(0, firstBracket) });
        regex.lastIndex = firstBracket;
      }

      while ((match = regex.exec(line)) !== null) {
        const chord = match[1];
        const text = match[2];
        parts.push({ chord, text });
      }

      parsedLines.push({
        type: 'chords-and-lyrics',
        items: parts
      });
      i++;
      continue;
    }

    // 5. Standard Chord Line detection (e.g. "G         D         Em        C")
    if (isChordLine(line)) {
      const nextLine = i + 1 < rawLines.length ? rawLines[i + 1] : null;
      const chords = extractChordTokenPositions(line);

      // If next line is a lyrics line (not tab, not header, not chord line, not empty)
      if (
        nextLine && 
        nextLine.trim().length > 0 && 
        !isTabLine(nextLine) && 
        !isChordLine(nextLine) && 
        !nextLine.trim().startsWith('[') && 
        !nextLine.trim().startsWith('#')
      ) {
        parsedLines.push({
          type: 'chords-above-lyrics',
          chordLine: line,
          lyricLine: nextLine,
          chords
        });
        i += 2;
        continue;
      }

      // Standalone chord line (e.g. Intro chord progression)
      parsedLines.push({
        type: 'chord-line',
        chordLine: line,
        chords
      });
      i++;
      continue;
    }

    // 6. Standard lyrics or commentary line
    parsedLines.push({
      type: 'lyrics-only',
      content: line
    });
    i++;
  }

  return parsedLines;
}

export const PRELOADED_SONGS: SongData[] = [
  {
    id: 'knockin_on_heavens_door',
    title: "Knockin' on Heaven's Door",
    artist: 'Bob Dylan / Guns N\' Roses',
    key: 'G',
    scrollSpeed: 2,
    versionType: 'Accords & Paroles',
    rawText: `[Intro]
[G] [D] [Am]
[G] [D] [C]

[Verse 1]
[G] Mama, take this [D]badge off of [Am]me
[G] I can't [D]use it any[C]more
[G] It's gettin' [D]dark, too dark for me to [Am]see
[G] I feel like I'm [D]knockin' on heaven's [C]door

[Chorus]
[G] Knock, knock, [D]knockin' on heaven's [Am]door
[G] Knock, knock, [D]knockin' on heaven's [C]door
[G] Knock, knock, [D]knockin' on heaven's [Am]door
[G] Knock, knock, [D]knockin' on heaven's [C]door

[Verse 2]
[G] Mama, put my [D]guns in the [Am]ground
[G] I can't [D]shoot them any[C]more
[G] That long black [D]cloud is comin' on [Am]down
[G] I feel like I'm [D]knockin' on heaven's [C]door

[Chorus]
[G] Knock, knock, [D]knockin' on heaven's [Am]door
[G] Knock, knock, [D]knockin' on heaven's [C]door`
  },
  {
    id: 'knockin_on_heavens_door_solo',
    title: "Knockin' on Heaven's Door (Solo)",
    artist: 'Bob Dylan / Guns N\' Roses',
    key: 'G',
    scrollSpeed: 2,
    versionType: 'Solo',
    rawText: `[Solo Guitare - Slash Style]
Tonalité : Sol Majeur (G)
Accompagnement : [G] [D] [C]  |  [G] [D] [Am]

e|---------------------------------------------------------|
B|--15b17---15b17r15--13--15-----------13--15b17--15-------|
G|----------------------------14~---14----------------12~--|
D|---------------------------------------------------------|
A|---------------------------------------------------------|
E|---------------------------------------------------------|

e|---------------------------------------------------------|
B|---------12--13--12h13p12--------------------------------|
G|--12/14--------------------14--12--14b16--14p12----------|
D|-------------------------------------------------14~-----|
A|---------------------------------------------------------|
E|---------------------------------------------------------|

e|--15b17--15--12------------------------------------------|
B|-----------------15b17--15--13--15p13--------------------|
G|--------------------------------------14--12-------------|
D|----------------------------------------------14---------|
A|---------------------------------------------------------|
E|---------------------------------------------------------|

e|-----------------------15--------------------------------|
B|--15b17r15p13--15~---------15b17r15--13~-----------------|
G|---------------------------------------------------------|
D|---------------------------------------------------------|
A|---------------------------------------------------------|
E|---------------------------------------------------------|`
  },
  {
    id: 'knockin_on_heavens_door_intro',
    title: "Knockin' on Heaven's Door (Intro)",
    artist: 'Bob Dylan / Guns N\' Roses',
    key: 'G',
    scrollSpeed: 2,
    versionType: 'Intro',
    rawText: `[Intro Acoustique & Embellissements]

   [G]                  [D]                  [Am]
e|--------3-----------|--------2h3p2--------|--------0-----------|
B|--------0-----------|-----3---------3-----|-----1-----1--------|
G|-----0-----0--------|---2--------------2--|---2----------2-----|
D|---0----------0-----|-0-------------------|-----------------2--|
A|--------------------|---------------------|-0------------------|
E|-3------------------|---------------------|--------------------|

   [G]                  [D]                  [C]
e|--------3-----------|--------2h3p2--------|--------0-----------|
B|--------0-----------|-----3---------3-----|-----1-----1--------|
G|-----0-----0--------|---2--------------2--|---0----------0-----|
D|---0----------0-----|-0-------------------|-----------------2--|
A|--------------------|---------------------|-3------------------|
E|-3------------------|---------------------|--------------------|`
  },
  {
    id: 'stand_by_me',
    title: 'Stand by Me',
    artist: 'Ben E. King',
    key: 'A',
    scrollSpeed: 2,
    versionType: 'Accords & Paroles',
    rawText: `[Intro]
[A] [F#m] [D] [E] [A]

[Verse 1]
When the [A]night has come
And the [F#m]land is dark
And the [D]moon is the [E]only light we'll [A]see
No, I [A]won't be afraid, no, I [F#m]won't be afraid
Just as [D]long as you [E]stand, stand by [A]me

[Chorus]
So darling, darling, [A]stand by me
Oh, [F#m]stand by me
Oh, [D]stand, [E]stand by me, [A]stand by me`
  },
  {
    id: 'hallelujah',
    title: 'Hallelujah',
    artist: 'Leonard Cohen / Jeff Buckley',
    key: 'C',
    scrollSpeed: 1,
    versionType: 'Accords & Paroles',
    rawText: `[Verse 1]
I've [C]heard there was a [Am]secret chord
That [C]David played, and it [Am]pleased the Lord
But [F]you don't really [G]care for music, [C]do you? [G]
It [C]goes like this, the [F]fourth, the [G]fifth
The [Am]minor fall, the [F]major lift
The [G]baffled king com[E7]posing Halle[Am]lujah

[Chorus]
Halle[F]lujah, Halle[Am]lujah
Halle[F]lujah, Halle[C]lu---[G]--[C]jah`
  },
  {
    id: 'hallelujah_intro',
    title: 'Hallelujah (Intro & Arpège)',
    artist: 'Leonard Cohen / Jeff Buckley',
    key: 'C',
    scrollSpeed: 1,
    versionType: 'Intro',
    rawText: `[Intro Arpège - Fingerpicking 6/8]

   [C]                     [Am]
e|-------0-----------0---|-------0-----------0---|
B|-----1---1-------1---1-|-----1---1-------1---1-|
G|---0-------0---0-------|---2-------2---2-------|
D|-----------------------|-----------------------|
A|-3-----------3---------|-0-----------0---------|
E|-----------------------|-----------------------|

   [C]                     [Am]
e|-------0-----------0---|-------0-----------0---|
B|-----1---1-------1---1-|-----1---1-------1---1-|
G|---0-------0---0-------|---2-------2---2-------|
D|-----------------------|-----------------------|
A|-3-----------3---------|-0-----------0---------|
E|-----------------------|-----------------------|`
  }
];
