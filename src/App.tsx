import React, { useCallback, useEffect, useRef, useState } from 'react';
import type { User } from 'firebase/auth';
import { X } from 'lucide-react';
import ErrorBoundary from './components/ErrorBoundary.tsx';
import { OSDesktopShell, type OSWindowItem } from './components/OSDesktopShell.tsx';
import { BodyGraphExperience } from './components/BodyGraphExperience.tsx';
import { NotebookExperience } from './components/NotebookExperience.tsx';
import { ResonanceNetworkApp } from './components/ResonanceNetworkApp.tsx';
import { AvailabilityTimelineApp } from './components/AvailabilityTimelineApp.tsx';
import { IndiverseApp } from './components/IndiverseApp.tsx';
import { AutoAssemblerApp, FileIngestorApp } from './components/NativeRuntimeApps.tsx';
import { DriveVaultApp } from './components/DriveVaultApp.tsx';
import { LinuxTerminalApp } from './components/LinuxTerminalApp.tsx';
import { YouniverseStudioBrowserApp } from './components/YouniverseStudioBrowserApp.tsx';
import {
  ResonanceGatedWorkspace,
  type RestoredPhaseSpaceBookmark,
} from './components/ResonanceGatedWorkspace.tsx';
import { AssemblerStudioApp } from './components/AssemblerStudioApp.tsx';
import { SETUP_APP_IDS, SetupLayer, setupTabForApp, type SetupTab } from './components/SetupLayer.tsx';
import { InterfaceAppRail } from './components/InterfaceAppRail.tsx';
import { IndiversePullDownCurtain } from './components/IndiversePullDownCurtain.tsx';
import { ConstructedAppExperience } from './components/ConstructedAppExperience.tsx';
import { SettingsApp, type SettingsSection } from './components/SettingsApp.tsx';
import {
  authFetch,
  deleteCloudNotebookEntry,
  deleteCloudUserConfig,
  googleSignIn,
  initAuth,
  loadCloudUserConfig,
  logout,
  saveCloudNotebookEntry,
  saveCloudUserConfig,
} from './lib/firebase.ts';
import type {
  BirthConfiguration,
  CalculationAuditItem,
  EvaluatedAppAvailability,
  HostSettings,
  InstalledSharedAppRecord,
  LiveTransitState,
  NotebookEntry,
  PersonalResonanceProfile,
  PositionalClockSnapshot,
} from './types/automind.ts';

const DEFAULT_SETTINGS: HostSettings = {
  activeInterfaceView: 'os',
  houseSideMode: '12-house',
  timeGateEnforced: true,
  defaultZodiac: 'tropical',
  clockStyle: 'mandala',
  showDesktopIcons: true,
  autonomousMaintenanceEnabled: true,
  updatedAt: new Date().toISOString(),
};

