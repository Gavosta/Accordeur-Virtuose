import * as pdfjsLib from 'pdfjs-dist';
import pdfWorker from 'pdfjs-dist/build/pdf.worker.min.js?url';
import { createWorker, Worker as TesseractWorker } from 'tesseract.js';
import { NoteName } from '../types/tuner';
import { getUltimateChartChord, UltimateChordEntry, CHART_KEYS } from './ultimateChordChartData';

// Configure pdf.js worker for browser execution
if (typeof window !== 'undefined' && pdfjsLib.GlobalWorkerOptions) {
  pdfjsLib.GlobalWorkerOptions.workerSrc = pdfWorker;
}

export interface DetectedChordInfo {
  name: string;
  count: number;
  root: string;
  type: string;
  voicing: UltimateChordEntry | null;
  bassNote?: string;
}

export interface PdfExtractionProgress {
  stage: 'pdf' | 'ocr';
  page: number;
  totalPages: number;
  percent: number;
  message: string;
}

export interface PdfExtractionOptions {
  forceOcr?: boolean;
  onProgress?: (progress: PdfExtractionProgress) => void;
}

export interface ExtractedPdfResult {
  title: string;
  artist: string;
  key?: string;
  capo?: number;
  pageCount: number;
  rawTextBracketed: string; // [G] Lyrics format
  rawTextStandard: string;  // Chords above lyrics format
  rawTextOriginal: string;  // 100% complete text directly from all PDF pages
  detectedChords: DetectedChordInfo[];
  detectedKeySuggestion?: string;
  isScannedOrImageOnly?: boolean;
  ocrUsed?: boolean;
  ocrConfidence?: number;
}

