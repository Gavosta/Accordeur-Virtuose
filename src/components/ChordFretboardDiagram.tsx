import React from 'react';
import { ChordVoicing, ChordInstrumentId } from '../utils/chordDatabase';
import { NoteName, NotationSystem } from '../types/tuner';
import { SOLFEGE_MAP } from '../utils/temperaments';

interface ChordFretboardDiagramProps {
  voicing: ChordVoicing;
  instrument: ChordInstrumentId;
  notation: NotationSystem;
  chordNotes: NoteName[];
}

export const ChordFretboardDiagram: React.FC<ChordFretboardDiagramProps> = ({
  voicing,
  instrument,
  notation,
  chordNotes
}) => {
  // If piano, render interactive piano keyboard
  if (instrument === 'piano') {
    return (
      <div className="flex flex-col items-center py-3">
        <PianoChordView chordNotes={chordNotes} notation={notation} />
      </div>
    );
  }

  const { frets, fingers, baseFret, barres } = voicing;
  const numStrings = frets.length;
  const isUkulele = instrument === 'ukulele';
  const isBass = instrument === 'bass';

  // Diagram geometry
  const width = numStrings === 6 ? 230 : 180;
  const height = 230;
  const padLeft = 35;
  const padRight = 25;
  const padTop = 38;
  const padBottom = 28;

  const fretboardWidth = width - padLeft - padRight;
  const fretboardHeight = height - padTop - padBottom;
  const numFrets = 5;
  const fretDistance = fretboardHeight / numFrets;
  const stringDistance = fretboardWidth / (numStrings - 1);

  // String tuning labels
  const stringLabels = isUkulele 
    ? ['G', 'C', 'E', 'A'] 
    : isBass 
    ? ['E', 'A', 'D', 'G'] 
    : ['E', 'A', 'D', 'G', 'B', 'E'];

  return (
    <div className="flex flex-col items-center">
      <svg
        width={width}
        height={height}
        viewBox={`0 0 ${width} ${height}`}
        className="select-none overflow-visible"
      >
        {/* Starting fret indicator if > 1 */}
        {baseFret > 1 && (
          <text
            x={padLeft - 10}
            y={padTop + fretDistance * 0.6}
            textAnchor="end"
            fontSize="11"
            fill="#a3a3a3"
            fontWeight="bold"
            fontFamily="monospace"
          >
            {baseFret}fr
          </text>
        )}

        {/* Nut (Sillet de tête) if baseFret === 1 */}
        {baseFret === 1 && (
          <line
            x1={padLeft}
            y1={padTop}
            x2={width - padRight}
            y2={padTop}
            stroke="#f5f5f5"
            strokeWidth="5"
            strokeLinecap="round"
          />
        )}

        {/* Fret lines */}
        {Array.from({ length: numFrets + 1 }).map((_, i) => (
          <line
            key={`fret-${i}`}
            x1={padLeft}
            y1={padTop + i * fretDistance}
            x2={width - padRight}
            y2={padTop + i * fretDistance}
            stroke="#404040"
            strokeWidth={i === 0 && baseFret > 1 ? "2" : "1.5"}
          />
        ))}

        {/* String lines (with thickness proportional to gauge) */}
        {Array.from({ length: numStrings }).map((_, i) => {
          const x = padLeft + i * stringDistance;
          // Thicker on bass strings
          const strokeW = Math.max(1, (numStrings - i) * 0.5 + 0.8);

          return (
            <line
              key={`string-${i}`}
              x1={x}
              y1={padTop}
              x2={x}
              y2={padTop + numFrets * fretDistance}
              stroke="#737373"
              strokeWidth={strokeW}
            />
          );
        })}

        {/* Barre representation */}
        {barres && barres.map((b, idx) => {
          const fretIdx = b.fret - (baseFret - 1);
          if (fretIdx <= 0 || fretIdx > numFrets) return null;

          const y = padTop + (fretIdx - 0.5) * fretDistance;
          // strings are 1-based from high string (right) to low string (left)
          const startX = padLeft + (numStrings - b.toString) * stringDistance;
          const endX = padLeft + (numStrings - b.fromString) * stringDistance;

          return (
            <g key={`barre-${idx}`}>
              <rect
                x={startX - 10}
                y={y - 8}
                width={endX - startX + 20}
                height={16}
                rx={8}
                fill="#10b981"
                opacity="0.85"
              />
            </g>
          );
        })}

        {/* Finger Dots and Open/Muted String Indicators */}
        {frets.map((fretVal, strIdx) => {
          const x = padLeft + strIdx * stringDistance;

          // Muted string (X)
          if (fretVal === -1) {
            return (
              <text
                key={`str-mute-${strIdx}`}
                x={x}
                y={padTop - 12}
                textAnchor="middle"
                fontSize="12"
                fill="#ef4444"
                fontWeight="bold"
                fontFamily="sans-serif"
              >
                ✕
              </text>
            );
          }

          // Open string (O)
          if (fretVal === 0) {
            return (
              <circle
                key={`str-open-${strIdx}`}
                cx={x}
                cy={padTop - 14}
                r="4.5"
                fill="none"
                stroke="#10b981"
                strokeWidth="2"
              />
            );
          }

          // Fretted dot
          const displayFret = fretVal - (baseFret - 1);
          if (displayFret > 0 && displayFret <= numFrets) {
            const y = padTop + (displayFret - 0.5) * fretDistance;
            const fingerNum = fingers ? fingers[strIdx] : 0;

            return (
              <g key={`fret-dot-${strIdx}`}>
                <circle
                  cx={x}
                  cy={y}
                  r="9"
                  fill="#10b981"
                  stroke="#ffffff"
                  strokeWidth="1.5"
                  className="shadow-sm"
                />
                {fingerNum && fingerNum > 0 ? (
                  <text
                    x={x}
                    y={y + 3.5}
                    textAnchor="middle"
                    fontSize="10"
                    fill="#000000"
                    fontWeight="bold"
                    fontFamily="monospace"
                  >
                    {fingerNum}
                  </text>
                ) : null}
              </g>
            );
          }
          return null;
        })}

        {/* Bottom String Name Labels */}
        {stringLabels.map((lbl, idx) => {
          const x = padLeft + idx * stringDistance;
          const display = notation === 'solfege' ? SOLFEGE_MAP[lbl as NoteName] || lbl : lbl;

          return (
            <text
              key={`str-lbl-${idx}`}
              x={x}
              y={padTop + numFrets * fretDistance + 18}
              textAnchor="middle"
              fontSize="9.5"
              fill="#737373"
              fontFamily="monospace"
              fontWeight="medium"
            >
              {display}
            </text>
          );
        })}
      </svg>

      {/* Legend guide */}
      <div className="flex items-center gap-4 text-[10px] text-neutral-400 font-mono mt-1">
        <span className="flex items-center gap-1">
          <span className="w-2.5 h-2.5 rounded-full border border-emerald-400 inline-block" />
          <span>À vide (O)</span>
        </span>
        <span className="flex items-center gap-1">
          <span className="text-rose-400 font-bold">✕</span>
          <span>Étouffée (X)</span>
        </span>
        {fingers && fingers.some(f => f > 0) && (
          <span className="flex items-center gap-1">
            <span className="w-3.5 h-3.5 rounded-full bg-emerald-500 text-neutral-950 font-bold flex items-center justify-center text-[8px]">1</span>
            <span>Doigt (1..4)</span>
          </span>
        )}
      </div>
    </div>
  );
};

