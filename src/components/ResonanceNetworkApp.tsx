import React, { useCallback, useEffect, useState } from 'react';
import {
  Activity,
  ArrowUpRight,
  BookOpen,
  CheckCircle2,
  Compass,
  HeartHandshake,
  Layers,
  MessageSquare,
  Plus,
  Radio,
  RefreshCw,
  Send,
  Settings,
  Sparkles,
  Users,
  X,
} from 'lucide-react';
import { authFetch } from '../lib/firebase.ts';
import type {
  CalculationAuditItem,
  DailyResonanceCheckIn,
  PersonalResonanceProfile,
  PositionMeshesResponse,
  ResonanceMeshData,
  ResonancePodRecord,
  ZodiacSystemKey,
} from '../types/automind.ts';

interface ResonanceNetworkAppProps {
  userId: string;
  profile: PersonalResonanceProfile | null;
  defaultZodiac?: ZodiacSystemKey;
  calculationAudit?: CalculationAuditItem[];
  onOpenSettings: (section?: string) => void;
  onOpenBodyGraph: () => void;
  onLaunchApp?: (appId: string) => void;
  onProfileUpdated: () => Promise<void>;
}

type RNTab =
  | 'mesh'
  | 'pods'
  | 'daily-checkin'
  | 'positions-26'
  | 'fields'
  | 'astrology'
  | 'register-peer';

function WaveformSparkline({ values }: { values: number[] }) {
  if (!values || values.length === 0) return null;
  const max = Math.max(...values.map((v) => Math.abs(v)), 0.01);
  const w = 220;
  const h = 44;
  const points = values
    .map((v, i) => {
      const x = (i / Math.max(values.length - 1, 1)) * w;
      const y = h / 2 - (v / max) * (h * 0.4);
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    })
    .join(' ');

  return (
    <svg viewBox={`0 0 ${w} ${h}`} className="w-full h-11 overflow-visible">
      <line x1={0} y1={h / 2} x2={w} y2={h / 2} stroke="#362552" strokeWidth="1" strokeDasharray="3 3" />
      <polyline
        fill="none"
        stroke="#C084FC"
        strokeWidth="1.75"
        strokeLinejoin="round"
        points={points}
      />
    </svg>
  );
}

