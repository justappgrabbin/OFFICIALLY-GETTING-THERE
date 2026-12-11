import React, { useEffect, useMemo, useState } from 'react';
import {
  BookOpen,
  FlaskConical,
  Plus,
  Save,
  Settings,
  Trash2,
  Waves,
} from 'lucide-react';
import { authFetch } from '../lib/firebase.ts';
import type {
  InstalledSharedAppRecord,
  LabExperimentEval,
  LabObservation,
  LiveTransitState,
  NotebookEntry,
  PersonalResonanceProfile,
} from '../types/automind.ts';

const LAB_SEVEN_METRICS = [
  { key: 'joy', label: 'Joy' },
  { key: 'trust', label: 'Trust' },
  { key: 'clarity', label: 'Clarity' },
  { key: 'energy', label: 'Energy' },
  { key: 'completion', label: 'Completion' },
  { key: 'synchronicity', label: 'Synchronicity' },
  { key: 'volatility', label: 'Volatility' },
] as const;

function computeEvidenceStage(count: number): {
  stage: 'Predicted' | 'Observed' | 'Replicated' | 'Generalized' | 'Established';
  color: string;
} {
  if (count >= 12) return { stage: 'Established', color: 'text-[#34D399]' };
  if (count >= 7) return { stage: 'Generalized', color: 'text-[#6EE7B7]' };
  if (count >= 4) return { stage: 'Replicated', color: 'text-[#E0AAFF]' };
  if (count >= 1) return { stage: 'Observed', color: 'text-[#C88FB8]' };
  return { stage: 'Predicted', color: 'text-[#9A84B8]' };
}

interface NotebookExperienceProps {
  userId: string;
  profile: PersonalResonanceProfile | null;
  liveTransit: LiveTransitState | null;
  entries: NotebookEntry[];
  installedApps?: InstalledSharedAppRecord[];
  standalone?: boolean;
  onSaveEntry: (entry: Partial<NotebookEntry> & { title: string; section: NotebookEntry['section']; body: string }) => Promise<void>;
  onDeleteEntry: (entryId: string) => Promise<void>;
  onOpenSettings: (section?: string) => void;
  onQuickOpenApp?: (appId: string) => void;
  draftSeed?: { gate?: number; note?: string } | null;
}

const SECTIONS: NotebookEntry['section'][] = [
  'Field Notes',
  'Consciousness Lab',
  'Positional Diagrams',
  'Address Grammar',
  'Indiverse Sketches',
];

