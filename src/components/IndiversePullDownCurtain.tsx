import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ChevronDown,
  ChevronUp,
  Compass,
  Eye,
  Pause,
  Play,
  Sparkles,
  X,
} from 'lucide-react';
import type { PersonalResonanceProfile } from '../types/automind.ts';
import type { BirthInput, ChartSystem } from '../lib/generativeReality/humanDesign.ts';
import {
  type AgentEntity,
  createInitialAgents,
  detectElectromagneticBridges,
} from '../lib/generativeReality/emergence.ts';
import {
  BIOMES,
  type BiomeConfig,
  type CameraPreset,
  HarmonicWorldScene,
  type ProjectedAgentOverlay,
} from '../lib/generativeReality/worldScene.ts';

interface IndiversePullDownCurtainProps {
  open: boolean;
  onClose: () => void;
  profile: PersonalResonanceProfile | null;
  activeAppTitle?: string | null;
  activeAppCount?: number;
  /** Gaming Computer interface: world always running, no Pull Up / close controls. */
  persistent?: boolean;
  /** Extra overlay rendered above the world (e.g. the shared app rail). */
  children?: React.ReactNode;
}

export function toGenerativeBirth(profile: PersonalResonanceProfile | null): BirthInput {
  if (!profile?.birthData?.date) {
    return {
      date: '1994-07-18',
      time: '10:42',
      location: 'Los Angeles',
      utcOffset: -7,
    };
  }
  return {
    date: profile.birthData.date,
    time: profile.birthData.time || '12:00',
    location: profile.birthData.birthplace || 'Local',
    utcOffset: Number(profile.birthData.timezoneOffset ?? 0) || 0,
  };
}

