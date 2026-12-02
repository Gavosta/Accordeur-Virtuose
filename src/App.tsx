/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useRef, useCallback } from 'react';
import { 
  InstrumentPreset, 
  InstrumentString, 
  NotationSystem, 
  NoteName, 
  PitchDetectionResult, 
  StringTuningRecord, 
  TransposingInstrument, 
  TunerSettings 
} from './types/tuner';
import { DEFAULT_INSTRUMENTS, getAllInstruments, saveCustomTuning } from './utils/instrumentsData';
import { 
  frequencyToPitch, 
  getCentOffsetForNote, 
  getStandardFrequency, 
  getTemperamentFrequency, 
  SOLFEGE_MAP 
} from './utils/temperaments';
import { TRANSPOSING_INSTRUMENTS, transposeNote } from './utils/transpositionData';
import { saveTuningSession } from './utils/tuningLogStorage';
import { AudioPitchEngine } from './utils/audioPitchDetector';
import { toneGenerator } from './utils/audioToneGenerator';

import { TunerDisplay } from './components/TunerDisplay';
import { BottomTabBar, TabId } from './components/BottomTabBar';
import { InstrumentSheet } from './components/InstrumentSheet';
import { CustomTuningModal } from './components/CustomTuningModal';
import { TemperamentsSheet } from './components/TemperamentsSheet';
import { ToneGeneratorSheet } from './components/ToneGeneratorSheet';
import { SettingsSheet } from './components/SettingsSheet';
import { TuningLogSheet } from './components/TuningLogSheet';
import { KeyConversionSheet } from './components/KeyConversionSheet';
import { ChordLibrarySheet } from './components/ChordLibrarySheet';
import { LiveSessionRecorderSheet } from './components/LiveSessionRecorderSheet';
import { MetronomeSheet } from './components/MetronomeSheet';
import { ScaleLibrarySheet } from './components/ScaleLibrarySheet';
import { UltimateChordChartSheet } from './components/UltimateChordChartSheet';
import { SongTabsSheet } from './components/SongTabsSheet';
import { initGoogleAuth, GoogleUserProfile } from './utils/googleDriveSync';
import { checkGithubReleaseUpdate, GithubReleaseUpdateInfo } from './utils/githubUpdater';

const SETTINGS_STORAGE_KEY = 'accordeur_virtuose_settings_v3';
const INSTRUMENT_STORAGE_KEY = 'accordeur_virtuose_current_instrument';

const DEFAULT_SETTINGS: TunerSettings = {
  a4Frequency: 440,
  temperamentId: 'equal',
  temperamentRoot: 'C',
  notation: 'international',
  toleranceCents: 3,
  displayMode: 'needle',
  sensitivity: 0.6,
  autoStringDetect: true,
  transpositionKey: 'C',
  transpositionSemitones: 0,
  transpositionInstrumentId: 'concert-c'
};

