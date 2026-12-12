import React, { useEffect, useState } from 'react';
import {
  Activity,
  BookOpen,
  CheckCircle2,
  Compass,
  Layers,
  Play,
  RefreshCw,
  Save,
  ShieldCheck,
  Sparkles,
  Wrench,
} from 'lucide-react';
import { authFetch } from '../lib/firebase.ts';
import type {
  EvaluatedAppAvailability,
  InstalledSharedAppRecord,
  PersonalResonanceProfile,
} from '../types/automind.ts';

interface ConstructedAppExperienceProps {
  userId: string;
  app: EvaluatedAppAvailability;
  profile: PersonalResonanceProfile | null;
  installedRecord?: InstalledSharedAppRecord | null;
  onSaveToNotebook: (title: string, body: string, gate?: number) => Promise<void>;
  onOpenInterface?: (view: 'os' | 'notebook' | 'bodygraph' | 'gaming') => void;
  onRefreshSharedApps?: () => Promise<void>;
}

const EXPERIMENTS = [
  { id: 'gate43-clarity', label: 'Gate 43 · Insight Clarity (Mind)' },
  { id: 'gate46-joy', label: 'Gate 46 · Joy & Embodiment (Heart)' },
  { id: 'gate29-perseverance', label: 'Gate 29 · Perseverance (Body)' },
  { id: 'gate1-manifestation', label: 'Gate 1 · Creative Manifestation (Form)' },
  { id: 'gate15-synchronicity', label: 'Gate 15 · Synchronicity (Spirit)' },
  { id: 'gate36-crisis', label: 'Gate 36 · Transition Pacing (Shadow)' },
];

