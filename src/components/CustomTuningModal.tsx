import React, { useState } from 'react';
import { InstrumentPreset, InstrumentString, NotationSystem, NoteName } from '../types/tuner';
import { NOTE_NAMES, SOLFEGE_MAP, getStandardFrequency } from '../utils/temperaments';
import { toneGenerator } from '../utils/audioToneGenerator';
import { X, Plus, Trash2, Volume2, Music, Check } from 'lucide-react';

interface CustomTuningModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSave: (preset: InstrumentPreset) => void;
  notation: NotationSystem;
  initialPreset?: InstrumentPreset | null;
}

export const CustomTuningModal: React.FC<CustomTuningModalProps> = ({
  isOpen,
  onClose,
  onSave,
  notation,
  initialPreset
}) => {
  const [name, setName] = useState(initialPreset?.name || 'Mon Accordage');
  const [category, setCategory] = useState<InstrumentPreset['category']>(initialPreset?.category || 'custom');
  const [description, setDescription] = useState(initialPreset?.description || '');
  
  const [strings, setStrings] = useState<InstrumentString[]>(
    initialPreset?.strings.length
      ? initialPreset.strings
      : [
          { id: 'cs1', name: '1re Corde', note: 'E', octave: 4 },
          { id: 'cs2', name: '2e Corde', note: 'B', octave: 3 },
          { id: 'cs3', name: '3e Corde', note: 'G', octave: 3 },
          { id: 'cs4', name: '4e Corde', note: 'D', octave: 3 },
          { id: 'cs5', name: '5e Corde', note: 'A', octave: 2 },
          { id: 'cs6', name: '6e Corde', note: 'E', octave: 2 }
        ]
  );

  if (!isOpen) return null;

  const handleAddString = () => {
    if (strings.length >= 12) return;
    const newId = `cs_${Date.now()}_${strings.length + 1}`;
    const nextStringNum = strings.length + 1;
    setStrings([
      ...strings,
      { id: newId, name: `${nextStringNum}e Corde`, note: 'C', octave: 3 }
    ]);
  };

  const handleRemoveString = (index: number) => {
    if (strings.length <= 1) return;
    const updated = [...strings];
    updated.splice(index, 1);
    setStrings(updated);
  };

  const handleUpdateString = (index: number, note: NoteName, octave: number) => {
    const updated = [...strings];
    updated[index] = {
      ...updated[index],
      note,
      octave
    };
    setStrings(updated);
  };

  const playPreview = (note: NoteName, octave: number) => {
    const freq = getStandardFrequency(note, octave, 440);
    toneGenerator.playTone(freq, 1400, 'guitar', 0.6);
  };

  const playAllStrings = () => {
    // Strum all strings in order with 200ms delay
    strings.forEach((str, idx) => {
      setTimeout(() => {
        playPreview(str.note, str.octave);
      }, idx * 220);
    });
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;

    const preset: InstrumentPreset = {
      id: initialPreset?.id || `custom_${Date.now()}`,
      name: name.trim(),
      category: 'custom',
      description: description.trim() || `${strings.length} cordes personnalisées`,
      strings: strings.map((s, idx) => ({
        ...s,
        name: s.name || `${idx + 1}e Corde`
      })),
      isCustom: true
    };

    onSave(preset);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 bg-black/70 backdrop-blur-sm animate-in fade-in duration-200">
      <div className="bg-neutral-900 border border-neutral-800 rounded-3xl w-full max-w-lg max-h-[90vh] flex flex-col shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-neutral-800">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-xl bg-emerald-500/10 border border-emerald-500/30 flex items-center justify-center text-emerald-400">
              <Music className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-base font-bold text-white">
                {initialPreset ? 'Modifier l\'accordage' : 'Nouvel accordage personnalisé'}
              </h2>
              <p className="text-xs text-neutral-400">
                Personnalisez chaque corde et chaque note
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="w-10 h-10 rounded-full flex items-center justify-center text-neutral-400 hover:text-white hover:bg-neutral-800 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Form Body */}
        <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto p-5 space-y-4">
          {/* Name & Description */}
          <div>
            <label className="block text-xs font-semibold text-neutral-300 mb-1">
              Nom de l'instrument ou de l'accordage
            </label>
            <input
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="ex: Guitare Open C, Basse Drop C..."
              className="w-full bg-neutral-950 border border-neutral-800 rounded-xl px-3.5 py-2.5 text-sm text-white placeholder-neutral-500 focus:outline-none focus:border-emerald-500"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-neutral-300 mb-1">
              Description / Notes (optionnel)
            </label>
            <input
              type="text"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="ex: Utilisé pour le folk acoustique..."
              className="w-full bg-neutral-950 border border-neutral-800 rounded-xl px-3.5 py-2 text-sm text-white placeholder-neutral-500 focus:outline-none focus:border-emerald-500"
            />
          </div>

          {/* Strings configuration list */}
          <div>
            <div className="flex items-center justify-between mb-2">
              <label className="text-xs font-semibold text-neutral-300">
                Configuration des cordes ({strings.length})
              </label>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={playAllStrings}
                  className="text-xs text-neutral-300 hover:text-emerald-400 flex items-center gap-1 px-2.5 py-1 rounded-lg bg-neutral-800 hover:bg-neutral-700 transition-colors min-h-[32px]"
                >
                  <Volume2 className="w-3.5 h-3.5 text-emerald-400" />
                  <span>Arpège d'écoute</span>
                </button>
                <button
                  type="button"
                  onClick={handleAddString}
                  disabled={strings.length >= 12}
                  className="text-xs text-emerald-400 hover:text-emerald-300 flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-500/10 border border-emerald-500/30 min-h-[32px] disabled:opacity-40"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Ajouter une corde</span>
                </button>
              </div>
            </div>

            <div className="space-y-2">
              {strings.map((str, idx) => (
                <div
                  key={str.id}
                  className="flex items-center gap-2 p-2.5 rounded-xl bg-neutral-950 border border-neutral-800/80"
                >
                  <span className="w-6 text-center text-xs font-mono text-neutral-500">
                    #{idx + 1}
                  </span>

                  {/* Note selector */}
                  <select
                    value={str.note}
                    onChange={(e) =>
                      handleUpdateString(idx, e.target.value as NoteName, str.octave)
                    }
                    className="flex-1 bg-neutral-900 border border-neutral-700/80 rounded-lg px-2.5 py-1.5 text-sm text-white font-medium focus:outline-none focus:border-emerald-500"
                  >
                    {NOTE_NAMES.map((n) => (
                      <option key={n} value={n}>
                        {notation === 'solfege'
                          ? `${SOLFEGE_MAP[n]} (${n})`
                          : `${n} (${SOLFEGE_MAP[n]})`}
                      </option>
                    ))}
                  </select>

                  {/* Octave selector */}
                  <select
                    value={str.octave}
                    onChange={(e) =>
                      handleUpdateString(idx, str.note, parseInt(e.target.value, 10))
                    }
                    className="w-20 bg-neutral-900 border border-neutral-700/80 rounded-lg px-2.5 py-1.5 text-sm text-white font-mono focus:outline-none focus:border-emerald-500"
                  >
                    {[0, 1, 2, 3, 4, 5, 6, 7].map((oct) => (
                      <option key={oct} value={oct}>
                        Octave {oct}
                      </option>
                    ))}
                  </select>

                  {/* Preview sound button */}
                  <button
                    type="button"
                    onClick={() => playPreview(str.note, str.octave)}
                    className="p-2 text-neutral-400 hover:text-emerald-400 rounded-lg hover:bg-neutral-800 transition-colors"
                    title="Écouter la corde"
                  >
                    <Volume2 className="w-4 h-4" />
                  </button>

                  {/* Remove string button */}
                  {strings.length > 1 && (
                    <button
                      type="button"
                      onClick={() => handleRemoveString(idx)}
                      className="p-2 text-neutral-500 hover:text-rose-400 rounded-lg hover:bg-neutral-800 transition-colors"
                      title="Supprimer la corde"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  )}
                </div>
              ))}
            </div>
          </div>

          {/* Footer Actions */}
          <div className="pt-3 border-t border-neutral-800 flex items-center justify-end gap-3">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-xs font-semibold text-neutral-400 hover:text-white rounded-xl min-h-[44px]"
            >
              Annuler
            </button>
            <button
              type="submit"
              className="px-5 py-2.5 text-xs font-bold text-neutral-950 bg-emerald-400 hover:bg-emerald-300 rounded-xl flex items-center gap-1.5 shadow-lg shadow-emerald-500/20 active:scale-95 transition-all min-h-[44px]"
            >
              <Check className="w-4 h-4" />
              <span>Enregistrer cet accordage</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