export function IndiversePullDownCurtain({
  open,
  onClose,
  profile,
  activeAppTitle,
  activeAppCount = 0,
  persistent = false,
  children,
}: IndiversePullDownCurtainProps) {
  const canvasMountRef = useRef<HTMLDivElement | null>(null);
  const worldRef = useRef<HarmonicWorldScene | null>(null);

  const [biomeIdx, setBiomeIdx] = useState<number>(0);
  const biome = BIOMES[biomeIdx % BIOMES.length];
  const [cameraPreset, setCameraPreset] = useState<CameraPreset>('overview');
  const [paused, setPaused] = useState(false);
  const [timeScale, setTimeScale] = useState<number>(1);
  const [activeLens, setActiveLens] = useState<ChartSystem>('tropical');
  const [dockCollapsed, setDockCollapsed] = useState(false);
  const [selectedAgentId, setSelectedAgentId] = useState<string>('twin-user');
  const [overlays, setOverlays] = useState<ProjectedAgentOverlay[]>([]);

  const agents = useMemo<AgentEntity[]>(() => {
    const birth = toGenerativeBirth(profile);
    const list = createInitialAgents(birth, profile?.name ? `${profile.name}'s Twin` : 'Your Twin');
    if (list[0] && activeAppTitle) {
      list[0] = {
        ...list[0],
        currentThought: `Coordinating ${activeAppTitle} · ${profile?.humanDesign.type ?? 'Active'} Strategy`,
      };
    }
    return list;
  }, [profile, activeAppTitle]);

  const bridges = useMemo(
    () => detectElectromagneticBridges(agents, activeLens),
    [agents, activeLens]
  );

  const selectedAgent = useMemo(
    () => agents.find((a) => a.id === selectedAgentId) ?? agents[0],
    [agents, selectedAgentId]
  );

  // Mount Three.js HarmonicWorldScene ONLY when curtain is open; dispose cleanly when pulled up
  useEffect(() => {
    if (!open) return;
    const mount = canvasMountRef.current;
    if (!mount) return;

    const world = new HarmonicWorldScene(mount, {
      onSelectAgent: (id) => {
        setSelectedAgentId(id);
      },
      onOverlaysUpdate: (items) => {
        setOverlays(items);
      },
    });
    world.buildProceduralWorld(1040 + biomeIdx);
    world.syncAgents(agents, bridges);
    world.setSelectedAgent(selectedAgentId);
    world.setCameraPreset(cameraPreset);
    world.setPaused(paused);
    world.setTimeScale(timeScale);
    worldRef.current = world;

    return () => {
      world.dispose();
      worldRef.current = null;
      setOverlays([]);
    };
  }, [open]);

  // Rebuild terrain only when biome changes
  useEffect(() => {
    if (!open || !worldRef.current) return;
    worldRef.current.buildProceduralWorld(1040 + biomeIdx);
  }, [open, biomeIdx]);

  // Sync agents & electromagnetic bridges dynamically
  useEffect(() => {
    if (!open || !worldRef.current) return;
    worldRef.current.syncAgents(agents, bridges);
  }, [open, agents, bridges]);

  useEffect(() => {
    worldRef.current?.setSelectedAgent(selectedAgentId);
  }, [selectedAgentId]);

  useEffect(() => {
    worldRef.current?.setCameraPreset(cameraPreset);
  }, [cameraPreset]);

  useEffect(() => {
    worldRef.current?.setPaused(paused);
  }, [paused]);

  useEffect(() => {
    worldRef.current?.setTimeScale(timeScale);
  }, [timeScale]);

  if (!open) return null;

  return (
    <div
      role="dialog"
      aria-label="Indiverse Generative Reality Agent Viewport"
      className="fixed inset-0 z-50 bg-[#0A0712] text-[#F4EEFA] flex flex-col overflow-hidden"
    >
      {/* Dedicated isolated WebGL canvas container (zero backdrop-blur over WebGL) */}
      <div ref={canvasMountRef} className="absolute inset-0 w-full h-full" />

      {/* Projected Agent Thought & State Badges */}
      <div className="pointer-events-none absolute inset-0 overflow-hidden">
        {overlays
          .filter((ov) => ov.visible)
          .map((ov) => (
            <button
              key={ov.id}
              type="button"
              onClick={() => setSelectedAgentId(ov.id)}
              style={{
                transform: `translate(${Math.round(ov.x)}px, ${Math.round(ov.y)}px) translate(-50%, -115%)`,
              }}
              className={`pointer-events-auto absolute top-0 left-0 px-2.5 py-1.5 rounded-xl border text-left max-w-[200px] transition-colors ${
                ov.isUserTwin
                  ? 'bg-[#170F29]/92 border-[#C084FC] text-[#F7F1FC]'
                  : 'bg-[#120D1F]/88 border-[#3E2D63] text-[#E3D6F5]'
              }`}
            >
              <div className="flex items-center justify-between gap-2 text-[11px] font-semibold">
                <span className="truncate">{ov.name}</span>
                <span className="text-[10px] text-[#6EE7B7] shrink-0">{ov.state}</span>
              </div>
              <div className="text-[10px] text-[#C8B4DC] line-clamp-2 leading-snug mt-0.5">
                {ov.thought}
              </div>
            </button>
          ))}
      </div>

      {/* Minimal Top Bar (solid rgba, never backdrop-blur over WebGL) */}
      <div className="relative z-10 flex items-center justify-between gap-2 px-3 sm:px-5 py-2.5 bg-[#120C20]/90 border-b border-[#342454]">
        <div className="flex items-center gap-2 min-w-0">
          <Sparkles className="w-4 h-4 text-[#C084FC] shrink-0" />
          <div className="min-w-0">
            <h2 className="text-sm font-semibold text-[#F7F1FC] truncate">
              {persistent ? 'Gaming Computer · Indiverse' : 'Indiverse · Generative Reality'}
            </h2>
            <p className="text-[11px] text-[#B8A4CF] truncate">
              {selectedAgent
                ? `${selectedAgent.name} (${selectedAgent.hd.charts[activeLens].auraType} · ${selectedAgent.state})`
                : 'Watching live agent field'}
              {activeAppCount > 0 ? ` · ${activeAppCount} app${activeAppCount === 1 ? '' : 's'} active` : ''}
            </p>
          </div>
        </div>

        {!persistent && (
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={onClose}
            className="min-h-[40px] inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-[#24173D] hover:bg-[#322056] border border-[#543988] text-xs font-semibold text-[#F7F1FC]"
          >
            <ChevronUp className="w-4 h-4" />
            <span>Pull Up</span>
          </button>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Indiverse view"
            className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-xl bg-[#1A122B] hover:bg-[#2B1D47] border border-[#3B2A5E] text-[#DFC8F7]"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
        )}
      </div>

      {children ? <div className="relative z-20">{children}</div> : null}

      {/* 100% Unobstructed Center 3D Viewport Spacer */}
      <div className="flex-1 pointer-events-none" />

      {/* Unified Collapsible Bottom Control Dock (Zero Side-Panel Clutter) */}
      <div className="relative z-10 flex flex-col items-center px-3 pb-3 pb-safe pointer-events-none">
        <button
          type="button"
          onClick={() => setDockCollapsed((v) => !v)}
          className="pointer-events-auto mb-1.5 inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-t-xl rounded-b-lg bg-[#140E24]/92 border border-[#45316E] text-xs font-medium text-[#E4D5F7]"
        >
          {dockCollapsed ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
          <span>{dockCollapsed ? 'Show Agent Controls' : 'Hide Controls'}</span>
        </button>

        {!dockCollapsed && (
          <div className="pointer-events-auto w-full max-w-4xl rounded-2xl bg-[#130D22]/94 border border-[#44306C] p-3 space-y-2.5 shadow-2xl">
            {/* Active Agent Thought & Bridges Summary */}
            {selectedAgent && (
              <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-[#2B1F44] text-xs">
                <div className="min-w-0 flex-1">
                  <span className="font-semibold text-[#E0AAFF]">{selectedAgent.name}:</span>{' '}
                  <span className="text-[#DCD0EE]">{selectedAgent.currentThought}</span>
                </div>
                <span className="font-mono text-[11px] text-[#6EE7B7] shrink-0">
                  {bridges.length} Electromagnetic Bridge{bridges.length === 1 ? '' : 's'}
                </span>
              </div>
            )}

            {/* Controls Row: Play/Speed · Camera · Biome · Lens */}
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setPaused((p) => !p)}
                  className="min-h-[38px] inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#7B2CBF] hover:bg-[#9333EA] text-xs font-semibold text-white"
                >
                  {paused ? <Play className="w-3.5 h-3.5" /> : <Pause className="w-3.5 h-3.5" />}
                  {paused ? 'Resume' : 'Pause'}
                </button>
                <button
                  type="button"
                  onClick={() => setTimeScale((s) => (s === 1 ? 2 : 1))}
                  className="min-h-[38px] px-2.5 py-1.5 rounded-xl bg-[#1D1533] border border-[#3B2A5E] text-xs font-mono text-[#DFC8F7]"
                >
                  {timeScale}×
                </button>
              </div>

              <div className="flex items-center gap-1 overflow-x-auto no-scrollbar">
                <Eye className="w-3.5 h-3.5 text-[#9E8AB5] mr-0.5 shrink-0" />
                {(['overview', 'follow', 'courtyard', 'amphitheater'] as CameraPreset[]).map(
                  (preset) => (
                    <button
                      key={preset}
                      type="button"
                      onClick={() => setCameraPreset(preset)}
                      className={`min-h-[36px] px-2.5 py-1 rounded-lg text-xs capitalize whitespace-nowrap ${
                        cameraPreset === preset
                          ? 'bg-[#2E1E52] border border-[#8E5AE0] text-white font-semibold'
                          : 'bg-[#19122B] border border-[#2F224A] text-[#B8A4CF]'
                      }`}
                    >
                      {preset === 'follow' ? 'Follow Twin' : preset}
                    </button>
                  )
                )}
              </div>

              <div className="flex items-center gap-1 overflow-x-auto no-scrollbar">
                <Compass className="w-3.5 h-3.5 text-[#9E8AB5] mr-0.5 shrink-0" />
                {BIOMES.map((b, idx) => (
                  <button
                    key={b.id}
                    type="button"
                    onClick={() => setBiomeIdx(idx)}
                    className={`min-h-[36px] px-2.5 py-1 rounded-lg text-xs whitespace-nowrap ${
                      biome.id === b.id
                        ? 'bg-[#12382F] border border-[#34D399] text-[#A7F3D0] font-semibold'
                        : 'bg-[#19122B] border border-[#2F224A] text-[#B8A4CF]'
                    }`}
                  >
                    {b.name.split(' ')[0]}
                  </button>
                ))}
              </div>

              <select
                value={activeLens}
                onChange={(e) => setActiveLens(e.target.value as ChartSystem)}
                aria-label="Chart lens"
                className="min-h-[36px] px-2.5 py-1 rounded-lg bg-[#19122B] border border-[#38275A] text-xs text-[#E4D5F7]"
              >
                <option value="tropical">Tropical Lens</option>
                <option value="trueSidereal">True Sidereal</option>
                <option value="faganBradley">Fagan-Bradley</option>
                <option value="draconicTrue">Draconic True</option>
              </select>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
