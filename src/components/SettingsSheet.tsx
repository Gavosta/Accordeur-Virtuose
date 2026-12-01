import React, { useState, useRef } from 'react';
import { TunerSettings } from '../types/tuner';
import { tunerDatabase, DatabaseStats } from '../utils/tunerDatabase';
import { 
  Settings, 
  Sliders, 
  Check, 
  Volume2, 
  Shield, 
  Database, 
  Zap, 
  Download, 
  Upload, 
  RefreshCw, 
  HardDrive,
  Sparkles
} from 'lucide-react';

interface SettingsSheetProps {
  settings: TunerSettings;
  onUpdateSettings: (newSettings: Partial<TunerSettings>) => void;
  isOpen: boolean;
  onClose: () => void;
}

export const SettingsSheet: React.FC<SettingsSheetProps> = ({
  settings,
  onUpdateSettings,
  isOpen,
  onClose
}) => {
  const [dbStats, setDbStats] = useState<DatabaseStats>(() => tunerDatabase.getStats());
  const [optimizeMessage, setOptimizeMessage] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  if (!isOpen) return null;

  const a4Presets = [
    { freq: 440, label: '440 Hz', desc: 'Standard universel' },
    { freq: 432, label: '432 Hz', desc: 'Verdi / Harmonique' },
    { freq: 415, label: '415 Hz', desc: 'Baroque (demi-ton plus bas)' },
    { freq: 442, label: '442 Hz', desc: 'Orchestres européens' }
  ];

  const handleOptimizeDb = async () => {
    const res = await tunerDatabase.optimize();
    setDbStats(tunerDatabase.getStats());
    setOptimizeMessage(`Base compactée : ${res.cleanedRecords} doublon(s) nettoyé(s), index optimisés.`);
    setTimeout(() => setOptimizeMessage(null), 3500);
  };

  const handleExportBackup = () => {
    const json = tunerDatabase.exportFullBackup();
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', `accordeur_virtuose_backup_${new Date().toISOString().slice(0, 10)}.json`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    setDbStats(tunerDatabase.getStats());
  };

  const handleImportBackup = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    try {
      const text = await file.text();
      const res = await tunerDatabase.importBackup(text);
      setDbStats(tunerDatabase.getStats());
      setOptimizeMessage(`Restauration réussie : ${res.sessionsImported} session(s), ${res.instrumentsImported} instrument(s), ${res.songsImported} tab(s) importés.`);
      setTimeout(() => setOptimizeMessage(null), 4000);
    } catch (err: any) {
      alert(`Erreur d'importation : ${err.message || 'Fichier invalide'}`);
    }
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex flex-col justify-end sm:justify-center items-center bg-black/70 backdrop-blur-sm animate-in fade-in duration-200">
      <div className="bg-neutral-900 border-t sm:border border-neutral-800 rounded-t-3xl sm:rounded-3xl w-full max-w-xl max-h-[88vh] flex flex-col shadow-2xl overflow-hidden pb-safe">
        {/* Drag handle */}
        <div className="sm:hidden pt-3 pb-1">
          <div className="w-10 h-1 bg-neutral-700 rounded-full mx-auto" />
        </div>

        {/* Header */}
        <div className="flex items-center justify-between px-5 py-3.5 border-b border-neutral-800">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-xl bg-purple-500/10 border border-purple-500/30 flex items-center justify-center text-purple-400">
              <Settings className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-base font-bold text-white">
                Paramètres & Performance
              </h2>
              <p className="text-xs text-neutral-400">
                Calibrage, tolérances & optimisation de la base de données
              </p>
            </div>
          </div>

          <button
            onClick={onClose}
            className="px-3 py-1.5 rounded-xl bg-neutral-800 text-xs font-semibold text-neutral-300 hover:text-white"
          >
            Fermer
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-5 space-y-5">
          {/* A4 Pitch Calibration */}
          <div>
            <div className="flex items-center justify-between mb-2">
              <label className="text-xs font-semibold text-neutral-300">
                Calibrage Diapason de référence (La 4 / A4)
              </label>
              <span className="text-sm font-bold font-mono text-emerald-400">
                {settings.a4Frequency} Hz
              </span>
            </div>

            {/* A4 Slider */}
            <input
              type="range"
              min={415}
              max={466}
              step={1}
              value={settings.a4Frequency}
              onChange={(e) => onUpdateSettings({ a4Frequency: parseInt(e.target.value, 10) })}
              className="w-full accent-emerald-500 bg-neutral-950 h-2 rounded-lg cursor-pointer"
            />

            {/* Quick Presets */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 mt-2.5">
              {a4Presets.map(p => (
                <button
                  key={p.freq}
                  onClick={() => onUpdateSettings({ a4Frequency: p.freq })}
                  className={`p-2 rounded-xl border text-left transition-all min-h-[44px] ${
                    settings.a4Frequency === p.freq
                      ? 'bg-emerald-950/40 border-emerald-500/60 text-emerald-300'
                      : 'bg-neutral-950 border-neutral-800 text-neutral-400 hover:text-white'
                  }`}
                >
                  <span className="text-xs font-bold block">{p.label}</span>
                  <span className="text-[10px] text-neutral-500 block truncate">{p.desc}</span>
                </button>
              ))}
            </div>
          </div>

          {/* Visual Display Mode */}
          <div>
            <label className="block text-xs font-semibold text-neutral-300 mb-2">
              Mode d'affichage principal
            </label>
            <div className="grid grid-cols-2 gap-2">
              <button
                onClick={() => onUpdateSettings({ displayMode: 'needle' })}
                className={`p-3 rounded-xl border text-left transition-all min-h-[48px] ${
                  settings.displayMode === 'needle'
                    ? 'bg-neutral-800 border-neutral-600 text-white'
                    : 'bg-neutral-950 border-neutral-800 text-neutral-400'
                }`}
              >
                <span className="text-xs font-bold block">Cadran à aiguille</span>
                <span className="text-[10px] text-neutral-500">Précision analogique amortie</span>
              </button>
              <button
                onClick={() => onUpdateSettings({ displayMode: 'strobe' })}
                className={`p-3 rounded-xl border text-left transition-all min-h-[48px] ${
                  settings.displayMode === 'strobe'
                    ? 'bg-neutral-800 border-neutral-600 text-white'
                    : 'bg-neutral-950 border-neutral-800 text-neutral-400'
                }`}
              >
                <span className="text-xs font-bold block">Stroboscope Virtuel</span>
                <span className="text-[10px] text-neutral-500">Mire rotative haute sensibilité</span>
              </button>
            </div>
          </div>

          {/* Notation System */}
          <div>
            <label className="block text-xs font-semibold text-neutral-300 mb-2">
              Système de notation musicale
            </label>
            <div className="grid grid-cols-2 gap-2">
              <button
                onClick={() => onUpdateSettings({ notation: 'solfege' })}
                className={`p-2.5 rounded-xl border text-left transition-all min-h-[44px] ${
                  settings.notation === 'solfege'
                    ? 'bg-neutral-800 border-neutral-600 text-white'
                    : 'bg-neutral-950 border-neutral-800 text-neutral-400'
                }`}
              >
                <span className="text-xs font-bold block">Solfège (Do, Ré, Mi...)</span>
                <span className="text-[10px] text-neutral-500">Tradition française / latine</span>
              </button>
              <button
                onClick={() => onUpdateSettings({ notation: 'international' })}
                className={`p-2.5 rounded-xl border text-left transition-all min-h-[44px] ${
                  settings.notation === 'international'
                    ? 'bg-neutral-800 border-neutral-600 text-white'
                    : 'bg-neutral-950 border-neutral-800 text-neutral-400'
                }`}
              >
                <span className="text-xs font-bold block">International (C, D, E...)</span>
                <span className="text-[10px] text-neutral-500">Standard anglo-saxon</span>
              </button>
            </div>
          </div>

          {/* Tuning Tolerance Threshold */}
          <div>
            <div className="flex items-center justify-between mb-2">
              <label className="text-xs font-semibold text-neutral-300">
                Seuil de justesse (Tolérance en Cents)
              </label>
              <span className="text-xs font-mono text-emerald-400">
                ±{settings.toleranceCents} Cents
              </span>
            </div>

            <div className="grid grid-cols-3 gap-2">
              {[
                { val: 1, label: '±1 ¢', desc: 'Studio exigeant' },
                { val: 3, label: '±3 ¢', desc: 'Standard recommandé' },
                { val: 5, label: '±5 ¢', desc: 'Concert / Tolérant' }
              ].map(t => (
                <button
                  key={t.val}
                  onClick={() => onUpdateSettings({ toleranceCents: t.val })}
                  className={`p-2 rounded-xl border text-left transition-all min-h-[44px] ${
                    settings.toleranceCents === t.val
                      ? 'bg-neutral-800 border-neutral-600 text-white'
                      : 'bg-neutral-950 border-neutral-800 text-neutral-400'
                  }`}
                >
                  <span className="text-xs font-bold block">{t.label}</span>
                  <span className="text-[10px] text-neutral-500 block">{t.desc}</span>
                </button>
              ))}
            </div>
          </div>

          {/* Microphone Sensitivity / Noise Gate */}
          <div>
            <div className="flex items-center justify-between mb-2">
              <label className="text-xs font-semibold text-neutral-300">
                Sensibilité du microphone (Écoute continue)
              </label>
              <span className="text-xs font-mono text-emerald-400 font-bold">
                {Math.round(settings.sensitivity * 100)}%
              </span>
            </div>
            <input
              type="range"
              min={0.1}
              max={1.0}
              step={0.05}
              value={settings.sensitivity}
              onChange={(e) => onUpdateSettings({ sensitivity: parseFloat(e.target.value) })}
              className="w-full accent-emerald-500 bg-neutral-950 h-2 rounded-lg cursor-pointer"
            />
            <div className="flex justify-between text-[10px] text-neutral-500 mt-1 font-mono">
              <span>Filtre sélectif</span>
              <span>Ultra-sensible (résonance fine)</span>
            </div>
          </div>

          {/* DATABASE & SYSTEM OPTIMIZATION SECTION */}
          <div className="pt-3 border-t border-neutral-800/80">
            <div className="flex items-center justify-between mb-3">
              <div className="flex items-center gap-2">
                <Database className="w-4 h-4 text-emerald-400" />
                <h3 className="text-xs font-bold text-white uppercase font-mono tracking-wider">
                  Base de Données & Moteur Audio
                </h3>
              </div>
              <span className="text-[10px] px-2 py-0.5 rounded-full bg-emerald-500/10 text-emerald-400 border border-emerald-500/30 font-mono">
                IndexedDB v3 + Cache L1
              </span>
            </div>

            {/* Metrics Grid */}
            <div className="grid grid-cols-4 gap-2 p-3 rounded-2xl bg-neutral-950 border border-neutral-800 mb-3">
              <div>
                <span className="text-[10px] text-neutral-500 uppercase font-mono block">Sessions</span>
                <span className="text-base font-bold font-mono text-white">{dbStats.sessionCount}</span>
              </div>
              <div>
                <span className="text-[10px] text-neutral-500 uppercase font-mono block">Accordages</span>
                <span className="text-base font-bold font-mono text-white">{dbStats.customInstrumentCount}</span>
              </div>
              <div>
                <span className="text-[10px] text-neutral-500 uppercase font-mono block">Morceaux</span>
                <span className="text-base font-bold font-mono text-sky-400">{dbStats.songCount}</span>
              </div>
              <div>
                <span className="text-[10px] text-neutral-500 uppercase font-mono block">Stockage</span>
                <span className="text-base font-bold font-mono text-emerald-400">{dbStats.estimatedStorageKb} Ko</span>
              </div>
            </div>

            {optimizeMessage && (
              <div className="p-2.5 rounded-xl bg-emerald-950/60 border border-emerald-500/40 text-emerald-300 text-xs flex items-center gap-2 mb-3 animate-in fade-in">
                <Check className="w-4 h-4 shrink-0" />
                <span>{optimizeMessage}</span>
              </div>
            )}

            {/* Actions: Optimize, Backup & Restore */}
            <div className="grid grid-cols-2 gap-2">
              <button
                onClick={handleOptimizeDb}
                className="p-2.5 rounded-xl bg-neutral-950 hover:bg-neutral-800 border border-neutral-800 hover:border-neutral-700 text-neutral-200 text-xs font-semibold flex items-center justify-center gap-2 transition-all min-h-[42px]"
              >
                <Zap className="w-3.5 h-3.5 text-amber-400" />
                <span>Compacter la Base</span>
              </button>

              <button
                onClick={handleExportBackup}
                className="p-2.5 rounded-xl bg-neutral-950 hover:bg-neutral-800 border border-neutral-800 hover:border-neutral-700 text-neutral-200 text-xs font-semibold flex items-center justify-center gap-2 transition-all min-h-[42px]"
              >
                <Download className="w-3.5 h-3.5 text-sky-400" />
                <span>Sauvegarde JSON</span>
              </button>
            </div>

            <div className="mt-2">
              <input
                ref={fileInputRef}
                type="file"
                accept=".json"
                onChange={handleImportBackup}
                className="hidden"
              />
              <button
                onClick={() => fileInputRef.current?.click()}
                className="w-full p-2.5 rounded-xl bg-neutral-950 hover:bg-neutral-800 border border-neutral-800 hover:border-neutral-700 text-neutral-400 hover:text-neutral-200 text-xs font-medium flex items-center justify-center gap-2 transition-all min-h-[40px]"
              >
                <Upload className="w-3.5 h-3.5 text-neutral-400" />
                <span>Restaurer une Sauvegarde JSON</span>
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
