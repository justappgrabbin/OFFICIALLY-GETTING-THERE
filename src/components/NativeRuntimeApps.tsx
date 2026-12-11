import React, { useCallback, useEffect, useState } from 'react';
import {
  CheckCircle2,
  Cpu,
  FileCode2,
  FolderInput,
  Play,
  Plus,
  RefreshCw,
  Sparkles,
  Wrench,
} from 'lucide-react';
import type { RuntimeOverviewSnapshot } from '../types/runtime.ts';
import { authFetch } from '../lib/firebase.ts';

interface ScaffoldItem {
  id: string;
  name: string;
  description: string;
  files: Array<{ path: string; content: string }>;
}

export function FileIngestorApp({
  onOverviewChanged,
}: {
  onOverviewChanged?: () => void;
}) {
  const [scaffolds, setScaffolds] = useState<ScaffoldItem[]>([]);
  const [overview, setOverview] = useState<RuntimeOverviewSnapshot | null>(null);
  const [projectName, setProjectName] = useState('custom-workflow-module');
  const [filePath, setFilePath] = useState('src/processor.js');
  const [fileContent, setFileContent] = useState(
    'export function processSignal(input) {\n  // TODO: normalize and validate input payload\n  return { ok: true, input };\n}\n'
  );
  const [ingesting, setIngesting] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    const [scafRes, ovRes] = await Promise.all([
      authFetch('/api/runtime/scaffolds'),
      authFetch('/api/runtime/overview'),
    ]);
    if (scafRes.ok) {
      const data = (await scafRes.json()) as { scaffolds: ScaffoldItem[] };
      setScaffolds(data.scaffolds ?? []);
    }
    if (ovRes.ok) {
      setOverview((await ovRes.json()) as RuntimeOverviewSnapshot);
    }
  }, []);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const handleIngest = async (name: string, files: Array<{ path: string; content: string }>) => {
    setIngesting(true);
    setStatusMessage(null);
    try {
      const res = await authFetch('/api/runtime/ingest', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name, files }),
      });
      if (res.ok) {
        const data = (await res.json()) as {
          project: { name: string; completedFiles: unknown[]; testsPassed: boolean };
          overview: RuntimeOverviewSnapshot;
        };
        setOverview(data.overview);
        setStatusMessage(
          `Completed ingestion for "${data.project.name}" (${data.project.completedFiles.length} completed file(s), verification ${
            data.project.testsPassed ? 'passed' : 'needs review'
          }).`
        );
        onOverviewChanged?.();
      }
    } finally {
      setIngesting(false);
    }
  };

  return (
    <div className="flex flex-col h-full bg-[#0E0A17] text-[#F4EEFA]">
      <div className="flex items-center justify-between gap-3 px-5 py-3.5 border-b border-[#2E2146] bg-[#140E21]">
        <div>
          <div className="flex items-center gap-2">
            <FolderInput className="w-4 h-4 text-[#D8B4FE]" />
            <h2 className="text-base font-semibold text-[#F7F1FC]">File Ingestor</h2>
          </div>
          <p className="text-xs text-[#A592BA]">
            Complete incomplete source scaffolds and register verified modules into AutoMind&apos;s native runtime
          </p>
        </div>
        <button
          type="button"
          onClick={() => void loadData()}
          className="p-1.5 rounded-lg bg-[#1D1430] hover:bg-[#2A1D43] text-[#C8B4DC] border border-[#332450]"
        >
          <RefreshCw className="w-3.5 h-3.5" />
        </button>
      </div>

      <div className="flex-1 overflow-y-auto p-5 grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-6 space-y-4">
          <h3 className="text-sm font-semibold text-[#EFE5FA]">Built-In Incomplete Scaffolds</h3>
          <div className="space-y-3">
            {scaffolds.map((sc) => (
              <div
                key={sc.id}
                className="p-4 rounded-xl bg-[#161026] border border-[#2E2147] space-y-2.5"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="text-sm font-semibold text-[#F6EFFC]">{sc.name}</p>
                    <p className="text-xs text-[#AD98C4] mt-0.5">{sc.description}</p>
                  </div>
                  <span className="text-[11px] px-2 py-0.5 rounded bg-[#23173A] text-[#C88FB8]">
                    {sc.files.length} files
                  </span>
                </div>
                <div className="flex items-center justify-between pt-1">
                  <span className="text-[11px] text-[#9480AD] truncate">
                    {sc.files.map((f) => f.path).join(', ')}
                  </span>
                  <button
                    type="button"
                    disabled={ingesting}
                    onClick={() => void handleIngest(sc.name, sc.files)}
                    className="shrink-0 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium bg-[#7B2CBF] hover:bg-[#9333EA] disabled:opacity-50 text-white"
                  >
                    <Wrench className="w-3.5 h-3.5" />
                    Ingest &amp; Complete
                  </button>
                </div>
              </div>
            ))}
          </div>

          {/* Custom source file ingestion */}
          <div className="p-4 rounded-xl bg-[#161026] border border-[#2E2147] space-y-3">
            <h4 className="text-sm font-semibold text-[#F6EFFC]">Ingest Custom Source File</h4>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <input
                type="text"
                value={projectName}
                onChange={(e) => setProjectName(e.target.value)}
                placeholder="Project name"
                className="px-3 py-2 rounded-lg bg-[#0F0A1A] border border-[#31224D] text-xs text-[#F4EEFA]"
              />
              <input
                type="text"
                value={filePath}
                onChange={(e) => setFilePath(e.target.value)}
                placeholder="File path (e.g. src/module.js)"
                className="px-3 py-2 rounded-lg bg-[#0F0A1A] border border-[#31224D] text-xs text-[#F4EEFA]"
              />
            </div>
            <textarea
              rows={5}
              value={fileContent}
              onChange={(e) => setFileContent(e.target.value)}
              className="w-full p-3 rounded-lg bg-[#0F0A1A] border border-[#31224D] font-mono text-xs text-[#E8D8FA]"
            />
            <button
              type="button"
              disabled={ingesting || !projectName.trim()}
              onClick={() => void handleIngest(projectName.trim(), [{ path: filePath.trim() || 'index.js', content: fileContent }])}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-medium bg-[#7B2CBF] hover:bg-[#9333EA] disabled:opacity-50 text-white"
            >
              <Plus className="w-3.5 h-3.5" />
              Run Deterministic Completion
            </button>
          </div>
        </div>

        <div className="lg:col-span-6 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-semibold text-[#EFE5FA]">Ingested Projects</h3>
            <span className="text-xs text-[#9E8AB5]">
              {overview ? `${overview.ingestedProjects.length} completed` : ''}
            </span>
          </div>

          {statusMessage && (
            <div className="p-3 rounded-xl bg-[#122D26] border border-[#2C6151] text-xs text-[#6EE7B7] flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              <span>{statusMessage}</span>
            </div>
          )}

          <div className="space-y-3">
            {overview?.ingestedProjects.length === 0 && (
              <div className="p-5 rounded-xl bg-[#150F24] border border-[#2C1F45] text-xs text-[#AD98C4]">
                No ingested projects yet. Select a built-in scaffold or submit a source file to complete and mount it.
              </div>
            )}
            {overview?.ingestedProjects.map((proj) => (
              <div
                key={proj.id}
                className="p-4 rounded-xl bg-[#161026] border border-[#2E2147] space-y-2"
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <FileCode2 className="w-4 h-4 text-[#C084FC]" />
                    <span className="text-sm font-semibold text-[#F6EFFC]">{proj.name}</span>
                  </div>
                  <span
                    className={`px-2 py-0.5 rounded text-[11px] font-medium ${
                      proj.testResults.failed === 0 && proj.testResults.passed > 0
                        ? 'bg-[#12332B] text-[#34D399]'
                        : 'bg-[#2E1E1B] text-[#E8B89A]'
                    }`}
                  >
                    {proj.testResults.failed === 0 && proj.testResults.passed > 0 ? 'Verified' : 'Needs Review'}
                  </span>
                </div>
                <p className="text-xs text-[#B5A0CB]">
                  {(proj.completedFiles ?? []).length} completed file(s) · {(proj.analysis?.incompleteStubs ?? []).length} stub(s) completed · {proj.testResults?.passed ?? 0} test(s) passed
                </p>
                {(proj.completedFiles ?? []).length > 0 && (
                  <div className="flex flex-wrap gap-1.5 pt-1">
                    {(proj.completedFiles ?? []).slice(0, 6).map((f) => (
                      <span
                        key={f.path}
                        className="px-2 py-0.5 rounded text-[11px] bg-[#1F1534] text-[#DFC8F7] border border-[#362557]"
                      >
                        {f.path}
                      </span>
                    ))}
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

export function AutoAssemblerApp() {
  const [overview, setOverview] = useState<RuntimeOverviewSnapshot | null>(null);
  const [objective, setObjective] = useState('Normalize incoming research telemetry and verify boundary integrity');
  const [building, setBuilding] = useState(false);
  const [invokingSlug, setInvokingSlug] = useState<string | null>(null);
  const [lastResult, setLastResult] = useState<{ title: string; summary: string; ok: boolean } | null>(null);

  const loadOverview = useCallback(async () => {
    const res = await authFetch('/api/runtime/overview');
    if (res.ok) {
      setOverview((await res.json()) as RuntimeOverviewSnapshot);
    }
  }, []);

  useEffect(() => {
    void loadOverview();
  }, [loadOverview]);

  const handlePlanConstruct = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!objective.trim()) return;
    setBuilding(true);
    setLastResult(null);
    try {
      const res = await authFetch('/api/runtime/plan', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          objective: objective.trim(),
          mountAsService: true,
        }),
      });
      if (res.ok) {
        const data = (await res.json()) as {
          overview: RuntimeOverviewSnapshot;
          plan?: { status?: string; steps?: unknown[] };
          mountedService?: { name?: string; slug?: string };
        };
        setOverview(data.overview);
        setLastResult({
          title: data.mountedService?.name ?? 'Executable Plan Completed',
          summary: `Constructed and mounted executable workflow (${data.plan?.steps?.length ?? 0} symbolic step(s), status: ${
            data.plan?.status ?? 'verified'
          }).`,
          ok: true,
        });
      }
    } finally {
      setBuilding(false);
    }
  };

  const handleInvokeService = async (slug: string, name: string) => {
    setInvokingSlug(slug);
    try {
      const res = await authFetch(`/api/mounted/${encodeURIComponent(slug)}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ sample: 'live-check', timestamp: new Date().toISOString() }),
      });
      const data = (await res.json()) as { ok?: boolean; status?: number; durationMs?: number; error?: string };
      setLastResult({
        title: `Executed ${name}`,
        summary: data.ok
          ? `Service responded cleanly in ${data.durationMs ?? 1} ms (HTTP ${data.status ?? res.status}).`
          : data.error ?? `Service returned status ${res.status}.`,
        ok: Boolean(data.ok || res.ok),
      });
    } finally {
      setInvokingSlug(null);
    }
  };

  return (
    <div className="flex flex-col h-full bg-[#0E0A17] text-[#F4EEFA]">
      <div className="flex items-center justify-between gap-3 px-5 py-3.5 border-b border-[#2E2146] bg-[#140E21]">
        <div>
          <div className="flex items-center gap-2">
            <Cpu className="w-4 h-4 text-[#C88FB8]" />
            <h2 className="text-base font-semibold text-[#F7F1FC]">Auto Assembler</h2>
          </div>
          <p className="text-xs text-[#A592BA]">
            Construct, mount, and execute native symbolic applications directly inside AutoMind
          </p>
        </div>
        <button
          type="button"
          onClick={() => void loadOverview()}
          className="p-1.5 rounded-lg bg-[#1D1430] hover:bg-[#2A1D43] text-[#C8B4DC] border border-[#332450]"
        >
          <RefreshCw className="w-3.5 h-3.5" />
        </button>
      </div>

      <div className="flex-1 overflow-y-auto p-5 space-y-5">
        <form
          onSubmit={handlePlanConstruct}
          className="p-4 rounded-xl bg-[#161026] border border-[#2E2147] space-y-3"
        >
          <label className="block text-xs font-medium text-[#E6D4FA]">
            Describe an executable capability to construct and mount
          </label>
          <div className="flex flex-col sm:flex-row gap-2.5">
            <input
              type="text"
              value={objective}
              onChange={(e) => setObjective(e.target.value)}
              className="flex-1 px-3 py-2 rounded-lg bg-[#0F0A1A] border border-[#31224D] text-xs text-[#F4EEFA]"
            />
            <button
              type="submit"
              disabled={building}
              className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-lg text-xs font-medium bg-[#7B2CBF] hover:bg-[#9333EA] disabled:opacity-50 text-white"
            >
              <Sparkles className="w-3.5 h-3.5" />
              {building ? 'Assembling...' : 'Assemble & Mount'}
            </button>
          </div>
        </form>

        {lastResult && (
          <div
            className={`p-3.5 rounded-xl border text-xs flex items-start gap-2.5 ${
              lastResult.ok
                ? 'bg-[#122D26] border-[#2C6151] text-[#A7F3D0]'
                : 'bg-[#2C1A24] border-[#6E3452] text-[#F5B8D0]'
            }`}
          >
            <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
            <div>
              <p className="font-semibold">{lastResult.title}</p>
              <p className="opacity-90 mt-0.5">{lastResult.summary}</p>
            </div>
          </div>
        )}

        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-semibold text-[#EFE5FA]">Mounted Executable Services</h3>
            <span className="text-xs text-[#9E8AB5]">
              {overview ? `${overview.mountedServices.length} active · ${overview.constituents.length} capabilities` : ''}
            </span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {overview?.mountedServices.map((svc) => (
              <div
                key={svc.slug}
                className="p-4 rounded-xl bg-[#161026] border border-[#2E2147] space-y-2.5"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="text-sm font-semibold text-[#F6EFFC]">{svc.name}</p>
                    <p className="text-xs text-[#A592BA] mt-0.5">{svc.description}</p>
                  </div>
                  <span className="px-2 py-0.5 rounded text-[11px] bg-[#12332B] text-[#34D399]">
                    Mounted
                  </span>
                </div>
                <div className="flex items-center justify-between pt-1 border-t border-[#281D3E]">
                  <span className="text-[11px] text-[#9480AD]">
                    Invocations: {svc.invocationCount}
                  </span>
                  <button
                    type="button"
                    disabled={invokingSlug === svc.slug}
                    onClick={() => void handleInvokeService(svc.slug, svc.name)}
                    className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg text-xs font-medium bg-[#25183E] hover:bg-[#332255] text-[#E8D5FA] border border-[#412D69]"
                  >
                    <Play className="w-3 h-3" />
                    {invokingSlug === svc.slug ? 'Running...' : 'Run Service'}
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