export default function App() {
  // Navigation & Sheets state
  const [activeTab, setActiveTab] = useState<TabId>('tuner');
  const [isInstrumentSheetOpen, setIsInstrumentSheetOpen] = useState(false);
  const [isTemperamentSheetOpen, setIsTemperamentSheetOpen] = useState(false);
  const [isToneGenSheetOpen, setIsToneGenSheetOpen] = useState(false);
  const [isJournalSheetOpen, setIsJournalSheetOpen] = useState(false);
  const [isTranspositionSheetOpen, setIsTranspositionSheetOpen] = useState(false);
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const [isCustomModalOpen, setIsCustomModalOpen] = useState(false);
  const [isChordLibraryOpen, setIsChordLibraryOpen] = useState(false);
  const [isLiveSessionRecorderOpen, setIsLiveSessionRecorderOpen] = useState(false);
  const [isMetronomeOpen, setIsMetronomeOpen] = useState(false);
  const [isScaleLibraryOpen, setIsScaleLibraryOpen] = useState(false);
  const [isUltimateChartOpen, setIsUltimateChartOpen] = useState(false);
  const [isSongTabsOpen, setIsSongTabsOpen] = useState(false);

  // Google Account & GitHub OTA Update state
  const [googleUser, setGoogleUser] = useState<GoogleUserProfile | null>(null);
  const [hasDriveToken, setHasDriveToken] = useState<boolean>(false);
  const [availableGithubUpdate, setAvailableGithubUpdate] = useState<GithubReleaseUpdateInfo | null>(null);

  // Capo state
  const [selectedCapoFret, setSelectedCapoFret] = useState<number>(0);

  // Settings state (Defaults to International notation: C, D, E, F, G, A, B)
  const [settings, setSettings] = useState<TunerSettings>(() => {
    try {
      const saved = localStorage.getItem(SETTINGS_STORAGE_KEY);
      if (saved) {
        return { ...DEFAULT_SETTINGS, ...JSON.parse(saved) };
      }
    } catch {
      // Ignore
    }
    return DEFAULT_SETTINGS;
  });

  // Current Instrument
  const [currentInstrument, setCurrentInstrument] = useState<InstrumentPreset>(() => {
    try {
      const savedId = localStorage.getItem(INSTRUMENT_STORAGE_KEY);
      if (savedId) {
        const found = getAllInstruments().find(i => i.id === savedId);
        if (found) return found;
      }
    } catch {
      // Ignore
    }
    return DEFAULT_INSTRUMENTS[1]; // Guitar standard
  });

  // Selected string to tune (null = auto detect)
  const [selectedStringId, setSelectedStringId] = useState<string | null>(null);
  const [tunedStringIds, setTunedStringIds] = useState<Set<string>>(new Set());

  // In-session measured frequencies for the journal
  const sessionStringRecordsRef = useRef<Map<string, StringTuningRecord>>(new Map());
  const [recordsCount, setRecordsCount] = useState<number>(0);

  // Tuner engine & audio state
  const [isListening, setIsListening] = useState(false);
  const [pitchResult, setPitchResult] = useState<PitchDetectionResult | null>(null);
  const [hasMicPermissionError, setHasMicPermissionError] = useState(false);

  const engineRef = useRef<AudioPitchEngine | null>(null);
  const animFrameRef = useRef<number | null>(null);

  // Save settings on update
  const handleUpdateSettings = (newSettings: Partial<TunerSettings>) => {
    setSettings(prev => {
      const updated = { ...prev, ...newSettings };
      try {
        localStorage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify(updated));
      } catch {
        // Ignore
      }
      return updated;
    });
  };

  const handleSelectInstrument = (inst: InstrumentPreset) => {
    setCurrentInstrument(inst);
    setSelectedStringId(null);
    setTunedStringIds(new Set());
    sessionStringRecordsRef.current.clear();
    setRecordsCount(0);
    try {
      localStorage.setItem(INSTRUMENT_STORAGE_KEY, inst.id);
    } catch {
      // Ignore
    }
  };

  const handleSaveCustomTuning = (preset: InstrumentPreset) => {
    saveCustomTuning(preset);
    handleSelectInstrument(preset);
  };

  const handleSelectTranspositionInstrument = (inst: TransposingInstrument) => {
    handleUpdateSettings({
      transpositionInstrumentId: inst.id,
      transpositionSemitones: inst.semitonesFromConcert,
      transpositionKey: inst.keyNote
    });
  };

  // Play string reference tone with authentic instrument timbre
  const handlePlayStringReference = (str: InstrumentString) => {
    const targetFreq = getTemperamentFrequency(
      str.note,
      str.octave,
      settings.a4Frequency,
      settings.temperamentId,
      settings.temperamentRoot
    );

    let timbre: 'guitar' | 'violin' | 'bass' | 'diapason' | 'ukulele' = 'guitar';
    if (currentInstrument.category === 'bass') {
      timbre = 'bass';
    } else if (currentInstrument.category === 'strings') {
      timbre = 'violin';
    } else if (currentInstrument.category === 'folk') {
      timbre = currentInstrument.id.includes('ukulele') ? 'ukulele' : 'guitar';
    } else if (currentInstrument.category === 'chromatic') {
      timbre = 'diapason';
    }

    toneGenerator.playTone(targetFreq, 2400, timbre, 0.65);
  };

  // Save current tuning session to the journal
  const handleSaveCurrentSession = () => {
    const records = Array.from(sessionStringRecordsRef.current.values());
    if (records.length === 0) return;

    const avgDrift = records.reduce((sum, r) => sum + Math.abs(r.centsDeviation), 0) / records.length;
    const maxDrift = Math.max(...records.map(r => Math.abs(r.centsDeviation)));

    let status: 'optimal' | 'slight_drift' | 'detuned' = 'optimal';
    if (avgDrift > 5) status = 'detuned';
    else if (avgDrift > 2) status = 'slight_drift';

    saveTuningSession({
      instrumentId: currentInstrument.id,
      instrumentName: currentInstrument.name,
      temperamentId: settings.temperamentId,
      temperamentName: settings.temperamentId === 'equal' ? 'Tempérament Égal (12-TET)' : settings.temperamentId,
      a4Frequency: settings.a4Frequency,
      strings: records,
      averageCentsDeviation: avgDrift,
      maxCentsDeviation: maxDrift,
      stabilityStatus: status,
      notes: `Session d'accordage pour ${currentInstrument.name} (tolérance ±${settings.toleranceCents}¢)`
    });

    // Open journal to review
    setIsJournalSheetOpen(true);
  };

  // Toggle audio detection loop
  const toggleListening = async () => {
    if (isListening) {
      if (engineRef.current) {
        engineRef.current.stop();
      }
      if (animFrameRef.current) {
        cancelAnimationFrame(animFrameRef.current);
        animFrameRef.current = null;
      }
      setIsListening(false);
      setPitchResult(null);
    } else {
      try {
        setHasMicPermissionError(false);
        if (!engineRef.current) {
          engineRef.current = new AudioPitchEngine();
        }
        await engineRef.current.start();
        setIsListening(true);
      } catch (err) {
        console.error('Microphone error:', err);
        setHasMicPermissionError(true);
        setIsListening(false);
      }
    }
  };

  // Total transposition offset: instrument offset + capo fret
  const totalTransposition = (settings.transpositionSemitones || 0) + selectedCapoFret;

  // Continuous pitch analysis loop
  useEffect(() => {
    if (!isListening) return;

    let active = true;

    const loop = () => {
      if (!active || !engineRef.current) return;

      const detected = engineRef.current.detectPitch(settings.sensitivity);

      if (detected && detected.frequency > 0) {
        // If a specific string is selected, calculate cents deviation relative to that string
        const selectedString = selectedStringId 
          ? currentInstrument.strings.find(s => s.id === selectedStringId) 
          : null;

        if (selectedString) {
          const targetFreq = getTemperamentFrequency(
            selectedString.note,
            selectedString.octave,
            settings.a4Frequency,
            settings.temperamentId,
            settings.temperamentRoot
          );

          let cents = 1200 * (Math.log(detected.frequency / targetFreq) / Math.LN2);
          cents = Math.max(-50, Math.min(50, cents));

          const inTune = Math.abs(cents) <= settings.toleranceCents;

          if (inTune) {
            setTunedStringIds(prev => {
              if (prev.has(selectedString.id)) return prev;
              const next = new Set(prev);
              next.add(selectedString.id);
              return next;
            });
          }

          // Record in session journal cache
          sessionStringRecordsRef.current.set(selectedString.id, {
            stringId: selectedString.id,
            stringName: selectedString.name,
            note: selectedString.note,
            octave: selectedString.octave,
            measuredFrequency: detected.frequency,
            targetFrequency: targetFreq,
            centsDeviation: cents
          });
          const currSize = sessionStringRecordsRef.current.size;
          setRecordsCount(prev => (prev !== currSize ? currSize : prev));

          setPitchResult({
            frequency: detected.frequency,
            note: selectedString.note,
            octave: selectedString.octave,
            cents,
            targetFrequency: targetFreq,
            clarity: detected.clarity,
            volume: detected.volumeRms,
            inTune,
            solfege: SOLFEGE_MAP[selectedString.note] || selectedString.note,
            displayNote: settings.notation === 'solfege' ? (SOLFEGE_MAP[selectedString.note] || selectedString.note) : selectedString.note
          });
        } else {
          // Automatic Chromatic Detection
          const pitch = frequencyToPitch(
            detected.frequency,
            settings.a4Frequency,
            settings.temperamentId,
            settings.temperamentRoot
          );

          if (pitch) {
            // Apply transposition if active (convert sounding concert note to instrument written note)
            let noteToDisplay = pitch.note;
            if (totalTransposition !== 0) {
              // Sounding note is pitch.note; Written note = pitch.note - totalTransposition
              noteToDisplay = transposeNote(pitch.note, -totalTransposition);
            }

            const inTune = Math.abs(pitch.cents) <= settings.toleranceCents;

            // Check if matches one of current instrument strings
            if (currentInstrument.strings.length > 0) {
              const matchedStr = currentInstrument.strings.find(
                s => s.note === noteToDisplay && s.octave === pitch.octave
              );
              if (matchedStr) {
                if (inTune) {
                  setTunedStringIds(prev => {
                    if (prev.has(matchedStr.id)) return prev;
                    const next = new Set(prev);
                    next.add(matchedStr.id);
                    return next;
                  });
                }
                sessionStringRecordsRef.current.set(matchedStr.id, {
                  stringId: matchedStr.id,
                  stringName: matchedStr.name,
                  note: matchedStr.note,
                  octave: matchedStr.octave,
                  measuredFrequency: detected.frequency,
                  targetFrequency: pitch.targetFrequency,
                  centsDeviation: pitch.cents
                });
                const currSize = sessionStringRecordsRef.current.size;
                setRecordsCount(prev => (prev !== currSize ? currSize : prev));
              }
            }

            setPitchResult({
              frequency: detected.frequency,
              note: noteToDisplay,
              octave: pitch.octave,
              cents: pitch.cents,
              targetFrequency: pitch.targetFrequency,
              clarity: detected.clarity,
              volume: detected.volumeRms,
              inTune,
              solfege: SOLFEGE_MAP[noteToDisplay] || noteToDisplay,
              displayNote: settings.notation === 'solfege' ? (SOLFEGE_MAP[noteToDisplay] || noteToDisplay) : noteToDisplay
            });
          }
        }
      }

      animFrameRef.current = requestAnimationFrame(loop);
    };

    animFrameRef.current = requestAnimationFrame(loop);

    return () => {
      active = false;
      if (animFrameRef.current) {
        cancelAnimationFrame(animFrameRef.current);
      }
    };
  }, [
    isListening, 
    settings.sensitivity, 
    settings.a4Frequency, 
    settings.temperamentId, 
    settings.temperamentRoot, 
    settings.toleranceCents,
    settings.notation,
    settings.transpositionSemitones,
    selectedCapoFret,
    totalTransposition,
    selectedStringId,
    currentInstrument
  ]);

  // Clean up audio on unmount
  useEffect(() => {
    return () => {
      if (engineRef.current) {
        engineRef.current.stop();
      }
      toneGenerator.stopTone();
    };
  }, []);

  // Initialize Google Auth & quiet startup GitHub Release check
  useEffect(() => {
    const unsubscribe = initGoogleAuth(
      (profile, tokenReady) => {
        setGoogleUser(profile);
        setHasDriveToken(tokenReady);
      },
      () => {
        setGoogleUser(null);
        setHasDriveToken(false);
      }
    );

    checkGithubReleaseUpdate()
      .then((info) => {
        if (info.hasUpdate) {
          setAvailableGithubUpdate(info);
        }
      })
      .catch(() => {
        // Offline or no GitHub release yet; fail silently
      });

    return unsubscribe;
  }, []);

  // Simulator helper: simulates a plucked string sound and tuner response
  const handleSimulateSound = () => {
    const baseFreq = 440;
    const testFreq = baseFreq * Math.pow(2, -5 / 1200);

    toneGenerator.playTone(testFreq, 2000, 'acoustic', 0.5);

    setPitchResult({
      frequency: testFreq,
      note: 'A',
      octave: 4,
      cents: -5,
      targetFrequency: 440,
      clarity: 0.95,
      volume: 0.08,
      inTune: false,
      solfege: 'La',
      displayNote: settings.notation === 'solfege' ? 'La' : 'A'
    });

    setTimeout(() => {
      setPitchResult({
        frequency: 440.1,
        note: 'A',
        octave: 4,
        cents: 0.3,
        targetFrequency: 440,
        clarity: 0.99,
        volume: 0.07,
        inTune: true,
        solfege: 'La',
        displayNote: settings.notation === 'solfege' ? 'La' : 'A'
      });
    }, 1100);
  };

  // Route bottom tab clicks to sheets or main tuner
  const handleTabChange = (tab: TabId) => {
    setActiveTab(tab);
    if (tab === 'chords') {
      setIsChordLibraryOpen(true);
    } else if (tab === 'chordChart' || tab === 'scales') {
      setIsUltimateChartOpen(true);
    } else if (tab === 'songTabs') {
      setIsSongTabsOpen(true);
    } else if (tab === 'recorder') {
      setIsLiveSessionRecorderOpen(true);
    } else if (tab === 'instruments') {
      setIsInstrumentSheetOpen(true);
    } else if (tab === 'journal') {
      setIsJournalSheetOpen(true);
    } else if (tab === 'transposition') {
      setIsTranspositionSheetOpen(true);
    } else if (tab === 'temperaments') {
      setIsTemperamentSheetOpen(true);
    }
  };

  return (
    <div className="min-h-screen bg-neutral-950 text-neutral-100 flex flex-col font-sans antialiased overflow-x-hidden">
      {/* Main Tuner Stage */}
      <main className="flex-1 flex flex-col">
        <TunerDisplay
          isListening={isListening}
          onToggleListening={toggleListening}
          pitchResult={pitchResult}
          settings={settings}
          currentInstrument={currentInstrument}
          selectedStringId={selectedStringId}
          onSelectString={setSelectedStringId}
          tunedStringIds={tunedStringIds}
          onPlayStringReference={handlePlayStringReference}
          onOpenInstrumentSheet={() => setIsInstrumentSheetOpen(true)}
          onOpenTemperamentSheet={() => setIsTemperamentSheetOpen(true)}
          onOpenTranspositionSheet={() => setIsTranspositionSheetOpen(true)}
          onOpenToneGenSheet={() => setIsToneGenSheetOpen(true)}
          onOpenJournalSheet={() => setIsJournalSheetOpen(true)}
          onOpenChordLibrary={() => setIsChordLibraryOpen(true)}
          onOpenChordChart={() => setIsUltimateChartOpen(true)}
          onOpenScaleLibrary={() => setIsUltimateChartOpen(true)}
          onOpenStudio={() => setIsLiveSessionRecorderOpen(true)}
          onOpenMetronome={() => setIsMetronomeOpen(true)}
          onOpenSettings={() => setIsSettingsOpen(true)}
          onSaveCurrentSession={handleSaveCurrentSession}
          canSaveCurrentSession={recordsCount > 0}
          hasMicPermissionError={hasMicPermissionError}
          onSimulateSound={handleSimulateSound}
          selectedCapoFret={selectedCapoFret}
          mediaStream={engineRef.current ? engineRef.current.getMediaStream() : null}
          googleUser={googleUser}
          hasUpdateAvailable={Boolean(availableGithubUpdate?.hasUpdate)}
        />
      </main>

      {/* Métronome Sheet */}
      <MetronomeSheet
        isOpen={isMetronomeOpen}
        onClose={() => setIsMetronomeOpen(false)}
      />

      {/* Studio & Détection d'Accords Live Sheet */}
      <LiveSessionRecorderSheet
        isOpen={isLiveSessionRecorderOpen}
        onClose={() => {
          setIsLiveSessionRecorderOpen(false);
          setActiveTab('tuner');
        }}
        notation={settings.notation}
        instrumentName={currentInstrument.name}
        mediaStream={engineRef.current ? engineRef.current.getMediaStream() : null}
        audioContext={engineRef.current ? engineRef.current.getAudioContext() : null}
      />

      {/* Dictionnaire d'Accords Multi-Instruments Sheet */}
      <ChordLibrarySheet
        isOpen={isChordLibraryOpen}
        onClose={() => {
          setIsChordLibraryOpen(false);
          setActiveTab('tuner');
        }}
        notation={settings.notation}
        a4Frequency={settings.a4Frequency}
        initialInstrument={
          currentInstrument.category === 'bass' 
            ? 'bass' 
            : currentInstrument.id.includes('ukulele') 
            ? 'ukulele' 
            : 'guitar'
        }
      />

      {/* Instruments & Custom Tunings Sheet */}
      <InstrumentSheet
        currentInstrument={currentInstrument}
        onSelectInstrument={handleSelectInstrument}
        notation={settings.notation}
        onOpenCustomModal={() => {
          setIsInstrumentSheetOpen(false);
          setIsCustomModalOpen(true);
        }}
        isOpen={isInstrumentSheetOpen}
        onClose={() => {
          setIsInstrumentSheetOpen(false);
          setActiveTab('tuner');
        }}
      />

      {/* Custom Tuning Creator Modal */}
      <CustomTuningModal
        isOpen={isCustomModalOpen}
        onClose={() => setIsCustomModalOpen(false)}
        onSave={handleSaveCustomTuning}
        notation={settings.notation}
      />

      {/* Tuning History & Stability Journal Sheet */}
      <TuningLogSheet
        isOpen={isJournalSheetOpen}
        onClose={() => {
          setIsJournalSheetOpen(false);
          setActiveTab('tuner');
        }}
        notation={settings.notation}
        onSaveCurrentSession={handleSaveCurrentSession}
        canSaveCurrentSession={recordsCount > 0}
      />

      {/* Key Conversion & Transposition Sheet */}
      <KeyConversionSheet
        isOpen={isTranspositionSheetOpen}
        onClose={() => {
          setIsTranspositionSheetOpen(false);
          setActiveTab('tuner');
        }}
        notation={settings.notation}
        activeTranspositionInstrumentId={settings.transpositionInstrumentId || 'concert-c'}
        onSelectTranspositionInstrument={handleSelectTranspositionInstrument}
        selectedCapoFret={selectedCapoFret}
        onSelectCapoFret={setSelectedCapoFret}
      />

      {/* Temperaments Sheet */}
      <TemperamentsSheet
        currentTemperamentId={settings.temperamentId}
        onSelectTemperament={(id) => handleUpdateSettings({ temperamentId: id })}
        rootNote={settings.temperamentRoot}
        onSelectRootNote={(root) => handleUpdateSettings({ temperamentRoot: root })}
        notation={settings.notation}
        a4Frequency={settings.a4Frequency}
        isOpen={isTemperamentSheetOpen}
        onClose={() => {
          setIsTemperamentSheetOpen(false);
          setActiveTab('tuner');
        }}
      />

      {/* Tone Generator / Diapason Reference Sheet */}
      <ToneGeneratorSheet
        notation={settings.notation}
        a4Frequency={settings.a4Frequency}
        temperamentId={settings.temperamentId}
        temperamentRoot={settings.temperamentRoot}
        isOpen={isToneGenSheetOpen}
        onClose={() => {
          setIsToneGenSheetOpen(false);
        }}
      />

      {/* Settings Precision Drawer */}
      <SettingsSheet
        settings={settings}
        onUpdateSettings={handleUpdateSettings}
        isOpen={isSettingsOpen}
        onClose={() => setIsSettingsOpen(false)}
        googleUser={googleUser}
        hasDriveToken={hasDriveToken}
        onGoogleAuthUpdated={(user, tokenReady) => {
          setGoogleUser(user);
          setHasDriveToken(tokenReady);
        }}
        initialAvailableUpdate={availableGithubUpdate}
      />

      {/* Bibliothèque de Gammes Sheet */}
      <ScaleLibrarySheet
        isOpen={isScaleLibraryOpen}
        onClose={() => {
          setIsScaleLibraryOpen(false);
          setActiveTab('tuner');
        }}
        currentInstrument={currentInstrument}
        notation={settings.notation}
        a4Frequency={settings.a4Frequency}
      />

      {/* The Ultimate Guitar Chord Chart (132 Accords & Accords par Gamme) */}
      <UltimateChordChartSheet
        isOpen={isUltimateChartOpen}
        onClose={() => {
          setIsUltimateChartOpen(false);
          setActiveTab('tuner');
        }}
        a4Frequency={settings.a4Frequency}
        notation={settings.notation}
      />

      {/* Song Tabs & Paroles avec Import & Défilement Auto Sheet */}
      <SongTabsSheet
        isOpen={isSongTabsOpen}
        onClose={() => {
          setIsSongTabsOpen(false);
          setActiveTab('tuner');
        }}
        a4Frequency={settings.a4Frequency}
      />

      {/* Mobile Ergonomic Bottom Tab Bar */}
      <BottomTabBar
        activeTab={activeTab}
        onTabChange={handleTabChange}
        onOpenSettings={() => setIsSettingsOpen(true)}
      />
    </div>
  );
}
