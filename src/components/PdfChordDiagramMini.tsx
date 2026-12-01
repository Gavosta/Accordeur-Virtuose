import React from 'react';
import { DetectedChordInfo } from '../utils/pdfTabExtractor';
import { Volume2 } from 'lucide-react';

interface PdfChordDiagramMiniProps {
  chord: DetectedChordInfo;
  onPlay?: (chordName: string) => void;
  isSelected?: boolean;
  onSelect?: (chordName: string) => void;
}

export const PdfChordDiagramMini: React.FC<PdfChordDiagramMiniProps> = ({
  chord,
  onPlay,
  isSelected = false,
  onSelect
}) => {
  const voicing = chord.voicing;
  const frets = voicing?.frets || [-1, -1, -1, -1, -1, -1];
  const baseFret = voicing?.baseFret || 1;

  // Mini fretboard configuration
  // 6 vertical lines (strings 6, 5, 4, 3, 2, 1) and 4 fret spaces
  const numStrings = 6;
  const numFrets = 4;
  const width = 88;
  const height = 110;
  const startX = 16;
  const endX = 72;
  const stringSpacing = (endX - startX) / (numStrings - 1);
  const startY = 24;
  const endY = 96;
  const fretSpacing = (endY - startY) / numFrets;

  const handlePlayClick = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (onPlay) {
      onPlay(chord.name);
    }
  };

  return (
    <div
      onClick={() => onSelect && onSelect(chord.name)}
      className={`group relative flex flex-col items-center p-2 rounded-2xl border transition-all cursor-pointer ${
        isSelected
          ? 'bg-sky-950/60 border-sky-400 ring-2 ring-sky-500/30 shadow-lg shadow-sky-950/50'
          : 'bg-neutral-900/90 border-neutral-800 hover:border-sky-500/50 hover:bg-neutral-850'
      }`}
    >
      {/* Top Header: Chord Name & Count Badge */}
      <div className="w-full flex items-center justify-between gap-1 mb-1 px-1">
        <span className="font-mono font-black text-sm text-sky-400 group-hover:text-sky-300 transition-colors">
          {chord.name}
        </span>
        <span className="text-[10px] font-mono font-semibold px-1.5 py-0.5 rounded-full bg-sky-500/10 text-sky-300 border border-sky-500/20" title={`Utilisé ${chord.count} fois dans le PDF`}>
          {chord.count}×
        </span>
      </div>

      {/* Mini SVG Chord Diagram */}
      <div className="relative bg-neutral-950/80 rounded-xl p-1 border border-neutral-800/80 flex items-center justify-center">
        <svg width={width} height={height} className="select-none">
          {/* Base Fret label if > 1 */}
          {baseFret > 1 && (
            <text
              x="2"
              y={startY + 12}
              fill="#94a3b8"
              fontSize="9"
              fontFamily="monospace"
              fontWeight="bold"
            >
              {baseFret}fr
            </text>
          )}

          {/* Nut line if baseFret === 1 */}
          {baseFret === 1 ? (
            <line
              x1={startX}
              y1={startY}
              x2={endX}
              y2={startY}
              stroke="#e2e8f0"
              strokeWidth="3"
            />
          ) : (
            <line
              x1={startX}
              y1={startY}
              x2={endX}
              y2={startY}
              stroke="#64748b"
              strokeWidth="1"
            />
          )}

          {/* Fret lines (horizontal) */}
          {Array.from({ length: numFrets }).map((_, i) => (
            <line
              key={`fret-${i}`}
              x1={startX}
              y1={startY + (i + 1) * fretSpacing}
              x2={endX}
              y2={startY + (i + 1) * fretSpacing}
              stroke="#334155"
              strokeWidth="1"
            />
          ))}

          {/* String lines (vertical) */}
          {Array.from({ length: numStrings }).map((_, i) => (
            <line
              key={`str-${i}`}
              x1={startX + i * stringSpacing}
              y1={startY}
              x2={startX + i * stringSpacing}
              y2={endY}
              stroke="#475569"
              strokeWidth={1 + (5 - i) * 0.25} // lower strings thicker
            />
          ))}

          {/* String indicators: X, O, or finger dot */}
          {frets.map((fretVal, stringIdx) => {
            const x = startX + stringIdx * stringSpacing;

            if (fretVal === -1) {
              // Muted string 'x'
              return (
                <text
                  key={`mute-${stringIdx}`}
                  x={x}
                  y={startY - 6}
                  textAnchor="middle"
                  fill="#ef4444"
                  fontSize="10"
                  fontFamily="sans-serif"
                  fontWeight="bold"
                >
                  ✕
                </text>
              );
            }

            if (fretVal === 0) {
              // Open string 'o'
              return (
                <circle
                  key={`open-${stringIdx}`}
                  cx={x}
                  cy={startY - 8}
                  r="3.5"
                  stroke="#38bdf8"
                  strokeWidth="1.5"
                  fill="none"
                />
              );
            }

            // Fretted dot
            const relativeFret = fretVal - (baseFret - 1);
            if (relativeFret >= 1 && relativeFret <= numFrets) {
              const y = startY + (relativeFret - 0.5) * fretSpacing;
              return (
                <g key={`dot-${stringIdx}`}>
                  <circle
                    cx={x}
                    cy={y}
                    r="4.5"
                    fill="#38bdf8"
                    stroke="#0284c7"
                    strokeWidth="1.5"
                  />
                </g>
              );
            }

            return null;
          })}
        </svg>

        {/* Audio play button */}
        <button
          onClick={handlePlayClick}
          className="absolute bottom-1.5 right-1.5 p-1 rounded-full bg-sky-500/20 hover:bg-sky-500 text-sky-400 hover:text-black border border-sky-500/40 transition-all opacity-80 hover:opacity-100 active:scale-90"
          title={`Écouter ${chord.name}`}
        >
          <Volume2 className="w-3 h-3" />
        </button>
      </div>

      {/* Sub-label: Quality */}
      <span className="text-[10px] text-neutral-400 mt-1 capitalize truncate max-w-full">
        {chord.type === 'Major' ? 'Majeur' : chord.type === 'Minor' ? 'Mineur' : chord.type}
      </span>
    </div>
  );
};
