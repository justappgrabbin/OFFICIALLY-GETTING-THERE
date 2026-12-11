import React, { useCallback, useEffect, useState } from 'react';
import {
  Activity,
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
  ShieldAlert,
  Sparkles,
  Users,
} from 'lucide-react';
import { authFetch } from '../lib/firebase.ts';
import type {
  CalculationAuditItem,
  PersonalResonanceProfile,
  PositionMeshesResponse,
  ResonanceMeshData,
} from '../types/automind.ts';

interface ResonanceNetworkAppProps {
  userId: string;
  profile: PersonalResonanceProfile | null;
  calculationAudit: CalculationAuditItem[];
  onOpenSettings: (section?: string) => void;
  onOpenBodyGraph: () => void;
  onProfileUpdated: () => Promise<void>;
}

type RNTab = 'mesh' | 'positions-26' | 'fields' | 'astrology' | 'register-peer' | 'provenance';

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
  calculationAudit,
  onOpenSettings,
  onOpenBodyGraph,
  onProfileUpdated,
}: ResonanceNetworkAppProps) {
  const [tab, setTab] = useState<RNTab>('mesh');
  const [mesh, setMesh] = useState<ResonanceMeshData | null>(null);
  const [positionMeshes, setPositionMeshes] = useState<PositionMeshesResponse | null>(null);
  const [positionFilter, setPositionFilter] = useState<'all' | 'Personality' | 'Design'>('all');
  const [loadingMesh, setLoadingMesh] = useState(false);
  const [astroSystem, setAstroSystem] = useState<'tropical' | 'sidereal' | 'draconic'>('tropical');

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
      const [meshRes, posRes] = await Promise.all([
        authFetch(`/api/resonance/mesh?userId=${uid}`),
        authFetch(`/api/resonance/position-meshes?userId=${uid}`),
      ]);
      if (meshRes.ok) {
        const data = (await meshRes.json()) as ResonanceMeshData;
        setMesh(data);
      }
      if (posRes.ok) {
        const posData = (await posRes.json()) as PositionMeshesResponse;
        setPositionMeshes(posData);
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
    <div className="flex flex-col h-full bg-[#0E0A17] text-[#F4EEFA]">
      {/* Header bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-3.5 border-b border-[#2E2146] bg-[#140E21]">
        <div>
          <div className="flex items-center gap-2">
            <Radio className="w-4 h-4 text-[#C084FC]" />
            <h2 className="text-base font-semibold tracking-tight text-[#F7F1FC]">Resonance Network</h2>
          </div>
          <p className="text-xs text-[#A592BA]">
            Federated positional mesh powered by AstroEngine, HumanDesignEngine, and ConsciousnessEngine
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onOpenBodyGraph}
            className="px-3 py-1.5 rounded-lg text-xs font-medium bg-[#211635] hover:bg-[#2C1E46] text-[#DFC8F7] border border-[#3B2A5A] transition-colors"
          >
            Open BodyGraph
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
      <div className="flex items-center gap-1 px-4 pt-2 border-b border-[#2A1E40] bg-[#120D1E] overflow-x-auto">
        {(
          [
            { id: 'mesh', label: 'Positional Mesh', icon: Users },
            { id: 'positions-26', label: '26 Position Meshes', icon: Layers },
            { id: 'fields', label: '9 Consciousness Fields', icon: Activity },
            { id: 'astrology', label: 'Astrology Triad', icon: Compass },
            { id: 'register-peer', label: 'Compare a Birth Chart', icon: Plus },
            { id: 'provenance', label: 'Engine Provenance', icon: ShieldAlert },
          ] as const
        ).map(({ id, label, icon: Icon }) => (
          <button
            key={id}
            type="button"
            onClick={() => setTab(id)}
            className={`flex items-center gap-1.5 px-3 py-2 text-xs font-medium border-b-2 whitespace-nowrap transition-colors ${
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
                    <p className="text-xs text-[#AD98C4] mt-0.5">{positionMeshes.architectureNote}</p>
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

                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
                  {positionMeshes.positions
                    .filter((p) => positionFilter === 'all' || p.side === positionFilter)
                    .map((pos) => (
                      <div
                        key={pos.positionKey}
                        className="p-3.5 rounded-xl bg-[#161026] border border-[#2E2147] space-y-2"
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
                          <span className="text-[11px] font-mono text-[#34D399] tabular-nums">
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

                        {pos.overlappingPositionsInSelf.length > 0 && (
                          <p className="text-[11px] text-[#E0AAFF]">
                            Overlaps self: {pos.overlappingPositionsInSelf.join(', ')}
                          </p>
                        )}

                        <div className="pt-2 border-t border-[#291D3F] space-y-1 text-[11px] text-[#C8B4DC]">
                          <p>
                            Peers: <strong className="text-[#F6EFFC]">{pos.connectedPeers.length}</strong> · Apps:{' '}
                            <strong className="text-[#F6EFFC]">{pos.connectedApps.length}</strong> · Lab:{' '}
                            <strong className="text-[#F6EFFC]">{pos.connectedLabExperiments.length}</strong> · Notes:{' '}
                            <strong className="text-[#F6EFFC]">{pos.connectedNotebookEntries.length}</strong> · Tools:{' '}
                            <strong className="text-[#F6EFFC]">{pos.connectedConstituents.length}</strong>
                          </p>
                          {pos.connectedPeers.slice(0, 2).map((peer, idx) => (
                            <p key={idx} className="text-[#6EE7B7]">
                              ↔ {peer.name} ({peer.relationship === 'channel-bridge' ? `Channel ${peer.channelLabel}` : `Shared Gate ${peer.peerGate}`})
                            </p>
                          ))}
                          {pos.connectedApps.slice(0, 2).map((app, idx) => (
                            <p key={idx} className="text-[#C88FB8]">
                              App: {app.name} ({app.state})
                            </p>
                          ))}
                        </div>
                      </div>
                    ))}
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
                Configure your personal birth chart in Settings to view your Tropical, Sidereal (Lahiri), and Draconic planetary positions.
              </div>
            ) : (
              <>
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-1.5 bg-[#150F24] p-1 rounded-lg border border-[#2E2147]">
                    {(['tropical', 'sidereal', 'draconic'] as const).map((sys) => (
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
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                  {profile.astrology[astroSystem].positions.map((pos) => (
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

        {tab === 'provenance' && (
          <div className="space-y-3 max-w-3xl">
            <div>
              <h3 className="text-sm font-semibold text-[#F6EFFC]">Original Engine Audit & Epistemic Transparency</h3>
              <p className="text-xs text-[#AD98C4] mt-0.5">
                AutoMind preserves the original Resonance-Network JavaScript engines directly and explicitly marks experimental or approximate calculations.
              </p>
            </div>
            {calculationAudit.map((item) => (
              <div
                key={item.id}
                className="p-4 rounded-xl bg-[#161026] border border-[#2E2147] space-y-1.5"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-sm font-medium text-[#F6EFFC]">{item.module}</span>
                  <span className="px-2 py-0.5 rounded text-[11px] font-medium bg-[#25183D] text-[#C88FB8] border border-[#3F2B63]">
                    {item.status}
                  </span>
                </div>
                <p className="text-xs text-[#E1D5EF]">{item.summary}</p>
                <p className="text-xs text-[#A592BA]">{item.note}</p>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
