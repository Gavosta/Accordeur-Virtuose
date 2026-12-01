import React, { useState, useMemo } from 'react';
import { InstrumentPreset, NoteName, NotationSystem } from '../types/tuner';
import { 
  SCALE_DEFINITIONS, 
  getScaleNotes, 
  ScaleNoteInfo 
} from '../utils/scalesDatabase';
import { NOTE_NAMES, SOLFEGE_MAP, getTemperamentFrequency } from '../utils/temperaments';
import { toneGenerator } from '../utils/audioToneGenerator';
import { 
  X, 
  Play, 
  Volume2, 
  Sparkles, 
  Music, 
  Layers, 
  ChevronRight,
  Info
} from 'lucide-react';

interface ScaleLibrarySheetProps {
  isOpen: boolean;
  onClose: () => void;
  currentInstrument: InstrumentPreset;
  notation: NotationSystem;
  a4Frequency: number;
}

export const ScaleLibrarySheet: React.FC<ScaleLibrarySheetProps> = ({
  isOpen,
  onClose,
  currentInstrument,
  notation,
  a4Frequency
}) => {
  const [selectedRoot, setSelectedRoot] = useState<NoteName>('A');
  const [selectedScaleId, setSelectedScaleId] = useState<string>('pentatonic_minor');
  const [displayMode, setDisplayMode] = useState<'notes' | 'degrees'>('notes');
  const [isPlayingScale, setIsPlayingScale] = useState<boolean>(false);

  const activeScale = useMemo(() => {
    return SCALE_DEFINITIONS.find(s => s.id === selectedScaleId) || SCALE_DEFINITIONS[0];
  }, [selectedScaleId]);

  const scaleNotes = useMemo(() => {
    return getScaleNotes(selectedRoot, selectedScaleId);
  }, [selectedRoot, selectedScaleId]);

  const scaleNoteSet = useMemo(() => {
    return new Set(scaleNotes.map(sn => sn.note));
  }, [scaleNotes]);

  const scaleNoteMap = useMemo(() => {
    const map = new Map<NoteName, ScaleNoteInfo>();
    scaleNotes.forEach(sn => map.set(sn.note, sn));
    return map;
  }, [scaleNotes]);

  // Play ascending then descending scale run
  const handlePlayScaleRun = () => {
    if (isPlayingScale) return;
    setIsPlayingScale(true);

    const rootIdx = NOTE_NAMES.indexOf(selectedRoot);
    const pitches: { note: NoteName; octave: number }[] = [];

    // Ascending run
    activeScale.intervals.forEach(interval => {
      const semitone = rootIdx + interval;
      const note = NOTE_NAMES[semitone % 12];
      const octave = 3 + Math.floor(semitone / 12);
      pitches.push({ note, octave });
    });
    // Add octave root
    pitches.push({ note: selectedRoot, octave: 4 + Math.floor(rootIdx / 12) });

    // Play each note in sequence
    pitches.forEach((p, idx) => {
      const freq = getTemperamentFrequency(p.note, p.octave, a4Frequency);
      setTimeout(() => {
        toneGenerator.playTone(freq, 400, 'guitar', 0.65, false);
      }, idx * 240);
    });

    setTimeout(() => {
      setIsPlayingScale(false);
    }, pitches.length * 240 + 400);
  };

  // Play single note on tap
  const handlePlayNote = (note: NoteName, octave: number) => {
    const freq = getTemperamentFrequency(note, octave, a4Frequency);
    toneGenerator.playTone(freq, 600, 'guitar', 0.65, true);
  };

  if (!isOpen) return null;

  const totalFrets = 15;
  const strings = currentInstrument.strings;
  const displayRoot = notation === 'solfege' ? SOLFEGE_MAP[selectedRoot] : selectedRoot;

  return (
    <div className="fixed inset-0 z-50 flex flex-col justify-end sm:justify-center items-center bg-black/85 backdrop-blur-md animate-in fade-in duration-200">
      <div className="bg-[#141416] border-t sm:border border-neutral-800 rounded-t-3xl sm:rounded-3xl w-full max-w-4xl max-h-[92vh] flex flex-col shadow-2xl overflow-hidden pb-safe">
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-3.5 border-b border-neutral-800 bg-[#18181b]">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-xl bg-emerald-500/10 border border-emerald-500/30 flex items-center justify-center text-emerald-400">
              <Music className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-base font-bold text-white flex items-center gap-2">
                <span>Bibliothèque de Gammes</span>
                <span className="text-xs px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 font-mono font-bold">
                  {displayRoot} {activeScale.frenchName}
                </span>
              </h2>
              <p className="text-xs text-neutral-400">
                Visualisation sur {currentInstrument.name}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={handlePlayScaleRun}
              disabled={isPlayingScale}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold flex items-center gap-1.5 transition-all border ${
                isPlayingScale
                  ? 'bg-emerald-500 text-neutral-950 border-emerald-400 animate-pulse'
                  : 'bg-neutral-850 hover:bg-neutral-800 text-emerald-300 border-emerald-500/30'
              }`}
            >
              <Volume2 className="w-3.5 h-3.5" />
              <span>{isPlayingScale ? 'En lecture...' : 'Écouter la gamme'}</span>
            </button>

            <button
              onClick={onClose}
              className="w-8 h-8 rounded-full flex items-center justify-center text-neutral-400 hover:text-white hover:bg-neutral-800 transition-colors"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-4 space-y-4">
          {/* Controls: Root Key & Scale Type Selection */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {/* 1. Root Key Selector */}
            <div className="p-3 rounded-2xl bg-neutral-900 border border-neutral-800">
              <label className="text-xs font-semibold text-neutral-400 block mb-1.5">
                Tonalité (Fondamentale)
              </label>
              <div className="grid grid-cols-6 sm:grid-cols-12 gap-1">
                {NOTE_NAMES.map(note => {
                  const isSelected = selectedRoot === note;
                  const label = notation === 'solfege' ? SOLFEGE_MAP[note] : note;
                  return (
                    <button
                      key={note}
                      onClick={() => setSelectedRoot(note)}
                      className={`py-1.5 rounded-lg text-xs font-mono font-bold transition-all border ${
                        isSelected
                          ? 'bg-emerald-500 text-neutral-950 border-emerald-400 shadow-md'
                          : 'bg-neutral-950 border-neutral-800 text-neutral-300 hover:border-neutral-700'
                      }`}
                    >
                      {label}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* 2. Scale Type Selector */}
            <div className="p-3 rounded-2xl bg-neutral-900 border border-neutral-800">
              <div className="flex items-center justify-between mb-1.5">
                <label className="text-xs font-semibold text-neutral-400">
                  Type de Gamme
                </label>
                {/* Toggle Notes vs Degrees */}
                <div className="flex items-center gap-1 bg-neutral-950 p-0.5 rounded-lg border border-neutral-800 text-[10px]">
                  <button
                    onClick={() => setDisplayMode('notes')}
                    className={`px-2 py-0.5 rounded ${displayMode === 'notes' ? 'bg-neutral-800 text-white font-bold' : 'text-neutral-500'}`}
                  >
                    Notes
                  </button>
                  <button
                    onClick={() => setDisplayMode('degrees')}
                    className={`px-2 py-0.5 rounded ${displayMode === 'degrees' ? 'bg-neutral-800 text-white font-bold' : 'text-neutral-500'}`}
                  >
                    Degrés
                  </button>
                </div>
              </div>

              <div className="flex flex-wrap gap-1 max-h-24 overflow-y-auto pr-1">
                {SCALE_DEFINITIONS.map(scale => {
                  const isSelected = selectedScaleId === scale.id;
                  return (
                    <button
                      key={scale.id}
                      onClick={() => setSelectedScaleId(scale.id)}
                      className={`px-2.5 py-1 rounded-lg text-xs font-medium transition-all border ${
                        isSelected
                          ? 'bg-emerald-500/20 text-emerald-300 border-emerald-400 font-bold'
                          : 'bg-neutral-950 border-neutral-800 text-neutral-400 hover:text-white'
                      }`}
                    >
                      {scale.frenchName}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Scale Notes Pill Ribbon */}
          <div className="flex items-center gap-2 p-3 rounded-2xl bg-neutral-900/60 border border-neutral-800 overflow-x-auto">
            <span className="text-xs font-bold text-neutral-400 uppercase font-mono shrink-0">
              Notes :
            </span>
            <div className="flex items-center gap-1.5 flex-wrap">
              {scaleNotes.map(sn => {
                const noteLabel = notation === 'solfege' ? SOLFEGE_MAP[sn.note] : sn.note;
                return (
                  <div
                    key={sn.note}
                    className={`px-2.5 py-1 rounded-xl font-mono text-xs flex items-center gap-1.5 border ${
                      sn.isRoot
                        ? 'bg-emerald-500 text-neutral-950 border-emerald-400 font-extrabold shadow-sm'
                        : 'bg-neutral-950 border-neutral-800 text-neutral-200 font-semibold'
                    }`}
                  >
                    <span>{noteLabel}</span>
                    <span className={`text-[10px] ${sn.isRoot ? 'text-neutral-900 font-bold' : 'text-emerald-400'}`}>
                      {sn.degree}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Interactive Fretboard Visualization */}
          <div className="p-4 rounded-3xl bg-neutral-950 border border-neutral-800 overflow-x-auto">
            <div className="min-w-[680px]">
              {/* Fretboard Canvas */}
              <div className="relative">
                {/* Fret Numbers Header */}
                <div className="grid grid-cols-[50px_repeat(15,1fr)] text-center text-[10px] font-mono text-neutral-500 pb-2 border-b border-neutral-800">
                  <span>Corde</span>
                  {Array.from({ length: totalFrets }).map((_, f) => (
                    <span key={f} className={f === 3 || f === 5 || f === 7 || f === 9 || f === 12 || f === 15 ? 'text-neutral-300 font-bold' : ''}>
                      {f === 0 ? '0 (Sillet)' : f}
                    </span>
                  ))}
                </div>

                {/* Instrument Strings */}
                <div className="space-y-3 py-3">
                  {strings.map((str, sIdx) => {
                    const openNoteIdx = NOTE_NAMES.indexOf(str.note);

                    return (
                      <div
                        key={str.id}
                        className="grid grid-cols-[50px_repeat(15,1fr)] items-center relative"
                      >
                        {/* String Label */}
                        <div className="text-xs font-mono font-bold text-neutral-400 flex items-center gap-1 pr-2">
                          <span className="text-[10px] text-neutral-600">#{strings.length - sIdx}</span>
                          <span className="text-white">{notation === 'solfege' ? SOLFEGE_MAP[str.note] : str.note}</span>
                        </div>

                        {/* Frets 0 to 14 */}
                        {Array.from({ length: totalFrets }).map((_, fret) => {
                          const currentNoteIdx = (openNoteIdx + fret) % 12;
                          const currentNote = NOTE_NAMES[currentNoteIdx];
                          const isInScale = scaleNoteSet.has(currentNote);
                          const noteInfo = scaleNoteMap.get(currentNote);
                          const isRoot = noteInfo?.isRoot ?? false;
                          const octave = str.octave + Math.floor((openNoteIdx + fret) / 12);
                          const noteLabel = notation === 'solfege' ? SOLFEGE_MAP[currentNote] : currentNote;

                          return (
                            <div
                              key={fret}
                              className={`h-9 flex items-center justify-center relative border-r border-neutral-800/80 ${
                                fret === 0 ? 'border-r-2 border-r-neutral-400' : ''
                              }`}
                            >
                              {/* String line running behind dots */}
                              <div className="absolute inset-x-0 h-[2px] bg-neutral-800 pointer-events-none" />

                              {/* Scale Note Dot */}
                              {isInScale && (
                                <button
                                  onClick={() => handlePlayNote(currentNote, octave)}
                                  className={`w-7 h-7 rounded-full flex items-center justify-center font-mono text-[10px] font-bold z-10 transition-transform active:scale-90 border shadow-sm ${
                                    isRoot
                                      ? 'bg-emerald-500 border-emerald-300 text-neutral-950 font-black shadow-emerald-500/30 ring-2 ring-emerald-500/20'
                                      : 'bg-neutral-900 border-neutral-700 text-neutral-200 hover:border-emerald-500/60'
                                  }`}
                                  title={`${noteLabel}${octave} (${noteInfo?.degree})`}
                                >
                                  {displayMode === 'notes' ? noteLabel : noteInfo?.degree}
                                </button>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    );
                  })}
                </div>

                {/* Fret Markers Dots at bottom */}
                <div className="grid grid-cols-[50px_repeat(15,1fr)] text-center pt-2 border-t border-neutral-800">
                  <span />
                  {Array.from({ length: totalFrets }).map((_, f) => {
                    const isSingleMarker = f === 3 || f === 5 || f === 7 || f === 9 || f === 15;
                    const isDoubleMarker = f === 12;
                    return (
                      <div key={f} className="flex justify-center items-center h-3">
                        {isSingleMarker && <span className="w-1.5 h-1.5 rounded-full bg-neutral-600" />}
                        {isDoubleMarker && (
                          <span className="flex gap-1">
                            <span className="w-1.5 h-1.5 rounded-full bg-neutral-600" />
                            <span className="w-1.5 h-1.5 rounded-full bg-neutral-600" />
                          </span>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
