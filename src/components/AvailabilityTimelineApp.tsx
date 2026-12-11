import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  CalendarClock,
  CheckCircle2,
  Clock,
  Compass,
  Lock,
  Play,
  RefreshCw,
  Settings,
  Sparkles,
} from 'lucide-react';
import type {
  EvaluatedAppAvailability,
  LiveTransitState,
  PersonalResonanceProfile,
} from '../types/automind.ts';
import { AppIconArtwork } from './AppIcons.tsx';

interface AvailabilityTimelineAppProps {
  profile: PersonalResonanceProfile | null;
  apps: EvaluatedAppAvailability[];
  liveTransit: LiveTransitState | null;
  onLaunchApp: (appId: string) => Promise<void>;
  onRefresh: () => Promise<void>;
  onOpenSettings: (section?: string) => void;
}

function formatDateTime(iso: string | null): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleString(undefined, {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function formatRelativeDuration(iso: string | null): string {
  if (!iso) return '';
  const diffMs = new Date(iso).getTime() - Date.now();
  if (diffMs <= 0) return 'now';
  const mins = Math.round(diffMs / 60000);
  if (mins < 60) return `in ${mins}m`;
  const hrs = Math.floor(mins / 60);
  const remM = mins % 60;
  if (hrs < 48) return `in ${hrs}h ${remM}m`;
  const days = Math.floor(hrs / 24);
  return `in ${days}d ${hrs % 24}h`;
}

export function AvailabilityTimelineApp({
  profile,
  apps,
  liveTransit,
  onLaunchApp,
  onRefresh,
  onOpenSettings,
}: AvailabilityTimelineAppProps) {
  const [selectedAppId, setSelectedAppId] = useState<string>(
    apps.find((a) => a.category === 'resonance-gated')?.appId ?? apps[0]?.appId ?? ''
  );
  const [refreshing, setRefreshing] = useState(false);

  const gatedApps = useMemo(() => apps.filter((a) => a.category === 'resonance-gated'), [apps]);
  const coreApps = useMemo(() => apps.filter((a) => a.category !== 'resonance-gated'), [apps]);
  const selectedApp = useMemo(
    () => apps.find((a) => a.appId === selectedAppId) ?? gatedApps[0] ?? apps[0] ?? null,
    [apps, gatedApps, selectedAppId]
  );

  const handleRefresh = async () => {
    setRefreshing(true);
    try {
      await onRefresh();
    } finally {
      setRefreshing(false);
    }
  };

  // Compute 7-day timeline bar geometry for an app
  const renderTimelineTrack = (app: EvaluatedAppAvailability) => {
    const now = Date.now();
    const horizonMs = 7 * 24 * 60 * 60 * 1000;
    const segments: Array<{ leftPct: number; widthPct: number; active: boolean; label: string }> = [];

    if (app.state === 'available-now') {
      const endMs = app.availableUntil ? new Date(app.availableUntil).getTime() : now + horizonMs;
      const pct = Math.max(4, Math.min(100, ((endMs - now) / horizonMs) * 100));
      segments.push({
        leftPct: 0,
        widthPct: pct,
        active: true,
        label: app.availableUntil ? `Open until ${formatDateTime(app.availableUntil)}` : 'Always available',
      });
    } else if (app.state === 'waiting-resonance' && app.nextOpeningAt) {
      const startMs = new Date(app.nextOpeningAt).getTime();
      const endMs = app.nextClosingAt ? new Date(app.nextClosingAt).getTime() : startMs + 6 * 3600 * 1000;
      const leftPct = Math.max(0, Math.min(96, ((startMs - now) / horizonMs) * 100));
      const widthPct = Math.max(4, Math.min(100 - leftPct, ((endMs - startMs) / horizonMs) * 100));
      segments.push({
        leftPct,
        widthPct,
        active: false,
        label: `Opens ${formatDateTime(app.nextOpeningAt)}`,
      });
    }

    return (
      <div className="space-y-1">
        <div className="relative h-2.5 rounded-full bg-[#1C132E] border border-[#31224D] overflow-hidden">
          {segments.map((seg, i) => (
            <div
              key={i}
              title={seg.label}
              style={{ left: `${seg.leftPct}%`, width: `${seg.widthPct}%` }}
              className={`absolute top-0 bottom-0 rounded-full ${
                seg.active ? 'bg-[#34D399]' : 'bg-[#C084FC]/85'
              }`}
            />
          ))}
        </div>
        <div className="flex justify-between text-[10px] text-[#8E7AA6] font-mono">
          <span>Now</span>
          <span>+2d</span>
          <span>+4d</span>
          <span>+7d</span>
        </div>
      </div>
    );
  };

  return (
    <div className="flex flex-col h-full bg-[#0E0A17] text-[#F4EEFA]">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-3.5 border-b border-[#2E2146] bg-[#140E21]">
        <div>
          <div className="flex items-center gap-2">
            <CalendarClock className="w-4 h-4 text-[#34D399]" />
            <h2 className="text-base font-semibold tracking-tight text-[#F7F1FC]">
              Resonance Availability &amp; Schedule
            </h2>
          </div>
          <p className="text-xs text-[#A592BA]">
            Real-time transit windows calculated against {profile ? `${profile.name}'s birth chart` : 'your personal birth chart'}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => void handleRefresh()}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs bg-[#1E1433] hover:bg-[#2B1D47] border border-[#38275A] text-[#DFC8F7]"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${refreshing ? 'animate-spin' : ''}`} />
            Recalculate Windows
          </button>
        </div>
      </div>

      {!profile && (
        <div className="mx-5 mt-4 p-4 rounded-xl bg-[#1A122B] border border-[#4D327A] flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-sm font-medium text-[#F5EEFC]">Birth chart required for resonance-gated apps</p>
            <p className="text-xs text-[#B5A1CA] mt-0.5">
              AutoMind never substitutes hardcoded Gates. Set your birth date, exact time, and birthplace in Settings to resolve your real opening windows.
            </p>
          </div>
          <button
            type="button"
            onClick={() => onOpenSettings('profile')}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-medium bg-[#7B2CBF] hover:bg-[#9333EA] text-white"
          >
            <Settings className="w-3.5 h-3.5" />
            Set Birth Chart
          </button>
        </div>
      )}

      <div className="flex-1 overflow-y-auto p-5 grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Left: Resonance-Gated Apps Timeline List */}
        <div className="lg:col-span-7 space-y-5">
          <div className="space-y-2.5">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-semibold text-[#EFE5FA]">Resonance-Gated Applications</h3>
              <span className="text-xs text-[#9E8AB5]">Enforced server-side · 7-day horizon</span>
            </div>

            <div className="space-y-3">
              {gatedApps.map((app) => {
                const isSelected = selectedApp?.appId === app.appId;
                return (
                  <div
                    key={app.appId}
                    onClick={() => setSelectedAppId(app.appId)}
                    className={`p-4 rounded-xl border cursor-pointer transition-colors space-y-3 ${
                      isSelected
                        ? 'bg-[#1B132E] border-[#A855F7]'
                        : 'bg-[#150F24] border-[#2C1F45] hover:border-[#46316D]'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-center gap-3 min-w-0">
                        <AppIconArtwork
                          iconKey={app.iconKey}
                          size="sm"
                          availabilityState={app.state}
                          showAvailabilityIndicator
                        />
                        <div className="min-w-0">
                          <p className="text-sm font-semibold text-[#F7F1FC] truncate">{app.name}</p>
                          <p className="text-xs text-[#A592BA] truncate">{app.ruleSummary}</p>
                        </div>
                      </div>

                      <span
                        className={`shrink-0 px-2.5 py-1 rounded-md text-[11px] font-medium border ${
                          app.state === 'available-now'
                            ? 'bg-[#102E27] border-[#34D399]/60 text-[#34D399]'
                            : app.state === 'waiting-resonance'
                            ? 'bg-[#2C1E1B] border-[#D8A373]/60 text-[#E8B89A]'
                            : app.state === 'missing-configuration'
                            ? 'bg-[#26183E] border-[#C084FC]/60 text-[#E0AAFF]'
                            : 'bg-[#1D162B] border-[#5C4978] text-[#B5A0CB]'
                        }`}
                      >
                        {app.statusLabel}
                      </span>
                    </div>

                    {renderTimelineTrack(app)}

                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#C8B4DC]">
                      {app.state === 'available-now' && app.availableUntil ? (
                        <span className="text-[#34D399]">
                          Open until {formatDateTime(app.availableUntil)} ({formatRelativeDuration(app.availableUntil)})
                        </span>
                      ) : app.state === 'waiting-resonance' && app.nextOpeningAt ? (
                        <span className="text-[#E8B89A]">
                          Next opening: {formatDateTime(app.nextOpeningAt)} ({formatRelativeDuration(app.nextOpeningAt)})
                        </span>
                      ) : app.state === 'unresolved-eligibility' ? (
                        <span className="text-[#A592BA]">Unresolved eligibility · opening time not fabricated</span>
                      ) : (
                        <span className="text-[#D8B4FE]">Waiting for personal birth chart configuration</span>
                      )}

                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          void onLaunchApp(app.appId);
                        }}
                        className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-medium transition-colors ${
                          app.launchPermitted
                            ? 'bg-[#163A31] hover:bg-[#1E4F43] text-[#6EE7B7] border border-[#34D399]/50'
                            : 'bg-[#221737] hover:bg-[#2D1F49] text-[#B5A0CB] border border-[#3B2A5A]'
                        }`}
                      >
                        {app.launchPermitted ? <Play className="w-3 h-3" /> : <Lock className="w-3 h-3" />}
                        {app.launchPermitted ? 'Launch' : 'Inspect Lock'}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Core always-available applications */}
          <div className="space-y-2">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-[#A592BA]">
              Always-Available Computer Applications
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {coreApps.map((app) => (
                <button
                  key={app.appId}
                  type="button"
                  onClick={() => setSelectedAppId(app.appId)}
                  className={`p-3 rounded-xl border text-left flex items-center justify-between gap-2 transition-colors ${
                    selectedApp?.appId === app.appId
                      ? 'bg-[#1B132E] border-[#A855F7]'
                      : 'bg-[#150F24] border-[#2B1F43] hover:border-[#422E66]'
                  }`}
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <AppIconArtwork iconKey={app.iconKey} size="sm" />
                    <div className="min-w-0">
                      <p className="text-xs font-medium text-[#F4EEFA] truncate">{app.name}</p>
                      <p className="text-[11px] text-[#34D399]">Available now</p>
                    </div>
                  </div>
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Right: Positional Relationship Inspector */}
        <div className="lg:col-span-5 space-y-4">
          {selectedApp && (
            <div className="p-5 rounded-xl bg-[#161026] border border-[#32234E] space-y-4">
              <div className="flex items-center gap-3">
                <AppIconArtwork
                  iconKey={selectedApp.iconKey}
                  size="md"
                  availabilityState={selectedApp.state}
                  showAvailabilityIndicator={selectedApp.category === 'resonance-gated'}
                />
                <div>
                  <h3 className="text-base font-semibold text-[#F7F1FC]">{selectedApp.name}</h3>
                  <p className="text-xs text-[#C88FB8]">{selectedApp.subtitle}</p>
                </div>
              </div>

              <div className="p-3.5 rounded-lg bg-[#100B1C] border border-[#2A1E41] space-y-2 text-xs">
                <div className="flex items-center gap-2 font-medium text-[#F4EEFA]">
                  {selectedApp.state === 'available-now' ? (
                    <CheckCircle2 className="w-4 h-4 text-[#34D399]" />
                  ) : selectedApp.state === 'unresolved-eligibility' ? (
                    <AlertTriangle className="w-4 h-4 text-[#C88FB8]" />
                  ) : (
                    <Clock className="w-4 h-4 text-[#E8B89A]" />
                  )}
                  <span>Why this state is active</span>
                </div>
                <p className="text-[#CFC0E2] leading-relaxed">{selectedApp.explanation}</p>
              </div>

              {/* Active Positional Relationships */}
              {selectedApp.activeRelationships.length > 0 && (
                <div className="space-y-2">
                  <h4 className="text-xs font-semibold uppercase tracking-wider text-[#34D399]">
                    Active Transit-to-Natal Relationships
                  </h4>
                  <div className="space-y-2">
                    {selectedApp.activeRelationships.map((rel, idx) => (
                      <div
                        key={idx}
                        className="p-3 rounded-lg bg-[#102622] border border-[#25594B] text-xs space-y-1"
                      >
                        <div className="flex items-center justify-between">
                          <span className="font-semibold text-[#6EE7B7]">
                            Transit {rel.transitPlanet} in Gate {rel.transitGate}.{rel.transitLine}
                          </span>
                          <span className="text-[11px] text-[#A7F3D0]">
                            {rel.relationship === 'channel-completion' ? `Channel ${rel.channelLabel}` : 'Shared Gate'}
                          </span>
                        </div>
                        <p className="text-[#C7EAE0]">
                          {rel.relationship === 'channel-completion'
                            ? `Completes electromagnetic Channel ${rel.channelLabel} (${rel.centers}) with your natal Gate ${rel.natalGate}.`
                            : `Directly aligns with your natal Gate ${rel.natalGate} (${rel.transitKeyword}).`}
                        </p>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Next Opening Positional Relationship */}
              {selectedApp.nextOpeningRelationship && selectedApp.nextOpeningAt && (
                <div className="space-y-2">
                  <h4 className="text-xs font-semibold uppercase tracking-wider text-[#C084FC]">
                    Next Qualifying Alignment
                  </h4>
                  <div className="p-3 rounded-lg bg-[#1C1330] border border-[#3F2B63] text-xs space-y-1">
                    <div className="flex items-center justify-between">
                      <span className="font-semibold text-[#E8D5FA]">
                        {selectedApp.nextOpeningRelationship.transitPlanet} → Gate{' '}
                        {selectedApp.nextOpeningRelationship.transitGate}.
                        {selectedApp.nextOpeningRelationship.transitLine}
                      </span>
                      <span className="text-[11px] text-[#C88FB8]">
                        {formatDateTime(selectedApp.nextOpeningAt)}
                      </span>
                    </div>
                    <p className="text-[#C8B4DC]">
                      {selectedApp.nextOpeningRelationship.relationship === 'channel-completion'
                        ? `Will bridge Channel ${selectedApp.nextOpeningRelationship.channelLabel} (${selectedApp.nextOpeningRelationship.centers}) with your natal Gate ${selectedApp.nextOpeningRelationship.natalGate}.`
                        : `Will align directly with your natal Gate ${selectedApp.nextOpeningRelationship.natalGate}.`}
                    </p>
                    {selectedApp.nextClosingAt && (
                      <p className="text-[11px] text-[#9E8AB5]">
                        Window closes: {formatDateTime(selectedApp.nextClosingAt)}
                      </p>
                    )}
                  </div>
                </div>
              )}

              <div className="pt-2 flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => void onLaunchApp(selectedApp.appId)}
                  className={`flex-1 inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-lg text-xs font-medium transition-colors ${
                    selectedApp.launchPermitted
                      ? 'bg-[#7B2CBF] hover:bg-[#9333EA] text-white'
                      : 'bg-[#221737] hover:bg-[#2F214C] text-[#DFC8F7] border border-[#3E2B61]'
                  }`}
                >
                  {selectedApp.launchPermitted ? <Sparkles className="w-3.5 h-3.5" /> : <Lock className="w-3.5 h-3.5" />}
                  {selectedApp.launchPermitted ? `Open ${selectedApp.shortName}` : 'Test Server Gate'}
                </button>
              </div>
            </div>
          )}

          {/* Live Planetary Transits snapshot */}
          {liveTransit && (
            <div className="p-4 rounded-xl bg-[#150F24] border border-[#2C1F45] space-y-2.5">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-1.5">
                  <Compass className="w-3.5 h-3.5 text-[#C88FB8]" />
                  <h4 className="text-xs font-semibold text-[#EFE5FA]">Current Sky Transits</h4>
                </div>
                <span className="text-[11px] text-[#9480AD] font-mono">
                  {new Date(liveTransit.at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                </span>
              </div>
              <div className="grid grid-cols-2 gap-2 text-xs">
                {(Array.isArray(liveTransit.activations) ? liveTransit.activations : []).slice(0, 8).map((act) => (
                  <div
                    key={act.planet}
                    className="px-2.5 py-1.5 rounded-lg bg-[#100B1C] border border-[#281D3E] flex items-center justify-between"
                  >
                    <span className="text-[#C8B4DC]">{act.planet}</span>
                    <span className="font-mono text-[#E8D5FA] tabular-nums">
                      G{act.gate}.{act.line}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
