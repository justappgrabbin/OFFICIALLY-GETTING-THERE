import React, { useMemo, useState } from 'react';
import { Calendar, Compass, Layers, Radio, Settings, Sparkles } from 'lucide-react';
import {
  getAuthorityGuide,
  getCenterGuidance,
  getChannelGuidance,
  getGateCultivationNote,
  getTypeGuide,
} from '../lib/humanDesignCultivation.ts';
import type {
  EvaluatedAppAvailability,
  LiveTransitState,
  PersonalResonanceProfile,
  PlanetaryActivation,
  ZodiacSystemKey,
} from '../types/automind.ts';

interface BodyGraphExperienceProps {
  profile: PersonalResonanceProfile | null;
  liveTransit: LiveTransitState | null;
  defaultZodiac?: ZodiacSystemKey;
  appsAvailability?: EvaluatedAppAvailability[];
  standalone?: boolean;
  onOpenSettings: (section?: string) => void;
  onQuickOpenApp?: (appId: string) => void;
  onSendGateToNotebook?: (gate: number, summary: string) => void;
}

const CENTER_SHAPES: Record<
  string,
  {
    name: string;
    label: string;
    cx: number;
    cy: number;
    shape: 'triangle-up' | 'triangle-down' | 'square' | 'diamond' | 'triangle-right' | 'triangle-left' | 'triangle-ego';
    gates: number[];
    role: string;
  }
> = {
  Head: {
    name: 'Head',
    label: 'Head',
    cx: 260,
    cy: 62,
    shape: 'triangle-up',
    gates: [64, 61, 63],
    role: 'Mental pressure & inspiration',
  },
  Ajna: {
    name: 'Ajna',
    label: 'Ajna',
    cx: 260,
    cy: 152,
    shape: 'triangle-down',
    gates: [47, 24, 4, 17, 43, 11],
    role: 'Conceptualization & mental awareness',
  },
  Throat: {
    name: 'Throat',
    label: 'Throat',
    cx: 260,
    cy: 252,
    shape: 'square',
    gates: [62, 23, 56, 35, 12, 45, 33, 20, 8, 31, 16],
    role: 'Communication & manifestation',
  },
  G: {
    name: 'G',
    label: 'G Center',
    cx: 260,
    cy: 368,
    shape: 'diamond',
    gates: [7, 1, 13, 10, 25, 15, 46, 2],
    role: 'Identity, direction & magnetic monopole',
  },
  Ego: {
    name: 'Ego',
    label: 'Heart / Ego',
    cx: 356,
    cy: 422,
    shape: 'triangle-ego',
    gates: [21, 51, 26, 40],
    role: 'Willpower, commitments & material plane',
  },
  Spleen: {
    name: 'Spleen',
    label: 'Spleen',
    cx: 102,
    cy: 468,
    shape: 'triangle-right',
    gates: [48, 57, 44, 50, 32, 28, 18],
    role: 'Intuition, health & survival in the now',
  },
  Sacral: {
    name: 'Sacral',
    label: 'Sacral',
    cx: 260,
    cy: 492,
    shape: 'square',
    gates: [5, 14, 29, 59, 9, 3, 42, 27, 34],
    role: 'Life-force, response & generative capacity',
  },
  'Solar Plexus': {
    name: 'Solar Plexus',
    label: 'Solar Plexus',
    cx: 418,
    cy: 468,
    shape: 'triangle-left',
    gates: [36, 22, 37, 6, 49, 55, 30],
    role: 'Emotional wave & feeling awareness',
  },
  Root: {
    name: 'Root',
    label: 'Root',
    cx: 260,
    cy: 604,
    shape: 'square',
    gates: [58, 38, 54, 53, 60, 52, 19, 39, 41],
    role: 'Adrenal drive & grounding pressure',
  },
};

