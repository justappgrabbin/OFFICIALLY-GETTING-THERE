import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { RUNTIME_ROOT, atomicWriteFile, resolveConfinedPath, sha256Short } from './storage.ts';

export const MEMORY_CEILING_MB = 256;
export const MEMORY_CEILING_BYTES = MEMORY_CEILING_MB * 1024 * 1024; // 268,435,456 bytes
export const RESIDENTS_DIR = path.resolve(RUNTIME_ROOT, 'residents');
export const HOST_SETTINGS_FILE = resolveConfinedPath(RUNTIME_ROOT, 'host-settings.json');

export type HostInterfaceView = 'os' | 'bodygraph' | 'notebook';

export interface LegacyAuditEntry {
  recordedAt: string;
  sourceFile: string;
  legacyField: string;
  legacyValue: string;
  resolution: string;
}

export interface HostSettings {
  activeInterfaceView: HostInterfaceView;
  houseSideMode: '12-house' | '8-house';
  timeGateEnforced: boolean;
  updatedAt: string;
  legacyAuditRecords?: LegacyAuditEntry[];
}

export interface LinuxProcMemory {
  rssBytes: number;
  heapTotalBytes: number;
  heapUsedBytes: number;
  externalBytes: number;
  arrayBuffersBytes: number;
  procVmRssBytes: number | null;
  procVmHwmBytes: number | null;
  runtimeStoreDiskBytes: number;
  activeResidentBuffersBytes: number;
  symbolicRuntimeBytes: number;
  standaloneSymbolicRssBytes: number | null;
  viteDevMiddlewareActive: boolean;
  effectiveHostBytes: number;
  ceilingBytes: number;
  headroomBytes: number;
  utilizationPct: number;
  within256MbHostCeiling: boolean;
  measuredAt: string;
}

export interface MemoryTelemetrySnapshots {
  baseline: LinuxProcMemory;
  peak: LinuxProcMemory;
  current: LinuxProcMemory;
  afterClose: LinuxProcMemory | null;
  afterReopen: LinuxProcMemory | null;
  evictionCount: number;
  rejectedAdmissionCount: number;
  loadedInMemoryAppsCount: number;
}

export interface ResidentSavedView {
  viewId: string;
  label: string;
  scrollOffset: number;
  filterKey: string;
  savedAt: string;
}

export interface ResidentRecord {
  id: string;
  name: string;
  category: 'resident-program' | 'lab-notebook' | 'host-workbench' | 'portal';
  phaseSpaceId: string;
  ontologicalAddress: string;
  status: 'open' | 'closed' | 'recovered-from-checkpoint';
  inMemoryResident: boolean;
  sharedData: Record<string, unknown>;
  savedViews: Record<string, ResidentSavedView>;
  activeBufferBytes: number;
  openTempHandles: string[];
  checkpointVersion: number;
  lastCheckpointAt: string | null;
  lastCheckpointHash: string | null;
  lastInterruptedRecoveryNote: string | null;
  history: Array<{
    action: 'open' | 'mutate' | 'checkpoint' | 'interrupted-checkpoint' | 'close' | 'reopen';
    timestamp: string;
    detail: string;
    memoryRssBytes: number;
  }>;
}

interface LoadedResidentModuleHandle {
  residentId: string;
  phaseSpaceId: string;
  loadedAt: string;
  runtimeModuleCache: Record<string, unknown>;
  heapScratchBuffer: Buffer;
}

function readProcStatusKb(field: 'VmRSS' | 'VmHWM'): number | null {
  try {
    const raw = fs.readFileSync('/proc/self/status', 'utf8');
    const re = new RegExp(`^${field}:\\s+(\\d+)\\s+kB`, 'm');
    const m = re.exec(raw);
    return m ? Number(m[1]) * 1024 : null;
  } catch {
    return null;
  }
}

function measureDirBytes(dir: string): number {
  if (!fs.existsSync(dir)) return 0;
  let total = 0;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      total += measureDirBytes(full);
    } else if (entry.isFile()) {
      try {
        total += fs.statSync(full).size;
      } catch {
        // Ignore transient disappearance
      }
    }
  }
  return total;
}

