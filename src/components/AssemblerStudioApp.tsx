import React, { useCallback, useEffect, useState } from 'react';
import { authFetch } from '../lib/firebase.ts';
import { AutoAssemblerApp } from './NativeRuntimeApps.tsx';

/**
 * AutoMind's Assembler: the full ported Autoassembler studio (mesh assembler, layout editor,
 * code studio, paper-to-code / arXiv, repo translator, morphological registration, generative
 * systems, planner, MCP) runs as its own page on the same origin, so it shares AutoMind's Google
 * sign-in. The earlier objective -> mounted-service planner stays available as a second tab.
 */
interface AssembledVersion {
  version: number;
  createdAt: string;
  reason: string;
  pieceCount: number;
  screenCount: number;
  operationalStatus: string;
}
interface AssembledRecord {
  slug: string;
  name: string;
  sourceOrigin: string;
  currentVersion: number;
  versions: AssembledVersion[];
  updatedAt: string;
}

/** Apps the ported Autoassembler built automatically from ingested projects (no agent, no LLM). */
function AssembledAppsPanel() {
  const [apps, setApps] = useState<AssembledRecord[]>([]);
  const [openSlug, setOpenSlug] = useState<string | null>(null);
  const [frameKey, setFrameKey] = useState(0);

  const load = useCallback(async () => {
    const res = await authFetch('/api/assembled');
    if (res.ok) setApps(((await res.json()) as { apps: AssembledRecord[] }).apps);
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const rollback = async (slug: string, version: number) => {
    const res = await authFetch(`/api/assembled/${encodeURIComponent(slug)}/rollback`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ version }),
    });
    if (res.ok) {
      await load();
      setFrameKey((k) => k + 1);
    }
  };

  const open = apps.find((a) => a.slug === openSlug) ?? null;
  if (open) {
    return (
      <div className="h-full flex flex-col">
        <div className="shrink-0 flex flex-wrap items-center gap-2 px-3 py-2 border-b border-[#2F214A] text-xs text-[#DFC8F7]">
          <button type="button" onClick={() => setOpenSlug(null)} className="px-2.5 py-1 rounded-lg bg-[#24173B] border border-[#3F2B63]">
            ← Apps
          </button>
          <span className="font-semibold text-white">{open.name}</span>
          <span>v{open.currentVersion}</span>
          {open.versions.length > 1 && (
            <select
              aria-label="Go back to a version"
              value=""
              onChange={(e) => void rollback(open.slug, Number(e.target.value))}
              className="ml-auto px-2 py-1 rounded-lg bg-[#19122B] border border-[#38275A]"
            >
              <option value="">Back to version…</option>
              {open.versions
                .filter((v) => v.version !== open.currentVersion)
                .map((v) => (
                  <option key={v.version} value={v.version}>
                    v{v.version} · {v.reason}
                  </option>
                ))}
            </select>
          )}
        </div>
        <iframe
          key={frameKey}
          title={open.name}
          src={`/api/assembled/${encodeURIComponent(open.slug)}/html`}
          sandbox="allow-scripts"
          className="flex-1 w-full border-0 bg-white"
        />
      </div>
    );
  }

  return (
    <div className="h-full overflow-auto p-3 space-y-2">
      <p className="text-xs text-[#B8A4CF]">
        Every project brought in through the Ingestor or Drive Vault is assembled here automatically.
      </p>
      {apps.length === 0 && <p className="text-sm text-[#DFC8F7]">Nothing assembled yet — ingest a project to start.</p>}
      {apps.map((a) => {
        const cur = a.versions[a.versions.length - 1];
        return (
          <button
            key={a.slug}
            type="button"
            onClick={() => setOpenSlug(a.slug)}
            className="w-full text-left p-3 rounded-xl bg-[#161026] border border-[#3A2A5C] hover:border-[#8E5AE0]"
          >
            <p className="text-sm font-semibold text-white">{a.name}</p>
            <p className="text-[11px] text-[#A592BA]">
              v{a.currentVersion} · {cur?.pieceCount ?? 0} pieces · {cur?.screenCount ?? 0} screens · {cur?.operationalStatus} ·{' '}
              {a.sourceOrigin}
            </p>
          </button>
        );
      })}
    </div>
  );
}

export function AssemblerStudioApp() {
  const [tab, setTab] = useState<'studio' | 'assembled' | 'services'>('studio');
  return (
    <div className="h-full flex flex-col bg-[#0E0A17]">
      <div className="shrink-0 flex items-center gap-1 px-2 py-1.5 border-b border-[#2F214A] bg-[#120C1F]">
        {(
          [
            ['studio', 'Autoassembler Studio'],
            ['assembled', 'Assembled Apps'],
            ['services', 'Service Planner'],
          ] as const
        ).map(([id, label]) => (
          <button
            key={id}
            type="button"
            onClick={() => setTab(id)}
            className={`min-h-[34px] px-3 py-1 rounded-lg text-xs font-semibold ${
              tab === id ? 'bg-[#2E1E52] border border-[#8E5AE0] text-white' : 'text-[#B8A4CF] border border-transparent'
            }`}
          >
            {label}
          </button>
        ))}
        <a
          href="/autoassembler/index.html"
          target="_blank"
          rel="noreferrer"
          className="ml-auto px-2.5 py-1 rounded-lg text-[11px] text-[#C084FC] hover:text-white"
        >
          Open full screen ↗
        </a>
      </div>
      <div className="flex-1 min-h-0">
        {tab === 'studio' ? (
          <iframe
            title="Autoassembler Studio"
            src="/autoassembler/index.html"
            className="w-full h-full border-0 bg-white"
          />
        ) : tab === 'assembled' ? (
          <AssembledAppsPanel />
        ) : (
          <div className="h-full overflow-auto">
            <AutoAssemblerApp />
          </div>
        )}
      </div>
    </div>
  );
}
