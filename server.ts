import 'dotenv/config';
import fs from 'node:fs';
import path from 'node:path';
import express from 'express';
import { createServer as createViteServer } from 'vite';
import type { RuntimeOverviewSnapshot } from './src/types/runtime.ts';
import {
  analyzeVerbInverseMultiCandidate,
  BODYGRAPH_CENTER_LEDGER,
  CREISSELS_10_SLOT_TEMPLATE,
  VALENCY_EXTENSION_TABLE,
  verifyNonCommutativeComposition,
} from './server/symbolic/creissels.ts';
import {
  BLACK_BOOK_DIMENSIONS,
  buildAll25Intersections,
  buildOrderedIntersection,
  computeWheelProvenance,
  decodeSignedZ10,
  designFrameTransform,
  encodeSignedZ10,
  runMovementMathVerificationSuite,
} from './server/symbolic/dimensional.ts';
import {
  EPISTEMIC_LAWS_LEDGER,
  PUBLIC_DONOR_AUDIT,
  verifyHostZeroLlmPurity,
} from './server/symbolic/donorAudit.ts';
import { EvolutionEngine } from './server/symbolic/evolution.ts';
import {
  buildDeterministic26PositionMesh,
  compareChartPositionMeshes,
  resolveComputationalGasAddress,
} from './server/symbolic/generativeAddress.ts';
import { HypergraphStore } from './server/symbolic/hypergraph.ts';
import { BUILTIN_INCOMPLETE_SCAFFOLDS, ProjectIngestor } from './server/symbolic/ingestor.ts';
import { SymbolicRuleLearner } from './server/symbolic/learner.ts';
import { parseOntologicalAddress } from './server/symbolic/morphology.ts';
import { NestedPhaseSpaceManager } from './server/symbolic/phaseSpace.ts';
import { ResidencyManager } from './server/symbolic/residency.ts';
import {
  AUTOMIND_APP_REGISTRY,
  calculateResonanceChartAt,
  evaluateAllAppsAvailability,
  evaluateAppAvailability,
  evaluateResonanceTimeGate,
} from './server/symbolic/resonanceEngine.ts';
import {
  LAB_EXPERIMENTS,
  RESONANCE_CALCULATION_AUDIT,
  ResonanceNetworkStore,
  type BirthConfiguration,
} from './server/resonance-network/nodeRuntimeBridge.ts';
import { RuntimeMounter } from './server/symbolic/runtimeMounter.ts';
import { SelfLogicManager } from './server/symbolic/selfEditor.ts';
import { SocialBridge } from './server/symbolic/socialBridge.ts';
import { ensureRuntimeDirectories } from './server/symbolic/storage.ts';
import { SymbolicSynthesizer } from './server/symbolic/synthesizer.ts';