// Regex to capture standard chords in guitar sheets
const CHORD_TOKEN_REGEX = /\b([A-G][b#]?)(m|maj|min|dim|aug|sus[24]?|add[0-9]|maj7|m7|min7|m6|6|7|9|11|13|dim7|°|\+)?(?:\/([A-G][b#]?))?\b/g;

// Standard musical notes for key estimation
const SHARP_TO_FLAT: Record<string, string> = {
  'A#': 'Bb',
  'C#': 'Db',
  'D#': 'Eb',
  'F#': 'F#',
  'G#': 'Ab',
};

const FLAT_TO_SHARP: Record<string, string> = {
  'Bb': 'A#',
  'Db': 'C#',
  'Eb': 'D#',
  'Gb': 'F#',
  'Ab': 'G#',
};

/**
 * Normalize chord name to root and quality for chord chart lookup
 */
export function resolveChordVoicing(chordName: string): { 
  root: string; 
  type: string; 
  entry: UltimateChordEntry | null;
  bassNote?: string;
} {
  const clean = chordName.replace(/^[\[\(]/, '').replace(/[\]\)]$/, '').trim();
  const slashParts = clean.split('/');
  const mainPart = slashParts[0];
  const bassNote = slashParts[1];

  const match = mainPart.match(/^([A-G][b#]?)(.*)$/);
  if (!match) {
    return { root: '', type: 'Major', entry: null, bassNote };
  }

  let root = match[1];
  const rawQuality = (match[2] || '').toLowerCase().trim();

  // Normalize root to one of CHART_KEYS: 'Ab', 'A', 'Bb', 'B', 'C', 'Db', 'D', 'Eb', 'E', 'F', 'F#', 'G'
  if (!CHART_KEYS.includes(root)) {
    if (SHARP_TO_FLAT[root] && CHART_KEYS.includes(SHARP_TO_FLAT[root])) {
      root = SHARP_TO_FLAT[root];
    } else if (FLAT_TO_SHARP[root] && CHART_KEYS.includes(FLAT_TO_SHARP[root])) {
      root = FLAT_TO_SHARP[root];
    }
  }

  // Determine chord type
  let type = 'Major';
  if (rawQuality === 'm' || rawQuality === 'min' || rawQuality === 'minor') {
    type = 'Minor';
  } else if (rawQuality === 'm7' || rawQuality === 'min7') {
    type = 'm7';
  } else if (rawQuality === 'maj7' || rawQuality === 'm7+' || rawQuality === 'Δ') {
    type = 'maj7';
  } else if (rawQuality === '7' || rawQuality === 'dom7') {
    type = '7';
  } else if (rawQuality === '6') {
    type = '6';
  } else if (rawQuality === 'm6' || rawQuality === 'min6') {
    type = 'm6';
  } else if (rawQuality === '9') {
    type = '9';
  } else if (rawQuality === 'dim' || rawQuality === 'dim7' || rawQuality === '°') {
    type = 'dim';
  } else if (rawQuality === 'aug' || rawQuality === '+' || rawQuality === 'aug7') {
    type = 'aug';
  } else if (rawQuality.startsWith('sus') || rawQuality === 'sus4') {
    type = 'sus4';
  } else if (rawQuality === '' || rawQuality === 'maj') {
    type = 'Major';
  } else {
    // Fallback: if contains 'm' without 'maj', assume minor
    if (rawQuality.startsWith('m') && !rawQuality.startsWith('maj')) {
      type = 'Minor';
    }
  }

  try {
    const entry = getUltimateChartChord(root, type);
    return { root, type, entry, bassNote };
  } catch {
    return { root, type, entry: null, bassNote };
  }
}

/**
 * Check if a text line is predominantly made of guitar chords
 */
export function isChordLine(line: string): boolean {
  const trimmed = line.trim();
  if (!trimmed) return false;
  
  // Tablature string line e.g. e|---0---2---| or |-- or fret notation
  if (/^[eEaAdDgGbB]\|/.test(trimmed)) return false;
  if (/^[0-9\s\|\-]+$/.test(trimmed)) return false;
  if (trimmed.includes('---') || trimmed.includes('|--') || trimmed.includes('--|')) return false;
  // Section header [Chorus]
  if (/^\[.*\]$/.test(trimmed)) return false;

  const tokens = trimmed.split(/\s+/).filter(Boolean);
  if (tokens.length === 0) return false;

  let chordCount = 0;
  for (const token of tokens) {
    // Remove brackets or punctuation
    const cleanToken = token.replace(/^[\[\(\{]+/, '').replace(/[\]\)\},.]+$/, '');
    if (/^[A-G][b#]?(?:m|maj|min|dim|aug|sus[24]?|add[0-9]|maj7|m7|min7|m6|6|7|9|11|13|dim7|°|\+)?(?:\/[A-G][b#]?)?$/.test(cleanToken)) {
      chordCount++;
    }
  }

  // If more than 60% of words are valid chord symbols, consider it a chord line
  return chordCount / tokens.length >= 0.55;
}

/**
 * Extract all unique chord tokens and frequencies from text
 */
export function extractChordsFromText(text: string): DetectedChordInfo[] {
  const counts: Record<string, number> = {};
  const lines = text.split('\n');

  for (const line of lines) {
    // Check bracketed chords [Am] or standalone tokens in chord lines
    const bracketMatches = line.matchAll(/\[([A-G][b#]?[^\]]*)\]/g);
    let foundInBrackets = false;
    for (const match of bracketMatches) {
      foundInBrackets = true;
      const c = match[1].trim();
      counts[c] = (counts[c] || 0) + 1;
    }

    if (!foundInBrackets && isChordLine(line)) {
      const tokens = line.trim().split(/\s+/).filter(Boolean);
      for (const token of tokens) {
        const clean = token.replace(/^[\[\(\{]+/, '').replace(/[\]\)\},.]+$/, '');
        if (/^[A-G][b#]?(?:m|maj|min|dim|aug|sus[24]?|add[0-9]|maj7|m7|min7|m6|6|7|9|11|13|dim7|°|\+)?(?:\/[A-G][b#]?)?$/.test(clean)) {
          counts[clean] = (counts[clean] || 0) + 1;
        }
      }
    }
  }

  const results: DetectedChordInfo[] = [];
  for (const [name, count] of Object.entries(counts)) {
    const voicingData = resolveChordVoicing(name);
    results.push({
      name,
      count,
      root: voicingData.root,
      type: voicingData.type,
      voicing: voicingData.entry,
      bassNote: voicingData.bassNote
    });
  }

  // Sort by count descending
  return results.sort((a, b) => b.count - a.count);
}

/**
 * Suggest most probable musical key from detected chords
 */
export function guessSongKey(detectedChords: DetectedChordInfo[]): string | undefined {
  if (detectedChords.length === 0) return undefined;

  // Key scoring based on common triads
  const keyFamilies: Record<string, string[]> = {
    'G': ['G', 'C', 'D', 'Em', 'Am', 'Bm', 'D7'],
    'C': ['C', 'F', 'G', 'Am', 'Dm', 'Em', 'G7'],
    'D': ['D', 'G', 'A', 'Bm', 'Em', 'F#m', 'A7'],
    'A': ['A', 'D', 'E', 'F#m', 'Bm', 'C#m', 'E7'],
    'E': ['E', 'A', 'B', 'C#m', 'F#m', 'G#m', 'B7'],
    'Am': ['Am', 'Dm', 'E', 'E7', 'F', 'G', 'C'],
    'Em': ['Em', 'Am', 'B', 'B7', 'C', 'D', 'G'],
    'Dm': ['Dm', 'Gm', 'A', 'A7', 'Bb', 'C', 'F'],
    'F': ['F', 'Bb', 'C', 'Dm', 'Gm', 'Am', 'C7']
  };

  let bestKey: string | undefined = undefined;
  let highestScore = -1;

  for (const [key, family] of Object.entries(keyFamilies)) {
    let score = 0;
    for (const chord of detectedChords) {
      if (family.includes(chord.name)) {
        score += chord.count;
      }
    }
    if (score > highestScore) {
      highestScore = score;
      bestKey = key;
    }
  }

  return bestKey || detectedChords[0]?.name;
}

/**
 * Merge chord line and lyrics line into bracketed line:
 * "  G          D          Em"
 * "Mama take this badge off"
 * -> "[G]Mama take this [D]badge off [Em]"
 */
export function mergeChordAndLyricLines(chordLine: string, lyricLine: string): string {
  // Find chords with their column start index in chordLine
  const regex = /\b([A-G][b#]?(?:m|maj|min|dim|aug|sus[24]?|add[0-9]|maj7|m7|min7|m6|6|7|9|11|13|dim7|°|\+)?(?:\/[A-G][b#]?)?)\b/g;
  const chords: { chord: string; index: number }[] = [];
  let m: RegExpExecArray | null;

  while ((m = regex.exec(chordLine)) !== null) {
    chords.push({ chord: m[1], index: m.index });
  }

  if (chords.length === 0) return lyricLine;

  let result = '';
  let lyricCursor = 0;

  for (let i = 0; i < chords.length; i++) {
    const { chord, index } = chords[i];
    
    // Copy lyric characters up to the chord index
    if (index > lyricCursor && lyricCursor < lyricLine.length) {
      result += lyricLine.substring(lyricCursor, Math.min(index, lyricLine.length));
      lyricCursor = Math.min(index, lyricLine.length);
    } else if (index > lyricLine.length && lyricCursor <= lyricLine.length) {
      result += lyricLine.substring(lyricCursor);
      lyricCursor = lyricLine.length;
      result += ' ';
    }

    result += `[${chord}]`;
  }

  // Append any remaining lyrics
  if (lyricCursor < lyricLine.length) {
    result += lyricLine.substring(lyricCursor);
  }

  return result.trim();
}

/**
 * Normalize OCR output lines so guitar tablatures, chords, and lyrics remain crisp and aligned
 */
function cleanOcrMusicLines(rawOcrText: string): string[] {
  const lines = rawOcrText.split(/\r?\n/);
  const cleaned: string[] = [];

  for (let line of lines) {
    // Normalize unicode dashes often produced by OCR on tablatures
    line = line.replace(/[—–−]/g, '-');
    // Fix common OCR string-label glitches like "e |---" or "e[---" or "el---" -> "e|---"
    line = line.replace(/^(\s*)([eEaAdDgGbB])\s*[\[\]Il\|]\s*(-{2,})/, '$1$2|$3');
    // Fix repeated space artifacts at end of line only
    line = line.replace(/\s+$/, '');
    cleaned.push(line);
  }

  // Trim leading/trailing empty lines while keeping internal structure
  while (cleaned.length > 0 && cleaned[0].trim() === '') cleaned.shift();
  while (cleaned.length > 0 && cleaned[cleaned.length - 1].trim() === '') cleaned.pop();

  return cleaned;
}

/**
 * Render a PDF.js page onto a high-contrast offscreen canvas for OCR recognition
 */
async function renderPdfPageToCanvas(page: pdfjsLib.PDFPageProxy, scale = 2.4): Promise<HTMLCanvasElement> {
  const viewport = page.getViewport({ scale });
  const canvas = document.createElement('canvas');
  canvas.width = Math.ceil(viewport.width);
  canvas.height = Math.ceil(viewport.height);

  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Impossible d’initialiser le contexte canvas pour l’OCR.');
  }

  // Paint solid white background so transparent PDFs convert cleanly for OCR
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  await page.render({
    canvasContext: ctx,
    viewport
  }).promise;

  // Boost contrast slightly for sharper chord & tab recognition
  try {
    const imgData = ctx.getImageData(0, 0, canvas.width, canvas.height);
    const data = imgData.data;
    for (let i = 0; i < data.length; i += 4) {
      const lum = 0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2];
      // Slight contrast stretch around threshold
      const val = lum > 205 ? 255 : lum < 95 ? 0 : lum;
      data[i] = val;
      data[i + 1] = val;
      data[i + 2] = val;
    }
    ctx.putImageData(imgData, 0, 0);
  } catch {
    // Ignore pixel processing issues on restricted canvases
  }

  return canvas;
}

/**
 * Shared pipeline converting extracted lines (digital PDF or OCR) into full ExtractedPdfResult
 */
function buildResultFromRawLines(
  rawExtractedLines: string[],
  rawOriginalPageLines: string[],
  filename: string,
  pageCount: number,
  ocrUsed: boolean,
  ocrConfidence?: number
): ExtractedPdfResult {
  // Detect Metadata: Title, Artist, Key, Capo
  let title = filename;
  let artist = 'Artiste Inconnu';
  let detectedKey: string | undefined = undefined;
  let detectedCapo: number | undefined = undefined;

  for (let i = 0; i < Math.min(20, rawExtractedLines.length); i++) {
    const line = rawExtractedLines[i].trim();
    if (!line || line.startsWith('# --- Page')) continue;

    const artistMatch = line.match(/(?:by|artiste|artist)\s*[:\-]?\s*([A-Za-z0-9\s&,.'-]+)/i);
    if (artistMatch) {
      artist = artistMatch[1].trim();
    }

    const titleMatch = line.match(/(?:titre|title)\s*[:\-]?\s*([A-Za-z0-9\s&,.'-]+)/i);
    if (titleMatch) {
      title = titleMatch[1].trim();
    }

    const keyMatch = line.match(/(?:key|tonalit[ée])\s*[:\-]?\s*([A-G][b#]?(?:m|maj|min)?)/i);
    if (keyMatch) {
      detectedKey = keyMatch[1].trim();
    }

    const capoMatch = line.match(/capo(?:\s*fret|\s*frette)?\s*[:\-]?\s*([0-9]+)/i);
    if (capoMatch) {
      detectedCapo = parseInt(capoMatch[1], 10);
    }
  }

  // Convert raw lines to Bracketed Tab format and Standard Tab format
  const bracketedLines: string[] = [];
  const standardLines: string[] = [];

  let idx = 0;
  while (idx < rawExtractedLines.length) {
    const currentLine = rawExtractedLines[idx];
    const nextLine = idx + 1 < rawExtractedLines.length ? rawExtractedLines[idx + 1] : null;

    // Section header detection
    const trimmed = currentLine.trim();
    if (/^(verse|chorus|couplet|refrain|intro|outro|bridge|solo|pont)[0-9\s:]*$/i.test(trimmed)) {
      bracketedLines.push(`[${trimmed.replace(/:$/, '')}]`);
      standardLines.push(`[${trimmed.replace(/:$/, '')}]`);
      idx++;
      continue;
    }

    // Check if current is a chord line and next is lyrics line (don't merge if nextLine is tab)
    const isNextTab = nextLine && (nextLine.includes('---') || /^[eEaAdDgGbB]\|/.test(nextLine.trim()));
    if (isChordLine(currentLine) && nextLine && !isChordLine(nextLine) && !isNextTab && nextLine.trim().length > 0 && !nextLine.trim().startsWith('[')) {
      const merged = mergeChordAndLyricLines(currentLine, nextLine);
      bracketedLines.push(merged);

      standardLines.push(currentLine);
      standardLines.push(nextLine);
      idx += 2;
      continue;
    }

    // If current is standalone chord line
    if (isChordLine(currentLine)) {
      const formatted = currentLine.replace(/\b([A-G][b#]?(?:m|maj|min|dim|aug|sus[24]?|add[0-9]|maj7|m7|min7|m6|6|7|9|11|13|dim7|°|\+)?(?:\/[A-G][b#]?)?)\b/g, '[$1]');
      bracketedLines.push(formatted);
      standardLines.push(currentLine);
      idx++;
      continue;
    }

    // Normal line
    bracketedLines.push(currentLine);
    standardLines.push(currentLine);
    idx++;
  }

  const rawTextOriginal = rawOriginalPageLines.join('\n');
  const rawTextBracketed = bracketedLines.join('\n');
  const rawTextStandard = standardLines.join('\n');

  const totalExtractedLength = rawExtractedLines.join('').trim().length;
  const isScannedOrImageOnly = totalExtractedLength < 10;

  let finalOriginal = rawTextOriginal;
  let finalBracketed = rawTextBracketed;
  let finalStandard = rawTextStandard;

  if (isScannedOrImageOnly) {
    const starterTemplate = [
      `# ${title}`,
      `# Artiste: ${artist}`,
      `# Tonalité: ${detectedKey || 'G'}`,
      '',
      '[Intro]',
      '[G]  [D]  [Em]  [C]',
      '',
      '[Couplet 1]',
      '[G] Saisissez ou collez vos paroles ici [D]',
      '[Em] Vos accords sont modifiables en direct [C]',
      '',
      '[Refrain]',
      '[G] [D] [Em] [C]',
      '',
      '# Astuce : Vous pouvez coller le texte de votre partition ou saisir vos accords entre crochets comme [Am] ou [C]'
    ].join('\n');

    finalOriginal = starterTemplate;
    finalBracketed = starterTemplate;
    finalStandard = starterTemplate;
  }

  // Extract detected chords from the complete original text or bracketed
  const detectedChords = extractChordsFromText(finalBracketed.length > finalOriginal.length ? finalBracketed : finalOriginal);

  // Suggest key if not already defined
  const detectedKeySuggestion = detectedKey || guessSongKey(detectedChords);

  return {
    title,
    artist,
    key: detectedKey || detectedKeySuggestion,
    capo: detectedCapo,
    pageCount,
    rawTextOriginal: finalOriginal,
    rawTextBracketed: finalBracketed,
    rawTextStandard: finalStandard,
    detectedChords,
    detectedKeySuggestion,
    isScannedOrImageOnly,
    ocrUsed,
    ocrConfidence
  };
}

/**
 * Main parser: read a PDF File or ArrayBuffer and extract clean song tab txt & detected chords.
 * Automatically runs Tesseract.js OCR on scanned/image pages (or all pages if options.forceOcr is true).
 */
export async function extractTabsFromPdf(
  fileOrBuffer: File | ArrayBuffer,
  defaultTitle = 'Morceau Importé',
  options?: PdfExtractionOptions
): Promise<ExtractedPdfResult> {
  let arrayBuffer: ArrayBuffer;
  let filename = defaultTitle;

  if (fileOrBuffer instanceof File) {
    arrayBuffer = await fileOrBuffer.arrayBuffer();
    filename = fileOrBuffer.name.replace(/\.[^/.]+$/, '');
  } else {
    arrayBuffer = fileOrBuffer;
  }

  let pdfDoc: pdfjsLib.PDFDocumentProxy;
  const uint8Data = new Uint8Array(arrayBuffer);

  try {
    const loadingTask = pdfjsLib.getDocument({ 
      data: uint8Data,
      isEvalSupported: false,
      useSystemFonts: true 
    });
    pdfDoc = await loadingTask.promise;
  } catch (workerErr) {
    console.warn('Erreur chargement PDF avec worker, bascule en mode direct:', workerErr);
    try {
      const fallbackTask = pdfjsLib.getDocument({ 
        data: uint8Data,
        isEvalSupported: false,
        useSystemFonts: true
      });
      pdfDoc = await fallbackTask.promise;
    } catch (fallbackErr) {
      console.error('Échec complet chargement document PDF:', fallbackErr);
      throw new Error('Impossible de lire le document PDF. Fichier corrompu ou non lisible.');
    }
  }

  const pageCount = pdfDoc.numPages;
  const rawExtractedLines: string[] = [];
  const rawOriginalPageLines: string[] = [];

  let ocrWorker: TesseractWorker | null = null;
  let ocrUsed = false;
  const ocrConfidences: number[] = [];

  try {
    // Iterate over each page
    for (let pageNum = 1; pageNum <= pageCount; pageNum++) {
      options?.onProgress?.({
        stage: 'pdf',
        page: pageNum,
        totalPages: pageCount,
        percent: Math.round(((pageNum - 1) / pageCount) * 100),
        message: `Lecture page ${pageNum} / ${pageCount}...`
      });

      const page = await pdfDoc.getPage(pageNum);
      
      if (pageCount > 1) {
        const pageHeader = `# --- Page ${pageNum} sur ${pageCount} ---`;
        rawExtractedLines.push(pageHeader);
        rawOriginalPageLines.push(pageHeader);
      }

      let chosenLines: string[] = [];

      if (!options?.forceOcr) {
        const textContent = await page.getTextContent();

        // Direct stream extraction (respecting reading order)
        const directLines: string[] = [];
        let curDirect = '';
        for (const item of textContent.items) {
          if ('str' in item && typeof item.str === 'string') {
            curDirect += item.str;
            if (item.hasEOL) {
              directLines.push(curDirect);
              curDirect = '';
            }
          }
        }
        if (curDirect.trim()) {
          directLines.push(curDirect);
        }

        // Spatial layout extraction with robust Y-clustering
        interface TextItemPos {
          str: string;
          x: number;
          y: number;
          width: number;
        }

        const items: TextItemPos[] = [];
        for (const item of textContent.items) {
          if ('str' in item && typeof item.str === 'string') {
            const str = item.str;
            if (str.length === 0) continue;
            const transform = item.transform;
            const x = transform[4];
            const y = transform[5];
            items.push({ str, x, y, width: item.width || (str.length * 6) });
          }
        }

        items.sort((a, b) => b.y - a.y);

        interface LineGroup {
          items: TextItemPos[];
          totalY: number;
        }
        const lineGroups: LineGroup[] = [];
        const Y_TOLERANCE = 3.8;

        for (const item of items) {
          let placed = false;
          for (const group of lineGroups) {
            const avgY = group.totalY / group.items.length;
            if (Math.abs(avgY - item.y) <= Y_TOLERANCE) {
              group.items.push(item);
              group.totalY += item.y;
              placed = true;
              break;
            }
          }
          if (!placed) {
            lineGroups.push({ items: [item], totalY: item.y });
          }
        }

        lineGroups.sort((a, b) => (b.totalY / b.items.length) - (a.totalY / a.items.length));

        const spatialLines: string[] = [];
        for (const group of lineGroups) {
          group.items.sort((a, b) => a.x - b.x);

          let lineStr = '';
          let prevEndX = 0;

          for (const item of group.items) {
            if (prevEndX > 0) {
              const gap = item.x - prevEndX;
              if (gap > 3.5) {
                const spaces = Math.min(Math.max(Math.round(gap / 6), 1), 60);
                lineStr += ' '.repeat(spaces);
              }
            }
            lineStr += item.str;
            prevEndX = item.x + item.width;
          }

          if (lineStr.trim().length > 0) {
            spatialLines.push(lineStr);
          }
        }

        chosenLines = spatialLines.length >= directLines.length ? spatialLines : directLines;
      }

      // Check if digital extraction yielded enough text; otherwise automatically run OCR!
      const meaningfulChars = chosenLines.join('').replace(/\s+/g, '').length;
      if ((options?.forceOcr || meaningfulChars < 20) && typeof document !== 'undefined') {
        ocrUsed = true;
        options?.onProgress?.({
          stage: 'ocr',
          page: pageNum,
          totalPages: pageCount,
          percent: Math.round(((pageNum - 1) / pageCount) * 100),
          message: `OCR en cours — Page ${pageNum} / ${pageCount}...`
        });

        const canvas = await renderPdfPageToCanvas(page, 2.4);

        if (!ocrWorker) {
          ocrWorker = await createWorker(['eng', 'fra'], 1, {
            logger: (m) => {
              if (m.status === 'recognizing text' && typeof m.progress === 'number') {
                const overallPercent = Math.round(((pageNum - 1 + m.progress) / pageCount) * 100);
                options?.onProgress?.({
                  stage: 'ocr',
                  page: pageNum,
                  totalPages: pageCount,
                  percent: overallPercent,
                  message: `Analyse OCR Page ${pageNum}/${pageCount} (${Math.round(m.progress * 100)}%)...`
                });
              }
            }
          });
          await ocrWorker.setParameters({
            preserve_interword_spaces: '1'
          });
        }

        const ocrResult = await ocrWorker.recognize(canvas);
        if (typeof ocrResult.data.confidence === 'number') {
          ocrConfidences.push(ocrResult.data.confidence);
        }

        const ocrLines = cleanOcrMusicLines(ocrResult.data.text || '');
        if (ocrLines.length > 0) {
          chosenLines = ocrLines;
        }
      }

      for (const l of chosenLines) {
        rawExtractedLines.push(l);
        rawOriginalPageLines.push(l);
      }

      // Spacing between pages
      if (pageNum < pageCount) {
        rawExtractedLines.push('');
        rawOriginalPageLines.push('');
      }
    }
  } finally {
    if (ocrWorker) {
      await ocrWorker.terminate().catch(() => {});
    }
  }

  options?.onProgress?.({
    stage: ocrUsed ? 'ocr' : 'pdf',
    page: pageCount,
    totalPages: pageCount,
    percent: 100,
    message: 'Analyse terminée !'
  });

  const avgConfidence = ocrConfidences.length > 0
    ? Math.round(ocrConfidences.reduce((sum, c) => sum + c, 0) / ocrConfidences.length)
    : undefined;

  return buildResultFromRawLines(
    rawExtractedLines,
    rawOriginalPageLines,
    filename,
    pageCount,
    ocrUsed,
    avgConfidence
  );
}

/**
 * Extract lyrics, chords, and tabs directly from an image screenshot/photo using Tesseract.js OCR
 */
export async function extractTabsFromImage(
  file: File,
  options?: PdfExtractionOptions
): Promise<ExtractedPdfResult> {
  const filename = file.name.replace(/\.[^/.]+$/, '') || 'Partition Image OCR';
  let ocrWorker: TesseractWorker | null = null;

  try {
    options?.onProgress?.({
      stage: 'ocr',
      page: 1,
      totalPages: 1,
      percent: 5,
      message: 'Initialisation moteur OCR...'
    });

    ocrWorker = await createWorker(['eng', 'fra'], 1, {
      logger: (m) => {
        if (m.status === 'recognizing text' && typeof m.progress === 'number') {
          options?.onProgress?.({
            stage: 'ocr',
            page: 1,
            totalPages: 1,
            percent: Math.round(m.progress * 100),
            message: `Reconnaissance OCR (${Math.round(m.progress * 100)}%)...`
          });
        }
      }
    });

    await ocrWorker.setParameters({
      preserve_interword_spaces: '1'
    });

    const ocrResult = await ocrWorker.recognize(file);
    const ocrLines = cleanOcrMusicLines(ocrResult.data.text || '');

    return buildResultFromRawLines(
      ocrLines,
      ocrLines,
      filename,
      1,
      true,
      Math.round(ocrResult.data.confidence || 0)
    );
  } finally {
    if (ocrWorker) {
      await ocrWorker.terminate().catch(() => {});
    }
  }
}