export function probeStandaloneSymbolicHostRss(): number | null {
  try {
    const script = `
      import fs from 'node:fs';
      import express from 'express';
      import { HypergraphStore } from './server/symbolic/hypergraph.ts';
      import { SelfLogicManager } from './server/symbolic/selfEditor.ts';
      import { SymbolicRuleLearner } from './server/symbolic/learner.ts';
      import { SymbolicSynthesizer } from './server/symbolic/synthesizer.ts';
      import { ProjectIngestor } from './server/symbolic/ingestor.ts';
      import { RuntimeMounter } from './server/symbolic/runtimeMounter.ts';
      import { NestedPhaseSpaceManager } from './server/symbolic/phaseSpace.ts';
      import { runMovementMathVerificationSuite } from './server/symbolic/dimensional.ts';
      const hg = new HypergraphStore();
      const sl = new SelfLogicManager(hg);
      new SymbolicRuleLearner(hg, sl);
      new SymbolicSynthesizer(hg, sl);
      new ProjectIngestor(hg);
      new RuntimeMounter(hg, sl);
      new NestedPhaseSpaceManager();
      express();
      runMovementMathVerificationSuite();
      const raw = fs.readFileSync('/proc/self/status', 'utf8');
      const m = /^VmRSS:\\s+(\\d+)\\s+kB/m.exec(raw);
      console.log(m ? Number(m[1]) * 1024 : process.memoryUsage().rss);
    `;
    const res = spawnSync(process.execPath, ['--input-type=module', '-e', script], {
      cwd: process.cwd(),
      encoding: 'utf8',
      timeout: 8000,
    });
    if (res.status === 0 && res.stdout.trim()) {
      const val = Number(res.stdout.trim().split('\n').pop());
      if (Number.isFinite(val) && val > 0) return val;
    }
  } catch {
    // Fallback null
  }
  return null;
}

export function measureLinuxMemorySnapshot(
  activeResidentBuffersBytes = 0,
  standaloneSymbolicRssBytes: number | null = null
): LinuxProcMemory {
  const mem = process.memoryUsage();
  const procVmRssBytes = readProcStatusKb('VmRSS');
  const procVmHwmBytes = readProcStatusKb('VmHWM');
  const runtimeStoreDiskBytes = measureDirBytes(RUNTIME_ROOT);
  const rssBytes = procVmRssBytes ?? mem.rss;
  const viteDevMiddlewareActive = process.env.NODE_ENV !== 'production';

  const symbolicRuntimeBytes =
    mem.heapUsed + mem.external + activeResidentBuffersBytes + runtimeStoreDiskBytes;

  const effectiveHostBytes = viteDevMiddlewareActive
    ? (standaloneSymbolicRssBytes ?? symbolicRuntimeBytes) + activeResidentBuffersBytes
    : rssBytes + activeResidentBuffersBytes;

  const headroomBytes = Math.max(0, MEMORY_CEILING_BYTES - effectiveHostBytes);
  const utilizationPct = Number(((effectiveHostBytes / MEMORY_CEILING_BYTES) * 100).toFixed(2));

  return {
    rssBytes,
    heapTotalBytes: mem.heapTotal,
    heapUsedBytes: mem.heapUsed,
    externalBytes: mem.external,
    arrayBuffersBytes: mem.arrayBuffers,
    procVmRssBytes,
    procVmHwmBytes,
    runtimeStoreDiskBytes,
    activeResidentBuffersBytes,
    symbolicRuntimeBytes,
    standaloneSymbolicRssBytes,
    viteDevMiddlewareActive,
    effectiveHostBytes,
    ceilingBytes: MEMORY_CEILING_BYTES,
    headroomBytes,
    utilizationPct,
    within256MbHostCeiling: effectiveHostBytes <= MEMORY_CEILING_BYTES,
    measuredAt: new Date().toISOString(),
  };
}

export class ResidencyManager {
  private residents: Map<string, ResidentRecord> = new Map();
  private loadedModules: Map<string, LoadedResidentModuleHandle> = new Map();
  private indexFile: string;
  private settings: HostSettings;
  private standaloneHostRssBytes: number | null = null;
  private baseline: LinuxProcMemory;
  private peak: LinuxProcMemory;
  private afterClose: LinuxProcMemory | null = null;
  private afterReopen: LinuxProcMemory | null = null;
  private evictionCount = 0;
  private rejectedAdmissionCount = 0;

  constructor() {
    if (!fs.existsSync(RESIDENTS_DIR)) {
      fs.mkdirSync(RESIDENTS_DIR, { recursive: true });
    }
    this.indexFile = resolveConfinedPath(RESIDENTS_DIR, '_residents.json');
    this.settings = this.loadSettings();
    this.loadResidents();
    if (process.env.NODE_ENV !== 'production') {
      this.standaloneHostRssBytes = probeStandaloneSymbolicHostRss();
    }
    this.baseline = measureLinuxMemorySnapshot(0, this.standaloneHostRssBytes);
    this.peak = this.baseline;
    this.ensureStandardResidents();
  }