async function startServer(): Promise<void> {
  ensureRuntimeDirectories();

  const hypergraph = new HypergraphStore();
  const selfLogic = new SelfLogicManager(hypergraph);
  const learner = new SymbolicRuleLearner(hypergraph, selfLogic);
  const synthesizer = new SymbolicSynthesizer(hypergraph, selfLogic);
  const ingestor = new ProjectIngestor(hypergraph);
  const mounter = new RuntimeMounter(hypergraph, selfLogic);
  const residency = new ResidencyManager();
  const phaseSpaces = new NestedPhaseSpaceManager();
  const rnStore = new ResonanceNetworkStore();
  const socialBridge = new SocialBridge(rnStore);
  const evolution = new EvolutionEngine({
    hypergraph,
    selfLogic,
    learner,
    synthesizer,
    ingestor,
    mounter,
    residency,
    phaseSpaces,
  });

  // Bootstrap initial deterministic state on first boot so runtime is immediately alive
  if (hypergraph.getEvolutionCyclesCompleted() === 0) {
    await evolution.runEvolutionCycle();
  }

  const app = express();
  app.use(express.json({ limit: '2mb' }));

  function buildOverview(): RuntimeOverviewSnapshot {
    return {
      epoch: hypergraph.getEpoch(),
      evolutionCyclesCompleted: hypergraph.getEvolutionCyclesCompleted(),
      autoEvolveEnabled: evolution.isAutoEvolveEnabled(),
      llmDependencyPresent: false,
      constituents: hypergraph.listNodes(),
      hyperedges: hypergraph.listEdges(),
      rules: hypergraph.listRules(),
      plans: synthesizer.listPlans(),
      ingestedProjects: ingestor.listProjects(),
      mountedServices: mounter.listMountedServices(),
      selfLogicFiles: selfLogic.listFiles(),
      events: hypergraph.listEvents(80),
      unresolvedGoals: hypergraph.listUnresolvedGoals(),
    };
  }

  app.get('/api/runtime/overview', (_req, res) => {
    res.json(buildOverview());
  });

  app.get('/api/runtime/scaffolds', (_req, res) => {
    res.json({ scaffolds: BUILTIN_INCOMPLETE_SCAFFOLDS });
  });

  app.post('/api/runtime/plan', async (req, res) => {
    try {
      const body = req.body as {
        objective?: string;
        inputSample?: unknown;
        simulateInitialFailure?: boolean;
        mountAsService?: boolean;
      };
      if (!body || typeof body.objective !== 'string' || !body.objective.trim()) {
        res.status(400).json({ error: 'objective string is required' });
        return;
      }
      const result = await synthesizer.planAndConstruct({
        objective: body.objective,
        inputSample: body.inputSample,
        simulateInitialFailure: Boolean(body.simulateInitialFailure),
        mountAsService: body.mountAsService !== false,
      });
      res.json({ ...result, overview: buildOverview() });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : String(err) });
    }
  });

  app.post('/api/runtime/ingest', async (req, res) => {
    try {
      const body = req.body as {
        name?: string;
        files?: Array<{ path?: string; content?: string }>;
      };
      if (!body || typeof body.name !== 'string' || !Array.isArray(body.files) || body.files.length === 0) {
        res.status(400).json({ error: 'name and non-empty files array required' });
        return;
      }
      const validFiles = body.files
        .filter((f): f is { path: string; content: string } => typeof f.path === 'string' && typeof f.content === 'string')
        .map((f) => ({ path: f.path, content: f.content }));
      if (validFiles.length === 0) {
        res.status(400).json({ error: 'No valid file entries provided' });
        return;
      }
      const record = await ingestor.ingestAndComplete({
        name: body.name,
        files: validFiles,
      });
      res.json({ project: record, overview: buildOverview() });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : String(err) });
    }
  });

  app.post('/api/runtime/learn', async (req, res) => {
    try {
      const body = req.body as { observations?: Array<Record<string, unknown>> };
      if (!body || !Array.isArray(body.observations)) {
        res.status(400).json({ error: 'observations array required' });
        return;
      }
      const cleanObs = body.observations.filter(
        (o): o is Record<string, unknown> => Boolean(o && typeof o === 'object' && !Array.isArray(o))
      );
      const result = await learner.observeAndLearn(cleanObs);
      res.json({ ...result, overview: buildOverview() });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : String(err) });
    }
  });

  app.post('/api/runtime/self-logic/rewrite', async (req, res) => {
    try {
      const body = req.body as {
        fileName?: 'planner-heuristics.mjs' | 'synthesis-operators.mjs' | 'learned-rules.mjs';
        newContent?: string;
        reason?: string;
      };
      if (!body?.fileName || typeof body.newContent !== 'string') {
        res.status(400).json({ error: 'fileName and newContent are required' });
        return;
      }
      const result = await selfLogic.rewriteLogic({
        fileName: body.fileName,
        newContent: body.newContent,
        reason: body.reason?.trim() || 'Direct runtime self-logic modification',
        diffSummary: `Updated ${body.fileName} (${body.newContent.length} bytes)`,
      });
      res.json({ ...result, overview: buildOverview() });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : String(err) });
    }
  });

  app.post('/api/runtime/self-logic/rollback', async (req, res) => {
    try {
      const body = req.body as { fileName?: string; version?: number };
      if (!body?.fileName || typeof body.version !== 'number') {
        res.status(400).json({ error: 'fileName and numeric version required' });
        return;
      }
      const result = await selfLogic.rollbackToVersion(body.fileName, body.version);
      res.json({ ...result, overview: buildOverview() });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : String(err) });
    }
  });

  app.post('/api/runtime/assemble', async (req, res) => {
    try {
      const body = req.body as {
        name?: string;
        constituentAddresses?: string[];
        description?: string;
      };
      if (!body?.name || !Array.isArray(body.constituentAddresses) || body.constituentAddresses.length === 0) {
        res.status(400).json({ error: 'name and constituentAddresses[] are required' });
        return;
      }
      const result = await mounter.assembleCompositeService({
        name: body.name,
        constituentAddresses: body.constituentAddresses,
        description: body.description,
      });
      res.status(result.ok ? 200 : 400).json({ ...result, overview: buildOverview() });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : String(err) });
    }
  });

  app.post('/api/runtime/route', async (req, res) => {
    try {
      const body = req.body as { target?: string; payload?: unknown; sourceAddress?: string };
      if (!body || typeof body.target !== 'string' || !body.target.trim()) {
        res.status(400).json({ error: 'target ontological address or semantic query required' });
        return;
      }
      const result = await mounter.semanticRoute({
        target: body.target,
        payload: body.payload ?? {},
        sourceAddress: body.sourceAddress,
      });
      res.status(result.ok ? 200 : 404).json({ ...result, overview: buildOverview() });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : String(err) });
    }
  });

  app.get('/api/runtime/resolve', (req, res) => {
    const query = typeof req.query.address === 'string' ? req.query.address : '';
    if (!query.trim()) {
      res.status(400).json({ error: 'address query parameter required' });
      return;
    }
    const node = hypergraph.resolveAddress(query);
    if (!node) {
      res.status(404).json({ error: `Address '${query}' could not be resolved` });
      return;
    }
    res.json({
      resolved: node,
      parsed: parseOntologicalAddress(node.ontologicalAddress),
      connectedEdges: hypergraph.listEdges().filter((e) => e.participantAddresses.includes(node.ontologicalAddress)),
    });
  });

  app.post('/api/runtime/evolve', async (req, res) => {
    try {
      const body = (req.body ?? {}) as { autoEvolve?: boolean };
      if (typeof body.autoEvolve === 'boolean') {
        evolution.setAutoEvolve(body.autoEvolve);
        res.json({ autoEvolveEnabled: evolution.isAutoEvolveEnabled(), overview: buildOverview() });
        return;
      }
      const cycleResult = await evolution.runEvolutionCycle();
      res.json({ ...cycleResult, overview: buildOverview() });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : String(err) });
    }
  });

  app.post('/api/runtime/verify-acceptance', async (_req, res) => {
    try {
      const suite = await evolution.runAcceptanceVerificationSuite();
      res.json({ ...suite, overview: buildOverview() });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : String(err) });
    }
  });

  // Gate A & Native Epistemic Audit
  app.get('/api/runtime/audit', (_req, res) => {
    res.json({
      llmInstalledOrEnabledInNativeRuntime: false,
      purity: verifyHostZeroLlmPurity(),
      donorRepos: PUBLIC_DONOR_AUDIT,
      epistemicLaws: EPISTEMIC_LAWS_LEDGER,
      dimensions: BLACK_BOOK_DIMENSIONS,
      creissels10SlotTemplate: CREISSELS_10_SLOT_TEMPLATE,
      centerAnchorsLedger: BODYGRAPH_CENTER_LEDGER,
      valencyExtensions: VALENCY_EXTENSION_TABLE,
    });
  });

  // Gate B: 4,331-check Movement Math + Creissels CRT + Non-Commutative + 5x5 Intersections
  app.post('/api/runtime/math-verify', (_req, res) => {
    const mathReport = runMovementMathVerificationSuite();
    const nonCommutative = verifyNonCommutativeComposition('reeb');
    const intersections25 = buildAll25Intersections();
    res.json({
      mathReport,
      nonCommutative,
      intersectionsCount: intersections25.length,
      sampleIntersections: intersections25.slice(0, 8),
    });
  });

  // Interactive Creissels 10-slot / CRT / Non-Commutative / 5x5 Analyzer
  app.post('/api/runtime/creissels/analyze', (req, res) => {
    const body = (req.body ?? {}) as {
      surfaceForm?: string;
      slot?: number;
      outerDim?: number;
      innerDim?: number;
      frameA?: number;
      frameB?: number;
      x?: number;
      designActive?: boolean;
      personalityActive?: boolean;
    };
    const surfaceForm = typeof body.surfaceForm === 'string' && body.surfaceForm.trim()
      ? body.surfaceForm.trim()
      : 'ha-ku-ta-i-reeb-es-an-a';
    const inverseAnalysis = analyzeVerbInverseMultiCandidate(surfaceForm);
    const slotVal =
      typeof body.slot === 'number' && Number.isInteger(body.slot) && body.slot >= -4 && body.slot <= 5
        ? body.slot
        : 0;
    const crtPair = encodeSignedZ10(slotVal);
    const decodedSlot = decodeSignedZ10(crtPair[0], crtPair[1]);
    const intersection = buildOrderedIntersection(body.outerDim ?? 0, body.innerDim ?? 3);
    const frameResult = designFrameTransform(body.frameA ?? 0, body.frameB ?? 3, body.x ?? 2);
    const gate16 = computeWheelProvenance(
      Boolean(body.designActive ?? true),
      Boolean(body.personalityActive ?? false)
    );

    res.json({
      surfaceForm,
      inverseAnalysis,
      signedCoordinate: {
        slot: slotVal,
        crtPair,
        decodedSlot,
        roundTripValid: decodedSlot === slotVal,
      },
      orderedIntersection: intersection,
      designCandidateFrameTransform: {
        fromFrameA: body.frameA ?? 0,
        toFrameB: body.frameB ?? 3,
        inputX: body.x ?? 2,
        transformedX: frameResult,
        status: 'candidate',
      },
      gate16Provenance: gate16,
      nonCommutativeWitness: verifyNonCommutativeComposition('reeb'),
    });
  });

  // Canonical 13-Part Strict 5-Base Generative Address System Resolver
  app.post('/api/runtime/gas/resolve', (req, res) => {
    try {
      const body = (req.body ?? {}) as {
        name?: string;
        content?: string;
        executionSummary?: string;
        creatorA?: string;
        creatorB?: string;
        seedA?: string;
        seedB?: string;
        baseConvention?: string;
        base?: number;
        houseSideMode?: '12-house' | '8-house';
      };
      if (body.baseConvention === '6-base' || body.base === 6) {
        res.status(400).json({
          error: 'Six-base addressing is retired and invalid. AutoMind enforces strict 5-base addressing (Bases 1–5).',
        });
        return;
      }
      const settings = residency.getSettings();
      const resolved = resolveComputationalGasAddress({
        name: body.name?.trim() || 'automind-artifact',
        content: body.content ?? 'native-dimensional-host-check',
        executionSummary: body.executionSummary,
        houseSideMode: body.houseSideMode ?? settings.houseSideMode,
      });
      const meshA = buildDeterministic26PositionMesh(body.creatorA || 'creator-self', body.seedA);
      const meshB = buildDeterministic26PositionMesh(body.creatorB || 'creator-partner', body.seedB);
      const comparison = compareChartPositionMeshes(meshA, meshB);

      res.json({
        gasAddress: resolved,
        meshA,
        meshB,
        chartComparison: comparison,
      });
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : String(err) });
    }
  });

  // Same-Computer Interface View & Coordinate Settings (Strict 5-Base)
  app.get('/api/runtime/settings', (_req, res) => {
    res.json({ settings: residency.getSettings() });
  });

  app.post('/api/runtime/settings', (req, res) => {
    const body = (req.body ?? {}) as {
      activeInterfaceView?: 'os' | 'bodygraph' | 'notebook';
      baseConvention?: string;
      houseSideMode?: '12-house' | '8-house';
      timeGateEnforced?: boolean;
    };
    if (body.baseConvention === '6-base') {
      res.status(400).json({
        error: 'Base 6 is not permitted in active settings. Strict 5-base addressing is always active.',
      });
      return;
    }
    const settings = residency.updateSettings({
      activeInterfaceView: body.activeInterfaceView,
      houseSideMode: body.houseSideMode,
      timeGateEnforced: body.timeGateEnforced,
    });
    if (body.activeInterfaceView) {
      const mapSpace: Record<'os' | 'bodygraph' | 'notebook', string> = {
        os: 'sst-os',
        bodygraph: 'sst-bodygraph',
        notebook: 'sst-notebook',
      };
      phaseSpaces.enterNestedPhaseSpace({
        spaceId: mapSpace[settings.activeInterfaceView],
        stepNote: `Switched host computer interface view -> ${settings.activeInterfaceView}`,
      });
    }
    res.json({
      settings,
      phaseSpaces: phaseSpaces.listPhaseSpaces(),
    });
  });

  // Nested Semantic SpaceTime Phase Spaces
  app.get('/api/runtime/phase-spaces', (_req, res) => {
    res.json(phaseSpaces.listPhaseSpaces());
  });

  app.post('/api/runtime/phase-spaces/enter', (req, res) => {
    const body = (req.body ?? {}) as {
      spaceId?: string;
      ownerIdentity?: string;
      stepNote?: string;
    };
    if (!body.spaceId || !body.spaceId.trim()) {
      res.status(400).json({ error: 'spaceId is required' });
      return;
    }
    const result = phaseSpaces.enterNestedPhaseSpace({
      spaceId: body.spaceId.trim(),
      ownerIdentity: body.ownerIdentity,
      stepNote: body.stepNote,
    });
    res.json({
      ...result,
      phaseSpaces: phaseSpaces.listPhaseSpaces(),
    });
  });

  // Resonance-Network 13x2 Astronomical + Human Design Chart (Strict 5-Base)
  app.get('/api/resonance/chart', (req, res) => {
    const atIso = typeof req.query.at === 'string' ? req.query.at : undefined;
    const at = atIso ? new Date(atIso) : new Date();
    const validDate = Number.isNaN(at.getTime()) ? new Date() : at;
    const chart = calculateResonanceChartAt(validDate);
    res.json({ chart, baseConvention: '5-base' });
  });

  // Per-User Personal Birth Chart & Resonance-Network Profile
  app.get('/api/resonance/profile', (req, res) => {
    const userId = String(req.query.userId || 'local-user').trim() || 'local-user';
    const profile = rnStore.getProfile(userId);
    const liveTransit = rnStore.getLiveTransitState(profile, new Date());
    res.json({
      userId,
      profile,
      liveTransit,
      calculationAudit: RESONANCE_CALCULATION_AUDIT,
    });
  });

  app.post('/api/resonance/profile', async (req, res) => {
    try {
      const body = (req.body ?? {}) as Partial<BirthConfiguration>;
      if (!body.date || !body.time) {
        res.status(400).json({ error: 'Birth date (YYYY-MM-DD) and exact birth time (HH:mm) are required.' });
        return;
      }
      const userId = (body.userId || 'local-user').trim() || 'local-user';
      const profile = await rnStore.saveBirthProfile({
        userId,
        name: body.name?.trim() || 'Personal Profile',
        date: body.date.trim(),
        time: body.time.trim(),
        birthplace: body.birthplace?.trim() || 'Unspecified',
        timezone: body.timezone?.trim() || 'UTC',
        timezoneOffset: Number(body.timezoneOffset ?? 0),
        lat: Number(body.lat ?? 0),
        lon: Number(body.lon ?? 0),
      });
      const settings = residency.getSettings();
      const appsAvailability = evaluateAllAppsAvailability({
        profile,
        timeGateEnforced: settings.timeGateEnforced,
      });
      const liveTransit = rnStore.getLiveTransitState(profile, new Date());
      res.json({ profile, liveTransit, appsAvailability });
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : String(err) });
    }
  });

  app.delete('/api/resonance/profile', (req, res) => {
    const userId = String(req.query.userId || 'local-user').trim() || 'local-user';
    const deleted = rnStore.deleteProfile(userId);
    res.json({ deleted, userId });
  });

  // Personalized Application Availability & Enforced Time-Gated App Launch / Suspend
  app.get('/api/resonance/apps/availability', (req, res) => {
    const userId = String(req.query.userId || 'local-user').trim() || 'local-user';
    const profile = rnStore.getProfile(userId);
    const settings = residency.getSettings();
    const atIso = typeof req.query.at === 'string' ? req.query.at : undefined;
    const parsedAt = atIso ? new Date(atIso) : new Date();
    const at = Number.isNaN(parsedAt.getTime()) ? new Date() : parsedAt;
    const apps = evaluateAllAppsAvailability({
      profile,
      timeGateEnforced: settings.timeGateEnforced,
      at,
    });
    const liveTransit = rnStore.getLiveTransitState(profile, at);
    res.json({
      userId,
      profileRegistered: Boolean(profile),
      timeGateEnforced: settings.timeGateEnforced,
      evaluatedAt: at.toISOString(),
      liveTransit,
      apps,
    });
  });

  app.post('/api/runtime/apps/:appId/launch', (req, res) => {
    const appSpec = AUTOMIND_APP_REGISTRY.find((a) => a.id === req.params.appId);
    if (!appSpec) {
      res.status(404).json({ error: `Unknown application: ${req.params.appId}` });
      return;
    }
    const body = (req.body ?? {}) as { userId?: string; authIdentity?: string };
    const userId = (body.userId || 'local-user').trim() || 'local-user';
    const authIdentity = (body.authIdentity || userId).trim();
    const profile = rnStore.getProfile(userId);
    const settings = residency.getSettings();
    const availability = evaluateAppAvailability({
      app: appSpec,
      profile,
      timeGateEnforced: settings.timeGateEnforced,
    });

    // Enforce resonance eligibility strictly separate from identity authentication
    if (!availability.launchPermitted) {
      res.status(423).json({
        ok: false,
        enforcedBy: 'server-resonance-gate',
        authorizationSatisfied: authIdentity !== 'anonymous',
        resonancePermitted: false,
        availability,
        error: availability.explanation,
      });
      return;
    }

    const lifecycle = residency.executeLifecycleStep({
      residentId: appSpec.residentId,
      action: residency.isResidentLoadedInMemory(appSpec.residentId) ? 'open' : 'reopen',
      note: `Launched ${appSpec.name} for ${userId} (${availability.statusLabel})`,
    });
    phaseSpaces.enterNestedPhaseSpace({
      spaceId: appSpec.phaseSpaceId,
      ownerIdentity: authIdentity,
      stepNote: `Entered ${appSpec.name} (${appSpec.id})`,
    });

    res.json({
      ok: true,
      enforcedBy: 'server-resonance-gate',
      authorizationSatisfied: authIdentity !== 'anonymous',
      resonancePermitted: true,
      availability,
      resident: lifecycle.resident,
    });
  });

  app.post('/api/runtime/apps/:appId/suspend', (req, res) => {
    const appSpec = AUTOMIND_APP_REGISTRY.find((a) => a.id === req.params.appId);
    if (!appSpec) {
      res.status(404).json({ error: `Unknown application: ${req.params.appId}` });
      return;
    }
    const body = (req.body ?? {}) as { reason?: string; workStateNote?: string };
    if (body.workStateNote) {
      residency.executeLifecycleStep({
        residentId: appSpec.residentId,
        action: 'mutate',
        note: body.workStateNote,
      });
    }
    residency.executeLifecycleStep({
      residentId: appSpec.residentId,
      action: 'checkpoint',
      note: body.reason || `Preserved ${appSpec.name} state before unload`,
    });
    const closed = residency.executeLifecycleStep({
      residentId: appSpec.residentId,
      action: 'close',
      note: body.reason || `Unloaded ${appSpec.name} resident cleanly with state preserved`,
    });
    res.json({ ok: closed.ok, resident: closed.resident, message: closed.message });
  });

  app.post('/api/resonance/time-gate', (req, res) => {
    const body = (req.body ?? {}) as {
      userId?: string;
      authIdentity?: string;
      targetAppId?: string;
      timeGateEnforced?: boolean;
    };
    const settings = residency.getSettings();
    const userId = (body.userId || body.authIdentity || 'local-user').trim() || 'local-user';
    const profile = rnStore.getProfile(userId);
    const gateStatus = evaluateResonanceTimeGate({
      authIdentity: body.authIdentity?.trim() || 'guest',
      profile,
      targetAppId: body.targetAppId?.trim() || 'app-lunar-chamber',
      timeGateEnforced:
        typeof body.timeGateEnforced === 'boolean' ? body.timeGateEnforced : settings.timeGateEnforced,
    });
    res.json({ gateStatus, settings });
  });

  // Gate F: Live Linux 256 MB Memory Accounting & Admission Check
  app.get('/api/runtime/memory', (_req, res) => {
    res.json(residency.getMemoryTelemetry());
  });

  app.post('/api/runtime/memory/admission-check', (req, res) => {
    const requestedMb = Number((req.body as { requestedMb?: number })?.requestedMb ?? 64);
    const bytes = Math.max(0, Math.round(requestedMb * 1024 * 1024));
    res.json({
      check: residency.checkAdmission(bytes),
      telemetry: residency.getMemoryTelemetry(),
    });
  });

  // Gate E: Real Resident Lifecycle (open / mutate / checkpoint / crash-sim / close / reopen)
  app.get('/api/runtime/residents', (_req, res) => {
    res.json({
      residents: residency.listResidents(),
      telemetry: residency.getMemoryTelemetry(),
    });
  });

  app.post('/api/runtime/residents/lifecycle', (req, res) => {
    const body = (req.body ?? {}) as {
      residentId?: string;
      action?: 'open' | 'mutate' | 'checkpoint' | 'simulate-interrupted-checkpoint' | 'close' | 'reopen';
      note?: string;
      viewUpdate?: { label?: string; scrollOffset?: number; filterKey?: string };
      requestedBufferBytes?: number;
    };
    if (!body.action) {
      res.status(400).json({ error: 'action is required' });
      return;
    }
    const result = residency.executeLifecycleStep({
      residentId: body.residentId,
      action: body.action,
      note: body.note,
      viewUpdate: body.viewUpdate,
      requestedBufferBytes: body.requestedBufferBytes,
    });
    res.status(result.ok ? 200 : 429).json(result);
  });

  // Authentic Resonance Network Federated Positional Mesh
  app.get('/api/resonance/mesh', (req, res) => {
    const userId = String(req.query.userId || 'local-user').trim() || 'local-user';
    res.json(socialBridge.getFederatedMesh(userId));
  });

  app.post('/api/resonance/mesh/posts', (req, res) => {
    const body = (req.body ?? {}) as {
      userId?: string;
      title?: string;
      body?: string;
      channelTopic?: string;
      linkedGate?: number | null;
      linkedGasKey?: string | null;
    };
    if (!body.title?.trim() || !body.body?.trim()) {
      res.status(400).json({ error: 'title and body are required' });
      return;
    }
    const userId = (body.userId || 'local-user').trim() || 'local-user';
    const post = rnStore.createMeshPost({
      userId,
      title: body.title,
      body: body.body,
      channelTopic: body.channelTopic || 'Positional Research',
      linkedGate: body.linkedGate ?? null,
      linkedGasKey: body.linkedGasKey ?? null,
    });
    res.json({ post, mesh: socialBridge.getFederatedMesh(userId) });
  });

  app.post('/api/resonance/mesh/posts/:postId/acknowledge', (req, res) => {
    const userId = String((req.body as { userId?: string })?.userId || 'local-user').trim() || 'local-user';
    const updated = rnStore.acknowledgeMeshPost(req.params.postId, userId);
    if (!updated) {
      res.status(404).json({ error: 'Post not found' });
      return;
    }
    res.json({ post: updated, mesh: socialBridge.getFederatedMesh(userId) });
  });

  app.post('/api/resonance/mesh/posts/:postId/reply', (req, res) => {
    const body = (req.body ?? {}) as { userId?: string; body?: string };
    if (!body.body?.trim()) {
      res.status(400).json({ error: 'reply body is required' });
      return;
    }
    const userId = (body.userId || 'local-user').trim() || 'local-user';
    const updated = rnStore.replyMeshPost(req.params.postId, userId, body.body);
    if (!updated) {
      res.status(404).json({ error: 'Post not found' });
      return;
    }
    res.json({ post: updated, mesh: socialBridge.getFederatedMesh(userId) });
  });

  // Original Resonance-Network LabEngine (6 Canonical Experiments + Observations)
  app.get('/api/resonance/lab', (req, res) => {
    const userId = String(req.query.userId || 'local-user').trim() || 'local-user';
    const experimentId = typeof req.query.experimentId === 'string' ? req.query.experimentId : undefined;
    const profile = rnStore.getProfile(userId);
    const now = new Date();
    const experiments = LAB_EXPERIMENTS.map((exp) => rnStore.evaluateLabExperiment(exp.id, profile, now));
    const logs = rnStore.listLabObservations(userId, experimentId);
    res.json({
      userId,
      profileRegistered: Boolean(profile),
      experiments,
      observations: logs.observations,
      summary: logs.summary,
    });
  });

  app.post('/api/resonance/lab/observations', (req, res) => {
    try {
      const body = (req.body ?? {}) as {
        userId?: string;
        experimentId?: string;
        metrics?: Record<string, number>;
        notes?: string;
      };
      if (!body.experimentId) {
        res.status(400).json({ error: 'experimentId is required' });
        return;
      }
      const userId = (body.userId || 'local-user').trim() || 'local-user';
      const record = rnStore.logLabObservation({
        userId,
        experimentId: body.experimentId,
        metrics: body.metrics ?? {},
        notes: body.notes ?? '',
      });
      const logs = rnStore.listLabObservations(userId, body.experimentId);
      res.json({ record, observations: logs.observations, summary: logs.summary });
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : String(err) });
    }
  });

  // Persistent Interactive Science Notebook Entries
  app.get('/api/notebook/entries', (req, res) => {
    const userId = String(req.query.userId || 'local-user').trim() || 'local-user';
    res.json({ entries: rnStore.listNotebookEntries(userId) });
  });

  app.post('/api/notebook/entries', (req, res) => {
    const body = (req.body ?? {}) as {
      id?: string;
      userId?: string;
      title?: string;
      section?: 'Field Notes' | 'Consciousness Lab' | 'Positional Diagrams' | 'Address Grammar' | 'Indiverse Sketches';
      body?: string;
      linkedGate?: number | null;
      linkedGasKey?: string | null;
      linkedExperimentId?: string | null;
      diagramKind?: 'waveform' | 'bodygraph-mini' | 'phase-orbit' | 'none';
    };
    const userId = (body.userId || 'local-user').trim() || 'local-user';
    const entry = rnStore.saveNotebookEntry({
      id: body.id,
      userId,
      title: body.title ?? 'Untitled Lab Page',
      section: body.section ?? 'Field Notes',
      body: body.body ?? '',
      linkedGate: body.linkedGate ?? null,
      linkedGasKey: body.linkedGasKey ?? null,
      linkedExperimentId: body.linkedExperimentId ?? null,
      diagramKind: body.diagramKind ?? 'none',
    });
    res.json({ entry, entries: rnStore.listNotebookEntries(userId) });
  });

  app.delete('/api/notebook/entries/:entryId', (req, res) => {
    const userId = String(req.query.userId || 'local-user').trim() || 'local-user';
    const deleted = rnStore.deleteNotebookEntry(userId, req.params.entryId);
    res.json({ deleted, entries: rnStore.listNotebookEntries(userId) });
  });

  // Live mounted microservice execution routes
  app.all('/api/mounted/:slug', async (req, res) => {
    try {
      const payload = req.method === 'GET' ? req.query : req.body;
      const result = await mounter.invokeMountedService(req.params.slug, payload);
      res.status(result.status).json(result);
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : String(err) });
    }
  });

  const isProd = process.env.NODE_ENV === 'production';
  if (!isProd) {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      const indexHtml = path.resolve(distDir, 'index.html');
      if (fs.existsSync(indexHtml)) {
        res.sendFile(indexHtml);
      } else {
        res.status(404).send('Build output not found');
      }
    });
  }

  const port = Number(process.env.PORT ?? 3000);
  app.listen(port, '0.0.0.0', () => {
    console.log(`Mwendo Symbolic Runtime listening on http://0.0.0.0:${port}`);
  });
}

void startServer();