function AutoMindComputer() {
  const [user, setUser] = useState<User | null>(null);
  const [accessToken, setAccessToken] = useState<string | null>(null);
  const [settings, setSettings] = useState<HostSettings>(DEFAULT_SETTINGS);
  const [profile, setProfile] = useState<PersonalResonanceProfile | null>(null);
  const [liveTransit, setLiveTransit] = useState<LiveTransitState | null>(null);
  const [positionalClock, setPositionalClock] = useState<PositionalClockSnapshot | null>(null);
  const [calculationAudit, setCalculationAudit] = useState<CalculationAuditItem[]>([]);
  const [appsAvailability, setAppsAvailability] = useState<EvaluatedAppAvailability[]>([]);
  const [setupTab, setSetupTab] = useState<SetupTab | null>(null);
  // Assembler / Ingestor live in Setup, outside the interfaces
  const interfaceApps = React.useMemo(
    () => appsAvailability.filter((a) => !SETUP_APP_IDS.has(a.appId)),
    [appsAvailability]
  );
  const [installedApps, setInstalledApps] = useState<InstalledSharedAppRecord[]>([]);
  const [notebookEntries, setNotebookEntries] = useState<NotebookEntry[]>([]);
  const [notebookDraftSeed, setNotebookDraftSeed] = useState<{ gate?: number; note?: string } | null>(null);

  // OS Window Manager state (preserved even if user temporarily switches to Notebook or BodyGraph presentation)
  const [windows, setWindows] = useState<OSWindowItem[]>([]);
  const [activeWindowId, setActiveWindowId] = useState<string | null>(null);
  const zCounterRef = useRef(20);
  const [settingsSection, setSettingsSection] = useState<SettingsSection>('interface');
  const [standaloneSettingsOpen, setStandaloneSettingsOpen] = useState(false);
  const [standaloneModalAppId, setStandaloneModalAppId] = useState<string | null>(null);
  const [indiverseCurtainOpen, setIndiverseCurtainOpen] = useState(false);
  const [restoredBookmarks, setRestoredBookmarks] = useState<
    Record<string, RestoredPhaseSpaceBookmark | null>
  >({});
  const [lockedNotice, setLockedNotice] = useState<{
    app: EvaluatedAppAvailability;
    message: string;
  } | null>(null);

  const effectiveUserId = user?.uid ?? 'local-user';

  // Firebase Auth listener
  useEffect(() => {
    return initAuth(({ user: nextUser, accessToken: nextToken }) => {
      setUser(nextUser);
      setAccessToken(nextToken);
    });
  }, []);

  // Load unified host state for the active user
  const refreshAllState = useCallback(async () => {
    const uid = encodeURIComponent(effectiveUserId);
    const [setRes, profRes, availRes, nbRes, clockRes] = await Promise.all([
      authFetch(`/api/runtime/settings?userId=${uid}`),
      authFetch(`/api/resonance/profile?userId=${uid}`),
      authFetch(`/api/resonance/apps/availability?userId=${uid}`),
      authFetch(`/api/notebook/entries?userId=${uid}`),
      authFetch(`/api/resonance/clock?userId=${uid}`),
    ]);

    if (setRes.ok) {
      const data = (await setRes.json()) as { settings: HostSettings };
      if (data.settings) setSettings(data.settings);
    }
    if (profRes.ok) {
      const data = (await profRes.json()) as {
        profile: PersonalResonanceProfile | null;
        liveTransit: LiveTransitState | null;
        calculationAudit: CalculationAuditItem[];
      };
      setProfile(data.profile ?? null);
      if (data.liveTransit) setLiveTransit(data.liveTransit);
      if (data.calculationAudit) setCalculationAudit(data.calculationAudit);
    }
    if (availRes.ok) {
      const data = (await availRes.json()) as {
        apps: EvaluatedAppAvailability[];
        installedApps?: InstalledSharedAppRecord[];
        liveTransit: LiveTransitState | null;
      };
      setAppsAvailability(data.apps ?? []);
      if (Array.isArray(data.installedApps)) setInstalledApps(data.installedApps);
      if (data.liveTransit) setLiveTransit(data.liveTransit);
    }
    if (nbRes.ok) {
      const data = (await nbRes.json()) as { entries: NotebookEntry[] };
      setNotebookEntries(data.entries ?? []);
    }
    if (clockRes.ok) {
      const clockData = (await clockRes.json()) as PositionalClockSnapshot;
      setPositionalClock(clockData);
    }
  }, [effectiveUserId]);

  useEffect(() => {
    void refreshAllState();
  }, [refreshAllState]);

  // Continuous transit, clock & dynamic availability reevaluation (every 60s)
  useEffect(() => {
    const interval = window.setInterval(async () => {
      const uid = encodeURIComponent(effectiveUserId);
      const [availRes, clockRes] = await Promise.all([
        authFetch(`/api/resonance/apps/availability?userId=${uid}`),
        authFetch(`/api/resonance/clock?userId=${uid}`),
      ]);
      if (availRes.ok) {
        const data = (await availRes.json()) as {
          apps: EvaluatedAppAvailability[];
          installedApps?: InstalledSharedAppRecord[];
          liveTransit: LiveTransitState | null;
        };
        setAppsAvailability(data.apps ?? []);
        if (Array.isArray(data.installedApps)) setInstalledApps(data.installedApps);
        if (data.liveTransit) setLiveTransit(data.liveTransit);
      }
      if (clockRes.ok) {
        setPositionalClock((await clockRes.json()) as PositionalClockSnapshot);
      }
    }, 60000);
    return () => window.clearInterval(interval);
  }, [effectiveUserId]);

  // Dynamic availability lifecycle: automatically preserve work & close resonance-gated windows whose window closes
  useEffect(() => {
    if (windows.length === 0 || appsAvailability.length === 0) return;
    const byId = new Map(appsAvailability.map((a) => [a.appId, a]));
    const expiredOpen = windows.filter((w) => {
      const info = byId.get(w.appId);
      return info && info.category === 'resonance-gated' && !info.launchPermitted;
    });
    if (expiredOpen.length === 0) return;

    for (const win of expiredOpen) {
      const info = byId.get(win.appId)!;
      let capturedWorkingState: Record<string, unknown> = {};
      try {
        const rawState = localStorage.getItem(`automind_resident_draft_${win.appId}_state`);
        if (rawState) capturedWorkingState = JSON.parse(rawState) as Record<string, unknown>;
      } catch {
        // ignore storage read error
      }
      void authFetch(`/api/runtime/apps/${encodeURIComponent(win.appId)}/suspend`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          userId: effectiveUserId,
          reason: `Resonance window closed automatically; exact state bookmarked inside nested phase space.`,
          workingState: capturedWorkingState,
        }),
      });
      setLockedNotice({
        app: info,
        message: `${info.name} stepped back cleanly as its transit window ended. Your exact place and state are bookmarked in its nested phase space and will restore when resonance returns.`,
      });
    }
    const expiredIds = new Set(expiredOpen.map((w) => w.appId));
    setWindows((prev) => prev.filter((w) => !expiredIds.has(w.appId)));
    setActiveWindowId((curr) => (curr && expiredIds.has(curr) ? null : curr));
  }, [appsAvailability, windows, effectiveUserId]);

  // Hydrate cloud personal config from Firestore when signed in
  useEffect(() => {
    if (!user) return;
    let cancelled = false;
    (async () => {
      try {
        const cloud = await loadCloudUserConfig(user.uid);
        if (!cloud || cancelled) return;

        // Sync interface & house settings
        await authFetch('/api/runtime/settings', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            userId: user.uid,
            activeInterfaceView: cloud.activeInterfaceView,
            houseSideMode: cloud.houseSideMode,
            timeGateEnforced: cloud.timeGateEnforced,
          }),
        });

        // Hydrate birth chart onto server if present in Firestore
        if (cloud.birthDate && cloud.birthTime) {
          await authFetch('/api/resonance/profile', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              userId: user.uid,
              name: cloud.displayName || user.displayName || 'Personal Profile',
              date: cloud.birthDate,
              time: cloud.birthTime,
              birthplace: cloud.birthplace || 'Unspecified',
              timezone: cloud.timezone || 'UTC',
              timezoneOffset: cloud.timezoneOffset ?? 0,
              lat: cloud.lat ?? 0,
              lon: cloud.lon ?? 0,
            }),
          });
        }
        if (!cancelled) {
          await refreshAllState();
        }
      } catch (err) {
        console.warn('Cloud user config hydration skipped:', err);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [user, refreshAllState]);

  const syncCloudConfig = useCallback(
    async (nextSettings: HostSettings, nextProfile: PersonalResonanceProfile | null) => {
      if (!user) return;
      try {
        await saveCloudUserConfig(user.uid, {
          email: user.email ?? '',
          displayName: nextProfile?.name ?? user.displayName ?? 'AutoMind User',
          activeInterfaceView: nextSettings.activeInterfaceView,
          houseSideMode: nextSettings.houseSideMode,
          timeGateEnforced: nextSettings.timeGateEnforced,
          driveConnected: Boolean(accessToken),
          birthDate: nextProfile?.birthData.date ?? '',
          birthTime: nextProfile?.birthData.time ?? '',
          birthplace: nextProfile?.birthData.birthplace ?? '',
          timezone: nextProfile?.birthData.timezone ?? 'UTC',
          timezoneOffset: nextProfile?.birthData.timezoneOffset ?? 0,
          lat: nextProfile?.birthData.lat ?? 0,
          lon: nextProfile?.birthData.lon ?? 0,
        });
      } catch (err) {
        console.warn('Firestore profile sync warning:', err);
      }
    },
    [user, accessToken]
  );

  const handleUpdateSettings = useCallback(
    async (patch: Partial<HostSettings>) => {
      const res = await authFetch('/api/runtime/settings', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          userId: effectiveUserId,
          activeInterfaceView: patch.activeInterfaceView,
          houseSideMode: patch.houseSideMode,
          timeGateEnforced: patch.timeGateEnforced,
          defaultZodiac: patch.defaultZodiac,
          clockStyle: patch.clockStyle,
          showDesktopIcons: patch.showDesktopIcons,
          autonomousMaintenanceEnabled: patch.autonomousMaintenanceEnabled,
        }),
      });
      if (res.ok) {
        const data = (await res.json()) as { settings: HostSettings };
        setSettings(data.settings);
        if (patch.activeInterfaceView) {
          setStandaloneSettingsOpen(false);
          setStandaloneModalAppId(null);
        }
        await syncCloudConfig(data.settings, profile);
        await refreshAllState();
      }
    },
    [effectiveUserId, profile, refreshAllState, syncCloudConfig]
  );

  const handleSaveBirthProfile = useCallback(
    async (config: Omit<BirthConfiguration, 'userId'>) => {
      const res = await authFetch('/api/resonance/profile', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...config,
          userId: effectiveUserId,
        }),
      });
      if (res.ok) {
        const data = (await res.json()) as {
          profile: PersonalResonanceProfile;
          liveTransit: LiveTransitState;
          appsAvailability: EvaluatedAppAvailability[];
        };
        setProfile(data.profile);
        setLiveTransit(data.liveTransit);
        setAppsAvailability(data.appsAvailability);
        await syncCloudConfig(settings, data.profile);
      }
    },
    [effectiveUserId, settings, syncCloudConfig]
  );

  const handleClearPersonalData = useCallback(async () => {
    await authFetch(`/api/resonance/profile?userId=${encodeURIComponent(effectiveUserId)}`, {
      method: 'DELETE',
    });
    if (user) {
      try {
        await deleteCloudUserConfig(user.uid);
      } catch (err) {
        console.warn('Firestore delete warning:', err);
      }
    }
    setProfile(null);
    await refreshAllState();
  }, [effectiveUserId, user, refreshAllState]);

  const handleSignIn = useCallback(async () => {
    const res = await googleSignIn();
    setUser(res.user);
    setAccessToken(res.accessToken || null);
  }, []);

  const handleSignOut = useCallback(async () => {
    await logout();
    setUser(null);
    setAccessToken(null);
  }, []);

  // Window Management & Server-Enforced App Launch
  const focusWindow = useCallback((appId: string) => {
    zCounterRef.current += 1;
    const nextZ = zCounterRef.current;
    setWindows((prev) =>
      prev.map((w) => (w.appId === appId ? { ...w, minimized: false, zIndex: nextZ } : w))
    );
    setActiveWindowId(appId);
  }, []);

  const handleLaunchApp = useCallback(
    async (appId: string) => {
      if (SETUP_APP_IDS.has(appId)) {
        setSetupTab(setupTabForApp(appId));
        return;
      }
      const res = await authFetch(`/api/runtime/apps/${encodeURIComponent(appId)}/launch`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          userId: effectiveUserId,
          authIdentity: user?.email ?? effectiveUserId,
        }),
      });
      const data = (await res.json()) as {
        ok?: boolean;
        availability?: EvaluatedAppAvailability;
        restoredBookmark?: RestoredPhaseSpaceBookmark | null;
        error?: string;
      };

      if (res.status === 423 || !data.ok) {
        const appInfo =
          data.availability ?? appsAvailability.find((a) => a.appId === appId) ?? null;
        if (appInfo) {
          setLockedNotice({
            app: appInfo,
            message: data.error ?? appInfo.explanation,
          });
        }
        return;
      }

      if (data.restoredBookmark) {
        setRestoredBookmarks((prev) => ({ ...prev, [appId]: data.restoredBookmark ?? null }));
      }

      const appMeta = data.availability ?? appsAvailability.find((a) => a.appId === appId);
      const title = appMeta?.name ?? appId;
      const iconKey = appMeta?.iconKey ?? 'settings';

      zCounterRef.current += 1;
      const nextZ = zCounterRef.current;

      setWindows((prev) => {
        const existing = prev.find((w) => w.appId === appId);
        if (existing) {
          return prev.map((w) =>
            w.appId === appId ? { ...w, minimized: false, zIndex: nextZ } : w
          );
        }
        return [
          ...prev,
          {
            appId,
            title,
            iconKey,
            minimized: false,
            maximized: false,
            zIndex: nextZ,
          },
        ];
      });
      setActiveWindowId(appId);
    },
    [appsAvailability, effectiveUserId, user]
  );

  const handleMinimizeWindow = useCallback((appId: string) => {
    setWindows((prev) =>
      prev.map((w) => (w.appId === appId ? { ...w, minimized: true } : w))
    );
    setActiveWindowId((curr) => (curr === appId ? null : curr));
  }, []);

  const handleToggleMaximizeWindow = useCallback((appId: string) => {
    setWindows((prev) =>
      prev.map((w) => (w.appId === appId ? { ...w, maximized: !w.maximized } : w))
    );
  }, []);

  const handleCloseWindow = useCallback(
    async (appId: string, workStateNote?: string, workingState?: Record<string, unknown>) => {
      let persistedState = workingState;
      if (!persistedState) {
        try {
          const raw = localStorage.getItem(`automind_resident_draft_${appId}_state`);
          if (raw) persistedState = JSON.parse(raw) as Record<string, unknown>;
        } catch {
          // ignore
        }
      }
      await authFetch(`/api/runtime/apps/${encodeURIComponent(appId)}/suspend`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          userId: effectiveUserId,
          reason: `Closed ${appId} window with nested phase-space bookmark preserved`,
          workStateNote,
          workingState: persistedState,
        }),
      });
      setWindows((prev) => prev.filter((w) => w.appId !== appId));
      setActiveWindowId((curr) => (curr === appId ? null : curr));
    },
    [effectiveUserId]
  );

  const handleOpenSettings = useCallback(
    (section?: string) => {
      const validSections: SettingsSection[] = [
        'interface',
        'profile',
        'google',
        'availability',
        'privacy',
        'diagnostics',
      ];
      const nextSec = validSections.includes(section as SettingsSection)
        ? (section as SettingsSection)
        : 'interface';
      setSettingsSection(nextSec);

      if (settings.activeInterfaceView === 'os') {
        void handleLaunchApp('app-settings');
      } else {
        setStandaloneSettingsOpen(true);
      }
    },
    [handleLaunchApp, settings.activeInterfaceView]
  );

  // Notebook persistence (server + Firestore when signed in)
  const handleSaveNotebookEntry = useCallback(
    async (
      entry: Partial<NotebookEntry> & {
        title: string;
        section: NotebookEntry['section'];
        body: string;
      }
    ) => {
      const res = await authFetch('/api/notebook/entries', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...entry,
          userId: effectiveUserId,
        }),
      });
      if (res.ok) {
        const data = (await res.json()) as { entry: NotebookEntry; entries: NotebookEntry[] };
        setNotebookEntries(data.entries);
        if (user) {
          try {
            await saveCloudNotebookEntry(user.uid, {
              id: data.entry.id,
              title: data.entry.title,
              section: data.entry.section,
              body: data.entry.body,
              linkedGate: data.entry.linkedGate,
              linkedGasKey: data.entry.linkedGasKey,
              diagramKind: data.entry.diagramKind,
            });
          } catch (err) {
            console.warn('Firestore notebook sync warning:', err);
          }
        }
      }
    },
    [effectiveUserId, user]
  );

  const handleDeleteNotebookEntry = useCallback(
    async (entryId: string) => {
      const res = await authFetch(
        `/api/notebook/entries/${encodeURIComponent(entryId)}?userId=${encodeURIComponent(
          effectiveUserId
        )}`,
        { method: 'DELETE' }
      );
      if (res.ok) {
        const data = (await res.json()) as { entries: NotebookEntry[] };
        setNotebookEntries(data.entries);
        if (user) {
          try {
            await deleteCloudNotebookEntry(entryId);
          } catch (err) {
            console.warn('Firestore notebook delete warning:', err);
          }
        }
      }
    },
    [effectiveUserId, user]
  );

  const handleSendGateToNotebook = useCallback(
    (gate: number, summary: string) => {
      setNotebookDraftSeed({ gate, note: summary });
      if (settings.activeInterfaceView === 'os') {
        void handleLaunchApp('app-notebook');
      } else {
        void handleSaveNotebookEntry({
          title: `Gate ${gate} BodyGraph Observation`,
          section: 'Positional Diagrams',
          body: summary,
          linkedGate: gate,
          diagramKind: 'waveform',
        });
      }
    },
    [handleLaunchApp, handleSaveNotebookEntry, settings.activeInterfaceView]
  );

  const handleSendAddressToNotebook = useCallback(
    (title: string, gasKey: string, sentence: string) => {
      void handleSaveNotebookEntry({
        title,
        section: 'Address Grammar',
        body: `${sentence}\n\nCanonical 5-Base Coordinate: ${gasKey}`,
        linkedGasKey: gasKey,
        diagramKind: 'phase-orbit',
      });
      if (settings.activeInterfaceView === 'os') {
        void handleLaunchApp('app-notebook');
      }
    },
    [handleLaunchApp, handleSaveNotebookEntry, settings.activeInterfaceView]
  );

  const renderAppContent = (appId: string) => {
    const appInfo = appsAvailability.find((a) => a.appId === appId);
    const recoverSingleWindow = () => {
      setWindows((prev) => prev.filter((w) => w.appId !== appId));
      setStandaloneModalAppId((curr) => (curr === appId ? null : curr));
      void refreshAllState();
    };

    const inner = (() => {
      switch (appId) {
        case 'app-terminal':
          return (
            <LinuxTerminalApp
              userId={effectiveUserId}
              onLaunchApp={(targetAppId) => void handleLaunchApp(targetAppId)}
            />
          );
        case 'app-youniverse-browser':
          return (
            <YouniverseStudioBrowserApp
              userId={effectiveUserId}
              installedApps={installedApps}
              onLaunchApp={(targetAppId) => void handleLaunchApp(targetAppId)}
              onCompositionCreated={() => void refreshAllState()}
            />
          );
        case 'app-resonance-network':
          return (
            <ResonanceNetworkApp
              userId={effectiveUserId}
              profile={profile}
              defaultZodiac={settings.defaultZodiac ?? 'tropical'}
              calculationAudit={calculationAudit}
              onOpenSettings={handleOpenSettings}
              onOpenBodyGraph={() => void handleLaunchApp('app-bodygraph')}
              onLaunchApp={(targetAppId) => void handleLaunchApp(targetAppId)}
              onProfileUpdated={refreshAllState}
            />
          );
        case 'app-notebook':
          return (
            <NotebookExperience
              userId={effectiveUserId}
              profile={profile}
              liveTransit={liveTransit}
              entries={notebookEntries}
              installedApps={installedApps}
              onSaveEntry={handleSaveNotebookEntry}
              onDeleteEntry={handleDeleteNotebookEntry}
              onOpenSettings={handleOpenSettings}
              onQuickOpenApp={(targetAppId) => void handleLaunchApp(targetAppId)}
              draftSeed={notebookDraftSeed}
            />
          );
        case 'app-bodygraph':
          return (
            <BodyGraphExperience
              profile={profile}
              liveTransit={liveTransit}
              defaultZodiac={settings.defaultZodiac ?? 'tropical'}
              appsAvailability={interfaceApps}
              onOpenSettings={handleOpenSettings}
              onQuickOpenApp={(targetAppId) => void handleLaunchApp(targetAppId)}
              onSendGateToNotebook={handleSendGateToNotebook}
            />
          );
        case 'app-availability':
          return (
            <AvailabilityTimelineApp
              profile={profile}
              apps={interfaceApps}
              liveTransit={liveTransit}
              onLaunchApp={handleLaunchApp}
              onRefresh={refreshAllState}
              onOpenSettings={handleOpenSettings}
            />
          );
        case 'app-indiverse':
          return (
            <IndiverseApp
              ownerIdentity={user?.email ?? profile?.name ?? effectiveUserId}
              houseSideMode={settings.houseSideMode}
              onSendAddressToNotebook={handleSendAddressToNotebook}
            />
          );
        case 'app-ingestor':
        case 'app-file-ingestor':
          return <FileIngestorApp onOverviewChanged={() => void refreshAllState()} />;
        case 'app-assembler':
        case 'app-auto-assembler':
          return <AssemblerStudioApp />;
        case 'app-drive-vault':
          return (
            <DriveVaultApp
              user={user}
              accessToken={accessToken}
              onSignIn={handleSignIn}
              onIngestSuccess={() => void refreshAllState()}
            />
          );
        case 'app-settings':
          return (
            <SettingsApp
              initialSection={settingsSection}
              user={user}
              accessToken={accessToken}
              settings={settings}
              profile={profile}
              appsAvailability={interfaceApps}
              calculationAudit={calculationAudit}
              onUpdateSettings={handleUpdateSettings}
              onSaveBirthProfile={handleSaveBirthProfile}
              onClearPersonalData={handleClearPersonalData}
              onSignIn={handleSignIn}
              onSignOut={handleSignOut}
            />
          );
        default: {
          if (appInfo && appInfo.isDynamicApp) {
            const matchedInstalled = installedApps.find((inst) => inst.id === appInfo.installedAppId) ?? null;
            return (
              <ConstructedAppExperience
                userId={effectiveUserId}
                app={appInfo}
                profile={profile}
                installedRecord={matchedInstalled}
                onSaveToNotebook={async (title, body, gate) => {
                  await handleSaveNotebookEntry({
                    title,
                    section: 'Consciousness Lab',
                    body,
                    linkedGate: gate ?? null,
                    diagramKind: 'waveform',
                  });
                }}
                onOpenInterface={(view) => void handleUpdateSettings({ activeInterfaceView: view })}
                onRefreshSharedApps={refreshAllState}
              />
            );
          }
          if (appInfo && appInfo.category === 'resonance-gated') {
            return (
              <ResonanceGatedWorkspace
                userId={effectiveUserId}
                app={appInfo}
                profile={profile}
                restoredBookmark={restoredBookmarks[appInfo.appId] ?? null}
                onSuspendAndClose={async (id, note, workingState) => {
                  await handleCloseWindow(id, note, workingState);
                }}
                onSaveToNotebook={async (title, body, gate) => {
                  await handleSaveNotebookEntry({
                    title,
                    section: 'Field Notes',
                    body,
                    linkedGate: gate ?? null,
                    diagramKind: 'waveform',
                  });
                }}
              />
            );
          }
          return (
            <div className="p-6 text-sm text-[#B5A0CB]">
              Application workspace ready.
            </div>
          );
        }
      }
    })();

    return (
      <ErrorBoundary scopeLabel={appInfo?.name ?? appId} onRecover={recoverSingleWindow}>
        {inner}
      </ErrorBoundary>
    );
  };

  // Standalone Settings Modal when active interface is Notebook or BodyGraph
  const renderStandaloneSettingsModal = () =>
    standaloneSettingsOpen ? (
      <div className="fixed inset-0 z-50 bg-[#07050C]/85 backdrop-blur-sm flex items-center justify-center p-0 sm:p-6">
        <div className="w-full h-[100dvh] sm:max-w-5xl sm:h-[92dvh] rounded-none sm:rounded-2xl overflow-hidden border-0 sm:border border-[#563A87] bg-[#0E0A17] shadow-2xl flex flex-col">
          <div className="h-13 sm:h-11 px-4 bg-[#171028] border-b border-[#2F214A] flex items-center justify-between shrink-0">
            <span className="text-base sm:text-sm font-semibold text-[#F7F1FC]">AutoMind Settings</span>
            <button
              type="button"
              onClick={() => setStandaloneSettingsOpen(false)}
              className="min-w-[44px] min-h-[44px] sm:min-w-[36px] sm:min-h-[36px] flex items-center justify-center rounded-xl hover:bg-[#312050] text-[#DFC8F7]"
              title="Close Settings"
            >
              <X className="w-5 h-5 sm:w-4 sm:h-4" />
            </button>
          </div>
          <div className="flex-1 min-h-0 overflow-hidden">
            <SettingsApp
              initialSection={settingsSection}
              user={user}
              accessToken={accessToken}
              settings={settings}
              profile={profile}
              appsAvailability={interfaceApps}
              calculationAudit={calculationAudit}
              onUpdateSettings={handleUpdateSettings}
              onSaveBirthProfile={handleSaveBirthProfile}
              onClearPersonalData={handleClearPersonalData}
              onSignIn={handleSignIn}
              onSignOut={handleSignOut}
            />
          </div>
        </div>
      </div>
    ) : null;

  // Unified shared-computer overlay modal when opening another app inside standalone Notebook or BodyGraph
  const renderStandaloneAppModal = () => {
    if (!standaloneModalAppId) return null;
    const appMeta = appsAvailability.find((a) => a.appId === standaloneModalAppId);
    return (
      <div className="fixed inset-0 z-50 bg-[#07050C]/85 backdrop-blur-sm flex items-center justify-center p-0 sm:p-6">
        <div className="w-full h-[100dvh] sm:max-w-5xl sm:h-[92dvh] rounded-none sm:rounded-2xl overflow-hidden border-0 sm:border border-[#563A87] bg-[#0E0A17] shadow-2xl flex flex-col">
          <div className="h-13 sm:h-11 px-4 bg-[#171028] border-b border-[#2F214A] flex items-center justify-between shrink-0">
            <span className="text-base sm:text-sm font-semibold text-[#F7F1FC] truncate">
              {appMeta?.name ?? standaloneModalAppId}
            </span>
            <button
              type="button"
              onClick={() => setStandaloneModalAppId(null)}
              className="min-w-[44px] min-h-[44px] sm:min-w-[36px] sm:min-h-[36px] flex items-center justify-center rounded-xl hover:bg-[#312050] text-[#DFC8F7]"
              title="Close window"
            >
              <X className="w-5 h-5 sm:w-4 sm:h-4" />
            </button>
          </div>
          <div className="flex-1 min-h-0 overflow-hidden">{renderAppContent(standaloneModalAppId)}</div>
        </div>
      </div>
    );
  };

  const activeWinTitle =
    windows.find((w) => w.appId === activeWindowId && !w.minimized)?.title ?? null;

  const renderSetupLayer = () =>
    setupTab ? (
      <SetupLayer
        tab={setupTab}
        onChangeTab={setSetupTab}
        onClose={() => setSetupTab(null)}
        onOverviewChanged={() => void refreshAllState()}
      />
    ) : null;

  const renderIndiverseCurtain = () => (
    <IndiversePullDownCurtain
      open={indiverseCurtainOpen}
      onClose={() => setIndiverseCurtainOpen(false)}
      profile={profile}
      activeAppTitle={activeWinTitle}
      activeAppCount={windows.length}
    />
  );

  // Four presentations of the exact SAME computer (switched exclusively in Settings → Interface)
  if (settings.activeInterfaceView === 'notebook') {
    return (
      <div className="h-[100dvh] w-full overflow-hidden bg-[#0E0A17] flex flex-col">
        <div className="flex justify-center bg-[#0C0815] border-b border-[#261B3D] shrink-0">
          <button
            type="button"
            onClick={() => setIndiverseCurtainOpen(true)}
            className="px-4 py-1 text-[11px] font-semibold text-[#D8B4FE] hover:text-white"
          >
            ▾ Pull Down · Indiverse Agent Reality ▾
          </button>
        </div>
        <div className="flex-1 min-h-0 overflow-hidden">
          <NotebookExperience
            standalone
            userId={effectiveUserId}
            profile={profile}
            liveTransit={liveTransit}
            entries={notebookEntries}
            installedApps={installedApps}
            onSaveEntry={handleSaveNotebookEntry}
            onDeleteEntry={handleDeleteNotebookEntry}
            onOpenSettings={handleOpenSettings}
            onQuickOpenApp={(appId) => setStandaloneModalAppId(appId)}
            draftSeed={notebookDraftSeed}
          />
        </div>
        <div className="shrink-0 bg-[#0C0815] border-t border-[#261B3D]">
          <InterfaceAppRail
            mode="notebook"
            apps={interfaceApps}
            profile={profile}
            userId={effectiveUserId}
            onOpenApp={(appId) => setStandaloneModalAppId(appId)}
            onSwitchInterface={(view) => void handleUpdateSettings({ activeInterfaceView: view })}
            onOpenSetup={() => setSetupTab('assembler')}
            onSendGateToNotebook={handleSendGateToNotebook}
          />
        </div>
        {renderStandaloneSettingsModal()}
        {renderSetupLayer()}
        {renderStandaloneAppModal()}
        {renderIndiverseCurtain()}
      </div>
    );
  }

  if (settings.activeInterfaceView === 'bodygraph') {
    return (
      <div className="h-[100dvh] w-full overflow-hidden bg-[#0E0A17] flex flex-col">
        <div className="flex justify-center bg-[#0C0815] border-b border-[#261B3D] shrink-0">
          <button
            type="button"
            onClick={() => setIndiverseCurtainOpen(true)}
            className="px-4 py-1 text-[11px] font-semibold text-[#D8B4FE] hover:text-white"
          >
            ▾ Pull Down · Indiverse Agent Reality ▾
          </button>
        </div>
        <div className="flex-1 min-h-0 overflow-hidden">
          <BodyGraphExperience
            standalone
            profile={profile}
            liveTransit={liveTransit}
            defaultZodiac={settings.defaultZodiac ?? 'tropical'}
            appsAvailability={interfaceApps}
            onOpenSettings={handleOpenSettings}
            onQuickOpenApp={(appId) => setStandaloneModalAppId(appId)}
            onSendGateToNotebook={handleSendGateToNotebook}
          />
        </div>
        <div className="shrink-0 bg-[#0C0815] border-t border-[#261B3D]">
          <InterfaceAppRail
            mode="bodygraph"
            apps={interfaceApps}
            profile={profile}
            userId={effectiveUserId}
            onOpenApp={(appId) => setStandaloneModalAppId(appId)}
            onSwitchInterface={(view) => void handleUpdateSettings({ activeInterfaceView: view })}
            onOpenSetup={() => setSetupTab('assembler')}
            onSendGateToNotebook={handleSendGateToNotebook}
          />
        </div>
        {renderStandaloneSettingsModal()}
        {renderSetupLayer()}
        {renderStandaloneAppModal()}
        {renderIndiverseCurtain()}
      </div>
    );
  }

  // Fourth interface: Gaming Computer — the Indiverse world runs the whole time, same apps on top
  if (settings.activeInterfaceView === 'gaming') {
    return (
      <div className="h-[100dvh] w-full overflow-hidden bg-[#0A0712]">
        <IndiversePullDownCurtain
          open
          persistent
          onClose={() => undefined}
          profile={profile}
          activeAppTitle={activeWinTitle}
          activeAppCount={windows.length}
        >
          <InterfaceAppRail
            mode="gaming"
            apps={interfaceApps}
            profile={profile}
            userId={effectiveUserId}
            onOpenApp={(appId) => setStandaloneModalAppId(appId)}
            onSwitchInterface={(view) => void handleUpdateSettings({ activeInterfaceView: view })}
            onOpenSetup={() => setSetupTab('assembler')}
          />
        </IndiversePullDownCurtain>
        {renderStandaloneSettingsModal()}
        {renderSetupLayer()}
        {renderStandaloneAppModal()}
      </div>
    );
  }

  // Default Experience: OS Desktop Computer
  return (
    <>
      <OSDesktopShell
        user={user}
        profile={profile}
        settings={settings}
        positionalClock={positionalClock}
        apps={interfaceApps}
        notebookEntries={notebookEntries}
        windows={windows}
        activeWindowId={activeWindowId}
        lockedNotice={lockedNotice}
        onDismissLockedNotice={() => setLockedNotice(null)}
        onLaunchApp={handleLaunchApp}
        onFocusWindow={focusWindow}
        onMinimizeWindow={handleMinimizeWindow}
        onToggleMaximizeWindow={handleToggleMaximizeWindow}
        onCloseWindow={handleCloseWindow}
        onOpenSettings={handleOpenSettings}
        onOpenIndiverseCurtain={() => setIndiverseCurtainOpen(true)}
        onSwitchInterface={(view) => void handleUpdateSettings({ activeInterfaceView: view })}
            onOpenSetup={() => setSetupTab('assembler')}
        renderWindowContent={renderAppContent}
      />
      {renderIndiverseCurtain()}
      {renderSetupLayer()}
    </>
  );
}

export default function App() {
  return (
    <ErrorBoundary scopeLabel="AutoMind Host">
      <AutoMindComputer />
    </ErrorBoundary>
  );
}