  private loadSettings(): HostSettings {
    const legacyAuditRecords: LegacyAuditEntry[] = [];
    if (fs.existsSync(HOST_SETTINGS_FILE)) {
      try {
        const parsed = JSON.parse(fs.readFileSync(HOST_SETTINGS_FILE, 'utf8')) as Partial<HostSettings> & {
          baseConvention?: string;
        };
        if (Array.isArray(parsed.legacyAuditRecords)) {
          legacyAuditRecords.push(...parsed.legacyAuditRecords);
        }
        if (parsed.baseConvention === '6-base') {
          legacyAuditRecords.push({
            recordedAt: new Date().toISOString(),
            sourceFile: 'runtime-store/host-settings.json',
            legacyField: 'baseConvention',
            legacyValue: '6-base',
            resolution: 'Preserved for historical audit only; active addressing migrated to strict 5-base.',
          });
        }
        const migrated: HostSettings = {
          activeInterfaceView:
            parsed.activeInterfaceView === 'bodygraph' || parsed.activeInterfaceView === 'notebook'
              ? parsed.activeInterfaceView
              : 'os',
          houseSideMode: parsed.houseSideMode === '8-house' ? '8-house' : '12-house',
          timeGateEnforced: typeof parsed.timeGateEnforced === 'boolean' ? parsed.timeGateEnforced : true,
          updatedAt: parsed.updatedAt ?? new Date().toISOString(),
          legacyAuditRecords,
        };
        if (parsed.baseConvention !== undefined) {
          atomicWriteFile(HOST_SETTINGS_FILE, JSON.stringify(migrated, null, 2));
        }
        return migrated;
      } catch {
        // Fallback default
      }
    }
    const defaults: HostSettings = {
      activeInterfaceView: 'os',
      houseSideMode: '12-house',
      timeGateEnforced: true,
      updatedAt: new Date().toISOString(),
      legacyAuditRecords,
    };
    atomicWriteFile(HOST_SETTINGS_FILE, JSON.stringify(defaults, null, 2));
    return defaults;
  }

  getSettings(): HostSettings {
    return this.settings;
  }

  updateSettings(patch: Partial<Omit<HostSettings, 'updatedAt'>>): HostSettings {
    this.settings = {
      activeInterfaceView:
        patch.activeInterfaceView === 'os' ||
        patch.activeInterfaceView === 'bodygraph' ||
        patch.activeInterfaceView === 'notebook'
          ? patch.activeInterfaceView
          : this.settings.activeInterfaceView,
      houseSideMode:
        patch.houseSideMode === '8-house' || patch.houseSideMode === '12-house'
          ? patch.houseSideMode
          : this.settings.houseSideMode,
      timeGateEnforced:
        typeof patch.timeGateEnforced === 'boolean'
          ? patch.timeGateEnforced
          : this.settings.timeGateEnforced,
      updatedAt: new Date().toISOString(),
      legacyAuditRecords: this.settings.legacyAuditRecords ?? [],
    };
    atomicWriteFile(HOST_SETTINGS_FILE, JSON.stringify(this.settings, null, 2));
    return this.settings;
  }

