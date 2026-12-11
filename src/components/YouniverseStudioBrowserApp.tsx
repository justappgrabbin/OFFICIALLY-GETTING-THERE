import React, { useEffect, useState } from 'react';
import {
  ArrowRight,
  Bookmark,
  CheckCircle2,
  Code2,
  Globe,
  Layers,
  Play,
  RotateCcw,
  Save,
  Sparkles,
  Wrench,
} from 'lucide-react';
import { authFetch } from '../lib/firebase.ts';
import type { InstalledSharedAppRecord, PersonalizedCompositionRecord } from '../types/automind.ts';

interface BrowserBookmark {
  id: string;
  title: string;
  url: string;
}

interface BrowserPageResponse {
  requestedUrl: string;
  finalUrl: string;
  status: number;
  title: string;
  description: string;
  renderMode: 'html' | 'json' | 'text';
  sandboxHtml: string;
  readerText: string;
  rawBody: string;
  links: Array<{ text: string; href: string }>;
  durationMs: number;
  isInternal: boolean;
}

interface StudioPage {
  name: string;
  path: string;
  serveUrl: string;
  size: number;
}

interface ScaffoldSpec {
  id: string;
  name: string;
  domain: string;
  description: string;
  primaryDimension: string;
  capabilities: string[];
  sampleInput: Record<string, unknown>;
}

const CONTEXT_OPTIONS: Array<{ id: PersonalizedCompositionRecord['contextKind']; label: string }> = [
  { id: 'decision-clarity', label: 'Decision Clarity' },
  { id: 'scientific-investigation', label: 'Scientific Investigation' },
  { id: 'collaborative-exchange', label: 'Collaborative Exchange' },
  { id: 'workflow-completion', label: 'Workflow Completion' },
  { id: 'recursive-composition', label: 'Recursive Composition' },
];

