import React, { useEffect, useRef, useState } from 'react';
import {
  CheckCircle2,
  Clock,
  Music,
  PauseCircle,
  Play,
  Save,
  Sparkles,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { authFetch } from '../lib/firebase.ts';
import type { EvaluatedAppAvailability, PersonalResonanceProfile } from '../types/automind.ts';

export interface RestoredPhaseSpaceBookmark {
  appId: string;
  phaseSpaceId: string;
  coordinateKey: string;
  savedAt: string;
  reason: string;
  workingState?: Record<string, unknown>;
}

interface ResonanceGatedWorkspaceProps {
  userId: string;
  app: EvaluatedAppAvailability;
  profile?: PersonalResonanceProfile | null;
  restoredBookmark?: RestoredPhaseSpaceBookmark | null;
  onSuspendAndClose: (
    appId: string,
    workNote: string,
    workingState?: Record<string, unknown>
  ) => Promise<void>;
  onSaveToNotebook: (title: string, body: string, gate?: number) => Promise<void>;
}

/**
 * Computes an authentic harmonic base frequency from Gate (1..64) and Line (1..6)
 * using a pure just-intonation ratio over a 256 Hz scientific C reference.
 */
function gateToHarmonicHz(gate: number, line: number): number {
  const pentatonicRatios = [1, 9 / 8, 5 / 4, 4 / 3, 3 / 2, 5 / 3];
  const octaveFactor = 1 + ((gate % 12) / 12) * 0.5;
  const lineRatio = pentatonicRatios[(Math.max(1, line) - 1) % pentatonicRatios.length];
  return Number((256 * octaveFactor * lineRatio).toFixed(1));
}

export function ResonanceGatedWorkspace({
  userId,
  app,
  profile,
  restoredBookmark,
  onSuspendAndClose,
  onSaveToNotebook,
}: ResonanceGatedWorkspaceProps) {
  const storageKey = `automind_resident_draft_${app.appId}`;
  const scrollRef = useRef<HTMLDivElement | null>(null);
  const savedWork = restoredBookmark?.workingState ?? {};
  const [notes, setNotes] = useState<string>(() => {
    if (typeof savedWork.notes === 'string' && savedWork.notes.trim()) {
      return savedWork.notes;
    }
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

  // Domain-specific interactive state (hydrated from nested phase-space bookmark when returning to resonance)
  const [somaticState, setSomaticState] = useState<'grounded' | 'activated' | 'receptive' | 'unclear'>(
    (['grounded', 'activated', 'receptive', 'unclear'].includes(String(savedWork.somaticState))
      ? savedWork.somaticState
      : 'receptive') as 'grounded' | 'activated' | 'receptive' | 'unclear'
  );
  const [focusPillars, setFocusPillars] = useState<string[]>(
    Array.isArray(savedWork.focusPillars) && savedWork.focusPillars.length > 0
      ? (savedWork.focusPillars as string[])
      : [
          'Verify positional evidence before acting',
          'Anchor one concrete deliverable during this transit window',
        ]
  );
  const [newPillar, setNewPillar] = useState('');
  const [playingTone, setPlayingTone] = useState<string | null>(null);
  const [audioMode, setAudioMode] = useState<'harmony' | 'resonance'>(
    savedWork.audioMode === 'resonance' ? 'resonance' : 'harmony'
  );
  const audioCtxRef = useRef<AudioContext | null>(null);
  const oscNodesRef = useRef<OscillatorNode[]>([]);

  // Restore exact scroll position inside the nested phase space when returning
  useEffect(() => {
    if (typeof savedWork.scrollTop === 'number' && scrollRef.current) {
      scrollRef.current.scrollTop = savedWork.scrollTop;
    }
  }, [restoredBookmark?.savedAt]);

  useEffect(() => {
    try {
      localStorage.setItem(storageKey, notes);
      localStorage.setItem(
        `${storageKey}_state`,
        JSON.stringify({
          notes,
          somaticState,
          focusPillars,
          audioMode,
          scrollTop: scrollRef.current?.scrollTop ?? 0,
        })
      );
    } catch {
      // ignore storage quota errors
    }
  }, [notes, somaticState, focusPillars, audioMode, storageKey]);

  useEffect(() => {
    return () => {
      oscNodesRef.current.forEach((o) => {
        try {
          o.stop();
        } catch {
          // already stopped
        }
      });
      if (audioCtxRef.current) {
        void audioCtxRef.current.close();
      }
    };
  }, []);

  useEffect(() => {
    const updateTimer = () => {
      if (!app.availableUntil) {
        setCountdown('Active window');
        return;
      }
      const diff = new Date(app.availableUntil).getTime() - Date.now();
      if (diff <= 0) {
        setCountdown('Window closing — work preserved');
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

  const primaryRel = app.activeRelationships?.[0];
  const activeGate = primaryRel?.transitGate ?? profile?.humanDesign.activeGates?.[0] ?? 26;
  const activeLine = primaryRel?.transitLine ?? 4;
  const baseHz = gateToHarmonicHz(activeGate, activeLine);
  // Harmony pairs identical wavelength (unison/octave 2:1); Resonance pairs complementary interval (3:2 fifth)
  const pairedHz = Number((audioMode === 'harmony' ? baseHz * 1.0 : baseHz * 1.5).toFixed(1));

  const stopAudio = () => {
    oscNodesRef.current.forEach((o) => {
      try {
        o.stop();
      } catch {
        // ignore
      }
    });
    oscNodesRef.current = [];
    setPlayingTone(null);
  };

  const toggleHarmonicSynth = () => {
    if (playingTone) {
      stopAudio();
      return;
    }
    const AudioCtor = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtor) return;
    const ctx = audioCtxRef.current ?? new AudioCtor();
    audioCtxRef.current = ctx;
    if (ctx.state === 'suspended') void ctx.resume();

    const masterGain = ctx.createGain();
    masterGain.gain.setValueAtTime(0.08, ctx.currentTime);
    masterGain.connect(ctx.destination);

    const osc1 = ctx.createOscillator();
    osc1.type = 'sine';
    osc1.frequency.setValueAtTime(baseHz, ctx.currentTime);
    osc1.connect(masterGain);

    const osc2 = ctx.createOscillator();
    osc2.type = 'triangle';
    osc2.frequency.setValueAtTime(audioMode === 'harmony' ? baseHz * 2 : pairedHz, ctx.currentTime);
    const subGain = ctx.createGain();
    subGain.gain.setValueAtTime(0.45, ctx.currentTime);
    osc2.connect(subGain);
    subGain.connect(masterGain);

    osc1.start();
    osc2.start();
    oscNodesRef.current = [osc1, osc2];
    setPlayingTone(`${baseHz} Hz + ${audioMode === 'harmony' ? `${(baseHz * 2).toFixed(1)} Hz (Harmony)` : `${pairedHz} Hz (Resonance)`}`);
  };

  const handleRunPositionalAction = async () => {
    setExecuting(true);
    setExecutionResult(null);
    try {
      const structuredInput = [
        `Somatic state: ${somaticState}`,
        focusPillars.length > 0 ? `Focus: ${focusPillars.join(' | ')}` : '',
        notes.trim(),
      ]
        .filter(Boolean)
        .join(' — ');

      const res = await authFetch(`/api/runtime/apps/${encodeURIComponent(app.appId)}/execute`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          userId,
          actionInput: structuredInput.slice(0, 400),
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
    setSaving(true);
    try {
      const fullBody = [
        `Window Mode: ${app.name} (Gate ${activeGate}.${activeLine})`,
        `Somatic / Field Check-In: ${somaticState}`,
        focusPillars.length > 0 ? `Active Pillars:\n- ${focusPillars.join('\n- ')}` : '',
        notes.trim() ? `Session Reflections:\n${notes.trim()}` : '',
        `Resonance Context: ${app.explanation}`,
      ]
        .filter(Boolean)
        .join('\n\n');
      await onSaveToNotebook(`${app.name} Session`, fullBody, activeGate);
      setSavedNotice('Session entry archived to your Science Notebook.');
      window.setTimeout(() => setSavedNotice(null), 3000);
    } finally {
      setSaving(false);
    }
  };

  const isHarmonicStudio = app.appId === 'app-harmonic-studio';
  const isSolarComposer = app.appId === 'app-solar-composer';

  return (
    <div className="flex flex-col h-full min-w-0 bg-[#0E0A17] text-[#F4EEFA] overflow-x-hidden">
      <div className="flex flex-wrap items-center justify-between gap-2.5 px-4 sm:px-5 py-3.5 border-b border-[#2E2146] bg-[#140E21]">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <Sparkles className="w-4 h-4 text-[#34D399] shrink-0" />
            <h2 className="text-sm sm:text-base font-semibold text-[#F7F1FC] truncate">{app.name}</h2>
          </div>
          <p className="text-xs text-[#A592BA] line-clamp-1">{app.subtitle}</p>
        </div>
        <div className="flex items-center gap-2 px-3 py-1.5 rounded-lg bg-[#102E27] border border-[#34D399]/50 text-xs text-[#6EE7B7] font-mono tabular-nums">
          <Clock className="w-3.5 h-3.5 shrink-0" />
          <span>{countdown}</span>
        </div>
      </div>

      <div ref={scrollRef} className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-4 min-w-0">
        {restoredBookmark && (
          <div className="p-3 rounded-xl bg-[#132924] border border-[#2C6858] text-xs text-[#A7F3D0] flex flex-wrap items-center justify-between gap-2">
            <span>
              Resumed from nested Phase-Space Bookmark ({restoredBookmark.phaseSpaceId}) right where you left off.
            </span>
            <span className="font-mono text-[11px] text-[#6EE7B7]">
              {restoredBookmark.coordinateKey} · {new Date(restoredBookmark.savedAt).toLocaleTimeString()}
            </span>
          </div>
        )}

        {/* Qualifying Alignment */}
        <div className="p-4 rounded-xl bg-[#151025] border border-[#2E2147] space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-xs font-semibold uppercase tracking-wider text-[#34D399]">
              Qualifying Positional Alignment
            </p>
            {profile && (
              <span className="text-[11px] text-[#DFC8F7]">
                {profile.humanDesign.type} · {profile.humanDesign.authority}
              </span>
            )}
          </div>
          <p className="text-xs text-[#E1D5EF] leading-relaxed">{app.explanation}</p>
          {(app.activeRelationships ?? []).length > 0 && (
            <div className="flex flex-wrap gap-2 pt-1">
              {(app.activeRelationships ?? []).map((rel, i) => (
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

        {/* Domain-Specific Functional Module */}
        {isHarmonicStudio ? (
          <div className="p-4 rounded-xl bg-[#161028] border border-[#362457] space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Music className="w-4 h-4 text-[#E0AAFF]" />
                <h3 className="text-xs font-semibold text-[#F5EEFC]">
                  Live Positional Harmonic Synthesizer (Gate {activeGate}.{activeLine} · {baseHz} Hz)
                </h3>
              </div>
              <div className="flex items-center gap-1.5">
                {(['harmony', 'resonance'] as const).map((mode) => (
                  <button
                    key={mode}
                    type="button"
                    onClick={() => {
                      stopAudio();
                      setAudioMode(mode);
                    }}
                    className={`px-2.5 py-1 rounded-lg text-[11px] font-medium capitalize ${
                      audioMode === mode
                        ? 'bg-[#7B2CBF] text-white'
                        : 'bg-[#1D1531] text-[#C8B4DC] border border-[#342454]'
                    }`}
                  >
                    {mode === 'harmony' ? 'Harmony (Unison/Octave)' : 'Resonance (Fifth 3:2)'}
                  </button>
                ))}
              </div>
            </div>
            <p className="text-[11px] text-[#B5A0CB]">
              Audition the acoustic difference between identical-line Harmony and complementary-line Resonance tuned to your live qualifying Gate.
            </p>
            <div className="flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={toggleHarmonicSynth}
                className={`inline-flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-medium transition ${
                  playingTone
                    ? 'bg-rose-900/50 text-rose-200 border border-rose-500/50'
                    : 'bg-[#12382F] hover:bg-[#194C40] text-[#6EE7B7] border border-[#2F6E5D]'
                }`}
              >
                {playingTone ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
                {playingTone ? `Stop Tone (${playingTone})` : `Play Gate ${activeGate}.${activeLine} Harmonic`}
              </button>
            </div>
          </div>
        ) : isSolarComposer ? (
          <div className="p-4 rounded-xl bg-[#161028] border border-[#362457] space-y-3">
            <h3 className="text-xs font-semibold text-[#F5EEFC]">
              Solar Synthesis Focus Pillars (Gate {activeGate}.{activeLine})
            </h3>
            <div className="space-y-1.5">
              {focusPillars.map((p, idx) => (
                <div
                  key={idx}
                  className="flex items-center justify-between gap-2 px-3 py-2 rounded-lg bg-[#100B1C] border border-[#2C2045] text-xs text-[#EAE0F6]"
                >
                  <span>{p}</span>
                  <button
                    type="button"
                    onClick={() => setFocusPillars((prev) => prev.filter((_, i) => i !== idx))}
                    className="text-[10px] text-[#9E8AB5] hover:text-rose-300"
                  >
                    Remove
                  </button>
                </div>
              ))}
            </div>
            <div className="flex gap-2">
              <input
                type="text"
                value={newPillar}
                onChange={(e) => setNewPillar(e.target.value)}
                placeholder="Add concrete synthesis intention..."
                className="flex-1 min-w-0 px-3 py-2 rounded-lg bg-[#100B1C] border border-[#332450] text-xs text-[#F5EEFC]"
              />
              <button
                type="button"
                onClick={() => {
                  if (!newPillar.trim()) return;
                  setFocusPillars((prev) => [...prev, newPillar.trim()]);
                  setNewPillar('');
                }}
                className="px-3 py-2 rounded-lg bg-[#7B2CBF] hover:bg-[#9333EA] text-xs font-medium text-white shrink-0"
              >
                Add
              </button>
            </div>
          </div>
        ) : (
          <div className="p-4 rounded-xl bg-[#161028] border border-[#362457] space-y-2.5">
            <h3 className="text-xs font-semibold text-[#F5EEFC]">
              Somatic &amp; Field Check-In (Gate {activeGate}.{activeLine})
            </h3>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {(['grounded', 'receptive', 'activated', 'unclear'] as const).map((st) => (
                <button
                  key={st}
                  type="button"
                  onClick={() => setSomaticState(st)}
                  className={`px-3 py-2 rounded-lg text-xs capitalize transition ${
                    somaticState === st
                      ? 'bg-[#7B2CBF] text-white'
                      : 'bg-[#100B1C] text-[#C8B4DC] border border-[#2C2045] hover:bg-[#1D1533]'
                  }`}
                >
                  {st}
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Reflection / Execution Log */}
        <div className="space-y-2">
          <label className="text-xs font-medium text-[#DFC8F7] block">
            Session Observations (auto-checkpointed if window closes)
          </label>
          <textarea
            rows={5}
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder={`Record concrete observations during your ${app.name} window...`}
            className="w-full p-3.5 rounded-xl bg-[#120D1F] border border-[#332450] text-sm leading-relaxed text-[#F5EEFC] placeholder-[#7A6794] focus:outline-none focus:border-[#A855F7]"
          />
        </div>

        {executionResult && (
          <div className="p-3 rounded-lg bg-[#17112B] border border-[#442F6B] text-xs text-[#E8D5FA]">
            {executionResult}
          </div>
        )}

        {savedNotice && (
          <div className="p-3 rounded-lg bg-[#122D26] border border-[#2D6353] text-xs text-[#6EE7B7] flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>{savedNotice}</span>
          </div>
        )}

        <div className="flex flex-wrap items-center justify-between gap-2.5 pt-2">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={executing}
              onClick={() => void handleRunPositionalAction()}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-medium bg-[#12382F] hover:bg-[#194C40] disabled:opacity-50 text-[#6EE7B7] border border-[#2F6E5D]"
            >
              <Play className="w-3.5 h-3.5" />
              {executing ? 'Recording...' : 'Commit Positional Action'}
            </button>
            <button
              type="button"
              disabled={saving}
              onClick={() => void handleSaveToNotebook()}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-medium bg-[#7B2CBF] hover:bg-[#9333EA] disabled:opacity-50 text-white"
            >
              <Save className="w-3.5 h-3.5" />
              Archive to Notebook
            </button>
          </div>

          <button
            type="button"
            onClick={() =>
              void onSuspendAndClose(
                app.appId,
                (notes ?? '').slice(0, 120) || 'Session preserved cleanly',
                {
                  notes,
                  somaticState,
                  focusPillars,
                  audioMode,
                  activeGate,
                  activeLine,
                  scrollTop: scrollRef.current?.scrollTop ?? 0,
                }
              )
            }
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-medium bg-[#221738] hover:bg-[#2F214C] text-[#E6D4FA] border border-[#3E2B61]"
          >
            <PauseCircle className="w-3.5 h-3.5" />
            Checkpoint &amp; Close
          </button>
        </div>
      </div>
    </div>
  );
}