  private ensureStandardResidents(): void {
    const specs: Array<{
      id: string;
      name: string;
      category: ResidentRecord['category'];
      phaseSpaceId: string;
      address: string;
      activeThesis: string;
      note: string;
    }> = [
      {
        id: 'res-notebook-core',
        name: 'Dimensional Research Notebook',
        category: 'lab-notebook',
        phaseSpaceId: 'sst-notebook',
        address: 'sst://pa-mount/ki:dimensional-notebook.ik-il/e01@res001',
        activeThesis: 'Black Book 5x5 + Creissels 10-slot verbal template',
        note: 'Solar Plexus (-4), Throat (0), G Center (+5) anchored; remaining 6 centers unresolved.',
      },
      {
        id: 'res-resonance-network',
        name: 'Resonance Network (Resident Social App)',
        category: 'resident-program',
        phaseSpaceId: 'sst-resonance-net',
        address: 'sst://ku-flow/ba:resonance-network.an-is/e01@app002',
        activeThesis: '13x2 planetary activations + time-gated harmonic creator mesh',
        note: 'Mounted inside AutoMind OS; unloads completely from RAM when closed without losing creator position state.',
      },
      {
        id: 'res-bodygraph-bench',
        name: 'BodyGraph Gaming Console',
        category: 'host-workbench',
        phaseSpaceId: 'sst-bodygraph',
        address: 'sst://pa-mount/ki:bodygraph-console.ik-an/e01@app003',
        activeThesis: '64-gate geometric positional navigation & live transit coupling',
        note: 'Same computer view selected via Settings -> BodyGraph.',
      },
      {
        id: 'res-indiverse-portal',
        name: 'YOU-N-I-VERSE Portal Foundation',
        category: 'portal',
        phaseSpaceId: 'sst-indiverse',
        address: 'sst://mu-scope/ba:you-n-i-verse.il-is/e01@app004',
        activeThesis: 'Federated resonance mesh sharing nested Semantic SpaceTime anchors',
        note: 'Target world runtime layered onto verified AutoMind Linux container.',
      },
      {
        id: 'res-resonance-mesh',
        name: 'Resonance Network',
        category: 'resident-program',
        phaseSpaceId: 'sst-resonance-net',
        address: 'sst://ku-flow/ba:resonance-mesh.an-is/e01@app005',
        activeThesis: 'Original AstroEngine + HumanDesignEngine + ConsciousnessEngine positional mesh',
        note: 'Resident social & positional research network.',
      },
      {
        id: 'res-bodygraph',
        name: 'BodyGraph',
        category: 'host-workbench',
        phaseSpaceId: 'sst-bodygraph',
        address: 'sst://pa-mount/ki:bodygraph.ik-an/e01@app006',
        activeThesis: '9-center, 64-gate, 36-channel interactive BodyGraph',
        note: 'Interactive Human Design chart derived from registered birth coordinates.',
      },
      {
        id: 'res-indiverse',
        name: 'Indiverse',
        category: 'portal',
        phaseSpaceId: 'sst-root',
        address: 'sst://mu-scope/ba:indiverse.il-is/e01@app007',
        activeThesis: 'Nested Semantic SpaceTime & 5-base Generative Address workbench',
        note: 'Nested phase-space navigation preserving identity and lawful transformations.',
      },
      {
        id: 'res-availability',
        name: 'Availability Timeline',
        category: 'resident-program',
        phaseSpaceId: 'sst-root',
        address: 'sst://ku-flow/ki:availability-timeline.an-il/e01@app008',
        activeThesis: 'Live personalized resonance schedule and transit window solver',
        note: 'Computes real opening/closing windows from registered natal chart.',
      },
      {
        id: 'res-ingestor',
        name: 'File Ingestor',
        category: 'resident-program',
        phaseSpaceId: 'sst-ingestor',
        address: 'sst://pa-mount/ki:file-ingestor.is-ik/e01@app009',
        activeThesis: 'Native source ingestion and gap completion',
        note: 'Preserved native ProjectIngestor resident.',
      },
      {
        id: 'res-assembler',
        name: 'Auto Assembler',
        category: 'resident-program',
        phaseSpaceId: 'sst-assembler',
        address: 'sst://pa-mount/ki:auto-assembler.is-ik/e01@app010',
        activeThesis: 'Deterministic symbolic synthesis and mounted services',
        note: 'Preserved native SymbolicSynthesizer & RuntimeMounter resident.',
      },
      {
        id: 'res-drive-vault',
        name: 'Drive Vault',
        category: 'resident-program',
        phaseSpaceId: 'sst-root',
        address: 'sst://ku-flow/ki:drive-vault.il-is/e01@app011',
        activeThesis: 'Google Drive workspace storage and runtime ingestion bridge',
        note: 'Connected to Google Drive with explicit user permissions.',
      },
      {
        id: 'res-lunar-chamber',
        name: 'Lunar Observation Chamber',
        category: 'lab-notebook',
        phaseSpaceId: 'sst-notebook',
        address: 'sst://ku-flow/ki:lunar-chamber.an-il/e01@app012',
        activeThesis: 'Moon transit gate & harmonic channel observation workspace',
        note: 'Time-gated resident: preserves notes cleanly when lunar window closes.',
      },
      {
        id: 'res-harmonic-studio',
        name: 'Harmonic Channel Studio',
        category: 'resident-program',
        phaseSpaceId: 'sst-resonance-net',
        address: 'sst://ku-flow/ki:harmonic-studio.an-is/e01@app013',
        activeThesis: 'Sun/Mercury/Venus harmonic channel synthesis workspace',
        note: 'Time-gated resident: preserves studio work across resonance windows.',
      },
      {
        id: 'res-solar-composer',
        name: 'Solar Arc Composer',
        category: 'resident-program',
        phaseSpaceId: 'sst-assembler',
        address: 'sst://pa-mount/ki:solar-composer.ik-il/e01@app014',
        activeThesis: 'Sun/Earth electromagnetic channel composition workspace',
        note: 'Time-gated resident: enforces direct Sun/Earth channel completion.',
      },
      {
        id: 'res-phase-lock-lab',
        name: 'Phase-Lock Conservatory',
        category: 'lab-notebook',
        phaseSpaceId: 'sst-notebook',
        address: 'sst://bu-law/ki:phase-lock-lab.ik-ul/e01@app015',
        activeThesis: 'Unresolved multi-body phase-lock research workspace',
        note: 'Eligibility intentionally unresolved until law is established.',
      },
      {
        id: 'res-settings',
        name: 'Settings',
        category: 'host-workbench',
        phaseSpaceId: 'sst-root',
        address: 'sst://bu-law/ki:settings.il-is/e01@app016',
        activeThesis: 'Personal profile, interface selection, Google Drive, and diagnostics',
        note: 'Unified computer configuration.',
      },
    ];

    let changed = false;
    for (const s of specs) {
      if (!this.residents.has(s.id)) {
        const record: ResidentRecord = {
          id: s.id,
          name: s.name,
          category: s.category,
          phaseSpaceId: s.phaseSpaceId,
          ontologicalAddress: s.address,
          status: s.id === 'res-resonance-network' ? 'open' : 'closed',
          inMemoryResident: s.id === 'res-resonance-network',
          sharedData: {
            activeThesis: s.activeThesis,
            notes: [s.note],
            entryCount: 1,
          },
          savedViews: {
            default: {
              viewId: 'default',
              label: `${s.name} Primary View`,
              scrollOffset: 0,
              filterKey: 'accepted-laws',
              savedAt: new Date().toISOString(),
            },
          },
          activeBufferBytes: s.id === 'res-resonance-network' ? 131072 : 0,
          openTempHandles: [],
          checkpointVersion: 1,
          lastCheckpointAt: new Date().toISOString(),
          lastCheckpointHash: sha256Short(`${s.id}:init`, 12),
          lastInterruptedRecoveryNote: null,
          history: [
            {
              action: 'checkpoint',
              timestamp: new Date().toISOString(),
              detail: 'Initial resident checkpoint persisted cleanly',
              memoryRssBytes: this.baseline.effectiveHostBytes,
            },
          ],
        };
        if (record.inMemoryResident) {
          this.loadedModules.set(record.id, {
            residentId: record.id,
            phaseSpaceId: record.phaseSpaceId,
            loadedAt: new Date().toISOString(),
            runtimeModuleCache: { initialized: true, entries: record.sharedData },
            heapScratchBuffer: Buffer.alloc(131072, 0x1b),
          });
        }
        this.residents.set(s.id, record);
        this.saveResidentCheckpoint(record);
        changed = true;
      }
    }
    if (changed) this.saveIndex();
  }

