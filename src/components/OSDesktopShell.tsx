import React, { useEffect, useMemo, useState } from 'react';
import {
  BookOpen,
  CalendarClock,
  ChevronDown,
  ChevronLeft,
  Compass,
  Globe,
  Home,
  LayoutGrid,
  Lock,
  Maximize2,
  Minimize2,
  Minus,
  Radio,
  Search,
  Settings,
  Sparkles,
  X,
} from 'lucide-react';
import type { User } from 'firebase/auth';
import type {
  EvaluatedAppAvailability,
  HostSettings,
  NotebookEntry,
  PersonalResonanceProfile,
  PositionalClockSnapshot,
} from '../types/automind.ts';
import { AppIconArtwork, WALLPAPER_URL } from './AppIcons.tsx';
import { MandalaClockWidget } from './MandalaClock.tsx';

export interface OSWindowItem {
  appId: string;
  title: string;
  iconKey: string;
  minimized: boolean;
  maximized: boolean;
  zIndex: number;
}

interface OSDesktopShellProps {
  user: User | null;
  profile: PersonalResonanceProfile | null;
  settings: HostSettings;
  positionalClock: PositionalClockSnapshot | null;
  apps: EvaluatedAppAvailability[];
  notebookEntries: NotebookEntry[];
  windows: OSWindowItem[];
  activeWindowId: string | null;
  lockedNotice: { app: EvaluatedAppAvailability; message: string } | null;
  onDismissLockedNotice: () => void;
  onLaunchApp: (appId: string) => Promise<void>;
  onFocusWindow: (appId: string) => void;
  onMinimizeWindow: (appId: string) => void;
  onToggleMaximizeWindow: (appId: string) => void;
  onCloseWindow: (appId: string) => Promise<void>;
  onOpenSettings: (section?: string) => void;
  onOpenIndiverseCurtain?: () => void;
  renderWindowContent: (appId: string) => React.ReactNode;
}

