import React, { useEffect, useMemo, useState } from 'react';
import { BookOpen, ChevronDown, ChevronUp, Compass, Gamepad2, LayoutGrid, Wrench, X } from 'lucide-react';
import type {
  EvaluatedAppAvailability,
  HostInterfaceView,
  PersonalResonanceProfile,
} from '../types/automind.ts';
import { AppIconArtwork } from './AppIcons.tsx';
import { authFetch } from '../lib/firebase.ts';
import { getGateCultivationNote, buildPersonalStructuralReading } from '../lib/humanDesignCultivation.ts';
import {
  createInitialAgents,
  detectElectromagneticBridges,
  generateAdaptiveChallenges,
  type AdaptiveChallenge,
} from '../lib/generativeReality/emergence.ts';
import { toGenerativeBirth } from './IndiversePullDownCurtain.tsx';

/**
 * The four primary interfaces of the same AutoMind computer. Every interface shows the
 * SAME installed apps; only what a tap does differs:
 *  - os:        launches the app window (handled by OSDesktopShell, not this rail)
 *  - bodygraph: tells you about yourself through this app + the game/activity it has for you
 *  - notebook:  shows the Consciousness Lab experiment being tested through this app
 *  - gaming:    launches the app over the always-running Indiverse world
 */
export const INTERFACE_OPTIONS: Array<{ id: HostInterfaceView; label: string; icon: typeof LayoutGrid }> = [
  { id: 'os', label: 'OS', icon: LayoutGrid },
  { id: 'notebook', label: 'Notebook', icon: BookOpen },
  { id: 'bodygraph', label: 'BodyGraph', icon: Compass },
  { id: 'gaming', label: 'Gaming', icon: Gamepad2 },
];

interface LabExperimentEval {
  experiment: {
    id: string;
    field: string;
    gate: number;
    planet: string;
    title: string;
    hypothesis: string;
    metric: string;
    epistemicStatus: string;
  };
  status: string;
  natalActive: boolean;
}

interface InterfaceAppRailProps {
  mode: Exclude<HostInterfaceView, 'os'>;
  apps: EvaluatedAppAvailability[];
  profile: PersonalResonanceProfile | null;
  userId: string;
  onOpenApp: (appId: string) => void;
  onSwitchInterface: (view: HostInterfaceView) => void;
  onSendGateToNotebook?: (gate: number, summary: string) => void;
  onOpenSetup?: () => void;
}

export function InterfaceSwitcher({
  current,
  onSwitch,
  onOpenSetup,
}: {
  current: HostInterfaceView;
  onSwitch: (view: HostInterfaceView) => void;
  onOpenSetup?: () => void;
}) {
  return (
    <div className="inline-flex items-center gap-0.5 sm:gap-1 p-1 rounded-2xl bg-[#120C1F]/92 border border-[#3A2A5C] max-w-full">
      {INTERFACE_OPTIONS.map(({ id, label, icon: Icon }) => (
        <button
          key={id}
          type="button"
          onClick={() => onSwitch(id)}
          className={`min-h-[34px] inline-flex items-center gap-1 px-2 sm:px-2.5 py-1 rounded-xl text-[11px] font-semibold transition-colors ${
            current === id
              ? 'bg-[#2E1E52] border border-[#8E5AE0] text-white'
              : 'text-[#B8A4CF] hover:text-white border border-transparent'
          }`}
        >
          <Icon className="hidden sm:inline w-3.5 h-3.5" />
          <span>{label}</span>
        </button>
      ))}
      {onOpenSetup && (
        <button
          type="button"
          onClick={onOpenSetup}
          title="Setup: Assembler & Ingestor"
          className="min-h-[34px] min-w-[34px] inline-flex items-center justify-center rounded-xl text-[#6EE7B7] hover:text-white border border-transparent"
        >
          <Wrench className="w-3.5 h-3.5" />
        </button>
      )}
    </div>
  );
}

function hashIndex(key: string, mod: number): number {
  let h = 0;
  for (let i = 0; i < key.length; i += 1) h = (h * 31 + key.charCodeAt(i)) >>> 0;
  return mod > 0 ? h % mod : 0;
}