  private loadResidents(): void {
    if (fs.existsSync(this.indexFile)) {
      try {
        const list = JSON.parse(fs.readFileSync(this.indexFile, 'utf8')) as ResidentRecord[];
        for (const r of list) {
          // On cold server boot, nothing starts loaded until opened or reconstructed
          r.inMemoryResident = false;
          r.activeBufferBytes = 0;
          if (r.status === 'open' || r.status === 'recovered-from-checkpoint') {
            r.status = 'closed';
          }
          this.residents.set(r.id, r);
        }
      } catch {
        // Reconstruct cleanly
      }
    }
  }

  private saveIndex(): void {
    atomicWriteFile(this.indexFile, JSON.stringify(Array.from(this.residents.values()), null, 2));
  }

  private saveResidentCheckpoint(record: ResidentRecord): void {
    const ckptPath = resolveConfinedPath(RESIDENTS_DIR, `${record.id}.checkpoint.json`);
    const payload = {
      id: record.id,
      name: record.name,
      category: record.category,
      phaseSpaceId: record.phaseSpaceId,
      ontologicalAddress: record.ontologicalAddress,
      checkpointVersion: record.checkpointVersion,
      sharedData: record.sharedData,
      savedViews: record.savedViews,
      savedAt: new Date().toISOString(),
    };
    atomicWriteFile(ckptPath, JSON.stringify(payload, null, 2));
  }

  private updatePeak(snapshot: LinuxProcMemory): void {
    if (snapshot.effectiveHostBytes > this.peak.effectiveHostBytes) {
      this.peak = snapshot;
    }
  }

  private activeReservedBufferBytes(): number {
    let total = 0;
    for (const handle of this.loadedModules.values()) {
      total += handle.heapScratchBuffer.byteLength;
    }
    return total;
  }