export function ResonanceNetworkApp({
  userId,
  profile,
  defaultZodiac = 'tropical',
  onOpenSettings,
  onOpenBodyGraph,
  onLaunchApp,
  onProfileUpdated,
}: ResonanceNetworkAppProps) {
  const [tab, setTab] = useState<RNTab>('mesh');
  const [mesh, setMesh] = useState<ResonanceMeshData | null>(null);
  const [positionMeshes, setPositionMeshes] = useState<PositionMeshesResponse | null>(null);
  const [positionFilter, setPositionFilter] = useState<'all' | 'Personality' | 'Design'>('all');
  const [selectedPosKey, setSelectedPosKey] = useState<string | null>(null);
  const [loadingMesh, setLoadingMesh] = useState(false);
  const [astroSystem, setAstroSystem] = useState<ZodiacSystemKey>(defaultZodiac);

  // Pods & Daily Check-Ins state
  const [pods, setPods] = useState<ResonancePodRecord[]>([]);
  const [activePodId, setActivePodId] = useState<string | null>(null);
  const [newPodName, setNewPodName] = useState('');
  const [newPodTheme, setNewPodTheme] = useState('Positional Inquiry');
  const [newPodDesc, setNewPodDesc] = useState('');
  const [newPodGate, setNewPodGate] = useState('');
  const [podMessageDraft, setPodMessageDraft] = useState('');

  const [dailyLogs, setDailyLogs] = useState<DailyResonanceCheckIn[]>([]);
  const [checkinResonance, setCheckinResonance] = useState(3);
  const [checkinClarity, setCheckinClarity] = useState(3);
  const [checkinNote, setCheckinNote] = useState('');
  const [checkinTags, setCheckinTags] = useState('transit, clarity');
  const [savingCheckin, setSavingCheckin] = useState(false);

  useEffect(() => {
    setAstroSystem(defaultZodiac);
  }, [defaultZodiac]);

  // Composer for Resonance Mesh posts
  const [postTitle, setPostTitle] = useState('');
  const [postBody, setPostBody] = useState('');
  const [postTopic, setPostTopic] = useState('Positional Research');
  const [postGate, setPostGate] = useState('');
  const [posting, setPosting] = useState(false);

  // Reply state per post
  const [replyDrafts, setReplyDrafts] = useState<Record<string, string>>({});

  // Register another real birth profile into the federated mesh
  const [peerName, setPeerName] = useState('');
  const [peerDate, setPeerDate] = useState('1991-06-14');
  const [peerTime, setPeerTime] = useState('14:20');
  const [peerPlace, setPeerPlace] = useState('Chicago, IL');
  const [peerTzOffset, setPeerTzOffset] = useState('-5');
  const [peerLat, setPeerLat] = useState('41.88');
  const [peerLon, setPeerLon] = useState('-87.63');
  const [registeringPeer, setRegisteringPeer] = useState(false);
  const [peerMessage, setPeerMessage] = useState<string | null>(null);

  const loadMesh = useCallback(async () => {
    setLoadingMesh(true);
    try {
      const uid = encodeURIComponent(userId);
      const [meshRes, posRes, podsRes, logsRes] = await Promise.all([
        authFetch(`/api/resonance/mesh?userId=${uid}`),
        authFetch(`/api/resonance/position-meshes?userId=${uid}`),
        authFetch(`/api/resonance/pods?userId=${uid}`),
        authFetch(`/api/resonance/daily-logs?userId=${uid}`),
      ]);
      if (meshRes.ok) {
        const data = (await meshRes.json()) as ResonanceMeshData;
        setMesh(data);
      }
      if (posRes.ok) {
        const posData = (await posRes.json()) as PositionMeshesResponse;
        setPositionMeshes(posData);
      }
      if (podsRes.ok) {
        const pData = (await podsRes.json()) as { pods?: ResonancePodRecord[] };
        const list = pData.pods ?? [];
        setPods(list);
        setActivePodId((cur) => cur ?? list[0]?.id ?? null);
      }
      if (logsRes.ok) {
        const lData = (await logsRes.json()) as { dailyLogs?: DailyResonanceCheckIn[] };
        setDailyLogs(lData.dailyLogs ?? []);
      }
    } finally {
      setLoadingMesh(false);
    }
  }, [userId]);

  useEffect(() => {
    void loadMesh();
  }, [loadMesh, profile?.savedAt]);

  const handlePublishPost = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!postTitle.trim() || !postBody.trim()) return;
    setPosting(true);
    try {
      const res = await authFetch('/api/resonance/mesh/posts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          userId,
          title: postTitle.trim(),
          body: postBody.trim(),
          channelTopic: postTopic,
          linkedGate: postGate ? Number(postGate) : null,
        }),
      });
      if (res.ok) {
        const data = (await res.json()) as { mesh: ResonanceMeshData };
        setMesh(data.mesh);
        setPostTitle('');
        setPostBody('');
        setPostGate('');
      }
    } finally {
      setPosting(false);
    }
  };

  const handleAcknowledge = async (postId: string) => {
    const res = await authFetch(`/api/resonance/mesh/posts/${encodeURIComponent(postId)}/acknowledge`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ userId }),
    });
    if (res.ok) {
      const data = (await res.json()) as { mesh: ResonanceMeshData };
      setMesh(data.mesh);
    }
  };

  const handleReply = async (postId: string) => {
    const body = (replyDrafts[postId] ?? '').trim();
    if (!body) return;
    const res = await authFetch(`/api/resonance/mesh/posts/${encodeURIComponent(postId)}/reply`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ userId, body }),
    });
    if (res.ok) {
      const data = (await res.json()) as { mesh: ResonanceMeshData };
      setMesh(data.mesh);
      setReplyDrafts((prev) => ({ ...prev, [postId]: '' }));
    }
  };

  const handleRegisterPeer = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!peerName.trim() || !peerDate || !peerTime) return;
    setRegisteringPeer(true);
    setPeerMessage(null);
    try {
      const peerId = `peer-${peerName.toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 24)}-${Date.now().toString(36).slice(-4)}`;
      const res = await authFetch('/api/resonance/profile', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          userId: peerId,
          name: peerName.trim(),
          date: peerDate,
          time: peerTime,
          birthplace: peerPlace.trim() || 'Unspecified',
          timezone: `UTC${Number(peerTzOffset) >= 0 ? '+' : ''}${peerTzOffset}`,
          timezoneOffset: Number(peerTzOffset) || 0,
          lat: Number(peerLat) || 0,
          lon: Number(peerLon) || 0,
        }),
      });
      if (res.ok) {
        setPeerName('');
        setPeerMessage('Birth profile calculated with original AstroEngine & HumanDesignEngine and added to your positional mesh.');
        await loadMesh();
        await onProfileUpdated();
      } else {
        const err = (await res.json()) as { error?: string };
        setPeerMessage(err.error ?? 'Could not register profile.');
      }
    } finally {
      setRegisteringPeer(false);
    }
  };

  const fieldsList = profile ? Object.values(profile.fields) : [];

  return (
    <div className="flex flex-col h-full min-w-0 overflow-x-hidden bg-[#0E0A17] text-[#F4EEFA]">
      {/* Header bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 px-4 sm:px-5 py-3.5 border-b border-[#2E2146] bg-[#140E21]">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <Radio className="w-4 h-4 text-[#C084FC] shrink-0" />
            <h2 className="text-base font-semibold tracking-tight text-[#F7F1FC] truncate">Resonance Network</h2>
          </div>
          <p className="text-xs text-[#A592BA]">
            Federated positional mesh · 26 overlapping access coordinates, Pods, and Harmony/Resonance dynamics
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={onOpenBodyGraph}
            className="px-3 py-1.5 rounded-lg text-xs font-medium bg-[#211635] hover:bg-[#2C1E46] text-[#DFC8F7] border border-[#3B2A5A] transition-colors"
          >
            Open BodyGraph
          </button>
          <button
            type="button"
            onClick={() => onOpenSettings('availability')}
            className="px-2.5 py-1.5 rounded-lg text-xs bg-[#1D1430] hover:bg-[#2A1D43] text-[#C8B4DC] border border-[#332450] transition-colors"
            title="Calculation conventions & engine provenance in Settings"
          >
            Engine Settings
          </button>
          <button
            type="button"
            onClick={() => void loadMesh()}
            className="p-1.5 rounded-lg bg-[#1D1430] hover:bg-[#2A1D43] text-[#C8B4DC] border border-[#332450]"
            title="Refresh positional mesh"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loadingMesh ? 'animate-spin' : ''}`} />
          </button>
        </div>
      </div>

      {/* Navigation tabs */}
      <div className="flex items-center gap-1 px-3 sm:px-4 pt-2 border-b border-[#2A1E40] bg-[#120D1E] overflow-x-auto">
        {(
          [
            { id: 'mesh', label: 'Feed & Harmony/Resonance', icon: Users },
            { id: 'pods', label: 'Pods', icon: MessageSquare },
            { id: 'daily-checkin', label: 'Daily Check-In', icon: HeartHandshake },
            { id: 'positions-26', label: '26 Position Meshes', icon: Layers },
            { id: 'fields', label: '9 Consciousness Fields', icon: Activity },
            { id: 'astrology', label: 'Four-Zodiac Astrology', icon: Compass },
            { id: 'register-peer', label: 'Compare a Birth Chart', icon: Plus },
          ] as const
        ).map(({ id, label, icon: Icon }) => (
          <button
            key={id}
            type="button"
            onClick={() => setTab(id)}
            className={`shrink-0 flex items-center gap-1.5 px-3 py-2 text-xs font-medium border-b-2 whitespace-nowrap transition-colors ${
              tab === id
                ? 'border-[#C084FC] text-[#F7F1FC]'
                : 'border-transparent text-[#9D8AB3] hover:text-[#DFC8F7]'
            }`}
          >
            <Icon className="w-3.5 h-3.5" />
            {label}
          </button>
        ))}
      </div>

      {/* Personal birth chart prompt when missing */}
      {!profile && (
        <div className="mx-5 mt-4 p-4 rounded-xl bg-[#1A122B] border border-[#472F6F] flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-sm font-medium text-[#F5EEFC]">Your personal birth chart is not configured yet</p>
            <p className="text-xs text-[#B5A1CA] mt-0.5">
              Enter your birth date, exact birth time, and birthplace in Settings to compute your 26 planetary positions, BodyGraph, 9 Consciousness Fields, and real positional matching.
            </p>
          </div>
          <button
            type="button"
            onClick={() => onOpenSettings('profile')}
            className="flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-medium bg-[#7B2CBF] hover:bg-[#9333EA] text-white transition-colors"
          >
            <Settings className="w-3.5 h-3.5" />
            Configure Birth Chart
          </button>
        </div>
      )}

      {/* Main content */}
      <div className="flex-1 overflow-y-auto p-5 space-y-5">
        {tab === 'mesh' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            {/* Positional Peers column */}
            <div className="lg:col-span-5 space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-semibold text-[#EFE5FA]">Registered Positional Peers</h3>
                <span className="text-xs text-[#9E8AB5]">
                  {mesh ? `${mesh.peers.length} connected` : 'Loading...'}
                </span>
              </div>

              {mesh && mesh.peers.length === 0 ? (
                <div className="p-4 rounded-xl bg-[#150F24] border border-[#2C1F45] text-xs text-[#AD98C4] space-y-2">
                  <p>No other birth profiles are registered in your local federated mesh yet.</p>
                  <p>
                    Resonance Network never invents fictional creators or arbitrary vectors. Add a real collaborator or friend&apos;s birth chart in <strong className="text-[#DFC8F7]">Compare a Birth Chart</strong> to inspect authentic electromagnetic channels and field resonance.
                  </p>
                  <button
                    type="button"
                    onClick={() => setTab('register-peer')}
                    className="mt-1 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#271940] hover:bg-[#342254] text-[#E6D4FA] border border-[#442F6B]"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    Register Peer Birth Chart
                  </button>
                </div>
              ) : (
                <div className="space-y-3">
                  {mesh?.peers.map((peer) => (
                    <div
                      key={peer.userId}
                      className="p-4 rounded-xl bg-[#161026] border border-[#2E2147] space-y-2.5"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <p className="text-sm font-semibold text-[#F6EFFC]">{peer.name}</p>
                          <p className="text-xs text-[#B5A0CB]">
                            {peer.hdType} · Profile {peer.profile} · {peer.authority}
                          </p>
                        </div>
                        {peer.resonance ? (
                          <div className="text-right">
                            <span className="text-sm font-semibold tabular-nums text-[#34D399]">
                              {Math.round(peer.resonance.overall * 100)}%
                            </span>
                            <p className="text-[11px] text-[#A28FB8]">{peer.resonance.compatibility}</p>
                          </div>
                        ) : (
                          <span className="text-[11px] text-[#8E7AA6]">Configure chart to match</span>
                        )}
                      </div>

                      <div className="text-xs text-[#C5B2DA] flex flex-wrap gap-x-3 gap-y-1">
                        {peer.sunGate && <span>Sun Gate {peer.sunGate}.{peer.sunLine}</span>}
                        {peer.dominantField && <span>Dominant: {peer.dominantField}</span>}
                        <span>{peer.definedCentersCount}/9 centers defined</span>
                      </div>

                      {peer.resonance && (
                        <div className="pt-2 border-t border-[#2A1E40] space-y-1.5 text-xs">
                          {peer.resonance.electromagneticDetails.length > 0 ? (
                            <div>
                              <p className="text-[11px] text-[#C88FB8] font-medium">Electromagnetic Channels Formed</p>
                              <div className="flex flex-wrap gap-1.5 mt-1">
                                {peer.resonance.electromagneticDetails.map((em) => (
                                  <span
                                    key={em.channel}
                                    className="px-2 py-0.5 rounded bg-[#27183E] border border-[#493072] text-[#E9D7FC]"
                                  >
                                    {em.channel} ({em.centers})
                                  </span>
                                ))}
                              </div>
                            </div>
                          ) : (
                            <p className="text-[11px] text-[#8E7AA6]">No direct electromagnetic channel bridges.</p>
                          )}

                          {peer.resonance.sharedGates.length > 0 && (
                            <p className="text-[11px] text-[#B8A4CF]">
                              Shared Gates: {peer.resonance.sharedGates.map((g) => `Gate ${g}`).join(', ')}
                            </p>
                          )}
                        </div>
                      )}
                    </div>
                  ))}

                  {/* Qualitative Harmony vs. Resonance Breakdown (No Universal Superiority) */}
                  {mesh?.harmonyVsResonance && mesh.harmonyVsResonance.length > 0 && (
                    <div className="p-4 rounded-xl bg-[#150F24] border border-[#342554] space-y-2.5">
                      <div>
                        <p className="text-xs font-semibold text-[#E0AAFF]">
                          Harmony vs. Resonance Line Dynamics
                        </p>
                        <p className="text-[11px] text-[#A992C2] mt-0.5 leading-relaxed">
                          <strong className="text-[#34D399]">Harmony</strong> pairs identical lines (1↔1 through 6↔6, e.g. 4↔4).{' '}
                          <strong className="text-[#C88FB8]">Resonance</strong> pairs complementary lines (1↔4, 2↔5, 3↔6). Neither is universally superior — qualitative fit depends on Gate, hexagram, line, and situational context.
                        </p>
                      </div>
                      {mesh.harmonyVsResonance.map((item) => (
                        <div
                          key={item.peerUserId}
                          className="rounded-lg bg-[#100B1C] border border-[#2A1E43] p-2.5 text-[11px] space-y-1.5"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-semibold text-[#F6EFFC]">{item.peerName}</span>
                            <div className="flex items-center gap-2 font-mono text-[10px]">
                              <span className="text-[#34D399]">Harmony: {item.harmonyCount}</span>
                              <span className="text-[#C88FB8]">Resonance: {item.resonanceCount}</span>
                              <span className="text-[#9E8AB5]">Cross: {item.crossLineCount}</span>
                            </div>
                          </div>
                          {(item.links ?? []).slice(0, 4).map((lk, i) => (
                            <div key={i} className="flex items-center justify-between gap-2 text-[10px] text-[#C8B4DC]">
                              <span>
                                G{lk.gateA}.{lk.lineA} ↔ G{lk.gateB}.{lk.lineB}{' '}
                                {lk.channelLabel ? `(${lk.channelLabel})` : ''}
                              </span>
                              <span
                                className={`font-mono ${
                                  lk.lineDynamics === 'Harmony'
                                    ? 'text-[#34D399]'
                                    : lk.lineDynamics === 'Resonance'
                                    ? 'text-[#C88FB8]'
                                    : 'text-[#9E8AB5]'
                                }`}
                              >
                                {lk.lineDynamics} · {lk.linePairLabel}
                              </span>
                            </div>
                          ))}
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* Mesh Dispatches / Social Feed column */}
            <div className="lg:col-span-7 space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-semibold text-[#EFE5FA]">Resonance Mesh Dispatches</h3>
                <span className="text-xs text-[#9E8AB5]">Hosted inside AutoMind · Positional provenance</span>
              </div>

              {/* Publish new dispatch */}
              <form
                onSubmit={handlePublishPost}
                className="p-4 rounded-xl bg-[#161026] border border-[#2F2248] space-y-3"
              >
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                  <input
                    type="text"
                    value={postTitle}
                    onChange={(e) => setPostTitle(e.target.value)}
                    placeholder="Dispatch title..."
                    className="sm:col-span-2 px-3 py-2 rounded-lg bg-[#0F0A1A] border border-[#31224D] text-xs text-[#F4EEFA] placeholder-[#7C6994] focus:outline-none focus:border-[#A855F7]"
                  />
                  <input
                    type="number"
                    min={1}
                    max={64}
                    value={postGate}
                    onChange={(e) => setPostGate(e.target.value)}
                    placeholder="Gate (1–64)"
                    className="px-3 py-2 rounded-lg bg-[#0F0A1A] border border-[#31224D] text-xs text-[#F4EEFA] placeholder-[#7C6994] focus:outline-none focus:border-[#A855F7]"
                  />
                </div>
                <textarea
                  rows={2}
                  value={postBody}
                  onChange={(e) => setPostBody(e.target.value)}
                  placeholder="Share a positional observation, transit reflection, or research finding with the mesh..."
                  className="w-full px-3 py-2 rounded-lg bg-[#0F0A1A] border border-[#31224D] text-xs text-[#F4EEFA] placeholder-[#7C6994] focus:outline-none focus:border-[#A855F7]"
                />
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <select
                    value={postTopic}
                    onChange={(e) => setPostTopic(e.target.value)}
                    className="px-2.5 py-1.5 rounded-lg bg-[#0F0A1A] border border-[#31224D] text-xs text-[#DFC8F7]"
                  >
                    <option value="Positional Research">Positional Research</option>
                    <option value="Transit Observation">Transit Observation</option>
                    <option value="Consciousness Lab">Consciousness Lab</option>
                    <option value="Channel Synthesis">Channel Synthesis</option>
                  </select>
                  <button
                    type="submit"
                    disabled={posting || !postTitle.trim() || !postBody.trim()}
                    className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-medium bg-[#7B2CBF] hover:bg-[#9333EA] disabled:opacity-50 text-white transition-colors"
                  >
                    <Send className="w-3.5 h-3.5" />
                    Publish to Mesh
                  </button>
                </div>
              </form>

              {/* Posts list */}
              <div className="space-y-3">
                {mesh?.posts.length === 0 && (
                  <div className="p-5 rounded-xl bg-[#150F24] border border-[#2C1F45] text-xs text-[#A592BA]">
                    No dispatches published yet. Publish your first positional observation above to start your Resonance Mesh feed.
                  </div>
                )}
                {mesh?.posts.map((post) => {
                  const acked = post.resonanceAcknowledgements.includes(userId);
                  return (
                    <div
                      key={post.id}
                      className="p-4 rounded-xl bg-[#161026] border border-[#2E2147] space-y-2.5"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <h4 className="text-sm font-semibold text-[#F6EFFC]">{post.title}</h4>
                          <p className="text-[11px] text-[#AD98C4] mt-0.5">
                            {post.authorName} · {post.authorHdType} ({post.authorProfile})
                            {post.authorSunGate > 0 ? ` · Sun Gate ${post.authorSunGate}.${post.authorSunLine}` : ''}
                          </p>
                        </div>
                        <div className="flex items-center gap-1.5 text-[11px]">
                          <span className="px-2 py-0.5 rounded bg-[#23173A] text-[#C88FB8] border border-[#3B285C]">
                            {post.channelTopic}
                          </span>
                          {post.linkedGate && (
                            <span className="px-2 py-0.5 rounded bg-[#1E1433] text-[#34D399] border border-[#2C4B44]">
                              Gate {post.linkedGate}
                            </span>
                          )}
                        </div>
                      </div>

                      <p className="text-xs leading-relaxed text-[#E2D6F0] whitespace-pre-wrap">{post.body}</p>

                      <div className="flex items-center justify-between pt-2 border-t border-[#291D3F] text-xs">
                        <button
                          type="button"
                          onClick={() => void handleAcknowledge(post.id)}
                          className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border transition-colors ${
                            acked
                              ? 'bg-[#17302B] border-[#34D399]/60 text-[#34D399]'
                              : 'bg-[#1D1430] border-[#332450] text-[#C8B4DC] hover:text-white'
                          }`}
                        >
                          <HeartHandshake className="w-3.5 h-3.5" />
                          Resonates ({post.resonanceAcknowledgements.length})
                        </button>
                        <span className="text-[11px] text-[#8E7AA6]">
                          {new Date(post.createdAt).toLocaleString()}
                        </span>
                      </div>

                      {/* Replies */}
                      {post.replies.length > 0 && (
                        <div className="pl-3 border-l-2 border-[#362552] space-y-2 mt-2">
                          {post.replies.map((r) => (
                            <div key={r.id} className="text-xs">
                              <span className="font-medium text-[#E6D4FA]">{r.authorName}</span>
                              {r.authorSunGate && (
                                <span className="text-[11px] text-[#9E8AB5] ml-1.5">Gate {r.authorSunGate}</span>
                              )}
                              <p className="text-[#C8B4DC] mt-0.5">{r.body}</p>
                            </div>
                          ))}
                        </div>
                      )}

                      {/* Reply input */}
                      <div className="flex items-center gap-2 pt-1">
                        <input
                          type="text"
                          value={replyDrafts[post.id] ?? ''}
                          onChange={(e) =>
                            setReplyDrafts((prev) => ({ ...prev, [post.id]: e.target.value }))
                          }
                          placeholder="Add a reply..."
                          className="flex-1 px-2.5 py-1.5 rounded-lg bg-[#0F0A1A] border border-[#2F2149] text-xs text-[#F4EEFA] placeholder-[#75628E] focus:outline-none focus:border-[#A855F7]"
                        />
                        <button
                          type="button"
                          onClick={() => void handleReply(post.id)}
                          className="px-2.5 py-1.5 rounded-lg bg-[#25183D] hover:bg-[#322152] text-xs text-[#E6D4FA] border border-[#3E2B61]"
                        >
                          <MessageSquare className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        )}

        {tab === 'pods' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            <div className="lg:col-span-5 space-y-4">
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  if (!newPodName.trim()) return;
                  const res = await authFetch('/api/resonance/pods', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({
                      userId,
                      name: newPodName.trim(),
                      theme: newPodTheme,
                      description: newPodDesc.trim(),
                      anchorGate: newPodGate ? Number(newPodGate) : null,
                    }),
                  });
                  if (res.ok) {
                    const data = (await res.json()) as { pod: ResonancePodRecord; pods: ResonancePodRecord[] };
                    setPods(data.pods);
                    setActivePodId(data.pod.id);
                    setNewPodName('');
                    setNewPodDesc('');
                    setNewPodGate('');
                  }
                }}
                className="p-4 rounded-xl bg-[#161026] border border-[#2F2248] space-y-2.5"
              >
                <h3 className="text-sm font-semibold text-[#F6EFFC]">Create a Resonance Pod</h3>
                <input
                  type="text"
                  value={newPodName}
                  onChange={(e) => setNewPodName(e.target.value)}
                  placeholder="Pod name (e.g. Gate 16 Experimenters)..."
                  className="w-full px-3 py-2 rounded-lg bg-[#0F0A1A] border border-[#31224D] text-xs text-[#F4EEFA]"
                />
                <div className="grid grid-cols-2 gap-2">
                  <input
                    type="text"
                    value={newPodTheme}
                    onChange={(e) => setNewPodTheme(e.target.value)}
                    placeholder="Theme"
                    className="px-3 py-2 rounded-lg bg-[#0F0A1A] border border-[#31224D] text-xs text-[#F4EEFA]"
                  />
                  <input
                    type="number"
                    min={1}
                    max={64}
                    value={newPodGate}
                    onChange={(e) => setNewPodGate(e.target.value)}
                    placeholder="Anchor Gate (opt)"
                    className="px-3 py-2 rounded-lg bg-[#0F0A1A] border border-[#31224D] text-xs text-[#F4EEFA]"
                  />
                </div>
                <textarea
                  rows={2}
                  value={newPodDesc}
                  onChange={(e) => setNewPodDesc(e.target.value)}
                  placeholder="Shared inquiry or purpose..."
                  className="w-full px-3 py-2 rounded-lg bg-[#0F0A1A] border border-[#31224D] text-xs text-[#F4EEFA]"
                />
                <button
                  type="submit"
                  className="w-full py-2 rounded-lg bg-[#7B2CBF] hover:bg-[#9333EA] text-xs font-medium text-white"
                >
                  Create Pod
                </button>
              </form>

              <div className="space-y-2">
                {pods.length === 0 ? (
                  <div className="p-4 rounded-xl bg-[#150F24] border border-[#2C1F45] text-xs text-[#A992C2]">
                    No Resonance Pods yet. Create the first pod above to collaborate around shared gates, transits, or field experiments.
                  </div>
                ) : (
                  pods.map((pod) => (
                    <button
                      key={pod.id}
                      type="button"
                      onClick={() => setActivePodId(pod.id)}
                      className={`w-full text-left p-3.5 rounded-xl border transition-colors ${
                        activePodId === pod.id
                          ? 'bg-[#22163B] border-[#C084FC]/70'
                          : 'bg-[#161026] border-[#2E2147] hover:border-[#493275]'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-sm font-semibold text-[#F6EFFC]">{pod.name}</span>
                        {pod.anchorGate && (
                          <span className="text-[10px] font-mono text-[#34D399]">Gate {pod.anchorGate}</span>
                        )}
                      </div>
                      <p className="text-[11px] text-[#C88FB8] mt-0.5">
                        {pod.theme} · {pod.members.length} member{pod.members.length === 1 ? '' : 's'}
                      </p>
                      {pod.description && (
                        <p className="text-xs text-[#B5A0CB] mt-1 line-clamp-2">{pod.description}</p>
                      )}
                    </button>
                  ))
                )}
              </div>
            </div>

            <div className="lg:col-span-7">
              {(() => {
                const activePod = pods.find((p) => p.id === activePodId) ?? pods[0] ?? null;
                if (!activePod) {
                  return (
                    <div className="p-6 rounded-xl bg-[#150F24] border border-[#2C1F45] text-xs text-[#A992C2]">
                      Select or create a Resonance Pod to exchange notes and observations.
                    </div>
                  );
                }
                const isMember = activePod.members.some((m) => m.userId === userId);
                return (
                  <div className="rounded-xl bg-[#161026] border border-[#2F2248] flex flex-col min-h-[380px]">
                    <div className="p-4 border-b border-[#2A1E40] flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <h4 className="text-sm font-semibold text-[#F6EFFC]">{activePod.name}</h4>
                        <p className="text-xs text-[#A992C2]">
                          {activePod.theme} · Members: {activePod.members.map((m) => m.name).join(', ')}
                        </p>
                      </div>
                      {!isMember && (
                        <button
                          type="button"
                          onClick={async () => {
                            const res = await authFetch(`/api/resonance/pods/${encodeURIComponent(activePod.id)}/join`, {
                              method: 'POST',
                              headers: { 'Content-Type': 'application/json' },
                              body: JSON.stringify({ userId }),
                            });
                            if (res.ok) {
                              const d = (await res.json()) as { pods: ResonancePodRecord[] };
                              setPods(d.pods);
                            }
                          }}
                          className="px-3 py-1.5 rounded-lg bg-[#34D399]/15 border border-[#34D399]/40 text-xs text-[#34D399]"
                        >
                          Join Pod
                        </button>
                      )}
                    </div>

                    <div className="flex-1 p-4 space-y-2.5 overflow-y-auto max-h-80">
                      {activePod.messages.length === 0 ? (
                        <p className="text-xs text-[#9E8AB5]">No messages in this pod yet.</p>
                      ) : (
                        activePod.messages.map((m) => (
                          <div key={m.id} className="p-3 rounded-xl bg-[#100B1C] border border-[#291D3F] text-xs">
                            <div className="flex items-center justify-between text-[11px] text-[#C88FB8]">
                              <span className="font-medium text-[#EFE5FA]">
                                {m.authorName} · {m.authorHdType}
                              </span>
                              <span>{new Date(m.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>
                            </div>
                            <p className="text-[#E2D6F0] mt-1 whitespace-pre-wrap">{m.body}</p>
                          </div>
                        ))
                      )}
                    </div>

                    <form
                      onSubmit={async (e) => {
                        e.preventDefault();
                        if (!podMessageDraft.trim()) return;
                        const res = await authFetch(`/api/resonance/pods/${encodeURIComponent(activePod.id)}/messages`, {
                          method: 'POST',
                          headers: { 'Content-Type': 'application/json' },
                          body: JSON.stringify({
                            userId,
                            body: podMessageDraft.trim(),
                            linkedGate: activePod.anchorGate,
                          }),
                        });
                        if (res.ok) {
                          const d = (await res.json()) as { pods: ResonancePodRecord[] };
                          setPods(d.pods);
                          setPodMessageDraft('');
                        }
                      }}
                      className="p-3 border-t border-[#2A1E40] flex gap-2"
                    >
                      <input
                        type="text"
                        value={podMessageDraft}
                        onChange={(e) => setPodMessageDraft(e.target.value)}
                        placeholder="Share an update with this pod..."
                        className="flex-1 px-3 py-2 rounded-lg bg-[#0F0A1A] border border-[#31224D] text-xs text-[#F4EEFA]"
                      />
                      <button
                        type="submit"
                        className="px-3.5 py-2 rounded-lg bg-[#7B2CBF] hover:bg-[#9333EA] text-xs font-medium text-white"
                      >
                        Send
                      </button>
                    </form>
                  </div>
                );
              })()}
            </div>
          </div>
        )}

        {tab === 'daily-checkin' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                setSavingCheckin(true);
                try {
                  const res = await authFetch('/api/resonance/daily-logs', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({
                      userId,
                      logDate: new Date().toISOString().slice(0, 10),
                      resonanceLevel: checkinResonance,
                      clarityLevel: checkinClarity,
                      note: checkinNote,
                      tags: checkinTags.split(',').map((t) => t.trim()).filter(Boolean),
                    }),
                  });
                  if (res.ok) {
                    const d = (await res.json()) as { dailyLogs: DailyResonanceCheckIn[] };
                    setDailyLogs(d.dailyLogs);
                    setCheckinNote('');
                  }
                } finally {
                  setSavingCheckin(false);
                }
              }}
              className="lg:col-span-5 p-4 rounded-xl bg-[#161026] border border-[#2F2248] space-y-3"
            >
              <div>
                <h3 className="text-sm font-semibold text-[#F6EFFC]">Daily Resonance Check-In</h3>
                <p className="text-xs text-[#A992C2] mt-0.5">
                  Log today&apos;s lived resonance and decision clarity anchored to the live Solar transit Gate &amp; Line.
                </p>
              </div>
              <div className="space-y-1">
                <label className="text-xs text-[#DFC8F7] flex justify-between">
                  <span>Resonance Alignment (1–4)</span>
                  <span className="font-mono text-[#34D399]">{checkinResonance}/4</span>
                </label>
                <input
                  type="range"
                  min={1}
                  max={4}
                  value={checkinResonance}
                  onChange={(e) => setCheckinResonance(Number(e.target.value))}
                  className="w-full accent-[#34D399]"
                />
              </div>
              <div className="space-y-1">
                <label className="text-xs text-[#DFC8F7] flex justify-between">
                  <span>Inner Authority Clarity (1–4)</span>
                  <span className="font-mono text-[#C084FC]">{checkinClarity}/4</span>
                </label>
                <input
                  type="range"
                  min={1}
                  max={4}
                  value={checkinClarity}
                  onChange={(e) => setCheckinClarity(Number(e.target.value))}
                  className="w-full accent-[#C084FC]"
                />
              </div>
              <textarea
                rows={3}
                value={checkinNote}
                onChange={(e) => setCheckinNote(e.target.value)}
                placeholder="What stood out in your interactions, energy, or timing today?"
                className="w-full px-3 py-2 rounded-lg bg-[#0F0A1A] border border-[#31224D] text-xs text-[#F4EEFA]"
              />
              <input
                type="text"
                value={checkinTags}
                onChange={(e) => setCheckinTags(e.target.value)}
                placeholder="Comma-separated tags"
                className="w-full px-3 py-2 rounded-lg bg-[#0F0A1A] border border-[#31224D] text-xs text-[#F4EEFA]"
              />
              <button
                type="submit"
                disabled={savingCheckin}
                className="w-full py-2 rounded-lg bg-[#7B2CBF] hover:bg-[#9333EA] text-xs font-medium text-white disabled:opacity-60"
              >
                {savingCheckin ? 'Saving Check-In...' : 'Save Today’s Check-In'}
              </button>
            </form>

            <div className="lg:col-span-7 space-y-3">
              <h3 className="text-sm font-semibold text-[#EFE5FA]">Recent Check-In History ({dailyLogs.length})</h3>
              {dailyLogs.length === 0 ? (
                <div className="p-5 rounded-xl bg-[#150F24] border border-[#2C1F45] text-xs text-[#A592BA]">
                  No daily check-ins recorded yet. Log your first entry on the left.
                </div>
              ) : (
                dailyLogs.map((entry) => (
                  <div key={entry.id} className="p-4 rounded-xl bg-[#161026] border border-[#2E2147] space-y-1.5 text-xs">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-semibold text-[#F6EFFC]">{entry.logDate}</span>
                      <div className="flex items-center gap-2 font-mono text-[11px]">
                        <span className="text-[#E0AAFF]">☉ Gate {entry.sunTransitGate}.{entry.sunTransitLine}</span>
                        <span className="text-[#34D399]">Resonance {entry.resonanceLevel}/4</span>
                        <span className="text-[#C88FB8]">Clarity {entry.clarityLevel}/4</span>
                      </div>
                    </div>
                    {entry.note && <p className="text-[#E2D6F0] whitespace-pre-wrap">{entry.note}</p>}
                    {entry.tags.length > 0 && (
                      <div className="flex flex-wrap gap-1.5 pt-1">
                        {entry.tags.map((t) => (
                          <span key={t} className="px-2 py-0.5 rounded bg-[#211738] text-[10px] text-[#C8B4DC]">
                            #{t}
                          </span>
                        ))}
                      </div>
                    )}
                  </div>
                ))
              )}
            </div>
          </div>
        )}

        {tab === 'positions-26' && (
          <div className="space-y-4">
            {!positionMeshes || !positionMeshes.registered ? (
              <div className="p-6 rounded-xl bg-[#150F24] border border-[#2C1F45] text-sm text-[#B5A0CB]">
                Configure your personal birth chart in Settings to instantiate your 26 independent overlapping positional meshes (13 Personality + 13 Design).
              </div>
            ) : (
              <>
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h3 className="text-sm font-semibold text-[#F6EFFC]">
                      26 Overlapping Positional Meshes ({positionMeshes.uniqueGateMeshCount} Unique Gate Anchors ·{' '}
                      {positionMeshes.overlappingGateCount} Multi-Position Overlaps)
                    </h3>
                    <p className="text-xs text-[#AD98C4] mt-0.5">
                      Select any positional mesh below to open its navigable access portal for connected applications, Pods, peers, experiments, and Notebook records.
                    </p>
                  </div>
                  <div className="flex items-center gap-1 bg-[#150F24] p-1 rounded-lg border border-[#2E2147]">
                    {(['all', 'Personality', 'Design'] as const).map((side) => (
                      <button
                        key={side}
                        type="button"
                        onClick={() => setPositionFilter(side)}
                        className={`px-2.5 py-1 rounded text-xs font-medium transition-colors ${
                          positionFilter === side
                            ? 'bg-[#7B2CBF] text-white'
                            : 'text-[#B5A0CB] hover:text-white'
                        }`}
                      >
                        {side === 'all' ? 'All 26' : side}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Selected Positional Mesh Access Portal */}
                {(() => {
                  const selectedPos =
                    positionMeshes.positions.find((p) => p.positionKey === selectedPosKey) ?? null;
                  if (!selectedPos) return null;
                  const connectedPods = selectedPos.connectedPods ?? [];
                  const connectedApps = selectedPos.connectedApps ?? [];
                  const connectedPeers = selectedPos.connectedPeers ?? [];
                  const connectedLab = selectedPos.connectedLabExperiments ?? [];
                  const connectedNotes = selectedPos.connectedNotebookEntries ?? [];
                  const connectedConstituents = selectedPos.connectedConstituents ?? [];

                  return (
                    <div className="p-4 sm:p-5 rounded-2xl bg-[#1A122C] border border-[#7B2CBF]/60 space-y-4">
                      <div className="flex flex-wrap items-start justify-between gap-3">
                        <div>
                          <div className="flex flex-wrap items-center gap-2">
                            <span
                              className={`text-xs font-semibold uppercase tracking-wider ${
                                selectedPos.side === 'Design' ? 'text-[#E88CA8]' : 'text-[#C084FC]'
                              }`}
                            >
                              {selectedPos.side} {selectedPos.planet}
                            </span>
                            <span className="text-xs font-mono text-[#34D399] tabular-nums">
                              Gate {selectedPos.gate}.{selectedPos.line} · C{selectedPos.color}·T{selectedPos.tone}·B{selectedPos.base}/5
                            </span>
                          </div>
                          <h4 className="text-base font-semibold text-[#F7F1FC] mt-0.5">
                            {selectedPos.keyword} — {selectedPos.hexagramName}
                          </h4>
                          <p className="text-xs text-[#B5A0CB]">
                            {selectedPos.center} Center · {selectedPos.zodiacSign} · House {selectedPos.house12} (12H) / H{selectedPos.house8} (8H)
                            {selectedPos.overlappingPositionsInSelf.length > 0
                              ? ` · Overlaps ${selectedPos.overlappingPositionsInSelf.join(', ')}`
                              : ''}
                          </p>
                        </div>

                        <div className="flex flex-wrap items-center gap-2">
                          <button
                            type="button"
                            onClick={onOpenBodyGraph}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs bg-[#261842] hover:bg-[#342159] text-[#E8D5FA] border border-[#493072]"
                          >
                            BodyGraph
                            <ArrowUpRight className="w-3 h-3" />
                          </button>
                          {onLaunchApp && (
                            <>
                              <button
                                type="button"
                                onClick={() => onLaunchApp('app-notebook')}
                                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs bg-[#261842] hover:bg-[#342159] text-[#E8D5FA] border border-[#493072]"
                              >
                                <BookOpen className="w-3 h-3" />
                                Notebook
                              </button>
                              <button
                                type="button"
                                onClick={() => onLaunchApp('app-youniverse-browser')}
                                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs bg-[#142D26] hover:bg-[#1B3E34] text-[#6EE7B7] border border-[#2C6151]"
                              >
                                Construct Tool
                                <ArrowUpRight className="w-3 h-3" />
                              </button>
                            </>
                          )}
                          <button
                            type="button"
                            onClick={() => setSelectedPosKey(null)}
                            className="p-1.5 rounded-lg bg-[#140E21] hover:bg-[#24193A] text-[#A992C2]"
                            title="Close portal"
                          >
                            <X className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>

                      <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                        {/* Connected Apps */}
                        <div className="p-3.5 rounded-xl bg-[#120C20] border border-[#2D2047] space-y-2">
                          <p className="text-[11px] font-semibold uppercase tracking-wider text-[#C88FB8]">
                            Applications ({connectedApps.length})
                          </p>
                          {connectedApps.length === 0 ? (
                            <p className="text-xs text-[#8E7AA6]">No apps currently bound to Gate {selectedPos.gate}.</p>
                          ) : (
                            <div className="space-y-1.5">
                              {connectedApps.map((app) => (
                                <button
                                  key={app.appId}
                                  type="button"
                                  onClick={() => onLaunchApp?.(app.appId)}
                                  className="w-full text-left px-2.5 py-2 rounded-lg bg-[#1B1330] hover:bg-[#271B45] border border-[#3B2A5A] flex items-center justify-between gap-2 transition-colors"
                                >
                                  <div className="min-w-0">
                                    <p className="text-xs font-medium text-[#F6EFFC] truncate">{app.name}</p>
                                    <p className="text-[10px] text-[#A592BA] truncate">
                                      {app.state} · {app.linkKind}
                                    </p>
                                  </div>
                                  <ArrowUpRight className="w-3.5 h-3.5 text-[#34D399] shrink-0" />
                                </button>
                              ))}
                            </div>
                          )}
                        </div>

                        {/* Connected Peers & Pods */}
                        <div className="p-3.5 rounded-xl bg-[#120C20] border border-[#2D2047] space-y-2">
                          <p className="text-[11px] font-semibold uppercase tracking-wider text-[#34D399]">
                            Peers ({connectedPeers.length}) &amp; Pods ({connectedPods.length})
                          </p>
                          {connectedPeers.length === 0 && connectedPods.length === 0 ? (
                            <p className="text-xs text-[#8E7AA6]">
                              No peers or pods anchored to Gate {selectedPos.gate} yet.
                            </p>
                          ) : (
                            <div className="space-y-1.5">
                              {connectedPeers.map((peer, idx) => (
                                <div
                                  key={`${peer.userId}-${idx}`}
                                  className="px-2.5 py-1.5 rounded-lg bg-[#161028] border border-[#2C1F45] text-xs"
                                >
                                  <div className="flex items-center justify-between gap-2">
                                    <span className="font-medium text-[#F6EFFC]">{peer.name}</span>
                                    {peer.lineDynamics && (
                                      <span
                                        className={`font-mono text-[10px] ${
                                          peer.lineDynamics === 'Harmony'
                                            ? 'text-[#34D399]'
                                            : peer.lineDynamics === 'Resonance'
                                            ? 'text-[#C88FB8]'
                                            : 'text-[#A592BA]'
                                        }`}
                                      >
                                        {peer.lineDynamics} {peer.linePairLabel}
                                      </span>
                                    )}
                                  </div>
                                  <p className="text-[10px] text-[#A592BA]">
                                    {peer.relationship === 'channel-bridge'
                                      ? `Channel ${peer.channelLabel} (${peer.centers ?? ''})`
                                      : `Shared Gate ${peer.peerGate}`}
                                  </p>
                                </div>
                              ))}
                              {connectedPods.map((pod) => (
                                <button
                                  key={pod.id}
                                  type="button"
                                  onClick={() => {
                                    setActivePodId(pod.id);
                                    setTab('pods');
                                  }}
                                  className="w-full text-left px-2.5 py-1.5 rounded-lg bg-[#1B1330] hover:bg-[#271B45] border border-[#3B2A5A] flex items-center justify-between gap-2"
                                >
                                  <div className="min-w-0">
                                    <p className="text-xs font-medium text-[#E0AAFF] truncate">Pod: {pod.name}</p>
                                    <p className="text-[10px] text-[#A592BA]">
                                      {pod.topic} · {pod.memberCount} member{pod.memberCount === 1 ? '' : 's'}
                                    </p>
                                  </div>
                                  <ArrowUpRight className="w-3.5 h-3.5 text-[#C084FC] shrink-0" />
                                </button>
                              ))}
                            </div>
                          )}
                        </div>

                        {/* Lab Experiments, Notebook Entries & Constituents */}
                        <div className="p-3.5 rounded-xl bg-[#120C20] border border-[#2D2047] space-y-2">
                          <p className="text-[11px] font-semibold uppercase tracking-wider text-[#E0AAFF]">
                            Lab ({connectedLab.length}) · Notes ({connectedNotes.length}) · Resources ({connectedConstituents.length})
                          </p>
                          {connectedLab.length === 0 &&
                          connectedNotes.length === 0 &&
                          connectedConstituents.length === 0 ? (
                            <p className="text-xs text-[#8E7AA6]">
                              Open Notebook or Field Workbench to record an experiment for Gate {selectedPos.gate}.
                            </p>
                          ) : (
                            <div className="space-y-1.5 text-xs">
                              {connectedLab.map((exp) => (
                                <button
                                  key={exp.id}
                                  type="button"
                                  onClick={() => onLaunchApp?.('app-notebook')}
                                  className="w-full text-left px-2.5 py-1.5 rounded-lg bg-[#161028] hover:bg-[#22173B] border border-[#2C1F45]"
                                >
                                  <p className="font-medium text-[#6EE7B7] truncate">{exp.title}</p>
                                  <p className="text-[10px] text-[#A592BA]">
                                    {exp.field} · {exp.planet}
                                  </p>
                                </button>
                              ))}
                              {connectedNotes.map((note) => (
                                <button
                                  key={note.id}
                                  type="button"
                                  onClick={() => onLaunchApp?.('app-notebook')}
                                  className="w-full text-left px-2.5 py-1.5 rounded-lg bg-[#161028] hover:bg-[#22173B] border border-[#2C1F45]"
                                >
                                  <p className="font-medium text-[#F6EFFC] truncate">{note.title}</p>
                                  <p className="text-[10px] text-[#C88FB8]">{note.section}</p>
                                </button>
                              ))}
                              {connectedConstituents.slice(0, 3).map((c) => (
                                <div
                                  key={c.ontologicalAddress}
                                  className="px-2.5 py-1.5 rounded-lg bg-[#140E22] border border-[#291D3F]"
                                >
                                  <p className="font-medium text-[#DFC8F7] truncate">{c.name}</p>
                                  <p className="text-[10px] font-mono text-[#9E8AB5] truncate">{c.ontologicalAddress}</p>
                                </div>
                              ))}
                            </div>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })()}

                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
                  {positionMeshes.positions
                    .filter((p) => positionFilter === 'all' || p.side === positionFilter)
                    .map((pos) => {
                      const isSelected = selectedPosKey === pos.positionKey;
                      const peers = pos.connectedPeers ?? [];
                      const apps = pos.connectedApps ?? [];
                      const podsCount = (pos.connectedPods ?? []).length;
                      return (
                        <div
                          key={pos.positionKey}
                          role="button"
                          tabIndex={0}
                          onClick={() => setSelectedPosKey(isSelected ? null : pos.positionKey)}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter' || e.key === ' ') {
                              e.preventDefault();
                              setSelectedPosKey(isSelected ? null : pos.positionKey);
                            }
                          }}
                          className={`p-3.5 rounded-xl border space-y-2 text-left cursor-pointer transition-all ${
                            isSelected
                              ? 'bg-[#201438] border-[#C084FC] ring-1 ring-[#C084FC]/40'
                              : 'bg-[#161026] border-[#2E2147] hover:border-[#5D3F91]'
                          }`}
                        >
                          <div className="flex items-start justify-between gap-2">
                            <div>
                              <p className="text-xs font-semibold text-[#F6EFFC]">
                                <span
                                  className={
                                    pos.side === 'Design' ? 'text-[#E88CA8]' : 'text-[#C084FC]'
                                  }
                                >
                                  {pos.side}
                                </span>{' '}
                                {pos.planet}
                              </p>
                              <p className="text-[11px] text-[#AD98C4]">
                                Gate {pos.gate}.{pos.line} ({pos.keyword}) · {pos.center}
                              </p>
                            </div>
                            <span className="text-[11px] font-mono text-[#34D399] tabular-nums shrink-0">
                              C{pos.color}·T{pos.tone}·B{pos.base}/5
                            </span>
                          </div>

                          <div className="text-[11px] text-[#9E8AB5] flex flex-wrap gap-x-2.5 gap-y-0.5">
                            <span>{pos.zodiacSign}</span>
                            <span>H{pos.house12}</span>
                            <span>
                              Provenance:{' '}
                              {pos.wheelProvenanceCode === 3
                                ? 'Both (d+2p=3)'
                                : pos.wheelProvenanceCode === 2
                                ? 'Personality (2)'
                                : 'Design (1)'}
                            </span>
                          </div>

                          {(pos.overlappingPositionsInSelf ?? []).length > 0 && (
                            <p className="text-[11px] text-[#E0AAFF]">
                              Overlaps self: {pos.overlappingPositionsInSelf.join(', ')}
                            </p>
                          )}

                          <div className="pt-2 border-t border-[#291D3F] space-y-1.5 text-[11px] text-[#C8B4DC]">
                            <p>
                              Peers: <strong className="text-[#F6EFFC]">{peers.length}</strong> · Apps:{' '}
                              <strong className="text-[#F6EFFC]">{apps.length}</strong> · Pods:{' '}
                              <strong className="text-[#F6EFFC]">{podsCount}</strong> · Lab:{' '}
                              <strong className="text-[#F6EFFC]">{(pos.connectedLabExperiments ?? []).length}</strong> · Notes:{' '}
                              <strong className="text-[#F6EFFC]">{(pos.connectedNotebookEntries ?? []).length}</strong>
                            </p>
                            {peers.slice(0, 2).map((peer, idx) => (
                              <p key={idx} className="text-[#6EE7B7]">
                                ↔ {peer.name} ({peer.relationship === 'channel-bridge' ? `Channel ${peer.channelLabel}` : `Shared Gate ${peer.peerGate}`})
                                {peer.lineDynamics && (
                                  <span
                                    className={`ml-1.5 font-mono text-[10px] ${
                                      peer.lineDynamics === 'Harmony'
                                        ? 'text-[#34D399]'
                                        : peer.lineDynamics === 'Resonance'
                                        ? 'text-[#C88FB8]'
                                        : 'text-[#A592BA]'
                                    }`}
                                  >
                                    [{peer.lineDynamics} {peer.linePairLabel}]
                                  </span>
                                )}
                              </p>
                            ))}
                            {apps.length > 0 && (
                              <div className="flex flex-wrap gap-1.5 pt-0.5">
                                {apps.slice(0, 2).map((app) => (
                                  <button
                                    key={app.appId}
                                    type="button"
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      onLaunchApp?.(app.appId);
                                    }}
                                    className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-[#24163D] hover:bg-[#352059] border border-[#493072] text-[10px] text-[#E6D4FA]"
                                  >
                                    {app.name}
                                    <ArrowUpRight className="w-2.5 h-2.5 text-[#34D399]" />
                                  </button>
                                ))}
                              </div>
                            )}
                          </div>
                        </div>
                      );
                    })}
                </div>
              </>
            )}
          </div>
        )}

        {tab === 'fields' && (
          <div className="space-y-4">
            {!profile ? (
              <div className="p-6 rounded-xl bg-[#150F24] border border-[#2C1F45] text-sm text-[#B5A0CB]">
                Configure your personal birth chart in Settings to compute your 9 Consciousness Fields and live 64-point harmonic waveforms.
              </div>
            ) : (
              <>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                  <div className="p-4 rounded-xl bg-[#161026] border border-[#2F2248]">
                    <p className="text-[11px] uppercase tracking-wider text-[#A592BA]">Overall Field Coherence</p>
                    <p className="text-2xl font-semibold text-[#34D399] tabular-nums mt-1">
                      {Math.round(profile.coherence * 100)}%
                    </p>
                    <p className="text-xs text-[#AD98C4] mt-0.5">Computed by ConsciousnessEngine.js</p>
                  </div>
                  <div className="p-4 rounded-xl bg-[#161026] border border-[#2F2248]">
                    <p className="text-[11px] uppercase tracking-wider text-[#A592BA]">Dominant Field</p>
                    <p className="text-xl font-semibold text-[#F6EFFC] mt-1">
                      {profile.dominant?.field ?? '—'}
                    </p>
                    <p className="text-xs text-[#C88FB8] mt-0.5">
                      {profile.dominant ? `${profile.dominant.sourcePlanet} · Gate ${profile.dominant.primary.gate}.${profile.dominant.primary.line}` : ''}
                    </p>
                  </div>
                  <div className="p-4 rounded-xl bg-[#161026] border border-[#2F2248]">
                    <p className="text-[11px] uppercase tracking-wider text-[#A592BA]">Human Design Signature</p>
                    <p className="text-lg font-semibold text-[#F6EFFC] mt-1">{profile.humanDesign.type}</p>
                    <p className="text-xs text-[#B5A0CB] mt-0.5">
                      Profile {profile.humanDesign.profile} · {profile.humanDesign.authority}
                    </p>
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3.5">
                  {fieldsList.map((f) => (
                    <div
                      key={f.field}
                      className="p-4 rounded-xl bg-[#161026] border border-[#2E2147] space-y-2.5"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <h4 className="text-sm font-semibold text-[#F6EFFC]">{f.field}</h4>
                          <p className="text-[11px] text-[#C88FB8]">{f.sourcePlanet} · {f.method}</p>
                        </div>
                        <span className="text-xs font-mono text-[#34D399] tabular-nums">
                          {f.resonanceFreq.toFixed(1)} Hz
                        </span>
                      </div>

                      <WaveformSparkline values={f.waveform} />

                      <div className="flex items-center justify-between text-xs text-[#C8B4DC] pt-1 border-t border-[#291D3F]">
                        <span>
                          Gate <strong className="text-[#F7F1FC]">{f.primary.gate}.{f.primary.line}</strong> ({f.primary.keyword})
                        </span>
                        <span className="text-[11px] font-mono text-[#A592BA]">
                          C{f.primary.color} T{f.primary.tone} B{f.primary.base}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              </>
            )}
          </div>
        )}

        {tab === 'astrology' && (
          <div className="space-y-4">
            {!profile ? (
              <div className="p-6 rounded-xl bg-[#150F24] border border-[#2C1F45] text-sm text-[#B5A0CB]">
                Configure your personal birth chart in Settings to view your Tropical, Sidereal (Lahiri), Draconic, and Heliocentric planetary positions.
              </div>
            ) : (
              <>
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-1.5 bg-[#150F24] p-1 rounded-lg border border-[#2E2147]">
                    {(['tropical', 'sidereal', 'draconic', 'heliocentric'] as const).map((sys) => (
                      <button
                        key={sys}
                        type="button"
                        onClick={() => setAstroSystem(sys)}
                        className={`px-3 py-1.5 rounded-md text-xs font-medium capitalize transition-colors ${
                          astroSystem === sys
                            ? 'bg-[#7B2CBF] text-white'
                            : 'text-[#B5A0CB] hover:text-white'
                        }`}
                      >
                        {sys}
                      </button>
                    ))}
                  </div>
                  {astroSystem !== 'heliocentric' ? (
                    <div className="text-xs text-[#B5A0CB]">
                      Ascendant:{' '}
                      <span className="text-[#F6EFFC] font-medium">
                        {profile.astrology[astroSystem].ascendant.sign}{' '}
                        {profile.astrology[astroSystem].ascendant.degree.toFixed(1)}°
                      </span>
                      {' · '}
                      North Node:{' '}
                      <span className="text-[#C88FB8] font-medium">
                        {profile.astrology[astroSystem].northNode.sign}{' '}
                        {profile.astrology[astroSystem].northNode.degree.toFixed(1)}°
                      </span>
                    </div>
                  ) : (
                    <div className="text-xs text-[#34D399]">
                      Sun-Centered Keplerian Frame (Earth replaces geocentric Sun)
                    </div>
                  )}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                  {(astroSystem === 'heliocentric'
                    ? profile.astrology.heliocentric?.positions ?? []
                    : profile.astrology[astroSystem].positions
                  ).map((pos) => (
                    <div
                      key={pos.planet}
                      className="p-3.5 rounded-xl bg-[#161026] border border-[#2E2147] flex items-center justify-between"
                    >
                      <div>
                        <p className="text-sm font-medium text-[#F6EFFC]">{pos.planet}</p>
                        <p className="text-xs text-[#C88FB8]">{pos.sign}</p>
                      </div>
                      <div className="text-right font-mono tabular-nums">
                        <p className="text-sm text-[#E8D8FA]">{pos.degree.toFixed(2)}°</p>
                        <p className="text-[11px] text-[#9480AD]">{pos.longitude.toFixed(2)}° ecl.</p>
                      </div>
                    </div>
                  ))}
                </div>
              </>
            )}
          </div>
        )}

        {tab === 'register-peer' && (
          <form
            onSubmit={handleRegisterPeer}
            className="max-w-xl p-5 rounded-xl bg-[#161026] border border-[#2F2248] space-y-4"
          >
            <div>
              <h3 className="text-sm font-semibold text-[#F6EFFC]">Register a Real Birth Chart for Positional Comparison</h3>
              <p className="text-xs text-[#AD98C4] mt-1">
                Calculates a full 26-position BodyGraph and 9 Consciousness Fields using the original Resonance Network engines, then computes electromagnetic channels and field resonance against your personal chart.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <label className="space-y-1 text-xs">
                <span className="text-[#C8B4DC]">Name</span>
                <input
                  type="text"
                  required
                  value={peerName}
                  onChange={(e) => setPeerName(e.target.value)}
                  placeholder="Collaborator name"
                  className="w-full px-3 py-2 rounded-lg bg-[#0F0A1A] border border-[#31224D] text-[#F4EEFA]"
                />
              </label>
              <label className="space-y-1 text-xs">
                <span className="text-[#C8B4DC]">Birthplace</span>
                <input
                  type="text"
                  value={peerPlace}
                  onChange={(e) => setPeerPlace(e.target.value)}
                  placeholder="City, Country"
                  className="w-full px-3 py-2 rounded-lg bg-[#0F0A1A] border border-[#31224D] text-[#F4EEFA]"
                />
              </label>
              <label className="space-y-1 text-xs">
                <span className="text-[#C8B4DC]">Birth Date</span>
                <input
                  type="date"
                  required
                  value={peerDate}
                  onChange={(e) => setPeerDate(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg bg-[#0F0A1A] border border-[#31224D] text-[#F4EEFA]"
                />
              </label>
              <label className="space-y-1 text-xs">
                <span className="text-[#C8B4DC]">Exact Birth Time</span>
                <input
                  type="time"
                  required
                  value={peerTime}
                  onChange={(e) => setPeerTime(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg bg-[#0F0A1A] border border-[#31224D] text-[#F4EEFA]"
                />
              </label>
              <label className="space-y-1 text-xs">
                <span className="text-[#C8B4DC]">UTC Offset (hours)</span>
                <input
                  type="number"
                  step="0.5"
                  value={peerTzOffset}
                  onChange={(e) => setPeerTzOffset(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg bg-[#0F0A1A] border border-[#31224D] text-[#F4EEFA]"
                />
              </label>
              <div className="grid grid-cols-2 gap-2">
                <label className="space-y-1 text-xs">
                  <span className="text-[#C8B4DC]">Latitude</span>
                  <input
                    type="number"
                    step="0.01"
                    value={peerLat}
                    onChange={(e) => setPeerLat(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg bg-[#0F0A1A] border border-[#31224D] text-[#F4EEFA]"
                  />
                </label>
                <label className="space-y-1 text-xs">
                  <span className="text-[#C8B4DC]">Longitude</span>
                  <input
                    type="number"
                    step="0.01"
                    value={peerLon}
                    onChange={(e) => setPeerLon(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg bg-[#0F0A1A] border border-[#31224D] text-[#F4EEFA]"
                  />
                </label>
              </div>
            </div>

            {peerMessage && (
              <div className="p-3 rounded-lg bg-[#152B25] border border-[#2C6151] text-xs text-[#6EE7B7] flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 shrink-0" />
                <span>{peerMessage}</span>
              </div>
            )}

            <button
              type="submit"
              disabled={registeringPeer}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-medium bg-[#7B2CBF] hover:bg-[#9333EA] disabled:opacity-50 text-white"
            >
              <Sparkles className="w-3.5 h-3.5" />
              {registeringPeer ? 'Computing Chart...' : 'Calculate & Add to Mesh'}
            </button>
          </form>
        )}

      </div>
    </div>
  );
}