export function InterfaceAppRail({
  mode,
  apps,
  profile,
  userId,
  onOpenApp,
  onSwitchInterface,
  onSendGateToNotebook,
  onOpenSetup,
}: InterfaceAppRailProps) {
  const [collapsed, setCollapsed] = useState(false);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [lab, setLab] = useState<LabExperimentEval[]>([]);
  const [chosenOption, setChosenOption] = useState<string | null>(null);

  useEffect(() => {
    if (mode !== 'notebook') return;
    let cancelled = false;
    void authFetch(`/api/resonance/lab?userId=${encodeURIComponent(userId)}`)
      .then((r) => (r.ok ? r.json() : null))
      .then((data: { experiments?: LabExperimentEval[] } | null) => {
        if (!cancelled && data?.experiments) setLab(data.experiments);
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, [mode, userId]);

  // Adaptive challenges come from the existing generative-reality engine for the user's twin.
  const challenges = useMemo<AdaptiveChallenge[]>(() => {
    if (mode !== 'bodygraph') return [];
    try {
      const agents = createInitialAgents(toGenerativeBirth(profile), profile?.name ?? 'Your Twin');
      const twin = agents[0];
      if (!twin) return [];
      const bridges = detectElectromagneticBridges(agents, 'tropical');
      return generateAdaptiveChallenges(twin, agents, bridges, 1);
    } catch {
      return [];
    }
  }, [mode, profile]);

  const reading = useMemo(() => {
    if (mode !== 'bodygraph' || !profile?.humanDesign) return null;
    try {
      return buildPersonalStructuralReading(profile);
    } catch {
      return null;
    }
  }, [mode, profile]);

  const selected = apps.find((a) => a.appId === selectedId) ?? null;

  const closeSheet = () => {
    setSelectedId(null);
    setChosenOption(null);
  };

  const handleTap = (app: EvaluatedAppAvailability) => {
    if (mode === 'gaming') {
      onOpenApp(app.appId);
      return;
    }
    setChosenOption(null);
    setSelectedId(app.appId);
  };

  const renderBodyGraphSheet = (app: EvaluatedAppAvailability) => {
    const userGates = new Set(profile?.humanDesign?.activeGates ?? []);
    const gates = app.linkedGates ?? [];
    const challenge = challenges.length > 0 ? challenges[hashIndex(app.appId, challenges.length)] : null;
    return (
      <div className="space-y-3">
        <section className="space-y-1.5">
          <h4 className="text-xs font-semibold text-[#E0AAFF]">About you through {app.shortName}</h4>
          {!profile ? (
            <p className="text-xs text-[#C8B4DC]">Add your birth data in Settings → Profile to see your reading here.</p>
          ) : (
            <>
              {reading && <p className="text-xs text-[#DCD0EE] leading-relaxed">{reading.headline}</p>}
              {app.activeRelationships.length > 0 ? (
                <ul className="space-y-1">
                  {app.activeRelationships.map((r, i) => (
                    <li key={i} className="text-xs text-[#C8B4DC]">
                      Transit {r.transitPlanet} in Gate {r.transitGate}.{r.transitLine} ({r.transitKeyword}) —{' '}
                      {r.relationship === 'channel-completion'
                        ? `completes ${r.channelLabel ?? 'a channel'} with your natal Gate ${r.natalGate}`
                        : `shares your natal Gate ${r.natalGate}`}
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="text-xs text-[#B5A0CB]">{app.explanation}</p>
              )}
              {gates.length > 0 && (
                <ul className="space-y-1.5 pt-1">
                  {gates.map((g) => {
                    const note = getGateCultivationNote(g);
                    return (
                      <li key={g} className="text-xs">
                        <span className={userGates.has(g) ? 'text-[#6EE7B7] font-semibold' : 'text-[#DFC8F7]'}>
                          Gate {g} · {note.name}
                          {userGates.has(g) ? ' (in your chart)' : ''}
                        </span>
                        {note.channels[0] && (
                          <span className="block text-[#B5A0CB]">
                            {note.channels[0].name}: {note.channels[0].capability}
                          </span>
                        )}
                      </li>
                    );
                  })}
                </ul>
              )}
            </>
          )}
        </section>

        <section className="space-y-1.5 pt-2 border-t border-[#2B1F44]">
          <h4 className="text-xs font-semibold text-[#6EE7B7]">Your game for this app</h4>
          {challenge ? (
            <>
              <p className="text-xs text-[#F4EEFA] leading-relaxed">{challenge.prompt}</p>
              <p className="text-[11px] text-[#9E8AB5]">{challenge.contextHint}</p>
              <div className="grid gap-1.5">
                {challenge.options.map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setChosenOption(opt.id)}
                    className={`text-left px-3 py-2 rounded-xl text-xs border ${
                      chosenOption === opt.id
                        ? opt.isAligned
                          ? 'bg-[#12382F] border-[#34D399] text-[#A7F3D0]'
                          : 'bg-[#3A1830] border-[#C88FB8] text-[#F3D2E8]'
                        : 'bg-[#19122B] border-[#2F224A] text-[#DCD0EE]'
                    }`}
                  >
                    {opt.label}
                    {chosenOption === opt.id && <span className="block mt-1 text-[11px]">{opt.feedback}</span>}
                  </button>
                ))}
              </div>
            </>
          ) : (
            <p className="text-xs text-[#B5A0CB]">No activity available yet for this app.</p>
          )}
        </section>

        {gates[0] !== undefined && onSendGateToNotebook && (
          <button
            type="button"
            onClick={() => onSendGateToNotebook(gates[0], `${app.name}: ${app.explanation}`)}
            className="w-full min-h-[40px] rounded-xl text-xs bg-[#24173B] hover:bg-[#312050] border border-[#3F2B63] text-[#E6D4FA]"
          >
            Send Gate {gates[0]} to Notebook
          </button>
        )}
      </div>
    );
  };

  const renderNotebookSheet = (app: EvaluatedAppAvailability) => {
    const gates = new Set(app.linkedGates ?? []);
    const linked = lab.filter((e) => gates.has(e.experiment.gate));
    return (
      <div className="space-y-3">
        <h4 className="text-xs font-semibold text-[#E0AAFF]">Science experiment tested with {app.shortName}</h4>
        {linked.length === 0 ? (
          <p className="text-xs text-[#B5A0CB]">
            No Consciousness Lab experiment is linked to this app yet. Links come from the gates the app is
            registered with; this app has {gates.size === 0 ? 'no linked gates' : `gates ${[...gates].join(', ')}`}.
          </p>
        ) : (
          linked.map((e) => (
            <div key={e.experiment.id} className="p-3 rounded-xl bg-[#110B1E] border border-[#352454] space-y-1">
              <p className="text-xs font-semibold text-[#F7F1FC]">{e.experiment.title}</p>
              <p className="text-xs text-[#DCD0EE]">{e.experiment.hypothesis}</p>
              <p className="text-[11px] text-[#9E8AB5]">
                {e.experiment.field} field · Gate {e.experiment.gate} · {e.experiment.planet} · metric: {e.experiment.metric} ·{' '}
                {e.experiment.epistemicStatus}
              </p>
              <p className="text-[11px] text-[#6EE7B7]">Status now: {e.status}</p>
            </div>
          ))
        )}
      </div>
    );
  };

  return (
    <>
      <div className="pointer-events-auto w-full flex flex-col items-center gap-1.5 px-2.5 pt-1.5 pb-2">
        <div className="flex items-center gap-2 max-w-full">
          {onOpenSetup && (
            <button
              type="button"
              onClick={onOpenSetup}
              title="Settings: interface, Assembler, Ingestor"
              className="min-h-[34px] inline-flex items-center gap-1.5 px-3 rounded-xl bg-[#120C1F]/92 border border-[#3A2A5C] text-[11px] font-semibold text-[#DFC8F7]"
            >
              <Wrench className="w-3.5 h-3.5 text-[#6EE7B7]" />
              Settings
            </button>
          )}
          <button
            type="button"
            onClick={() => setCollapsed((v) => !v)}
            className="min-w-[34px] min-h-[34px] flex items-center justify-center rounded-xl bg-[#120C1F]/92 border border-[#3A2A5C] text-[#DFC8F7]"
            aria-label={collapsed ? 'Show apps' : 'Hide apps'}
          >
            {collapsed ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
          </button>
        </div>
        {!collapsed && (
          <div className="w-full max-w-4xl overflow-x-auto no-scrollbar rounded-2xl bg-[#130D21]/92 border border-[#392859] px-2 py-2">
            <div className="flex items-start gap-2 w-max">
              {apps.map((app) => (
                <button
                  key={app.appId}
                  type="button"
                  onClick={() => handleTap(app)}
                  className={`w-[68px] flex flex-col items-center gap-1 p-1 rounded-xl hover:bg-[#1E1433] ${
                    selectedId === app.appId ? 'bg-[#2B1C47]/80' : ''
                  }`}
                  title={app.name}
                >
                  <AppIconArtwork
                    iconKey={app.iconKey}
                    size="md"
                    availabilityState={app.state}
                    showAvailabilityIndicator={app.category === 'resonance-gated'}
                  />
                  <span className="text-[10px] leading-tight text-[#F7F1FC] text-center line-clamp-2">{app.shortName}</span>
                </button>
              ))}
            </div>
          </div>
        )}
      </div>

      {selected && (
        <div
          onClick={closeSheet}
          className="fixed inset-0 z-[70] bg-[#07050C]/75 flex items-end sm:items-center justify-center p-0 sm:p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full sm:max-w-md max-h-[80dvh] overflow-y-auto rounded-t-3xl sm:rounded-2xl bg-[#161026] border-t sm:border border-[#563A87] p-4 pb-safe space-y-3 shadow-2xl"
          >
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2.5 min-w-0">
                <AppIconArtwork iconKey={selected.iconKey} size="md" availabilityState={selected.state} />
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-[#F7F1FC] truncate">{selected.name}</p>
                  <p className="text-[11px] text-[#A592BA] truncate">{selected.statusLabel}</p>
                </div>
              </div>
              <button
                type="button"
                onClick={closeSheet}
                className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-xl text-[#A592BA] hover:text-white"
                aria-label="Close"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            {mode === 'bodygraph' ? renderBodyGraphSheet(selected) : renderNotebookSheet(selected)}
            <button
              type="button"
              onClick={() => {
                const id = selected.appId;
                closeSheet();
                onOpenApp(id);
              }}
              className="w-full min-h-[44px] rounded-xl text-sm font-semibold bg-[#7B2CBF] hover:bg-[#9333EA] text-white"
            >
              Open {selected.shortName}
            </button>
          </div>
        </div>
      )}
    </>
  );
}