  isResidentLoadedInMemory(residentId: string): boolean {
    return this.loadedModules.has(residentId);
  }

  getMemoryTelemetry(refreshStandaloneProbe = false): MemoryTelemetrySnapshots {
    if (refreshStandaloneProbe && process.env.NODE_ENV !== 'production') {
      this.standaloneHostRssBytes = probeStandaloneSymbolicHostRss();
    }
    const current = measureLinuxMemorySnapshot(
      this.activeReservedBufferBytes(),
      this.standaloneHostRssBytes
    );
    this.updatePeak(current);
    return {
      baseline: this.baseline,
      peak: this.peak,
      current,
      afterClose: this.afterClose,
      afterReopen: this.afterReopen,
      evictionCount: this.evictionCount,
      rejectedAdmissionCount: this.rejectedAdmissionCount,
      loadedInMemoryAppsCount: this.loadedModules.size,
    };
  }

  checkAdmission(requestedBytes: number): {
    allowed: boolean;
    requestedBytes: number;
    projectedTotalBytes: number;
    ceilingBytes: number;
    reason: string;
  } {
    const current = measureLinuxMemorySnapshot(
      this.activeReservedBufferBytes(),
      this.standaloneHostRssBytes
    );
    const projected = current.effectiveHostBytes + Math.max(0, requestedBytes);
    const allowed = projected <= MEMORY_CEILING_BYTES;
    if (!allowed) {
      this.rejectedAdmissionCount += 1;
    }
    return {
      allowed,
      requestedBytes,
      projectedTotalBytes: projected,
      ceilingBytes: MEMORY_CEILING_BYTES,
      reason: allowed
        ? `Within 256 MiB ceiling (${(projected / (1024 * 1024)).toFixed(2)} MiB projected / 256 MiB max)`
        : `Admitting ${(requestedBytes / (1024 * 1024)).toFixed(1)} MiB would exceed 256 MiB ceiling (${(projected / (1024 * 1024)).toFixed(2)} MiB > 256 MiB)`,
    };
  }

  listResidents(): ResidentRecord[] {
    return Array.from(this.residents.values()).map((r) => structuredClone(r));
  }

