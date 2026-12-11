import React, { useEffect, useState } from 'react';
import { CheckCircle2, Clock, PauseCircle, Play, Save, Sparkles } from 'lucide-react';
import { authFetch } from '../lib/firebase.ts';
import type { EvaluatedAppAvailability } from '../types/automind.ts';

interface ResonanceGatedWorkspaceProps {
  userId: string;
  app: EvaluatedAppAvailability;
  onSuspendAndClose: (appId: string, workNote: string) => Promise<void>;
  onSaveToNotebook: (title: string, body: string, gate?: number) => Promise<void>;
}

export function ResonanceGatedWorkspace({
  userId,
  app,
  onSuspendAndClose,
  onSaveToNotebook,
}: ResonanceGatedWorkspaceProps) {
  const storageKey = `automind_resident_draft_${app.appId}`;
  const [notes, setNotes] = useState<string>(() => {
    try {
      return localStorage.getItem(storageKey) ?? '';
    } catch {
      return '';
    }
  });
  const [countdown, setCountdown] = useState<string>('');
  const [saving, setSaving] = useState(false);
  const [executing, setExecuting] = useState(false);
  const [executionResult, setExecutionResult] = useState<string | null>(null);
  const [savedNotice, setSavedNotice] = useState<string | null>(null);

  useEffect(() => {
    try {
      localStorage.setItem(storageKey, notes);
    } catch {
      // ignore storage quota errors
    }
  }, [notes, storageKey]);

  useEffect(() => {
    const updateTimer = () => {
      if (!app.availableUntil) {
        setCountdown('Active window');
        return;
      }
      const diff = new Date(app.availableUntil).getTime() - Date.now();
      if (diff <= 0) {
        setCountdown('Window closing — your work is preserved');
        return;
      }
      const hrs = Math.floor(diff / 3600000);
      const mins = Math.floor((diff % 3600000) / 60000);
      const secs = Math.floor((diff % 60000) / 1000);
      setCountdown(`${hrs}h ${String(mins).padStart(2, '0')}m ${String(secs).padStart(2, '0')}s remaining`);
    };
    updateTimer();
    const t = window.setInterval(updateTimer, 1000);
    return () => window.clearInterval(t);
  }, [app.availableUntil]);

  const primaryRel = app.activeRelationships[0];

  const handleRunPositionalAction = async () => {
    setExecuting(true);
    setExecutionResult(null);
    try {
      const res = await authFetch(`/api/runtime/apps/${encodeURIComponent(app.appId)}/execute`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          userId,
          actionInput: notes.slice(0, 400),
        }),
      });
      const data = (await res.json()) as {
        ok?: boolean;
        executionSummary?: string;
        error?: string;
      };
      if (res.status === 423 || !data.ok) {
        setExecutionResult(
          `Resonance window closed during execution (work checkpointed safely): ${data.error ?? app.explanation}`
        );
        return;
      }
      const summary = data.executionSummary ?? 'Positional operation completed.';
      setExecutionResult(summary);
      setNotes((prev) => (prev ? `${prev}\n\n[${new Date().toLocaleTimeString()}] ${summary}` : summary));
    } finally {
      setExecuting(false);
    }
  };

  const handleSaveToNotebook = async () => {
    if (!notes.trim()) return;
    setSaving(true);
    try {
      await onSaveToNotebook(
        `${app.name} Session`,
        `${notes}\n\nResonance context: ${app.explanation}`,
        primaryRel?.transitGate
      );
      setSavedNotice('Session entry saved to your Science Notebook.');
      window.setTimeout(() => setSavedNotice(null), 3000);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="flex flex-col h-full bg-[#0E0A17] text-[#F4EEFA]">
      <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-3.5 border-b border-[#2E2146] bg-[#140E21]">
        <div>
          <div className="flex items-center gap-2">
            <Sparkles className="w-4 h-4 text-[#34D399]" />
            <h2 className="text-base font-semibold text-[#F7F1FC]">{app.name}</h2>
          </div>
          <p className="text-xs text-[#A592BA]">{app.subtitle}</p>
        </div>
        <div className="flex items-center gap-2 px-3 py-1.5 rounded-lg bg-[#102E27] border border-[#34D399]/50 text-xs text-[#6EE7B7] font-mono tabular-nums">
          <Clock className="w-3.5 h-3.5" />
          <span>{countdown}</span>
        </div>
      </div>

      <div className="flex-1 overflow-y-auto p-5 space-y-4">
        <div className="p-4 rounded-xl bg-[#151025] border border-[#2E2147] space-y-2">
          <p className="text-xs font-semibold uppercase tracking-wider text-[#34D399]">
            Qualifying Positional Alignment
          </p>
          <p className="text-xs text-[#E1D5EF] leading-relaxed">{app.explanation}</p>
          {app.activeRelationships.length > 0 && (
            <div className="flex flex-wrap gap-2 pt-1">
              {app.activeRelationships.map((rel, i) => (
                <span
                  key={i}
                  className="px-2.5 py-1 rounded-md text-xs bg-[#112A24] border border-[#2B6354] text-[#6EE7B7]"
                >
                  {rel.transitPlanet} Gate {rel.transitGate}.{rel.transitLine} ↔ Natal Gate {rel.natalGate}
                  {rel.channelLabel ? ` (Channel ${rel.channelLabel})` : ''}
                </span>
              ))}
            </div>
          )}
        </div>

        <div className="space-y-2">
          <label className="text-xs font-medium text-[#DFC8F7] block">
            Resonance Session Workspace (automatically checkpointed when window closes)
          </label>
          <textarea
            rows={9}
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder={`Record insights, compositions, or measurements during your active ${app.name} resonance window...`}
            className="w-full p-4 rounded-xl bg-[#120D1F] border border-[#332450] text-sm leading-relaxed text-[#F5EEFC] placeholder-[#7A6794] focus:outline-none focus:border-[#A855F7]"
          />
        </div>

        {executionResult && (
          <div className="p-3 rounded-lg bg-[#17112B] border border-[#442F6B] text-xs text-[#E8D5FA]">
            {executionResult}
          </div>
        )}

        {savedNotice && (
          <div className="p-3 rounded-lg bg-[#122D26] border border-[#2D6353] text-xs text-[#6EE7B7] flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4" />
            <span>{savedNotice}</span>
          </div>
        )}

        <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={executing}
              onClick={() => void handleRunPositionalAction()}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-medium bg-[#12382F] hover:bg-[#194C40] disabled:opacity-50 text-[#6EE7B7] border border-[#2F6E5D]"
            >
              <Play className="w-3.5 h-3.5" />
              {executing ? 'Executing...' : 'Run Live Positional Action'}
            </button>
            <button
              type="button"
              disabled={saving || !notes.trim()}
              onClick={() => void handleSaveToNotebook()}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-medium bg-[#7B2CBF] hover:bg-[#9333EA] disabled:opacity-50 text-white"
            >
              <Save className="w-3.5 h-3.5" />
              Archive Entry to Science Notebook
            </button>
          </div>

          <button
            type="button"
            onClick={() => void onSuspendAndClose(app.appId, notes.slice(0, 120) || 'Session preserved cleanly')}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-medium bg-[#221738] hover:bg-[#2F214C] text-[#E6D4FA] border border-[#3E2B61]"
          >
            <PauseCircle className="w-3.5 h-3.5" />
            Checkpoint &amp; Unload Resident
          </button>
        </div>
      </div>
    </div>
  );
}