export function NotebookExperience({
  userId,
  profile,
  liveTransit,
  entries,
  installedApps = [],
  standalone = false,
  onSaveEntry,
  onDeleteEntry,
  onOpenSettings,
  onQuickOpenApp,
  draftSeed,
}: NotebookExperienceProps) {
  const [activeSection, setActiveSection] = useState<NotebookEntry['section']>('Field Notes');
  const [selectedId, setSelectedId] = useState<string | null>(entries[0]?.id ?? null);
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [linkedGate, setLinkedGate] = useState<string>('');
  const [diagramKind, setDiagramKind] = useState<NotebookEntry['diagramKind']>('waveform');
  const [saving, setSaving] = useState(false);
  const [saveToast, setSaveToast] = useState<string | null>(null);

  // Consciousness Lab state (Original Resonance-Network LabEngine + 7 observation metrics)
  const [labExperiments, setLabExperiments] = useState<LabExperimentEval[]>([]);
  const [labObservations, setLabObservations] = useState<LabObservation[]>([]);
  const [selectedExpId, setSelectedExpId] = useState<string>('gate46-joy');
  const [metricScore, setMetricScore] = useState<number>(7);
  const [extraMetrics, setExtraMetrics] = useState<Record<string, number>>({
    joy: 7,
    trust: 6,
    clarity: 7,
    energy: 6,
    completion: 6,
    synchronicity: 5,
    volatility: 3,
  });
  const [showAllSevenMetrics, setShowAllSevenMetrics] = useState<boolean>(false);
  const [labNotes, setLabNotes] = useState<string>('');
  const [loggingObs, setLoggingObs] = useState(false);

  // Address Grammar workbench (strict 5-base)
  const [grammarText, setGrammarText] = useState('Harmonic observation in Semantic SpaceTime');
  const [grammarSentence, setGrammarSentence] = useState<string | null>(null);
  const [grammarKey, setGrammarKey] = useState<string | null>(null);

  const sectionEntries = useMemo(
    () => entries.filter((e) => e.section === activeSection),
    [entries, activeSection]
  );

  useEffect(() => {
    const current = entries.find((e) => e.id === selectedId) ?? sectionEntries[0] ?? null;
    if (current) {
      setSelectedId(current.id);
      setTitle(current.title);
      setBody(current.body);
      setLinkedGate(current.linkedGate ? String(current.linkedGate) : '');
      setDiagramKind(current.diagramKind ?? 'waveform');
    } else {
      setSelectedId(null);
      setTitle('');
      setBody('');
      setLinkedGate('');
      setDiagramKind('waveform');
    }
  }, [activeSection, entries.length]);

  useEffect(() => {
    if (draftSeed?.gate) {
      setActiveSection('Field Notes');
      setSelectedId(null);
      setTitle(`Gate ${draftSeed.gate} Observation`);
      setBody(draftSeed.note ?? '');
      setLinkedGate(String(draftSeed.gate));
      setDiagramKind('waveform');
    }
  }, [draftSeed]);

  const loadLab = async () => {
    try {
      const res = await authFetch(`/api/resonance/lab?userId=${encodeURIComponent(userId)}`);
      if (!res.ok) return;
      const data = await res.json();
      setLabExperiments(data.experiments ?? []);
      setLabObservations(data.observations ?? []);
    } catch {
      // ignore transient
    }
  };

  useEffect(() => {
    void loadLab();
  }, [userId, profile?.savedAt]);

  const selectEntry = (entry: NotebookEntry) => {
    setSelectedId(entry.id);
    setTitle(entry.title);
    setBody(entry.body);
    setLinkedGate(entry.linkedGate ? String(entry.linkedGate) : '');
    setDiagramKind(entry.diagramKind ?? 'waveform');
  };

  const handleNewPage = () => {
    setSelectedId(null);
    setTitle('');
    setBody('');
    setLinkedGate(liveTransit?.gatesByPlanet?.Sun ? String(liveTransit.gatesByPlanet.Sun.gate) : '');
    setDiagramKind(activeSection === 'Positional Diagrams' ? 'waveform' : 'none');
  };

  const handleSave = async () => {
    setSaving(true);
    setSaveToast(null);
    try {
      const gateNum = linkedGate.trim() ? Number(linkedGate) : null;
      await onSaveEntry({
        id: selectedId ?? undefined,
        title: title.trim() || 'Untitled Research Page',
        section: activeSection,
        body,
        linkedGate: gateNum && gateNum >= 1 && gateNum <= 64 ? gateNum : null,
        linkedGasKey: grammarKey,
        diagramKind,
      });
      setSaveToast('Saved to notebook');
      setTimeout(() => setSaveToast(null), 2200);
    } finally {
      setSaving(false);
    }
  };

  const handleLogObservation = async () => {
    const exp = labExperiments.find((e) => e.experiment.id === selectedExpId);
    if (!exp) return;
    setLoggingObs(true);
    try {
      const metricsPayload: Record<string, number> = showAllSevenMetrics
        ? { ...extraMetrics, [exp.experiment.metric]: metricScore }
        : { [exp.experiment.metric]: metricScore };
      const res = await authFetch('/api/resonance/lab/observations', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          userId,
          experimentId: exp.experiment.id,
          metrics: metricsPayload,
          notes: labNotes,
        }),
      });
      if (res.ok) {
        setLabNotes('');
        await loadLab();
        setSaveToast('Observation recorded');
        setTimeout(() => setSaveToast(null), 2200);
      }
    } finally {
      setLoggingObs(false);
    }
  };

  const handleResolveGrammar = async () => {
    const gateNum = linkedGate.trim() ? Number(linkedGate) : null;
    const payload: Record<string, unknown> = {
      name: title || 'notebook-entry',
      content: grammarText || body || 'research-note',
    };
    if (gateNum && gateNum >= 1 && gateNum <= 64) {
      payload.semanticAnchor = {
        gate: gateNum,
        evidenceNote: `Anchored to Gate ${gateNum} from Science Notebook`,
      };
    } else {
      payload.mode = 'execution-probe';
    }
    const res = await authFetch('/api/runtime/gas/resolve', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    if (res.ok) {
      const data = await res.json();
      setGrammarSentence(
        data.gasAddress?.grammar12SlotSentence ?? data.gasAddress?.unresolvedReason ?? null
      );
      setGrammarKey(data.gasAddress?.canonicalKey ?? null);
    }
  };

  // Build live 64-point harmonic waveform path from user's dominant Consciousness Field or transit
  const waveformPoints = useMemo(() => {
    const dominantName = profile?.dominant?.field ?? 'Mind';
    const raw = profile?.fields?.[dominantName]?.waveform;
    const arr =
      raw && raw.length === 64
        ? raw
        : Array.from({ length: 64 }, (_, i) => Math.sin((i / 64) * Math.PI * 4) * 0.45);
    return arr
      .map((val, idx) => {
        const x = (idx / 63) * 440;
        const y = 55 - val * 42;
        return `${x.toFixed(1)},${y.toFixed(1)}`;
      })
      .join(' ');
  }, [profile]);

  const activeExperiment = labExperiments.find((e) => e.experiment.id === selectedExpId) ?? labExperiments[0];

  return (
    <div className={`flex flex-col h-full bg-[#0B0812] text-[#F3EEF9] ${standalone ? 'min-h-screen' : ''}`}>
      {/* Tactile Notebook Header & Section Divider Tabs */}
      <header className="flex flex-wrap items-center justify-between gap-3 px-5 py-3 bg-[#140E21] border-b border-[#31234A]">
        <div className="flex items-center gap-3">
          <BookOpen className="w-5 h-5 text-[#C88FB8]" />
          <div>
            <h1 className="font-serif text-xl font-semibold tracking-tight text-[#F6F0FC] leading-none">
              AutoMind Laboratory Notebook
            </h1>
            <div className="text-[11px] text-[#A894C4] mt-0.5">
              {profile
                ? `${profile.name} · ${profile.humanDesign.type} · Dominant Field: ${profile.dominant?.field ?? 'Mind'}`
                : 'Personal research journal & Consciousness Lab'}
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {saveToast && <span className="text-xs text-[#34D399] font-medium">{saveToast}</span>}
          <button
            type="button"
            onClick={handleNewPage}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg bg-[#231938] hover:bg-[#32234F] border border-[#433068] text-[#F3EEF9] whitespace-nowrap shrink-0"
          >
            <Plus className="w-3.5 h-3.5" />
            New Page
          </button>
          {standalone && onQuickOpenApp && (
            <div className="hidden md:flex items-center gap-1 mr-1">
              {[
                { id: 'app-terminal', label: 'Terminal' },
                { id: 'app-youniverse-browser', label: 'Studio' },
                { id: 'app-resonance-network', label: 'Network' },
                { id: 'app-bodygraph', label: 'BodyGraph' },
              ].map((qa) => (
                <button
                  key={qa.id}
                  type="button"
                  onClick={() => onQuickOpenApp(qa.id)}
                  className="px-2.5 py-1.5 text-[11px] rounded-lg bg-[#1A1329] hover:bg-[#281D3F] border border-[#342652] text-[#C8B4E3]"
                >
                  {qa.label}
                </button>
              ))}
            </div>
          )}
          {standalone && (
            <button
              type="button"
              onClick={() => onOpenSettings('interface')}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg bg-[#1A1329] hover:bg-[#281D3F] border border-[#382954] text-[#D8B4FE] whitespace-nowrap shrink-0"
            >
              <Settings className="w-3.5 h-3.5" />
              Settings
            </button>
          )}
        </div>
      </header>

      {/* Binder Section Tabs */}
      <nav
        aria-label="Notebook sections"
        className="flex items-center gap-1 px-4 pt-2 bg-[#0F0B19] border-b border-[#2D2145] overflow-x-auto"
      >
        {SECTIONS.map((sec) => {
          const active = activeSection === sec;
          return (
            <button
              key={sec}
              type="button"
              onClick={() => setActiveSection(sec)}
              className={`px-3.5 py-2 text-xs font-medium rounded-t-lg border-t border-x transition-colors whitespace-nowrap shrink-0 ${
                active
                  ? 'bg-[#161024] border-[#4A356E] text-[#F5EFFC] -mb-px pb-2.5'
                  : 'bg-[#110C1C] border-transparent text-[#9D89B9] hover:text-[#E5DAF5]'
              }`}
            >
              {sec}
            </button>
          );
        })}
      </nav>

      {/* Open Two-Page Spread */}
      <div className="flex-1 overflow-y-auto lg:overflow-hidden grid grid-cols-1 lg:grid-cols-12 min-w-0">
        {/* Left Folio: Page Index or Lab Experiment Selector */}
        <aside className="lg:col-span-4 bg-[#120D1E] border-b lg:border-b-0 lg:border-r border-[#2D2145] lg:overflow-y-auto p-4 space-y-4 min-w-0">
          {activeSection === 'Consciousness Lab' ? (
            <div className="space-y-3">
              {installedApps.length > 0 && onQuickOpenApp && (
                <div className="p-3 rounded-xl bg-[#161028] border border-[#3B2860] space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-semibold uppercase tracking-wider text-[#34D399]">
                      Installed Lab Instruments ({installedApps.length})
                    </span>
                    <span className="text-[10px] text-[#A592BA]">Shared Library</span>
                  </div>
                  {installedApps.map((inst) => (
                    <button
                      key={inst.id}
                      type="button"
                      onClick={() => onQuickOpenApp(inst.id)}
                      className="w-full text-left p-2.5 rounded-lg bg-[#100B1C] hover:bg-[#1E1534] border border-[#2E204A] flex items-center justify-between gap-2"
                    >
                      <div className="min-w-0">
                        <div className="text-xs font-medium text-[#F5EEFC] truncate">{inst.name}</div>
                        <div className="text-[10px] text-[#9A84B8] truncate">
                          {inst.dimension} · v{inst.version} · {inst.morphology.constituentFiles.length} files
                        </div>
                      </div>
                      <span className="text-[11px] text-[#6EE7B7] shrink-0">Open →</span>
                    </button>
                  ))}
                </div>
              )}
              <div className="flex items-center justify-between">
                <h2 className="font-serif text-lg font-semibold text-[#F3EEF9] flex items-center gap-2">
                  <FlaskConical className="w-4 h-4 text-[#C084FC]" />
                  Six Lab Experiments
                </h2>
                <span className="text-[11px] text-[#9A84B8]">LabEngine.js</span>
              </div>
              <div className="space-y-2">
                {labExperiments.map((item) => {
                  const selected = item.experiment.id === activeExperiment?.experiment.id;
                  return (
                    <button
                      key={item.experiment.id}
                      type="button"
                      onClick={() => setSelectedExpId(item.experiment.id)}
                      className={`w-full text-left p-3 rounded-xl border transition-colors ${
                        selected
                          ? 'bg-[#221738] border-[#7B2CBF]'
                          : 'bg-[#171126] border-[#2C2142] hover:border-[#49366B]'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-semibold text-[#F3EEF9] truncate">
                          {item.experiment.title}
                        </span>
                        <span
                          className={`text-[11px] font-mono shrink-0 ${
                            item.status === 'active-window'
                              ? 'text-[#34D399]'
                              : item.status === 'natal-gate-active'
                              ? 'text-[#D8B4FE]'
                              : 'text-[#9A84B8]'
                          }`}
                        >
                          Gate {item.experiment.gate}
                        </span>
                      </div>
                      <div className="text-[11px] text-[#A995C5] mt-1">
                        {item.experiment.field} · {item.experiment.planet} transit ·{' '}
                        <span className="capitalize">{item.status.replace(/-/g, ' ')}</span>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          ) : (
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="font-serif text-lg font-semibold text-[#F3EEF9]">
                  {activeSection}
                </h2>
                <span className="text-xs font-mono tabular-nums text-[#9A84B8]">
                  {sectionEntries.length} page{sectionEntries.length === 1 ? '' : 's'}
                </span>
              </div>

              {sectionEntries.length === 0 ? (
                <div className="p-4 rounded-xl bg-[#181226] border border-[#2D2145] text-xs text-[#A894C4] space-y-2">
                  <p>No pages in {activeSection} yet.</p>
                  <button
                    type="button"
                    onClick={handleNewPage}
                    className="text-[#D8B4FE] underline underline-offset-2"
                  >
                    Create first page
                  </button>
                </div>
              ) : (
                <div className="space-y-2">
                  {sectionEntries.map((entry) => (
                    <button
                      key={entry.id}
                      type="button"
                      onClick={() => selectEntry(entry)}
                      className={`w-full text-left p-3 rounded-xl border transition-colors ${
                        selectedId === entry.id
                          ? 'bg-[#221738] border-[#7B2CBF]'
                          : 'bg-[#171126] border-[#2B2040] hover:border-[#49366B]'
                      }`}
                    >
                      <div className="text-xs font-semibold text-[#F3EEF9] truncate">
                        {entry.title}
                      </div>
                      <div className="text-[11px] text-[#9A84B8] mt-1 line-clamp-2">
                        {entry.body || 'Empty page'}
                      </div>
                      <div className="text-[10px] font-mono text-[#8672A3] mt-1.5 flex items-center justify-between">
                        <span>{new Date(entry.updatedAt).toLocaleDateString()}</span>
                        {entry.linkedGate ? <span>Gate {entry.linkedGate}</span> : null}
                      </div>
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* Live Transit Stamp Reference */}
          {liveTransit && (
            <div className="pt-3 border-t border-[#281E3E] space-y-1.5 text-xs">
              <div className="text-[#C88FB8] font-medium">Current Sky Anchor (5-Base)</div>
              <div className="font-mono text-[11px] text-[#B6A4CC] space-y-1">
                {['Sun', 'Earth', 'Moon'].map((planet) => {
                  const act = liveTransit.gatesByPlanet[planet];
                  if (!act) return null;
                  return (
                    <div key={planet} className="flex items-center justify-between">
                      <span>{planet}</span>
                      <span className="tabular-nums text-[#E0AAFF]">
                        G{act.gate}.{act.line} · B{act.base}/5 · {act.zodiacSign}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </aside>

        {/* Right Folio: Ruled Notebook Sheet or Active Experiment Sheet */}
        <main className="lg:col-span-8 flex overflow-y-auto">
          <div className="hidden lg:block w-3 shrink-0 notebook-spine" aria-hidden="true" />

          {activeSection === 'Consciousness Lab' && activeExperiment ? (
            <div className="flex-1 notebook-paper p-6 pl-14 space-y-6 overflow-y-auto">
              <div className="space-y-1">
                <div className="text-xs text-[#C88FB8]">
                  Experimental Protocol · {activeExperiment.experiment.field} Field · Gate{' '}
                  {activeExperiment.experiment.gate} ({activeExperiment.experiment.planet} Transit)
                </div>
                <h2 className="font-serif text-3xl font-semibold text-[#F6F0FC]">
                  {activeExperiment.experiment.title}
                </h2>
                <p className="text-sm text-[#CBBCE0] leading-relaxed max-w-2xl">
                  {activeExperiment.experiment.hypothesis}
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 py-3 border-y border-[#352652] text-xs">
                <div>
                  <div className="text-[#9A84B8]">Your Natal Gate {activeExperiment.experiment.gate}</div>
                  <div className="font-semibold mt-0.5 text-[#F3EEF9]">
                    {activeExperiment.natalActive ? 'Active in your chart' : 'Open / not natal'}
                  </div>
                </div>
                <div>
                  <div className="text-[#9A84B8]">Live {activeExperiment.experiment.planet} Transit</div>
                  <div className="font-mono mt-0.5 text-[#E0AAFF]">
                    {activeExperiment.transit
                      ? `Gate ${activeExperiment.transit.gate}.${activeExperiment.transit.line} (${activeExperiment.transit.keyword})`
                      : 'Calculating'}
                  </div>
                </div>
                <div>
                  <div className="text-[#9A84B8]">Window Classification</div>
                  <div
                    className={`font-semibold mt-0.5 capitalize ${
                      activeExperiment.status === 'active-window'
                        ? 'text-[#34D399]'
                        : 'text-[#D8B4FE]'
                    }`}
                  >
                    {activeExperiment.status.replace(/-/g, ' ')}
                  </div>
                </div>
              </div>

              {/* Stellar Lab Empirical Evidence Stage + Trend */}
              {(() => {
                const expLogs = labObservations.filter(
                  (o) => o.experimentId === activeExperiment.experiment.id
                );
                const ev = computeEvidenceStage(expLogs.length);
                const points = [...expLogs]
                  .reverse()
                  .map((o) => Number(o.metrics[activeExperiment.experiment.metric] ?? Object.values(o.metrics)[0] ?? 5));
                return (
                  <div className="bg-[#150F24]/95 border border-[#32244F] rounded-xl p-4 max-w-2xl space-y-2.5">
                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                      <span className="text-[#B6A4CC]">
                        Stellar Lab Evidence Stage:{' '}
                        <strong className={ev.color}>{ev.stage}</strong>
                      </span>
                      <span className="font-mono text-[11px] text-[#9A84B8]">
                        {expLogs.length} observation{expLogs.length === 1 ? '' : 's'} logged
                      </span>
                    </div>
                    <div className="grid grid-cols-5 gap-1 text-[10px] text-center">
                      {(['Predicted', 'Observed', 'Replicated', 'Generalized', 'Established'] as const).map(
                        (st) => (
                          <div
                            key={st}
                            className={`py-1 rounded border ${
                              ev.stage === st
                                ? 'bg-[#2C1E4B] border-[#C084FC]/70 text-[#F5EEFF] font-medium'
                                : 'bg-[#100B1C] border-[#261B3E] text-[#846FA3]'
                            }`}
                          >
                            {st}
                          </div>
                        )
                      )}
                    </div>
                    {points.length >= 2 && (
                      <svg viewBox="0 0 360 56" className="w-full h-14 pt-1">
                        <line x1="0" y1="28" x2="360" y2="28" stroke="#2D2047" strokeDasharray="3 3" />
                        <polyline
                          fill="none"
                          stroke="#34D399"
                          strokeWidth="2"
                          points={points
                            .map((val, i) => {
                              const x = (i / Math.max(1, points.length - 1)) * 350 + 5;
                              const y = 50 - (Math.max(1, Math.min(10, val)) / 10) * 44;
                              return `${x.toFixed(1)},${y.toFixed(1)}`;
                            })
                            .join(' ')}
                        />
                      </svg>
                    )}
                  </div>
                );
              })()}

              {/* Log Observation Form */}
              <div className="bg-[#181128]/90 border border-[#382857] rounded-xl p-5 space-y-4 max-w-2xl">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="text-sm font-semibold text-[#F3EEF9]">
                    Record Empirical Observation
                  </h3>
                  <button
                    type="button"
                    onClick={() => setShowAllSevenMetrics((v) => !v)}
                    className="text-[11px] text-[#D8B4FE] hover:underline"
                  >
                    {showAllSevenMetrics ? 'Primary metric only' : 'Expand all 7 lab metrics'}
                  </button>
                </div>
                <div className="space-y-2">
                  <div className="flex items-center justify-between text-xs">
                    <label htmlFor="lab-metric-slider" className="text-[#CBBCE0] capitalize">
                      {activeExperiment.experiment.metric} rating (1–10)
                    </label>
                    <span className="font-mono tabular-nums text-sm font-semibold text-[#E0AAFF]">
                      {metricScore} / 10
                    </span>
                  </div>
                  <input
                    id="lab-metric-slider"
                    type="range"
                    min={1}
                    max={10}
                    value={metricScore}
                    onChange={(e) => setMetricScore(Number(e.target.value))}
                    className="w-full accent-[#A855F7]"
                  />
                </div>

                {showAllSevenMetrics && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 border-t border-[#2E2148]">
                    {LAB_SEVEN_METRICS.map((m) => (
                      <div key={m.key} className="space-y-1">
                        <div className="flex items-center justify-between text-[11px] text-[#B6A4CC]">
                          <span>{m.label}</span>
                          <span className="font-mono text-[#E0AAFF]">{extraMetrics[m.key]}/10</span>
                        </div>
                        <input
                          type="range"
                          min={1}
                          max={10}
                          value={extraMetrics[m.key]}
                          onChange={(e) =>
                            setExtraMetrics((prev) => ({ ...prev, [m.key]: Number(e.target.value) }))
                          }
                          className="w-full accent-[#34D399]"
                        />
                      </div>
                    ))}
                  </div>
                )}

                <textarea
                  rows={4}
                  value={labNotes}
                  onChange={(e) => setLabNotes(e.target.value)}
                  placeholder="Describe what you observed during this transit window..."
                  className="w-full px-3.5 py-2.5 text-sm bg-[#0F0B1A] border border-[#342650] rounded-lg text-[#F3EEF9] placeholder:text-[#7E6B9C] focus:outline-none focus:ring-2 focus:ring-[#9D4EDD]"
                />

                <button
                  type="button"
                  disabled={loggingObs}
                  onClick={() => void handleLogObservation()}
                  className="px-4 py-2 text-xs font-semibold rounded-lg bg-[#7B2CBF] hover:bg-[#9D4EDD] disabled:opacity-50 text-[#F3EEF9]"
                >
                  {loggingObs ? 'Recording...' : 'Log Observation'}
                </button>
              </div>

              {/* Recorded Observations Ledger */}
              <div className="space-y-2.5 max-w-2xl">
                <h3 className="text-xs font-semibold text-[#C88FB8]">
                  Logged Observations ({labObservations.filter((o) => o.experimentId === activeExperiment.experiment.id).length})
                </h3>
                {labObservations
                  .filter((o) => o.experimentId === activeExperiment.experiment.id)
                  .map((obs) => (
                    <div
                      key={obs.id}
                      className="p-3.5 rounded-lg bg-[#161024]/90 border border-[#2F2347] space-y-1 text-xs"
                    >
                      <div className="flex items-center justify-between text-[#A894C4]">
                        <span>{new Date(obs.createdAt).toLocaleString()}</span>
                        <span className="font-mono text-[#E0AAFF]">
                          {Object.entries(obs.metrics)
                            .map(([k, v]) => `${k}: ${v}/10`)
                            .join(' · ')}
                        </span>
                      </div>
                      <p className="text-[#F3EEF9]">{obs.notes || 'Numeric rating logged.'}</p>
                    </div>
                  ))}
              </div>
            </div>
          ) : (
            <div className="flex-1 notebook-paper p-6 pl-14 space-y-5 overflow-y-auto">
              {/* Page Title & Metadata Controls */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-[#342552] pb-3">
                <input
                  type="text"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="Page Title..."
                  className="flex-1 bg-transparent font-serif text-3xl font-semibold text-[#F6F0FC] placeholder:text-[#6E5C8A] focus:outline-none"
                />
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    disabled={saving}
                    onClick={() => void handleSave()}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-lg bg-[#7B2CBF] hover:bg-[#9D4EDD] disabled:opacity-50 text-[#F3EEF9] whitespace-nowrap shrink-0"
                  >
                    <Save className="w-3.5 h-3.5" />
                    {saving ? 'Saving...' : 'Save Page'}
                  </button>
                  {selectedId && (
                    <button
                      type="button"
                      onClick={() => void onDeleteEntry(selectedId)}
                      aria-label="Delete page"
                      className="p-2 rounded-lg bg-[#1D152E] hover:bg-rose-950/70 border border-[#342552] text-[#C88FB8] hover:text-rose-300"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              </div>

              {/* Quiet Inline Stamp Row */}
              <div className="flex flex-wrap items-center gap-4 text-xs text-[#B6A4CC]">
                <label className="flex items-center gap-2">
                  <span>Gate anchor:</span>
                  <input
                    type="number"
                    min={1}
                    max={64}
                    value={linkedGate}
                    onChange={(e) => setLinkedGate(e.target.value)}
                    placeholder="1–64"
                    className="w-16 px-2 py-1 font-mono bg-[#181128] border border-[#362754] rounded text-[#F3EEF9]"
                  />
                </label>

                <label className="flex items-center gap-2">
                  <span>Diagram:</span>
                  <select
                    value={diagramKind ?? 'none'}
                    onChange={(e) => setDiagramKind(e.target.value as NotebookEntry['diagramKind'])}
                    className="px-2.5 py-1 bg-[#181128] border border-[#362754] rounded text-[#F3EEF9]"
                  >
                    <option value="waveform">64-Gate Harmonic Waveform</option>
                    <option value="phase-orbit">5D Semantic Phase Orbit</option>
                    <option value="none">Writing Only</option>
                  </select>
                </label>
              </div>

              {/* Embedded Interactive Scientific Diagram */}
              {diagramKind === 'waveform' && (
                <div className="p-4 rounded-xl bg-[#120D1F]/90 border border-[#352652] space-y-2 max-w-2xl">
                  <div className="flex items-center justify-between text-xs text-[#C88FB8]">
                    <span className="flex items-center gap-1.5 font-medium">
                      <Waves className="w-3.5 h-3.5" />
                      64-Gate Harmonic Field Waveform ({profile?.dominant?.field ?? 'Transit Baseline'})
                    </span>
                    <span className="font-mono tabular-nums text-[#9A84B8]">
                      Coherence {profile ? `${(profile.coherence * 100).toFixed(1)}%` : 'Unregistered'}
                    </span>
                  </div>
                  <svg viewBox="0 0 440 110" className="w-full h-24">
                    <line x1="0" y1="55" x2="440" y2="55" stroke="#31234A" strokeDasharray="3 3" />
                    <polyline
                      fill="none"
                      stroke="#C084FC"
                      strokeWidth="2"
                      points={waveformPoints}
                    />
                  </svg>
                </div>
              )}

              {diagramKind === 'phase-orbit' && (
                <div className="p-4 rounded-xl bg-[#120D1F]/90 border border-[#352652] space-y-2 max-w-2xl">
                  <div className="text-xs text-[#C88FB8] font-medium">
                    Five-Dimension Semantic SpaceTime Sketch (Movement · Evolution · Being · Design · Space)
                  </div>
                  <svg viewBox="0 0 440 120" className="w-full h-28">
                    {[
                      { label: 'Movement', x: 56, y: 60 },
                      { label: 'Evolution', x: 138, y: 34 },
                      { label: 'Being', x: 220, y: 84 },
                      { label: 'Design', x: 302, y: 34 },
                      { label: 'Space', x: 384, y: 60 },
                    ].map((node, i, arr) => (
                      <g key={node.label}>
                        {i < arr.length - 1 && (
                          <line
                            x1={node.x}
                            y1={node.y}
                            x2={arr[i + 1].x}
                            y2={arr[i + 1].y}
                            stroke="#5C3B8C"
                            strokeWidth="1.5"
                          />
                        )}
                        <circle cx={node.x} cy={node.y} r="14" fill="#25183C" stroke="#C88FB8" strokeWidth="1.5" />
                        <text x={node.x} y={node.y + 28} textAnchor="middle" fontSize="10" fill="#D8B4FE">
                          {node.label}
                        </text>
                      </g>
                    ))}
                  </svg>
                </div>
              )}

              {/* Optional 5-Base Address Grammar Helper when in Address Grammar section */}
              {activeSection === 'Address Grammar' && (
                <div className="p-4 rounded-xl bg-[#171026]/95 border border-[#3B2A5A] space-y-3 max-w-2xl">
                  <div className="text-xs font-semibold text-[#D8B4FE]">
                    Five-Base Generative Grammar Stamp
                  </div>
                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={grammarText}
                      onChange={(e) => setGrammarText(e.target.value)}
                      className="flex-1 px-3 py-1.5 text-xs bg-[#0E0A17] border border-[#352652] rounded-lg text-[#F3EEF9]"
                    />
                    <button
                      type="button"
                      onClick={() => void handleResolveGrammar()}
                      className="px-3.5 py-1.5 text-xs font-medium rounded-lg bg-[#6D28D9] hover:bg-[#7C3AED] text-[#F3EEF9] whitespace-nowrap shrink-0"
                    >
                      Generate 5-Base Sentence
                    </button>
                  </div>
                  {grammarSentence && (
                    <div className="space-y-1 text-xs">
                      <div className="text-[#F3EEF9] leading-relaxed">{grammarSentence}</div>
                      <div className="font-mono text-[11px] text-[#9A84B8]">{grammarKey}</div>
                    </div>
                  )}
                </div>
              )}

              {/* Ruled Writing Area */}
              <textarea
                rows={14}
                value={body}
                onChange={(e) => setBody(e.target.value)}
                placeholder="Write observations, positional relationships, or research notes..."
                className="w-full max-w-3xl bg-transparent text-[15px] leading-[32px] text-[#F3EEF9] placeholder:text-[#6E5C8A] focus:outline-none resize-y"
              />
            </div>
          )}
        </main>
      </div>
    </div>
  );
}
