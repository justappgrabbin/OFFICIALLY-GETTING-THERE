import React, { useCallback, useEffect, useState } from 'react';
import { Compass, Layers, Orbit, RefreshCw, Sparkles } from 'lucide-react';
import { authFetch } from '../lib/firebase.ts';
import type { PhaseSpaceNode } from '../types/runtime.ts';

const ZODIAC_NAMES = [
  'Aries', 'Taurus', 'Gemini', 'Cancer', 'Leo', 'Virgo',
  'Libra', 'Scorpio', 'Sagittarius', 'Capricorn', 'Aquarius', 'Pisces',
];

const PLANET_NAMES = [
  'Sun', 'Earth', 'Moon', 'North Node', 'South Node', 'Mercury',
  'Venus', 'Mars', 'Jupiter', 'Saturn', 'Uranus', 'Neptune', 'Pluto',
];

interface GasResolvedResult {
  gasAddress: {
    authorityMode:
      | 'creator-authoritative'
      | 'execution-derived'
      | 'semantic-placement'
      | 'unresolved-candidate';
    contentSha256?: string;
    provenanceDigestSha256?: string;
    canonicalKey: string | null;
    grammar12SlotSentence: string | null;
    lazyBigInt12House: string | null;
    lazyBigInt8House: string | null;
    unresolvedReason?: string;
    provenanceNote?: string;
    epistemicNotice?: string;
    address: {
      planetary: number;
      wheelSide: 'Design' | 'Personality';
      dimension: string;
      gate: number;
      line: number;
      color: number;
      tone: number;
      base: number;
      degree: {
        band: number;
        subdivision: number;
        signDegree0To29: number;
        structure: string;
      };
      minute: number;
      second: number;
      arcAxis: {
        arcUnit: number;
        axis: string;
      };
      zodiac: number;
      house: number;
      houseSideMode: '12-house' | '8-house';
    } | null;
  };
}

interface IndiverseAppProps {
  ownerIdentity: string;
  houseSideMode: '12-house' | '8-house';
  onSendAddressToNotebook?: (title: string, gasKey: string, sentence: string) => void;
}