const ALL_36_CHANNELS: Array<{ a: number; b: number; centerA: string; centerB: string }> = [
  { a: 64, b: 47, centerA: 'Head', centerB: 'Ajna' },
  { a: 61, b: 24, centerA: 'Head', centerB: 'Ajna' },
  { a: 63, b: 4, centerA: 'Head', centerB: 'Ajna' },
  { a: 17, b: 62, centerA: 'Ajna', centerB: 'Throat' },
  { a: 43, b: 23, centerA: 'Ajna', centerB: 'Throat' },
  { a: 11, b: 56, centerA: 'Ajna', centerB: 'Throat' },
  { a: 16, b: 48, centerA: 'Throat', centerB: 'Spleen' },
  { a: 20, b: 57, centerA: 'Throat', centerB: 'Spleen' },
  { a: 10, b: 20, centerA: 'G', centerB: 'Throat' },
  { a: 34, b: 20, centerA: 'Sacral', centerB: 'Throat' },
  { a: 1, b: 8, centerA: 'G', centerB: 'Throat' },
  { a: 7, b: 31, centerA: 'G', centerB: 'Throat' },
  { a: 13, b: 33, centerA: 'G', centerB: 'Throat' },
  { a: 21, b: 45, centerA: 'Ego', centerB: 'Throat' },
  { a: 12, b: 22, centerA: 'Throat', centerB: 'Solar Plexus' },
  { a: 35, b: 36, centerA: 'Throat', centerB: 'Solar Plexus' },
  { a: 10, b: 57, centerA: 'G', centerB: 'Spleen' },
  { a: 34, b: 10, centerA: 'Sacral', centerB: 'G' },
  { a: 5, b: 15, centerA: 'Sacral', centerB: 'G' },
  { a: 2, b: 14, centerA: 'G', centerB: 'Sacral' },
  { a: 29, b: 46, centerA: 'Sacral', centerB: 'G' },
  { a: 25, b: 51, centerA: 'G', centerB: 'Ego' },
  { a: 34, b: 57, centerA: 'Sacral', centerB: 'Spleen' },
  { a: 27, b: 50, centerA: 'Sacral', centerB: 'Spleen' },
  { a: 18, b: 58, centerA: 'Spleen', centerB: 'Root' },
  { a: 28, b: 38, centerA: 'Spleen', centerB: 'Root' },
  { a: 32, b: 54, centerA: 'Spleen', centerB: 'Root' },
  { a: 44, b: 26, centerA: 'Spleen', centerB: 'Ego' },
  { a: 42, b: 53, centerA: 'Sacral', centerB: 'Root' },
  { a: 3, b: 60, centerA: 'Sacral', centerB: 'Root' },
  { a: 9, b: 52, centerA: 'Sacral', centerB: 'Root' },
  { a: 59, b: 6, centerA: 'Sacral', centerB: 'Solar Plexus' },
  { a: 37, b: 40, centerA: 'Solar Plexus', centerB: 'Ego' },
  { a: 19, b: 49, centerA: 'Root', centerB: 'Solar Plexus' },
  { a: 39, b: 55, centerA: 'Root', centerB: 'Solar Plexus' },
  { a: 41, b: 30, centerA: 'Root', centerB: 'Solar Plexus' },
];

// Explicit anatomical coordinates for all 64 Gates on the 520x660 SVG BodyGraph canvas
const GATE_COORDS: Record<number, [number, number]> = {
  // Head
  64: [242, 82],
  61: [260, 82],
  63: [278, 82],
  // Ajna
  47: [242, 126],
  24: [260, 126],
  4: [278, 126],
  17: [244, 166],
  43: [260, 178],
  11: [276, 166],
  // Throat
  62: [242, 224],
  23: [260, 224],
  56: [278, 224],
  16: [228, 244],
  20: [228, 260],
  31: [242, 280],
  8: [260, 280],
  33: [278, 280],
  35: [292, 240],
  12: [292, 256],
  45: [292, 272],
  // G Center
  7: [246, 336],
  1: [260, 324],
  13: [274, 336],
  10: [222, 368],
  25: [298, 368],
  15: [246, 400],
  2: [260, 412],
  46: [274, 400],
  // Heart / Ego
  21: [348, 398],
  51: [332, 416],
  26: [342, 434],
  40: [374, 434],
  // Spleen
  48: [92, 440],
  57: [108, 448],
  44: [124, 458],
  50: [128, 474],
  32: [112, 488],
  28: [96, 496],
  18: [82, 502],
  // Sacral
  5: [242, 464],
  14: [260, 464],
  29: [278, 464],
  34: [228, 484],
  27: [228, 502],
  59: [292, 492],
  42: [242, 520],
  3: [260, 520],
  9: [278, 520],
  // Solar Plexus
  36: [426, 440],
  22: [410, 448],
  37: [396, 458],
  6: [392, 474],
  49: [406, 488],
  55: [422, 496],
  30: [436, 502],
  // Root
  53: [242, 576],
  60: [260, 576],
  52: [278, 576],
  54: [228, 588],
  38: [228, 604],
  58: [228, 620],
  19: [292, 588],
  39: [292, 604],
  41: [292, 620],
};

function renderCenterPolygon(
  cx: number,
  cy: number,
  shape: (typeof CENTER_SHAPES)[string]['shape']
): React.ReactNode {
  switch (shape) {
    case 'triangle-up':
      return <polygon points={`${cx},${cy - 34} ${cx - 42},${cy + 30} ${cx + 42},${cy + 30}`} />;
    case 'triangle-down':
      return <polygon points={`${cx - 42},${cy - 32} ${cx + 42},${cy - 32} ${cx},${cy + 36}`} />;
    case 'square':
      return <rect x={cx - 40} y={cy - 36} width={80} height={72} rx={8} />;
    case 'diamond':
      return (
        <polygon
          points={`${cx},${cy - 52} ${cx + 50},${cy} ${cx},${cy + 52} ${cx - 50},${cy}`}
        />
      );
    case 'triangle-ego':
      return <polygon points={`${cx - 10},${cy - 30} ${cx + 36},${cy + 20} ${cx - 34},${cy + 20}`} />;
    case 'triangle-right':
      return <polygon points={`${cx - 34},${cy - 44} ${cx + 42},${cy} ${cx - 34},${cy + 44}`} />;
    case 'triangle-left':
      return <polygon points={`${cx + 34},${cy - 44} ${cx - 42},${cy} ${cx + 34},${cy + 44}`} />;
  }
}

