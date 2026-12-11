import React, { useEffect, useMemo, useState } from 'react';
import {
  BookOpen,
  ChevronDown,
  FlaskConical,
  List,
  Plus,
  Save,
  Settings,
  Sparkles,
  Trash2,
  Waves,
  X,
} from 'lucide-react';
import { authFetch } from '../lib/firebase.ts';
import {
  getGateCultivationNote,
  getTypeGuide,
  getAuthorityGuide,
} from '../lib/humanDesignCultivation.ts';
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
  onSaveEntry: (
    entry: Partial<NotebookEntry> & {
      title: string;
      section: NotebookEntry['section'];
      body: string;
    }
  ) => Promise<void>;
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
  const [drawerOpen, setDrawerOpen] = useState(false);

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
    if (current && current.section === activeSection) {
      setSelectedId(current.id);
      setTitle(current.title);
      setBody(current.body);
      setLinkedGate(current.linkedGate ? String(current.linkedGate) : '');
      setDiagramKind(current.diagramKind ?? 'waveform');
    } else if (sectionEntries[0]) {
      const first = sectionEntries[0];
      setSelectedId(first.id);
      setTitle(first.title);
      setBody(first.body);
      setLinkedGate(first.linkedGate ? String(first.linkedGate) : '');
      setDiagramKind(first.diagramKind ?? 'waveform');
    } else {
      setSelectedId(null);
      setTitle('');
      setBody('');
      setLinkedGate('');
      setDiagramKind(activeSection === 'Positional Diagrams' ? 'waveform' : 'none');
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
    setDrawerOpen(false);
  };

  const handleNewPage = () => {
    setSelectedId(null);
    setTitle('');
    setBody('');
    setLinkedGate(liveTransit?.gatesByPlanet?.Sun ? String(liveTransit.gatesByPlanet.Sun.gate) : '');
    setDiagramKind(activeSection === 'Positional Diagrams' ? 'waveform' : 'none');
    setDrawerOpen(false);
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
      setSaveToast('Saved');
      setTimeout(() => setSaveToast(null), 2200);
    } finally {
      setSaving(false);
    }
  };

  const handleLogObservation = async () => {
    const exp = labExperiments.find((e) => e.experiment.id === selectedExpId) ?? labExperiments[0];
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
        setSaveToast('Logged');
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

  const activeExperiment =
    labExperiments.find((e) => e.experiment.id === selectedExpId) ?? labExperiments[0];

  const typeGuide = getTypeGuide(profile?.humanDesign.type);
  const authorityGuide = getAuthorityGuide(profile?.humanDesign.authority);
  const parsedGateNum = linkedGate.trim() ? Number(linkedGate) : null;
  const activeGateGuide =
    parsedGateNum && parsedGateNum >= 1 && parsedGateNum <= 64
      ? getGateCultivationNote(parsedGateNum)
      : null;

  const insertReflectionPrompt = (promptText: string) => {
    setBody((prev) => (prev.trim() ? `${prev.trim()}\n\n${promptText}\n` : `${promptText}\n`));
  };

  // Shared sidebar/drawer content (used inline on desktop `lg:` and as a full-height sheet on mobile `< lg`)
  const renderIndexContent = () => (
    <div className="space-y-4">
      {activeSection === 'Consciousness Lab' ? (
        <div className="space-y-3">
          {installedApps.length > 0 && onQuickOpenApp && (
            <div className="p-3 rounded-xl bg-[#161028] border border-[#3B2860] space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold uppercase tracking-wider text-[#34D399]">
                  Lab Instruments ({installedApps.length})
                </span>
                <span className="text-[11px] text-[#A592BA]">Shared Library</span>
              </div>
              {installedApps.map((inst) => (
                <button
                  key={inst.id}
                  type="button"
                  onClick={() => {
                    setDrawerOpen(false);
                    onQuickOpenApp(inst.id);
                  }}
                  className="w-full min-h-[46px] text-left p-2.5 rounded-xl bg-[#100B1C] hover:bg-[#1E1534] border border-[#2E204A] flex items-center justify-between gap-2"
                >
                  <div className="min-w-0">
                    <div className="text-sm font-medium text-[#F5EEFC] truncate">{inst.name}</div>
                    <div className="text-xs text-[#9A84B8] truncate">
                      {inst.dimension} · v{inst.version}
                    </div>
                  </div>
                  <span className="text-xs text-[#6EE7B7] font-semibold shrink-0">Open →</span>
                </button>
              ))}
            </div>
          )}

          <div className="flex items-center justify-between">
            <h2 className="font-serif text-lg font-semibold text-[#F3EEF9] flex items-center gap-2">
              <FlaskConical className="w-4 h-4 text-[#C084FC]" />
              Six Lab Experiments
            </h2>
            <span className="text-xs text-[#9A84B8]">Tap to study</span>
          </div>

          <div className="space-y-2">
            {labExperiments.map((item) => {
              const selected = item.experiment.id === activeExperiment?.experiment.id;
              return (
                <button
                  key={item.experiment.id}
                  type="button"
                  onClick={() => {
                    setSelectedExpId(item.experiment.id);
                    setDrawerOpen(false);
                  }}
                  className={`w-full min-h-[56px] text-left p-3 rounded-xl border transition-colors ${
                    selected
                      ? 'bg-[#221738] border-[#7B2CBF]'
                      : 'bg-[#171126] border-[#2C2142] hover:border-[#49366B]'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-sm font-semibold text-[#F3EEF9] truncate">
                      {item.experiment.title}
                    </span>
                    <span
                      className={`text-xs font-mono shrink-0 ${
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
                  <div className="text-xs text-[#A995C5] mt-1">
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
            <h2 className="font-serif text-lg font-semibold text-[#F3EEF9]">{activeSection}</h2>
            <span className="text-xs font-mono tabular-nums text-[#9A84B8]">
              {sectionEntries.length} page{sectionEntries.length === 1 ? '' : 's'}
            </span>
          </div>

          {sectionEntries.length === 0 ? (
            <div className="p-4 rounded-xl bg-[#181226] border border-[#2D2145] text-sm text-[#A894C4] space-y-2">
              <p>No pages in {activeSection} yet.</p>
              <button
                type="button"
                onClick={handleNewPage}
                className="text-[#D8B4FE] font-semibold underline underline-offset-2"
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
                  className={`w-full min-h-[56px] text-left p-3 rounded-xl border transition-colors ${
                    selectedId === entry.id
                      ? 'bg-[#221738] border-[#7B2CBF]'
                      : 'bg-[#171126] border-[#2B2040] hover:border-[#49366B]'
                  }`}
                >
                  <div className="text-sm font-semibold text-[#F3EEF9] truncate">{entry.title}</div>
                  <div className="text-xs text-[#9A84B8] mt-1 line-clamp-2">
                    {entry.body || 'Empty page'}
                  </div>
                  <div className="text-[11px] font-mono text-[#8672A3] mt-1.5 flex items-center justify-between">
                    <span>{new Date(entry.updatedAt).toLocaleDateString()}</span>
                    {entry.linkedGate ? <span>Gate {entry.linkedGate}</span> : null}
                  </div>
                </button>
              ))}
            </div>
          )}
        </div>
      )}

      {liveTransit && (
        <div className="pt-3 border-t border-[#281E3E] space-y-1.5 text-xs">
          <div className="text-[#C88FB8] font-semibold">Current Sky Anchor (5-Base)</div>
          <div className="font-mono text-xs text-[#B6A4CC] space-y-1">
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
    </div>
  );

  return (
    <div className="relative flex flex-col h-full min-h-0 bg-[#0B0812] text-[#F3EEF9]">
      {/* Compact Single-Row Notebook Header (NEVER eats half the screen) */}
      <header className="flex items-center justify-between gap-2 px-3 sm:px-4 py-2.5 bg-[#140E21] border-b border-[#31234A] shrink-0">
        <div className="flex items-center gap-2 min-w-0">
          <BookOpen className="w-5 h-5 text-[#C88FB8] shrink-0" />
          <div className="min-w-0">
            <h1 className="font-serif text-lg sm:text-xl font-semibold tracking-tight text-[#F6F0FC] leading-tight truncate">
              Laboratory Notebook
            </h1>
            {profile && (
              <p className="text-[11px] text-[#A894C4] truncate">
                {profile.name} · {profile.humanDesign.type} · {typeGuide.strategy}
              </p>
            )}
          </div>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          {saveToast && (
            <span className="text-xs text-[#34D399] font-semibold px-1.5">{saveToast}</span>
          )}
          <button
            type="button"
            onClick={handleNewPage}
            className="min-h-[38px] inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold rounded-xl bg-[#231938] hover:bg-[#32234F] border border-[#433068] text-[#F3EEF9] whitespace-nowrap"
          >
            <Plus className="w-4 h-4" />
            <span>New</span>
          </button>
          {standalone && onQuickOpenApp && (
            <div className="hidden md:flex items-center gap-1">
              {[
                { id: 'app-resonance-network', label: 'Network' },
                { id: 'app-bodygraph', label: 'BodyGraph' },
                { id: 'app-youniverse-browser', label: 'Studio' },
                { id: 'app-terminal', label: 'Terminal' },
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
          {standalone && (
            <button
              type="button"
              onClick={() => onOpenSettings('interface')}
              className="min-h-[38px] inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-xl bg-[#1A1329] hover:bg-[#281D3F] border border-[#382954] text-[#D8B4FE] whitespace-nowrap"
              title="Switch Interface (OS / Notebook / BodyGraph) or Edit Settings"
            >
              <Settings className="w-4 h-4" />
              <span className="hidden sm:inline">Interface &amp; Settings</span>
            </button>
          )}
        </div>
      </header>

      {/* Slim Binder Section Tabs */}
      <nav
        aria-label="Notebook sections"
        className="flex items-center gap-1 px-2.5 pt-1.5 bg-[#0F0B19] border-b border-[#2D2145] overflow-x-auto no-scrollbar shrink-0"
      >
        {SECTIONS.map((sec) => {
          const active = activeSection === sec;
          return (
            <button
              key={sec}
              type="button"
              onClick={() => setActiveSection(sec)}
              className={`min-h-[38px] px-3 py-1.5 text-xs sm:text-sm md:text-xs font-semibold rounded-t-xl border-t border-x transition-colors whitespace-nowrap shrink-0 ${
                active
                  ? 'bg-[#161024] border-[#4A356E] text-[#F5EFFC] -mb-px pb-2'
                  : 'bg-[#110C1C] border-transparent text-[#9D89B9] hover:text-[#E5DAF5]'
              }`}
            >
              {sec}
            </button>
          );
        })}
      </nav>

      {/* Mobile Slim Page / Experiment Switcher Bar (< lg only) — opens clean slide-up drawer instead of cutting screen in half! */}
      <div className="lg:hidden flex items-center justify-between gap-2 px-3 py-2 bg-[#130D20] border-b border-[#2A1E42] shrink-0">
        <button
          type="button"
          onClick={() => setDrawerOpen(true)}
          className="flex-1 min-h-[40px] flex items-center justify-between gap-2 px-3 py-1.5 rounded-xl bg-[#1C142E] border border-[#3C2B5F] text-left"
        >
          <span className="flex items-center gap-2 min-w-0">
            <List className="w-4 h-4 text-[#C084FC] shrink-0" />
            <span className="text-xs font-semibold text-[#F5EEFC] truncate">
              {activeSection === 'Consciousness Lab'
                ? activeExperiment
                  ? `Experiment: ${activeExperiment.experiment.title}`
                  : 'Choose Experiment (6)'
                : title.trim()
                ? title.trim()
                : `Pages in ${activeSection} (${sectionEntries.length})`}
            </span>
          </span>
          <span className="flex items-center gap-1 text-[11px] text-[#C88FB8] shrink-0">
            <span>
              {activeSection === 'Consciousness Lab'
                ? `${labExperiments.length} labs`
                : `${sectionEntries.length} pages`}
            </span>
            <ChevronDown className="w-4 h-4" />
          </span>
        </button>

        {activeSection !== 'Consciousness Lab' && (
          <button
            type="button"
            disabled={saving}
            onClick={() => void handleSave()}
            className="min-h-[40px] inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold rounded-xl bg-[#7B2CBF] hover:bg-[#9D4EDD] disabled:opacity-50 text-white shrink-0"
          >
            <Save className="w-4 h-4" />
            <span>{saving ? '...' : 'Save'}</span>
          </button>
        )}
      </div>

      {/* Main Content Area: Full-Height Single Column on Phone, Classic Two-Page Spread on Desktop (`lg:`) */}
      <div className="flex-1 min-h-0 flex lg:grid lg:grid-cols-12 overflow-hidden">
        {/* Desktop Left Folio Index (`lg+` only — hidden on mobile so it NEVER cuts the screen in half!) */}
        <aside className="hidden lg:block lg:col-span-4 bg-[#120D1E] border-r border-[#2D2145] overflow-y-auto p-4 min-w-0">
          {renderIndexContent()}
        </aside>

        {/* Full-Height Interactive Sheet (100% width & height on phone, 8 cols on desktop) */}
        <main className="flex-1 lg:col-span-8 flex min-h-0 min-w-0 overflow-hidden">
          <div className="hidden lg:block w-3 shrink-0 notebook-spine" aria-hidden="true" />

          {activeSection === 'Consciousness Lab' && activeExperiment ? (
            <div className="flex-1 min-h-0 notebook-paper p-4 sm:p-6 lg:pl-14 space-y-5 overflow-y-auto pb-10">
              <div className="space-y-1.5">
                <div className="text-xs font-medium text-[#C88FB8]">
                  Experimental Protocol · {activeExperiment.experiment.field} Field · Gate{' '}
                  {activeExperiment.experiment.gate} ({activeExperiment.experiment.planet} Transit)
                </div>
                <h2 className="font-serif text-2xl sm:text-3xl font-semibold text-[#F6F0FC]">
                  {activeExperiment.experiment.title}
                </h2>
                <p className="text-sm text-[#D6C7EA] leading-relaxed max-w-2xl">
                  {activeExperiment.experiment.hypothesis}
                </p>
                {(() => {
                  const gNote = getGateCultivationNote(activeExperiment.experiment.gate);
                  return (
                    <div className="p-3 rounded-xl bg-[#161026]/90 border border-[#38275A] text-xs text-[#CDBCE2] leading-relaxed max-w-2xl">
                      <span className="font-semibold text-[#E0AAFF]">
                        Gate {activeExperiment.experiment.gate} ({gNote.name}) Self-Cultivation Context:{' '}
                      </span>
                      {gNote.channels[0]
                        ? `${gNote.channels[0].description} Notice how this shows up alongside your ${typeGuide.type} strategy (${typeGuide.strategy}) and ${authorityGuide.authority}.`
                        : `Observe how Gate ${activeExperiment.experiment.gate} interacts with your ${typeGuide.strategy} strategy today.`}
                    </div>
                  );
                })()}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 py-3 border-y border-[#352652] text-xs">
                <div>
                  <div className="text-[#9A84B8]">Your Natal Gate {activeExperiment.experiment.gate}</div>
                  <div className="font-semibold mt-0.5 text-[#F3EEF9]">
                    {activeExperiment.natalActive ? 'Active in your chart' : 'Open / receptively sampled'}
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
                  .map((o) =>
                    Number(
                      o.metrics[activeExperiment.experiment.metric] ??
                        Object.values(o.metrics)[0] ??
                        5
                    )
                  );
                return (
                  <div className="bg-[#150F24]/95 border border-[#32244F] rounded-xl p-4 max-w-2xl space-y-2.5">
                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                      <span className="text-[#B6A4CC]">
                        Stellar Lab Evidence Stage:{' '}
                        <strong className={ev.color}>{ev.stage}</strong>
                      </span>
                      <span className="font-mono text-xs text-[#9A84B8]">
                        {expLogs.length} observation{expLogs.length === 1 ? '' : 's'} logged
                      </span>
                    </div>
                    <div className="grid grid-cols-5 gap-1 text-[10px] text-center">
                      {(
                        ['Predicted', 'Observed', 'Replicated', 'Generalized', 'Established'] as const
                      ).map((st) => (
                        <div
                          key={st}
                          className={`py-1.5 rounded border ${
                            ev.stage === st
                              ? 'bg-[#2C1E4B] border-[#C084FC]/70 text-[#F5EEFF] font-semibold'
                              : 'bg-[#100B1C] border-[#261B3E] text-[#846FA3]'
                          }`}
                        >
                          {st}
                        </div>
                      ))}
                    </div>
                    {points.length >= 2 && (
                      <svg viewBox="0 0 360 56" className="w-full h-14 pt-1">
                        <line
                          x1="0"
                          y1="28"
                          x2="360"
                          y2="28"
                          stroke="#2D2047"
                          strokeDasharray="3 3"
                        />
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
              <div className="bg-[#181128]/90 border border-[#382857] rounded-2xl p-4 sm:p-5 space-y-4 max-w-2xl">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="text-sm font-semibold text-[#F3EEF9]">
                    Record Empirical Observation
                  </h3>
                  <button
                    type="button"
                    onClick={() => setShowAllSevenMetrics((v) => !v)}
                    className="text-xs text-[#D8B4FE] font-medium hover:underline"
                  >
                    {showAllSevenMetrics ? 'Primary metric only' : 'All 7 metrics'}
                  </button>
                </div>
                <div className="space-y-2">
                  <div className="flex items-center justify-between text-xs">
                    <label htmlFor="lab-metric-slider" className="text-[#CBBCE0] capitalize">
                      {activeExperiment.experiment.metric} rating (1–10)
                    </label>
                    <span className="font-mono tabular-nums text-base font-semibold text-[#E0AAFF]">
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
                    className="w-full h-3 accent-[#A855F7]"
                  />
                </div>

                {showAllSevenMetrics && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 border-t border-[#2E2148]">
                    {LAB_SEVEN_METRICS.map((m) => (
                      <div key={m.key} className="space-y-1">
                        <div className="flex items-center justify-between text-xs text-[#B6A4CC]">
                          <span>{m.label}</span>
                          <span className="font-mono text-[#E0AAFF]">{extraMetrics[m.key]}/10</span>
                        </div>
                        <input
                          type="range"
                          min={1}
                          max={10}
                          value={extraMetrics[m.key]}
                          onChange={(e) =>
                            setExtraMetrics((prev) => ({
                              ...prev,
                              [m.key]: Number(e.target.value),
                            }))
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
                  placeholder="Describe what you observed in your energy, clarity, or interactions during this transit..."
                  className="w-full px-3.5 py-3 text-sm bg-[#0F0B1A] border border-[#342650] rounded-xl text-[#F3EEF9] placeholder:text-[#7E6B9C] focus:outline-none focus:ring-2 focus:ring-[#9D4EDD]"
                />

                <button
                  type="button"
                  disabled={loggingObs}
                  onClick={() => void handleLogObservation()}
                  className="w-full sm:w-auto min-h-[44px] px-5 py-2.5 text-sm font-semibold rounded-xl bg-[#7B2CBF] hover:bg-[#9D4EDD] disabled:opacity-50 text-[#F3EEF9]"
                >
                  {loggingObs ? 'Recording...' : 'Log Observation'}
                </button>
              </div>

              {/* Recorded Observations Ledger */}
              <div className="space-y-2.5 max-w-2xl">
                <h3 className="text-xs font-semibold text-[#C88FB8]">
                  Logged Observations (
                  {
                    labObservations.filter(
                      (o) => o.experimentId === activeExperiment.experiment.id
                    ).length
                  }
                  )
                </h3>
                {labObservations
                  .filter((o) => o.experimentId === activeExperiment.experiment.id)
                  .map((obs) => (
                    <div
                      key={obs.id}
                      className="p-3.5 rounded-xl bg-[#161024]/90 border border-[#2F2347] space-y-1 text-xs"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2 text-[#A894C4]">
                        <span>{new Date(obs.createdAt).toLocaleString()}</span>
                        <span className="font-mono text-[#E0AAFF]">
                          {Object.entries(obs.metrics)
                            .map(([k, v]) => `${k}: ${v}/10`)
                            .join(' · ')}
                        </span>
                      </div>
                      <p className="text-sm text-[#F3EEF9] leading-relaxed">
                        {obs.notes || 'Numeric rating logged.'}
                      </p>
                    </div>
                  ))}
              </div>
            </div>
          ) : (
            <div className="flex-1 min-h-0 notebook-paper p-4 sm:p-6 lg:pl-14 space-y-4 overflow-y-auto pb-12">
              {/* Page Title & Actions */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 border-b border-[#342552] pb-3">
                <input
                  type="text"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="Page Title..."
                  className="flex-1 bg-transparent font-serif text-2xl sm:text-3xl font-semibold text-[#F6F0FC] placeholder:text-[#6E5C8A] focus:outline-none min-w-0"
                />
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    disabled={saving}
                    onClick={() => void handleSave()}
                    className="hidden lg:inline-flex min-h-[40px] items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-xl bg-[#7B2CBF] hover:bg-[#9D4EDD] disabled:opacity-50 text-[#F3EEF9] whitespace-nowrap"
                  >
                    <Save className="w-4 h-4" />
                    {saving ? 'Saving...' : 'Save Page'}
                  </button>
                  {selectedId && (
                    <button
                      type="button"
                      onClick={() => void onDeleteEntry(selectedId)}
                      aria-label="Delete page"
                      className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-xl bg-[#1D152E] hover:bg-rose-950/70 border border-[#342552] text-[#C88FB8] hover:text-rose-300"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  )}
                </div>
              </div>

              {/* Metadata & Interactive Prompt Starters */}
              <div className="flex flex-wrap items-center gap-3 text-xs text-[#B6A4CC]">
                <label className="flex items-center gap-2">
                  <span>Gate anchor:</span>
                  <input
                    type="number"
                    min={1}
                    max={64}
                    value={linkedGate}
                    onChange={(e) => setLinkedGate(e.target.value)}
                    placeholder="1–64"
                    className="w-18 px-2.5 py-1.5 font-mono bg-[#181128] border border-[#362754] rounded-lg text-[#F3EEF9]"
                  />
                </label>

                <label className="flex items-center gap-2">
                  <span>Diagram:</span>
                  <select
                    value={diagramKind ?? 'none'}
                    onChange={(e) => setDiagramKind(e.target.value as NotebookEntry['diagramKind'])}
                    className="px-2.5 py-1.5 bg-[#181128] border border-[#362754] rounded-lg text-[#F3EEF9]"
                  >
                    <option value="waveform">64-Gate Waveform</option>
                    <option value="phase-orbit">5D Phase Orbit</option>
                    <option value="none">Writing Only</option>
                  </select>
                </label>
              </div>

              {/* Authentic Self-Cultivation Writing Prompts (tap to insert into page) */}
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="text-[11px] font-semibold text-[#C88FB8] mr-1 flex items-center gap-1">
                  <Sparkles className="w-3.5 h-3.5" />
                  Prompts:
                </span>
                {[
                  {
                    label: `${typeGuide.type} Strategy Check`,
                    text: `[${typeGuide.type} Strategy — ${typeGuide.strategy}]\nWhere today did I honor my strategy, and what shifted toward ${typeGuide.signature}?`,
                  },
                  {
                    label: `${authorityGuide.authority} Clarity`,
                    text: `[${authorityGuide.authority} Decision Check]\nDecision under consideration:\nWhat my authority is signaling right now:`,
                  },
                  {
                    label: 'Field Observation',
                    text: `[Empirical Field Note]\nWhat changed in my focus, energy, or environment today:\nOne adjustment to put myself in a stronger position tomorrow:`,
                  },
                ].map((p) => (
                  <button
                    key={p.label}
                    type="button"
                    onClick={() => insertReflectionPrompt(p.text)}
                    className="min-h-[34px] px-2.5 py-1 rounded-lg bg-[#1A122C] hover:bg-[#281C44] border border-[#3A295E] text-xs text-[#DFC8F7]"
                  >
                    + {p.label}
                  </button>
                ))}
              </div>

              {activeGateGuide && (
                <div className="p-3.5 rounded-xl bg-[#161026]/90 border border-[#39285C] text-xs space-y-1 max-w-2xl">
                  <div className="font-semibold text-[#E0AAFF]">
                    Gate {parsedGateNum} · {activeGateGuide.name}
                  </div>
                  {activeGateGuide.channels.map((ch) => (
                    <p key={ch.partner} className="text-[#CBBCE0] leading-relaxed">
                      <span className="text-[#6EE7B7] font-medium">
                        Channel {parsedGateNum}–{ch.partner} ({ch.name} · {ch.capability}):
                      </span>{' '}
                      {ch.description}
                    </p>
                  ))}
                </div>
              )}

              {/* Embedded Interactive Scientific Diagram */}
              {diagramKind === 'waveform' && (
                <div className="p-3.5 rounded-xl bg-[#120D1F]/90 border border-[#352652] space-y-2 max-w-2xl">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#C88FB8]">
                    <span className="flex items-center gap-1.5 font-medium">
                      <Waves className="w-3.5 h-3.5" />
                      64-Gate Harmonic Waveform ({profile?.dominant?.field ?? 'Transit Baseline'})
                    </span>
                    <span className="font-mono tabular-nums text-[#9A84B8]">
                      Coherence {profile ? `${(profile.coherence * 100).toFixed(1)}%` : 'Unregistered'}
                    </span>
                  </div>
                  <svg viewBox="0 0 440 110" className="w-full h-24">
                    <line
                      x1="0"
                      y1="55"
                      x2="440"
                      y2="55"
                      stroke="#31234A"
                      strokeDasharray="3 3"
                    />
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
                <div className="p-3.5 rounded-xl bg-[#120D1F]/90 border border-[#352652] space-y-2 max-w-2xl">
                  <div className="text-xs text-[#C88FB8] font-medium">
                    Five-Dimension Semantic SpaceTime (Movement · Evolution · Being · Design · Space)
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
                        <circle
                          cx={node.x}
                          cy={node.y}
                          r="14"
                          fill="#25183C"
                          stroke="#C88FB8"
                          strokeWidth="1.5"
                        />
                        <text
                          x={node.x}
                          y={node.y + 28}
                          textAnchor="middle"
                          fontSize="10"
                          fill="#D8B4FE"
                        >
                          {node.label}
                        </text>
                      </g>
                    ))}
                  </svg>
                </div>
              )}

              {/* Optional 5-Base Address Grammar Helper */}
              {activeSection === 'Address Grammar' && (
                <div className="p-4 rounded-xl bg-[#171026]/95 border border-[#3B2A5A] space-y-3 max-w-2xl">
                  <div className="text-xs font-semibold text-[#D8B4FE]">
                    Five-Base Generative Grammar Stamp
                  </div>
                  <div className="flex flex-col sm:flex-row gap-2">
                    <input
                      type="text"
                      value={grammarText}
                      onChange={(e) => setGrammarText(e.target.value)}
                      className="flex-1 px-3 py-2 text-sm bg-[#0E0A17] border border-[#352652] rounded-xl text-[#F3EEF9]"
                    />
                    <button
                      type="button"
                      onClick={() => void handleResolveGrammar()}
                      className="min-h-[42px] px-4 py-2 text-xs font-semibold rounded-xl bg-[#6D28D9] hover:bg-[#7C3AED] text-[#F3EEF9] whitespace-nowrap shrink-0"
                    >
                      Generate 5-Base Sentence
                    </button>
                  </div>
                  {grammarSentence && (
                    <div className="space-y-1 text-xs">
                      <div className="text-sm text-[#F3EEF9] leading-relaxed">{grammarSentence}</div>
                      <div className="font-mono text-xs text-[#9A84B8] break-all">{grammarKey}</div>
                    </div>
                  )}
                </div>
              )}

              {/* Full-Width Participatory Ruled Writing Area */}
              <textarea
                rows={12}
                value={body}
                onChange={(e) => setBody(e.target.value)}
                placeholder="Write your reflections, experiments, strategy observations, or research notes right here..."
                className="w-full max-w-3xl min-h-[260px] bg-transparent text-base leading-[32px] text-[#F3EEF9] placeholder:text-[#7A6898] focus:outline-none resize-y"
              />
            </div>
          )}
        </main>
      </div>

      {/* Standalone Mobile Bottom Switcher when Notebook is chosen as the primary Computer Interface */}
      {standalone && onQuickOpenApp && (
        <nav
          aria-label="Notebook Interface Quick Switch"
          className="md:hidden grid grid-cols-5 items-center bg-[#120C1F]/95 border-t border-[#32234F] pb-safe shrink-0"
        >
          {[
            { id: 'settings', label: 'Interface', onClick: () => onOpenSettings('interface') },
            { id: 'network', label: 'Network', onClick: () => onQuickOpenApp('app-resonance-network') },
            { id: 'chart', label: 'Chart', onClick: () => onQuickOpenApp('app-bodygraph') },
            { id: 'studio', label: 'Studio', onClick: () => onQuickOpenApp('app-youniverse-browser') },
            { id: 'terminal', label: 'Terminal', onClick: () => onQuickOpenApp('app-terminal') },
          ].map((btn) => (
            <button
              key={btn.id}
              type="button"
              onClick={btn.onClick}
              className="min-h-[50px] py-1.5 text-xs font-medium text-[#C8B4DC] active:text-[#F5EEFC]"
            >
              {btn.label}
            </button>
          ))}
        </nav>
      )}

      {/* Mobile Slide-Up Index Drawer (Pages / Six Lab Experiments / Sky Anchor) */}
      {drawerOpen && (
        <div
          onClick={() => setDrawerOpen(false)}
          className="lg:hidden absolute inset-0 z-40 bg-[#07050C]/80 flex items-end"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-h-[82dvh] rounded-t-3xl bg-[#140E22] border-t border-[#4E357D] flex flex-col overflow-hidden"
          >
            <div className="w-10 h-1.5 bg-[#4B3573] rounded-full mx-auto mt-3 shrink-0" />
            <div className="flex items-center justify-between px-4 py-3 border-b border-[#2D2145] shrink-0">
              <span className="text-sm font-semibold text-[#F6EFFC]">
                {activeSection === 'Consciousness Lab'
                  ? 'Consciousness Lab & Instruments'
                  : `${activeSection} Pages`}
              </span>
              <button
                type="button"
                onClick={() => setDrawerOpen(false)}
                className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-xl text-[#DFC8F7]"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto p-4 pb-safe">{renderIndexContent()}</div>
          </div>
        </div>
      )}
    </div>
  );
}
