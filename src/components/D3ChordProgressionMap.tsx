import React, { useEffect, useRef, useState, useMemo, useCallback } from 'react';
import * as d3 from 'd3';
import { UltimateChordEntry, getUltimateChartChord, HARMONIZED_KEY_CHORDS, KeyScaleChords } from '../utils/ultimateChordChartData';
import { Play, Pause, RotateCcw, ZoomIn, ZoomOut, Maximize2, Plus, Trash2, Sparkles, Music, ArrowRight, Volume2, Info } from 'lucide-react';

export interface ProgressionChordNode extends d3.SimulationNodeDatum {
  id: string;
  stepIndex: number;
  symbol: string;
  key: string;
  type: string;
  entry: UltimateChordEntry;
  degree?: string;
  harmonicRole?: 'tonic' | 'subdominant' | 'dominant' | 'other';
  color: string;
  radius: number;
}

export interface ProgressionLink extends d3.SimulationLinkDatum<ProgressionChordNode> {
  source: ProgressionChordNode | string;
  target: ProgressionChordNode | string;
  step: number;
}

interface D3ChordProgressionMapProps {
  initialKey?: string;
  onPlayChord: (chord: UltimateChordEntry) => void;
  a4Frequency: number;
  isDarkTheme: boolean;
  onOpen132Chart?: () => void;
}

// Famous progression presets
const FAMOUS_PROGRESSIONS = [
  {
    name: 'Pop 4-Chords (I - V - vi - IV)',
    desc: 'La suite la plus célèbre (Let It Be, Someone Like You, Don\'t Stop Believin\')',
    key: 'C',
    chords: [
      { key: 'C', type: 'Major', degree: 'I', role: 'tonic' as const },
      { key: 'G', type: 'Major', degree: 'V', role: 'dominant' as const },
      { key: 'A', type: 'Minor', degree: 'vi', role: 'tonic' as const },
      { key: 'F', type: 'Major', degree: 'IV', role: 'subdominant' as const }
    ]
  },
  {
    name: 'Classique 50s (I - vi - IV - V)',
    desc: 'Doo-Wop & Rock classique (Stand By Me, Earth Angel)',
    key: 'C',
    chords: [
      { key: 'C', type: 'Major', degree: 'I', role: 'tonic' as const },
      { key: 'A', type: 'Minor', degree: 'vi', role: 'tonic' as const },
      { key: 'F', type: 'Major', degree: 'IV', role: 'subdominant' as const },
      { key: 'G', type: 'Major', degree: 'V', role: 'dominant' as const }
    ]
  },
  {
    name: 'Jazz 2-5-1 (ii - V - I - VI)',
    desc: 'Le standard fondamental du Jazz et de la Bossa Nova',
    key: 'C',
    chords: [
      { key: 'D', type: 'm7', degree: 'ii7', role: 'subdominant' as const },
      { key: 'G', type: '7', degree: 'V7', role: 'dominant' as const },
      { key: 'C', type: 'maj7', degree: 'Imaj7', role: 'tonic' as const },
      { key: 'A', type: '7', degree: 'VI7', role: 'dominant' as const }
    ]
  },
  {
    name: 'Flamenco / Andalouse (i - VII - VI - V)',
    desc: 'Suite descendante espagnole passionnée (Sultans of Swing, Hit the Road Jack)',
    key: 'Am',
    chords: [
      { key: 'A', type: 'Minor', degree: 'i', role: 'tonic' as const },
      { key: 'G', type: 'Major', degree: 'VII', role: 'subdominant' as const },
      { key: 'F', type: 'Major', degree: 'VI', role: 'subdominant' as const },
      { key: 'E', type: '7', degree: 'V7', role: 'dominant' as const }
    ]
  },
  {
    name: 'Canon de Pachelbel (I - V - vi - iii - IV - I - IV - V)',
    desc: 'Harmonie royale (Pachelbel, Memories de Maroon 5, Basket Case)',
    key: 'D',
    chords: [
      { key: 'D', type: 'Major', degree: 'I', role: 'tonic' as const },
      { key: 'A', type: 'Major', degree: 'V', role: 'dominant' as const },
      { key: 'B', type: 'Minor', degree: 'vi', role: 'tonic' as const },
      { key: 'F#', type: 'Minor', degree: 'iii', role: 'tonic' as const },
      { key: 'G', type: 'Major', degree: 'IV', role: 'subdominant' as const },
      { key: 'D', type: 'Major', degree: 'I', role: 'tonic' as const },
      { key: 'G', type: 'Major', degree: 'IV', role: 'subdominant' as const },
      { key: 'A', type: 'Major', degree: 'V', role: 'dominant' as const }
    ]
  },
  {
    name: 'Rock Blues (I - IV - I - V - IV - I)',
    desc: 'Grille Blues 12 mesures authentique',
    key: 'E',
    chords: [
      { key: 'E', type: '7', degree: 'I7', role: 'tonic' as const },
      { key: 'A', type: '7', degree: 'IV7', role: 'subdominant' as const },
      { key: 'E', type: '7', degree: 'I7', role: 'tonic' as const },
      { key: 'B', type: '7', degree: 'V7', role: 'dominant' as const },
      { key: 'A', type: '7', degree: 'IV7', role: 'subdominant' as const },
      { key: 'E', type: 'Major', degree: 'I', role: 'tonic' as const }
    ]
  }
];