export function ConstructedAppExperience({
  userId,
  app,
  profile,
  installedRecord: initialRecord,
  onSaveToNotebook,
  onOpenInterface,
  onRefreshSharedApps,
}: ConstructedAppExperienceProps) {
  const [record, setRecord] = useState<InstalledSharedAppRecord | null>(initialRecord ?? null);
  const [tab, setTab] = useState<'workbench' | 'lifecycle' | 'lineage'>('workbench');
  const [experimentId, setExperimentId] = useState('gate43-clarity');
  const [observationNote, setObservationNote] = useState(
    'Tracking conceptual clarity and somatic response during active transit.'
  );
  const [tagText, setTagText] = useState('  clarity   gate43   transit  ');
  const [clarityScore, setClarityScore] = useState(8);
  const [energyScore, setEnergyScore] = useState(7);
  const [joyScore, setJoyScore] = useState(7);
  const [running, setRunning] = useState(false);
  const [recovering, setRecovering] = useState(false);
  const [savingNote, setSavingNote] = useState(false);
  const [savedNotice, setSavedNotice] = useState<string | null>(null);
  const [recoveryMessage, setRecoveryMessage] = useState<string | null>(null);
  const [runResult, setRunResult] = useState<Record<string, unknown> | null>(() =>
    initialRecord?.verificationOutput && typeof initialRecord.verificationOutput === 'object'
      ? (initialRecord.verificationOutput as Record<string, unknown>)
      : null
  );

  useEffect(() => {
    if (initialRecord) {
      setRecord(initialRecord);
      if (!runResult && initialRecord.verificationOutput && typeof initialRecord.verificationOutput === 'object') {
        setRunResult(initialRecord.verificationOutput as Record<string, unknown>);
      }
      return;
    }
    if (app.installedAppId) {
      void (async () => {
        const res = await authFetch(`/api/runtime/lifecycle/installed?userId=${encodeURIComponent(userId)}`);
        if (res.ok) {
          const data = (await res.json()) as { installedApps: InstalledSharedAppRecord[] };
          const match = (data.installedApps ?? []).find((a) => a.id === app.installedAppId);
          if (match) {
            setRecord(match);
            if (match.verificationOutput && typeof match.verificationOutput === 'object') {
              setRunResult(match.verificationOutput as Record<string, unknown>);
            }
          }
        }
      })();
    }
  }, [initialRecord, app.installedAppId, userId]);

  const handleRunWorkbench = async () => {
    setRunning(true);
    setSavedNotice(null);
    try {
      if (app.installedAppId) {
        const res = await authFetch(
          `/api/runtime/lifecycle/${encodeURIComponent(app.installedAppId)}/execute`,
          {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              userId,
              input: {
                experimentId,
                observationNote,
                tagText,
                metrics: {
                  clarity: clarityScore,
                  energy: energyScore,
                  joy: joyScore,
                },
              },
            }),
          }
        );
        if (res.ok) {
          const data = (await res.json()) as {
            ok: boolean;
            result: Record<string, unknown>;
            app: InstalledSharedAppRecord;
          };
          if (data.result && typeof data.result === 'object') setRunResult(data.result);
          if (data.app) setRecord(data.app);
        }
      } else if (app.mountedEndpoint) {
        const res = await authFetch(app.mountedEndpoint, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            input: {
              topic: observationNote,
              options: tagText.trim().split(/\s+/).filter(Boolean),
              metrics: { clarity: clarityScore, energy: energyScore, joy: joyScore },
            },
          }),
        });
        if (res.ok) {
          const data = (await res.json()) as { result?: Record<string, unknown> };
          if (data.result && typeof data.result === 'object') setRunResult(data.result);
        }
      }
    } finally {
      setRunning(false);
    }
  };

  const handleVerifyRecovery = async (simulateFault: boolean) => {
    if (!app.installedAppId) return;
    setRecovering(true);
    setRecoveryMessage(null);
    try {
      const res = await authFetch(
        `/api/runtime/lifecycle/${encodeURIComponent(app.installedAppId)}/verify-recovery`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ userId, simulateFault }),
        }
      );
      if (res.ok) {
        const data = (await res.json()) as {
          rationale: string;
          app: InstalledSharedAppRecord;
        };
        setRecoveryMessage(data.rationale);
        if (data.app) setRecord(data.app);
        await onRefreshSharedApps?.();
      }
    } finally {
      setRecovering(false);
    }
  };

  const handleSaveResultToNotebook = async () => {
    setSavingNote(true);
    try {
      const guidance = (runResult?.guidance ?? {}) as Record<string, unknown>;
      const bodyLines = [
        `Observation: ${observationNote}`,
        guidance.strategyCue ? `Strategy Cue: ${String(guidance.strategyCue)}` : '',
        guidance.authorityCheck ? `Authority Check: ${String(guidance.authorityCheck)}` : '',
        guidance.inquiryPrompt ? `Inquiry: ${String(guidance.inquiryPrompt)}` : '',
        Array.isArray(runResult?.extractedTags)
          ? `Tags: ${(runResult.extractedTags as string[]).join(', ')}`
          : '',
        record?.gasAddress.canonicalKey ? `GAS Address: ${record.gasAddress.canonicalKey}` : '',
      ].filter(Boolean);
      const expGate = Number((runResult?.experiment as Record<string, unknown> | undefined)?.gate ?? app.linkedGates?.[0] ?? 43);
      await onSaveToNotebook(`${app.name} Session`, bodyLines.join('\n\n'), expGate);
      setSavedNotice('Captured into Science Notebook.');
      window.setTimeout(() => setSavedNotice(null), 3000);
    } finally {
      setSavingNote(false);
    }
  };

  const guidance = (runResult?.guidance ?? null) as Record<string, unknown> | null;
  const fieldBalance = (runResult?.fieldBalance ?? null) as Record<string, unknown> | null;
  const extractedTags = Array.isArray(runResult?.extractedTags)
    ? (runResult.extractedTags as string[])
    : [];

  return (
    <div className="flex flex-col h-full min-w-0 bg-[#0D0916] text-[#F5EEFC] overflow-x-hidden">
      {/* Header */}
      <div className="px-4 sm:px-5 py-3.5 border-b border-[#2B1F43] bg-[#140E22] flex flex-wrap items-center justify-between gap-2">
        <div className="min-w-0">
          <div className="flex items-center gap-2 flex-wrap">
            <Sparkles className="w-4 h-4 text-[#34D399] shrink-0" />
            <h2 className="text-sm sm:text-base font-semibold text-[#F7F1FC] truncate">{app.name}</h2>
            <span className="text-[10px] px-2 py-0.5 rounded bg-[#12332B] text-[#6EE7B7] border border-[#245B4D] font-medium">
              {record ? `v${record.version} · ${record.dimension}` : 'Constructed Live'}
            </span>
          </div>
          <p className="text-xs text-[#A592BA] mt-0.5 line-clamp-2">{app.explanation || app.subtitle}</p>
        </div>

        <div className="flex items-center gap-1.5 flex-wrap">
          {(['workbench', 'lifecycle', 'lineage'] as const).map((t) => (
            <button
              key={t}
              type="button"
              onClick={() => setTab(t)}
              className={`px-2.5 py-1.5 rounded-lg text-xs font-medium capitalize transition ${
                tab === t
                  ? 'bg-[#7B2CBF] text-white'
                  : 'bg-[#1C1430] text-[#CDB7E6] hover:bg-[#261B40] border border-[#342454]'
              }`}
            >
              {t === 'workbench' ? 'Interactive App' : t === 'lifecycle' ? '10-Step Lifecycle' : 'Constituents'}
            </button>
          ))}
        </div>
      </div>

      {/* Body */}
      <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-4 min-w-0">
        {tab === 'workbench' && (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {/* Left: Interactive Controls */}
            <div className="p-4 rounded-xl bg-[#150F24] border border-[#2D2047] space-y-3.5 min-w-0">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold uppercase tracking-wider text-[#C88FB8]">
                  Personalized Input &amp; Experiment
                </span>
                {profile && (
                  <span className="text-[11px] text-[#34D399] truncate">
                    {profile.name} · {profile.humanDesign.type}
                  </span>
                )}
              </div>

              {app.installedAppId && (
                <div>
                  <label className="text-[11px] text-[#B5A0CB] block mb-1">Field Science Experiment</label>
                  <select
                    value={experimentId}
                    onChange={(e) => setExperimentId(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg bg-[#0F0A1B] border border-[#332450] text-xs text-[#F5EEFC]"
                  >
                    {EXPERIMENTS.map((exp) => (
                      <option key={exp.id} value={exp.id}>
                        {exp.label}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              <div>
                <label className="text-[11px] text-[#B5A0CB] block mb-1">Observation / Inquiry Focus</label>
                <textarea
                  rows={3}
                  value={observationNote}
                  onChange={(e) => setObservationNote(e.target.value)}
                  className="w-full p-3 rounded-lg bg-[#0F0A1B] border border-[#332450] text-xs text-[#F5EEFC] focus:outline-none focus:border-[#A855F7]"
                />
              </div>

              <div>
                <label className="text-[11px] text-[#B5A0CB] block mb-1">
                  Tags (exercises Automind-wb repaired whitespace parser)
                </label>
                <input
                  type="text"
                  value={tagText}
                  onChange={(e) => setTagText(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg bg-[#0F0A1B] border border-[#332450] text-xs text-[#F5EEFC] font-mono"
                />
              </div>

              <div className="grid grid-cols-3 gap-2">
                {[
                  { label: 'Clarity', value: clarityScore, set: setClarityScore },
                  { label: 'Energy', value: energyScore, set: setEnergyScore },
                  { label: 'Joy', value: joyScore, set: setJoyScore },
                ].map((m) => (
                  <div key={m.label} className="p-2.5 rounded-lg bg-[#100B1C] border border-[#281D3E]">
                    <div className="flex items-center justify-between text-[11px] text-[#C8B4DC] mb-1">
                      <span>{m.label}</span>
                      <span className="font-mono text-[#E0AAFF]">{m.value}/10</span>
                    </div>
                    <input
                      type="range"
                      min={1}
                      max={10}
                      value={m.value}
                      onChange={(e) => m.set(Number(e.target.value))}
                      className="w-full accent-[#A855F7]"
                    />
                  </div>
                ))}
              </div>

              <div className="flex flex-wrap items-center gap-2 pt-1">
                <button
                  type="button"
                  disabled={running}
                  onClick={() => void handleRunWorkbench()}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-medium bg-[#7B2CBF] hover:bg-[#9333EA] disabled:opacity-50 text-white"
                >
                  <Play className="w-3.5 h-3.5" />
                  {running ? 'Executing Mounted App...' : 'Run Personalized Analysis'}
                </button>
                <button
                  type="button"
                  disabled={savingNote || !runResult}
                  onClick={() => void handleSaveResultToNotebook()}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-medium bg-[#1C1430] hover:bg-[#271B42] disabled:opacity-50 text-[#DFC8F7] border border-[#38275A]"
                >
                  <Save className="w-3.5 h-3.5" />
                  Save to Notebook
                </button>
              </div>

              {savedNotice && (
                <div className="p-2.5 rounded-lg bg-[#112B24] border border-[#2C6454] text-xs text-[#6EE7B7] flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 shrink-0" />
                  <span>{savedNotice}</span>
                </div>
              )}
            </div>

            {/* Right: Personalized Experiential Output */}
            <div className="p-4 rounded-xl bg-[#150F24] border border-[#2D2047] space-y-3.5 min-w-0">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold uppercase tracking-wider text-[#34D399]">
                  Live Verified Response
                </span>
                {Boolean(runResult?.windowState) && (
                  <span className="text-[10px] px-2 py-0.5 rounded bg-[#23173A] text-[#E0AAFF] border border-[#442F6B]">
                    {String(runResult?.windowState).replace(/-/g, ' ')}
                  </span>
                )}
              </div>

              {guidance ? (
                <div className="space-y-3 text-xs">
                  <div className="p-3 rounded-lg bg-[#100B1C] border border-[#2C2045] space-y-1.5">
                    <p className="text-[11px] font-semibold text-[#E0AAFF]">
                      Calibrated for {String(guidance.personalizedFor ?? 'You')}
                      {Boolean(guidance.hdType) ? ` · ${String(guidance.hdType)}` : ''}
                      {Boolean(guidance.authority) ? ` (${String(guidance.authority)})` : ''}
                    </p>
                    <p className="text-[#E6D9F4] leading-relaxed">{String(guidance.strategyCue ?? '')}</p>
                    {Boolean(guidance.authorityCheck) && (
                      <p className="text-[#B8A4CF] leading-relaxed">{String(guidance.authorityCheck)}</p>
                    )}
                  </div>

                  {Boolean(guidance.inquiryPrompt) && (
                    <div className="p-3 rounded-lg bg-[#122624] border border-[#245249]">
                      <p className="text-[10px] uppercase tracking-wider text-[#6EE7B7] mb-1">Active Inquiry</p>
                      <p className="text-[#E9FFF8] leading-relaxed">{String(guidance.inquiryPrompt)}</p>
                    </div>
                  )}

                  {Array.isArray(guidance.suggestedActions) && guidance.suggestedActions.length > 0 && (
                    <div className="space-y-1.5">
                      <p className="text-[11px] font-medium text-[#C8B4DC]">Recommended Next Steps</p>
                      {(guidance.suggestedActions as string[]).map((act, idx) => (
                        <div
                          key={idx}
                          className="p-2.5 rounded-lg bg-[#100B1C] border border-[#281D3E] text-[#E6D9F4]"
                        >
                          {act}
                        </div>
                      ))}
                    </div>
                  )}

                  {extractedTags.length > 0 && (
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="text-[11px] text-[#9E8AB5]">Parsed Tags:</span>
                      {extractedTags.map((tag, i) => (
                        <span
                          key={`${tag}-${i}`}
                          className="px-2 py-0.5 rounded text-[11px] bg-[#1F1534] text-[#DFC8F7] border border-[#38275A]"
                        >
                          #{tag}
                        </span>
                      ))}
                    </div>
                  )}

                  {fieldBalance && (
                    <div className="grid grid-cols-3 gap-2 pt-1 text-[11px]">
                      <div className="p-2 rounded-lg bg-[#100B1C] border border-[#281D3E]">
                        <div className="text-[#9E8AB5]">Dominant</div>
                        <div className="font-semibold text-[#F5EEFC]">{String(fieldBalance.dominantField ?? '—')}</div>
                      </div>
                      <div className="p-2 rounded-lg bg-[#100B1C] border border-[#281D3E]">
                        <div className="text-[#9E8AB5]">Coherence</div>
                        <div className="font-semibold text-[#34D399]">
                          {Math.round(Number(fieldBalance.coherence ?? 0) * 100)}%
                        </div>
                      </div>
                      <div className="p-2 rounded-lg bg-[#100B1C] border border-[#281D3E]">
                        <div className="text-[#9E8AB5]">Avg Energy</div>
                        <div className="font-semibold text-[#E0AAFF]">
                          {Math.round(Number(fieldBalance.averageEnergy ?? 0) * 100)}%
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              ) : runResult ? (
                <div className="space-y-2 text-xs">
                  {Object.entries(runResult)
                    .filter(([k]) => !['ok', 'constituentLineage'].includes(k))
                    .slice(0, 8)
                    .map(([k, v]) => (
                      <div
                        key={k}
                        className="p-2.5 rounded-lg bg-[#100B1C] border border-[#281D3E] flex items-start justify-between gap-3"
                      >
                        <span className="text-[#9E8AB5] capitalize">{k.replace(/([A-Z])/g, ' $1')}</span>
                        <span className="text-right text-[#F5EEFC] max-w-[65%] break-words">
                          {typeof v === 'object' ? JSON.stringify(v) : String(v)}
                        </span>
                      </div>
                    ))}
                </div>
              ) : (
                <p className="text-xs text-[#9E8AB5]">
                  Run Personalized Analysis to execute this mounted application live.
                </p>
              )}

              {/* Cross-interface continuity bar */}
              {onOpenInterface && (
                <div className="pt-3 border-t border-[#2A1E43] flex flex-wrap items-center gap-2">
                  <span className="text-[11px] text-[#9E8AB5]">Same resource across interfaces:</span>
                  <button
                    type="button"
                    onClick={() => onOpenInterface('notebook')}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#1E1533] hover:bg-[#2A1D47] border border-[#3B295E] text-[11px] text-[#DFC8F7]"
                  >
                    <BookOpen className="w-3 h-3" /> Open in Notebook
                  </button>
                  <button
                    type="button"
                    onClick={() => onOpenInterface('bodygraph')}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#1E1533] hover:bg-[#2A1D47] border border-[#3B295E] text-[11px] text-[#DFC8F7]"
                  >
                    <Compass className="w-3 h-3" /> Explore in BodyGraph
                  </button>
                </div>
              )}
            </div>
          </div>
        )}

        {tab === 'lifecycle' && record && (
          <div className="space-y-4">
            <div className="p-4 rounded-xl bg-[#150F24] border border-[#2D2047] flex flex-wrap items-center justify-between gap-3">
              <div>
                <h3 className="text-sm font-semibold text-[#F6EFFC] flex items-center gap-2">
                  <ShieldCheck className="w-4 h-4 text-[#34D399]" />
                  Autonomous Maintenance &amp; Verified Self-Recovery (Step 10)
                </h3>
                <p className="text-xs text-[#B5A0CB] mt-0.5">
                  Health checks decline unnecessary rebuilds when healthy, or detect real defects, repair deterministically via Automind-wb, re-bundle, and re-verify.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  disabled={recovering}
                  onClick={() => void handleVerifyRecovery(false)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium bg-[#12332B] hover:bg-[#19473C] text-[#6EE7B7] border border-[#296354]"
                >
                  <Activity className="w-3.5 h-3.5" />
                  Health Check
                </button>
                <button
                  type="button"
                  disabled={recovering}
                  onClick={() => void handleVerifyRecovery(true)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium bg-[#7B2CBF] hover:bg-[#9333EA] text-white"
                >
                  <Wrench className="w-3.5 h-3.5" />
                  {recovering ? 'Recovering...' : 'Simulate Fault & Verify Recovery'}
                </button>
              </div>
            </div>

            {recoveryMessage && (
              <div className="p-3 rounded-xl bg-[#112A24] border border-[#2C6354] text-xs text-[#6EE7B7]">
                {recoveryMessage}
              </div>
            )}

            <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
              {record.lifecycleSteps.map((step) => (
                <div
                  key={step.stepNumber}
                  className="p-3 rounded-xl bg-[#140E22] border border-[#2B1F43] space-y-1"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-[#F5EEFC]">
                      {step.stepNumber}. {step.title}
                    </span>
                    <span
                      className={`text-[10px] px-2 py-0.5 rounded font-medium ${
                        step.status === 'repaired'
                          ? 'bg-[#2C1B45] text-[#E0AAFF]'
                          : step.status === 'passed'
                          ? 'bg-[#12332B] text-[#6EE7B7]'
                          : 'bg-[#221A34] text-[#C8B4DC]'
                      }`}
                    >
                      {step.status}
                    </span>
                  </div>
                  <p className="text-[11px] text-[#B5A0CB] leading-relaxed">{step.detail}</p>
                </div>
              ))}
            </div>
          </div>
        )}

        {tab === 'lineage' && record && (
          <div className="space-y-4">
            <div className="p-4 rounded-xl bg-[#150F24] border border-[#2D2047] space-y-2 text-xs">
              <div className="flex items-center gap-2 text-[#E0AAFF] font-semibold">
                <Layers className="w-4 h-4" />
                <span>Canonical 5-Base GAS &amp; Creissels Morphology</span>
              </div>
              <p className="font-mono text-[11px] text-[#34D399] break-all">
                {record.gasAddress.canonicalKey ?? 'Recorded via execution evidence'}
              </p>
              {record.gasAddress.grammar12SlotSentence && (
                <p className="text-[#DFC8F7] italic leading-relaxed">
                  “{record.gasAddress.grammar12SlotSentence}”
                </p>
              )}
              <p className="text-[#A592BA]">
                Valency Scope: <span className="font-mono text-[#E0AAFF]">{record.morphology.orderedValencyFormula}</span> · Agreement Class:{' '}
                <span className="font-mono text-[#E0AAFF]">{record.morphology.agreementClass}</span>
              </p>
            </div>

            <div className="space-y-2">
              <h4 className="text-xs font-semibold uppercase tracking-wider text-[#B5A0CB]">
                Preserved Unflattened Multi-File Constituents ({record.morphology.constituentFiles.length})
              </h4>
              {record.morphology.constituentFiles.map((f) => (
                <div
                  key={f.relativePath}
                  className="p-3 rounded-xl bg-[#140E22] border border-[#2B1F43] flex flex-wrap items-center justify-between gap-2 text-xs"
                >
                  <div>
                    <p className="font-mono text-[#F5EEFC]">{f.relativePath}</p>
                    <p className="text-[11px] text-[#9E8AB5]">
                      Exports: {f.exports.join(', ') || 'internal'} · Scope: {f.scopeKey}
                    </p>
                  </div>
                  <div className="flex items-center gap-1.5 text-[10px]">
                    {f.hadStubs && (
                      <span className="px-2 py-0.5 rounded bg-[#2B1A42] text-[#E0AAFF]">Personalized Stub Completed</span>
                    )}
                    {f.hadDefect && (
                      <span className="px-2 py-0.5 rounded bg-[#12332B] text-[#6EE7B7]">Automind-wb Repaired</span>
                    )}
                  </div>
                </div>
              ))}
            </div>

            {record.repairHistory.length > 0 && (
              <div className="space-y-2">
                <h4 className="text-xs font-semibold uppercase tracking-wider text-[#B5A0CB]">
                  Verified Repair Ledger ({record.repairHistory.length})
                </h4>
                {record.repairHistory.map((r, idx) => (
                  <div key={idx} className="p-3 rounded-xl bg-[#140E22] border border-[#2B1F43] text-xs space-y-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono text-[#E0AAFF]">{r.file}</span>
                      <span className="text-[10px] text-[#34D399]">{r.faultCategory}</span>
                    </div>
                    <p className="text-[11px] text-[#C8B4DC]">Observed failure: {r.observedFailure}</p>
                    <p className="text-[11px] text-[#6EE7B7]">Resolution: {r.repairApplied}</p>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {tab !== 'workbench' && !record && (
          <div className="p-5 rounded-xl bg-[#150F24] border border-[#2D2047] text-xs text-[#B5A0CB] flex items-center gap-2">
            <RefreshCw className="w-4 h-4 text-[#C084FC]" />
            <span>Constructed via Personalized Constructor · Endpoint: {app.mountedEndpoint ?? 'live mounted'}</span>
          </div>
        )}
      </div>
    </div>
  );
}