/**
 * 2-Octave Keyboard view highlighting active chord keys
 */
const PianoChordView: React.FC<{ chordNotes: NoteName[]; notation: NotationSystem }> = ({
  chordNotes,
  notation
}) => {
  // 24 keys (2 octaves from C4 to B5)
  const WHITE_KEYS: NoteName[] = ['C', 'D', 'E', 'F', 'G', 'A', 'B'];
  const BLACK_KEYS: { note: NoteName; offsetPct: number }[] = [
    { note: 'C#', offsetPct: 14.28 },
    { note: 'D#', offsetPct: 28.57 },
    { note: 'F#', offsetPct: 57.14 },
    { note: 'G#', offsetPct: 71.42 },
    { note: 'A#', offsetPct: 85.71 }
  ];

  return (
    <div className="w-full max-w-sm flex flex-col items-center">
      {/* Visual Keyboard Container */}
      <div className="relative h-32 w-full bg-neutral-950 p-2 rounded-2xl border border-neutral-800 shadow-inner flex overflow-hidden">
        {/* Render 2 octaves of white keys (14 white keys) */}
        <div className="flex w-full h-full relative">
          {Array.from({ length: 14 }).map((_, i) => {
            const note = WHITE_KEYS[i % 7];
            const isPressed = chordNotes.includes(note);
            const label = notation === 'solfege' ? SOLFEGE_MAP[note] : note;

            return (
              <div
                key={`white-${i}`}
                className={`flex-1 h-full rounded-b-md border border-neutral-700/80 flex flex-col justify-end items-center pb-1.5 transition-colors relative ${
                  isPressed
                    ? 'bg-emerald-400 text-neutral-950 shadow-md font-bold'
                    : 'bg-neutral-100 hover:bg-neutral-200 text-neutral-600'
                }`}
              >
                {isPressed && (
                  <span className="w-2 h-2 rounded-full bg-neutral-950 mb-1" />
                )}
                <span className="text-[9px] font-mono leading-none">{label}</span>
              </div>
            );
          })}

          {/* Render Black keys over top */}
          {Array.from({ length: 2 }).map((_, octIdx) => (
            <React.Fragment key={`oct-${octIdx}`}>
              {BLACK_KEYS.map((bk) => {
                const isPressed = chordNotes.includes(bk.note);
                const leftPos = (octIdx * 50) + (bk.offsetPct * 0.5);

                return (
                  <div
                    key={`black-${octIdx}-${bk.note}`}
                    style={{
                      left: `${leftPos}%`,
                      width: '4.5%',
                      height: '62%'
                    }}
                    className={`absolute top-0 -ml-[2.25%] rounded-b-sm z-10 flex flex-col justify-end items-center pb-1 shadow-md transition-colors ${
                      isPressed
                        ? 'bg-emerald-500 border border-emerald-300 ring-2 ring-emerald-400/50'
                        : 'bg-neutral-900 border border-neutral-800'
                    }`}
                  >
                    {isPressed && (
                      <span className="w-1.5 h-1.5 rounded-full bg-white mb-0.5" />
                    )}
                  </div>
                );
              })}
            </React.Fragment>
          ))}
        </div>
      </div>

      <div className="flex items-center gap-2 mt-2 text-xs font-mono text-neutral-400">
        <span>Touches actives :</span>
        <div className="flex items-center gap-1 flex-wrap">
          {chordNotes.map(n => (
            <span
              key={n}
              className="px-1.5 py-0.5 rounded bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 font-bold"
            >
              {notation === 'solfege' ? SOLFEGE_MAP[n] : n}
            </span>
          ))}
        </div>
      </div>
    </div>
  );
};
