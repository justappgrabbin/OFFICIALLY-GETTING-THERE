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
import { ResonanceGatedWorkspace } from './components/ResonanceGatedWorkspace.tsx';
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
  LiveTransitState,
  NotebookEntry,
  PersonalResonanceProfile,
} from './types/automind.ts';

const DEFAULT_SETTINGS: HostSettings = {
  activeInterfaceView: 'os',
  houseSideMode: '12-house',
  timeGateEnforced: true,
  updatedAt: new Date().toISOString(),
};

function AutoMindComputer() {
  const [user, setUser] = useState<User | null>(null);
  const [accessToken, setAccessToken] = useState<string | null>(null);
  const [settings, setSettings] = useState<HostSettings>(DEFAULT_SETTINGS);
  const [profile, setProfile] = useState<PersonalResonanceProfile | null>(null);
  const [liveTransit, setLiveTransit] = useState<LiveTransitState | null>(null);
  const [calculationAudit, setCalculationAudit] = useState<CalculationAuditItem[]>([]);
  const [appsAvailability, setAppsAvailability] = useState<EvaluatedAppAvailability[]>([]);
  const [notebookEntries, setNotebookEntries] = useState<NotebookEntry[]>([]);
  const [notebookDraftSeed, setNotebookDraftSeed] = useState<{ gate?: number; note?: string } | null>(null);

  // OS Window Manager state (preserved even if user temporarily switches to Notebook or BodyGraph presentation)
  const [windows, setWindows] = useState<OSWindowItem[]>([]);
  const [activeWindowId, setActiveWindowId] = useState<string | null>(null);
  const zCounterRef = useRef(20);
  const [settingsSection, setSettingsSection] = useState<SettingsSection>('interface');
  const [standaloneSettingsOpen, setStandaloneSettingsOpen] = useState(false);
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
    const [setRes, profRes, availRes, nbRes] = await Promise.all([
      authFetch(`/api/runtime/settings?userId=${uid}`),
      authFetch(`/api/resonance/profile?userId=${uid}`),
      authFetch(`/api/resonance/apps/availability?userId=${uid}`),
      authFetch(`/api/notebook/entries?userId=${uid}`),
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
        liveTransit: LiveTransitState | null;
      };
      setAppsAvailability(data.apps ?? []);
      if (data.liveTransit) setLiveTransit(data.liveTransit);
    }
    if (nbRes.ok) {
      const data = (await nbRes.json()) as { entries: NotebookEntry[] };
      setNotebookEntries(data.entries ?? []);
    }
  }, [effectiveUserId]);

  useEffect(() => {
    void refreshAllState();
  }, [refreshAllState]);

  // Periodic transit & availability refresh (every 60s)
  useEffect(() => {
    const interval = window.setInterval(async () => {
      const res = await authFetch(
        `/api/resonance/apps/availability?userId=${encodeURIComponent(effectiveUserId)}`
      );
      if (res.ok) {
        const data = (await res.json()) as {
          apps: EvaluatedAppAvailability[];
          liveTransit: LiveTransitState | null;
        };
        setAppsAvailability(data.apps ?? []);
        if (data.liveTransit) setLiveTransit(data.liveTransit);
      }
    }, 60000);
    return () => window.clearInterval(interval);
  }, [effectiveUserId]);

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
        }),
      });
      if (res.ok) {
        const data = (await res.json()) as { settings: HostSettings };
        setSettings(data.settings);
        if (patch.activeInterfaceView) {
          setStandaloneSettingsOpen(false);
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
    async (appId: string, workStateNote?: string) => {
      await authFetch(`/api/runtime/apps/${encodeURIComponent(appId)}/suspend`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          userId: effectiveUserId,
          reason: `Closed ${appId} window with state preserved`,
          workStateNote,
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
    switch (appId) {
      case 'app-resonance-network':
        return (
          <ResonanceNetworkApp
            userId={effectiveUserId}
            profile={profile}
            calculationAudit={calculationAudit}
            onOpenSettings={handleOpenSettings}
            onOpenBodyGraph={() => void handleLaunchApp('app-bodygraph')}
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
            onSaveEntry={handleSaveNotebookEntry}
            onDeleteEntry={handleDeleteNotebookEntry}
            onOpenSettings={handleOpenSettings}
            draftSeed={notebookDraftSeed}
          />
        );
      case 'app-bodygraph':
        return (
          <BodyGraphExperience
            profile={profile}
            liveTransit={liveTransit}
            onOpenSettings={handleOpenSettings}
            onSendGateToNotebook={handleSendGateToNotebook}
          />
        );
      case 'app-availability':
        return (
          <AvailabilityTimelineApp
            profile={profile}
            apps={appsAvailability}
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
      case 'app-file-ingestor':
        return <FileIngestorApp onOverviewChanged={() => void refreshAllState()} />;
      case 'app-auto-assembler':
        return <AutoAssemblerApp />;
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
            appsAvailability={appsAvailability}
            onUpdateSettings={handleUpdateSettings}
            onSaveBirthProfile={handleSaveBirthProfile}
            onClearPersonalData={handleClearPersonalData}
            onSignIn={handleSignIn}
            onSignOut={handleSignOut}
          />
        );
      default: {
        const appInfo = appsAvailability.find((a) => a.appId === appId);
        if (appInfo && appInfo.category === 'resonance-gated') {
          return (
            <ResonanceGatedWorkspace
              userId={effectiveUserId}
              app={appInfo}
              onSuspendAndClose={async (id, note) => {
                await handleCloseWindow(id, note);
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
  };

  // Standalone Settings Modal when active interface is Notebook or BodyGraph
  const renderStandaloneSettingsModal = () =>
    standaloneSettingsOpen ? (
      <div className="fixed inset-0 z-50 bg-[#07050C]/80 backdrop-blur-sm flex items-center justify-center p-2 sm:p-6">
        <div className="w-full max-w-5xl h-[90vh] rounded-2xl overflow-hidden border border-[#563A87] bg-[#0E0A17] shadow-2xl flex flex-col">
          <div className="h-10 px-4 bg-[#171028] border-b border-[#2F214A] flex items-center justify-between">
            <span className="text-xs font-semibold text-[#F7F1FC]">AutoMind Settings</span>
            <button
              type="button"
              onClick={() => setStandaloneSettingsOpen(false)}
              className="p-1 rounded-md hover:bg-[#312050] text-[#DFC8F7]"
              title="Close Settings"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
          <div className="flex-1 overflow-hidden">
            <SettingsApp
              initialSection={settingsSection}
              user={user}
              accessToken={accessToken}
              settings={settings}
              profile={profile}
              appsAvailability={appsAvailability}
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

  // Three presentations of the exact SAME computer (switched exclusively in Settings → Interface)
  if (settings.activeInterfaceView === 'notebook') {
    return (
      <div className="h-screen w-full overflow-hidden bg-[#0E0A17]">
        <NotebookExperience
          standalone
          userId={effectiveUserId}
          profile={profile}
          liveTransit={liveTransit}
          entries={notebookEntries}
          onSaveEntry={handleSaveNotebookEntry}
          onDeleteEntry={handleDeleteNotebookEntry}
          onOpenSettings={handleOpenSettings}
          draftSeed={notebookDraftSeed}
        />
        {renderStandaloneSettingsModal()}
      </div>
    );
  }

  if (settings.activeInterfaceView === 'bodygraph') {
    return (
      <div className="h-screen w-full overflow-hidden bg-[#0E0A17]">
        <BodyGraphExperience
          standalone
          profile={profile}
          liveTransit={liveTransit}
          onOpenSettings={handleOpenSettings}
          onSendGateToNotebook={handleSendGateToNotebook}
        />
        {renderStandaloneSettingsModal()}
      </div>
    );
  }

  // Default Experience: OS Desktop Computer
  return (
    <OSDesktopShell
      user={user}
      profile={profile}
      apps={appsAvailability}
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
      renderWindowContent={renderAppContent}
    />
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <AutoMindComputer />
    </ErrorBoundary>
  );
}
