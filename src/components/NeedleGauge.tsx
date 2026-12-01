import React, { useState, useEffect, useRef } from 'react';

interface NeedleGaugeProps {
  cents: number;
  inTune: boolean;
  tolerance: number;
  isActive: boolean;
  noteName: string;
  octave: number;
  solfege: string;
  frequency: number;
  targetFrequency: number;
  notation: 'solfege' | 'international';
}

export const NeedleGauge: React.FC<NeedleGaugeProps> = ({
  cents,
  inTune,
  tolerance,
  isActive,
  noteName,
  octave,
  solfege,
  frequency,
  targetFrequency,
  notation
}) => {
  // Visual persistence state: retains last valid note and angle during string decay
  const [visualCents, setVisualCents] = useState<number>(0);
  const [visualNote, setVisualNote] = useState({
    name: noteName,
    octave,
    solfege,
    freq: frequency,
    target: targetFrequency
  });
  const [isHolding, setIsHolding] = useState<boolean>(false);
  const holdTimeoutRef = useRef<number | null>(null);

  useEffect(() => {
    if (isActive) {
      if (holdTimeoutRef.current) {
        clearTimeout(holdTimeoutRef.current);
        holdTimeoutRef.current = null;
      }
      setVisualCents(cents);
      setVisualNote({
        name: noteName,
        octave,
        solfege,
        freq: frequency,
        target: targetFrequency
      });
      setIsHolding(false);
    } else {
      // If signal drops below threshold, hold the needle for 850ms so adjustments remain constant
      if (!isHolding && visualNote.freq > 0) {
        setIsHolding(true);
        holdTimeoutRef.current = window.setTimeout(() => {
          setIsHolding(false);
          setVisualCents(0);
        }, 850);
      }
    }
  }, [isActive, cents, noteName, octave, solfege, frequency, targetFrequency]);

  const effectiveActive = isActive || isHolding;
  const currentCents = effectiveActive ? (isActive ? cents : visualCents) : 0;
  const currentInTune = Math.abs(currentCents) <= tolerance && effectiveActive;

  // Clamp cents for needle angle (-50 to +50 cents maps to -48deg to +48deg)
  const clampedCents = Math.max(-50, Math.min(50, currentCents));
  const angle = (clampedCents / 50) * 48;

  const displayTitle = notation === 'solfege' 
    ? (isActive ? solfege : visualNote.solfege) 
    : (isActive ? noteName : visualNote.name);
    
  const secondaryTitle = notation === 'solfege' 
    ? (isActive ? noteName : visualNote.name) 
    : (isActive ? solfege : visualNote.solfege);

  const displayOctave = isActive ? octave : visualNote.octave;
  const displayFreq = isActive ? frequency : visualNote.freq;
  const displayTarget = isActive ? targetFrequency : visualNote.target;

  // Status message
  let statusText = 'En attente de son...';
  if (effectiveActive) {
    if (currentInTune) {
      statusText = 'PARFAITEMENT ACCORDÉ';
    } else if (currentCents < -tolerance) {
      statusText = `TROP BAS (${Math.round(currentCents)} ¢)`;
    } else if (currentCents > tolerance) {
      statusText = `TROP HAUT (+${Math.round(currentCents)} ¢)`;
    }
  }

  // Ticks for curved gauge
  const ticks = [-50, -40, -30, -20, -10, 0, 10, 20, 30, 40, 50];

  return (
    <div className="relative w-full max-w-sm mx-auto flex flex-col items-center select-none">
      {/* Upper Gauge Arc SVG */}
      <div className="relative w-full aspect-[2/1] overflow-hidden flex items-end justify-center">
        <svg
          viewBox="0 0 300 150"
          className="w-full h-full"
          preserveAspectRatio="xMidYMax meet"
        >
          <defs>
            <filter id="emeraldGlow" x="-30%" y="-30%" width="160%" height="160%">
              <feGaussianBlur stdDeviation="4" result="blur" />
              <feComposite in="SourceGraphic" in2="blur" operator="over" />
            </filter>
            
            <linearGradient id="arcGrad" x1="0%" y1="0%" x2="100%" y2="0%">
              <stop offset="0%" stopColor="#f59e0b" stopOpacity="0.3" />
              <stop offset="35%" stopColor="#f59e0b" stopOpacity="0.8" />
              <stop offset="48%" stopColor="#10b981" />
              <stop offset="52%" stopColor="#10b981" />
              <stop offset="65%" stopColor="#38bdf8" stopOpacity="0.8" />
              <stop offset="100%" stopColor="#38bdf8" stopOpacity="0.3" />
            </linearGradient>
          </defs>

          {/* Background Arc */}
          <path
            d="M 30 140 A 120 120 0 0 1 270 140"
            fill="none"
            stroke="#262626"
            strokeWidth="16"
            strokeLinecap="round"
          />

          {/* Active Colored Arc */}
          <path
            d="M 30 140 A 120 120 0 0 1 270 140"
            fill="none"
            stroke="url(#arcGrad)"
            strokeWidth="6"
            strokeLinecap="round"
            opacity="0.85"
          />

          {/* Center in-tune target zone */}
          <path
            d="M 140 20 A 120 120 0 0 1 160 20"
            fill="none"
            stroke={currentInTune ? '#34d399' : '#10b981'}
            strokeWidth={currentInTune ? '12' : '8'}
            strokeLinecap="round"
            filter={currentInTune ? 'url(#emeraldGlow)' : undefined}
          />

          {/* Scale Ticks and Labels */}
          {ticks.map((tickVal) => {
            const tickAngle = (tickVal / 50) * 48 * (Math.PI / 180);
            const isMajor = tickVal % 20 === 0 || tickVal === 0;
            const rOuter = 132;
            const rInner = isMajor ? 116 : 124;
            const rText = 100;

            const cx = 150;
            const cy = 140;

            const x1 = cx + Math.sin(tickAngle) * rInner;
            const y1 = cy - Math.cos(tickAngle) * rInner;
            const x2 = cx + Math.sin(tickAngle) * rOuter;
            const y2 = cy - Math.cos(tickAngle) * rOuter;

            const xt = cx + Math.sin(tickAngle) * rText;
            const yt = cy - Math.cos(tickAngle) * rText;

            return (
              <g key={tickVal}>
                <line
                  x1={x1}
                  y1={y1}
                  x2={x2}
                  y2={y2}
                  stroke={tickVal === 0 ? (currentInTune ? '#34d399' : '#10b981') : '#525252'}
                  strokeWidth={tickVal === 0 ? 3 : isMajor ? 2 : 1}
                />
                {isMajor && (
                  <text
                    x={xt}
                    y={yt + 4}
                    textAnchor="middle"
                    fill={tickVal === 0 ? (currentInTune ? '#34d399' : '#10b981') : '#737373'}
                    fontSize={tickVal === 0 ? "11" : "9"}
                    fontWeight={tickVal === 0 ? "bold" : "normal"}
                    fontFamily="monospace"
                  >
                    {tickVal === 0 ? '0' : tickVal > 0 ? `+${tickVal}` : tickVal}
                  </text>
                )}
              </g>
            );
          })}

          {/* Tuner Needle with Ultra-Sensitive Responsive Transition */}
          <g
            style={{
              transformOrigin: '150px 140px',
              transform: `rotate(${effectiveActive ? angle : 0}deg)`,
              transition: 'transform 0.045s ease-out'
            }}
          >
            {/* Needle shadow */}
            <line
              x1="150"
              y1="140"
              x2="150"
              y2="18"
              stroke="#000000"
              strokeWidth="4"
              opacity="0.4"
            />
            {/* Needle body */}
            <line
              x1="150"
              y1="140"
              x2="150"
              y2="16"
              stroke={currentInTune ? '#34d399' : effectiveActive ? '#ffffff' : '#737373'}
              strokeWidth="2.5"
              strokeLinecap="round"
              filter={currentInTune ? 'url(#emeraldGlow)' : undefined}
            />
            {/* Needle tip circle */}
            <circle
              cx="150"
              cy="16"
              r="3.5"
              fill={currentInTune ? '#34d399' : effectiveActive ? '#ffffff' : '#737373'}
            />
          </g>

          {/* Pivot Boss */}
          <circle
            cx="150"
            cy="140"
            r="16"
            fill="#171717"
            stroke="#404040"
            strokeWidth="3"
          />
          <circle
            cx="150"
            cy="140"
            r="7"
            fill={currentInTune ? '#34d399' : effectiveActive ? '#525252' : '#262626'}
            className={currentInTune ? 'animate-pulse' : ''}
          />
        </svg>

        {/* Ambient Halo Glow on in-tune */}
        {currentInTune && (
          <div className="absolute inset-0 pointer-events-none bg-emerald-500/15 rounded-full blur-2xl transition-all duration-200" />
        )}
      </div>

      {/* Main Pitch & Note Display Card */}
      <div className="relative mt-2 flex flex-col items-center text-center">
        {/* Big Note Character */}
        <div className="flex items-baseline justify-center gap-1.5">
          <span
            className={`text-6xl font-black tracking-tight transition-colors duration-100 ${
              !effectiveActive
                ? 'text-neutral-600'
                : currentInTune
                ? 'text-emerald-400 drop-shadow-[0_0_24px_rgba(52,211,153,0.5)]'
                : isHolding
                ? 'text-neutral-300'
                : 'text-neutral-100'
            }`}
          >
            {effectiveActive ? displayTitle : '--'}
          </span>
          {effectiveActive && (
            <span className="text-2xl font-bold text-neutral-400 font-mono">
              {displayOctave}
            </span>
          )}
        </div>

        {/* Realtime Frequency & Target readout */}
        <div className="flex items-center gap-2 mt-1 text-xs text-neutral-400 font-mono">
          {effectiveActive && displayFreq > 0 && (
            <>
              <span className="text-neutral-300 font-medium">{secondaryTitle}{displayOctave}</span>
              <span>·</span>
              <span className="tabular-nums text-neutral-200">{displayFreq.toFixed(1)} Hz</span>
              <span>·</span>
              <span className="text-neutral-500">Cible: {displayTarget.toFixed(1)} Hz</span>
            </>
          )}
        </div>

        {/* Cent Deviation & Status Banner */}
        <div className="mt-3">
          <div
            className={`px-3 py-1 rounded-full text-xs transition-all duration-150 border ${
              !effectiveActive
                ? 'bg-neutral-900 border-neutral-800 text-neutral-500'
                : currentInTune
                ? 'bg-emerald-950/80 border-emerald-500/50 text-emerald-300 shadow-[0_0_14px_rgba(16,185,129,0.3)]'
                : currentCents < -tolerance
                ? 'bg-amber-950/50 border-amber-500/40 text-amber-300'
                : 'bg-sky-950/50 border-sky-500/40 text-sky-300'
            }`}
          >
            <div className="flex items-center gap-2">
              <span className="font-mono font-bold text-sm">
                {effectiveActive ? (currentCents > 0 ? `+${currentCents.toFixed(1)}` : currentCents.toFixed(1)) : '0.0'} ¢
              </span>
              <span className="text-[11px] uppercase tracking-wider">{statusText}</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