export const D3ChordProgressionMap: React.FC<D3ChordProgressionMapProps> = ({
  initialKey = 'C',
  onPlayChord,
  a4Frequency,
  isDarkTheme,
  onOpen132Chart
}) => {
  const svgRef = useRef<SVGSVGElement | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);

  // Selected progression list
  const [progressionChords, setProgressionChords] = useState<Array<{
    key: string;
    type: string;
    degree?: string;
    role?: 'tonic' | 'subdominant' | 'dominant' | 'other';
  }>>(() => FAMOUS_PROGRESSIONS[0].chords);

  const [activeStepIndex, setActiveStepIndex] = useState<number | null>(null);
  const [isPlaying, setIsPlaying] = useState<boolean>(false);
  const [mapLayoutMode, setMapLayoutMode] = useState<'orbit' | 'flow'>('orbit');
  const [playbackSpeedMs, setPlaybackSpeedMs] = useState<number>(1000);
  const [selectedChordDetail, setSelectedChordDetail] = useState<UltimateChordEntry | null>(null);

  // Quick chord adder picker state
  const [quickAddKey, setQuickAddKey] = useState<string>('C');
  const [quickAddType, setQuickAddType] = useState<string>('Major');

  // Load a preset
  const handleLoadPreset = (presetIndex: number) => {
    setIsPlaying(false);
    setActiveStepIndex(null);
    setProgressionChords([...FAMOUS_PROGRESSIONS[presetIndex].chords]);
    setSelectedChordDetail(null);
  };

  // Add chord to progression
  const handleAddChord = () => {
    setProgressionChords(prev => [
      ...prev,
      {
        key: quickAddKey,
        type: quickAddType,
        degree: `${quickAddKey}${quickAddType === 'Major' ? '' : quickAddType}`,
        role: quickAddType === 'Minor' || quickAddType === 'm7' ? 'tonic' : 'subdominant'
      }
    ]);
  };

  // Remove a chord
  const handleRemoveChord = (index: number) => {
    if (progressionChords.length <= 2) return;
    setProgressionChords(prev => prev.filter((_, i) => i !== index));
    if (activeStepIndex === index) setActiveStepIndex(null);
  };

  // Build node entries
  const nodesData: ProgressionChordNode[] = useMemo(() => {
    return progressionChords.map((item, idx) => {
      const entry = getUltimateChartChord(item.key, item.type);
      let color = '#3b82f6'; // blue subdominant
      if (item.role === 'tonic' || item.type === 'Major') color = '#10b981'; // green tonic
      if (item.role === 'dominant' || item.type === '7') color = '#f59e0b'; // amber dominant
      if (item.type.includes('m') || item.role === 'tonic') color = '#8b5cf6'; // purple minor
      if (item.type === 'dim') color = '#ef4444'; // red dim

      return {
        id: `node-${idx}-${entry.symbol}`,
        stepIndex: idx,
        symbol: entry.symbol,
        key: item.key,
        type: item.type,
        entry,
        degree: item.degree,
        harmonicRole: item.role,
        color,
        radius: 34
      };
    });
  }, [progressionChords]);

  // Links connecting consecutive steps (step 0 -> step 1 -> step 2 ... -> step 0 loop)
  const linksData: ProgressionLink[] = useMemo(() => {
    if (nodesData.length < 2) return [];
    return nodesData.map((node, i) => {
      const nextNode = nodesData[(i + 1) % nodesData.length];
      return {
        source: node,
        target: nextNode,
        step: i
      };
    });
  }, [nodesData]);

  // Handle Play progression sequence with audio and D3 visual steps
  const playStepRef = useRef<number>(0);
  const playTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const stopPlayback = useCallback(() => {
    setIsPlaying(false);
    if (playTimeoutRef.current) {
      clearTimeout(playTimeoutRef.current);
      playTimeoutRef.current = null;
    }
    setActiveStepIndex(null);
  }, []);

  const startPlayback = useCallback(() => {
    if (nodesData.length === 0) return;
    setIsPlaying(true);
    playStepRef.current = 0;

    const runStep = () => {
      const currentIdx = playStepRef.current;
      setActiveStepIndex(currentIdx);
      const node = nodesData[currentIdx];
      if (node) {
        onPlayChord(node.entry);
        setSelectedChordDetail(node.entry);
      }

      playStepRef.current = (playStepRef.current + 1) % nodesData.length;
      playTimeoutRef.current = setTimeout(runStep, playbackSpeedMs);
    };

    runStep();
  }, [nodesData, onPlayChord, playbackSpeedMs]);

  useEffect(() => {
    return () => {
      if (playTimeoutRef.current) {
        clearTimeout(playTimeoutRef.current);
      }
    };
  }, []);

  const [dimensions, setDimensions] = useState<{ width: number; height: number }>({ width: 700, height: 460 });

  useEffect(() => {
    if (!containerRef.current) return;
    const observer = new ResizeObserver((entries) => {
      if (!entries || entries.length === 0) return;
      const entry = entries[0];
      const w = entry.contentRect.width || 700;
      const h = Math.max(entry.contentRect.height || 460, 420);
      setDimensions({ width: w, height: h });
    });
    observer.observe(containerRef.current);
    return () => observer.disconnect();
  }, []);

  // -------------------------------------------------------------------------
  // D3 RENDERING ENGINE
  // -------------------------------------------------------------------------
  useEffect(() => {
    if (!svgRef.current || !containerRef.current || nodesData.length === 0) return;

    const width = dimensions.width;
    const height = dimensions.height;

    const svg = d3.select(svgRef.current)
      .attr('width', width)
      .attr('height', height)
      .attr('viewBox', `0 0 ${width} ${height}`);

    // Clear previous SVG content
    svg.selectAll('*').remove();

    // Definitions: Gradients, Markers, Filters
    const defs = svg.append('defs');

    // Glow filter
    const filter = defs.append('filter')
      .attr('id', 'd3-chord-glow')
      .attr('x', '-50%')
      .attr('y', '-50%')
      .attr('width', '200%')
      .attr('height', '200%');

    filter.append('feGaussianBlur')
      .attr('stdDeviation', '4')
      .attr('result', 'coloredBlur');

    const feMerge = filter.append('feMerge');
    feMerge.append('feMergeNode').attr('in', 'coloredBlur');
    feMerge.append('feMergeNode').attr('in', 'SourceGraphic');

    // Arrow marker
    defs.append('marker')
      .attr('id', 'd3-arrowhead')
      .attr('viewBox', '0 -5 10 10')
      .attr('refX', 22)
      .attr('refY', 0)
      .attr('markerWidth', 7)
      .attr('markerHeight', 7)
      .attr('orient', 'auto')
      .append('path')
      .attr('d', 'M0,-4L9,0L0,4')
      .attr('fill', isDarkTheme ? '#a855f7' : '#7c3aed');

    // Active arrow marker
    defs.append('marker')
      .attr('id', 'd3-arrowhead-active')
      .attr('viewBox', '0 -5 10 10')
      .attr('refX', 22)
      .attr('refY', 0)
      .attr('markerWidth', 9)
      .attr('markerHeight', 9)
      .attr('orient', 'auto')
      .append('path')
      .attr('d', 'M0,-4L10,0L0,4')
      .attr('fill', '#f59e0b');

    // Root Group for Zoom/Pan
    const g = svg.append('g').attr('class', 'main-d3-canvas');

    // Set up D3 Zoom
    const zoomBehavior = d3.zoom<SVGSVGElement, unknown>()
      .scaleExtent([0.5, 2.5])
      .on('zoom', (event) => {
        g.attr('transform', event.transform);
      });

    svg.call(zoomBehavior as any);

    // Compute Node Positions based on layout
    const centerX = width / 2;
    const centerY = height / 2;
    const count = nodesData.length;

    if (mapLayoutMode === 'orbit') {
      // Circle Harmonic Orbit layout
      const radius = Math.min(width, height) * 0.35;
      nodesData.forEach((d, i) => {
        // Start top (-pi/2) and go clockwise
        const angle = -Math.PI / 2 + (i / count) * 2 * Math.PI;
        d.x = centerX + radius * Math.cos(angle);
        d.y = centerY + radius * Math.sin(angle);
      });
    } else {
      // Flow snake / linear layout
      const spacing = Math.min((width - 120) / (count - 1 || 1), 140);
      const startX = centerX - ((count - 1) * spacing) / 2;
      nodesData.forEach((d, i) => {
        d.x = startX + i * spacing;
        d.y = centerY + Math.sin((i / count) * Math.PI * 2) * 50;
      });
    }

    // Background Orbit Guides (in orbit mode)
    if (mapLayoutMode === 'orbit') {
      const radius = Math.min(width, height) * 0.35;
      g.append('circle')
        .attr('cx', centerX)
        .attr('cy', centerY)
        .attr('r', radius)
        .attr('fill', 'none')
        .attr('stroke', isDarkTheme ? '#27272a' : '#e4e4e7')
        .attr('stroke-width', 1.5)
        .attr('stroke-dasharray', '4 4');

      // Center harmonic icon
      g.append('circle')
        .attr('cx', centerX)
        .attr('cy', centerY)
        .attr('r', 24)
        .attr('fill', isDarkTheme ? '#18181b' : '#f4f4f5')
        .attr('stroke', isDarkTheme ? '#3f3f46' : '#d4d4d8')
        .attr('stroke-width', 1);

      g.append('text')
        .attr('x', centerX)
        .attr('y', centerY + 4)
        .attr('text-anchor', 'middle')
        .attr('font-size', '11px')
        .attr('font-weight', 'bold')
        .attr('font-family', 'sans-serif')
        .attr('fill', isDarkTheme ? '#a1a1aa' : '#71717a')
        .text('CYCLE');
    }

    // DRAW LINKS (Harmonic Pathways between chords)
    const linkGroup = g.append('g').attr('class', 'links');

    const links = linkGroup.selectAll('path')
      .data(linksData)
      .enter()
      .append('path')
      .attr('d', (d: any) => {
        const sx = d.source.x;
        const sy = d.source.y;
        const tx = d.target.x;
        const ty = d.target.y;

        if (mapLayoutMode === 'orbit') {
          // Curved arc towards center
          const dx = tx - sx;
          const dy = ty - sy;
          const dr = Math.sqrt(dx * dx + dy * dy) * 1.1;
          return `M${sx},${sy}A${dr},${dr} 0 0,1 ${tx},${ty}`;
        } else {
          // Smooth horizontal bezier
          const mx = (sx + tx) / 2;
          return `M${sx},${sy}C${mx},${sy} ${mx},${ty} ${tx},${ty}`;
        }
      })
      .attr('fill', 'none')
      .attr('stroke', (d) => {
        if (activeStepIndex === d.step) return '#f59e0b';
        return isDarkTheme ? '#6b21a8' : '#c084fc';
      })
      .attr('stroke-width', (d) => (activeStepIndex === d.step ? 3.5 : 2))
      .attr('stroke-opacity', (d) => (activeStepIndex === d.step ? 1 : 0.6))
      .attr('stroke-dasharray', (d) => (activeStepIndex === d.step ? 'none' : '6 3'))
      .attr('marker-end', (d) => (activeStepIndex === d.step ? 'url(#d3-arrowhead-active)' : 'url(#d3-arrowhead)'))
      .attr('class', 'transition-all duration-300');

    // DRAW NODES (Chord circles)
    const nodeGroup = g.append('g').attr('class', 'nodes');

    const node = nodeGroup.selectAll('.node')
      .data(nodesData)
      .enter()
      .append('g')
      .attr('class', 'node cursor-pointer')
      .attr('transform', (d) => `translate(${d.x},${d.y})`)
      .on('click', (_, d) => {
        onPlayChord(d.entry);
        setSelectedChordDetail(d.entry);
        setActiveStepIndex(d.stepIndex);
      });

    // Outer Glow Halo for Active step
    node.append('circle')
      .attr('r', (d) => (activeStepIndex === d.stepIndex ? d.radius + 9 : d.radius + 2))
      .attr('fill', (d) => (activeStepIndex === d.stepIndex ? '#f59e0b' : 'none'))
      .attr('fill-opacity', 0.25)
      .attr('stroke', (d) => (activeStepIndex === d.stepIndex ? '#f59e0b' : 'none'))
      .attr('stroke-width', 2)
      .attr('filter', (d) => (activeStepIndex === d.stepIndex ? 'url(#d3-chord-glow)' : 'none'))
      .attr('class', 'transition-all duration-300');

    // Main Node Circle
    node.append('circle')
      .attr('r', (d) => d.radius)
      .attr('fill', (d) => {
        if (activeStepIndex === d.stepIndex) return isDarkTheme ? '#7c2d12' : '#fef3c7';
        return isDarkTheme ? '#1e1b4b' : '#ffffff';
      })
      .attr('stroke', (d) => {
        if (activeStepIndex === d.stepIndex) return '#f59e0b';
        return d.color;
      })
      .attr('stroke-width', (d) => (activeStepIndex === d.stepIndex ? 3.5 : 2.5))
      .attr('class', 'transition-all duration-200 hover:scale-110');

    // Step Order Badge (small circle top-left)
    node.append('circle')
      .attr('cx', -20)
      .attr('cy', -20)
      .attr('r', 10)
      .attr('fill', (d) => (activeStepIndex === d.stepIndex ? '#f59e0b' : '#6b21a8'))
      .attr('stroke', '#ffffff')
      .attr('stroke-width', 1.5);

    node.append('text')
      .attr('x', -20)
      .attr('y', -16.5)
      .attr('text-anchor', 'middle')
      .attr('font-size', '9px')
      .attr('font-weight', 'black')
      .attr('font-family', 'monospace')
      .attr('fill', '#ffffff')
      .text((d) => d.stepIndex + 1);

    // Degree Roman numeral badge (I, IV, V, vi...)
    node.append('text')
      .attr('x', 0)
      .attr('y', -9)
      .attr('text-anchor', 'middle')
      .attr('font-size', '10px')
      .attr('font-weight', 'bold')
      .attr('font-family', 'monospace')
      .attr('fill', (d) => d.color)
      .text((d) => d.degree || d.entry.key);

    // Main Chord Symbol text (e.g. "C", "Am", "G7")
    node.append('text')
      .attr('x', 0)
      .attr('y', 8)
      .attr('text-anchor', 'middle')
      .attr('font-size', '15px')
      .attr('font-weight', '900')
      .attr('font-family', 'sans-serif')
      .attr('fill', (d) => {
        if (activeStepIndex === d.stepIndex) return isDarkTheme ? '#fbbf24' : '#b45309';
        return isDarkTheme ? '#ffffff' : '#0f172a';
      })
      .text((d) => d.symbol);

    // Mini subtext (e.g. "Majeur", "Mineur")
    node.append('text')
      .attr('x', 0)
      .attr('y', 21)
      .attr('text-anchor', 'middle')
      .attr('font-size', '7.5px')
      .attr('font-weight', '600')
      .attr('font-family', 'sans-serif')
      .attr('fill', isDarkTheme ? '#a1a1aa' : '#64748b')
      .text((d) => d.type);

  }, [nodesData, linksData, activeStepIndex, mapLayoutMode, isDarkTheme, onPlayChord]);

  return (
    <div className={`flex flex-col h-full rounded-2xl border ${
      isDarkTheme ? 'bg-[#12141e] border-neutral-800' : 'bg-white border-neutral-200'
    } overflow-hidden shadow-sm`}>
      {/* MAP CONTROLS & STATUS BAR */}
      <div className={`px-4 py-3 border-b ${
        isDarkTheme ? 'border-neutral-800 bg-[#171a27]' : 'border-neutral-200 bg-slate-50'
      } flex flex-wrap items-center justify-between gap-3`}>
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-xl bg-purple-600/20 text-purple-400 flex items-center justify-center">
            <Sparkles className="w-4 h-4" />
          </div>
          <div>
            <h2 className="text-sm font-black uppercase tracking-tight flex items-center gap-2">
              <span>Carte Interactive D3 des Accords</span>
              <span className="text-[10px] px-2 py-0.5 rounded-full bg-purple-600 text-white font-mono font-bold">
                D3 GRAPH
              </span>
            </h2>
            <p className="text-[11px] text-neutral-500 dark:text-neutral-400">
              Visualisez le cycle harmonique et écoutez la transition entre les accords
            </p>
          </div>
        </div>

        {/* Playback Controls & Layout toggles */}
        <div className="flex items-center flex-wrap gap-2">
          {/* Layout Mode (Orbit vs Flow) */}
          <div className="flex items-center rounded-xl p-0.5 border text-xs font-semibold bg-neutral-200/50 dark:bg-neutral-800/80 dark:border-neutral-700">
            <button
              onClick={() => setMapLayoutMode('orbit')}
              className={`px-2.5 py-1 rounded-lg transition-all ${
                mapLayoutMode === 'orbit'
                  ? 'bg-purple-600 text-white shadow-xs'
                  : 'text-neutral-600 dark:text-neutral-400 hover:text-white'
              }`}
            >
              Cycle Circulaire
            </button>
            <button
              onClick={() => setMapLayoutMode('flow')}
              className={`px-2.5 py-1 rounded-lg transition-all ${
                mapLayoutMode === 'flow'
                  ? 'bg-purple-600 text-white shadow-xs'
                  : 'text-neutral-600 dark:text-neutral-400 hover:text-white'
              }`}
            >
              Flux Linéaire
            </button>
          </div>

          {/* Speed selector */}
          <select
            value={playbackSpeedMs}
            onChange={(e) => setPlaybackSpeedMs(Number(e.target.value))}
            className="px-2 py-1 rounded-xl text-xs font-mono border bg-transparent text-neutral-700 dark:text-neutral-300 dark:border-neutral-700"
            title="Vitesse de défilement"
          >
            <option value={1400}>Largo (1.4s)</option>
            <option value={1000}>Modéré (1.0s)</option>
            <option value={700}>Allegro (0.7s)</option>
            <option value={450}>Presto (0.45s)</option>
          </select>

          {/* Play / Stop Button */}
          {isPlaying ? (
            <button
              onClick={stopPlayback}
              className="px-3.5 py-1.5 rounded-xl bg-amber-500 hover:bg-amber-600 text-neutral-950 font-bold text-xs flex items-center gap-1.5 shadow-sm transition-all"
            >
              <Pause className="w-3.5 h-3.5 fill-current" />
              <span>Pause</span>
            </button>
          ) : (
            <button
              onClick={startPlayback}
              className="px-3.5 py-1.5 rounded-xl bg-purple-600 hover:bg-purple-500 text-white font-bold text-xs flex items-center gap-1.5 shadow-sm transition-all active:scale-95"
            >
              <Play className="w-3.5 h-3.5 fill-current" />
              <span>Jouer la Carte</span>
            </button>
          )}

          <button
            onClick={() => {
              stopPlayback();
              setActiveStepIndex(null);
            }}
            className="w-8 h-8 rounded-xl border border-neutral-300 dark:border-neutral-700 flex items-center justify-center text-neutral-500 hover:text-neutral-900 dark:hover:text-white transition-colors"
            title="Réinitialiser"
          >
            <RotateCcw className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* PRESETS SELECTION CHIPS */}
      <div className={`px-4 py-2 border-b ${
        isDarkTheme ? 'border-neutral-800 bg-[#151722]' : 'border-neutral-100 bg-white'
      } flex items-center gap-1.5 overflow-x-auto scrollbar-none text-xs`}>
        <span className="text-[11px] font-mono text-neutral-400 font-semibold shrink-0 uppercase">
          Suites Célèbres :
        </span>
        {FAMOUS_PROGRESSIONS.map((prog, pIdx) => (
          <button
            key={pIdx}
            onClick={() => handleLoadPreset(pIdx)}
            className="px-2.5 py-1 rounded-lg border border-purple-900/30 bg-purple-600/10 hover:bg-purple-600/20 text-purple-700 dark:text-purple-300 text-xs font-semibold whitespace-nowrap transition-colors"
          >
            {prog.name}
          </button>
        ))}
      </div>

      {/* MAIN D3 CANVAS + DETAILS SIDEBAR */}
      <div className="flex-1 grid grid-cols-1 lg:grid-cols-4 min-h-[380px] relative">
        {/* SVG D3 CONTAINER */}
        <div ref={containerRef} className="lg:col-span-3 relative h-full w-full bg-radial from-purple-950/5 to-transparent">
          <svg
            ref={svgRef}
            className="w-full h-full block cursor-grab active:cursor-grabbing select-none"
          />

          {/* D3 Zoom Hint */}
          <div className="absolute bottom-2 left-3 pointer-events-none text-[10px] font-mono text-neutral-400 bg-black/40 px-2 py-0.5 rounded-md backdrop-blur-xs">
            Zoom molette · Glisser pour déplacer · Cliquez un accord pour l'écouter
          </div>
        </div>

        {/* DETAILS & CHORD CHIPS PANEL */}
        <div className={`p-4 border-t lg:border-t-0 lg:border-l ${
          isDarkTheme ? 'border-neutral-800 bg-[#161825]' : 'border-neutral-200 bg-slate-50'
        } flex flex-col justify-between overflow-y-auto`}>
          <div>
            <div className="flex items-center justify-between mb-2">
              <h3 className="text-xs font-mono font-bold uppercase text-neutral-500">
                Séquence ({progressionChords.length} accords)
              </h3>
              {onOpen132Chart && (
                <button
                  onClick={onOpen132Chart}
                  className="text-[10px] text-purple-600 dark:text-purple-400 font-semibold hover:underline"
                >
                  Voir la grille 132
                </button>
              )}
            </div>

            {/* Progression Sequence Pills */}
            <div className="space-y-1.5 mb-4">
              {nodesData.map((node, idx) => {
                const isActive = activeStepIndex === idx;
                return (
                  <div
                    key={node.id}
                    onClick={() => {
                      onPlayChord(node.entry);
                      setSelectedChordDetail(node.entry);
                      setActiveStepIndex(idx);
                    }}
                    className={`flex items-center justify-between p-2 rounded-xl border text-xs cursor-pointer transition-all ${
                      isActive
                        ? 'bg-purple-100 border-purple-500 shadow-sm dark:bg-purple-950/70 dark:border-purple-400'
                        : isDarkTheme
                        ? 'bg-[#1e2030] border-neutral-800 hover:border-purple-500/50'
                        : 'bg-white border-neutral-200 hover:border-purple-300'
                    }`}
                  >
                    <div className="flex items-center gap-2">
                      <span className="w-5 h-5 rounded-full bg-purple-600 text-white font-mono font-bold text-[10px] flex items-center justify-center">
                        {idx + 1}
                      </span>
                      <span className="font-black text-sm">{node.symbol}</span>
                      <span className="text-[10px] text-neutral-400 font-mono">
                        ({node.degree || node.type})
                      </span>
                    </div>

                    <div className="flex items-center gap-1.5">
                      <Volume2 className="w-3.5 h-3.5 text-neutral-400 hover:text-purple-600" />
                      {progressionChords.length > 2 && (
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            handleRemoveChord(idx);
                          }}
                          className="w-5 h-5 rounded flex items-center justify-center text-neutral-400 hover:text-red-500"
                          title="Supprimer"
                        >
                          ✕
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Add Chord to Progression */}
            <div className={`p-2.5 rounded-xl border ${
              isDarkTheme ? 'bg-[#1e2030] border-neutral-800' : 'bg-white border-neutral-200'
            } mb-4`}>
              <span className="text-[10px] font-mono font-bold uppercase text-neutral-400 block mb-1.5">
                Ajouter un accord :
              </span>
              <div className="flex items-center gap-1.5">
                <select
                  value={quickAddKey}
                  onChange={(e) => setQuickAddKey(e.target.value)}
                  className="px-2 py-1 rounded-lg text-xs font-mono font-bold border bg-transparent text-neutral-800 dark:text-neutral-200 dark:border-neutral-700 flex-1"
                >
                  {['C', 'D', 'E', 'F', 'G', 'A', 'B', 'Db', 'Eb', 'F#', 'Ab', 'Bb'].map(k => (
                    <option key={k} value={k}>{k}</option>
                  ))}
                </select>

                <select
                  value={quickAddType}
                  onChange={(e) => setQuickAddType(e.target.value)}
                  className="px-2 py-1 rounded-lg text-xs font-semibold border bg-transparent text-neutral-800 dark:text-neutral-200 dark:border-neutral-700 flex-1"
                >
                  <option value="Major">Majeur</option>
                  <option value="Minor">Mineur (m)</option>
                  <option value="7">7ème</option>
                  <option value="m7">Mineur 7</option>
                  <option value="maj7">Maj 7</option>
                  <option value="sus4">sus4</option>
                  <option value="dim">dim</option>
                </select>

                <button
                  onClick={handleAddChord}
                  className="w-8 h-8 rounded-lg bg-purple-600 hover:bg-purple-500 text-white flex items-center justify-center transition-colors shrink-0"
                  title="Ajouter"
                >
                  <Plus className="w-4 h-4" />
                </button>
              </div>
            </div>
          </div>

          {/* Active Chord Diagram Mini Preview */}
          {selectedChordDetail && (
            <div className={`p-3 rounded-xl border ${
              isDarkTheme ? 'bg-[#1a1c2b] border-purple-900/50' : 'bg-purple-50 border-purple-200'
            } mt-2`}>
              <div className="flex items-center justify-between mb-1">
                <span className="text-xs font-black font-sans text-purple-700 dark:text-purple-300">
                  Accord sélectionné : {selectedChordDetail.symbol}
                </span>
                <button
                  onClick={() => onPlayChord(selectedChordDetail)}
                  className="text-[11px] font-bold text-purple-600 hover:underline flex items-center gap-1"
                >
                  <Volume2 className="w-3 h-3" />
                  <span>Rejouer</span>
                </button>
              </div>

              {/* Fretboard SVG for this chord */}
              <div className="w-24 mx-auto aspect-[1/1.1]">
                <svg className="w-full h-full overflow-visible" viewBox="0 0 64 74">
                  {selectedChordDetail.frets.map((f, sIdx) => {
                    const x = 7 + sIdx * 10;
                    if (f === 0) {
                      return <circle key={sIdx} cx={x} cy="4" r="2.5" fill="none" stroke={isDarkTheme ? '#a3a3a3' : '#333333'} strokeWidth="1.2" />;
                    }
                    if (f === -1) {
                      return (
                        <g key={sIdx} stroke={isDarkTheme ? '#ef4444' : '#333333'} strokeWidth="1.2">
                          <line x1={x - 2} y1="2" x2={x + 2} y2="6" />
                          <line x1={x + 2} y1="2" x2={x - 2} y2="6" />
                        </g>
                      );
                    }
                    return null;
                  })}

                  {selectedChordDetail.baseFret > 1 && (
                    <text x="1" y="20" fill={isDarkTheme ? '#d4d4d8' : '#262626'} fontSize="7" fontFamily="sans-serif" fontWeight="bold">
                      {selectedChordDetail.baseFret}fr
                    </text>
                  )}

                  <rect x="7" y="10" width="50" height="56" fill={isDarkTheme ? '#222533' : '#ffffff'} stroke={isDarkTheme ? '#52525b' : '#262626'} strokeWidth="1.2" />
                  {selectedChordDetail.baseFret === 1 && <rect x="7" y="9" width="50" height="2.5" fill={isDarkTheme ? '#e4e4e7' : '#262626'} />}
                  {[17, 27, 37, 47].map(x => <line key={x} x1={x} y1="10" x2={x} y2="66" stroke={isDarkTheme ? '#4b5563' : '#737373'} strokeWidth="0.8" />)}
                  {[24, 38, 52].map(y => <line key={y} x1="7" y1={y} x2="57" y2={y} stroke={isDarkTheme ? '#4b5563' : '#737373'} strokeWidth="0.8" />)}

                  {selectedChordDetail.frets.map((f, sIdx) => {
                    if (f <= 0) return null;
                    const relFret = f - (selectedChordDetail.baseFret - 1);
                    if (relFret < 1 || relFret > 4) return null;
                    const dotX = 7 + sIdx * 10;
                    const dotY = 10 + relFret * 14 - 7;
                    return <circle key={sIdx} cx={dotX} cy={dotY} r="4" fill="#7c3aed" stroke="#4c1d95" strokeWidth="0.8" />;
                  })}
                </svg>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