export function YouniverseStudioBrowserApp({
  userId,
  installedApps = [],
  onLaunchApp,
  onCompositionCreated,
}: {
  userId: string;
  installedApps?: InstalledSharedAppRecord[];
  onLaunchApp?: (appId: string) => void;
  onCompositionCreated?: () => void;
}) {
  const [activeTab, setActiveTab] = useState<'constructor' | 'browser' | 'studio'>('constructor');
  const [installingLifecycle, setInstallingLifecycle] = useState(false);
  const [lifecycleNotice, setLifecycleNotice] = useState<string | null>(null);

  // Browser state
  const [urlInput, setUrlInput] = useState('/serve/index.html');
  const [bookmarks, setBookmarks] = useState<BrowserBookmark[]>([]);
  const [page, setPage] = useState<BrowserPageResponse | null>(null);
  const [viewMode, setViewMode] = useState<'sandbox' | 'reader' | 'links' | 'source'>('sandbox');
  const [browserErr, setBrowserErr] = useState<string | null>(null);
  const [loadingPage, setLoadingPage] = useState(false);

  // Studio Portal state
  const [studioPages, setStudioPages] = useState<StudioPage[]>([]);
  const [studioFile, setStudioFile] = useState('index.html');
  const [studioContent, setStudioContent] = useState('');
  const [studioMsg, setStudioMsg] = useState<string | null>(null);

  // Personalized Constructor state
  const [scaffolds, setScaffolds] = useState<ScaffoldSpec[]>([]);
  const [compositions, setCompositions] = useState<PersonalizedCompositionRecord[]>([]);
  const [selectedScaffoldId, setSelectedScaffoldId] = useState('scaffold-decision-compass');
  const [selectedParentCompId, setSelectedParentCompId] = useState<string>('');
  const [contextKind, setContextKind] =
    useState<PersonalizedCompositionRecord['contextKind']>('decision-clarity');
  const [contextPrompt, setContextPrompt] = useState(
    'Adapt this resource to evaluate a collaborative opportunity using my active authority and transit field'
  );
  const [customName, setCustomName] = useState('');
  const [constructing, setConstructing] = useState(false);
  const [constructErr, setConstructErr] = useState<string | null>(null);
  const [selectedCompId, setSelectedCompId] = useState<string | null>(null);
  const [liveRunInput, setLiveRunInput] = useState('{"topic":"Launching a shared field study"}');
  const [liveRunResult, setLiveRunResult] = useState<Record<string, unknown> | null>(null);

  const loadAll = async () => {
    try {
      const [bmRes, spRes, scRes, clRes] = await Promise.all([
        authFetch(`/api/browser/bookmarks?userId=${encodeURIComponent(userId)}`),
        authFetch(`/api/studio/pages?userId=${encodeURIComponent(userId)}`),
        authFetch('/api/runtime/construct/scaffolds'),
        authFetch(`/api/runtime/construct/list?userId=${encodeURIComponent(userId)}`),
      ]);
      if (bmRes.ok) {
        const d = await bmRes.json();
        setBookmarks(d.bookmarks ?? []);
      }
      if (spRes.ok) {
        const d = await spRes.json();
        setStudioPages(d.pages ?? []);
      }
      if (scRes.ok) {
        const d = await scRes.json();
        setScaffolds(d.scaffolds ?? []);
      }
      if (clRes.ok) {
        const d = await clRes.json();
        const list = (d.compositions ?? []) as PersonalizedCompositionRecord[];
        setCompositions(list);
        if (!selectedCompId && list.length > 0) setSelectedCompId(list[0].id);
      }
    } catch {
      // ignore
    }
  };

  useEffect(() => {
    void loadAll();
  }, [userId]);

  const navigate = async (targetUrl: string) => {
    setLoadingPage(true);
    setBrowserErr(null);
    setUrlInput(targetUrl);
    try {
      const res = await authFetch('/api/browser/navigate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ url: targetUrl, userId }),
      });
      const data = await res.json();
      if (!res.ok) {
        setBrowserErr(data.error || 'Navigation blocked');
      } else {
        setPage(data);
        setViewMode(data.renderMode === 'html' ? 'sandbox' : 'reader');
      }
    } catch (err) {
      setBrowserErr(err instanceof Error ? err.message : 'Unable to load URL');
    } finally {
      setLoadingPage(false);
    }
  };

  useEffect(() => {
    if (activeTab === 'browser' && !page) {
      void navigate('/serve/index.html');
    }
    if (activeTab === 'studio' && !studioContent) {
      void openStudioFile('index.html');
    }
  }, [activeTab]);

  const openStudioFile = async (relName: string) => {
    setStudioFile(relName);
    const res = await authFetch(
      `/api/terminal/file?userId=${encodeURIComponent(userId)}&path=${encodeURIComponent(`/workspace/www/${relName}`)}`
    );
    if (res.ok) {
      const d = await res.json();
      setStudioContent(d.content ?? '');
      setStudioMsg(`Loaded /workspace/www/${relName}`);
    }
  };

  const publishStudioFile = async () => {
    setStudioMsg('Publishing...');
    const res = await authFetch('/api/studio/pages', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ fileName: studioFile, content: studioContent, userId }),
    });
    const d = await res.json();
    if (res.ok) {
      setStudioPages(d.pages ?? studioPages);
      setStudioMsg(`Published to ${d.serveUrl}`);
    } else {
      setStudioMsg(d.error || 'Publish failed');
    }
  };

  const runConstruction = async () => {
    setConstructing(true);
    setConstructErr(null);
    try {
      const res = await authFetch('/api/runtime/construct', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          userId,
          scaffoldId: selectedScaffoldId,
          parentCompositionIds: selectedParentCompId ? [selectedParentCompId] : [],
          contextKind,
          contextPrompt,
          customName: customName.trim() || undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setConstructErr(data.error || 'Construction failed');
      } else {
        setCompositions(data.compositions ?? compositions);
        setSelectedCompId(data.composition.id);
        setCustomName('');
        onCompositionCreated?.();
      }
    } catch (err) {
      setConstructErr(err instanceof Error ? err.message : 'Construction error');
    } finally {
      setConstructing(false);
    }
  };

  const selectedComp = compositions.find((c) => c.id === selectedCompId) ?? compositions[0] ?? null;

  const invokeSelectedComp = async () => {
    if (!selectedComp) return;
    try {
      const parsed = JSON.parse(liveRunInput || '{}');
      const res = await authFetch(selectedComp.mountedEndpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(parsed),
      });
      const data = await res.json();
      setLiveRunResult(data.output ?? data);
    } catch (err) {
      setLiveRunResult({ error: err instanceof Error ? err.message : 'Invalid JSON input' });
    }
  };

  const rollbackSelectedComp = async (version: number) => {
    if (!selectedComp) return;
    const res = await authFetch(`/api/runtime/construct/${encodeURIComponent(selectedComp.id)}/rollback`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ targetVersion: version, userId }),
    });
    if (res.ok) {
      const d = await res.json();
      setCompositions(d.compositions ?? compositions);
    }
  };

  return (
    <div className="h-full flex flex-col bg-[#120D1F] text-[#F2EAFF]">
      {/* Mode Switcher */}
      <div className="px-3.5 py-2.5 border-b border-[#2B1F47] bg-[#171128] flex flex-wrap items-center justify-between gap-2 shrink-0">
        <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar w-full sm:w-auto">
          {[
            { id: 'constructor', label: 'Constructor', icon: Sparkles },
            { id: 'browser', label: 'Browser', icon: Globe },
            { id: 'studio', label: 'Studio Portal', icon: Code2 },
          ].map((tab) => {
            const Icon = tab.icon;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id as 'constructor' | 'browser' | 'studio')}
                className={`min-h-[42px] px-3.5 py-2 rounded-xl text-sm md:text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors ${
                  activeTab === tab.id
                    ? 'bg-[#2E2050] text-[#F5EEFF] border border-[#6848A8]'
                    : 'text-[#A992C2] hover:text-[#F5EEFF] hover:bg-[#201738]'
                }`}
              >
                <Icon className="w-4 h-4 md:w-3.5 md:h-3.5" />
                {tab.label}
              </button>
            );
          })}
        </div>
        <div className="hidden sm:block text-xs text-[#9E87B8]">
          {compositions.length} personalized construction{compositions.length === 1 ? '' : 's'} · 5-Base GAS
        </div>
      </div>

      {/* TAB 1: Personalized Generative Constructor */}
      {activeTab === 'constructor' && (
        <div className="flex-1 overflow-y-auto lg:overflow-hidden grid grid-cols-1 lg:grid-cols-12 min-h-0">
          {/* Left Builder Panel */}
          <div className="lg:col-span-5 border-b lg:border-b-0 lg:border-r border-[#271C40] p-4 lg:overflow-y-auto space-y-4 bg-[#140E23]">
            {/* Substantive 10-Step Multi-File App Lifecycle Card */}
            <div className="p-3.5 rounded-xl bg-[#19112D] border border-[#4E3480] space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold text-[#F5EEFF] flex items-center gap-1.5">
                  <Wrench className="w-3.5 h-3.5 text-[#34D399]" />
                  10-Step Substantive App Construction
                </span>
                <span className="text-[10px] px-2 py-0.5 rounded bg-[#12332B] text-[#6EE7B7]">
                  Unflattened Multi-File
                </span>
              </div>
              <p className="text-[11px] text-[#C5B0DF] leading-relaxed">
                Ingest the multi-file <strong>Resonance Field Workbench</strong>, diagnose &amp; repair real faults via Automind-wb, personalize to your chart, register 5-Base GAS, and install across OS, Notebook &amp; BodyGraph.
              </p>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  disabled={installingLifecycle}
                  onClick={async () => {
                    setInstallingLifecycle(true);
                    setLifecycleNotice(null);
                    try {
                      const res = await authFetch('/api/runtime/lifecycle/construct', {
                        method: 'POST',
                        headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify({
                          userId,
                          libraryAppId: 'lib-resonance-field-workbench',
                        }),
                      });
                      const data = await res.json();
                      if (!res.ok) throw new Error(data.error || 'Construction failed');
                      setLifecycleNotice(
                        `Installed ${data.installedApp.name} (v${data.installedApp.version}) · ${data.installedApp.repairHistory.length} real faults repaired & verified.`
                      );
                      onCompositionCreated?.();
                    } catch (e) {
                      setLifecycleNotice(e instanceof Error ? e.message : 'Construction error');
                    } finally {
                      setInstallingLifecycle(false);
                    }
                  }}
                  className="px-3 py-1.5 rounded-lg bg-[#7B2CBF] hover:bg-[#9333EA] disabled:opacity-50 text-xs font-medium text-white"
                >
                  {installingLifecycle ? 'Running 10-Step Lifecycle...' : 'Construct & Install Field Workbench'}
                </button>
                {installedApps[0] && onLaunchApp && (
                  <button
                    type="button"
                    onClick={() => onLaunchApp(installedApps[0].id)}
                    className="px-3 py-1.5 rounded-lg bg-[#12332B] hover:bg-[#19473C] border border-[#2D6857] text-xs font-medium text-[#6EE7B7]"
                  >
                    Launch {installedApps[0].shortName} →
                  </button>
                )}
              </div>
              {lifecycleNotice && (
                <p className="text-[11px] text-[#6EE7B7] leading-relaxed">{lifecycleNotice}</p>
              )}
            </div>

            <div>
              <h3 className="text-sm font-semibold text-[#F5EEFF]">Construct for Your Context</h3>
              <p className="text-xs text-[#A992C2] mt-1">
                Adapt existing scaffolding or recursively compose prior constructions using Bantu morphology, 5D Semantic SpaceTime, and your personal resonance profile.
              </p>
            </div>

            <div className="space-y-2">
              <label className="text-[11px] font-medium text-[#C8B4E3]">Existing Resource Scaffold</label>
              <select
                value={selectedScaffoldId}
                onChange={(e) => setSelectedScaffoldId(e.target.value)}
                className="w-full rounded-xl bg-[#1C1430] border border-[#352659] px-3 py-2 text-xs text-[#F5EEFF]"
              >
                {scaffolds.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name} ({s.primaryDimension})
                  </option>
                ))}
              </select>
              {scaffolds.find((s) => s.id === selectedScaffoldId) && (
                <p className="text-[11px] text-[#9E87B8]">
                  {scaffolds.find((s) => s.id === selectedScaffoldId)?.description}
                </p>
              )}
            </div>

            {compositions.length > 0 && (
              <div className="space-y-1.5">
                <label className="text-[11px] font-medium text-[#C8B4E3]">
                  Recursive Parent Composition (Optional)
                </label>
                <select
                  value={selectedParentCompId}
                  onChange={(e) => {
                    setSelectedParentCompId(e.target.value);
                    if (e.target.value) setContextKind('recursive-composition');
                  }}
                  className="w-full rounded-xl bg-[#1C1430] border border-[#352659] px-3 py-2 text-xs text-[#F5EEFF]"
                >
                  <option value="">None — build directly from scaffold</option>
                  {compositions.map((c) => (
                    <option key={c.id} value={c.id}>
                      Compose over: {c.name} ({c.dimension})
                    </option>
                  ))}
                </select>
              </div>
            )}

            <div className="space-y-1.5">
              <label className="text-[11px] font-medium text-[#C8B4E3]">Situational Context</label>
              <div className="grid grid-cols-2 gap-1.5">
                {CONTEXT_OPTIONS.map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setContextKind(opt.id)}
                    className={`px-2.5 py-1.5 rounded-lg text-[11px] text-left border transition-colors ${
                      contextKind === opt.id
                        ? 'bg-[#2F2152] border-[#C084FC]/70 text-[#F5EEFF]'
                        : 'bg-[#19122B] border-[#2E214B] text-[#A992C2] hover:text-[#EFE7FF]'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-1.5">
              <label className="text-[11px] font-medium text-[#C8B4E3]">What You Need Right Now</label>
              <textarea
                rows={3}
                value={contextPrompt}
                onChange={(e) => setContextPrompt(e.target.value)}
                className="w-full rounded-xl bg-[#1C1430] border border-[#352659] px-3 py-2 text-xs text-[#F5EEFF] resize-none"
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-[11px] font-medium text-[#C8B4E3]">Custom Tool Name (Optional)</label>
              <input
                type="text"
                value={customName}
                onChange={(e) => setCustomName(e.target.value)}
                placeholder="AutoMind names it from your context if blank"
                className="w-full rounded-xl bg-[#1C1430] border border-[#352659] px-3 py-2 text-xs text-[#F5EEFF]"
              />
            </div>

            {constructErr && (
              <div className="rounded-xl bg-rose-500/15 border border-rose-400/40 px-3 py-2 text-xs text-rose-200">
                {constructErr}
              </div>
            )}

            <button
              type="button"
              onClick={() => void runConstruction()}
              disabled={constructing}
              className="w-full py-2.5 rounded-xl bg-gradient-to-r from-[#7C3AED] to-[#A855F7] hover:brightness-110 text-xs font-semibold text-white flex items-center justify-center gap-2 disabled:opacity-60"
            >
              <Wrench className="w-3.5 h-3.5" />
              {constructing ? 'Constructing & Executing Verification...' : 'Construct & Verify Personalized Tool'}
            </button>
          </div>

          {/* Right Inspector & Live Execution Panel */}
          <div className="lg:col-span-7 p-4 lg:overflow-y-auto space-y-4">
            {compositions.length > 0 && (
              <div className="flex items-center gap-2 overflow-x-auto pb-1">
                {compositions.map((c) => (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => {
                      setSelectedCompId(c.id);
                      setLiveRunResult(null);
                    }}
                    className={`px-3 py-1.5 rounded-xl text-xs border whitespace-nowrap transition-colors ${
                      selectedComp?.id === c.id
                        ? 'bg-[#2C1E4D] border-[#C084FC]/70 text-[#F5EEFF]'
                        : 'bg-[#181129] border-[#2C2047] text-[#A992C2] hover:text-[#EFE7FF]'
                    }`}
                  >
                    {c.name}
                  </button>
                ))}
              </div>
            )}

            {selectedComp ? (
              <div className="space-y-4">
                <div className="rounded-2xl border border-[#312352] bg-[#181129] p-4">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <div className="text-sm font-semibold text-[#F5EEFF]">{selectedComp.name}</div>
                      <div className="text-xs text-[#B79FD4] mt-0.5">
                        {selectedComp.personalizationBasis.rationale}
                      </div>
                    </div>
                    <span className="px-2.5 py-1 rounded-lg bg-[#34D399]/15 border border-[#34D399]/40 text-[11px] text-[#34D399] flex items-center gap-1">
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      Verified ({selectedComp.functionalVerification.durationMs}ms)
                    </span>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 mt-3 text-xs">
                    <div className="rounded-xl bg-[#120D1F] border border-[#291E43] p-2.5">
                      <div className="text-[10px] text-[#9E87B8]">5D Dimension & Morphology</div>
                      <div className="text-[#E0AAFF] font-medium mt-0.5">
                        {selectedComp.dimension} · {selectedComp.morphologyProfile.scopeKey}
                      </div>
                      <div className="text-[10px] text-[#9E87B8] mt-0.5">
                        {selectedComp.morphologyProfile.agreementClass}
                      </div>
                    </div>
                    <div className="rounded-xl bg-[#120D1F] border border-[#291E43] p-2.5">
                      <div className="text-[10px] text-[#9E87B8]">Canonical 5-Base Address</div>
                      <div className="font-mono text-[11px] text-[#34D399] truncate mt-0.5">
                        {selectedComp.gasAddress.canonicalKey ?? 'Unresolved Candidate'}
                      </div>
                      <div className="text-[10px] text-[#9E87B8] mt-0.5">
                        {selectedComp.gasAddress.authorityMode}
                      </div>
                    </div>
                    <div className="rounded-xl bg-[#120D1F] border border-[#291E43] p-2.5">
                      <div className="text-[10px] text-[#9E87B8]">Mounted Executable Service</div>
                      <div className="font-mono text-[11px] text-[#C88FB8] truncate mt-0.5">
                        {selectedComp.mountedEndpoint}
                      </div>
                      <div className="text-[10px] text-[#9E87B8] mt-0.5">
                        v{selectedComp.currentVersion} · {selectedComp.constituentLineage.length} constituent(s)
                      </div>
                    </div>
                  </div>
                </div>

                {/* Constituent Lineage */}
                <div className="rounded-2xl border border-[#2C2048] bg-[#161026] p-3.5">
                  <div className="text-xs font-semibold text-[#DFCFFB] flex items-center gap-1.5 mb-2">
                    <Layers className="w-3.5 h-3.5 text-[#C084FC]" /> Preserved Constituent Lineage
                  </div>
                  <div className="space-y-1.5">
                    {selectedComp.constituentLineage.map((entry, idx) => (
                      <div
                        key={`${entry.constituentId}-${idx}`}
                        className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-[#120C1E] border border-[#261B3F] px-3 py-2 text-xs"
                      >
                        <div>
                          <span className="font-medium text-[#F3ECFF]">{entry.name}</span>
                          <span className="ml-2 text-[10px] text-[#9E87B8] uppercase">{entry.kind}</span>
                        </div>
                        <span className="font-mono text-[10px] text-[#C88FB8]">
                          {entry.morphologyScopeKey}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Live Interactive Run */}
                <div className="rounded-2xl border border-[#2C2048] bg-[#161026] p-3.5 space-y-2.5">
                  <div className="flex items-center justify-between">
                    <div className="text-xs font-semibold text-[#DFCFFB]">Run Constructed Capability</div>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => void rollbackSelectedComp(0)}
                        className="px-2.5 py-1 rounded-lg bg-[#21173A] hover:bg-[#2B1E4B] border border-[#3D2C64] text-[11px] text-[#C8B4E3] flex items-center gap-1"
                      >
                        <RotateCcw className="w-3 h-3" /> Original Scaffold
                      </button>
                      <button
                        type="button"
                        onClick={() => void rollbackSelectedComp(1)}
                        className="px-2.5 py-1 rounded-lg bg-[#21173A] hover:bg-[#2B1E4B] border border-[#3D2C64] text-[11px] text-[#C8B4E3]"
                      >
                        Restore v1
                      </button>
                    </div>
                  </div>
                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={liveRunInput}
                      onChange={(e) => setLiveRunInput(e.target.value)}
                      className="flex-1 rounded-xl bg-[#110C1D] border border-[#312352] px-3 py-2 font-mono text-xs text-[#F5EEFF]"
                    />
                    <button
                      type="button"
                      onClick={() => void invokeSelectedComp()}
                      className="px-3.5 py-2 rounded-xl bg-[#34D399]/15 hover:bg-[#34D399]/25 border border-[#34D399]/40 text-xs font-medium text-[#34D399] flex items-center gap-1"
                    >
                      <Play className="w-3.5 h-3.5" /> Execute
                    </button>
                  </div>
                  {Boolean(liveRunResult || selectedComp.functionalVerification.verifiedOutput) && (
                    <div className="rounded-xl bg-[#0F0A1A] border border-[#2A1F46] p-3 text-xs space-y-1.5">
                      <div className="text-[11px] font-medium text-[#34D399]">
                        {liveRunResult ? 'Live Execution Result' : 'Verified Construction Result'}
                      </div>
                      {Object.entries(
                        (liveRunResult ??
                          (selectedComp.functionalVerification.verifiedOutput as Record<string, unknown>)) ||
                          {}
                      )
                        .filter(([k]) => !['ok', 'constituentLineage'].includes(k))
                        .slice(0, 8)
                        .map(([k, v]) => (
                          <div key={k} className="flex items-start justify-between gap-3 border-b border-[#1E1633] pb-1 last:border-0">
                            <span className="text-[#9E87B8] capitalize">{k.replace(/([A-Z])/g, ' $1')}</span>
                            <span className="text-right text-[#EFE7FF] max-w-[68%] break-words">
                              {typeof v === 'object' ? JSON.stringify(v) : String(v)}
                            </span>
                          </div>
                        ))}
                    </div>
                  )}
                </div>
              </div>
            ) : (
              <div className="h-full flex flex-col items-center justify-center text-center p-8 rounded-2xl border border-dashed border-[#342657] bg-[#150F24]">
                <Sparkles className="w-8 h-8 text-[#C084FC] mb-2" />
                <div className="text-sm font-medium text-[#F3ECFF]">Ready to Construct</div>
                <p className="text-xs text-[#9E87B8] max-w-md mt-1">
                  Pick any existing resource scaffold on the left, describe your current situation, and AutoMind will complete, personalize, execute, verify, and mount it as a live capability.
                </p>
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 2: YOU-N-I-VERSE Browser */}
      {activeTab === 'browser' && (
        <div className="flex-1 flex flex-col min-h-0">
          <div className="px-4 py-2.5 border-b border-[#261B3F] bg-[#150F24] space-y-2">
            <form
              onSubmit={(e) => {
                e.preventDefault();
                void navigate(urlInput);
              }}
              className="flex items-center gap-2"
            >
              <input
                type="text"
                value={urlInput}
                onChange={(e) => setUrlInput(e.target.value)}
                placeholder="/serve/index.html, /workspace/README.md, /gas/canon, or https://..."
                className="flex-1 rounded-xl bg-[#1D1533] border border-[#352659] px-3 py-1.5 text-xs text-[#F5EEFF]"
              />
              <button
                type="submit"
                disabled={loadingPage}
                className="px-3 py-1.5 rounded-xl bg-[#7C3AED]/30 hover:bg-[#7C3AED]/45 border border-[#C084FC]/50 text-xs text-[#F5EEFF] flex items-center gap-1"
              >
                Go <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </form>

            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 overflow-x-auto">
                <Bookmark className="w-3.5 h-3.5 text-[#9E87B8] shrink-0" />
                {bookmarks.map((bm) => (
                  <button
                    key={bm.id}
                    type="button"
                    onClick={() => void navigate(bm.url)}
                    className="px-2.5 py-1 rounded-lg bg-[#1D1533] hover:bg-[#291E46] border border-[#312352] text-[11px] text-[#DFCFFB] whitespace-nowrap"
                  >
                    {bm.title}
                  </button>
                ))}
              </div>
              {page && (
                <div className="flex items-center gap-1">
                  {(['sandbox', 'reader', 'links', 'source'] as const).map((m) => (
                    <button
                      key={m}
                      type="button"
                      onClick={() => setViewMode(m)}
                      className={`px-2 py-0.5 rounded-md text-[10px] capitalize ${
                        viewMode === m ? 'bg-[#312257] text-[#F5EEFF]' : 'text-[#9E87B8]'
                      }`}
                    >
                      {m}
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>

          {browserErr && (
            <div className="m-4 rounded-xl bg-rose-500/15 border border-rose-400/40 px-4 py-3 text-xs text-rose-200">
              {browserErr}
            </div>
          )}

          {page && !browserErr && (
            <div className="flex-1 min-h-0 flex flex-col">
              {viewMode === 'sandbox' && page.renderMode === 'html' ? (
                <iframe
                  title={page.title}
                  sandbox=""
                  srcDoc={page.sandboxHtml}
                  className="flex-1 w-full bg-[#0F0B1A] border-0"
                />
              ) : viewMode === 'links' ? (
                <div className="flex-1 overflow-y-auto p-4 space-y-2">
                  {page.links.length === 0 ? (
                    <div className="text-xs text-[#9E87B8]">No links extracted on this resource.</div>
                  ) : (
                    page.links.map((lk, i) => (
                      <button
                        key={`${lk.href}-${i}`}
                        type="button"
                        onClick={() => void navigate(lk.href)}
                        className="w-full text-left rounded-xl bg-[#19122B] hover:bg-[#241A3D] border border-[#2D214A] px-3 py-2 text-xs"
                      >
                        <div className="text-[#EFE7FF] font-medium">{lk.text}</div>
                        <div className="text-[11px] text-[#9E87B8] truncate">{lk.href}</div>
                      </button>
                    ))
                  )}
                </div>
              ) : (
                <pre className="flex-1 overflow-auto p-4 font-mono text-xs text-[#E5DAFB] whitespace-pre-wrap">
                  {viewMode === 'source' ? page.rawBody : page.readerText}
                </pre>
              )}
            </div>
          )}
        </div>
      )}

      {/* TAB 3: Studio Self-Served Portal */}
      {activeTab === 'studio' && (
        <div className="flex-1 overflow-y-auto lg:overflow-hidden grid grid-cols-1 lg:grid-cols-12 min-h-0">
          <div className="lg:col-span-6 border-b lg:border-b-0 lg:border-r border-[#271C40] p-4 flex flex-col gap-3 min-h-[380px] lg:min-h-0">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
                {studioPages.map((sp) => (
                  <button
                    key={sp.name}
                    type="button"
                    onClick={() => void openStudioFile(sp.name)}
                    className={`min-h-[38px] px-3 py-1.5 rounded-xl text-xs border whitespace-nowrap shrink-0 ${
                      studioFile === sp.name
                        ? 'bg-[#2C1E4D] border-[#C084FC]/60 text-[#F5EEFF]'
                        : 'bg-[#19122B] border-[#2C2047] text-[#A992C2]'
                    }`}
                  >
                    {sp.name}
                  </button>
                ))}
              </div>
              <button
                type="button"
                onClick={() => void publishStudioFile()}
                className="min-h-[40px] px-3.5 py-2 rounded-xl bg-[#34D399]/15 hover:bg-[#34D399]/25 border border-[#34D399]/40 text-xs font-semibold text-[#34D399] flex items-center gap-1.5 shrink-0"
              >
                <Save className="w-4 h-4" /> Publish
              </button>
            </div>
            <div className="flex items-center gap-2">
              <span className="text-xs text-[#9E87B8] font-mono shrink-0">/workspace/www/</span>
              <input
                type="text"
                value={studioFile}
                onChange={(e) => setStudioFile(e.target.value)}
                className="flex-1 min-h-[42px] rounded-xl bg-[#19122B] border border-[#312352] px-3 py-1.5 text-sm font-mono text-[#F5EEFF]"
              />
            </div>
            {studioMsg && <div className="text-xs text-[#34D399]">{studioMsg}</div>}
            <textarea
              value={studioContent}
              onChange={(e) => setStudioContent(e.target.value)}
              className="flex-1 min-h-[260px] rounded-xl bg-[#0E0A19] border border-[#2B1F47] p-3 font-mono text-sm text-[#EFE7FF] resize-none focus:outline-none"
            />
          </div>
          <div className="lg:col-span-6 flex flex-col min-h-[360px] lg:min-h-0 bg-[#0F0B1A]">
            <div className="px-4 py-2.5 border-b border-[#271C40] bg-[#161026] flex items-center justify-between text-xs text-[#B9A6D4]">
              <span>Live Preview: /serve/{studioFile}</span>
              <button
                type="button"
                onClick={() => {
                  setActiveTab('browser');
                  void navigate(`/serve/${studioFile}`);
                }}
                className="text-[#E0AAFF] font-medium hover:underline"
              >
                Open in Browser
              </button>
            </div>
            <iframe
              title="Studio Live Preview"
              sandbox=""
              srcDoc={studioContent}
              className="flex-1 min-h-[320px] w-full border-0 bg-[#0F0B1A]"
            />
          </div>
        </div>
      )}
    </div>
  );
}
