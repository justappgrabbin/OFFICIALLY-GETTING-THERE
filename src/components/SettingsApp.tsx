import React, { useCallback, useEffect, useState } from 'react';
import {
  Activity,
  BookOpen,
  CalendarClock,
  CheckCircle2,
  Cpu,
  HardDrive,
  LayoutGrid,
  LogOut,
  Monitor,
  Shield,
  Sparkles,
  Trash2,
  User as UserIcon,
  Wrench,
  Gamepad2,
  FolderInput,
  Inbox,
} from 'lucide-react';
import type { User } from 'firebase/auth';
import type {
  BirthConfiguration,
  CalculationAuditItem,
  EvaluatedAppAvailability,
  HostInterfaceView,
  HostSettings,
  PersonalResonanceProfile,
} from '../types/automind.ts';
import { authFetch } from '../lib/firebase.ts';
import { GoogleSignInButton } from './DriveVaultApp.tsx';
import { AssemblerStudioApp } from './AssemblerStudioApp.tsx';
import { FileIngestorApp } from './NativeRuntimeApps.tsx';
import { HardwareVmTab } from './donor/HardwareVmTab.tsx';
import { DeliveriesPanel } from './DeliveriesPanel.tsx';

export type SettingsSection =
  | 'interface'
  | 'profile'
  | 'google'
  | 'availability'
  | 'privacy'
  | 'diagnostics'
  | 'assembler'
  | 'ingestor'
  | 'deliveries'
  | 'hardware';

interface SettingsAppProps {
  initialSection?: SettingsSection;
  user: User | null;
  accessToken: string | null;
  settings: HostSettings;
  profile: PersonalResonanceProfile | null;
  appsAvailability: EvaluatedAppAvailability[];
  calculationAudit?: CalculationAuditItem[];
  onUpdateSettings: (patch: Partial<HostSettings>) => Promise<void>;
  onSaveBirthProfile: (config: Omit<BirthConfiguration, 'userId'>) => Promise<void>;
  onClearPersonalData: () => Promise<void>;
  onSignIn: () => Promise<void>;
  onSignOut: () => Promise<void>;
}

const CITY_PRESETS = [
  { label: 'New York, USA', tz: 'America/New_York', offset: -5, lat: 40.71, lon: -74.01 },
  { label: 'Chicago, USA', tz: 'America/Chicago', offset: -6, lat: 41.88, lon: -87.63 },
  { label: 'Los Angeles, USA', tz: 'America/Los_Angeles', offset: -8, lat: 34.05, lon: -118.24 },
  { label: 'London, UK', tz: 'Europe/London', offset: 0, lat: 51.51, lon: -0.13 },
  { label: 'Nairobi, Kenya', tz: 'Africa/Nairobi', offset: 3, lat: -1.29, lon: 36.82 },
  { label: 'Tokyo, Japan', tz: 'Asia/Tokyo', offset: 9, lat: 35.68, lon: 139.69 },
];