export function BodyGraphExperience({
  profile,
  liveTransit,
  defaultZodiac = 'tropical',
  appsAvailability = [],
  standalone = false,
  onOpenSettings,
  onQuickOpenApp,
  onSendGateToNotebook,
}: BodyGraphExperienceProps) {
  const [selectedGate, setSelectedGate] = useState<number | null>(null);
  const [selectedCenter, setSelectedCenter] = useState<string | null>(null);
  const [showTransitOverlay, setShowTransitOverlay] = useState<boolean>(true);
  const [activeZodiac, setActiveZodiac] = useState<ZodiacSystemKey>(defaultZodiac);

  const provenance = profile?.humanDesign.gateProvenance ?? {};
  const definedCenters = useMemo(() => {
    const set = new Set<string>();
    if (profile?.humanDesign.centers) {
      Object.values(profile.humanDesign.centers).forEach((c) => {
        if (c.defined) set.add(c.name);
      });
    }
    return set;
  }, [profile]);

  const transitGateMap = useMemo(() => {
    const map = new Map<number, PlanetaryActivation[]>();
    if (liveTransit?.activations) {
      for (const act of liveTransit.activations) {
        const list = map.get(act.gate) ?? [];
        list.push(act);
        map.set(act.gate, list);
      }
    }
    return map;
  }, [liveTransit]);

  const allNatalActivations = useMemo(() => {
    if (!profile) return [];
    return [...profile.humanDesign.personality, ...profile.humanDesign.design];
  }, [profile]);

  const activeGateToInspect = useMemo(() => {
    if (selectedGate) return selectedGate;
    return profile?.humanDesign.personality[0]?.gate ?? liveTransit?.activations[0]?.gate ?? 1;
  }, [selectedGate, profile, liveTransit]);

  const inspectedActivations = useMemo(
    () => allNatalActivations.filter((a) => a.gate === activeGateToInspect),
    [allNatalActivations, activeGateToInspect]
  );

  const inspectedTransits = transitGateMap.get(activeGateToInspect) ?? [];
  const inspectedChannels = ALL_36_CHANNELS.filter(
    (ch) => ch.a === activeGateToInspect || ch.b === activeGateToInspect
  );

  const getGateStroke = (gate: number): string => {
    const prov = provenance[gate];
    if (prov === 3) return '#E0AAFF';
    if (prov === 2) return '#A855F7';
    if (prov === 1) return '#D883A0';
    if (showTransitOverlay && transitGateMap.has(gate)) return '#34D399';
    return '#392A54';
  };

  const renderChannelLine = (ch: (typeof ALL_36_CHANNELS)[number]) => {
    const pA = GATE_COORDS[ch.a];
    const pB = GATE_COORDS[ch.b];
    if (!pA || !pB) return null;
    const mx = (pA[0] + pB[0]) / 2;
    const my = (pA[1] + pB[1]) / 2;
    const aActive = Boolean(provenance[ch.a]) || (showTransitOverlay && transitGateMap.has(ch.a));
    const bActive = Boolean(provenance[ch.b]) || (showTransitOverlay && transitGateMap.has(ch.b));
    const fullNatal = Boolean(provenance[ch.a] && provenance[ch.b]);

    return (
      <g
        key={`${ch.a}-${ch.b}`}
        className="cursor-pointer"
        onClick={() => {
          setSelectedGate(ch.a);
          setSelectedCenter(null);
        }}
      >
        <line
          x1={pA[0]}
          y1={pA[1]}
          x2={mx}
          y2={my}
          stroke={getGateStroke(ch.a)}
          strokeWidth={fullNatal ? 4.5 : aActive ? 3.5 : 2}
          strokeDasharray={provenance[ch.a] === 3 ? '5 3' : undefined}
          strokeLinecap="round"
          opacity={aActive ? 0.95 : 0.45}
        />
        <line
          x1={mx}
          y1={my}
          x2={pB[0]}
          y2={pB[1]}
          stroke={getGateStroke(ch.b)}
          strokeWidth={fullNatal ? 4.5 : bActive ? 3.5 : 2}
          strokeDasharray={provenance[ch.b] === 3 ? '5 3' : undefined}
          strokeLinecap="round"
          opacity={bActive ? 0.95 : 0.45}
        />
      </g>
    );
  };

  return (
    <div className="flex flex-col h-full min-h-0 bg-[#0B0812] text-[#F3EEF9]">
      {/* Header Ribbon */}
      <header className="flex flex-wrap items-center justify-between gap-2.5 px-3.5 sm:px-5 py-3 border-b border-[#2D2242] bg-[#120E1C] shrink-0">
        <div className="flex items-center gap-2.5 min-w-0">
          <Compass className="w-5 h-5 text-[#C084FC] shrink-0" />
          <div className="min-w-0">
            <h1 className="text-base font-semibold tracking-tight text-[#F3EEF9] truncate">
              {profile ? `${profile.name} · BodyGraph` : 'Human Design BodyGraph'}
            </h1>
            <div className="text-xs text-[#B6A4CC] truncate">
              {profile ? (
                <span>
                  {profile.humanDesign.type} · Profile {profile.humanDesign.profile} ·{' '}
                  {profile.humanDesign.authority} Authority · {profile.humanDesign.definition.type}
                </span>
              ) : (
                <span>Register your birth date, exact time, and birthplace to compute your chart</span>
              )}
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {standalone && onQuickOpenApp && (
            <div className="hidden md:flex items-center gap-1 mr-1">
              {[
                { id: 'app-terminal', label: 'Terminal' },
                { id: 'app-youniverse-browser', label: 'Studio' },
                { id: 'app-resonance-network', label: 'Network' },
                { id: 'app-notebook', label: 'Notebook' },
              ].map((qa) => (
                <button
                  key={qa.id}
                  type="button"
                  onClick={() => onQuickOpenApp(qa.id)}
                  className="px-2.5 py-1.5 text-xs rounded-lg bg-[#1A1329] hover:bg-[#281D3F] border border-[#342652] text-[#C8B4E3]"
                >
                  {qa.label}
                </button>
              ))}
            </div>
          )}
          <button
            type="button"
            onClick={() => setShowTransitOverlay((v) => !v)}
            className={`min-h-[40px] md:min-h-0 px-3 py-1.5 text-xs font-semibold rounded-xl md:rounded-lg border transition-colors whitespace-nowrap shrink-0 ${
              showTransitOverlay
                ? 'bg-[#064E3B]/55 border-[#34D399]/60 text-[#A7F3D0]'
                : 'bg-[#1A1428] border-[#34274E] text-[#B6A4CC] hover:text-[#F3EEF9]'
            }`}
          >
            {showTransitOverlay ? 'Live Transits On' : 'Show Live Transits'}
          </button>
          <button
            type="button"
            onClick={() => onOpenSettings(standalone ? 'interface' : 'profile')}
            className="inline-flex items-center gap-1.5 min-h-[40px] md:min-h-0 px-3 py-1.5 text-xs font-semibold rounded-xl md:rounded-lg bg-[#211833] hover:bg-[#2F2248] border border-[#3E2E5C] text-[#F3EEF9] transition-colors whitespace-nowrap shrink-0"
          >
            <Settings className="w-4 h-4 md:w-3.5 md:h-3.5" />
            {standalone ? 'Settings' : 'Edit Birth Chart'}
          </button>
        </div>
      </header>

      {profile ? (
        (() => {
          const tg = getTypeGuide(profile.humanDesign.type);
          const ag = getAuthorityGuide(profile.humanDesign.authority);
          return (
            <div className="mx-3.5 sm:mx-5 mt-3 p-3.5 rounded-xl bg-[#150F24] border border-[#342454] grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
              <div className="space-y-1">
                <div className="font-semibold text-[#E0AAFF]">
                  {tg.type} Strategy: {tg.strategy}
                </div>
                <p className="text-[#CBBCE0] leading-relaxed">{tg.coreRole}</p>
                <div className="text-[11px] text-[#9E8AB5]">
                  Signature: <span className="text-[#34D399] font-medium">{tg.signature}</span> · Not-Self:{' '}
                  <span className="text-[#E8A4BD] font-medium">{tg.notSelf}</span>
                </div>
              </div>
              <div className="space-y-1 border-t md:border-t-0 md:border-l border-[#2B1E45] pt-2.5 md:pt-0 md:pl-3">
                <div className="font-semibold text-[#6EE7B7]">
                  {ag.authority} Authority: {ag.headline}
                </div>
                <p className="text-[#CBBCE0] leading-relaxed">{ag.howToDecide}</p>
              </div>
            </div>
          );
        })()
      ) : (
        <div className="mx-3.5 sm:mx-5 mt-4 p-4 rounded-xl bg-[#181126] border border-[#453166] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="space-y-1">
            <div className="text-sm font-semibold text-[#F3EEF9]">
              Personal birth configuration required
            </div>
            <p className="text-xs text-[#B6A4CC]">
              AutoMind never substitutes hardcoded gates for your chart. Showing live planetary transits in emerald until you register your birth date, exact time, and birthplace.
            </p>
          </div>
          <button
            type="button"
            onClick={() => onOpenSettings('profile')}
            className="min-h-[42px] px-4 py-2 text-xs font-semibold rounded-xl bg-[#7B2CBF] hover:bg-[#9D4EDD] text-[#F3EEF9] whitespace-nowrap shrink-0"
          >
            Register Birth Chart
          </button>
        </div>
      )}

      {/* Main 3-Column BodyGraph Stage */}
      <div className="flex-1 overflow-y-auto p-4 lg:p-5 grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
        {/* Design Column (Unconscious) */}
        <section className="xl:col-span-3 bg-[#120E1C] border border-[#2B2040] rounded-xl p-3.5 space-y-2 order-2 xl:order-1">
          <div className="flex items-center justify-between pb-2 border-b border-[#2B2040]">
            <div>
              <h2 className="text-xs font-semibold text-[#E8A4BD]">Design (Unconscious)</h2>
              <div className="text-[11px] text-[#8E79AA]">
                88° solar arc prior · 13 planetary positions
              </div>
            </div>
            <span className="text-[11px] font-mono text-[#D883A0]">Rose</span>
          </div>

          <div className="divide-y divide-[#221933]">
            {(profile?.humanDesign.design ?? []).length > 0 ? (
              profile!.humanDesign.design.map((act) => (
                <button
                  key={`d-${act.planet}`}
                  type="button"
                  onClick={() => {
                    setSelectedGate(act.gate);
                    setSelectedCenter(null);
                  }}
                  className={`w-full min-h-[42px] md:min-h-0 flex items-center justify-between py-2 md:py-1.5 px-2.5 md:px-2 rounded-lg text-left transition-colors ${
                    activeGateToInspect === act.gate
                      ? 'bg-[#2C1A38] text-[#F3EEF9]'
                      : 'hover:bg-[#1B1429] text-[#D8CBE9]'
                  }`}
                >
                  <span className="text-sm md:text-xs truncate">{act.planet}</span>
                  <span className="font-mono tabular-nums text-sm md:text-xs text-[#E8A4BD]">
                    {act.gate}.{act.line}
                    <span className="text-xs md:text-[10px] text-[#9A84B8] ml-1.5">
                      C{act.color}·T{act.tone}·B{act.base}
                    </span>
                  </span>
                </button>
              ))
            ) : (
              <div className="py-6 text-center text-xs text-[#8E79AA]">
                Design activations appear once birth data is registered.
              </div>
            )}
          </div>
        </section>

        {/* Central 9-Center / 64-Gate / 36-Channel Interactive SVG Graph */}
        <section className="xl:col-span-6 bg-[#120E1C] border border-[#2B2040] rounded-xl p-4 flex flex-col items-center order-1 xl:order-2">
          <div className="w-full flex flex-wrap items-center justify-between gap-2 pb-3 mb-2 border-b border-[#251B38] text-xs text-[#B6A4CC]">
            <span>9 Centers · 64 Gates · 36 Channels · Strict 5-Base</span>
            <div className="flex items-center gap-3 text-[11px]">
              <span className="text-[#E8A4BD]">■ Design</span>
              <span className="text-[#C084FC]">■ Personality</span>
              <span className="text-[#34D399]">■ Live Transit</span>
            </div>
          </div>

          {profile && (
            <div className="w-full mb-2 flex flex-wrap items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg bg-[#181128] border border-[#2D2047] text-[11px]">
              <div className="flex items-center gap-1 overflow-x-auto no-scrollbar">
                {(['tropical', 'sidereal', 'draconic', 'heliocentric'] as ZodiacSystemKey[]).map((z) => (
                  <button
                    key={z}
                    type="button"
                    onClick={() => setActiveZodiac(z)}
                    className={`min-h-[36px] md:min-h-0 px-2.5 py-1.5 md:py-0.5 rounded-lg md:rounded capitalize text-xs md:text-[11px] font-medium whitespace-nowrap ${
                      activeZodiac === z ? 'bg-[#7B2CBF] text-white' : 'text-[#A592BA] hover:text-white'
                    }`}
                  >
                    {z === 'heliocentric' ? 'Helio' : z}
                  </button>
                ))}
              </div>
              <span className="font-mono text-[#E0AAFF]">
                {(() => {
                  const list =
                    activeZodiac === 'heliocentric'
                      ? profile.astrology.heliocentric?.positions ?? []
                      : profile.astrology[activeZodiac].positions;
                  const anchor = list.find((p) => p.planet === (activeZodiac === 'heliocentric' ? 'Earth' : 'Sun'));
                  return anchor ? `${anchor.planet}: ${anchor.sign} ${anchor.degree.toFixed(1)}°` : '4-Zodiac Active';
                })()}
              </span>
            </div>
          )}

          <div className="w-full max-w-[520px]">
            <svg
              viewBox="0 0 520 660"
              className="w-full h-auto select-none"
              role="img"
              aria-label="Interactive Human Design BodyGraph with nine centers, 64 gates, and 36 channels"
            >
              <defs>
                <radialGradient id="amBgGlow" cx="50%" cy="48%" r="52%">
                  <stop offset="0%" stopColor="#3B1E5C" stopOpacity="0.34" />
                  <stop offset="100%" stopColor="#0B0812" stopOpacity="0" />
                </radialGradient>
              </defs>

              <rect x="0" y="0" width="520" height="660" fill="url(#amBgGlow)" rx="16" />

              {/* Subtle Aura Silhouette */}
              <path
                d="M260 18 C312 18 332 62 320 112 C314 142 336 184 374 226 C440 296 474 398 468 518 C464 590 420 644 260 644 C100 644 56 590 52 518 C46 398 80 296 146 226 C184 184 206 142 200 112 C188 62 208 18 260 18 Z"
                fill="none"
                stroke="#2E2244"
                strokeWidth="1.25"
                strokeDasharray="4 4"
              />

              {/* 36 Established Channels */}
              <g>{ALL_36_CHANNELS.map(renderChannelLine)}</g>

              {/* 9 Geometrically Arranged Centers */}
              {Object.values(CENTER_SHAPES).map((center) => {
                const isDefined = definedCenters.has(center.name);
                const isSelected = selectedCenter === center.name;
                return (
                  <g
                    key={center.name}
                    className="cursor-pointer transition-opacity"
                    onClick={() => {
                      setSelectedCenter(center.name);
                    }}
                  >
                    <g
                      fill={isDefined ? '#3B2158' : '#130E20'}
                      stroke={isSelected ? '#E0AAFF' : isDefined ? '#C88FB8' : '#433261'}
                      strokeWidth={isSelected ? 2.6 : isDefined ? 2 : 1.4}
                    >
                      {renderCenterPolygon(center.cx, center.cy, center.shape)}
                    </g>
                    <text
                      x={center.cx}
                      y={center.cy + 3}
                      textAnchor="middle"
                      fontSize="9.5"
                      fontWeight="600"
                      fill={isDefined ? '#F5EFFC' : '#8E79AA'}
                      style={{ pointerEvents: 'none' }}
                    >
                      {center.label}
                    </text>
                  </g>
                );
              })}

              {/* 64 Clickable Gates */}
              {Object.entries(GATE_COORDS).map(([gateStr, [gx, gy]]) => {
                const gate = Number(gateStr);
                const prov = provenance[gate];
                const isTransit = showTransitOverlay && transitGateMap.has(gate);
                const isSelected = activeGateToInspect === gate;
                const fill =
                  prov === 3
                    ? '#7B2CBF'
                    : prov === 2
                    ? '#5B21B6'
                    : prov === 1
                    ? '#8B3A62'
                    : isTransit
                    ? '#065F46'
                    : '#161024';
                const stroke = isSelected
                  ? '#F3EEF9'
                  : isTransit && prov
                  ? '#34D399'
                  : getGateStroke(gate);
                return (
                  <g
                    key={gate}
                    className="cursor-pointer"
                    onClick={() => {
                      setSelectedGate(gate);
                      setSelectedCenter(null);
                    }}
                  >
                    <circle
                      cx={gx}
                      cy={gy}
                      r={isSelected ? 10.5 : 8.5}
                      fill={fill}
                      stroke={stroke}
                      strokeWidth={isSelected ? 2 : isTransit || prov ? 1.5 : 0.9}
                    />
                    <text
                      x={gx}
                      y={gy + 3}
                      textAnchor="middle"
                      fontSize="8"
                      fontWeight={prov || isTransit ? '700' : '500'}
                      fontFamily="JetBrains Mono, monospace"
                      fill={prov || isTransit ? '#F7F3FC' : '#8C78A8'}
                      style={{ pointerEvents: 'none' }}
                    >
                      {gate}
                    </text>
                  </g>
                );
              })}
            </svg>
          </div>

          {profile && (
            <div className="w-full mt-3 pt-3 border-t border-[#251B38] grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
              <div>
                <div className="text-[#8E79AA]">Strategy</div>
                <div className="font-medium text-[#F3EEF9] mt-0.5">{profile.humanDesign.strategy}</div>
              </div>
              <div>
                <div className="text-[#8E79AA]">Incarnation Cross</div>
                <div className="font-mono tabular-nums text-[#E0AAFF] mt-0.5">
                  {profile.humanDesign.incarnationCross.label}
                </div>
              </div>
              <div>
                <div className="text-[#8E79AA]">Active Channels</div>
                <div className="font-mono tabular-nums text-[#F3EEF9] mt-0.5">
                  {profile.humanDesign.channels.length} defined
                </div>
              </div>
              <div>
                <div className="text-[#8E79AA]">Centers Defined</div>
                <div className="font-mono tabular-nums text-[#F3EEF9] mt-0.5">
                  {definedCenters.size} / 9
                </div>
              </div>
            </div>
          )}
        </section>

        {/* Personality Column & Interactive Inspector */}
        <section className="xl:col-span-3 space-y-4 order-3">
          <div className="bg-[#120E1C] border border-[#2B2040] rounded-xl p-3.5 space-y-2">
            <div className="flex items-center justify-between pb-2 border-b border-[#2B2040]">
              <div>
                <h2 className="text-xs font-semibold text-[#D8B4FE]">Personality (Conscious)</h2>
                <div className="text-[11px] text-[#8E79AA]">Birth epoch · 13 planetary positions</div>
              </div>
              <span className="text-[11px] font-mono text-[#A855F7]">UV</span>
            </div>

            <div className="divide-y divide-[#221933]">
              {(profile?.humanDesign.personality ?? []).length > 0 ? (
                profile!.humanDesign.personality.map((act) => (
                  <button
                    key={`p-${act.planet}`}
                    type="button"
                    onClick={() => {
                      setSelectedGate(act.gate);
                      setSelectedCenter(null);
                    }}
                    className={`w-full min-h-[42px] md:min-h-0 flex items-center justify-between py-2 md:py-1.5 px-2.5 md:px-2 rounded-lg text-left transition-colors ${
                      activeGateToInspect === act.gate
                        ? 'bg-[#2C1A38] text-[#F3EEF9]'
                        : 'hover:bg-[#1B1429] text-[#D8CBE9]'
                    }`}
                  >
                    <span className="text-sm md:text-xs truncate">{act.planet}</span>
                    <span className="font-mono tabular-nums text-sm md:text-xs text-[#D8B4FE]">
                      {act.gate}.{act.line}
                      <span className="text-xs md:text-[10px] text-[#9A84B8] ml-1.5">
                        C{act.color}·T{act.tone}·B{act.base}
                      </span>
                    </span>
                  </button>
                ))
              ) : (
                <div className="py-6 text-center text-xs text-[#8E79AA]">
                  Personality activations appear once birth data is registered.
                </div>
              )}
            </div>
          </div>

          {/* Interactive Gate / Center Inspector */}
          <div className="bg-[#120E1C] border border-[#2B2040] rounded-xl p-4 space-y-3">
            {selectedCenter ? (
              (() => {
                const centerMeta = getCenterGuidance(CENTER_SHAPES[selectedCenter]?.label ?? selectedCenter);
                const isDef = definedCenters.has(selectedCenter);
                return (
                  <>
                    <div className="flex items-center justify-between">
                      <h3 className="text-base font-semibold text-[#F3EEF9]">
                        {CENTER_SHAPES[selectedCenter]?.label} Center
                      </h3>
                      <span
                        className={`text-xs font-semibold ${
                          isDef ? 'text-[#34D399]' : 'text-[#C88FB8]'
                        }`}
                      >
                        {isDef ? 'Defined (Consistent Strength)' : 'Undefined (Wisdom Center)'}
                      </span>
                    </div>
                    <p className="text-xs text-[#D6C7EA] leading-relaxed">
                      <strong className="text-[#E0AAFF]">{centerMeta.domain}:</strong>{' '}
                      {CENTER_SHAPES[selectedCenter]?.role}
                    </p>
                    <div className="p-3 rounded-xl bg-[#171128] border border-[#332450] text-xs space-y-1.5">
                      <div className="font-semibold text-[#6EE7B7]">
                        {isDef ? 'Your Defined Gift' : 'Your Open Center Cultivation Lesson'}
                      </div>
                      <p className="text-[#E2D6F2] leading-relaxed">
                        {isDef ? centerMeta.definedGift : centerMeta.undefinedLesson}
                      </p>
                    </div>
                    <div className="text-xs text-[#8E79AA]">
                      Gates in center:{' '}
                      <span className="font-mono text-[#E0AAFF]">
                        {CENTER_SHAPES[selectedCenter]?.gates.join(', ')}
                      </span>
                    </div>
                  </>
                );
              })()
            ) : (
              <>
                <div className="flex items-center justify-between">
                  <h3 className="text-base font-semibold text-[#F3EEF9]">
                    Gate {activeGateToInspect} · {getGateCultivationNote(activeGateToInspect).name}
                  </h3>
                  <span className="text-xs font-mono text-[#C88FB8]">
                    {provenance[activeGateToInspect] === 3
                      ? 'Design + Personality'
                      : provenance[activeGateToInspect] === 2
                      ? 'Personality'
                      : provenance[activeGateToInspect] === 1
                      ? 'Design'
                      : 'Dormant Natal'}
                  </span>
                </div>

                {inspectedActivations.length > 0 ? (
                  <div className="space-y-2">
                    {inspectedActivations.map((act, idx) => (
                      <div
                        key={`${act.side}-${act.planet}-${idx}`}
                        className="p-2.5 rounded-lg bg-[#1A1428] border border-[#31244A] space-y-1 text-xs"
                      >
                        <div className="flex items-center justify-between">
                          <span className="font-semibold text-[#F3EEF9]">
                            {act.side} {act.planet}
                          </span>
                          <span className="font-mono tabular-nums text-[#E0AAFF]">
                            {act.gate}.{act.line} · C{act.color} T{act.tone} B{act.base}
                          </span>
                        </div>
                        <div className="text-[#C88FB8]">
                          {act.hexagramName} · {act.lineArchetype}
                        </div>
                        <div className="font-mono text-[11px] text-[#9A84B8]">
                          {act.zodiacSign} {act.signDegree}°{String(act.minute).padStart(2, '0')}′
                          {String(act.second).padStart(2, '0')}″.{String(act.arcSubdivision).padStart(2, '0')} ·
                          H{act.house12}/12 · H{act.house8}/8 · Base {act.base}/5
                        </div>
                        <div className="text-[10px] text-[#B6A4CC] pt-1 border-t border-[#291E40]">
                          <span className="text-[#34D399]">Harmony: {act.line}↔{act.line}</span>
                          {' · '}
                          <span className="text-[#C88FB8]">
                            Resonance: {act.line}↔{act.line <= 3 ? act.line + 3 : act.line - 3}
                          </span>
                          {' (context-dependent)'}
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="text-xs text-[#9A84B8]">
                    Gate {activeGateToInspect} is not activated in your natal chart.
                  </div>
                )}

                {inspectedTransits.length > 0 && (
                  <div className="p-2.5 rounded-lg bg-[#064E3B]/35 border border-[#34D399]/40 text-xs space-y-1">
                    <div className="font-semibold text-[#A7F3D0] flex items-center gap-1.5">
                      <Radio className="w-3.5 h-3.5" />
                      Active Live Transit
                    </div>
                    {inspectedTransits.map((t, i) => (
                      <div key={i} className="text-[#D1FAE5] font-mono text-[11px]">
                        Transiting {t.planet} in {t.gate}.{t.line} (Base {t.base}/5)
                      </div>
                    ))}
                  </div>
                )}

                <div className="pt-2 border-t border-[#251B38] space-y-1">
                  <div className="text-[11px] text-[#8E79AA] flex items-center gap-1.5">
                    <Layers className="w-3.5 h-3.5" />
                    Harmonic Channels ({inspectedChannels.length})
                  </div>
                  {inspectedChannels.map((ch) => {
                    const partner = ch.a === activeGateToInspect ? ch.b : ch.a;
                    const partnerActive = Boolean(provenance[partner]);
                    const chGuide = getChannelGuidance(ch.a, ch.b);
                    return (
                      <button
                        key={`${ch.a}-${ch.b}`}
                        type="button"
                        onClick={() => setSelectedGate(partner)}
                        className="w-full p-2 rounded-lg hover:bg-[#1A1428] border border-transparent hover:border-[#31234C] text-left space-y-1"
                      >
                        <div className="flex items-center justify-between text-xs">
                          <span className="font-mono text-[#D8B4FE]">
                            {ch.a}-{ch.b} · {chGuide?.name ?? `${ch.centerA} ↔ ${ch.centerB}`}
                          </span>
                          <span className={partnerActive ? 'text-[#34D399]' : 'text-[#8E79AA]'}>
                            Gate {partner} {partnerActive ? 'Defined' : 'Open'}
                          </span>
                        </div>
                        {chGuide && (
                          <p className="text-[11px] text-[#B6A4CC] leading-relaxed">
                            <span className="text-[#E0AAFF] font-medium">{chGuide.emergentCapability}:</span>{' '}
                            {chGuide.emergentDescription}
                          </p>
                        )}
                      </button>
                    );
                  })}
                </div>

                {/* Navigable Positional Resource & Application Portal */}
                {onQuickOpenApp && (
                  <div className="pt-2.5 border-t border-[#251B38] space-y-2">
                    <div className="text-[11px] font-semibold text-[#34D399] flex items-center justify-between">
                      <span>Gate {activeGateToInspect} Access Portal</span>
                      <span className="text-[10px] text-[#9A84B8]">Shared Computer</span>
                    </div>
                    {(() => {
                      const gateApps = appsAvailability.filter(
                        (a) =>
                          (Array.isArray(a.linkedGates) && a.linkedGates.includes(activeGateToInspect)) ||
                          (a.activeRelationships ?? []).some(
                            (r) => r.natalGate === activeGateToInspect || r.transitGate === activeGateToInspect
                          )
                      );
                      return (
                        <div className="space-y-1.5">
                          {gateApps.length > 0 ? (
                            gateApps.slice(0, 4).map((ga) => (
                              <button
                                key={ga.appId}
                                type="button"
                                onClick={() => onQuickOpenApp(ga.appId)}
                                className="w-full flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg bg-[#161028] hover:bg-[#23193E] border border-[#352659] text-left text-xs"
                              >
                                <span className="text-[#F3EEF9] truncate">{ga.name}</span>
                                <span className="text-[10px] text-[#34D399] shrink-0">Open →</span>
                              </button>
                            ))
                          ) : (
                            <p className="text-[11px] text-[#9A84B8]">
                              No specialized tool bound to Gate {activeGateToInspect} yet — construct one in Studio or explore peers in Resonance Network.
                            </p>
                          )}
                          <div className="grid grid-cols-2 gap-2 pt-1">
                            <button
                              type="button"
                              onClick={() => onQuickOpenApp('app-resonance-network')}
                              className="min-h-[42px] md:min-h-0 px-3 py-2 md:py-1.5 rounded-xl md:rounded-lg bg-[#1B132C] hover:bg-[#271C40] border border-[#352554] text-xs font-medium text-[#DFC8F7]"
                            >
                              Mesh &amp; Peers →
                            </button>
                            <button
                              type="button"
                              onClick={() => onQuickOpenApp('app-youniverse-browser')}
                              className="min-h-[42px] md:min-h-0 px-3 py-2 md:py-1.5 rounded-xl md:rounded-lg bg-[#1B132C] hover:bg-[#271C40] border border-[#352554] text-xs font-medium text-[#6EE7B7]"
                            >
                              Construct Tool →
                            </button>
                          </div>
                        </div>
                      );
                    })()}
                  </div>
                )}

                {onSendGateToNotebook && (
                  <button
                    type="button"
                    onClick={() =>
                      onSendGateToNotebook(
                        activeGateToInspect,
                        `Inspected Gate ${activeGateToInspect} from BodyGraph (${
                          inspectedActivations[0]?.hexagramName ?? `Gate ${activeGateToInspect}`
                        }).`
                      )
                    }
                    className="w-full min-h-[44px] mt-2 inline-flex items-center justify-center gap-1.5 px-3 py-2.5 text-sm md:text-xs font-semibold rounded-xl md:rounded-lg bg-[#211833] hover:bg-[#31234B] border border-[#453268] text-[#E0AAFF]"
                  >
                    <Sparkles className="w-4 h-4 md:w-3.5 md:h-3.5" />
                    Record Gate {activeGateToInspect} in Notebook
                  </button>
                )}
              </>
            )}
          </div>
        </section>
      </div>
    </div>
  );
}
