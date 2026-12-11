import React, { useCallback, useEffect, useState } from 'react';
import {
  Activity,
  ArrowUpRight,
  BookOpen,
  CheckCircle2,
  ChevronLeft,
  Compass,
  HeartHandshake,
  Layers,
  MessageCircle,
  Plus,
  Radio,
  RefreshCw,
  Send,
  Settings,
  Sparkles,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import { authFetch } from '../lib/firebase.ts';
import {
  buildPersonalStructuralReading,
  CONSCIOUSNESS_FIELD_DESCRIPTIONS,
  MYLIFE_SIX_LAYERS,
  type CultivationPracticeLog,
  type CultivationProfileState,
} from '../lib/humanDesignCultivation.ts';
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

type RNTab = 'feed' | 'pods' | 'positions-26' | 'daily-checkin' | 'my-field';

function avatarInitials(name: string): string {
  const parts = (name || 'A').trim().split(/\s+/).filter(Boolean);
  if (parts.length >= 2) return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
  return (parts[0] || 'A').slice(0, 2).toUpperCase();
}

function avatarGradientForType(hdType?: string): string {
  const t = (hdType || '').toLowerCase();
  if (t.includes('manifesting')) return 'from-[#9333EA] to-[#EC4899]';
  if (t.includes('generator')) return 'from-[#7B2CBF] to-[#34D399]';
  if (t.includes('projector')) return 'from-[#A855F7] to-[#6366F1]';
  if (t.includes('manifestor')) return 'from-[#C026D3] to-[#F59E0B]';
  if (t.includes('reflector')) return 'from-[#34D399] to-[#38BDF8]';
  return 'from-[#7B2CBF] to-[#C88FB8]';
}

function relativeTimeLabel(iso: string): string {
  const ms = Date.now() - new Date(iso).getTime();
  if (!Number.isFinite(ms) || ms < 60_000) return 'just now';
  const mins = Math.floor(ms / 60_000);
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  const days = Math.floor(hrs / 24);
  if (days < 7) return `${days}d ago`;
  return new Date(iso).toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
}

function WaveformSparkline({ values }: { values: number[] }) {
  if (!values || values.length === 0) return null;
  const max = Math.max(...values.map((v) => Math.abs(v)), 0.01);
  const w = 240;
  const h = 48;
  const points = values
    .map((v, i) => {
      const x = (i / Math.max(values.length - 1, 1)) * w;
      const y = h / 2 - (v / max) * (h * 0.4);
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    })
    .join(' ');

  return (
    <svg viewBox={`0 0 ${w} ${h}`} className="w-full h-12 overflow-visible">
      <line x1={0} y1={h / 2} x2={w} y2={h / 2} stroke="#362552" strokeWidth="1" strokeDasharray="3 3" />
      <polyline
        fill="none"
        stroke="#C084FC"
        strokeWidth="2"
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
  const [tab, setTab] = useState<RNTab>('feed');
  const [mesh, setMesh] = useState<ResonanceMeshData | null>(null);
  const [positionMeshes, setPositionMeshes] = useState<PositionMeshesResponse | null>(null);
  const [positionFilter, setPositionFilter] = useState<'all' | 'Personality' | 'Design'>('all');
  const [selectedPosKey, setSelectedPosKey] = useState<string | null>(null);
  const [loadingMesh, setLoadingMesh] = useState(false);

  // Social interaction states
  const [composerOpen, setComposerOpen] = useState(false);
  const [selectedPeerId, setSelectedPeerId] = useState<string | null>(null);
  const [expandedPostReplies, setExpandedPostReplies] = useState<Record<string, boolean>>({});
  const [showAddPeerSheet, setShowAddPeerSheet] = useState(false);
  const [showNewPodForm, setShowNewPodForm] = useState(false);
  const [mobilePodChatOpen, setMobilePodChatOpen] = useState(false);
  const [fieldSubTab, setFieldSubTab] = useState<'reading' | 'fields' | 'astrology'>('reading');
  const [astroSystem, setAstroSystem] = useState<ZodiacSystemKey>(defaultZodiac);

  // MyLife Six-Layer Self-Cultivation state (persisted via /api/resonance/cultivation)
  const [cultivationProfile, setCultivationProfile] = useState<CultivationProfileState>({
    enabled: true,
    initialLayer: 2,
    northStar: '',
    quarterGoal: '',
    currentPattern: '',
    riskSignal: '',
    soundingBoard: '',
    updatedAt: null,
  });
  const [cultivationLogs, setCultivationLogs] = useState<CultivationPracticeLog[]>([]);
  const [activeLayerNum, setActiveLayerNum] = useState<number>(2);
  const [practiceChoice, setPracticeChoice] = useState<string>('');
  const [practiceOutcome, setPracticeOutcome] = useState<'supported' | 'friction' | 'insight'>('supported');
  const [practiceReflection, setPracticeReflection] = useState<string>('');
  const [savingCultivation, setSavingCultivation] = useState(false);
  const [cultivationToast, setCultivationToast] = useState<string | null>(null);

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

  // Composer for Resonance Feed posts
  const [postTitle, setPostTitle] = useState('');
  const [postBody, setPostBody] = useState('');
  const [postTopic, setPostTopic] = useState('Field Reflection');
  const [postGate, setPostGate] = useState('');
  const [posting, setPosting] = useState(false);

  // Reply drafts per post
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

  useEffect(() => {
    setAstroSystem(defaultZodiac);
  }, [defaultZodiac]);

  const loadMesh = useCallback(async () => {
    setLoadingMesh(true);
    try {
      const uid = encodeURIComponent(userId);
      const [meshRes, posRes, podsRes, logsRes, cultRes] = await Promise.all([
        authFetch(`/api/resonance/mesh?userId=${uid}`),
        authFetch(`/api/resonance/position-meshes?userId=${uid}`),
        authFetch(`/api/resonance/pods?userId=${uid}`),
        authFetch(`/api/resonance/daily-logs?userId=${uid}`),
        authFetch(`/api/resonance/cultivation?userId=${uid}`),
      ]);
      if (cultRes.ok) {
        const cultData = (await cultRes.json()) as {
          profile?: CultivationProfileState;
          logs?: CultivationPracticeLog[];
        };
        if (cultData.profile) {
          setCultivationProfile(cultData.profile);
          setActiveLayerNum(cultData.profile.initialLayer || 2);
        }
        if (Array.isArray(cultData.logs)) setCultivationLogs(cultData.logs);
      }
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
    if (!postBody.trim() && !postTitle.trim()) return;
    setPosting(true);
    try {
      const derivedTitle =
        postTitle.trim() ||
        postBody
          .trim()
          .split(/[.!?\n]/)[0]
          .slice(0, 64) ||
        postTopic;
      const derivedBody = postBody.trim() || postTitle.trim();
      const res = await authFetch('/api/resonance/mesh/posts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          userId,
          title: derivedTitle,
          body: derivedBody,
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
        setComposerOpen(false);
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
        setPeerMessage('Profile calculated and added to your Resonance Circle.');
        await loadMesh();
        await onProfileUpdated();
        setTimeout(() => {
          setShowAddPeerSheet(false);
          setPeerMessage(null);
        }, 1200);
      } else {
        const err = (await res.json()) as { error?: string };
        setPeerMessage(err.error ?? 'Could not register profile.');
      }
    } finally {
      setRegisteringPeer(false);
    }
  };

  const jumpToGateMesh = (gateNum: number) => {
    const found = positionMeshes?.positions.find((p) => p.gate === gateNum);
    setTab('positions-26');
    if (found) {
      setSelectedPosKey(found.positionKey);
    }
  };

  const fieldsList = profile ? Object.values(profile.fields) : [];
  const selectedPeer = mesh?.peers.find((p) => p.userId === selectedPeerId) ?? null;
  const selectedPeerHvr =
    mesh?.harmonyVsResonance?.find((h) => h.peerUserId === selectedPeerId) ?? null;
  const sunActivation = profile?.humanDesign.personality.find((p) => p.planet === 'Sun') ?? null;

  return (
    <div className="relative flex flex-col h-full min-w-0 overflow-hidden bg-[#0D0916] text-[#F4EEFA]">
      {/* Compact Social Media Header */}
      <header className="px-4 py-2.5 border-b border-[#2B1E44] bg-[#130D21] flex items-center justify-between gap-2 shrink-0">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-9 h-9 rounded-full bg-gradient-to-br from-[#7B2CBF] to-[#C88FB8] flex items-center justify-center shrink-0">
            <Radio className="w-4 h-4 text-white" />
          </div>
          <div className="min-w-0">
            <h2 className="text-base font-bold tracking-tight text-[#F7F1FC] truncate leading-tight">
              Resonance
            </h2>
            <p className="text-xs text-[#A592BA] truncate">
              {mesh ? `${mesh.peers.length} in circle · ${mesh.posts.length} posts` : 'Positional Social Network'}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={() => {
              setTab('feed');
              setComposerOpen(true);
            }}
            className="min-h-[40px] px-3.5 py-2 rounded-full text-sm font-semibold bg-[#7B2CBF] hover:bg-[#9333EA] active:scale-95 text-white flex items-center gap-1.5 transition-all"
          >
            <Plus className="w-4 h-4" />
            <span>Post</span>
          </button>
          <button
            type="button"
            onClick={() => setShowAddPeerSheet(true)}
            className="min-w-[40px] min-h-[40px] rounded-full bg-[#1E1433] hover:bg-[#2B1D47] border border-[#3B2A5A] text-[#E0AAFF] flex items-center justify-center"
            title="Compare or add a real birth chart"
          >
            <UserPlus className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => void loadMesh()}
            className="min-w-[40px] min-h-[40px] rounded-full bg-[#1A122B] hover:bg-[#271B40] border border-[#332450] text-[#C8B4DC] flex items-center justify-center"
            title="Refresh feed"
          >
            <RefreshCw className={`w-4 h-4 ${loadingMesh ? 'animate-spin' : ''}`} />
          </button>
        </div>
      </header>

      {/* Clean 5-Item Social Media Navigation Strip */}
      <nav
        aria-label="Resonance Network navigation"
        className="grid grid-cols-5 border-b border-[#2A1E40] bg-[#110C1D] shrink-0"
      >
        {(
          [
            { id: 'feed', label: 'Feed', icon: Radio },
            { id: 'daily-checkin', label: 'Cultivate', icon: Sparkles },
            { id: 'pods', label: 'Circles', icon: MessageCircle },
            { id: 'positions-26', label: 'Meshes', icon: Layers },
            { id: 'my-field', label: 'My Field', icon: Activity },
          ] as const
        ).map(({ id, label, icon: Icon }) => {
          const active = tab === id;
          return (
            <button
              key={id}
              type="button"
              onClick={() => {
                setTab(id);
                if (id !== 'pods') setMobilePodChatOpen(false);
              }}
              className={`min-h-[48px] py-2 flex flex-col sm:flex-row items-center justify-center gap-1 sm:gap-1.5 text-xs font-semibold border-b-2 transition-colors ${
                active
                  ? 'border-[#C084FC] text-[#F7F1FC] bg-[#1A122C]/60'
                  : 'border-transparent text-[#9D8AB3] hover:text-[#DFC8F7]'
              }`}
            >
              <Icon className="w-4 h-4 shrink-0" />
              <span className="truncate">{label}</span>
            </button>
          );
        })}
      </nav>

      {/* Main Full-Height Scrollable Social Canvas */}
      <div className="flex-1 min-h-0 overflow-y-auto">
        {!profile && (
          <div className="m-4 p-4 rounded-2xl bg-[#1A122B] border border-[#4D347A] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <p className="text-base font-semibold text-[#F5EEFC]">Set up your Resonance profile</p>
              <p className="text-sm text-[#B8A4CF] mt-1 leading-relaxed">
                Add your birth date, time, and birthplace in Settings to unlock live Harmony/Resonance matching, your 26 positional meshes, and your 9 fields.
              </p>
            </div>
            <button
              type="button"
              onClick={() => onOpenSettings('profile')}
              className="min-h-[44px] inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl text-sm font-semibold bg-[#7B2CBF] hover:bg-[#9333EA] text-white shrink-0"
            >
              <Settings className="w-4 h-4" />
              Set Birth Chart
            </button>
          </div>
        )}

        {/* ==================== TAB 1: SOCIAL FEED ==================== */}
        {tab === 'feed' && (
          <div className="max-w-5xl mx-auto lg:grid lg:grid-cols-12 lg:gap-6 lg:px-5 lg:py-4">
            {/* Primary Social Feed Column */}
            <div className="lg:col-span-7 pb-8">
              {/* Stories / Active Resonance Circle Strip */}
              <section className="px-4 py-3.5 border-b border-[#251A3B]">
                <div className="flex items-center justify-between mb-2.5">
                  <span className="text-xs font-semibold text-[#C8B4DC]">Your Resonance Circle</span>
                  <button
                    type="button"
                    onClick={onOpenBodyGraph}
                    className="text-xs font-medium text-[#C084FC] hover:underline"
                  >
                    Open BodyGraph →
                  </button>
                </div>

                <div className="flex items-start gap-3.5 overflow-x-auto no-scrollbar pb-1">
                  {/* Self Story Bubble */}
                  <button
                    type="button"
                    onClick={() => setTab(profile ? 'daily-checkin' : 'my-field')}
                    className="flex flex-col items-center gap-1.5 shrink-0 w-[68px]"
                  >
                    <div className="relative p-[2.5px] rounded-full bg-gradient-to-tr from-[#34D399] via-[#A855F7] to-[#C88FB8]">
                      <div className="w-14 h-14 rounded-full bg-[#161026] flex flex-col items-center justify-center border-2 border-[#0D0916]">
                        <span className="text-sm font-bold text-[#F7F1FC]">
                          {avatarInitials(profile?.name ?? 'You')}
                        </span>
                        {sunActivation && (
                          <span className="text-[10px] font-mono text-[#34D399] leading-none mt-0.5">
                            G{sunActivation.gate}
                          </span>
                        )}
                      </div>
                      <span className="absolute -bottom-0.5 -right-0.5 w-5 h-5 rounded-full bg-[#7B2CBF] border-2 border-[#0D0916] flex items-center justify-center text-white">
                        <Plus className="w-3 h-3" />
                      </span>
                    </div>
                    <span className="text-xs text-[#DFC8F7] font-medium truncate w-full text-center">
                      {profile ? 'Check-In' : 'You'}
                    </span>
                  </button>

                  {/* Real Registered Peers Bubbles */}
                  {(mesh?.peers ?? []).map((peer) => {
                    const pct = peer.resonance ? Math.round(peer.resonance.overall * 100) : null;
                    const isSelected = selectedPeerId === peer.userId;
                    return (
                      <button
                        key={peer.userId}
                        type="button"
                        onClick={() => setSelectedPeerId(isSelected ? null : peer.userId)}
                        className="flex flex-col items-center gap-1.5 shrink-0 w-[68px]"
                      >
                        <div
                          className={`relative p-[2.5px] rounded-full bg-gradient-to-tr ${avatarGradientForType(
                            peer.hdType
                          )} ${isSelected ? 'ring-2 ring-white/80 scale-105' : ''} transition-transform`}
                        >
                          <div className="w-14 h-14 rounded-full bg-[#161026] flex flex-col items-center justify-center border-2 border-[#0D0916]">
                            <span className="text-sm font-bold text-[#F7F1FC]">
                              {avatarInitials(peer.name)}
                            </span>
                            {pct !== null && (
                              <span className="text-[10px] font-mono font-semibold text-[#34D399] leading-none mt-0.5 tabular-nums">
                                {pct}%
                              </span>
                            )}
                          </div>
                        </div>
                        <span className="text-xs text-[#DFC8F7] font-medium truncate w-full text-center">
                          {peer.name}
                        </span>
                      </button>
                    );
                  })}

                  {/* Add Real Peer Bubble */}
                  <button
                    type="button"
                    onClick={() => setShowAddPeerSheet(true)}
                    className="flex flex-col items-center gap-1.5 shrink-0 w-[68px]"
                  >
                    <div className="w-[60px] h-[60px] rounded-full border-2 border-dashed border-[#4D347A] bg-[#150F24] hover:bg-[#201638] flex items-center justify-center text-[#C084FC]">
                      <UserPlus className="w-5 h-5" />
                    </div>
                    <span className="text-xs text-[#A592BA] font-medium truncate w-full text-center">
                      Add Peer
                    </span>
                  </button>
                </div>
              </section>

              {/* Selected Peer Profile & Harmony/Resonance Spotlight (Appears when tapping any Circle avatar!) */}
              {selectedPeer && (
                <section className="mx-4 mt-3.5 p-4 rounded-2xl bg-[#18112B] border border-[#5D3F91] space-y-3">
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                      <div
                        className={`w-12 h-12 rounded-full bg-gradient-to-br ${avatarGradientForType(
                          selectedPeer.hdType
                        )} flex items-center justify-center text-base font-bold text-white shrink-0`}
                      >
                        {avatarInitials(selectedPeer.name)}
                      </div>
                      <div className="min-w-0">
                        <h3 className="text-base font-bold text-[#F7F1FC] truncate">{selectedPeer.name}</h3>
                        <p className="text-xs text-[#C8B4DC]">
                          {selectedPeer.hdType} · {selectedPeer.profile} · {selectedPeer.authority}
                        </p>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => setSelectedPeerId(null)}
                      className="min-w-[36px] min-h-[36px] rounded-full bg-[#24183D] flex items-center justify-center text-[#C8B4DC]"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>

                  {selectedPeer.resonance && (
                    <div className="grid grid-cols-3 gap-2 text-center">
                      <div className="p-2.5 rounded-xl bg-[#120C20] border border-[#2C1F45]">
                        <p className="text-lg font-bold text-[#34D399] tabular-nums">
                          {Math.round(selectedPeer.resonance.overall * 100)}%
                        </p>
                        <p className="text-xs text-[#A592BA]">Field Match</p>
                      </div>
                      <div className="p-2.5 rounded-xl bg-[#120C20] border border-[#2C1F45]">
                        <p className="text-lg font-bold text-[#34D399] tabular-nums">
                          {selectedPeerHvr?.harmonyCount ?? 0}
                        </p>
                        <p className="text-xs text-[#A592BA]">Harmony (4↔4)</p>
                      </div>
                      <div className="p-2.5 rounded-xl bg-[#120C20] border border-[#2C1F45]">
                        <p className="text-lg font-bold text-[#C88FB8] tabular-nums">
                          {selectedPeerHvr?.resonanceCount ?? 0}
                        </p>
                        <p className="text-xs text-[#A592BA]">Resonance (1↔4)</p>
                      </div>
                    </div>
                  )}

                  {selectedPeer.resonance && selectedPeer.resonance.electromagneticDetails.length > 0 && (
                    <div className="space-y-1.5">
                      <p className="text-xs font-semibold text-[#C88FB8]">Electromagnetic Channels Formed</p>
                      <div className="flex flex-wrap gap-1.5">
                        {selectedPeer.resonance.electromagneticDetails.map((em) => (
                          <span
                            key={em.channel}
                            className="px-2.5 py-1 rounded-lg bg-[#27183E] border border-[#493072] text-xs text-[#EFE5FA]"
                          >
                            Channel {em.channel} ({em.centers})
                          </span>
                        ))}
                      </div>
                    </div>
                  )}

                  {selectedPeerHvr && (selectedPeerHvr.links ?? []).length > 0 && (
                    <div className="space-y-1.5 pt-2 border-t border-[#2E2147]">
                      <p className="text-xs text-[#A992C2] leading-relaxed">
                        Harmony pairs identical lines; Resonance pairs complementary lines (1↔4, 2↔5, 3↔6). Neither is universally superior — fit depends on Gate, line, and context.
                      </p>
                      {(selectedPeerHvr.links ?? []).slice(0, 4).map((lk, i) => (
                        <div key={i} className="flex items-center justify-between text-xs text-[#DFC8F7]">
                          <span>
                            Gate {lk.gateA}.{lk.lineA} ↔ Gate {lk.gateB}.{lk.lineB}
                          </span>
                          <span
                            className={`font-mono font-semibold ${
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
                  )}
                </section>
              )}

              {/* Quick Social Composer Prompt ("What's resonating right now?") */}
              <div className="px-4 py-3.5 border-b border-[#251A3B]">
                {!composerOpen ? (
                  <button
                    type="button"
                    onClick={() => setComposerOpen(true)}
                    className="w-full min-h-[52px] px-4 py-3 rounded-2xl bg-[#161026] hover:bg-[#1D1533] border border-[#32234F] flex items-center gap-3 text-left transition-colors"
                  >
                    <div
                      className={`w-9 h-9 rounded-full bg-gradient-to-br ${avatarGradientForType(
                        profile?.humanDesign.type
                      )} flex items-center justify-center text-xs font-bold text-white shrink-0`}
                    >
                      {avatarInitials(profile?.name ?? 'You')}
                    </div>
                    <span className="text-sm text-[#9E8AB5] flex-1">
                      Share a reflection, transit note, or question with your circle...
                    </span>
                  </button>
                ) : (
                  <form
                    onSubmit={handlePublishPost}
                    className="p-4 rounded-2xl bg-[#161026] border border-[#543985] space-y-3"
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-sm font-semibold text-[#F7F1FC]">New Post</span>
                      <button
                        type="button"
                        onClick={() => setComposerOpen(false)}
                        className="p-1.5 rounded-lg text-[#9E8AB5] hover:text-white"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    </div>
                    <textarea
                      rows={3}
                      autoFocus
                      value={postBody}
                      onChange={(e) => setPostBody(e.target.value)}
                      placeholder="What are you noticing in your interactions, energy, or transit today?"
                      className="w-full px-3.5 py-2.5 rounded-xl bg-[#0E0A18] border border-[#31224D] text-base sm:text-sm text-[#F4EEFA] placeholder-[#7C6994] focus:outline-none focus:border-[#A855F7]"
                    />
                    <input
                      type="text"
                      value={postTitle}
                      onChange={(e) => setPostTitle(e.target.value)}
                      placeholder="Optional headline..."
                      className="w-full px-3.5 py-2 rounded-xl bg-[#0E0A18] border border-[#31224D] text-sm text-[#F4EEFA] placeholder-[#7C6994] focus:outline-none focus:border-[#A855F7]"
                    />
                    <div className="grid grid-cols-2 gap-2.5">
                      <select
                        value={postTopic}
                        onChange={(e) => setPostTopic(e.target.value)}
                        className="min-h-[44px] px-3 py-2 rounded-xl bg-[#0E0A18] border border-[#31224D] text-sm text-[#DFC8F7]"
                      >
                        <option value="Field Reflection">Field Reflection</option>
                        <option value="Transit Observation">Transit Observation</option>
                        <option value="Consciousness Lab">Consciousness Lab</option>
                        <option value="Channel Synthesis">Channel Synthesis</option>
                      </select>
                      <input
                        type="number"
                        min={1}
                        max={64}
                        value={postGate}
                        onChange={(e) => setPostGate(e.target.value)}
                        placeholder="Tag Gate (1–64)"
                        className="min-h-[44px] px-3 py-2 rounded-xl bg-[#0E0A18] border border-[#31224D] text-sm text-[#F4EEFA] placeholder-[#7C6994]"
                      />
                    </div>
                    <button
                      type="submit"
                      disabled={posting || (!postBody.trim() && !postTitle.trim())}
                      className="w-full min-h-[46px] inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl text-sm font-semibold bg-[#7B2CBF] hover:bg-[#9333EA] disabled:opacity-50 text-white transition-colors"
                    >
                      <Send className="w-4 h-4" />
                      {posting ? 'Publishing...' : 'Publish to Resonance Feed'}
                    </button>
                  </form>
                )}
              </div>

              {/* Social Media Feed Stream */}
              <div className="divide-y divide-[#24193A]">
                {(mesh?.posts ?? []).length === 0 ? (
                  <div className="p-8 text-center space-y-3">
                    <div className="w-14 h-14 mx-auto rounded-full bg-[#1C1330] border border-[#3B2A5A] flex items-center justify-center">
                      <Sparkles className="w-6 h-6 text-[#C084FC]" />
                    </div>
                    <h3 className="text-base font-semibold text-[#F7F1FC]">Your Resonance Feed is quiet</h3>
                    <p className="text-sm text-[#A592BA] max-w-sm mx-auto leading-relaxed">
                      Share your first reflection above or add a friend&apos;s birth chart to start building real positional conversations.
                    </p>
                    <button
                      type="button"
                      onClick={() => setComposerOpen(true)}
                      className="min-h-[44px] px-5 py-2.5 rounded-full text-sm font-semibold bg-[#7B2CBF] hover:bg-[#9333EA] text-white"
                    >
                      Write First Post
                    </button>
                  </div>
                ) : (
                  (mesh?.posts ?? []).map((post) => {
                    const acked = post.resonanceAcknowledgements.includes(userId);
                    const repliesOpen = Boolean(expandedPostReplies[post.id]) || post.replies.length > 0;
                    return (
                      <article key={post.id} className="px-4 py-4 space-y-3 hover:bg-[#120D1F]/60 transition-colors">
                        {/* Author Header Row */}
                        <div className="flex items-start gap-3">
                          <div
                            className={`w-11 h-11 rounded-full bg-gradient-to-br ${avatarGradientForType(
                              post.authorHdType
                            )} flex items-center justify-center text-sm font-bold text-white shrink-0`}
                          >
                            {avatarInitials(post.authorName)}
                          </div>
                          <div className="flex-1 min-w-0">
                            <div className="flex items-baseline justify-between gap-2">
                              <span className="text-[15px] font-bold text-[#F7F1FC] truncate">
                                {post.authorName}
                              </span>
                              <span className="text-xs text-[#8E7AA6] shrink-0">
                                {relativeTimeLabel(post.createdAt)}
                              </span>
                            </div>
                            <p className="text-xs text-[#B5A0CB] truncate">
                              {post.authorHdType} · {post.authorProfile}
                              {post.authorSunGate > 0
                                ? ` · ☉ Gate ${post.authorSunGate}.${post.authorSunLine}`
                                : ''}
                              {' · '}
                              <span className="text-[#C88FB8]">{post.channelTopic}</span>
                            </p>
                          </div>
                        </div>

                        {/* Post Content */}
                        <div className="space-y-1.5 pl-0 sm:pl-14">
                          {post.title && post.title !== post.body && (
                            <h4 className="text-base font-semibold text-[#F7F1FC] leading-snug">
                              {post.title}
                            </h4>
                          )}
                          <p className="text-[15px] leading-relaxed text-[#E9DFF5] whitespace-pre-wrap">
                            {post.body}
                          </p>
                        </div>

                        {/* Social Action Bar (44px Touch Targets) */}
                        <div className="flex flex-wrap items-center gap-2 pt-1 sm:pl-14">
                          <button
                            type="button"
                            onClick={() => void handleAcknowledge(post.id)}
                            className={`min-h-[42px] inline-flex items-center gap-2 px-3.5 py-2 rounded-full text-sm font-medium border transition-colors ${
                              acked
                                ? 'bg-[#12332B] border-[#34D399]/60 text-[#34D399]'
                                : 'bg-[#171128] border-[#2F2149] text-[#C8B4DC] hover:text-white'
                            }`}
                          >
                            <HeartHandshake className="w-4 h-4" />
                            <span className="tabular-nums">
                              {acked ? 'Resonated' : 'Resonate'}{' '}
                              {post.resonanceAcknowledgements.length > 0
                                ? `(${post.resonanceAcknowledgements.length})`
                                : ''}
                            </span>
                          </button>

                          <button
                            type="button"
                            onClick={() =>
                              setExpandedPostReplies((prev) => ({ ...prev, [post.id]: !prev[post.id] }))
                            }
                            className="min-h-[42px] inline-flex items-center gap-2 px-3.5 py-2 rounded-full text-sm font-medium bg-[#171128] border border-[#2F2149] text-[#C8B4DC] hover:text-white transition-colors"
                          >
                            <MessageCircle className="w-4 h-4" />
                            <span className="tabular-nums">
                              Reply {post.replies.length > 0 ? `(${post.replies.length})` : ''}
                            </span>
                          </button>

                          {post.linkedGate && (
                            <button
                              type="button"
                              onClick={() => jumpToGateMesh(post.linkedGate!)}
                              className="min-h-[42px] inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full text-sm font-medium bg-[#1B1330] border border-[#3E2B61] text-[#34D399] hover:bg-[#251A42]"
                            >
                              <span>Gate {post.linkedGate}</span>
                              <ArrowUpRight className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>

                        {/* Threaded Replies */}
                        {repliesOpen && (
                          <div className="sm:pl-14 pt-2 space-y-2.5">
                            {post.replies.length > 0 && (
                              <div className="pl-3.5 border-l-2 border-[#3A285E] space-y-2.5">
                                {post.replies.map((r) => (
                                  <div key={r.id} className="space-y-0.5">
                                    <div className="flex items-center gap-2 text-xs">
                                      <span className="font-semibold text-[#F4EEFA]">{r.authorName}</span>
                                      {r.authorSunGate && (
                                        <span className="text-[#9E8AB5]">Gate {r.authorSunGate}</span>
                                      )}
                                      <span className="text-[#7E6B96]">{relativeTimeLabel(r.createdAt)}</span>
                                    </div>
                                    <p className="text-sm text-[#D7C6EA] leading-relaxed">{r.body}</p>
                                  </div>
                                ))}
                              </div>
                            )}

                            <div className="flex items-center gap-2">
                              <input
                                type="text"
                                value={replyDrafts[post.id] ?? ''}
                                onChange={(e) =>
                                  setReplyDrafts((prev) => ({ ...prev, [post.id]: e.target.value }))
                                }
                                onKeyDown={(e) => {
                                  if (e.key === 'Enter') {
                                    e.preventDefault();
                                    void handleReply(post.id);
                                  }
                                }}
                                placeholder="Write a reply..."
                                className="flex-1 min-h-[44px] px-3.5 py-2 rounded-full bg-[#150F24] border border-[#32234F] text-sm text-[#F4EEFA] placeholder-[#7C6994] focus:outline-none focus:border-[#A855F7]"
                              />
                              <button
                                type="button"
                                onClick={() => void handleReply(post.id)}
                                className="min-w-[44px] min-h-[44px] rounded-full bg-[#7B2CBF] hover:bg-[#9333EA] text-white flex items-center justify-center shrink-0"
                                aria-label="Send reply"
                              >
                                <Send className="w-4 h-4" />
                              </button>
                            </div>
                          </div>
                        )}
                      </article>
                    );
                  })
                )}
              </div>
            </div>

            {/* Desktop Right Sidebar: Harmony vs. Resonance & Active Connections (hidden on narrow phone where circle bubbles handle it cleanly) */}
            <aside className="hidden lg:block lg:col-span-5 space-y-4">
              <div className="p-4 rounded-2xl bg-[#150F24] border border-[#2E2147] space-y-3">
                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-semibold text-[#F7F1FC]">Harmony vs. Resonance</h3>
                  <button
                    type="button"
                    onClick={() => setShowAddPeerSheet(true)}
                    className="text-xs text-[#C084FC] hover:underline"
                  >
                    + Compare Chart
                  </button>
                </div>
                <p className="text-xs text-[#A992C2] leading-relaxed">
                  <strong className="text-[#34D399]">Harmony</strong> pairs identical lines (e.g. 4↔4).{' '}
                  <strong className="text-[#C88FB8]">Resonance</strong> pairs complementary lines (1↔4, 2↔5, 3↔6). Neither is universally superior.
                </p>
                {(mesh?.harmonyVsResonance ?? []).length === 0 ? (
                  <p className="text-xs text-[#8E7AA6]">
                    Add a collaborator&apos;s birth chart to inspect authentic Harmony &amp; Resonance line pairings.
                  </p>
                ) : (
                  <div className="space-y-2.5">
                    {(mesh?.harmonyVsResonance ?? []).map((item) => (
                      <button
                        key={item.peerUserId}
                        type="button"
                        onClick={() => setSelectedPeerId(item.peerUserId)}
                        className="w-full text-left p-3 rounded-xl bg-[#100B1C] hover:bg-[#1B1330] border border-[#2C1F45] space-y-1.5"
                      >
                        <div className="flex items-center justify-between">
                          <span className="text-sm font-semibold text-[#F6EFFC]">{item.peerName}</span>
                          <span className="text-xs font-mono">
                            <span className="text-[#34D399]">H:{item.harmonyCount}</span>{' '}
                            <span className="text-[#C88FB8]">R:{item.resonanceCount}</span>
                          </span>
                        </div>
                        {(item.links ?? []).slice(0, 3).map((lk, idx) => (
                          <div key={idx} className="flex items-center justify-between text-xs text-[#C8B4DC]">
                            <span>
                              G{lk.gateA}.{lk.lineA} ↔ G{lk.gateB}.{lk.lineB}
                            </span>
                            <span className="font-mono text-[#A592BA]">
                              {lk.lineDynamics} · {lk.linePairLabel}
                            </span>
                          </div>
                        ))}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </aside>
          </div>
        )}

        {/* ==================== TAB 2: CIRCLES (PODS MESSAGING) ==================== */}
        {tab === 'pods' && (
          <div className="h-full max-w-5xl mx-auto lg:grid lg:grid-cols-12 lg:gap-5 lg:p-5">
            {/* Rooms List (hidden on mobile when actively inside a chat room!) */}
            <div
              className={`${
                mobilePodChatOpen ? 'hidden lg:block' : 'block'
              } lg:col-span-5 p-4 lg:p-0 space-y-3.5`}
            >
              <div className="flex items-center justify-between">
                <h3 className="text-base font-bold text-[#F7F1FC]">Resonance Circles</h3>
                <button
                  type="button"
                  onClick={() => setShowNewPodForm((v) => !v)}
                  className="min-h-[40px] px-3.5 py-1.5 rounded-full text-xs font-semibold bg-[#25183E] hover:bg-[#342254] border border-[#493275] text-[#E8D5FA] flex items-center gap-1.5"
                >
                  <Plus className="w-3.5 h-3.5" />
                  New Circle
                </button>
              </div>

              {showNewPodForm && (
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
                      setShowNewPodForm(false);
                      setMobilePodChatOpen(true);
                    }
                  }}
                  className="p-4 rounded-2xl bg-[#161026] border border-[#493275] space-y-3"
                >
                  <input
                    type="text"
                    value={newPodName}
                    onChange={(e) => setNewPodName(e.target.value)}
                    placeholder="Circle name (e.g. Gate 16 Experimenters)"
                    className="w-full min-h-[44px] px-3.5 py-2 rounded-xl bg-[#0F0A1A] border border-[#31224D] text-sm text-[#F4EEFA]"
                  />
                  <div className="grid grid-cols-2 gap-2.5">
                    <input
                      type="text"
                      value={newPodTheme}
                      onChange={(e) => setNewPodTheme(e.target.value)}
                      placeholder="Theme"
                      className="min-h-[44px] px-3 py-2 rounded-xl bg-[#0F0A1A] border border-[#31224D] text-sm text-[#F4EEFA]"
                    />
                    <input
                      type="number"
                      min={1}
                      max={64}
                      value={newPodGate}
                      onChange={(e) => setNewPodGate(e.target.value)}
                      placeholder="Gate (opt)"
                      className="min-h-[44px] px-3 py-2 rounded-xl bg-[#0F0A1A] border border-[#31224D] text-sm text-[#F4EEFA]"
                    />
                  </div>
                  <textarea
                    rows={2}
                    value={newPodDesc}
                    onChange={(e) => setNewPodDesc(e.target.value)}
                    placeholder="Shared inquiry or purpose..."
                    className="w-full px-3.5 py-2 rounded-xl bg-[#0F0A1A] border border-[#31224D] text-sm text-[#F4EEFA]"
                  />
                  <button
                    type="submit"
                    className="w-full min-h-[44px] rounded-xl bg-[#7B2CBF] hover:bg-[#9333EA] text-sm font-semibold text-white"
                  >
                    Create Circle
                  </button>
                </form>
              )}

              <div className="space-y-2.5">
                {pods.length === 0 ? (
                  <div className="p-5 rounded-2xl bg-[#150F24] border border-[#2C1F45] text-sm text-[#A992C2]">
                    No Resonance Circles yet. Tap <strong>New Circle</strong> to create a shared group around a Gate or inquiry.
                  </div>
                ) : (
                  pods.map((pod) => (
                    <button
                      key={pod.id}
                      type="button"
                      onClick={() => {
                        setActivePodId(pod.id);
                        setMobilePodChatOpen(true);
                      }}
                      className={`w-full text-left p-4 rounded-2xl border transition-colors flex items-center gap-3 ${
                        activePodId === pod.id
                          ? 'bg-[#22163B] border-[#C084FC]/70'
                          : 'bg-[#161026] border-[#2E2147] hover:border-[#493275]'
                      }`}
                    >
                      <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-[#2B1B4D] to-[#1A1130] border border-[#4D347A] flex items-center justify-center shrink-0">
                        <Users className="w-5 h-5 text-[#E0AAFF]" />
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-[15px] font-semibold text-[#F6EFFC] truncate">{pod.name}</span>
                          {pod.anchorGate && (
                            <span className="text-xs font-mono text-[#34D399] shrink-0">G{pod.anchorGate}</span>
                          )}
                        </div>
                        <p className="text-xs text-[#C88FB8] mt-0.5 truncate">
                          {pod.theme} · {pod.members.length} member{pod.members.length === 1 ? '' : 's'}
                        </p>
                      </div>
                    </button>
                  ))
                )}
              </div>
            </div>

            {/* Active Chat Room */}
            <div
              className={`${
                mobilePodChatOpen ? 'flex' : 'hidden lg:flex'
              } lg:col-span-7 flex-col min-h-[70dvh] lg:min-h-[480px] bg-[#140E22] lg:rounded-2xl lg:border border-[#2F2248]`}
            >
              {(() => {
                const activePod = pods.find((p) => p.id === activePodId) ?? pods[0] ?? null;
                if (!activePod) {
                  return (
                    <div className="p-6 text-sm text-[#A992C2]">
                      Select or create a Resonance Circle to start messaging.
                    </div>
                  );
                }
                const isMember = activePod.members.some((m) => m.userId === userId);
                return (
                  <>
                    <div className="p-3.5 border-b border-[#2A1E40] flex items-center justify-between gap-2 shrink-0">
                      <div className="flex items-center gap-2 min-w-0">
                        <button
                          type="button"
                          onClick={() => setMobilePodChatOpen(false)}
                          className="lg:hidden min-w-[40px] min-h-[40px] -ml-1 rounded-xl flex items-center justify-center text-[#E0AAFF]"
                          aria-label="Back to Circles"
                        >
                          <ChevronLeft className="w-6 h-6" />
                        </button>
                        <div className="min-w-0">
                          <h4 className="text-base font-bold text-[#F6EFFC] truncate">{activePod.name}</h4>
                          <p className="text-xs text-[#A992C2] truncate">
                            {activePod.theme} · {activePod.members.map((m) => m.name).join(', ')}
                          </p>
                        </div>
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
                          className="min-h-[40px] px-3.5 py-1.5 rounded-full bg-[#34D399]/15 border border-[#34D399]/40 text-xs font-semibold text-[#34D399] shrink-0"
                        >
                          Join Circle
                        </button>
                      )}
                    </div>

                    <div className="flex-1 p-4 space-y-3 overflow-y-auto">
                      {activePod.messages.length === 0 ? (
                        <p className="text-sm text-[#9E8AB5] text-center py-8">
                          No messages in this circle yet. Say hello below!
                        </p>
                      ) : (
                        activePod.messages.map((m) => {
                          const mine = m.authorUserId === userId;
                          return (
                            <div
                              key={m.id}
                              className={`flex flex-col ${mine ? 'items-end' : 'items-start'}`}
                            >
                              <span className="text-xs text-[#A592BA] mb-1 px-1">
                                {m.authorName} · {relativeTimeLabel(m.createdAt)}
                              </span>
                              <div
                                className={`max-w-[85%] px-4 py-2.5 rounded-2xl text-[15px] leading-relaxed whitespace-pre-wrap ${
                                  mine
                                    ? 'bg-[#7B2CBF] text-white rounded-br-sm'
                                    : 'bg-[#1D1533] border border-[#342554] text-[#EFE5FA] rounded-bl-sm'
                                }`}
                              >
                                {m.body}
                              </div>
                            </div>
                          );
                        })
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
                      className="p-3 border-t border-[#2A1E40] flex items-center gap-2 shrink-0"
                    >
                      <input
                        type="text"
                        value={podMessageDraft}
                        onChange={(e) => setPodMessageDraft(e.target.value)}
                        placeholder="Message this circle..."
                        className="flex-1 min-h-[44px] px-4 py-2 rounded-full bg-[#0F0A1A] border border-[#31224D] text-sm text-[#F4EEFA]"
                      />
                      <button
                        type="submit"
                        className="min-w-[44px] min-h-[44px] rounded-full bg-[#7B2CBF] hover:bg-[#9333EA] text-white flex items-center justify-center shrink-0"
                      >
                        <Send className="w-4 h-4" />
                      </button>
                    </form>
                  </>
                );
              })()}
            </div>
          </div>
        )}

        {/* ==================== TAB 3: 26 POSITIONAL MESHES (ACCESS PORTALS) ==================== */}
        {tab === 'positions-26' && (
          <div className="p-4 sm:p-5 max-w-5xl mx-auto space-y-4 pb-8">
            {!positionMeshes || !positionMeshes.registered ? (
              <div className="p-6 rounded-2xl bg-[#150F24] border border-[#2C1F45] text-sm text-[#B5A0CB] space-y-3">
                <p>Configure your personal birth chart in Settings to unlock your 26 overlapping positional meshes.</p>
                <button
                  type="button"
                  onClick={() => onOpenSettings('profile')}
                  className="min-h-[44px] px-4 py-2 rounded-xl bg-[#7B2CBF] text-white text-sm font-semibold"
                >
                  Configure Birth Chart
                </button>
              </div>
            ) : (
              <>
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <h3 className="text-base font-bold text-[#F6EFFC]">
                      26 Positional Meshes · {positionMeshes.uniqueGateMeshCount} Gate Anchors
                    </h3>
                    <p className="text-sm text-[#AD98C4] mt-0.5">
                      Tap any planetary coordinate to open its apps, circles, peers, and lab notes.
                    </p>
                  </div>
                  <div className="grid grid-cols-3 gap-1 bg-[#150F24] p-1 rounded-xl border border-[#2E2147]">
                    {(['all', 'Personality', 'Design'] as const).map((side) => (
                      <button
                        key={side}
                        type="button"
                        onClick={() => setPositionFilter(side)}
                        className={`min-h-[38px] px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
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

                {/* Navigable Positional Mesh Access Portal */}
                {(() => {
                  const selectedPos =
                    positionMeshes.positions.find((p) => p.positionKey === selectedPosKey) ?? null;
                  if (!selectedPos) return null;
                  const connectedPods = selectedPos.connectedPods ?? [];
                  const connectedApps = selectedPos.connectedApps ?? [];
                  const connectedPeers = selectedPos.connectedPeers ?? [];
                  const connectedLab = selectedPos.connectedLabExperiments ?? [];
                  const connectedNotes = selectedPos.connectedNotebookEntries ?? [];

                  return (
                    <div className="p-4 sm:p-5 rounded-2xl bg-[#1A122C] border border-[#7B2CBF]/70 space-y-4">
                      <div className="flex items-start justify-between gap-3">
                        <div>
                          <div className="flex flex-wrap items-center gap-2">
                            <span
                              className={`text-xs font-bold uppercase tracking-wider ${
                                selectedPos.side === 'Design' ? 'text-[#E88CA8]' : 'text-[#C084FC]'
                              }`}
                            >
                              {selectedPos.side} {selectedPos.planet}
                            </span>
                            <span className="text-xs font-mono text-[#34D399] tabular-nums">
                              Gate {selectedPos.gate}.{selectedPos.line} · C{selectedPos.color}·T{selectedPos.tone}·B{selectedPos.base}/5
                            </span>
                          </div>
                          <h4 className="text-lg font-bold text-[#F7F1FC] mt-0.5">
                            {selectedPos.keyword} — {selectedPos.hexagramName}
                          </h4>
                          <p className="text-sm text-[#B5A0CB]">
                            {selectedPos.center} Center · {selectedPos.zodiacSign} · House {selectedPos.house12}
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => setSelectedPosKey(null)}
                          className="min-w-[40px] min-h-[40px] rounded-full bg-[#140E21] flex items-center justify-center text-[#A992C2]"
                        >
                          <X className="w-5 h-5" />
                        </button>
                      </div>

                      <div className="flex flex-wrap gap-2">
                        <button
                          type="button"
                          onClick={onOpenBodyGraph}
                          className="min-h-[42px] inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-sm font-medium bg-[#261842] text-[#E8D5FA] border border-[#493072]"
                        >
                          BodyGraph <ArrowUpRight className="w-4 h-4" />
                        </button>
                        {onLaunchApp && (
                          <>
                            <button
                              type="button"
                              onClick={() => onLaunchApp('app-notebook')}
                              className="min-h-[42px] inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-sm font-medium bg-[#261842] text-[#E8D5FA] border border-[#493072]"
                            >
                              <BookOpen className="w-4 h-4" /> Notebook
                            </button>
                            <button
                              type="button"
                              onClick={() => onLaunchApp('app-youniverse-browser')}
                              className="min-h-[42px] inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-sm font-medium bg-[#142D26] text-[#6EE7B7] border border-[#2C6151]"
                            >
                              Construct Tool <ArrowUpRight className="w-4 h-4" />
                            </button>
                          </>
                        )}
                      </div>

                      <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                        <div className="p-3.5 rounded-xl bg-[#120C20] border border-[#2D2047] space-y-2">
                          <p className="text-xs font-semibold text-[#C88FB8]">
                            Connected Apps ({connectedApps.length})
                          </p>
                          {connectedApps.length === 0 ? (
                            <p className="text-xs text-[#8E7AA6]">No apps bound to Gate {selectedPos.gate}.</p>
                          ) : (
                            connectedApps.map((app) => (
                              <button
                                key={app.appId}
                                type="button"
                                onClick={() => onLaunchApp?.(app.appId)}
                                className="w-full min-h-[46px] text-left px-3 py-2 rounded-xl bg-[#1B1330] hover:bg-[#271B45] border border-[#3B2A5A] flex items-center justify-between gap-2"
                              >
                                <div className="min-w-0">
                                  <p className="text-sm font-semibold text-[#F6EFFC] truncate">{app.name}</p>
                                  <p className="text-xs text-[#A592BA] truncate">{app.state}</p>
                                </div>
                                <ArrowUpRight className="w-4 h-4 text-[#34D399] shrink-0" />
                              </button>
                            ))
                          )}
                        </div>

                        <div className="p-3.5 rounded-xl bg-[#120C20] border border-[#2D2047] space-y-2">
                          <p className="text-xs font-semibold text-[#34D399]">
                            Peers ({connectedPeers.length}) &amp; Circles ({connectedPods.length})
                          </p>
                          {connectedPeers.map((peer, idx) => (
                            <div
                              key={`${peer.userId}-${idx}`}
                              className="px-3 py-2 rounded-xl bg-[#161028] border border-[#2C1F45] text-xs"
                            >
                              <div className="flex items-center justify-between gap-2">
                                <span className="font-semibold text-[#F6EFFC] text-sm">{peer.name}</span>
                                {peer.lineDynamics && (
                                  <span className="font-mono text-[#34D399]">
                                    {peer.lineDynamics} {peer.linePairLabel}
                                  </span>
                                )}
                              </div>
                              <p className="text-[#A592BA]">
                                {peer.relationship === 'channel-bridge'
                                  ? `Channel ${peer.channelLabel}`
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
                                setMobilePodChatOpen(true);
                                setTab('pods');
                              }}
                              className="w-full min-h-[46px] text-left px-3 py-2 rounded-xl bg-[#1B1330] border border-[#3B2A5A] flex items-center justify-between gap-2"
                            >
                              <div className="min-w-0">
                                <p className="text-sm font-semibold text-[#E0AAFF] truncate">{pod.name}</p>
                                <p className="text-xs text-[#A592BA]">{pod.memberCount} members</p>
                              </div>
                              <ArrowUpRight className="w-4 h-4 text-[#C084FC] shrink-0" />
                            </button>
                          ))}
                        </div>

                        <div className="p-3.5 rounded-xl bg-[#120C20] border border-[#2D2047] space-y-2">
                          <p className="text-xs font-semibold text-[#E0AAFF]">
                            Lab ({connectedLab.length}) &amp; Notes ({connectedNotes.length})
                          </p>
                          {connectedLab.map((exp) => (
                            <button
                              key={exp.id}
                              type="button"
                              onClick={() => onLaunchApp?.('app-notebook')}
                              className="w-full min-h-[46px] text-left px-3 py-2 rounded-xl bg-[#161028] border border-[#2C1F45]"
                            >
                              <p className="text-sm font-semibold text-[#6EE7B7] truncate">{exp.title}</p>
                              <p className="text-xs text-[#A592BA]">{exp.field} · {exp.planet}</p>
                            </button>
                          ))}
                          {connectedNotes.map((note) => (
                            <button
                              key={note.id}
                              type="button"
                              onClick={() => onLaunchApp?.('app-notebook')}
                              className="w-full min-h-[46px] text-left px-3 py-2 rounded-xl bg-[#161028] border border-[#2C1F45]"
                            >
                              <p className="text-sm font-semibold text-[#F6EFFC] truncate">{note.title}</p>
                              <p className="text-xs text-[#C88FB8]">{note.section}</p>
                            </button>
                          ))}
                          {connectedLab.length === 0 && connectedNotes.length === 0 && (
                            <p className="text-xs text-[#8E7AA6]">No saved notes for Gate {selectedPos.gate} yet.</p>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })()}

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                  {positionMeshes.positions
                    .filter((p) => positionFilter === 'all' || p.side === positionFilter)
                    .map((pos) => {
                      const isSelected = selectedPosKey === pos.positionKey;
                      const peers = pos.connectedPeers ?? [];
                      const apps = pos.connectedApps ?? [];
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
                          className={`p-4 rounded-2xl border space-y-2 text-left cursor-pointer transition-all ${
                            isSelected
                              ? 'bg-[#201438] border-[#C084FC] ring-1 ring-[#C084FC]/40'
                              : 'bg-[#161026] border-[#2E2147] hover:border-[#5D3F91]'
                          }`}
                        >
                          <div className="flex items-start justify-between gap-2">
                            <div>
                              <p className="text-sm font-bold text-[#F6EFFC]">
                                <span
                                  className={
                                    pos.side === 'Design' ? 'text-[#E88CA8]' : 'text-[#C084FC]'
                                  }
                                >
                                  {pos.side}
                                </span>{' '}
                                {pos.planet}
                              </p>
                              <p className="text-xs text-[#B8A4CF] mt-0.5">
                                Gate {pos.gate}.{pos.line} ({pos.keyword}) · {pos.center}
                              </p>
                            </div>
                            <span className="text-xs font-mono text-[#34D399] tabular-nums shrink-0">
                              C{pos.color}·T{pos.tone}·B{pos.base}
                            </span>
                          </div>
                          <div className="text-xs text-[#A592BA] flex flex-wrap gap-x-3 gap-y-1 pt-1.5 border-t border-[#291D3F]">
                            <span>Peers: <strong className="text-[#F6EFFC]">{peers.length}</strong></span>
                            <span>Apps: <strong className="text-[#F6EFFC]">{apps.length}</strong></span>
                            <span>Circles: <strong className="text-[#F6EFFC]">{(pos.connectedPods ?? []).length}</strong></span>
                          </div>
                        </div>
                      );
                    })}
                </div>
              </>
            )}
          </div>
        )}

        {/* ==================== TAB 2: CULTIVATE (MYLIFE 6-LAYER OS + DAILY CHECK-IN) ==================== */}
        {tab === 'daily-checkin' && (
          <div className="p-4 sm:p-5 max-w-5xl mx-auto space-y-6 pb-10">
            {/* Personal Self-Cultivation Positioning Banner */}
            {profile && (() => {
              const reading = buildPersonalStructuralReading(profile);
              return (
                <div className="p-5 rounded-2xl bg-gradient-to-br from-[#1C1232] via-[#150E26] to-[#110B1E] border border-[#442E70] space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <p className="text-xs font-semibold uppercase tracking-wider text-[#34D399]">
                        Cultivating Yourself for Success · {reading.typeGuide.type}
                      </p>
                      <h3 className="text-lg font-bold text-[#F7F1FC] mt-0.5">
                        Strategy: {reading.typeGuide.strategy}
                      </h3>
                    </div>
                    <span className="px-3 py-1 rounded-full bg-[#12332B] border border-[#2F6E5D] text-xs font-semibold text-[#6EE7B7]">
                      Signature: {reading.typeGuide.signature}
                    </span>
                  </div>
                  <p className="text-sm text-[#DED2F0] leading-relaxed">{reading.typeGuide.coreRole}</p>
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5 pt-1">
                    {reading.typeGuide.howToSucceed.map((step, i) => (
                      <div
                        key={i}
                        className="p-3 rounded-xl bg-[#120C20]/90 border border-[#30224D] text-xs text-[#D5C6EA] leading-relaxed"
                      >
                        <span className="font-bold text-[#E0AAFF] mr-1">{i + 1}.</span>
                        {step}
                      </div>
                    ))}
                  </div>
                  <div className="p-3 rounded-xl bg-[#161028] border border-[#3A285E] text-xs text-[#CBBCE0] leading-relaxed">
                    <strong className="text-[#E0AAFF]">
                      {reading.authorityGuide.authority} Decision Compass:
                    </strong>{' '}
                    {reading.authorityGuide.headline} {reading.authorityGuide.howToDecide}
                  </div>
                </div>
              );
            })()}

            {/* MyLife Six-Layer Practice Path */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
              {/* Left: Direction & North Star Profile */}
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  setSavingCultivation(true);
                  setCultivationToast(null);
                  try {
                    const res = await authFetch('/api/resonance/cultivation', {
                      method: 'PUT',
                      headers: { 'Content-Type': 'application/json' },
                      body: JSON.stringify({
                        userId,
                        ...cultivationProfile,
                        initialLayer: activeLayerNum,
                      }),
                    });
                    if (res.ok) {
                      const d = (await res.json()) as {
                        profile: CultivationProfileState;
                        logs: CultivationPracticeLog[];
                      };
                      setCultivationProfile(d.profile);
                      setCultivationLogs(d.logs ?? []);
                      setCultivationToast('Cultivation blueprint saved.');
                      setTimeout(() => setCultivationToast(null), 2600);
                    }
                  } finally {
                    setSavingCultivation(false);
                  }
                }}
                className="lg:col-span-5 p-4 sm:p-5 rounded-2xl bg-[#161026] border border-[#2F2248] space-y-3.5"
              >
                <div>
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-[#C88FB8]">
                    MyLife Six-Layer OS
                  </p>
                  <h3 className="text-base font-bold text-[#F6EFFC]">Set Your Direction</h3>
                  <p className="text-xs text-[#A992C2] mt-1 leading-relaxed">
                    Define the conditions, boundaries, and quarter goal that put you in position for real success.
                  </p>
                </div>

                <label className="block space-y-1 text-xs">
                  <span className="text-[#DFC8F7] font-medium">North Star (what stays true under pressure)</span>
                  <textarea
                    rows={2}
                    value={cultivationProfile.northStar}
                    onChange={(e) =>
                      setCultivationProfile((p) => ({ ...p, northStar: e.target.value }))
                    }
                    placeholder="What should remain true when external approval and pressure fall away?"
                    className="w-full px-3 py-2 rounded-xl bg-[#0F0A1A] border border-[#31224D] text-sm text-[#F4EEFA]"
                  />
                </label>

                <label className="block space-y-1 text-xs">
                  <span className="text-[#DFC8F7] font-medium">Concrete Quarter Goal</span>
                  <input
                    type="text"
                    value={cultivationProfile.quarterGoal}
                    onChange={(e) =>
                      setCultivationProfile((p) => ({ ...p, quarterGoal: e.target.value }))
                    }
                    placeholder="One concrete outcome you are building this quarter..."
                    className="w-full min-h-[44px] px-3 py-2 rounded-xl bg-[#0F0A1A] border border-[#31224D] text-sm text-[#F4EEFA]"
                  />
                </label>

                <label className="block space-y-1 text-xs">
                  <span className="text-[#DFC8F7] font-medium">Current Pattern &amp; Risk Signal</span>
                  <textarea
                    rows={2}
                    value={cultivationProfile.currentPattern}
                    onChange={(e) =>
                      setCultivationProfile((p) => ({ ...p, currentPattern: e.target.value }))
                    }
                    placeholder="What happens when you drift off alignment? What signals a reset is needed?"
                    className="w-full px-3 py-2 rounded-xl bg-[#0F0A1A] border border-[#31224D] text-sm text-[#F4EEFA]"
                  />
                </label>

                <label className="block space-y-1 text-xs">
                  <span className="text-[#DFC8F7] font-medium">Trusted Sounding Board</span>
                  <input
                    type="text"
                    value={cultivationProfile.soundingBoard}
                    onChange={(e) =>
                      setCultivationProfile((p) => ({ ...p, soundingBoard: e.target.value }))
                    }
                    placeholder="Person or circle you consult cleanly..."
                    className="w-full min-h-[44px] px-3 py-2 rounded-xl bg-[#0F0A1A] border border-[#31224D] text-sm text-[#F4EEFA]"
                  />
                </label>

                {cultivationToast && (
                  <p className="text-xs font-semibold text-[#34D399]">{cultivationToast}</p>
                )}

                <button
                  type="submit"
                  disabled={savingCultivation}
                  className="w-full min-h-[46px] rounded-xl bg-[#7B2CBF] hover:bg-[#9333EA] text-sm font-semibold text-white disabled:opacity-60"
                >
                  {savingCultivation ? 'Saving...' : 'Save Cultivation Direction'}
                </button>
              </form>

              {/* Right: Interactive 6-Layer Practice Selector & Practice Outcome Logger */}
              <div className="lg:col-span-7 space-y-4">
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                  {MYLIFE_SIX_LAYERS.map((layer) => {
                    const active = activeLayerNum === layer.layer;
                    return (
                      <button
                        key={layer.layer}
                        type="button"
                        onClick={() => {
                          setActiveLayerNum(layer.layer);
                          setPracticeChoice(layer.target);
                        }}
                        className={`p-3 rounded-xl border text-left transition-colors ${
                          active
                            ? 'bg-[#23163B] border-[#A855F7] text-[#F7F1FC]'
                            : 'bg-[#150F24] border-[#2C1F45] text-[#C8B4DC] hover:border-[#4B3475]'
                        }`}
                      >
                        <div className="text-[11px] font-mono text-[#34D399]">Layer {layer.layer}</div>
                        <div className="text-sm font-bold mt-0.5">{layer.name}</div>
                        <div className="text-[11px] text-[#A992C2] line-clamp-1 mt-0.5">{layer.title}</div>
                      </button>
                    );
                  })}
                </div>

                {(() => {
                  const layer =
                    MYLIFE_SIX_LAYERS.find((l) => l.layer === activeLayerNum) ?? MYLIFE_SIX_LAYERS[1];
                  const selectedAction = practiceChoice || layer.target;
                  return (
                    <div className="p-4 sm:p-5 rounded-2xl bg-[#161026] border border-[#38275A] space-y-4">
                      <div>
                        <div className="text-xs font-semibold text-[#C88FB8]">
                          Layer {layer.layer} · {layer.name} — {layer.title}
                        </div>
                        <p className="text-sm text-[#DED2F0] mt-1 leading-relaxed">{layer.purpose}</p>
                      </div>

                      <div className="p-3.5 rounded-xl bg-[#110B1E] border border-[#2D2047] space-y-2">
                        <div className="text-xs font-semibold text-[#E0AAFF]">Today&apos;s Practice Prompt</div>
                        <p className="text-sm text-[#F5EEFC]">{layer.prompts[0]}</p>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1">
                          {[layer.target, layer.alternative].map((opt) => (
                            <button
                              key={opt}
                              type="button"
                              onClick={() => setPracticeChoice(opt)}
                              className={`min-h-[42px] px-3 py-2 rounded-xl text-xs font-medium text-left border transition-colors ${
                                selectedAction === opt
                                  ? 'bg-[#2C1C4B] border-[#C084FC] text-white'
                                  : 'bg-[#171128] border-[#31234C] text-[#C8B4DC]'
                              }`}
                            >
                              {opt}
                            </button>
                          ))}
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-xs text-[#A992C2]">Observed outcome:</span>
                        {(
                          [
                            { id: 'supported', label: 'Supported Alignment' },
                            { id: 'insight', label: 'New Insight' },
                            { id: 'friction', label: 'Hit Friction' },
                          ] as const
                        ).map((o) => (
                          <button
                            key={o.id}
                            type="button"
                            onClick={() => setPracticeOutcome(o.id)}
                            className={`min-h-[36px] px-3 py-1 rounded-lg text-xs font-semibold border ${
                              practiceOutcome === o.id
                                ? 'bg-[#12382F] border-[#34D399] text-[#A7F3D0]'
                                : 'bg-[#120C20] border-[#2E2148] text-[#B8A4CF]'
                            }`}
                          >
                            {o.label}
                          </button>
                        ))}
                      </div>

                      <textarea
                        rows={2}
                        value={practiceReflection}
                        onChange={(e) => setPracticeReflection(e.target.value)}
                        placeholder="Record what actually shifted when you tried this practice..."
                        className="w-full px-3.5 py-2.5 rounded-xl bg-[#0F0A1A] border border-[#31224D] text-sm text-[#F4EEFA]"
                      />

                      <button
                        type="button"
                        onClick={async () => {
                          const res = await authFetch('/api/resonance/cultivation/practice', {
                            method: 'POST',
                            headers: { 'Content-Type': 'application/json' },
                            body: JSON.stringify({
                              userId,
                              layer: layer.layer,
                              layerName: layer.name,
                              prompt: layer.prompts[0],
                              chosenAction: selectedAction,
                              outcome: practiceOutcome,
                              reflection: practiceReflection,
                            }),
                          });
                          if (res.ok) {
                            const d = (await res.json()) as { logs: CultivationPracticeLog[] };
                            setCultivationLogs(d.logs ?? []);
                            setPracticeReflection('');
                          }
                        }}
                        className="w-full sm:w-auto min-h-[44px] px-5 py-2 rounded-xl bg-[#12382F] hover:bg-[#194C40] border border-[#2F6E5D] text-sm font-semibold text-[#6EE7B7]"
                      >
                        Log Practice Outcome
                      </button>
                    </div>
                  );
                })()}

                {cultivationLogs.length > 0 && (
                  <div className="space-y-2">
                    <h4 className="text-xs font-semibold uppercase tracking-wider text-[#C88FB8]">
                      Practice Decision Ledger ({cultivationLogs.length})
                    </h4>
                    {cultivationLogs.slice(0, 4).map((log) => (
                      <div
                        key={log.id}
                        className="p-3.5 rounded-xl bg-[#150F24] border border-[#2D2047] text-xs space-y-1"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="font-semibold text-[#E0AAFF]">
                            Layer {log.layer} · {log.layerName} — {log.chosenAction}
                          </span>
                          <span className="font-mono text-[#34D399] capitalize">{log.outcome}</span>
                        </div>
                        {log.reflection && <p className="text-[#DED2F0] leading-relaxed">{log.reflection}</p>}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>

            {/* Daily Resonance Check-In */}
            <div className="pt-4 border-t border-[#2A1E40] grid grid-cols-1 lg:grid-cols-12 gap-5">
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
                className="lg:col-span-5 p-4 sm:p-5 rounded-2xl bg-[#161026] border border-[#2F2248] space-y-4"
              >
                <div>
                  <h3 className="text-base font-bold text-[#F6EFFC]">Daily Resonance Check-In</h3>
                  <p className="text-xs text-[#A992C2] mt-1">
                    Track your daily energy and Authority clarity against the live Solar transit Gate &amp; Line.
                  </p>
                </div>
                <div className="space-y-2">
                  <label className="text-sm text-[#DFC8F7] flex justify-between font-medium">
                    <span>Resonance Alignment</span>
                    <span className="font-mono text-[#34D399]">{checkinResonance} / 4</span>
                  </label>
                  <input
                    type="range"
                    min={1}
                    max={4}
                    value={checkinResonance}
                    onChange={(e) => setCheckinResonance(Number(e.target.value))}
                    className="w-full h-3 accent-[#34D399]"
                  />
                </div>
                <div className="space-y-2">
                  <label className="text-sm text-[#DFC8F7] flex justify-between font-medium">
                    <span>Inner Authority Clarity</span>
                    <span className="font-mono text-[#C084FC]">{checkinClarity} / 4</span>
                  </label>
                  <input
                    type="range"
                    min={1}
                    max={4}
                    value={checkinClarity}
                    onChange={(e) => setCheckinClarity(Number(e.target.value))}
                    className="w-full h-3 accent-[#C084FC]"
                  />
                </div>
                <textarea
                  rows={2}
                  value={checkinNote}
                  onChange={(e) => setCheckinNote(e.target.value)}
                  placeholder="How did your energy, timing, and interactions feel today?"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[#0F0A1A] border border-[#31224D] text-sm text-[#F4EEFA]"
                />
                <input
                  type="text"
                  value={checkinTags}
                  onChange={(e) => setCheckinTags(e.target.value)}
                  placeholder="Tags (comma-separated)"
                  className="w-full min-h-[44px] px-3.5 py-2 rounded-xl bg-[#0F0A1A] border border-[#31224D] text-sm text-[#F4EEFA]"
                />
                <button
                  type="submit"
                  disabled={savingCheckin}
                  className="w-full min-h-[46px] rounded-xl bg-[#7B2CBF] hover:bg-[#9333EA] text-sm font-semibold text-white disabled:opacity-60"
                >
                  {savingCheckin ? 'Saving Check-In...' : 'Save Today’s Check-In'}
                </button>
              </form>

              <div className="lg:col-span-7 space-y-3">
                <h3 className="text-base font-bold text-[#EFE5FA]">
                  Daily Check-In Timeline ({dailyLogs.length})
                </h3>
                {dailyLogs.length === 0 ? (
                  <div className="p-5 rounded-2xl bg-[#150F24] border border-[#2C1F45] text-sm text-[#A592BA]">
                    No check-ins recorded yet. Log your first daily check-in on the left.
                  </div>
                ) : (
                  dailyLogs.map((entry) => (
                    <div
                      key={entry.id}
                      className="p-4 rounded-2xl bg-[#161026] border border-[#2E2147] space-y-2"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="text-sm font-bold text-[#F6EFFC]">{entry.logDate}</span>
                        <div className="flex items-center gap-2.5 font-mono text-xs">
                          <span className="text-[#E0AAFF]">
                            ☉ G{entry.sunTransitGate}.{entry.sunTransitLine}
                          </span>
                          <span className="text-[#34D399]">Res {entry.resonanceLevel}/4</span>
                          <span className="text-[#C88FB8]">Clr {entry.clarityLevel}/4</span>
                        </div>
                      </div>
                      {entry.note && (
                        <p className="text-sm text-[#E2D6F0] leading-relaxed whitespace-pre-wrap">
                          {entry.note}
                        </p>
                      )}
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>
        )}

        {/* ==================== TAB 5: MY FIELD (SOCIAL PROFILE + 9 FIELDS + 4-ZODIAC) ==================== */}
        {tab === 'my-field' && (
          <div className="p-4 sm:p-5 max-w-5xl mx-auto space-y-5 pb-8">
            {!profile ? (
              <div className="p-6 rounded-2xl bg-[#150F24] border border-[#2C1F45] text-sm text-[#B5A0CB]">
                Configure your personal birth chart in Settings to view your Resonance profile, 9 Consciousness Fields, and Four-Zodiac astrology.
              </div>
            ) : (
              <>
                {/* Social Profile Hero Card */}
                <div className="p-5 rounded-2xl bg-gradient-to-br from-[#1C1232] via-[#150E26] to-[#110B1E] border border-[#3E2A66] space-y-4">
                  <div className="flex items-center gap-4">
                    <div
                      className={`w-16 h-16 rounded-full bg-gradient-to-br ${avatarGradientForType(
                        profile.humanDesign.type
                      )} flex items-center justify-center text-xl font-bold text-white shrink-0`}
                    >
                      {avatarInitials(profile.name)}
                    </div>
                    <div className="min-w-0">
                      <h3 className="text-xl font-bold text-[#F7F1FC] truncate">{profile.name}</h3>
                      <p className="text-sm text-[#C88FB8]">
                        {profile.humanDesign.type} · Profile {profile.humanDesign.profile}
                      </p>
                      <p className="text-xs text-[#A992C2] mt-0.5">
                        {profile.humanDesign.authority} Authority · {Math.round(profile.coherence * 100)}% Field Coherence
                      </p>
                    </div>
                  </div>
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                    <button
                      type="button"
                      onClick={onOpenBodyGraph}
                      className="min-h-[44px] px-3.5 py-2 rounded-xl bg-[#271842] border border-[#493072] text-sm font-semibold text-[#EFE5FA]"
                    >
                      Open BodyGraph
                    </button>
                    <button
                      type="button"
                      onClick={() => setShowAddPeerSheet(true)}
                      className="min-h-[44px] px-3.5 py-2 rounded-xl bg-[#7B2CBF] text-sm font-semibold text-white"
                    >
                      Compare a Chart
                    </button>
                    <button
                      type="button"
                      onClick={() => onOpenSettings('availability')}
                      className="col-span-2 sm:col-span-1 min-h-[44px] px-3.5 py-2 rounded-xl bg-[#161026] border border-[#332450] text-sm font-medium text-[#C8B4DC]"
                    >
                      Engine Settings
                    </button>
                  </div>
                </div>

                {/* Sub-switcher: Personal Reading · 9 Consciousness Fields · Four-Zodiac Astrology */}
                <div className="grid grid-cols-3 gap-1.5 p-1 rounded-xl bg-[#150F24] border border-[#2E2147]">
                  <button
                    type="button"
                    onClick={() => setFieldSubTab('reading')}
                    className={`min-h-[42px] rounded-lg text-xs sm:text-sm font-semibold transition-colors ${
                      fieldSubTab === 'reading' ? 'bg-[#7B2CBF] text-white' : 'text-[#B5A0CB]'
                    }`}
                  >
                    My Reading
                  </button>
                  <button
                    type="button"
                    onClick={() => setFieldSubTab('fields')}
                    className={`min-h-[42px] rounded-lg text-xs sm:text-sm font-semibold transition-colors ${
                      fieldSubTab === 'fields' ? 'bg-[#7B2CBF] text-white' : 'text-[#B5A0CB]'
                    }`}
                  >
                    9 Fields
                  </button>
                  <button
                    type="button"
                    onClick={() => setFieldSubTab('astrology')}
                    className={`min-h-[42px] rounded-lg text-xs sm:text-sm font-semibold transition-colors ${
                      fieldSubTab === 'astrology' ? 'bg-[#7B2CBF] text-white' : 'text-[#B5A0CB]'
                    }`}
                  >
                    4-Zodiac
                  </button>
                </div>

                {fieldSubTab === 'reading' ? (
                  (() => {
                    const reading = buildPersonalStructuralReading(profile);
                    return (
                      <div className="space-y-5">
                        {/* Complete English Structural Reading */}
                        <article className="p-5 rounded-2xl bg-[#161026] border border-[#3B2860] space-y-3">
                          <div className="text-xs font-semibold uppercase tracking-wider text-[#C88FB8]">
                            Personal Human Design Structural Reading
                          </div>
                          <h4 className="font-serif text-xl sm:text-2xl font-semibold text-[#F7F1FC]">
                            {reading.headline}
                          </h4>
                          {reading.paragraphs.map((p, idx) => (
                            <p key={idx} className="text-sm text-[#E2D6F2] leading-relaxed">
                              {p}
                            </p>
                          ))}
                        </article>

                        {/* Strategy, Authority, Profile & Success Conditions */}
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                          <div className="p-4 sm:p-5 rounded-2xl bg-[#161026] border border-[#2F2248] space-y-2.5">
                            <h4 className="text-sm font-bold text-[#E0AAFF]">
                              How to Position Yourself for {reading.typeGuide.signature}
                            </h4>
                            <p className="text-xs text-[#CBBCE0] leading-relaxed">
                              <strong className="text-[#F7F1FC]">Daily Conditions:</strong>{' '}
                              {reading.typeGuide.dailyConditions}
                            </p>
                            <p className="text-xs text-[#CBBCE0] leading-relaxed">
                              <strong className="text-[#E8A4BD]">Deconditioning Cue ({reading.typeGuide.notSelf}):</strong>{' '}
                              {reading.typeGuide.deconditioningCue}
                            </p>
                          </div>

                          <div className="p-4 sm:p-5 rounded-2xl bg-[#161026] border border-[#2F2248] space-y-2.5">
                            <h4 className="text-sm font-bold text-[#6EE7B7]">
                              {reading.authorityGuide.authority} &amp; Profile {profile.humanDesign.profile}
                            </h4>
                            <p className="text-xs text-[#CBBCE0] leading-relaxed">
                              <strong className="text-[#F7F1FC]">Decision Practice:</strong>{' '}
                              {reading.authorityGuide.practice}
                            </p>
                            {reading.profileGuide && (
                              <p className="text-xs text-[#CBBCE0] leading-relaxed">
                                <strong className="text-[#E0AAFF]">{reading.profileGuide.archetype}:</strong>{' '}
                                {reading.profileGuide.summary} {reading.profileGuide.growthPath}
                              </p>
                            )}
                          </div>
                        </div>

                        {/* Defined Channel Emergent Capabilities */}
                        {reading.channelCards.length > 0 && (
                          <div className="space-y-2.5">
                            <h4 className="text-sm font-bold text-[#F5EEFC]">
                              Your Defined Channels &amp; Emergent Capabilities ({reading.channelCards.length})
                            </h4>
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                              {reading.channelCards.map((ch) => (
                                <div
                                  key={ch.gates}
                                  className="p-4 rounded-2xl bg-[#150F24] border border-[#342454] space-y-1.5"
                                >
                                  <div className="flex items-center justify-between gap-2">
                                    <span className="text-sm font-bold text-[#F7F1FC]">
                                      Channel {ch.gates} · {ch.name}
                                    </span>
                                    <span className="text-[11px] text-[#34D399] font-medium">
                                      {ch.capability}
                                    </span>
                                  </div>
                                  <p className="text-xs text-[#D5C6EA] leading-relaxed">{ch.description}</p>
                                </div>
                              ))}
                            </div>
                          </div>
                        )}

                        {/* Defined Center Gifts vs Undefined Center Wisdom */}
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                          <div className="space-y-2.5">
                            <h4 className="text-sm font-bold text-[#34D399]">
                              Defined Centers — Your Consistent Strengths ({reading.definedCenterCards.length})
                            </h4>
                            {reading.definedCenterCards.map((c) => (
                              <div
                                key={c.center}
                                className="p-3.5 rounded-xl bg-[#112420]/70 border border-[#245346] space-y-1 text-xs"
                              >
                                <div className="font-bold text-[#E6FAF2]">
                                  {c.center} · <span className="font-normal text-[#A7F3D0]">{c.domain}</span>
                                </div>
                                <p className="text-[#D4ECE3] leading-relaxed">{c.definedGift}</p>
                              </div>
                            ))}
                          </div>

                          <div className="space-y-2.5">
                            <h4 className="text-sm font-bold text-[#E0AAFF]">
                              Undefined Centers — Your Wisdom &amp; Deconditioning ({reading.undefinedCenterCards.length})
                            </h4>
                            {reading.undefinedCenterCards.map((c) => (
                              <div
                                key={c.center}
                                className="p-3.5 rounded-xl bg-[#181129] border border-[#38275A] space-y-1 text-xs"
                              >
                                <div className="font-bold text-[#F5EEFC]">
                                  {c.center} · <span className="font-normal text-[#C88FB8]">{c.domain}</span>
                                </div>
                                <p className="text-[#D5C6EA] leading-relaxed">{c.undefinedLesson}</p>
                              </div>
                            ))}
                          </div>
                        </div>
                      </div>
                    );
                  })()
                ) : fieldSubTab === 'fields' ? (
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
                    {fieldsList.map((f) => {
                      const desc = CONSCIOUSNESS_FIELD_DESCRIPTIONS[f.field];
                      return (
                        <div
                          key={f.field}
                          className="p-4 rounded-2xl bg-[#161026] border border-[#2E2147] space-y-2.5"
                        >
                          <div className="flex items-start justify-between gap-2">
                            <div>
                              <h4 className="text-base font-bold text-[#F6EFFC]">{f.field}</h4>
                              <p className="text-xs text-[#C88FB8]">{f.sourcePlanet} · {f.method}</p>
                            </div>
                            <span className="text-xs font-mono text-[#34D399] tabular-nums">
                              {f.resonanceFreq.toFixed(1)} Hz
                            </span>
                          </div>
                          {desc && (
                            <p className="text-xs text-[#D5C6EA] leading-relaxed">
                              {desc.role} <span className="text-[#A992C2]">{desc.guidance}</span>
                            </p>
                          )}
                          <WaveformSparkline values={f.waveform} />
                          <div className="flex items-center justify-between text-xs text-[#C8B4DC] pt-1.5 border-t border-[#291D3F]">
                            <span>
                              Gate <strong className="text-[#F7F1FC]">{f.primary.gate}.{f.primary.line}</strong> ({f.primary.keyword})
                            </span>
                            <span className="font-mono text-[#A592BA]">
                              C{f.primary.color}·T{f.primary.tone}·B{f.primary.base}
                            </span>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                ) : (
                  <div className="space-y-4">
                    <div className="grid grid-cols-4 gap-1.5 bg-[#150F24] p-1 rounded-xl border border-[#2E2147]">
                      {(['tropical', 'sidereal', 'draconic', 'heliocentric'] as const).map((sys) => (
                        <button
                          key={sys}
                          type="button"
                          onClick={() => setAstroSystem(sys)}
                          className={`min-h-[40px] rounded-lg text-xs font-semibold capitalize transition-colors ${
                            astroSystem === sys ? 'bg-[#7B2CBF] text-white' : 'text-[#B5A0CB]'
                          }`}
                        >
                          {sys === 'heliocentric' ? 'Helio' : sys}
                        </button>
                      ))}
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                      {(astroSystem === 'heliocentric'
                        ? profile.astrology.heliocentric?.positions ?? []
                        : profile.astrology[astroSystem].positions
                      ).map((pos) => (
                        <div
                          key={pos.planet}
                          className="p-4 rounded-2xl bg-[#161026] border border-[#2E2147] flex items-center justify-between"
                        >
                          <div>
                            <p className="text-sm font-bold text-[#F6EFFC]">{pos.planet}</p>
                            <p className="text-xs text-[#C88FB8]">{pos.sign}</p>
                          </div>
                          <div className="text-right font-mono tabular-nums">
                            <p className="text-sm font-semibold text-[#E8D8FA]">{pos.degree.toFixed(2)}°</p>
                            <p className="text-xs text-[#9480AD]">{pos.longitude.toFixed(1)}°</p>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </>
            )}
          </div>
        )}
      </div>

      {/* Bottom Sheet Modal: Add / Compare a Real Peer Birth Chart */}
      {showAddPeerSheet && (
        <div
          onClick={() => setShowAddPeerSheet(false)}
          className="absolute inset-0 z-50 bg-[#07050C]/80 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4"
        >
          <form
            onClick={(e) => e.stopPropagation()}
            onSubmit={handleRegisterPeer}
            className="w-full sm:max-w-lg max-h-[88dvh] overflow-y-auto rounded-t-3xl sm:rounded-2xl bg-[#161026] border-t sm:border border-[#563A87] p-5 pb-safe space-y-4 shadow-2xl"
          >
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Compass className="w-5 h-5 text-[#C084FC]" />
                <h3 className="text-base font-bold text-[#F7F1FC]">Add &amp; Compare Birth Chart</h3>
              </div>
              <button
                type="button"
                onClick={() => setShowAddPeerSheet(false)}
                className="min-w-[40px] min-h-[40px] rounded-full bg-[#24183D] flex items-center justify-center text-[#DFC8F7]"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <p className="text-sm text-[#B5A0CB] leading-relaxed">
              Computes a real 26-position BodyGraph and 9 Consciousness Fields, then adds them to your Resonance Circle for Harmony &amp; Resonance matching.
            </p>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <label className="space-y-1 text-xs">
                <span className="text-[#C8B4DC] font-medium">Name</span>
                <input
                  type="text"
                  required
                  value={peerName}
                  onChange={(e) => setPeerName(e.target.value)}
                  placeholder="Collaborator name"
                  className="w-full min-h-[44px] px-3.5 py-2 rounded-xl bg-[#0F0A1A] border border-[#31224D] text-sm text-[#F4EEFA]"
                />
              </label>
              <label className="space-y-1 text-xs">
                <span className="text-[#C8B4DC] font-medium">Birthplace</span>
                <input
                  type="text"
                  value={peerPlace}
                  onChange={(e) => setPeerPlace(e.target.value)}
                  placeholder="City, Country"
                  className="w-full min-h-[44px] px-3.5 py-2 rounded-xl bg-[#0F0A1A] border border-[#31224D] text-sm text-[#F4EEFA]"
                />
              </label>
              <label className="space-y-1 text-xs">
                <span className="text-[#C8B4DC] font-medium">Birth Date</span>
                <input
                  type="date"
                  required
                  value={peerDate}
                  onChange={(e) => setPeerDate(e.target.value)}
                  className="w-full min-h-[44px] px-3.5 py-2 rounded-xl bg-[#0F0A1A] border border-[#31224D] text-sm text-[#F4EEFA]"
                />
              </label>
              <label className="space-y-1 text-xs">
                <span className="text-[#C8B4DC] font-medium">Exact Birth Time</span>
                <input
                  type="time"
                  required
                  value={peerTime}
                  onChange={(e) => setPeerTime(e.target.value)}
                  className="w-full min-h-[44px] px-3.5 py-2 rounded-xl bg-[#0F0A1A] border border-[#31224D] text-sm text-[#F4EEFA]"
                />
              </label>
              <label className="space-y-1 text-xs">
                <span className="text-[#C8B4DC] font-medium">UTC Offset (hrs)</span>
                <input
                  type="number"
                  step="0.5"
                  value={peerTzOffset}
                  onChange={(e) => setPeerTzOffset(e.target.value)}
                  className="w-full min-h-[44px] px-3.5 py-2 rounded-xl bg-[#0F0A1A] border border-[#31224D] text-sm text-[#F4EEFA]"
                />
              </label>
              <div className="grid grid-cols-2 gap-2">
                <label className="space-y-1 text-xs">
                  <span className="text-[#C8B4DC] font-medium">Lat</span>
                  <input
                    type="number"
                    step="0.01"
                    value={peerLat}
                    onChange={(e) => setPeerLat(e.target.value)}
                    className="w-full min-h-[44px] px-3 py-2 rounded-xl bg-[#0F0A1A] border border-[#31224D] text-sm text-[#F4EEFA]"
                  />
                </label>
                <label className="space-y-1 text-xs">
                  <span className="text-[#C8B4DC] font-medium">Lon</span>
                  <input
                    type="number"
                    step="0.01"
                    value={peerLon}
                    onChange={(e) => setPeerLon(e.target.value)}
                    className="w-full min-h-[44px] px-3 py-2 rounded-xl bg-[#0F0A1A] border border-[#31224D] text-sm text-[#F4EEFA]"
                  />
                </label>
              </div>
            </div>

            {peerMessage && (
              <div className="p-3.5 rounded-xl bg-[#152B25] border border-[#2C6151] text-sm text-[#6EE7B7] flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 shrink-0" />
                <span>{peerMessage}</span>
              </div>
            )}

            <button
              type="submit"
              disabled={registeringPeer}
              className="w-full min-h-[48px] inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl text-sm font-semibold bg-[#7B2CBF] hover:bg-[#9333EA] disabled:opacity-50 text-white"
            >
              <Sparkles className="w-4 h-4" />
              {registeringPeer ? 'Calculating Chart...' : 'Add to Resonance Circle'}
            </button>
          </form>
        </div>
      )}
    </div>
  );
}