export function SettingsApp({
  initialSection = 'interface',
  user,
  accessToken,
  settings,
  profile,
  appsAvailability,
  calculationAudit = [],
  onUpdateSettings,
  onSaveBirthProfile,
  onClearPersonalData,
  onSignIn,
  onSignOut,
}: SettingsAppProps) {
  const [section, setSection] = useState<SettingsSection>(initialSection);

  useEffect(() => {
    setSection(initialSection);
  }, [initialSection]);

  // Birth chart configuration state
  const [name, setName] = useState(profile?.name ?? user?.displayName ?? '');
  const [birthDate, setBirthDate] = useState(profile?.birthData.date ?? '');
  const [birthTime, setBirthTime] = useState(profile?.birthData.time ?? '');
  const [birthplace, setBirthplace] = useState(profile?.birthData.birthplace ?? '');
  const [timezone, setTimezone] = useState(profile?.birthData.timezone ?? 'UTC');
  const [timezoneOffset, setTimezoneOffset] = useState(String(profile?.birthData.timezoneOffset ?? 0));
  const [lat, setLat] = useState(String(profile?.birthData.lat ?? 0));
  const [lon, setLon] = useState(String(profile?.birthData.lon ?? 0));
  const [savingProfile, setSavingProfile] = useState(false);
  const [profileSavedToast, setProfileSavedToast] = useState<string | null>(null);
  const [confirmClearOpen, setConfirmClearOpen] = useState(false);

  useEffect(() => {
    if (profile) {
      setName(profile.name);
      setBirthDate(profile.birthData.date);
      setBirthTime(profile.birthData.time);
      setBirthplace(profile.birthData.birthplace);
      setTimezone(profile.birthData.timezone);
      setTimezoneOffset(String(profile.birthData.timezoneOffset));
      setLat(String(profile.birthData.lat));
      setLon(String(profile.birthData.lon));
    }
  }, [profile]);

  // Advanced → System Diagnostics state (strictly isolated to this section)
  const [diagMemory, setDiagMemory] = useState<Record<string, unknown> | null>(null);
  const [diagResidents, setDiagResidents] = useState<Array<Record<string, unknown>>>([]);
  const [diagMathReport, setDiagMathReport] = useState<Record<string, unknown> | null>(null);
  const [diagAcceptance, setDiagAcceptance] = useState<Record<string, unknown> | null>(null);
  const [diagAudit, setDiagAudit] = useState<Record<string, unknown> | null>(null);
  const [diagMaintenance, setDiagMaintenance] = useState<Record<string, unknown> | null>(null);
  const [runningDiag, setRunningDiag] = useState<string | null>(null);

  const loadDiagnostics = useCallback(async () => {
    const [memRes, resRes, audRes, maintRes] = await Promise.all([
      authFetch('/api/runtime/memory'),
      authFetch('/api/runtime/residents'),
      authFetch('/api/runtime/audit'),
      authFetch('/api/runtime/maintenance/observe'),
    ]);
    if (memRes.ok) setDiagMemory((await memRes.json()) as Record<string, unknown>);
    if (resRes.ok) {
      const data = (await resRes.json()) as { residents?: Array<Record<string, unknown>> };
      setDiagResidents(data.residents ?? []);
    }
    if (audRes.ok) setDiagAudit((await audRes.json()) as Record<string, unknown>);
    if (maintRes.ok) setDiagMaintenance((await maintRes.json()) as Record<string, unknown>);
  }, []);

  useEffect(() => {
    if (section === 'diagnostics') {
      void loadDiagnostics();
    }
  }, [section, loadDiagnostics]);

  const handleRunMathVerify = async () => {
    setRunningDiag('math');
    try {
      const res = await authFetch('/api/runtime/math-verify', { method: 'POST' });
      if (res.ok) setDiagMathReport((await res.json()) as Record<string, unknown>);
    } finally {
      setRunningDiag(null);
    }
  };

  const handleRunAcceptance = async () => {
    setRunningDiag('acceptance');
    try {
      const res = await authFetch('/api/runtime/verify-acceptance', { method: 'POST' });
      if (res.ok) setDiagAcceptance((await res.json()) as Record<string, unknown>);
    } finally {
      setRunningDiag(null);
    }
  };

  const handleRunMaintenance = async () => {
    setRunningDiag('maintenance');
    try {
      const res = await authFetch('/api/runtime/maintenance/run', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ userId: user?.uid ?? 'local-user' }),
      });
      if (res.ok) {
        const data = (await res.json()) as Record<string, unknown>;
        setDiagMaintenance(data);
      }
    } finally {
      setRunningDiag(null);
    }
  };

  const handleBirthSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!birthDate || !birthTime) return;
    setSavingProfile(true);
    setProfileSavedToast(null);
    try {
      await onSaveBirthProfile({
        name: name.trim() || user?.displayName || 'Personal Profile',
        date: birthDate,
        time: birthTime,
        birthplace: birthplace.trim() || 'Unspecified',
        timezone: timezone.trim() || 'UTC',
        timezoneOffset: Number(timezoneOffset) || 0,
        lat: Number(lat) || 0,
        lon: Number(lon) || 0,
      });
      setProfileSavedToast('Personal birth chart recalculated and synced across OS, BodyGraph, Notebook, and Resonance Availability.');
    } finally {
      setSavingProfile(false);
    }
  };

  const applyCityPreset = (city: (typeof CITY_PRESETS)[number]) => {
    setBirthplace(city.label);
    setTimezone(city.tz);
    setTimezoneOffset(String(city.offset));
    setLat(String(city.lat));
    setLon(String(city.lon));
  };

  const interfaceOptions: Array<{
    id: HostInterfaceView;
    title: string;
    subtitle: string;
    description: string;
    icon: typeof Monitor;
  }> = [
    {
      id: 'os',
      title: 'OS',
      subtitle: 'Default Desktop Experience',
      description:
        'A smart operating-system desktop with recognizable application icons, accessible dock, system clock, search launcher, and window management.',
      icon: LayoutGrid,
    },
    {
      id: 'notebook',
      title: 'Notebook',
      subtitle: 'Interactive Science Lab & Notebook',
      description:
        'A tactile ruled laboratory notebook with pages, section tabs, editable persistent entries, positional diagrams, and Consciousness Lab experiments.',
      icon: BookOpen,
    },
    {
      id: 'bodygraph',
      title: 'BodyGraph',
      subtitle: 'Interactive Human Design Graph',
      description:
        'The nine geometrically arranged centers, 64 Gates, 36 channels, and Personality/Design planetary activations directly interactive on screen.',
      icon: Sparkles,
    },
    {
      id: 'gaming',
      title: 'Gaming Computer',
      subtitle: 'Always-On Indiverse World',
      description:
        'The Indiverse generative world runs the whole time with your twin agent, and every installed app opens on top of it.',
      icon: Gamepad2,
    },
  ];

  const navItems: Array<{ id: SettingsSection; label: string; icon: typeof Monitor }> = [
    { id: 'interface', label: 'Interface', icon: Monitor },
    { id: 'assembler', label: 'Assembler', icon: Cpu },
    { id: 'ingestor', label: 'Ingestor', icon: FolderInput },
    { id: 'deliveries', label: 'Drop-off & Deliveries', icon: Inbox },
    { id: 'hardware', label: 'Hardware VM', icon: HardDrive },
    { id: 'profile', label: 'Personal Profile & Birth Chart', icon: UserIcon },
    { id: 'google', label: 'Google Account & Drive', icon: HardDrive },
    { id: 'availability', label: 'Availability & Resonance', icon: CalendarClock },
    { id: 'privacy', label: 'Privacy & Data', icon: Shield },
    { id: 'diagnostics', label: 'Advanced · System Diagnostics', icon: Wrench },
  ];

  return (
    <div className="flex flex-col md:flex-row h-full min-h-0 bg-[#0E0A17] text-[#F4EEFA] overflow-hidden">
      {/* Sidebar / Phone Horizontal Section Strip */}
      <aside className="md:w-64 shrink-0 border-b md:border-b-0 md:border-r border-[#2B1F44] bg-[#130D20] p-2.5 md:p-3 flex md:flex-col gap-1.5 overflow-x-auto no-scrollbar">
        <div className="hidden md:block px-3 py-2 mb-1">
          <h2 className="text-sm font-semibold text-[#F7F1FC]">AutoMind Settings</h2>
          <p className="text-xs text-[#9E8AB5]">Same computer · Shared state</p>
        </div>
        {navItems.map(({ id, label, icon: Icon }) => (
          <button
            key={id}
            type="button"
            onClick={() => setSection(id)}
            className={`min-h-[42px] flex items-center gap-2.5 px-3.5 md:px-3 py-2 rounded-xl md:rounded-lg text-sm md:text-xs font-semibold whitespace-nowrap text-left transition-colors shrink-0 ${
              section === id
                ? 'bg-[#281A44] text-[#F7F1FC] border border-[#523785]'
                : 'text-[#B5A0CB] hover:bg-[#1B132D] hover:text-[#F4EEFA] border border-transparent'
            }`}
          >
            <Icon className="w-4 h-4 shrink-0 text-[#C084FC]" />
            <span>{label}</span>
          </button>
        ))}
      </aside>

      {/* Computer setup: the pieces that make the computer smart (full-height, outside the interfaces) */}
      {section === 'assembler' && (
        <div className="flex-1 min-h-0">
          <AssemblerStudioApp />
        </div>
      )}
      {section === 'ingestor' && (
        <div className="flex-1 min-h-0 overflow-y-auto">
          <FileIngestorApp />
        </div>
      )}
      {section === 'deliveries' && (
        <div className="flex-1 min-h-0">
          <DeliveriesPanel />
        </div>
      )}
      {section === 'hardware' && (
        <div className="flex-1 min-h-0 overflow-y-auto">
          <HardwareVmTab
            accentColor="#C084FC"
            onExitToHome={() => setSection('interface')}
            onCloneQemuWasm={async () => {
              await authFetch('/api/terminal/exec', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                  command: 'git clone --depth 1 https://github.com/ktock/qemu-wasm.git /workspace/qemu-wasm',
                }),
              });
            }}
          />
        </div>
      )}

      {/* Main Content */}
      <div className={`${section === 'assembler' || section === 'ingestor' || section === 'deliveries' || section === 'hardware' ? 'hidden' : ''} flex-1 min-h-0 overflow-y-auto p-4 sm:p-5 md:p-7 space-y-6`}>
        {section === 'interface' && (
          <div className="max-w-3xl space-y-5">
            <div>
              <h3 className="text-lg font-semibold text-[#F7F1FC]">Interface Experience</h3>
              <p className="text-xs text-[#B5A0CB] mt-1">
                Choose how AutoMind presents itself. All four interfaces are presentations of the exact same computer — your identity, birth chart, applications, permissions, and active work remain completely preserved.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {interfaceOptions.map((opt) => {
                const Icon = opt.icon;
                const active = settings.activeInterfaceView === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => void onUpdateSettings({ activeInterfaceView: opt.id })}
                    className={`p-5 rounded-2xl border text-left flex flex-col justify-between gap-4 transition-all ${
                      active
                        ? 'bg-[#211538] border-[#34D399] ring-1 ring-[#34D399]/50'
                        : 'bg-[#150F24] border-[#2E2147] hover:border-[#553B85]'
                    }`}
                  >
                    <div className="space-y-3">
                      <div className="flex items-center justify-between">
                        <div className="w-10 h-10 rounded-xl bg-[#2B1C47] border border-[#493275] flex items-center justify-center">
                          <Icon className="w-5 h-5 text-[#E0AAFF]" />
                        </div>
                        {active && (
                          <span className="px-2 py-0.5 rounded text-[10px] font-semibold bg-[#12332B] text-[#34D399] border border-[#2C6151]">
                            Active
                          </span>
                        )}
                      </div>
                      <div>
                        <p className="text-base font-semibold text-[#F7F1FC]">{opt.title}</p>
                        <p className="text-[11px] text-[#C88FB8] mt-0.5">{opt.subtitle}</p>
                      </div>
                      <p className="text-xs text-[#B5A0CB] leading-relaxed">{opt.description}</p>
                    </div>
                    <span className="text-xs font-medium text-[#DFC8F7]">
                      {active ? 'Currently selected' : `Switch to ${opt.title}`}
                    </span>
                  </button>
                );
              })}
            </div>

            {/* Consolidated Presentation & System Preferences */}
            <div className="p-5 rounded-2xl bg-[#161026] border border-[#2F2248] space-y-4">
              <div>
                <h4 className="text-sm font-semibold text-[#F7F1FC]">Display, Clock &amp; Ephemeris Preferences</h4>
                <p className="text-xs text-[#AD98C4] mt-0.5">
                  Consolidated presentation settings shared across OS, Notebook, BodyGraph, and Resonance Network.
                </p>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-[#2A1E40]">
                <div>
                  <p className="text-xs font-medium text-[#F6EFFC]">Default Zodiac Frame</p>
                  <p className="text-[11px] text-[#A592BA]">Used by the Positional Clock, BodyGraph, and Resonance Network</p>
                </div>
                <div className="flex items-center gap-1 bg-[#0F0A1A] p-1 rounded-lg border border-[#2E2147]">
                  {(['tropical', 'sidereal', 'draconic', 'heliocentric'] as const).map((z) => (
                    <button
                      key={z}
                      type="button"
                      onClick={() => void onUpdateSettings({ defaultZodiac: z })}
                      className={`px-2.5 py-1 rounded text-xs capitalize ${
                        (settings.defaultZodiac ?? 'tropical') === z
                          ? 'bg-[#7B2CBF] text-white'
                          : 'text-[#A592BA] hover:text-white'
                      }`}
                    >
                      {z === 'heliocentric' ? 'Heliocentric' : z}
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-[#2A1E40]">
                <div>
                  <p className="text-xs font-medium text-[#F6EFFC]">Top Bar Positional Clock</p>
                  <p className="text-[11px] text-[#A592BA]">Show live 64-Gate Mandala dial or compact time indicator</p>
                </div>
                <div className="flex items-center gap-1 bg-[#0F0A1A] p-1 rounded-lg border border-[#2E2147]">
                  {([
                    { id: 'mandala', label: 'Positional Mandala' },
                    { id: 'compact', label: 'Compact' },
                  ] as const).map((c) => (
                    <button
                      key={c.id}
                      type="button"
                      onClick={() => void onUpdateSettings({ clockStyle: c.id })}
                      className={`px-2.5 py-1 rounded text-xs ${
                        (settings.clockStyle ?? 'mandala') === c.id
                          ? 'bg-[#7B2CBF] text-white'
                          : 'text-[#A592BA] hover:text-white'
                      }`}
                    >
                      {c.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-[#2A1E40]">
                <div>
                  <p className="text-xs font-medium text-[#F6EFFC]">Desktop Icon Grid</p>
                  <p className="text-[11px] text-[#A592BA]">Toggle desktop icons while keeping the Launcher and Dock accessible</p>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    void onUpdateSettings({ showDesktopIcons: !(settings.showDesktopIcons !== false) })
                  }
                  className={`px-3 py-1 rounded-lg text-xs border ${
                    settings.showDesktopIcons !== false
                      ? 'bg-[#12332B] border-[#34D399] text-[#34D399]'
                      : 'bg-[#26193E] border-[#4B3573] text-[#DFC8F7]'
                  }`}
                >
                  {settings.showDesktopIcons !== false ? 'Visible' : 'Clean Wallpaper'}
                </button>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-[#2A1E40]">
                <div>
                  <p className="text-xs font-medium text-[#F6EFFC]">Need-Driven Autonomous Maintenance</p>
                  <p className="text-[11px] text-[#A592BA]">Observes memory &amp; module health and intervenes only when needed</p>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    void onUpdateSettings({
                      autonomousMaintenanceEnabled: !(settings.autonomousMaintenanceEnabled !== false),
                    })
                  }
                  className={`px-3 py-1 rounded-lg text-xs border ${
                    settings.autonomousMaintenanceEnabled !== false
                      ? 'bg-[#12332B] border-[#34D399] text-[#34D399]'
                      : 'bg-[#26193E] border-[#4B3573] text-[#DFC8F7]'
                  }`}
                >
                  {settings.autonomousMaintenanceEnabled !== false ? 'Bounded Auto' : 'Manual Only'}
                </button>
              </div>
            </div>
          </div>
        )}

        {section === 'profile' && (
          <div className="max-w-2xl space-y-5">
            <div>
              <h3 className="text-lg font-semibold text-[#F7F1FC]">Personal Profile &amp; Birth Chart</h3>
              <p className="text-xs text-[#B5A0CB] mt-1">
                Your birth date, exact birth time, birthplace, and timezone initialize your personal 26-position chart through the original Resonance Network engines. Personal configuration is stored separately for each user.
              </p>
            </div>

            <form
              onSubmit={handleBirthSubmit}
              className="p-5 rounded-2xl bg-[#161026] border border-[#2F2248] space-y-4"
            >
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <label className="space-y-1 text-xs">
                  <span className="text-[#DFC8F7]">Display Name</span>
                  <input
                    type="text"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Your name"
                    className="w-full px-3 py-2 rounded-lg bg-[#0F0A1A] border border-[#31224D] text-[#F4EEFA]"
                  />
                </label>
                <label className="space-y-1 text-xs">
                  <span className="text-[#DFC8F7]">Birthplace</span>
                  <input
                    type="text"
                    value={birthplace}
                    onChange={(e) => setBirthplace(e.target.value)}
                    placeholder="City, Country"
                    className="w-full px-3 py-2 rounded-lg bg-[#0F0A1A] border border-[#31224D] text-[#F4EEFA]"
                  />
                </label>
                <label className="space-y-1 text-xs">
                  <span className="text-[#DFC8F7]">Birth Date *</span>
                  <input
                    type="date"
                    required
                    value={birthDate}
                    onChange={(e) => setBirthDate(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg bg-[#0F0A1A] border border-[#31224D] text-[#F4EEFA]"
                  />
                </label>
                <label className="space-y-1 text-xs">
                  <span className="text-[#DFC8F7]">Exact Birth Time (24h) *</span>
                  <input
                    type="time"
                    required
                    value={birthTime}
                    onChange={(e) => setBirthTime(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg bg-[#0F0A1A] border border-[#31224D] text-[#F4EEFA]"
                  />
                </label>
                <label className="space-y-1 text-xs">
                  <span className="text-[#DFC8F7]">Timezone Name</span>
                  <input
                    type="text"
                    value={timezone}
                    onChange={(e) => setTimezone(e.target.value)}
                    placeholder="e.g. America/Chicago"
                    className="w-full px-3 py-2 rounded-lg bg-[#0F0A1A] border border-[#31224D] text-[#F4EEFA]"
                  />
                </label>
                <label className="space-y-1 text-xs">
                  <span className="text-[#DFC8F7]">UTC Offset (hours)</span>
                  <input
                    type="number"
                    step="0.5"
                    value={timezoneOffset}
                    onChange={(e) => setTimezoneOffset(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg bg-[#0F0A1A] border border-[#31224D] text-[#F4EEFA]"
                  />
                </label>
                <label className="space-y-1 text-xs">
                  <span className="text-[#DFC8F7]">Latitude</span>
                  <input
                    type="number"
                    step="0.01"
                    value={lat}
                    onChange={(e) => setLat(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg bg-[#0F0A1A] border border-[#31224D] text-[#F4EEFA]"
                  />
                </label>
                <label className="space-y-1 text-xs">
                  <span className="text-[#DFC8F7]">Longitude</span>
                  <input
                    type="number"
                    step="0.01"
                    value={lon}
                    onChange={(e) => setLon(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg bg-[#0F0A1A] border border-[#31224D] text-[#F4EEFA]"
                  />
                </label>
              </div>

              <div className="space-y-1.5">
                <span className="text-[11px] text-[#9E8AB5]">Quick location presets:</span>
                <div className="flex flex-wrap gap-1.5">
                  {CITY_PRESETS.map((city) => (
                    <button
                      key={city.label}
                      type="button"
                      onClick={() => applyCityPreset(city)}
                      className="px-2.5 py-1 rounded-md text-[11px] bg-[#1F1534] hover:bg-[#2C1E4A] text-[#DFC8F7] border border-[#362657]"
                    >
                      {city.label}
                    </button>
                  ))}
                </div>
              </div>

              {profileSavedToast && (
                <div className="p-3 rounded-lg bg-[#122D26] border border-[#2C6151] text-xs text-[#6EE7B7] flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 shrink-0" />
                  <span>{profileSavedToast}</span>
                </div>
              )}

              <button
                type="submit"
                disabled={savingProfile || !birthDate || !birthTime}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-medium bg-[#7B2CBF] hover:bg-[#9333EA] disabled:opacity-50 text-white"
              >
                <Sparkles className="w-3.5 h-3.5" />
                {savingProfile ? 'Calculating Positional Chart...' : 'Save & Calculate Personal Chart'}
              </button>
            </form>

            {profile && (
              <div className="p-4 rounded-xl bg-[#150F24] border border-[#2E2147] grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
                <div>
                  <p className="text-[10px] uppercase text-[#9E8AB5]">Type</p>
                  <p className="font-semibold text-[#F6EFFC] mt-0.5">{profile.humanDesign.type}</p>
                </div>
                <div>
                  <p className="text-[10px] uppercase text-[#9E8AB5]">Profile</p>
                  <p className="font-semibold text-[#C88FB8] mt-0.5">{profile.humanDesign.profile}</p>
                </div>
                <div>
                  <p className="text-[10px] uppercase text-[#9E8AB5]">Authority</p>
                  <p className="font-semibold text-[#F6EFFC] mt-0.5">{profile.humanDesign.authority}</p>
                </div>
                <div>
                  <p className="text-[10px] uppercase text-[#9E8AB5]">Active Gates</p>
                  <p className="font-semibold text-[#34D399] mt-0.5">
                    {profile.humanDesign.activeGates.length} Gates · {profile.humanDesign.channels.length} Channels
                  </p>
                </div>
              </div>
            )}
          </div>
        )}

        {section === 'google' && (
          <div className="max-w-2xl space-y-5">
            <div>
              <h3 className="text-lg font-semibold text-[#F7F1FC]">Google Account &amp; Drive</h3>
              <p className="text-xs text-[#B5A0CB] mt-1">
                Sign in with your Google account to sync personal settings privately across devices and access Google Drive inside AutoMind.
              </p>
            </div>

            <div className="p-5 rounded-2xl bg-[#161026] border border-[#2F2248] space-y-4">
              {user ? (
                <>
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="flex items-center gap-3">
                      {user.photoURL ? (
                        <img
                          src={user.photoURL}
                          alt={user.displayName ?? 'Google Account'}
                          referrerPolicy="no-referrer"
                          className="w-11 h-11 rounded-full border border-[#4B3573]"
                        />
                      ) : (
                        <div className="w-11 h-11 rounded-full bg-[#2A1B47] flex items-center justify-center text-sm font-semibold text-[#E8D5FA]">
                          {(user.displayName ?? user.email ?? 'U')[0].toUpperCase()}
                        </div>
                      )}
                      <div>
                        <p className="text-sm font-semibold text-[#F7F1FC]">{user.displayName ?? 'Google User'}</p>
                        <p className="text-xs text-[#B5A0CB]">{user.email}</p>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => void onSignOut()}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs bg-[#26162A] hover:bg-[#3A1E3D] text-[#F5B8D0] border border-[#5C2B4D]"
                    >
                      <LogOut className="w-3.5 h-3.5" />
                      Sign Out
                    </button>
                  </div>

                  <div className="pt-3 border-t border-[#2A1E40] space-y-2 text-xs">
                    <div className="flex items-center justify-between">
                      <span className="text-[#C8B4DC]">Google Drive Session</span>
                      <span className={accessToken ? 'text-[#34D399] font-medium' : 'text-[#E8B89A]'}>
                        {accessToken ? 'Connected (active session)' : 'Token expired — reconnect below'}
                      </span>
                    </div>
                    <div className="flex items-center justify-between">
                      <span className="text-[#C8B4DC]">Authorized Scope</span>
                      <span className="text-[#9E8AB5] font-mono">drive (full vault access)</span>
                    </div>
                    {!accessToken && (
                      <div className="pt-2">
                        <GoogleSignInButton onClick={() => void onSignIn()} label="Reconnect Google Drive" />
                      </div>
                    )}
                  </div>
                </>
              ) : (
                <div className="space-y-3">
                  <p className="text-xs text-[#C8B4DC] leading-relaxed">
                    No Google account connected. Signing in links your personal AutoMind settings and enables the Google Drive Vault application.
                  </p>
                  <GoogleSignInButton onClick={() => void onSignIn()} />
                </div>
              )}
            </div>
          </div>
        )}

        {section === 'availability' && (
          <div className="max-w-2xl space-y-5">
            <div>
              <h3 className="text-lg font-semibold text-[#F7F1FC]">Application Availability &amp; Resonance</h3>
              <p className="text-xs text-[#B5A0CB] mt-1">
                Control time-gated resonance enforcement and house-system presentation. AutoMind strictly uses 5-Base addressing (Bases 1–5).
              </p>
            </div>

            <div className="p-5 rounded-2xl bg-[#161026] border border-[#2F2248] space-y-4">
              <div className="flex items-center justify-between gap-4">
                <div>
                  <p className="text-sm font-medium text-[#F6EFFC]">Enforce Resonance Time-Gating</p>
                  <p className="text-xs text-[#AD98C4] mt-0.5">
                    When enabled, resonance-gated applications open only during calculated transit-to-natal positional windows enforced on the server.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => void onUpdateSettings({ timeGateEnforced: !settings.timeGateEnforced })}
                  className={`px-3.5 py-1.5 rounded-lg text-xs font-medium border transition-colors ${
                    settings.timeGateEnforced
                      ? 'bg-[#12332B] border-[#34D399] text-[#34D399]'
                      : 'bg-[#26193E] border-[#4B3573] text-[#DFC8F7]'
                  }`}
                >
                  {settings.timeGateEnforced ? 'Enforced' : 'Bypassed'}
                </button>
              </div>

              <div className="pt-4 border-t border-[#2A1E40] flex flex-wrap items-center justify-between gap-4">
                <div>
                  <p className="text-sm font-medium text-[#F6EFFC]">House System Convention</p>
                  <p className="text-xs text-[#AD98C4] mt-0.5">
                    Choose between 12-house or 8-house Generative Address resolution (always strict 5-Base).
                  </p>
                </div>
                <div className="flex items-center gap-1.5 bg-[#0F0A1A] p-1 rounded-lg border border-[#2E2147]">
                  {(['12-house', '8-house'] as const).map((mode) => (
                    <button
                      key={mode}
                      type="button"
                      onClick={() => void onUpdateSettings({ houseSideMode: mode })}
                      className={`px-3 py-1.5 rounded-md text-xs font-medium ${
                        settings.houseSideMode === mode ? 'bg-[#7B2CBF] text-white' : 'text-[#A592BA]'
                      }`}
                    >
                      {mode === '12-house' ? '12 Houses' : '8 Houses'}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <div className="space-y-2">
              <h4 className="text-xs font-semibold uppercase tracking-wider text-[#A592BA]">
                Current Resonance-Gated Status
              </h4>
              <div className="space-y-2">
                {appsAvailability
                  .filter((a) => a.category === 'resonance-gated')
                  .map((app) => (
                    <div
                      key={app.appId}
                      className="p-3.5 rounded-xl bg-[#150F24] border border-[#2C1F45] flex items-center justify-between gap-3 text-xs"
                    >
                      <div>
                        <p className="font-semibold text-[#F6EFFC]">{app.name}</p>
                        <p className="text-[#A592BA] mt-0.5">{app.ruleSummary}</p>
                      </div>
                      <span
                        className={`shrink-0 px-2.5 py-1 rounded-md font-medium ${
                          app.state === 'available-now'
                            ? 'bg-[#12332B] text-[#34D399]'
                            : 'bg-[#25183D] text-[#E8B89A]'
                        }`}
                      >
                        {app.statusLabel}
                      </span>
                    </div>
                  ))}
              </div>
            </div>

            {calculationAudit.length > 0 && (
              <div className="space-y-2.5 pt-2">
                <div>
                  <h4 className="text-xs font-semibold uppercase tracking-wider text-[#C88FB8]">
                    Engine Provenance &amp; Calculation Conventions
                  </h4>
                  <p className="text-xs text-[#A592BA] mt-0.5">
                    Original astronomical, Human Design, and consciousness engines preserved verbatim from source authorities, with experimental derivations clearly labeled.
                  </p>
                </div>
                <div className="space-y-2">
                  {calculationAudit.map((item) => (
                    <div
                      key={item.id}
                      className="p-3.5 rounded-xl bg-[#150F24] border border-[#2C1F45] space-y-1 text-xs"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="font-semibold text-[#F6EFFC]">{item.module}</span>
                        <span className="px-2 py-0.5 rounded text-[10px] font-medium bg-[#25183D] text-[#C88FB8] border border-[#3F2B63]">
                          {item.status}
                        </span>
                      </div>
                      <p className="text-[#E1D5EF]">{item.summary}</p>
                      <p className="text-[#9E8AB5]">{item.note}</p>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}

        {section === 'privacy' && (
          <div className="max-w-2xl space-y-5">
            <div>
              <h3 className="text-lg font-semibold text-[#F7F1FC]">Privacy &amp; Data Management</h3>
              <p className="text-xs text-[#B5A0CB] mt-1">
                Your birth chart and notebook entries are scoped strictly to your user identity. Google Drive access tokens live exclusively in memory and are never persisted to browser storage.
              </p>
            </div>

            <div className="p-5 rounded-2xl bg-[#161026] border border-[#2F2248] space-y-4">
              <div className="space-y-1.5 text-xs text-[#C8B4DC]">
                <p>• Personal birth charts are stored per user (`{user?.uid ?? 'local-user'}`).</p>
                <p>• When signed into Google, your private profile syncs to Firestore under your account owner rule.</p>
                <p>• Closing or minimizing any application preserves resident state cleanly.</p>
              </div>

              <div className="pt-3 border-t border-[#2A1E40]">
                {!confirmClearOpen ? (
                  <button
                    type="button"
                    onClick={() => setConfirmClearOpen(true)}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-medium bg-[#2C1726] hover:bg-[#3F1F35] text-[#F5B8D0] border border-[#612D4E]"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    Reset Personal Birth Chart
                  </button>
                ) : (
                  <div className="p-3.5 rounded-xl bg-[#261422] border border-[#6E3255] space-y-2.5">
                    <p className="text-xs text-[#F5CFE0]">
                      Remove your saved birth chart configuration? Resonance-gated applications will return to &ldquo;Missing birth chart&rdquo; until you configure a chart again.
                    </p>
                    <div className="flex gap-2">
                      <button
                        type="button"
                        onClick={() => setConfirmClearOpen(false)}
                        className="px-3 py-1.5 rounded-lg text-xs bg-[#211635] text-[#DFC8F7]"
                      >
                        Cancel
                      </button>
                      <button
                        type="button"
                        onClick={async () => {
                          await onClearPersonalData();
                          setConfirmClearOpen(false);
                        }}
                        className="px-3 py-1.5 rounded-lg text-xs font-medium bg-[#A82A5C] text-white"
                      >
                        Confirm Reset
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>
        )}

        {section === 'diagnostics' && (
          <div className="max-w-4xl space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h3 className="text-lg font-semibold text-[#F7F1FC]">Advanced · System Diagnostics</h3>
                <p className="text-xs text-[#B5A0CB] mt-1">
                  Native 384 MiB Linux container accounting, resident checkpoints, strict 5-Base mathematical verification, 19-probe runtime suite, and legacy audit records.
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  disabled={runningDiag !== null}
                  onClick={() => void handleRunMathVerify()}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium bg-[#25183E] hover:bg-[#342254] text-[#E8D5FA] border border-[#442F6B]"
                >
                  <Activity className="w-3.5 h-3.5" />
                  {runningDiag === 'math' ? 'Verifying...' : 'Run 4,331-Check Math Suite'}
                </button>
                <button
                  type="button"
                  disabled={runningDiag !== null}
                  onClick={() => void handleRunAcceptance()}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium bg-[#7B2CBF] hover:bg-[#9333EA] text-white"
                >
                  <Cpu className="w-3.5 h-3.5" />
                  {runningDiag === 'acceptance' ? 'Running Probes...' : 'Run 19-Probe Acceptance Suite'}
                </button>
                <button
                  type="button"
                  disabled={runningDiag !== null}
                  onClick={() => void handleRunMaintenance()}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium bg-[#142D26] hover:bg-[#1B3E34] text-[#6EE7B7] border border-[#2C6151]"
                >
                  <Wrench className="w-3.5 h-3.5" />
                  {runningDiag === 'maintenance' ? 'Observing...' : 'Run Bounded Maintenance Check'}
                </button>
              </div>
            </div>

            {diagMaintenance && (
              <div className="p-4 rounded-xl bg-[#140E21] border border-[#2C6151] space-y-2">
                <h4 className="text-xs font-semibold uppercase tracking-wider text-[#34D399]">
                  Need-Driven Autonomous Maintenance &amp; Rollback Observer
                </h4>
                <pre className="text-[11px] font-mono text-[#C7EAE0] overflow-x-auto max-h-60 whitespace-pre-wrap">
                  {JSON.stringify(diagMaintenance, null, 2)}
                </pre>
              </div>
            )}

            {/* Historical Base-6 Read-Only Audit Records */}
            {settings.legacyAuditRecords && settings.legacyAuditRecords.length > 0 && (
              <div className="p-4 rounded-xl bg-[#161026] border border-[#3B2A5A] space-y-2">
                <h4 className="text-xs font-semibold uppercase tracking-wider text-[#C88FB8]">
                  Historical Base-6 Read-Only Audit Records
                </h4>
                {settings.legacyAuditRecords.map((rec, i) => (
                  <div key={i} className="text-xs text-[#C8B4DC] bg-[#100B1C] p-3 rounded-lg border border-[#291D3F]">
                    <p className="font-mono text-[#E8D5FA]">
                      {rec.sourceFile} · {rec.legacyField} = &quot;{rec.legacyValue}&quot;
                    </p>
                    <p className="text-[#A592BA] mt-1">{rec.resolution}</p>
                  </div>
                ))}
              </div>
            )}

            {/* Memory & Residents */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              <div className="p-4 rounded-xl bg-[#140E21] border border-[#2C1F45] space-y-2">
                <h4 className="text-xs font-semibold uppercase tracking-wider text-[#34D399]">
                  384 MiB Linux Container Memory Accounting
                </h4>
                <pre className="text-[11px] font-mono text-[#D5C2EA] overflow-x-auto max-h-60 whitespace-pre-wrap">
                  {diagMemory ? JSON.stringify(diagMemory, null, 2) : 'Loading telemetry...'}
                </pre>
              </div>
              <div className="p-4 rounded-xl bg-[#140E21] border border-[#2C1F45] space-y-2">
                <h4 className="text-xs font-semibold uppercase tracking-wider text-[#C084FC]">
                  Resident Lifecycle Checkpoints ({diagResidents.length})
                </h4>
                <pre className="text-[11px] font-mono text-[#D5C2EA] overflow-x-auto max-h-60 whitespace-pre-wrap">
                  {JSON.stringify(diagResidents, null, 2)}
                </pre>
              </div>
            </div>

            {diagMathReport && (
              <div className="p-4 rounded-xl bg-[#140E21] border border-[#2C6151] space-y-2">
                <h4 className="text-xs font-semibold uppercase tracking-wider text-[#34D399]">
                  Movement Math &amp; Strict 5-Base Verification Report
                </h4>
                <pre className="text-[11px] font-mono text-[#C7EAE0] overflow-x-auto max-h-72 whitespace-pre-wrap">
                  {JSON.stringify(diagMathReport, null, 2)}
                </pre>
              </div>
            )}

            {diagAcceptance && (
              <div className="p-4 rounded-xl bg-[#140E21] border border-[#442F6B] space-y-2">
                <h4 className="text-xs font-semibold uppercase tracking-wider text-[#E0AAFF]">
                  19-Probe Native Runtime Acceptance Suite
                </h4>
                <pre className="text-[11px] font-mono text-[#DFC8F7] overflow-x-auto max-h-72 whitespace-pre-wrap">
                  {JSON.stringify(diagAcceptance, null, 2)}
                </pre>
              </div>
            )}

            {diagAudit && (
              <div className="p-4 rounded-xl bg-[#140E21] border border-[#2C1F45] space-y-2">
                <h4 className="text-xs font-semibold uppercase tracking-wider text-[#A592BA]">
                  Native Epistemic Law &amp; Zero-LLM Purity Audit
                </h4>
                <pre className="text-[11px] font-mono text-[#C8B4DC] overflow-x-auto max-h-64 whitespace-pre-wrap">
                  {JSON.stringify(diagAudit, null, 2)}
                </pre>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