function formatShortTime(iso: string | null): string {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  return d.toLocaleString(undefined, {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function OSDesktopShell({
  user,
  profile,
  settings,
  positionalClock,
  apps,
  notebookEntries,
  windows,
  activeWindowId,
  lockedNotice,
  onDismissLockedNotice,
  onLaunchApp,
  onFocusWindow,
  onMinimizeWindow,
  onToggleMaximizeWindow,
  onCloseWindow,
  onOpenSettings,
  onOpenIndiverseCurtain,
  renderWindowContent,
}: OSDesktopShellProps) {
  const [launcherOpen, setLauncherOpen] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const [wallpaperFailed, setWallpaperFailed] = useState(false);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setLauncherOpen((v) => !v);
      } else if (e.key === 'Escape' && launcherOpen) {
        setLauncherOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [launcherOpen]);

  const openCount = useMemo(
    () => apps.filter((a) => a.category === 'resonance-gated' && a.state === 'available-now').length,
    [apps]
  );
  const totalGated = useMemo(
    () => apps.filter((a) => a.category === 'resonance-gated').length,
    [apps]
  );

  const pinnedDockIds = [
    'app-resonance-network',
    'app-notebook',
    'app-bodygraph',
    'app-youniverse-browser',
    'app-terminal',
  ];

  const dockApps = useMemo(() => {
    const byId = new Map(apps.map((a) => [a.appId, a]));
    const pinned = pinnedDockIds
      .map((id) => byId.get(id))
      .filter((a): a is EvaluatedAppAvailability => Boolean(a));
    const extraOpen = windows
      .filter((w) => !pinnedDockIds.includes(w.appId))
      .map((w) => byId.get(w.appId))
      .filter((a): a is EvaluatedAppAvailability => Boolean(a));
    return [...pinned, ...extraOpen];
  }, [apps, windows]);

  const availableNowApps = useMemo(
    () =>
      apps.filter(
        (a) =>
          a.state === 'available-now' &&
          (!searchTerm.trim() ||
            a.name.toLowerCase().includes(searchTerm.trim().toLowerCase()) ||
            a.subtitle.toLowerCase().includes(searchTerm.trim().toLowerCase()))
      ),
    [apps, searchTerm]
  );

  const installedOtherApps = useMemo(
    () =>
      apps.filter(
        (a) =>
          a.state !== 'available-now' &&
          (!searchTerm.trim() ||
            a.name.toLowerCase().includes(searchTerm.trim().toLowerCase()) ||
            a.subtitle.toLowerCase().includes(searchTerm.trim().toLowerCase()) ||
            a.statusLabel.toLowerCase().includes(searchTerm.trim().toLowerCase()))
      ),
    [apps, searchTerm]
  );

  const filteredEntries = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    if (!q) return [];
    return notebookEntries
      .filter(
        (e) =>
          e.title.toLowerCase().includes(q) ||
          e.body.toLowerCase().includes(q) ||
          e.section.toLowerCase().includes(q)
      )
      .slice(0, 5);
  }, [notebookEntries, searchTerm]);

  const visibleWindows = windows.filter((w) => !w.minimized);
  const activeWin =
    windows.find((w) => w.appId === activeWindowId && !w.minimized) ??
    visibleWindows[visibleWindows.length - 1] ??
    null;

  const returnToPhoneHome = () => {
    if (activeWin) {
      onMinimizeWindow(activeWin.appId);
    }
    setLauncherOpen(false);
  };

  return (
    <div className="relative w-full h-[100dvh] overflow-hidden bg-[#09070F] text-[#F4EEFA] select-none flex flex-col">
      {/* Wallpaper */}
      {!wallpaperFailed ? (
        <img
          src={WALLPAPER_URL}
          alt="AutoMind obsidian-plum cosmos desktop wallpaper"
          referrerPolicy="no-referrer"
          onError={() => setWallpaperFailed(true)}
          className="absolute inset-0 w-full h-full object-cover pointer-events-none opacity-65"
        />
      ) : null}
      <div className="absolute inset-0 bg-gradient-to-b from-[#09070F]/80 via-[#120B1F]/55 to-[#09070F]/92 pointer-events-none" />

      {/* Top OS Menu Bar (preserved exactly as loved — always visible, phone-readable) */}
      <header className="relative z-40 h-12 md:h-11 px-3 sm:px-4 bg-[#100A1B]/90 backdrop-blur-md border-b border-[#2F2149]/80 flex items-center justify-between gap-2 shrink-0">
        <div className="flex items-center gap-2 min-w-0">
          <button
            type="button"
            onClick={() => setLauncherOpen((v) => !v)}
            className="inline-flex items-center gap-2 min-h-[38px] md:min-h-0 px-2.5 py-1.5 md:py-1 rounded-lg bg-[#221638] hover:bg-[#312050] border border-[#442F6B] text-sm md:text-xs font-semibold text-[#F7F1FC] transition-colors shrink-0"
            title="Search applications & resources (Ctrl+K)"
          >
            <Sparkles className="w-4 h-4 md:w-3.5 md:h-3.5 text-[#C084FC]" />
            <span>AutoMind</span>
          </button>

          <button
            type="button"
            onClick={() => setLauncherOpen(true)}
            className="hidden sm:inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[#160F24]/90 hover:bg-[#211635] border border-[#2F2248] text-xs text-[#A592BA]"
          >
            <Search className="w-3.5 h-3.5" />
            <span>Search apps &amp; notes</span>
            <kbd className="ml-1 text-[10px] font-mono text-[#7C6994]">⌘K</kbd>
          </button>

          {activeWin && (
            <span className="hidden md:inline text-xs font-medium text-[#DFC8F7] truncate">
              · {activeWin.title}
            </span>
          )}
        </div>

        <div className="flex items-center gap-1.5 sm:gap-2.5">
          {/* Visible Application Availability Indicator */}
          <button
            type="button"
            onClick={() => void onLaunchApp('app-availability')}
            className="inline-flex items-center gap-1.5 min-h-[38px] md:min-h-0 px-2.5 py-1 rounded-lg bg-[#142924]/90 hover:bg-[#19362F] border border-[#2B6354] text-xs text-[#6EE7B7] transition-colors"
            title="View resonance-gated application availability schedule"
          >
            <CalendarClock className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Resonance:</span>
            <span className="font-mono tabular-nums font-medium">
              {openCount}/{totalGated} open
            </span>
          </button>

          {/* Personal Profile status button on desktop */}
          <button
            type="button"
            onClick={() => onOpenSettings('profile')}
            className="hidden md:inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[#1A122B] hover:bg-[#251A3D] border border-[#352554] text-xs text-[#DFC8F7]"
          >
            <span
              className={`w-2 h-2 rounded-full ${profile ? 'bg-[#34D399]' : 'bg-[#C084FC]'}`}
            />
            <span className="max-w-[120px] truncate">
              {profile ? profile.name : user?.displayName ?? 'Set Birth Chart'}
            </span>
          </button>

          {/* Settings button */}
          <button
            type="button"
            onClick={() => onOpenSettings('interface')}
            className="min-w-[38px] min-h-[38px] md:min-w-0 md:min-h-0 md:p-1.5 flex items-center justify-center rounded-lg bg-[#1A122B] hover:bg-[#281C42] border border-[#352554] text-[#DFC8F7]"
            title="AutoMind Settings"
          >
            <Settings className="w-4 h-4" />
          </button>

          {/* Positional Mandala Clock */}
          <MandalaClockWidget
            clock={positionalClock}
            clockStyle={settings.clockStyle ?? 'mandala'}
            defaultZodiac={settings.defaultZodiac ?? 'tropical'}
            onOpenSettings={() => onOpenSettings('interface')}
          />
        </div>
      </header>

      {/* Pull-Down Handle to reveal full-view Indiverse Agent Reality */}
      {onOpenIndiverseCurtain && (
        <div className="relative z-30 flex justify-center bg-[#0C0815]/85 border-b border-[#261B3D]/70 shrink-0">
          <button
            type="button"
            onClick={onOpenIndiverseCurtain}
            className="inline-flex items-center gap-1.5 px-4 py-1 text-[11px] font-semibold text-[#D8B4FE] hover:text-white transition-colors"
            title="Pull down to watch your Twin Agent in Generative Reality"
          >
            <ChevronDown className="w-3.5 h-3.5 text-[#34D399]" />
            <span>Pull Down · Indiverse Agent Reality</span>
            <ChevronDown className="w-3.5 h-3.5 text-[#34D399]" />
          </button>
        </div>
      )}

      {/* Main Canvas: Full-Height on Phone & Desktop */}
      <main className="relative z-10 flex-1 min-h-0 overflow-hidden">
        {/* Screen App Icon Grid (clean wallpaper + crisp icons) */}
        <div className="h-full overflow-y-auto px-4 py-4 sm:p-6 pb-8 md:pb-24">
          {!profile && (
            <div className="max-w-xl mb-4 p-3.5 rounded-2xl bg-[#161026]/90 backdrop-blur-md border border-[#493275] flex flex-wrap items-center justify-between gap-3">
              <div>
                <p className="text-sm font-semibold text-[#F6EFFC]">Welcome to AutoMind OS</p>
                <p className="text-xs text-[#B8A4CF] mt-0.5">
                  Configure your birth date, exact time, and birthplace in Settings to unlock your personal BodyGraph and resonance windows.
                </p>
              </div>
              <button
                type="button"
                onClick={() => onOpenSettings('profile')}
                className="min-h-[40px] px-4 py-2 rounded-xl text-xs font-semibold bg-[#7B2CBF] hover:bg-[#9333EA] text-white"
              >
                Personal Setup
              </button>
            </div>
          )}

          {settings.showDesktopIcons !== false ? (
            <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-5 lg:grid-cols-6 gap-3 sm:gap-4 max-w-5xl mx-auto md:mx-0">
              {apps.map((app) => {
                const isGated = app.category === 'resonance-gated';
                const isRunning = windows.some((w) => w.appId === app.appId);
                return (
                  <button
                    key={app.appId}
                    type="button"
                    onClick={() => void onLaunchApp(app.appId)}
                    className="group flex flex-col items-center text-center gap-2 p-2.5 sm:p-3 rounded-2xl active:scale-95 hover:bg-[#1E1433]/75 border border-transparent hover:border-[#422E66]/70 transition-all focus:outline-none"
                  >
                    <div className="group-hover:scale-105 transition-transform">
                      <AppIconArtwork
                        iconKey={app.iconKey}
                        size="lg"
                        availabilityState={app.state}
                        showAvailabilityIndicator={isGated}
                      />
                    </div>
                    <div className="space-y-0.5 w-full">
                      <p className="text-xs sm:text-xs font-semibold text-[#F7F1FC] leading-snug line-clamp-2 drop-shadow">
                        {app.shortName}
                      </p>
                      {isGated ? (
                        <p
                          className={`text-[11px] sm:text-[10px] leading-tight truncate ${
                            app.state === 'available-now'
                              ? 'text-[#34D399]'
                              : app.state === 'waiting-resonance'
                              ? 'text-[#E8B89A]'
                              : 'text-[#B5A0CB]'
                          }`}
                        >
                          {app.state === 'available-now' && app.availableUntil
                            ? `Open til ${formatShortTime(app.availableUntil)}`
                            : app.state === 'waiting-resonance' && app.nextOpeningAt
                            ? `Opens ${formatShortTime(app.nextOpeningAt)}`
                            : app.statusLabel}
                        </p>
                      ) : isRunning ? (
                        <p className="text-[11px] sm:text-[10px] text-[#C084FC]">Open</p>
                      ) : null}
                    </div>
                  </button>
                );
              })}
            </div>
          ) : (
            <div className="h-[60vh] flex flex-col items-center justify-center text-center">
              <button
                type="button"
                onClick={() => setLauncherOpen(true)}
                className="min-h-[48px] px-5 py-3 rounded-2xl bg-[#161026]/85 hover:bg-[#22183B] border border-[#45306F] text-sm text-[#EFE5FA] flex items-center gap-2.5 backdrop-blur-md"
              >
                <LayoutGrid className="w-5 h-5 text-[#C084FC]" />
                Open Application Launcher ({apps.length} installed)
              </button>
            </div>
          )}
        </div>

        {/* Open Application Windows:
            On mobile (< md), fill 100% of <main> (`inset-0`, ZERO dead space at bottom!)
            and display only the focused window cleanly with a 52px native-feeling App Bar.
            On desktop (md:), preserve full multi-window floating workspace. */}
        {visibleWindows.map((win, idx) => {
          const isFocused = activeWin?.appId === win.appId;
          const offset = (idx % 5) * 20;
          const desktopStyle = win.maximized
            ? 'md:inset-2'
            : 'md:top-5 md:left-8 md:right-8 md:bottom-5 md:mt-[var(--win-offset)] md:ml-[var(--win-offset)]';
          return (
            <div
              key={win.appId}
              onMouseDown={() => onFocusWindow(win.appId)}
              style={
                {
                  zIndex: win.zIndex,
                  '--win-offset': win.maximized ? '0px' : `${offset}px`,
                } as React.CSSProperties
              }
              className={`${
                isFocused ? 'flex' : 'hidden md:flex'
              } absolute inset-0 ${desktopStyle} md:max-w-[1180px] md:mx-auto flex-col rounded-none md:rounded-2xl overflow-hidden bg-[#0E0A17] border-0 md:border transition-shadow ${
                isFocused
                  ? 'md:border-[#63439C] md:shadow-[0_24px_70px_rgba(6,3,14,0.88)]'
                  : 'md:border-[#332450] md:shadow-[0_14px_40px_rgba(6,3,14,0.65)]'
              }`}
            >
              {/* Phone App Bar (48px, thumb-friendly Back/Home + Title + Close) / Desktop Window Title Bar */}
              <div className="h-12 md:h-10 px-2.5 md:px-3.5 bg-[#150E26] border-b border-[#2F214A] flex items-center justify-between gap-2 shrink-0">
                <div className="flex items-center gap-2 min-w-0">
                  <button
                    type="button"
                    onClick={() => onMinimizeWindow(win.appId)}
                    className="md:hidden min-w-[44px] min-h-[44px] -ml-1 flex items-center justify-center rounded-xl active:bg-[#281C42] text-[#E0AAFF]"
                    aria-label="Back to Home Screen"
                  >
                    <ChevronLeft className="w-6 h-6" />
                  </button>
                  <div className="hidden md:block">
                    <AppIconArtwork iconKey={win.iconKey} size="sm" />
                  </div>
                  <span className="text-base md:text-xs font-semibold text-[#F7F1FC] truncate">
                    {win.title}
                  </span>
                </div>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => onMinimizeWindow(win.appId)}
                    className="hidden md:inline-flex p-1.5 rounded-md hover:bg-[#281C42] text-[#C8B4DC]"
                    title="Minimize to dock"
                  >
                    <Minus className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => onToggleMaximizeWindow(win.appId)}
                    className="hidden md:inline-flex p-1.5 rounded-md hover:bg-[#281C42] text-[#C8B4DC]"
                    title={win.maximized ? 'Restore window' : 'Maximize window'}
                  >
                    {win.maximized ? (
                      <Minimize2 className="w-3.5 h-3.5" />
                    ) : (
                      <Maximize2 className="w-3.5 h-3.5" />
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={() => void onCloseWindow(win.appId)}
                    className="min-w-[44px] min-h-[44px] md:min-w-0 md:min-h-0 md:p-1.5 flex items-center justify-center rounded-xl md:rounded-md hover:bg-[#4F1D3A] active:bg-[#4F1D3A] text-[#DFC8F7] hover:text-white"
                    title="Close window (preserves resident state)"
                    aria-label="Close application"
                  >
                    <X className="w-5 h-5 md:w-3.5 md:h-3.5" />
                  </button>
                </div>
              </div>

              {/* Window Body: Full remaining height */}
              <div className="flex-1 min-h-0 overflow-hidden select-text">
                {renderWindowContent(win.appId)}
              </div>
            </div>
          );
        })}

        {/* Full-featured Phone Bottom Sheet / Desktop Spotlight Launcher */}
        {launcherOpen && (
          <div
            onClick={() => setLauncherOpen(false)}
            className="absolute inset-0 z-50 bg-[#07050C]/80 backdrop-blur-sm flex items-end md:items-start justify-center md:pt-20 p-0 md:px-4"
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="w-full md:max-w-xl max-h-[85dvh] rounded-t-3xl md:rounded-2xl bg-[#150F24] border-t md:border border-[#4D347A] shadow-2xl overflow-hidden flex flex-col"
            >
              <div className="md:hidden w-10 h-1.5 bg-[#4B3573] rounded-full mx-auto mt-3 mb-1 shrink-0" />
              <div className="flex items-center gap-3 px-4 py-3.5 border-b border-[#2E2147] shrink-0">
                <Search className="w-5 h-5 text-[#C084FC] shrink-0" />
                <input
                  autoFocus
                  type="text"
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  placeholder="Search apps, notes, or tools..."
                  className="flex-1 bg-transparent text-base md:text-sm text-[#F7F1FC] placeholder-[#8E7AA6] focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => setLauncherOpen(false)}
                  className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-xl text-sm md:text-xs text-[#A592BA] hover:text-white"
                >
                  <X className="w-5 h-5 md:hidden" />
                  <span className="hidden md:inline">ESC</span>
                </button>
              </div>

              <div className="flex-1 overflow-y-auto p-3.5 space-y-4 pb-safe">
                <div className="space-y-1.5">
                  <div className="px-2 flex items-center justify-between">
                    <p className="text-xs font-semibold text-[#34D399]">
                      Available Now ({availableNowApps.length})
                    </p>
                    <span className="text-xs text-[#8E7AA6]">Tap to open</span>
                  </div>
                  {availableNowApps.map((app) => (
                    <button
                      key={app.appId}
                      type="button"
                      onClick={() => {
                        setLauncherOpen(false);
                        setSearchTerm('');
                        void onLaunchApp(app.appId);
                      }}
                      className="w-full min-h-[56px] flex items-center justify-between gap-3 px-3 py-2.5 rounded-2xl hover:bg-[#23173A] active:bg-[#2B1C47] text-left transition-colors"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <AppIconArtwork
                          iconKey={app.iconKey}
                          size="md"
                          availabilityState={app.state}
                          showAvailabilityIndicator={app.category === 'resonance-gated'}
                        />
                        <div className="min-w-0">
                          <p className="text-sm font-semibold text-[#F7F1FC] truncate">{app.name}</p>
                          <p className="text-xs text-[#A592BA] truncate">{app.subtitle}</p>
                        </div>
                      </div>
                      <span className="shrink-0 text-xs font-medium text-[#34D399]">{app.statusLabel}</span>
                    </button>
                  ))}
                </div>

                {installedOtherApps.length > 0 && (
                  <div className="space-y-1.5 pt-2 border-t border-[#2A1E40]">
                    <div className="px-2 flex items-center justify-between">
                      <p className="text-xs font-semibold text-[#C88FB8]">
                        Waiting Resonance Window ({installedOtherApps.length})
                      </p>
                    </div>
                    {installedOtherApps.map((app) => (
                      <button
                        key={app.appId}
                        type="button"
                        onClick={() => {
                          setLauncherOpen(false);
                          setSearchTerm('');
                          void onLaunchApp(app.appId);
                        }}
                        className="w-full min-h-[56px] flex items-center justify-between gap-3 px-3 py-2.5 rounded-2xl hover:bg-[#23173A] text-left transition-colors opacity-85"
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <AppIconArtwork
                            iconKey={app.iconKey}
                            size="md"
                            availabilityState={app.state}
                            showAvailabilityIndicator
                          />
                          <div className="min-w-0">
                            <p className="text-sm font-semibold text-[#F7F1FC] truncate">{app.name}</p>
                            <p className="text-xs text-[#A592BA] truncate">
                              {app.nextOpeningAt ? `Opens ${formatShortTime(app.nextOpeningAt)}` : app.subtitle}
                            </p>
                          </div>
                        </div>
                        <span className="shrink-0 text-xs text-[#E8B89A]">{app.statusLabel}</span>
                      </button>
                    ))}
                  </div>
                )}

                {filteredEntries.length > 0 && (
                  <div className="space-y-1.5 pt-2 border-t border-[#2A1E40]">
                    <p className="px-2 text-xs font-semibold text-[#9E8AB5]">Notebook Pages</p>
                    {filteredEntries.map((entry) => (
                      <button
                        key={entry.id}
                        type="button"
                        onClick={() => {
                          setLauncherOpen(false);
                          setSearchTerm('');
                          void onLaunchApp('app-notebook');
                        }}
                        className="w-full min-h-[48px] px-3 py-2.5 rounded-xl hover:bg-[#23173A] text-left"
                      >
                        <p className="text-sm font-medium text-[#F4EEFA]">{entry.title}</p>
                        <p className="text-xs text-[#9E8AB5]">{entry.section}</p>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>
        )}

        {/* Server-Enforced Resonance Gate Modal (HTTP 423 Locked) */}
        {lockedNotice && (
          <div
            onClick={onDismissLockedNotice}
            className="absolute inset-0 z-50 bg-[#07050C]/80 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4"
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="w-full sm:max-w-md rounded-t-3xl sm:rounded-2xl bg-[#161026] border-t sm:border border-[#563A87] p-5 pb-safe space-y-4 shadow-2xl"
            >
              <div className="flex items-start gap-3">
                <div className="w-11 h-11 rounded-2xl bg-[#271840] border border-[#4B3475] flex items-center justify-center shrink-0">
                  <Lock className="w-5 h-5 text-[#E8B89A]" />
                </div>
                <div>
                  <h3 className="text-base font-semibold text-[#F7F1FC]">
                    {lockedNotice.app.name} — {lockedNotice.app.statusLabel}
                  </h3>
                  <p className="text-sm text-[#C8B4DC] mt-1 leading-relaxed">
                    {lockedNotice.message}
                  </p>
                </div>
              </div>

              {lockedNotice.app.nextOpeningAt && (
                <div className="p-3.5 rounded-xl bg-[#110B1E] border border-[#352454] text-sm space-y-1">
                  <p className="text-[#34D399] font-medium">
                    Next opening: {formatShortTime(lockedNotice.app.nextOpeningAt)}
                  </p>
                  {lockedNotice.app.nextOpeningRelationship && (
                    <p className="text-xs text-[#B5A0CB]">
                      Triggered by Transit {lockedNotice.app.nextOpeningRelationship.transitPlanet} in Gate{' '}
                      {lockedNotice.app.nextOpeningRelationship.transitGate}.
                      {lockedNotice.app.nextOpeningRelationship.transitLine} with your natal Gate{' '}
                      {lockedNotice.app.nextOpeningRelationship.natalGate}.
                    </p>
                  )}
                </div>
              )}

              <div className="flex flex-col sm:flex-row sm:justify-end gap-2">
                {lockedNotice.app.state === 'missing-configuration' && (
                  <button
                    type="button"
                    onClick={() => {
                      onDismissLockedNotice();
                      onOpenSettings('profile');
                    }}
                    className="min-h-[44px] px-4 py-2 rounded-xl text-sm font-medium bg-[#7B2CBF] hover:bg-[#9333EA] text-white"
                  >
                    Configure Birth Chart
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => {
                    onDismissLockedNotice();
                    void onLaunchApp('app-availability');
                  }}
                  className="min-h-[44px] px-4 py-2 rounded-xl text-sm bg-[#24173B] hover:bg-[#312050] text-[#E6D4FA] border border-[#3F2B63]"
                >
                  View Availability Schedule
                </button>
                <button
                  type="button"
                  onClick={onDismissLockedNotice}
                  className="min-h-[44px] px-4 py-2 rounded-xl text-sm text-[#A592BA] hover:text-white"
                >
                  Close
                </button>
              </div>
            </div>
          </div>
        )}
      </main>

      {/* PHONE-FIRST BOTTOM TAB BAR (< md) — thumb-zone ergonomics, 5 evenly spaced 56px targets */}
      <footer className="relative z-40 shrink-0 md:px-3 md:pb-2.5 md:pt-1.5 md:flex md:justify-center md:pointer-events-none">
        <nav
          aria-label="AutoMind Phone Navigation"
          className="md:hidden grid grid-cols-5 items-center bg-[#120C1F]/95 backdrop-blur-xl border-t border-[#32234F] pb-safe"
        >
          {(
            [
              { id: 'home', label: 'Home', icon: Home, active: !activeWin },
              {
                id: 'app-resonance-network',
                label: 'Network',
                icon: Radio,
                active: activeWin?.appId === 'app-resonance-network',
              },
              {
                id: 'app-notebook',
                label: 'Notebook',
                icon: BookOpen,
                active: activeWin?.appId === 'app-notebook',
              },
              {
                id: 'app-bodygraph',
                label: 'Chart',
                icon: Compass,
                active: activeWin?.appId === 'app-bodygraph',
              },
              {
                id: 'app-youniverse-browser',
                label: 'Studio',
                icon: Globe,
                active: activeWin?.appId === 'app-youniverse-browser',
              },
            ] as const
          ).map(({ id, label, icon: Icon, active }) => (
            <button
              key={id}
              type="button"
              onClick={() => {
                if (id === 'home') {
                  returnToPhoneHome();
                } else {
                  setLauncherOpen(false);
                  void onLaunchApp(id);
                }
              }}
              className={`min-h-[56px] py-1.5 flex flex-col items-center justify-center gap-1 transition-colors ${
                active ? 'text-[#E0AAFF]' : 'text-[#9E8AB5] active:text-[#F4EEFA]'
              }`}
            >
              <Icon className={`w-5 h-5 ${active ? 'text-[#C084FC]' : ''}`} />
              <span className="text-[11px] font-medium leading-none">{label}</span>
              {active && <span className="w-1.5 h-1.5 rounded-full bg-[#34D399]" />}
            </button>
          ))}
        </nav>

        {/* DESKTOP FLOATING GLASS DOCK (md+) */}
        <nav
          aria-label="AutoMind Dock"
          className="hidden md:flex pointer-events-auto items-center gap-2 px-3 py-2 rounded-2xl bg-[#130D21]/90 backdrop-blur-xl border border-[#392859] shadow-[0_12px_40px_rgba(4,2,10,0.85)] overflow-x-auto max-w-full"
        >
          <button
            type="button"
            onClick={() => setLauncherOpen((v) => !v)}
            title="All Installed Applications (⌘K)"
            className="p-2 rounded-xl bg-[#221638] hover:bg-[#312050] border border-[#442F6B] text-[#E0AAFF] transition-transform hover:-translate-y-1 shrink-0"
          >
            <LayoutGrid className="w-4 h-4" />
          </button>
          <span className="w-px h-6 bg-[#32234F] mx-0.5 shrink-0" />
          {dockApps.map((app) => {
            const win = windows.find((w) => w.appId === app.appId);
            const isActive = win && !win.minimized && activeWin?.appId === app.appId;
            return (
              <button
                key={app.appId}
                type="button"
                onClick={() => {
                  if (win) {
                    if (win.minimized) {
                      onFocusWindow(app.appId);
                    } else if (activeWin?.appId === app.appId) {
                      onMinimizeWindow(app.appId);
                    } else {
                      onFocusWindow(app.appId);
                    }
                  } else {
                    void onLaunchApp(app.appId);
                  }
                }}
                title={`${app.name} (${app.statusLabel})`}
                className={`relative p-1 rounded-xl transition-transform hover:-translate-y-1 ${
                  isActive ? 'bg-[#2B1C47]/80' : ''
                }`}
              >
                <AppIconArtwork
                  iconKey={app.iconKey}
                  size="sm"
                  availabilityState={app.state}
                  showAvailabilityIndicator={app.category === 'resonance-gated'}
                />
                {win && (
                  <span
                    className={`absolute -bottom-0.5 left-1/2 -translate-x-1/2 w-1.5 h-1.5 rounded-full ${
                      win.minimized ? 'bg-[#C88FB8]' : 'bg-[#34D399]'
                    }`}
                  />
                )}
              </button>
            );
          })}
        </nav>
      </footer>
    </div>
  );
}