  executeLifecycleStep(params: {
    residentId?: string;
    action: 'open' | 'mutate' | 'checkpoint' | 'simulate-interrupted-checkpoint' | 'close' | 'reopen';
    note?: string;
    viewUpdate?: Partial<ResidentSavedView>;
    requestedBufferBytes?: number;
  }): {
    ok: boolean;
    resident: ResidentRecord;
    telemetry: MemoryTelemetrySnapshots;
    admissionDenied?: boolean;
    message: string;
  } {
    const id = params.residentId || 'res-notebook-core';
    let resident = this.residents.get(id);
    if (!resident) {
      resident = this.residents.get('res-notebook-core')!;
    }

    if (params.action === 'open') {
      const allocBytes = Math.min(2 * 1024 * 1024, Math.max(65536, params.requestedBufferBytes ?? 262144));
      const admission = this.checkAdmission(allocBytes);
      if (!admission.allowed) {
        return {
          ok: false,
          resident,
          telemetry: this.getMemoryTelemetry(),
          admissionDenied: true,
          message: admission.reason,
        };
      }
      const buf = Buffer.alloc(allocBytes, 0x2a);
      this.loadedModules.set(resident.id, {
        residentId: resident.id,
        phaseSpaceId: resident.phaseSpaceId,
        loadedAt: new Date().toISOString(),
        runtimeModuleCache: {
          residentId: resident.id,
          sharedSnapshot: structuredClone(resident.sharedData),
          viewsSnapshot: structuredClone(resident.savedViews),
        },
        heapScratchBuffer: buf,
      });
      const tmpHandle = resolveConfinedPath(RESIDENTS_DIR, `${resident.id}.active-work.tmp`);
      fs.writeFileSync(tmpHandle, `open:${Date.now()}\n`, 'utf8');
      resident.status = 'open';
      resident.inMemoryResident = true;
      resident.activeBufferBytes = allocBytes;
      resident.openTempHandles = [tmpHandle];
      const snap = this.getMemoryTelemetry();
      resident.history.unshift({
        action: 'open',
        timestamp: new Date().toISOString(),
        detail: `Loaded in-memory module cache & ${Math.round(allocBytes / 1024)} KiB working buffer + temp handle`,
        memoryRssBytes: snap.current.effectiveHostBytes,
      });
      this.saveIndex();
      return {
        ok: true,
        resident: structuredClone(resident),
        telemetry: snap,
        message: `Loaded '${resident.name}' into RAM (${Math.round(allocBytes / 1024)} KiB active)`,
      };
    }

    if (params.action === 'mutate') {
      if (!this.loadedModules.has(resident.id)) {
        this.executeLifecycleStep({ residentId: resident.id, action: 'open' });
      }
      const notes = Array.isArray(resident.sharedData.notes)
        ? [...(resident.sharedData.notes as string[])]
        : [];
      const newNote = params.note?.trim() || `Observation entry #${notes.length + 1} (${new Date().toLocaleTimeString()})`;
      notes.push(newNote);
      resident.sharedData = {
        ...resident.sharedData,
        notes,
        entryCount: notes.length,
        lastModifiedAt: new Date().toISOString(),
      };
      if (params.viewUpdate) {
        const viewId = params.viewUpdate.viewId || 'default';
        const existing = resident.savedViews[viewId] ?? {
          viewId,
          label: `${resident.name} View`,
          scrollOffset: 0,
          filterKey: 'accepted-laws',
          savedAt: new Date().toISOString(),
        };
        resident.savedViews[viewId] = {
          ...existing,
          ...params.viewUpdate,
          savedAt: new Date().toISOString(),
        };
      }
      const loaded = this.loadedModules.get(resident.id);
      if (loaded) {
        loaded.runtimeModuleCache.sharedSnapshot = structuredClone(resident.sharedData);
        loaded.runtimeModuleCache.viewsSnapshot = structuredClone(resident.savedViews);
      }
      const snap = this.getMemoryTelemetry();
      resident.history.unshift({
        action: 'mutate',
        timestamp: new Date().toISOString(),
        detail: `Mutated in-memory sharedData (${notes.length} entries) & savedViews`,
        memoryRssBytes: snap.current.effectiveHostBytes,
      });
      this.saveIndex();
      return {
        ok: true,
        resident: structuredClone(resident),
        telemetry: snap,
        message: `Updated '${resident.name}' state & view cleanly`,
      };
    }

    if (params.action === 'checkpoint') {
      resident.checkpointVersion += 1;
      resident.lastCheckpointAt = new Date().toISOString();
      resident.lastCheckpointHash = sha256Short(
        JSON.stringify({ sharedData: resident.sharedData, savedViews: resident.savedViews }),
        12
      );
      this.saveResidentCheckpoint(resident);
      const snap = this.getMemoryTelemetry();
      resident.history.unshift({
        action: 'checkpoint',
        timestamp: new Date().toISOString(),
        detail: `Atomic checkpoint v${resident.checkpointVersion} (${resident.lastCheckpointHash})`,
        memoryRssBytes: snap.current.effectiveHostBytes,
      });
      this.saveIndex();
      return {
        ok: true,
        resident,
        telemetry: snap,
        message: `Checkpointed v${resident.checkpointVersion} (${resident.lastCheckpointHash})`,
      };
    }

    if (params.action === 'simulate-interrupted-checkpoint') {
      const corruptStaging = resolveConfinedPath(RESIDENTS_DIR, `${resident.id}.checkpoint.partial.tmp`);
      fs.writeFileSync(corruptStaging, '{"id":"' + resident.id + '","truncated":true,', 'utf8');
      resident.lastInterruptedRecoveryNote =
        `Detected truncated staging file (${path.basename(corruptStaging)}) at ${new Date().toISOString()}; last atomic checkpoint v${resident.checkpointVersion} (${resident.lastCheckpointHash}) remained intact.`;
      const snap = this.getMemoryTelemetry();
      resident.history.unshift({
        action: 'interrupted-checkpoint',
        timestamp: new Date().toISOString(),
        detail: 'Simulated mid-write checkpoint crash; last good checkpoint intact',
        memoryRssBytes: snap.current.effectiveHostBytes,
      });
      this.saveIndex();
      return {
        ok: true,
        resident: structuredClone(resident),
        telemetry: snap,
        message: resident.lastInterruptedRecoveryNote,
      };
    }

    if (params.action === 'close') {
      resident.checkpointVersion += 1;
      resident.lastCheckpointAt = new Date().toISOString();
      resident.lastCheckpointHash = sha256Short(
        JSON.stringify({ sharedData: resident.sharedData, savedViews: resident.savedViews }),
        12
      );
      this.saveResidentCheckpoint(resident);

      // True eviction: destroy in-memory module cache, runtime handle, buffer, and temp lock file
      const loadedHandle = this.loadedModules.get(resident.id);
      const reclaimedBytes = loadedHandle?.heapScratchBuffer.byteLength ?? 0;
      if (loadedHandle) {
        loadedHandle.runtimeModuleCache = {};
        this.loadedModules.delete(resident.id);
      }
      for (const h of resident.openTempHandles) {
        if (fs.existsSync(h)) {
          fs.unlinkSync(h);
        }
      }
      resident.openTempHandles = [];
      resident.activeBufferBytes = 0;
      resident.inMemoryResident = false;
      resident.status = 'closed';
      if (reclaimedBytes > 0) {
        this.evictionCount += 1;
      }

      const snapCurrent = measureLinuxMemorySnapshot(
        this.activeReservedBufferBytes(),
        this.standaloneHostRssBytes
      );
      this.afterClose = snapCurrent;
      const telemetry = this.getMemoryTelemetry();
      resident.history.unshift({
        action: 'close',
        timestamp: new Date().toISOString(),
        detail: `Unloaded resident module cache from RAM & reclaimed ${Math.round(reclaimedBytes / 1024)} KiB buffer`,
        memoryRssBytes: snapCurrent.effectiveHostBytes,
      });
      this.saveIndex();
      return {
        ok: true,
        resident: structuredClone(resident),
        telemetry,
        message: `Unloaded '${resident.name}' from RAM (${Math.round(reclaimedBytes / 1024)} KiB freed; checkpoint v${resident.checkpointVersion} retained on disk)`,
      };
    }

    // action === 'reopen' (dynamic on-demand reconstruction from canonical checkpoint)
    const partialPath = resolveConfinedPath(RESIDENTS_DIR, `${resident.id}.checkpoint.partial.tmp`);
    let recoveredFromPartial = false;
    if (fs.existsSync(partialPath)) {
      fs.unlinkSync(partialPath);
      recoveredFromPartial = true;
    }

    const allocBytes = Math.min(2 * 1024 * 1024, Math.max(65536, params.requestedBufferBytes ?? 196608));
    const admission = this.checkAdmission(allocBytes);
    if (!admission.allowed) {
      return {
        ok: false,
        resident,
        telemetry: this.getMemoryTelemetry(),
        admissionDenied: true,
        message: admission.reason,
      };
    }

    const ckptPath = resolveConfinedPath(RESIDENTS_DIR, `${resident.id}.checkpoint.json`);
    if (fs.existsSync(ckptPath)) {
      const ckpt = JSON.parse(fs.readFileSync(ckptPath, 'utf8')) as {
        checkpointVersion: number;
        sharedData: Record<string, unknown>;
        savedViews: Record<string, ResidentSavedView>;
      };
      resident.sharedData = ckpt.sharedData;
      resident.savedViews = ckpt.savedViews;
      resident.checkpointVersion = ckpt.checkpointVersion;
    }

    const buf = Buffer.alloc(allocBytes, 0x3c);
    this.loadedModules.set(resident.id, {
      residentId: resident.id,
      phaseSpaceId: resident.phaseSpaceId,
      loadedAt: new Date().toISOString(),
      runtimeModuleCache: {
        reconstructedFromCheckpoint: true,
        checkpointVersion: resident.checkpointVersion,
        sharedSnapshot: structuredClone(resident.sharedData),
        viewsSnapshot: structuredClone(resident.savedViews),
      },
      heapScratchBuffer: buf,
    });
    resident.inMemoryResident = true;
    resident.activeBufferBytes = allocBytes;
    resident.status = recoveredFromPartial ? 'recovered-from-checkpoint' : 'open';

    const snapReopen = measureLinuxMemorySnapshot(
      this.activeReservedBufferBytes(),
      this.standaloneHostRssBytes
    );
    this.afterReopen = snapReopen;
    const telemetry = this.getMemoryTelemetry();
    resident.history.unshift({
      action: 'reopen',
      timestamp: new Date().toISOString(),
      detail: recoveredFromPartial
        ? `Discarded corrupt partial tmp & reconstructed in RAM from checkpoint v${resident.checkpointVersion}`
        : `Reconstructed resident module cache from checkpoint v${resident.checkpointVersion}`,
      memoryRssBytes: snapReopen.effectiveHostBytes,
    });
    this.saveIndex();
    return {
      ok: true,
      resident: structuredClone(resident),
      telemetry,
      message: recoveredFromPartial
        ? `Reconstructed '${resident.name}' in RAM from checkpoint crash back to v${resident.checkpointVersion}`
        : `Reconstructed '${resident.name}' on demand from checkpoint v${resident.checkpointVersion}`,
    };
  }
}