export function IndiverseApp({
  ownerIdentity,
  houseSideMode,
  onSendAddressToNotebook,
}: IndiverseAppProps) {
  const [spaces, setSpaces] = useState<PhaseSpaceNode[]>([]);
  const [activeSpaceId, setActiveSpaceId] = useState<string>('sst-root');
  const [parentTrail, setParentTrail] = useState<string[]>([]);
  const [entering, setEntering] = useState<string | null>(null);

  // Strict 5-Base Generative Address Workbench
  const [artifactName, setArtifactName] = useState('Resonance Field Note');
  const [artifactContent, setArtifactContent] = useState(
    'Exploring nested phase-space continuity across five dimensions.'
  );
  const [localHouseMode, setLocalHouseMode] = useState<'12-house' | '8-house'>(houseSideMode);
  const [resolutionMode, setResolutionMode] = useState<'execution-probe' | 'auto' | 'creator-authoritative'>('execution-probe');
  const [creatorGate, setCreatorGate] = useState('41');
  const [creatorLine, setCreatorLine] = useState('1');
  const [creatorBase, setCreatorBase] = useState('1');
  const [gasResult, setGasResult] = useState<GasResolvedResult | null>(null);
  const [resolvingGas, setResolvingGas] = useState(false);

  const loadPhaseSpaces = useCallback(async () => {
    const res = await authFetch('/api/runtime/phase-spaces');
    if (res.ok) {
      const data = (await res.json()) as {
        spaces?: PhaseSpaceNode[];
        activeSpaceId?: string;
      };
      const list = data.spaces ?? [];
      setSpaces(list);
      const nextActive = data.activeSpaceId ?? list[0]?.id ?? 'sst-root';
      setActiveSpaceId(nextActive);

      // Compute lineage breadcrumb trail
      const byId = new Map(list.map((s) => [s.id, s]));
      const trail: string[] = [];
      let cur = byId.get(nextActive);
      while (cur) {
        trail.unshift(cur.name);
        cur = cur.parentSpaceId ? byId.get(cur.parentSpaceId) : undefined;
      }
      setParentTrail(trail);
    }
  }, []);

  const resolveGas = useCallback(async () => {
    setResolvingGas(true);
    try {
      const payload: Record<string, unknown> = {
        name: artifactName.trim() || 'automind-artifact',
        content: artifactContent,
        houseSideMode: localHouseMode,
        mode: resolutionMode,
      };
      if (resolutionMode === 'creator-authoritative') {
        payload.authoritativeOverride = {
          gate: Math.min(64, Math.max(1, Number(creatorGate) || 1)),
          line: Math.min(6, Math.max(1, Number(creatorLine) || 1)),
          base: Math.min(5, Math.max(1, Number(creatorBase) || 1)),
        };
      }
      const res = await authFetch('/api/runtime/gas/resolve', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      if (res.ok) {
        const data = (await res.json()) as GasResolvedResult;
        setGasResult(data);
      }
    } finally {
      setResolvingGas(false);
    }
  }, [artifactContent, artifactName, creatorBase, creatorGate, creatorLine, localHouseMode, resolutionMode]);

  useEffect(() => {
    void loadPhaseSpaces();
    void resolveGas();
  }, [loadPhaseSpaces, resolveGas]);

  const handleEnterSpace = async (spaceId: string) => {
    setEntering(spaceId);
    try {
      const res = await authFetch('/api/runtime/phase-spaces/enter', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          spaceId,
          ownerIdentity,
          stepNote: `Entered ${spaceId} from Indiverse Explorer`,
        }),
      });
      if (res.ok) {
        await loadPhaseSpaces();
      }
    } finally {
      setEntering(null);
    }
  };

  const resolvedAddr = gasResult?.gasAddress?.address;

  return (
    <div className="flex flex-col h-full bg-[#0E0A17] text-[#F4EEFA]">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-3.5 border-b border-[#2E2146] bg-[#140E21]">
        <div>
          <div className="flex items-center gap-2">
            <Orbit className="w-4 h-4 text-[#C084FC]" />
            <h2 className="text-base font-semibold tracking-tight text-[#F7F1FC]">
              Indiverse · Semantic SpaceTime
            </h2>
          </div>
          <p className="text-xs text-[#A592BA]">
            Nested phase spaces preserving enclosing identity &amp; strict 5-Base Generative Address coordinates
          </p>
        </div>
        <button
          type="button"
          onClick={() => void loadPhaseSpaces()}
          className="p-1.5 rounded-lg bg-[#1D1430] hover:bg-[#2A1D43] text-[#C8B4DC] border border-[#332450]"
        >
          <RefreshCw className="w-3.5 h-3.5" />
        </button>
      </div>

      <div className="flex-1 overflow-y-auto p-5 grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Left: Visual Nested SpaceTime Map */}
        <div className="lg:col-span-7 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-sm font-semibold text-[#EFE5FA]">Nested Semantic Phase Spaces</h3>
            <span className="text-xs text-[#34D399]">
              Active path: {parentTrail.length > 0 ? parentTrail.join(' → ') : activeSpaceId}
            </span>
          </div>

          {/* Concentric SVG Semantic SpaceTime orbital diagram */}
          <div className="p-4 rounded-xl bg-[#130D20] border border-[#2E2147]">
            <svg viewBox="0 0 540 240" className="w-full h-56">
              <defs>
                <radialGradient id="sstGlow" cx="50%" cy="50%" r="50%">
                  <stop offset="0%" stopColor="#9333EA" stopOpacity="0.32" />
                  <stop offset="65%" stopColor="#3B1D5E" stopOpacity="0.14" />
                  <stop offset="100%" stopColor="#0E0A17" stopOpacity="0" />
                </radialGradient>
              </defs>
              <rect width="540" height="240" fill="url(#sstGlow)" rx="12" />
              {[98, 72, 46, 22].map((r, i) => (
                <ellipse
                  key={r}
                  cx="270"
                  cy="120"
                  rx={r * 2.25}
                  ry={r}
                  fill="none"
                  stroke={i === 0 ? '#5B3A8A' : '#3B275C'}
                  strokeWidth="1.2"
                  strokeDasharray={i % 2 === 1 ? '4 4' : undefined}
                />
              ))}
              {spaces.map((sp, idx) => {
                const isRoot = !sp.parentSpaceId;
                const nonRootIndex = idx;
                const angle = (nonRootIndex / Math.max(spaces.length, 1)) * Math.PI * 2 - Math.PI / 2;
                const cx = isRoot ? 270 : 270 + Math.cos(angle) * 165;
                const cy = isRoot ? 120 : 120 + Math.sin(angle) * 76;
                const isActive = sp.id === activeSpaceId;
                return (
                  <g
                    key={sp.id}
                    onClick={() => void handleEnterSpace(sp.id)}
                    className="cursor-pointer"
                  >
                    {!isRoot && (
                      <line
                        x1={270}
                        y1={120}
                        x2={cx}
                        y2={cy}
                        stroke={isActive ? '#34D399' : '#4C3375'}
                        strokeWidth={isActive ? 1.8 : 1}
                        strokeOpacity={0.7}
                      />
                    )}
                    <circle
                      cx={cx}
                      cy={cy}
                      r={isRoot ? 18 : isActive ? 14 : 10}
                      fill={isActive ? '#12382F' : '#23163B'}
                      stroke={isActive ? '#34D399' : '#C084FC'}
                      strokeWidth={isActive ? 2.2 : 1.4}
                    />
                    <text
                      x={cx}
                      y={cy + (isRoot ? 32 : 24)}
                      textAnchor="middle"
                      fill={isActive ? '#6EE7B7' : '#DFC8F7'}
                      fontSize="10"
                      fontWeight={isActive ? 600 : 400}
                    >
                      {(sp.name ?? sp.id ?? 'Space').slice(0, 22)}
                    </text>
                  </g>
                );
              })}
            </svg>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {spaces.map((sp) => {
              const isActive = sp.id === activeSpaceId;
              return (
                <div
                  key={sp.id}
                  className={`p-3.5 rounded-xl border transition-colors space-y-2 ${
                    isActive
                      ? 'bg-[#19122B] border-[#34D399]/70'
                      : 'bg-[#150F24] border-[#2C1F45]'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="text-sm font-semibold text-[#F6EFFC]">{sp.name}</p>
                      <p className="text-[11px] text-[#C88FB8]">
                        {sp.enclosingContext.outerDimension} × {sp.enclosingContext.innerDimension} · Stage{' '}
                        {sp.currentPosition.stage}
                      </p>
                    </div>
                    {isActive && (
                      <span className="px-2 py-0.5 rounded text-[10px] font-medium bg-[#12332B] text-[#34D399] border border-[#2A6353]">
                        Active
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-[#B5A0CB] leading-relaxed">
                    Tick {sp.currentPosition.tick} · Preserves {sp.enclosingContext.preservedInvariants.length} enclosing invariant(s)
                  </p>
                  <div className="flex items-center justify-between pt-1 text-[11px] text-[#9480AD]">
                    <span>Identity preserved</span>
                    <button
                      type="button"
                      disabled={entering === sp.id}
                      onClick={() => void handleEnterSpace(sp.id)}
                      className="px-2.5 py-1 rounded-md bg-[#26193E] hover:bg-[#342254] text-[#E8D5FA] border border-[#442F6B]"
                    >
                      {entering === sp.id ? 'Entering...' : 'Enter Space'}
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Right: Strict 5-Base Generative Address Workbench */}
        <div className="lg:col-span-5 space-y-4">
          <div className="p-5 rounded-xl bg-[#161026] border border-[#32234E] space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Compass className="w-4 h-4 text-[#C88FB8]" />
                <h3 className="text-sm font-semibold text-[#F6EFFC]">5-Base Generative Address</h3>
              </div>
              <span className="text-[11px] px-2 py-0.5 rounded bg-[#23173A] text-[#34D399] border border-[#2F594D]">
                Strict 5-Base
              </span>
            </div>

            <div className="space-y-2.5">
              <label className="block space-y-1 text-xs">
                <span className="text-[#C8B4DC]">Concept or Artifact Title</span>
                <input
                  type="text"
                  value={artifactName}
                  onChange={(e) => setArtifactName(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg bg-[#0F0A1A] border border-[#31224D] text-[#F4EEFA]"
                />
              </label>
              <label className="block space-y-1 text-xs">
                <span className="text-[#C8B4DC]">Semantic Content</span>
                <textarea
                  rows={2}
                  value={artifactContent}
                  onChange={(e) => setArtifactContent(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg bg-[#0F0A1A] border border-[#31224D] text-[#F4EEFA]"
                />
              </label>

              <div className="flex flex-wrap items-center gap-1 bg-[#0F0A1A] p-1 rounded-lg border border-[#2E2147]">
                {(
                  [
                    { id: 'execution-probe', label: 'Execution Probe' },
                    { id: 'auto', label: 'Unanchored Check' },
                    { id: 'creator-authoritative', label: 'Creator Anchor' },
                  ] as const
                ).map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setResolutionMode(opt.id)}
                    className={`flex-1 px-2 py-1 rounded text-[11px] font-medium transition-colors ${
                      resolutionMode === opt.id ? 'bg-[#312050] text-[#F7F1FC]' : 'text-[#A592BA]'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>

              {resolutionMode === 'creator-authoritative' && (
                <div className="grid grid-cols-3 gap-2 text-xs">
                  <label className="space-y-1">
                    <span className="text-[10px] text-[#A592BA]">Gate (1–64)</span>
                    <input
                      type="number"
                      min={1}
                      max={64}
                      value={creatorGate}
                      onChange={(e) => setCreatorGate(e.target.value)}
                      className="w-full px-2.5 py-1.5 rounded-lg bg-[#0F0A1A] border border-[#31224D] text-[#F4EEFA]"
                    />
                  </label>
                  <label className="space-y-1">
                    <span className="text-[10px] text-[#A592BA]">Line (1–6)</span>
                    <input
                      type="number"
                      min={1}
                      max={6}
                      value={creatorLine}
                      onChange={(e) => setCreatorLine(e.target.value)}
                      className="w-full px-2.5 py-1.5 rounded-lg bg-[#0F0A1A] border border-[#31224D] text-[#F4EEFA]"
                    />
                  </label>
                  <label className="space-y-1">
                    <span className="text-[10px] text-[#A592BA]">Base (1–5)</span>
                    <input
                      type="number"
                      min={1}
                      max={5}
                      value={creatorBase}
                      onChange={(e) => setCreatorBase(e.target.value)}
                      className="w-full px-2.5 py-1.5 rounded-lg bg-[#0F0A1A] border border-[#31224D] text-[#F4EEFA]"
                    />
                  </label>
                </div>
              )}

              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-1 bg-[#0F0A1A] p-1 rounded-lg border border-[#2E2147]">
                  {(['12-house', '8-house'] as const).map((mode) => (
                    <button
                      key={mode}
                      type="button"
                      onClick={() => setLocalHouseMode(mode)}
                      className={`px-2.5 py-1 rounded text-xs font-medium ${
                        localHouseMode === mode ? 'bg-[#7B2CBF] text-white' : 'text-[#A592BA]'
                      }`}
                    >
                      {mode === '12-house' ? '12 Houses' : '8 Houses'}
                    </button>
                  ))}
                </div>
                <button
                  type="button"
                  onClick={() => void resolveGas()}
                  disabled={resolvingGas}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium bg-[#7B2CBF] hover:bg-[#9333EA] text-white"
                >
                  <Sparkles className="w-3.5 h-3.5" />
                  Resolve Coordinate
                </button>
              </div>
            </div>

            {gasResult?.gasAddress && (
              <div className="space-y-3 pt-2 border-t border-[#2B1F43]">
                <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
                  <span className="px-2 py-0.5 rounded bg-[#23173A] text-[#E0AAFF] border border-[#442F6B] font-medium">
                    {gasResult.gasAddress.authorityMode === 'creator-authoritative'
                      ? 'Creator-Authoritative'
                      : gasResult.gasAddress.authorityMode === 'execution-derived'
                      ? 'Execution-Derived Coordinate'
                      : gasResult.gasAddress.authorityMode === 'semantic-placement'
                      ? 'Semantic Placement'
                      : 'Unresolved Candidate'}
                  </span>
                  <span className="font-mono text-[#9E8AB5]">
                    SHA-256: {(gasResult.gasAddress.contentSha256 ?? gasResult.gasAddress.provenanceDigestSha256 ?? 'unavailable').slice(0, 12)}
                  </span>
                </div>

                {!resolvedAddr ? (
                  <div className="p-3.5 rounded-lg bg-[#1A122B] border border-[#472F6F] space-y-1.5 text-xs">
                    <p className="font-medium text-[#F5EEFC]">
                      Placement intentionally held unresolved (no hash-fabricated semantic address)
                    </p>
                    <p className="text-[#B5A0CB] leading-relaxed">
                      {gasResult.gasAddress.unresolvedReason ?? gasResult.gasAddress.provenanceNote ?? gasResult.gasAddress.epistemicNotice}
                    </p>
                  </div>
                ) : (
                  <>
                    <div className="p-3 rounded-lg bg-[#100B1C] border border-[#332450] space-y-1.5">
                      <p className="text-[11px] uppercase tracking-wider text-[#A592BA]">
                        12-Slot Generative Grammar Reading
                      </p>
                      <p className="text-xs text-[#EFE5FA] leading-relaxed">
                        {gasResult.gasAddress.grammar12SlotSentence}
                      </p>
                    </div>

                    <div className="grid grid-cols-2 gap-2 text-xs">
                      <div className="p-2.5 rounded-lg bg-[#110C1E] border border-[#291D3F]">
                        <p className="text-[10px] text-[#9E8AB5]">Dimension</p>
                        <p className="font-medium text-[#F4EEFA]">{resolvedAddr.dimension}</p>
                      </div>
                      <div className="p-2.5 rounded-lg bg-[#110C1E] border border-[#291D3F]">
                        <p className="text-[10px] text-[#9E8AB5]">Planetary Slot (13×2)</p>
                        <p className="font-medium text-[#F4EEFA]">
                          {resolvedAddr.wheelSide} {PLANET_NAMES[resolvedAddr.planetary - 1] ?? `Planet ${resolvedAddr.planetary}`}
                        </p>
                      </div>
                      <div className="p-2.5 rounded-lg bg-[#110C1E] border border-[#291D3F]">
                        <p className="text-[10px] text-[#9E8AB5]">Zodiac Coordinate</p>
                        <p className="font-medium text-[#E8D5FA] font-mono tabular-nums">
                          {ZODIAC_NAMES[resolvedAddr.zodiac - 1] ?? `Z${resolvedAddr.zodiac}`}{' '}
                          {resolvedAddr.degree.signDegree0To29}°
                          {String(resolvedAddr.minute).padStart(2, '0')}′
                          {String(resolvedAddr.second).padStart(2, '0')}″.
                          {String(resolvedAddr.arcAxis.arcUnit).padStart(2, '0')}
                        </p>
                      </div>
                      <div className="p-2.5 rounded-lg bg-[#110C1E] border border-[#291D3F]">
                        <p className="text-[10px] text-[#9E8AB5]">Gate · Line · Color · Tone · Base (1–5)</p>
                        <p className="font-medium text-[#34D399] font-mono tabular-nums">
                          G{resolvedAddr.gate}.L{resolvedAddr.line}.C{resolvedAddr.color}.T
                          {resolvedAddr.tone}.B{resolvedAddr.base}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center justify-between text-[11px] text-[#9E8AB5]">
                      <span>
                        House {resolvedAddr.house} ({resolvedAddr.houseSideMode}) · {resolvedAddr.arcAxis.axis} axis
                      </span>
                      {onSendAddressToNotebook && gasResult.gasAddress.canonicalKey && (
                        <button
                          type="button"
                          onClick={() =>
                            onSendAddressToNotebook(
                              `Address: ${artifactName}`,
                              gasResult.gasAddress.canonicalKey!,
                              gasResult.gasAddress.grammar12SlotSentence ?? ''
                            )
                          }
                          className="inline-flex items-center gap-1 text-[#C084FC] hover:text-[#E0AAFF]"
                        >
                          <Layers className="w-3 h-3" />
                          Save to Notebook
                        </button>
                      )}
                    </div>
                  </>
                )}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
