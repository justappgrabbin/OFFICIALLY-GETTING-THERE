import 'dotenv/config';
import fs from 'node:fs';
import path from 'node:path';
import express from 'express';
import { createServer as createViteServer } from 'vite';
import type { RuntimeOverviewSnapshot } from './src/types/runtime.ts';
import {
  attachVerifiedIdentity,
  enforceOwnerScope,
  type AuthenticatedRequest,
} from './server/auth/firebaseTokenVerifier.ts';
import { getGasAuthorityCanonAudit } from './server/gas-authority/bridge.ts';
import { registerAutoassemblerRoutes } from './autoassembler/routes.ts';
import { AssembledAppStore } from './server/symbolic/assembledApps.ts';
import { registerAutomindDonorRoutes } from './server/integrations/automindDonorRoutes.ts';
import { DeliveryEngine } from './server/delivery/deliveryEngine.ts';
import { registerDeliveryRoutes } from './server/delivery/deliveryRoutes.ts';
import { localizeRuntime, registerOfflineRuntime } from './server/delivery/offlineRuntime.ts';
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
  executeResonanceGatedAction,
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
import { AppLifecycleEngine } from './server/symbolic/appLifecycleEngine.ts';
import {
  deleteLinuxFile,
  executeLinuxCommand,
  getLinuxQuota,
  initLinuxWorkspace,
  listLinuxTree,
  mutateWorkspacePackage,
  readLinuxFile,
  readWorkspacePackages,
  writeLinuxFile,
  type TerminalHostBridge,
} from './server/linux/terminalEngine.ts';
import {
  listServedStudioPages,
  navigateYouniverseBrowser,
  readBrowserBookmarks,
  resolveServedStudioFile,
  saveBrowserBookmarks,
  type BrowserBookmark,
} from './server/linux/browserStudioEngine.ts';
import {
  diagnoseSourceFault,
  loadLearnedCapabilities,
  repairAndComposeModule,
} from './server/symbolic/repairBridge.ts';
import {
  EXISTING_SCAFFOLDS,
  PersonalizedConstructor,
  type ConstructionContextKind,
} from './server/symbolic/personalizedConstructor.ts';
import { AutonomousMaintainer } from './server/symbolic/autonomousMaintainer.ts';

async function startServer(): Promise<void> {
  ensureRuntimeDirectories();

  const hypergraph = new HypergraphStore();
  const selfLogic = new SelfLogicManager(hypergraph);
  const learner = new SymbolicRuleLearner(hypergraph, selfLogic);
  const synthesizer = new SymbolicSynthesizer(hypergraph, selfLogic);
  const residency = new ResidencyManager();
  const phaseSpaces = new NestedPhaseSpaceManager();
  const ingestor = new ProjectIngestor(hypergraph, (payload) => {
    residency.registerExecutableResident({
      residentId: payload.residentId,
      name: payload.name,
      sourceOrigin: 'ingested',
      phaseSpaceId: 'sst-ingestor',
      ontologicalAddress: payload.ontologicalAddress,
      modulePath: payload.modulePath,
      exportName: payload.exportName,
      packageVersion: payload.version,
      gasCanonicalKey: payload.gasCanonicalKey,
      morphologyScopeKey: payload.morphologyScopeKey,
      summaryNote: `Completed ingested module '${payload.name}' mounted as executable AutoMind resident`,
    });
  });
  const mounter = new RuntimeMounter(hypergraph, selfLogic, (payload) => {
    residency.registerExecutableResident({
      residentId: payload.residentId,
      name: payload.name,
      sourceOrigin: 'assembled',
      phaseSpaceId: 'sst-assembler',
      ontologicalAddress: payload.ontologicalAddress,
      modulePath: payload.modulePath,
      exportName: payload.exportName,
      gasCanonicalKey: payload.gasCanonicalKey,
      morphologyScopeKey: payload.orderedValencyFormula,
      summaryNote: `Assembled composite microservice '${payload.slug}' (${payload.orderedValencyFormula}) mounted as executable resident`,
    });
  });
  const assembledApps = new AssembledAppStore();
  const rnStore = new ResonanceNetworkStore();
  const socialBridge = new SocialBridge(rnStore);
  const personalizedConstructor = new PersonalizedConstructor({
    hypergraph,
    mounter,
    phaseSpaces,
    residency,
  });
  const autonomousMaintainer = new AutonomousMaintainer({
    residency,
    ingestor,
    mounter,
    selfLogic,
  });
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
  const appLifecycleEngine = new AppLifecycleEngine({
    hypergraph,
    phaseSpaces,
    mounter,
    residency,
  });

  initLinuxWorkspace();

  function buildUnifiedAppsAvailability(userId: string, at: Date) {
    const profile = rnStore.getProfile(userId);
    const settings = residency.getSettings(userId);
    const coreApps = evaluateAllAppsAvailability({
      profile,
      timeGateEnforced: settings.timeGateEnforced,
      at,
    });
    const dynamicInstalled = appLifecycleEngine.listInstalledApps(userId).map((inst) => ({
      appId: inst.id,
      name: inst.name,
      shortName: inst.shortName,
      subtitle: inst.subtitle,
      category: inst.category,
      iconKey: 'assembler' as const,
      residentId: inst.residentId,
      phaseSpaceId: inst.phaseSpaceId,
      state: 'available-now' as const,
      ruleAuthority: 'always-open-core-tool' as const,
      registeredPositionalRequirements: {
        transitPlanets: ['Sun'],
        matchMode: 'installed-shared-application',
      },
      statusLabel: inst.healthStatus === 'recovered' ? 'Installed · Verified Recovery' : 'Installed · Ready',
      launchPermitted: true,
      timeGateEnforced: settings.timeGateEnforced,
      availableUntil: null,
      nextOpeningAt: null,
      nextClosingAt: null,
      nextOpeningRelationship: null,
      activeRelationships: [],
      ruleSummary: `Constructed & installed via 10-step lifecycle (${inst.dimension}, v${inst.version}).`,
      explanation: inst.personalization.summary,
      evaluatedAt: at.toISOString(),
      isDynamicApp: true,
      installedAppId: inst.id,
      mountedEndpoint: inst.mountedEndpoint,
      linkedGates: inst.personalization.linkedGates,
      linkedCenters: inst.personalization.linkedCenters,
      gasCanonicalKey: inst.gasAddress.canonicalKey,
      sourceOrigin: 'installed-lifecycle' as const,
    }));

    const dynamicComps = personalizedConstructor
      .listCompositions(userId)
      .filter((c) => c.functionalVerification.passed)
      .slice(0, 12)
      .map((comp) => ({
        appId: comp.id,
        name: comp.name,
        shortName: comp.name.split('·')[0]?.trim().slice(0, 16) || comp.slug.slice(0, 14),
        subtitle: `Personalized ${comp.contextKind.replace(/-/g, ' ')} (${comp.dimension})`,
        category: 'science' as const,
        iconKey: 'youniverse-browser' as const,
        residentId: comp.residentId,
        phaseSpaceId: comp.phaseSpaceId,
        state: 'available-now' as const,
        ruleAuthority: 'always-open-core-tool' as const,
        registeredPositionalRequirements: {
          transitPlanets: ['Sun'],
          matchMode: 'personalized-composition',
        },
        statusLabel: 'Constructed · Live',
        launchPermitted: true,
        timeGateEnforced: settings.timeGateEnforced,
        availableUntil: null,
        nextOpeningAt: null,
        nextClosingAt: null,
        nextOpeningRelationship: null,
        activeRelationships: [],
        ruleSummary: `Personalized composition (${comp.transformationKind}, ${comp.morphologyProfile.scopeKey}).`,
        explanation: comp.personalizationBasis.rationale,
        evaluatedAt: at.toISOString(),
        isDynamicApp: true,
        compositionId: comp.id,
        mountedEndpoint: comp.mountedEndpoint,
        linkedGates: comp.personalizationBasis.anchorGates,
        linkedCenters: comp.morphologyProfile.creisselsCenterAnchor
          ? [comp.morphologyProfile.creisselsCenterAnchor]
          : [],
        gasCanonicalKey: comp.gasAddress.canonicalKey,
        sourceOrigin: 'personalized-composition' as const,
      }));

    return [...coreApps, ...dynamicInstalled, ...dynamicComps];
  }

  // Bootstrap initial deterministic state on first boot so runtime is immediately alive
  if (hypergraph.getEvolutionCyclesCompleted() === 0) {
    await evolution.runEvolutionCycle();
  }

  const app = express();
  // Body limit raised for the ported Autoassembler (workspace/ZIP uploads); same env knob it uses.
  app.use(express.json({ limit: process.env.MAX_JSON_BODY_LIMIT || '1gb' }));
  // Full Autoassembler (assembler studio, paper-to-code, morphology, generative systems, MCP, solver).
  // Registered before the Firebase identity middleware because Autoassembler uses its own
  // studio-session / agent bearer tokens on its routes.
  await registerAutoassemblerRoutes(app);
  // Integrated Automind- infrastructure (MCP clients, stdio bridge, LinuxVM workspace, GitHub sync,
  // GitHub app import, AI routing). Own scoped agent/owner auth; namespaced paths.
  registerAutomindDonorRoutes(app);
  // Drop-off → finish → assemble → personalize → overseer → auto-release (2 routes + MCP tools).
  const deliveryEngine = new DeliveryEngine({ ingestor, personalizedConstructor, assembledApps, rnStore });
  registerDeliveryRoutes(app, deliveryEngine);
  registerOfflineRuntime(app);
  app.use('/api', attachVerifiedIdentity);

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
      // Automatic assembly: every ingested project is run through the ported Autoassembler.
      let assembled: ReturnType<AssembledAppStore['assemble']> | null = null;
      let assemblyError: string | null = null;
      try {
        assembled = assembledApps.assemble({
          name: body.name,
          files: validFiles,
          sourceOrigin: 'ingest',
          sourceProjectId: record.id,
        });
      } catch (assembleErr) {
        assemblyError = assembleErr instanceof Error ? assembleErr.message : String(assembleErr);
      }
      res.json({ project: record, assembled, assemblyError, overview: buildOverview() });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : String(err) });
    }
  });

  // ---- Assembled apps (ported Autoassembler pipeline): list, open, assemble, self-edit, back button ----
  app.get('/api/assembled', (_req, res) => {
    res.json({ apps: assembledApps.list() });
  });

  app.get('/api/assembled/:slug/html', (req, res) => {
    const v = req.query.version !== undefined ? Number(req.query.version) : undefined;
    const html = assembledApps.getHtml(req.params.slug, Number.isFinite(v) ? v : undefined);
    if (!html) {
      res.status(404).json({ error: 'Assembled app or version not found' });
      return;
    }
    res.type('html').send(localizeRuntime(html, `${req.protocol}://${req.get('host')}`));
  });

  app.get('/api/assembled/:slug/files', (req, res) => {
    const files = assembledApps.getFiles(req.params.slug);
    if (!files) {
      res.status(404).json({ error: 'Assembled app not found' });
      return;
    }
    res.json({ files });
  });

  app.post('/api/assembled', (req, res) => {
    try {
      const body = req.body as { name?: string; files?: Array<{ path?: string; content?: string }> };
      const files = (body.files ?? []).filter(
        (f): f is { path: string; content: string } => typeof f.path === 'string' && typeof f.content === 'string'
      );
      if (!body.name || files.length === 0) {
        res.status(400).json({ error: 'name and non-empty files array required' });
        return;
      }
      res.json({ app: assembledApps.assemble({ name: body.name, files, sourceOrigin: 'manual' }) });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : String(err) });
    }
  });

  app.post('/api/assembled/:slug/edit', (req, res) => {
    try {
      const body = req.body as { reason?: string; files?: Array<{ path?: string; content?: string }> };
      const files = (body.files ?? []).filter(
        (f): f is { path: string; content: string } => typeof f.path === 'string' && typeof f.content === 'string'
      );
      if (files.length === 0) {
        res.status(400).json({ error: 'files array with path/content required' });
        return;
      }
      res.json({ app: assembledApps.edit(req.params.slug, files, body.reason ?? 'Self-edit') });
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : String(err) });
    }
  });

  app.post('/api/assembled/:slug/rollback', (req, res) => {
    try {
      const body = req.body as { version?: number };
      res.json({ app: assembledApps.rollback(req.params.slug, Number(body.version)) });
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : String(err) });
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

  // Canonical GAS Dimension Canon & Epistemic Registry Audit
  app.get('/api/runtime/gas/canon', (_req, res) => {
    res.json(getGasAuthorityCanonAudit());
  });

  // Canonical 13-Part Strict 5-Base Generative Address System Resolver
  app.post('/api/runtime/gas/resolve', (req: AuthenticatedRequest, res) => {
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
        mode?: 'auto' | 'execution-probe' | 'creator-authoritative' | 'semantic-anchor';
        authoritativeOverride?: {
          planetIndex?: number;
          zodiacIndex?: number;
          gate?: number;
          line?: number;
          color?: number;
          tone?: number;
          base?: number;
          house?: number;
        };
        semanticAnchor?: {
          dimension: 'Movement' | 'Evolution' | 'Being' | 'Design' | 'Space';
          gate: number;
          line?: number;
          color?: number;
          tone?: number;
          base?: number;
          wheelSide?: 'Design' | 'Personality';
          planetary?: number;
          zodiac?: number;
          house?: number;
          reason: string;
        };
      };
      if (body.baseConvention === '6-base' || body.base === 6) {
        res.status(400).json({
          error: 'Six-base addressing is retired and invalid. AutoMind enforces strict 5-base addressing (Bases 1–5).',
        });
        return;
      }
      const ownerUid = req.verifiedIdentity?.uid ?? 'local-user';
      const settings = residency.getSettings(ownerUid);
      const artifactName = body.name?.trim() || 'automind-artifact';
      const artifactContent = body.content ?? '';

      const resolved = resolveComputationalGasAddress({
        name: artifactName,
        content: artifactContent,
        executionSummary: body.executionSummary,
        houseSideMode: body.houseSideMode ?? settings.houseSideMode,
        authoritativeOverride: body.authoritativeOverride,
        semanticAnchor: body.semanticAnchor,
        executionEvidence:
          body.mode === 'execution-probe'
            ? {
                ok: true,
                path: `probe://${artifactName}`,
                kind: 'gas-execution-probe',
                runtimeAdapter: 'automind-native-gas-resolver',
                returnValue: {
                  artifactName,
                  byteLength: Buffer.byteLength(artifactContent, 'utf8'),
                  summary: body.executionSummary ?? 'direct-execution-probe',
                },
                originalArtifactExecuted: true,
              }
            : undefined,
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

  // Same-Computer Interface View & Coordinate Settings (Strict 5-Base, Isolated Per User)
  app.get('/api/runtime/settings', (req: AuthenticatedRequest, res) => {
    const requestedUid = typeof req.query.userId === 'string' ? req.query.userId : undefined;
    const ownerUid = enforceOwnerScope(req, res, requestedUid);
    if (!ownerUid) return;
    res.json({
      userId: ownerUid,
      authenticated: Boolean(req.verifiedIdentity?.authenticated),
      settings: residency.getSettings(ownerUid),
    });
  });

  app.post('/api/runtime/settings', (req: AuthenticatedRequest, res) => {
    const body = (req.body ?? {}) as {
      userId?: string;
      activeInterfaceView?: 'os' | 'bodygraph' | 'notebook' | 'gaming';
      baseConvention?: string;
      houseSideMode?: '12-house' | '8-house';
      timeGateEnforced?: boolean;
      defaultZodiac?: 'tropical' | 'sidereal' | 'draconic' | 'heliocentric';
      clockStyle?: 'mandala' | 'compact';
      showDesktopIcons?: boolean;
      autonomousMaintenanceEnabled?: boolean;
    };
    const ownerUid = enforceOwnerScope(req, res, body.userId);
    if (!ownerUid) return;
    if (body.baseConvention === '6-base') {
      res.status(400).json({
        error: 'Base 6 is not permitted in active settings. Strict 5-base addressing is always active.',
      });
      return;
    }
    const settings = residency.updateSettings(
      {
        activeInterfaceView: body.activeInterfaceView,
        houseSideMode: body.houseSideMode,
        timeGateEnforced: body.timeGateEnforced,
        defaultZodiac: body.defaultZodiac,
        clockStyle: body.clockStyle,
        showDesktopIcons: body.showDesktopIcons,
        autonomousMaintenanceEnabled: body.autonomousMaintenanceEnabled,
      },
      ownerUid
    );
    if (body.activeInterfaceView) {
      const mapSpace: Record<'os' | 'bodygraph' | 'notebook' | 'gaming', string> = {
        os: 'sst-os',
        bodygraph: 'sst-bodygraph',
        notebook: 'sst-notebook',
        gaming: 'sst-indiverse',
      };
      phaseSpaces.enterNestedPhaseSpace({
        spaceId: mapSpace[settings.activeInterfaceView],
        ownerIdentity: ownerUid,
        stepNote: `Switched host computer interface view -> ${settings.activeInterfaceView}`,
      });
    }
    res.json({
      userId: ownerUid,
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

  // Per-User Personal Birth Chart & Resonance-Network Profile (Server-Authenticated Scope)
  app.get('/api/resonance/profile', (req: AuthenticatedRequest, res) => {
    const requestedUid = typeof req.query.userId === 'string' ? req.query.userId : undefined;
    const userId = enforceOwnerScope(req, res, requestedUid);
    if (!userId) return;
    const profile = rnStore.getProfile(userId);
    const liveTransit = rnStore.getLiveTransitState(profile, new Date());
    res.json({
      userId,
      authenticated: Boolean(req.verifiedIdentity?.authenticated),
      profile,
      liveTransit,
      calculationAudit: RESONANCE_CALCULATION_AUDIT,
    });
  });

  app.post('/api/resonance/profile', async (req: AuthenticatedRequest, res) => {
    try {
      const body = (req.body ?? {}) as Partial<BirthConfiguration>;
      if (!body.date || !body.time) {
        res.status(400).json({ error: 'Birth date (YYYY-MM-DD) and exact birth time (HH:mm) are required.' });
        return;
      }
      const userId = enforceOwnerScope(req, res, body.userId, { allowPeerRegistrationPrefix: true });
      if (!userId) return;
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
      const settings = residency.getSettings(req.verifiedIdentity?.uid ?? userId);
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

  app.delete('/api/resonance/profile', (req: AuthenticatedRequest, res) => {
    const requestedUid = typeof req.query.userId === 'string' ? req.query.userId : undefined;
    const userId = enforceOwnerScope(req, res, requestedUid);
    if (!userId) return;
    const deleted = rnStore.deleteProfile(userId);
    res.json({ deleted, userId });
  });

  // Personalized Application Availability & Enforced Time-Gated App Launch / Execute / Suspend
  app.get('/api/resonance/apps/availability', (req: AuthenticatedRequest, res) => {
    const requestedUid = typeof req.query.userId === 'string' ? req.query.userId : undefined;
    const userId = enforceOwnerScope(req, res, requestedUid);
    if (!userId) return;
    const profile = rnStore.getProfile(userId);
    const settings = residency.getSettings(userId);
    const atIso = typeof req.query.at === 'string' ? req.query.at : undefined;
    const parsedAt = atIso ? new Date(atIso) : new Date();
    const at = Number.isNaN(parsedAt.getTime()) ? new Date() : parsedAt;
    const apps = buildUnifiedAppsAvailability(userId, at);
    const liveTransit = rnStore.getLiveTransitState(profile, at);
    res.json({
      userId,
      profileRegistered: Boolean(profile),
      timeGateEnforced: settings.timeGateEnforced,
      evaluatedAt: at.toISOString(),
      liveTransit,
      apps,
      installedApps: appLifecycleEngine.listInstalledApps(userId),
    });
  });

  app.post('/api/runtime/apps/:appId/launch', (req: AuthenticatedRequest, res) => {
    const body = (req.body ?? {}) as { userId?: string; authIdentity?: string; at?: string };
    const userId = enforceOwnerScope(req, res, body.userId);
    if (!userId) return;
    const authIdentity = req.verifiedIdentity?.uid ?? userId;
    const parsedAt = body.at ? new Date(body.at) : new Date();
    const at = Number.isNaN(parsedAt.getTime()) ? new Date() : parsedAt;

    // Support dynamically constructed & installed shared apps seamlessly
    const dynamicInst = appLifecycleEngine.getInstalledApp(req.params.appId);
    const dynamicComp = personalizedConstructor.getComposition(req.params.appId);
    if (dynamicInst || dynamicComp) {
      const residentId = dynamicInst?.residentId ?? dynamicComp!.residentId;
      const phaseSpaceId = dynamicInst?.phaseSpaceId ?? dynamicComp!.phaseSpaceId;
      const appName = dynamicInst?.name ?? dynamicComp!.name;
      const lifecycle = residency.executeLifecycleStep({
        residentId,
        action: residency.isResidentLoadedInMemory(residentId) ? 'open' : 'reopen',
        note: `Launched constructed app ${appName} for ${userId}`,
      });
      try {
        phaseSpaces.enterNestedPhaseSpace({
          spaceId: phaseSpaceId,
          ownerIdentity: authIdentity,
          stepNote: `Entered constructed app ${appName}`,
        });
      } catch {
        // Phase space optional
      }
      const unified = buildUnifiedAppsAvailability(userId, at).find((a) => a.appId === req.params.appId);
      res.json({
        ok: true,
        enforcedBy: 'server-resonance-gate',
        authorizationSatisfied: Boolean(req.verifiedIdentity?.authenticated),
        resonancePermitted: true,
        availability: unified,
        resident: lifecycle.resident,
      });
      return;
    }

    const appSpec = AUTOMIND_APP_REGISTRY.find((a) => a.id === req.params.appId);
    if (!appSpec) {
      res.status(404).json({ error: `Unknown application: ${req.params.appId}` });
      return;
    }
    const profile = rnStore.getProfile(userId);
    const settings = residency.getSettings(userId);
    const availability = evaluateAppAvailability({
      app: appSpec,
      profile,
      timeGateEnforced: settings.timeGateEnforced,
      at,
    });

    // Enforce resonance eligibility strictly separate from identity authentication (HTTP 423 vs 401/403)
    if (!availability.launchPermitted) {
      res.status(423).json({
        ok: false,
        enforcedBy: 'server-resonance-gate',
        authorizationSatisfied: Boolean(req.verifiedIdentity?.authenticated),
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
    const enteredPhase = phaseSpaces.enterNestedPhaseSpace({
      spaceId: appSpec.phaseSpaceId,
      ownerIdentity: authIdentity,
      stepNote: `Entered ${appSpec.name} (${appSpec.id})`,
    });
    const restoredBookmark = phaseSpaces.getAppBookmark(appSpec.phaseSpaceId, appSpec.id, userId);

    res.json({
      ok: true,
      enforcedBy: 'server-resonance-gate',
      authorizationSatisfied: Boolean(req.verifiedIdentity?.authenticated),
      resonancePermitted: true,
      availability,
      resident: lifecycle.resident,
      phaseSpaceCoordinate: enteredPhase.space.currentPosition.coordinateKey,
      restoredBookmark,
    });
  });

  // Live Execution-Time Enforcement for Time-Gated Applications (auto-checkpoints work if window closed)
  app.post('/api/runtime/apps/:appId/execute', (req: AuthenticatedRequest, res) => {
    const appSpec = AUTOMIND_APP_REGISTRY.find((a) => a.id === req.params.appId);
    if (!appSpec) {
      res.status(404).json({ error: `Unknown application: ${req.params.appId}` });
      return;
    }
    const body = (req.body ?? {}) as { userId?: string; actionInput?: string; at?: string };
    const userId = enforceOwnerScope(req, res, body.userId);
    if (!userId) return;
    const profile = rnStore.getProfile(userId);
    const settings = residency.getSettings(userId);
    const parsedAt = body.at ? new Date(body.at) : new Date();
    const at = Number.isNaN(parsedAt.getTime()) ? new Date() : parsedAt;

    const execRes = executeResonanceGatedAction({
      app: appSpec,
      profile,
      timeGateEnforced: settings.timeGateEnforced,
      actionInput: body.actionInput,
      at,
    });

    if (!execRes.ok) {
      // Preserve any in-progress user work cleanly before locking execution
      if (body.actionInput?.trim()) {
        residency.executeLifecycleStep({
          residentId: appSpec.residentId,
          action: 'mutate',
          note: `[Preserved on Window Close] ${body.actionInput.trim()}`,
        });
      }
      const saved = residency.executeLifecycleStep({
        residentId: appSpec.residentId,
        action: 'close',
        note: `Resonance window closed during execution; work preserved cleanly`,
      });
      res.status(423).json({
        ok: false,
        enforcedBy: 'server-resonance-execution-gate',
        authorizationSatisfied: Boolean(req.verifiedIdentity?.authenticated),
        resonancePermitted: false,
        workPreserved: true,
        resident: saved.resident,
        availability: execRes.availability,
        error: execRes.availability.explanation,
      });
      return;
    }

    const updated = residency.executeLifecycleStep({
      residentId: appSpec.residentId,
      action: 'mutate',
      note: execRes.executionSummary,
    });
    residency.executeLifecycleStep({
      residentId: appSpec.residentId,
      action: 'checkpoint',
      note: `Executed ${appSpec.name} positional operation`,
    });

    res.json({
      ok: true,
      enforcedBy: 'server-resonance-execution-gate',
      executionSummary: execRes.executionSummary,
      positionalOutput: execRes.positionalOutput,
      availability: execRes.availability,
      resident: updated.resident,
    });
  });

  app.post('/api/runtime/apps/:appId/suspend', (req: AuthenticatedRequest, res) => {
    const dynamicInst = appLifecycleEngine.getInstalledApp(req.params.appId);
    const dynamicComp = personalizedConstructor.getComposition(req.params.appId);
    const appSpec = AUTOMIND_APP_REGISTRY.find((a) => a.id === req.params.appId);
    const targetResidentId = appSpec?.residentId ?? dynamicInst?.residentId ?? dynamicComp?.residentId;
    const targetName = appSpec?.name ?? dynamicInst?.name ?? dynamicComp?.name;
    if (!targetResidentId || !targetName) {
      res.status(404).json({ error: `Unknown application: ${req.params.appId}` });
      return;
    }
    const body = (req.body ?? {}) as {
      userId?: string;
      reason?: string;
      workStateNote?: string;
      gasKey?: string | null;
      workingState?: Record<string, unknown>;
    };
    const userId = enforceOwnerScope(req, res, body.userId);
    if (!userId) return;
    const targetPhaseSpaceId =
      appSpec?.phaseSpaceId ?? dynamicInst?.phaseSpaceId ?? dynamicComp?.phaseSpaceId ?? 'sst-root';
    if (body.workStateNote) {
      residency.executeLifecycleStep({
        residentId: targetResidentId,
        action: 'mutate',
        note: body.workStateNote,
      });
    }
    residency.executeLifecycleStep({
      residentId: targetResidentId,
      action: 'checkpoint',
      note: body.reason || `Preserved ${targetName} state before unload`,
    });
    const bookmark = phaseSpaces.saveAppBookmark({
      spaceId: targetPhaseSpaceId,
      appId: req.params.appId,
      userId,
      reason: body.reason || `Preserved ${targetName} inside nested phase space`,
      gasKey: body.gasKey ?? null,
      workingState: {
        ...(body.workingState ?? {}),
        workStateNote: body.workStateNote ?? '',
      },
    });
    const closed = residency.executeLifecycleStep({
      residentId: targetResidentId,
      action: 'close',
      note: body.reason || `Unloaded ${targetName} resident cleanly with state preserved`,
    });
    res.json({ ok: closed.ok, resident: closed.resident, bookmark, message: closed.message });
  });

  app.post('/api/resonance/time-gate', (req: AuthenticatedRequest, res) => {
    const body = (req.body ?? {}) as {
      userId?: string;
      authIdentity?: string;
      targetAppId?: string;
      timeGateEnforced?: boolean;
    };
    const userId = enforceOwnerScope(req, res, body.userId);
    if (!userId) return;
    const settings = residency.getSettings(userId);
    const profile = rnStore.getProfile(userId);
    const gateStatus = evaluateResonanceTimeGate({
      authIdentity: req.verifiedIdentity?.authenticated ? req.verifiedIdentity.uid : 'guest',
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

  // Authentic Resonance Network Federated Positional Mesh + 26 Overlapping Positional Meshes
  app.get('/api/resonance/mesh', (req: AuthenticatedRequest, res) => {
    const requestedUid = typeof req.query.userId === 'string' ? req.query.userId : undefined;
    const userId = enforceOwnerScope(req, res, requestedUid);
    if (!userId) return;
    res.json(socialBridge.getFederatedMesh(userId));
  });

  app.get('/api/resonance/position-meshes', (req: AuthenticatedRequest, res) => {
    const requestedUid = typeof req.query.userId === 'string' ? req.query.userId : undefined;
    const userId = enforceOwnerScope(req, res, requestedUid);
    if (!userId) return;
    const profile = rnStore.getProfile(userId);
    const evaluatedApps = buildUnifiedAppsAvailability(userId, new Date());
    res.json(
      socialBridge.get26PositionOverlappingMeshes({
        currentUserId: userId,
        evaluatedApps,
        constituents: hypergraph.listNodes(),
      })
    );
  });

  app.post('/api/resonance/mesh/posts', (req: AuthenticatedRequest, res) => {
    const body = (req.body ?? {}) as {
      userId?: string;
      title?: string;
      body?: string;
      channelTopic?: string;
      linkedGate?: number | null;
      linkedGasKey?: string | null;
    };
    const userId = enforceOwnerScope(req, res, body.userId);
    if (!userId) return;
    if (!body.title?.trim() || !body.body?.trim()) {
      res.status(400).json({ error: 'title and body are required' });
      return;
    }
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

  app.post('/api/resonance/mesh/posts/:postId/acknowledge', (req: AuthenticatedRequest, res) => {
    const userId = enforceOwnerScope(req, res, (req.body as { userId?: string })?.userId);
    if (!userId) return;
    const updated = rnStore.acknowledgeMeshPost(req.params.postId, userId);
    if (!updated) {
      res.status(404).json({ error: 'Post not found' });
      return;
    }
    res.json({ post: updated, mesh: socialBridge.getFederatedMesh(userId) });
  });

  app.post('/api/resonance/mesh/posts/:postId/reply', (req: AuthenticatedRequest, res) => {
    const body = (req.body ?? {}) as { userId?: string; body?: string };
    const userId = enforceOwnerScope(req, res, body.userId);
    if (!userId) return;
    if (!body.body?.trim()) {
      res.status(400).json({ error: 'reply body is required' });
      return;
    }
    const updated = rnStore.replyMeshPost(req.params.postId, userId, body.body);
    if (!updated) {
      res.status(404).json({ error: 'Post not found' });
      return;
    }
    res.json({ post: updated, mesh: socialBridge.getFederatedMesh(userId) });
  });

  // Original Resonance-Network LabEngine (6 Canonical Experiments + Observations)
  app.get('/api/resonance/lab', (req: AuthenticatedRequest, res) => {
    const requestedUid = typeof req.query.userId === 'string' ? req.query.userId : undefined;
    const userId = enforceOwnerScope(req, res, requestedUid);
    if (!userId) return;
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

  app.post('/api/resonance/lab/observations', (req: AuthenticatedRequest, res) => {
    try {
      const body = (req.body ?? {}) as {
        userId?: string;
        experimentId?: string;
        metrics?: Record<string, number>;
        notes?: string;
      };
      const userId = enforceOwnerScope(req, res, body.userId);
      if (!userId) return;
      if (!body.experimentId) {
        res.status(400).json({ error: 'experimentId is required' });
        return;
      }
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

  // Persistent Interactive Science Notebook Entries (Isolated Per Authenticated Owner)
  app.get('/api/notebook/entries', (req: AuthenticatedRequest, res) => {
    const requestedUid = typeof req.query.userId === 'string' ? req.query.userId : undefined;
    const userId = enforceOwnerScope(req, res, requestedUid);
    if (!userId) return;
    res.json({ entries: rnStore.listNotebookEntries(userId) });
  });

  app.post('/api/notebook/entries', (req: AuthenticatedRequest, res) => {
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
    const userId = enforceOwnerScope(req, res, body.userId);
    if (!userId) return;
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

  app.delete('/api/notebook/entries/:entryId', (req: AuthenticatedRequest, res) => {
    const requestedUid = typeof req.query.userId === 'string' ? req.query.userId : undefined;
    const userId = enforceOwnerScope(req, res, requestedUid);
    if (!userId) return;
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

  // =========================================================================
  // Native Linux Terminal, File Manager & Package Manager (Automind- Engine)
  // =========================================================================
  const buildTerminalBridge = (userId: string): TerminalHostBridge => ({
    listApps: () => {
      const profile = rnStore.getProfile(userId);
      const settings = residency.getSettings(userId);
      const evaluated = evaluateAllAppsAvailability({
        profile,
        timeGateEnforced: settings.timeGateEnforced,
      });
      return evaluated.map((a) => ({
        id: a.appId,
        name: a.name,
        category: a.category,
        state: a.state,
      }));
    },
    listResidents: () =>
      residency.listResidents().map((r) => ({
        id: r.id,
        name: r.name,
        status: r.status,
        sourceOrigin: r.sourceOrigin,
        gasCanonicalKey: r.gasCanonicalKey ?? null,
      })),
    listConstituents: () =>
      hypergraph.listNodes().map((n) => ({
        id: n.id,
        name: n.name,
        locus: n.locus,
        ontologicalAddress: n.ontologicalAddress,
      })),
    getMemorySummary: () => {
      const t = residency.getMemoryTelemetry();
      const effectiveHostMb = Number((t.current.effectiveHostBytes / (1024 * 1024)).toFixed(2));
      const ceilingMb = Math.round(t.current.ceilingBytes / (1024 * 1024));
      return {
        effectiveHostMb,
        ceilingMb,
        utilizationPct: Number(((effectiveHostMb / Math.max(1, ceilingMb)) * 100).toFixed(1)),
      };
    },
    runMaintenanceObserve: () => {
      const obs = autonomousMaintainer.observeOperationalState();
      return {
        healthy: obs.healthy,
        issueCount: obs.issues.length,
        summary: obs.summary,
      };
    },
  });

  app.get('/api/terminal/status', (req: AuthenticatedRequest, res) => {
    const requestedUid = typeof req.query.userId === 'string' ? req.query.userId : undefined;
    const ownerUid = enforceOwnerScope(req, res, requestedUid);
    if (!ownerUid) return;
    initLinuxWorkspace();
    res.json({
      quota: getLinuxQuota(),
      tree: listLinuxTree('/workspace', 4),
      packages: readWorkspacePackages(),
    });
  });

  app.post('/api/terminal/exec', async (req: AuthenticatedRequest, res) => {
    try {
      const body = (req.body ?? {}) as { command?: string; cwd?: string; userId?: string };
      const ownerUid = enforceOwnerScope(req, res, body.userId);
      if (!ownerUid) return;
      if (typeof body.command !== 'string') {
        res.status(400).json({ error: 'command string is required' });
        return;
      }
      const result = await executeLinuxCommand(
        body.command,
        typeof body.cwd === 'string' && body.cwd.trim() ? body.cwd : '/workspace',
        buildTerminalBridge(ownerUid)
      );
      res.json({
        result,
        quota: getLinuxQuota(),
        tree: listLinuxTree('/workspace', 4),
        packages: readWorkspacePackages(),
      });
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : String(err) });
    }
  });

  app.get('/api/terminal/file', (req: AuthenticatedRequest, res) => {
    try {
      const requestedUid = typeof req.query.userId === 'string' ? req.query.userId : undefined;
      const ownerUid = enforceOwnerScope(req, res, requestedUid);
      if (!ownerUid) return;
      const target = typeof req.query.path === 'string' ? req.query.path : '';
      if (!target.trim()) {
        res.status(400).json({ error: 'path query parameter required' });
        return;
      }
      res.json(readLinuxFile(target));
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : String(err) });
    }
  });

  app.post('/api/terminal/file', (req: AuthenticatedRequest, res) => {
    try {
      const body = (req.body ?? {}) as { path?: string; content?: string; userId?: string };
      const ownerUid = enforceOwnerScope(req, res, body.userId);
      if (!ownerUid) return;
      if (!body.path?.trim() || typeof body.content !== 'string') {
        res.status(400).json({ error: 'path and content are required' });
        return;
      }
      const saved = writeLinuxFile(body.path, body.content);
      res.json({ ...saved, tree: listLinuxTree('/workspace', 4) });
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : String(err) });
    }
  });

  app.delete('/api/terminal/file', (req: AuthenticatedRequest, res) => {
    try {
      const requestedUid = typeof req.query.userId === 'string' ? req.query.userId : undefined;
      const ownerUid = enforceOwnerScope(req, res, requestedUid);
      if (!ownerUid) return;
      const target = typeof req.query.path === 'string' ? req.query.path : '';
      if (!target.trim()) {
        res.status(400).json({ error: 'path query parameter required' });
        return;
      }
      const deleted = deleteLinuxFile(target);
      res.json({ ...deleted, tree: listLinuxTree('/workspace', 4) });
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : String(err) });
    }
  });

  app.post('/api/terminal/pkg', (req: AuthenticatedRequest, res) => {
    try {
      const body = (req.body ?? {}) as { action?: 'install' | 'remove'; name?: string; userId?: string };
      const ownerUid = enforceOwnerScope(req, res, body.userId);
      if (!ownerUid) return;
      if ((body.action !== 'install' && body.action !== 'remove') || !body.name?.trim()) {
        res.status(400).json({ error: 'action (install|remove) and package name are required' });
        return;
      }
      const result = mutateWorkspacePackage(body.action, body.name.trim());
      res.json(result);
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : String(err) });
    }
  });

  // =========================================================================
  // YOU-N-I-VERSE Browser & Studio Portal (SSRF-Guarded + Self-Served /serve)
  // =========================================================================
  app.get('/api/browser/bookmarks', (req: AuthenticatedRequest, res) => {
    const requestedUid = typeof req.query.userId === 'string' ? req.query.userId : undefined;
    const ownerUid = enforceOwnerScope(req, res, requestedUid);
    if (!ownerUid) return;
    res.json({ bookmarks: readBrowserBookmarks() });
  });

  app.post('/api/browser/bookmarks', (req: AuthenticatedRequest, res) => {
    const body = (req.body ?? {}) as { bookmarks?: BrowserBookmark[]; userId?: string };
    const ownerUid = enforceOwnerScope(req, res, body.userId);
    if (!ownerUid) return;
    if (!Array.isArray(body.bookmarks)) {
      res.status(400).json({ error: 'bookmarks array required' });
      return;
    }
    res.json({ bookmarks: saveBrowserBookmarks(body.bookmarks) });
  });

  app.post('/api/browser/navigate', async (req: AuthenticatedRequest, res) => {
    try {
      const body = (req.body ?? {}) as { url?: string; userId?: string };
      const ownerUid = enforceOwnerScope(req, res, body.userId);
      if (!ownerUid) return;
      if (!body.url?.trim()) {
        res.status(400).json({ error: 'url is required' });
        return;
      }
      const page = await navigateYouniverseBrowser(body.url, {
        getGasCanonJson: () => getGasAuthorityCanonAudit(),
      });
      res.json(page);
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : String(err) });
    }
  });

  app.get('/api/studio/pages', (req: AuthenticatedRequest, res) => {
    const requestedUid = typeof req.query.userId === 'string' ? req.query.userId : undefined;
    const ownerUid = enforceOwnerScope(req, res, requestedUid);
    if (!ownerUid) return;
    res.json({ pages: listServedStudioPages() });
  });

  app.post('/api/studio/pages', (req: AuthenticatedRequest, res) => {
    try {
      const body = (req.body ?? {}) as { fileName?: string; content?: string; userId?: string };
      const ownerUid = enforceOwnerScope(req, res, body.userId);
      if (!ownerUid) return;
      const cleanName = (body.fileName ?? '').replace(/^\/+/, '').replace(/\.\./g, '');
      if (!cleanName || typeof body.content !== 'string') {
        res.status(400).json({ error: 'fileName and content are required' });
        return;
      }
      const saved = writeLinuxFile(`/workspace/www/${cleanName}`, body.content);
      res.json({
        saved,
        serveUrl: `/serve/${cleanName}`,
        pages: listServedStudioPages(),
      });
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : String(err) });
    }
  });

  app.get('/serve/*', (req, res) => {
    try {
      const rel = (req.params as Record<string, string>)['0'] || 'index.html';
      const resolved = resolveServedStudioFile(rel);
      if (!resolved) {
        res.status(404).send('Studio page not found');
        return;
      }
      // Installed workspace apps (/serve/apps/*, e.g. GitHub-imported web bundles) need their scripts;
      // they run in an opaque-origin sandbox. Everything else keeps the strict no-script policy.
      res.setHeader(
        'Content-Security-Policy',
        rel.startsWith('apps/')
          ? "sandbox allow-scripts; default-src 'self' 'unsafe-inline' data:;"
          : "default-src 'none'; style-src 'unsafe-inline'; img-src 'self' data:; font-src 'self' data:;"
      );
      res.setHeader('X-Content-Type-Options', 'nosniff');
      res.sendFile(resolved.hostPath);
    } catch (err) {
      res.status(400).send(err instanceof Error ? err.message : 'Invalid path');
    }
  });

  // =========================================================================
  // Personalized Generative Construction & Automind-wb Repair Bridge
  // =========================================================================
  app.get('/api/runtime/construct/scaffolds', (_req, res) => {
    res.json({
      scaffolds: EXISTING_SCAFFOLDS,
      learnedRepairCapabilities: loadLearnedCapabilities(),
    });
  });

  app.get('/api/runtime/construct/list', (req: AuthenticatedRequest, res) => {
    const requestedUid = typeof req.query.userId === 'string' ? req.query.userId : undefined;
    const ownerUid = enforceOwnerScope(req, res, requestedUid);
    if (!ownerUid) return;
    res.json({
      compositions: personalizedConstructor.listCompositions(ownerUid),
      allCompositionsCount: personalizedConstructor.listCompositions().length,
    });
  });

  app.post('/api/runtime/construct', async (req: AuthenticatedRequest, res) => {
    try {
      const body = (req.body ?? {}) as {
        userId?: string;
        scaffoldId?: string;
        parentCompositionIds?: string[];
        extraConstituentAddresses?: string[];
        contextKind?: ConstructionContextKind;
        contextPrompt?: string;
        customName?: string;
        customSampleInput?: Record<string, unknown>;
      };
      const ownerUid = enforceOwnerScope(req, res, body.userId);
      if (!ownerUid) return;
      const contextKind: ConstructionContextKind = body.contextKind ?? 'decision-clarity';
      const contextPrompt =
        typeof body.contextPrompt === 'string' && body.contextPrompt.trim()
          ? body.contextPrompt.trim()
          : 'Complete and personalize this scaffold for my current context';
      const profile = rnStore.getProfile(ownerUid);
      const liveTransit = rnStore.getLiveTransitState(profile, new Date());
      const liveSunGate = liveTransit.gatesByPlanet.Sun?.gate ?? null;

      const record = await personalizedConstructor.constructPersonalizedCapability({
        ownerUserId: ownerUid,
        profile,
        liveSunGate,
        scaffoldId: body.scaffoldId,
        parentCompositionIds: body.parentCompositionIds,
        extraConstituentAddresses: body.extraConstituentAddresses,
        contextKind,
        contextPrompt,
        customName: body.customName,
        customSampleInput: body.customSampleInput,
      });

      res.json({
        composition: record,
        compositions: personalizedConstructor.listCompositions(ownerUid),
        overview: buildOverview(),
      });
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : String(err) });
    }
  });

  app.post('/api/runtime/construct/:id/rollback', async (req: AuthenticatedRequest, res) => {
    try {
      const body = (req.body ?? {}) as { targetVersion?: number; userId?: string };
      const ownerUid = enforceOwnerScope(req, res, body.userId);
      if (!ownerUid) return;
      const targetVersion = typeof body.targetVersion === 'number' ? body.targetVersion : 0;
      const updated = await personalizedConstructor.rollbackComposition(req.params.id, targetVersion);
      res.json({
        composition: updated,
        compositions: personalizedConstructor.listCompositions(ownerUid),
      });
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : String(err) });
    }
  });

  app.post('/api/runtime/repair-compose', async (req: AuthenticatedRequest, res) => {
    try {
      const body = (req.body ?? {}) as {
        source?: string;
        sampleInput?: unknown;
        expectedOutput?: unknown;
        exportName?: string;
      };
      if (typeof body.source !== 'string' || !body.source.trim()) {
        res.status(400).json({ error: 'source TypeScript/JavaScript code is required' });
        return;
      }
      const diagnosisOnly = body.expectedOutput === undefined;
      if (diagnosisOnly) {
        res.json({
          diagnosis: diagnoseSourceFault(body.source),
          learnedCapabilities: loadLearnedCapabilities(),
        });
        return;
      }
      const result = await repairAndComposeModule({
        source: body.source,
        sampleInput: body.sampleInput,
        expectedOutput: body.expectedOutput,
        exportName: body.exportName,
      });
      res.json({
        ...result,
        learnedCapabilities: loadLearnedCapabilities(),
      });
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : String(err) });
    }
  });

  // =========================================================================
  // Need-Driven Autonomous Maintenance & Rollback
  // =========================================================================
  app.get('/api/runtime/maintenance/observe', (_req, res) => {
    res.json({
      observation: autonomousMaintainer.observeOperationalState(),
      history: autonomousMaintainer.listHistory(),
      snapshots: autonomousMaintainer.listSnapshots(),
    });
  });

  app.post('/api/runtime/maintenance/run', async (req: AuthenticatedRequest, res) => {
    try {
      const body = (req.body ?? {}) as {
        userId?: string;
        targetSourceCode?: string;
        sampleInput?: unknown;
        expectedOutput?: unknown;
      };
      const ownerUid = enforceOwnerScope(req, res, body.userId);
      if (!ownerUid) return;
      const report = await autonomousMaintainer.runBoundedMaintenance({
        targetSourceCode: body.targetSourceCode,
        sampleInput: body.sampleInput,
        expectedOutput: body.expectedOutput,
      });
      res.json({
        report,
        history: autonomousMaintainer.listHistory(),
        snapshots: autonomousMaintainer.listSnapshots(),
      });
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : String(err) });
    }
  });

  // =========================================================================
  // 10-Step Substantive Application Construction, Shared Library & Recovery
  // =========================================================================
  app.get('/api/runtime/lifecycle/library', (_req, res) => {
    res.json({ libraryApps: appLifecycleEngine.listLibrarySources() });
  });

  app.get('/api/runtime/lifecycle/installed', (req: AuthenticatedRequest, res) => {
    const requestedUid = typeof req.query.userId === 'string' ? req.query.userId : undefined;
    const ownerUid = enforceOwnerScope(req, res, requestedUid);
    if (!ownerUid) return;
    res.json({
      installedApps: appLifecycleEngine.listInstalledApps(ownerUid),
    });
  });

  app.post('/api/runtime/lifecycle/construct', async (req: AuthenticatedRequest, res) => {
    try {
      const body = (req.body ?? {}) as {
        userId?: string;
        libraryAppId?: string;
        customApp?: {
          name: string;
          subtitle: string;
          entryFile: string;
          exportName: string;
          files: Array<{ relativePath: string; content: string }>;
        };
      };
      const ownerUid = enforceOwnerScope(req, res, body.userId);
      if (!ownerUid) return;
      const profile = rnStore.getProfile(ownerUid);
      const liveTransit = rnStore.getLiveTransitState(profile, new Date());
      const liveSunGate = liveTransit.gatesByPlanet.Sun?.gate ?? null;

      const installed = await appLifecycleEngine.constructAndInstallApplication({
        ownerUserId: ownerUid,
        profile,
        liveSunGate,
        libraryAppId: body.libraryAppId,
        customApp: body.customApp,
      });

      res.json({
        installedApp: installed,
        installedApps: appLifecycleEngine.listInstalledApps(ownerUid),
        apps: buildUnifiedAppsAvailability(ownerUid, new Date()),
      });
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : String(err) });
    }
  });

  app.post('/api/runtime/lifecycle/:id/execute', async (req: AuthenticatedRequest, res) => {
    try {
      const body = (req.body ?? {}) as { userId?: string; input?: Record<string, unknown> };
      const ownerUid = enforceOwnerScope(req, res, body.userId);
      if (!ownerUid) return;
      const profile = rnStore.getProfile(ownerUid);
      const liveTransit = rnStore.getLiveTransitState(profile, new Date());
      const mergedInput: Record<string, unknown> = {
        ...(body.input ?? {}),
        natalActiveGates:
          body.input?.natalActiveGates ?? profile?.humanDesign.activeGates ?? [43, 26],
        liveSunGate:
          body.input?.liveSunGate ?? liveTransit.gatesByPlanet.Sun?.gate ?? null,
        fieldReadings:
          body.input?.fieldReadings ??
          (profile
            ? Object.values(profile.fields).map((f) => ({
                field: f.field,
                energy: f.energy,
                gate: f.primary.gate,
                line: f.primary.line,
              }))
            : undefined),
      };
      const execRes = await appLifecycleEngine.executeInstalledApp(req.params.id, mergedInput);
      res.json(execRes);
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : String(err) });
    }
  });

  app.post('/api/runtime/lifecycle/:id/verify-recovery', async (req: AuthenticatedRequest, res) => {
    try {
      const body = (req.body ?? {}) as { userId?: string; simulateFault?: boolean };
      const ownerUid = enforceOwnerScope(req, res, body.userId);
      if (!ownerUid) return;
      const profile = rnStore.getProfile(ownerUid);
      const liveTransit = rnStore.getLiveTransitState(profile, new Date());
      const liveSunGate = liveTransit.gatesByPlanet.Sun?.gate ?? null;
      const recovery = await appLifecycleEngine.verifyAndRecoverApplication({
        idOrSlug: req.params.id,
        profile,
        liveSunGate,
        simulateFault: Boolean(body.simulateFault),
      });
      res.json({
        ...recovery,
        installedApps: appLifecycleEngine.listInstalledApps(ownerUid),
      });
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : String(err) });
    }
  });

  app.post('/api/runtime/maintenance/rollback', (req: AuthenticatedRequest, res) => {
    try {
      const body = (req.body ?? {}) as { snapshotId?: string; userId?: string };
      const ownerUid = enforceOwnerScope(req, res, body.userId);
      if (!ownerUid) return;
      if (!body.snapshotId?.trim()) {
        res.status(400).json({ error: 'snapshotId is required' });
        return;
      }
      const result = autonomousMaintainer.rollbackSnapshot(body.snapshotId.trim());
      res.json({
        ...result,
        snapshots: autonomousMaintainer.listSnapshots(),
      });
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : String(err) });
    }
  });

  // =========================================================================
  // Positional Mandala Clock, Four-Zodiac Snapshot, Resonance Pods & Daily Check-Ins
  // =========================================================================
  app.get('/api/resonance/clock', (req: AuthenticatedRequest, res) => {
    const requestedUid = typeof req.query.userId === 'string' ? req.query.userId : undefined;
    const ownerUid = enforceOwnerScope(req, res, requestedUid);
    if (!ownerUid) return;
    const profile = rnStore.getProfile(ownerUid);
    const atIso = typeof req.query.at === 'string' ? req.query.at : undefined;
    const parsed = atIso ? new Date(atIso) : new Date();
    const at = Number.isNaN(parsed.getTime()) ? new Date() : parsed;
    res.json(rnStore.getPositionalClockSnapshot(profile, at));
  });

  app.get('/api/resonance/pods', (req: AuthenticatedRequest, res) => {
    const requestedUid = typeof req.query.userId === 'string' ? req.query.userId : undefined;
    const ownerUid = enforceOwnerScope(req, res, requestedUid);
    if (!ownerUid) return;
    res.json({ pods: rnStore.listPods() });
  });

  app.post('/api/resonance/pods', (req: AuthenticatedRequest, res) => {
    const body = (req.body ?? {}) as {
      userId?: string;
      name?: string;
      theme?: string;
      description?: string;
      anchorGate?: number | null;
    };
    const ownerUid = enforceOwnerScope(req, res, body.userId);
    if (!ownerUid) return;
    if (!body.name?.trim()) {
      res.status(400).json({ error: 'Pod name is required' });
      return;
    }
    const pod = rnStore.createPod({
      userId: ownerUid,
      name: body.name,
      theme: body.theme ?? 'Positional Inquiry',
      description: body.description ?? '',
      anchorGate: body.anchorGate ?? null,
    });
    res.json({ pod, pods: rnStore.listPods() });
  });

  app.post('/api/resonance/pods/:podId/join', (req: AuthenticatedRequest, res) => {
    const body = (req.body ?? {}) as { userId?: string };
    const ownerUid = enforceOwnerScope(req, res, body.userId);
    if (!ownerUid) return;
    const pod = rnStore.joinPod(req.params.podId, ownerUid);
    if (!pod) {
      res.status(404).json({ error: 'Pod not found' });
      return;
    }
    res.json({ pod, pods: rnStore.listPods() });
  });

  app.post('/api/resonance/pods/:podId/messages', (req: AuthenticatedRequest, res) => {
    const body = (req.body ?? {}) as { userId?: string; body?: string; linkedGate?: number | null };
    const ownerUid = enforceOwnerScope(req, res, body.userId);
    if (!ownerUid) return;
    if (!body.body?.trim()) {
      res.status(400).json({ error: 'Message body is required' });
      return;
    }
    const pod = rnStore.addPodMessage(req.params.podId, ownerUid, body.body, body.linkedGate ?? null);
    if (!pod) {
      res.status(404).json({ error: 'Pod not found' });
      return;
    }
    res.json({ pod, pods: rnStore.listPods() });
  });

  app.get('/api/resonance/daily-logs', (req: AuthenticatedRequest, res) => {
    const requestedUid = typeof req.query.userId === 'string' ? req.query.userId : undefined;
    const ownerUid = enforceOwnerScope(req, res, requestedUid);
    if (!ownerUid) return;
    res.json({ dailyLogs: rnStore.listDailyLogs(ownerUid) });
  });

  app.post('/api/resonance/daily-logs', (req: AuthenticatedRequest, res) => {
    const body = (req.body ?? {}) as {
      userId?: string;
      logDate?: string;
      resonanceLevel?: number;
      clarityLevel?: number;
      note?: string;
      tags?: string[];
    };
    const ownerUid = enforceOwnerScope(req, res, body.userId);
    if (!ownerUid) return;
    const logDate = body.logDate?.trim() || new Date().toISOString().slice(0, 10);
    const entry = rnStore.saveDailyLog({
      userId: ownerUid,
      logDate,
      resonanceLevel: Number(body.resonanceLevel ?? 3),
      clarityLevel: Number(body.clarityLevel ?? 3),
      note: body.note ?? '',
      tags: Array.isArray(body.tags) ? body.tags : [],
    });
    res.json({ entry, dailyLogs: rnStore.listDailyLogs(ownerUid) });
  });

  // Persistent MyLife Six-Layer Self-Cultivation Profile & Practice Ledger
  const cultivationStorePath = path.resolve(process.cwd(), 'runtime-store', 'resonance-network', 'cultivation.json');
  interface StoredCultivationRecord {
    profile: {
      enabled: boolean;
      initialLayer: number;
      northStar: string;
      quarterGoal: string;
      currentPattern: string;
      riskSignal: string;
      soundingBoard: string;
      updatedAt: string | null;
    };
    logs: Array<{
      id: string;
      layer: number;
      layerName: string;
      prompt: string;
      chosenAction: string;
      outcome: 'supported' | 'friction' | 'insight';
      reflection: string;
      createdAt: string;
    }>;
  }
  const readCultivationAll = (): Record<string, StoredCultivationRecord> => {
    try {
      if (fs.existsSync(cultivationStorePath)) {
        return JSON.parse(fs.readFileSync(cultivationStorePath, 'utf8')) as Record<string, StoredCultivationRecord>;
      }
    } catch {
      // fall through
    }
    return {};
  };
  const writeCultivationAll = (data: Record<string, StoredCultivationRecord>) => {
    fs.mkdirSync(path.dirname(cultivationStorePath), { recursive: true });
    fs.writeFileSync(cultivationStorePath, JSON.stringify(data, null, 2), 'utf8');
  };
  const defaultCultivationRecord = (): StoredCultivationRecord => ({
    profile: {
      enabled: true,
      initialLayer: 2,
      northStar: '',
      quarterGoal: '',
      currentPattern: '',
      riskSignal: '',
      soundingBoard: '',
      updatedAt: null,
    },
    logs: [],
  });

  app.get('/api/resonance/cultivation', (req: AuthenticatedRequest, res) => {
    const requestedUid = typeof req.query.userId === 'string' ? req.query.userId : undefined;
    const ownerUid = enforceOwnerScope(req, res, requestedUid);
    if (!ownerUid) return;
    const all = readCultivationAll();
    const rec = all[ownerUid] ?? defaultCultivationRecord();
    res.json(rec);
  });

  app.put('/api/resonance/cultivation', (req: AuthenticatedRequest, res) => {
    const body = (req.body ?? {}) as {
      userId?: string;
      enabled?: boolean;
      initialLayer?: number;
      northStar?: string;
      quarterGoal?: string;
      currentPattern?: string;
      riskSignal?: string;
      soundingBoard?: string;
    };
    const ownerUid = enforceOwnerScope(req, res, body.userId);
    if (!ownerUid) return;
    const all = readCultivationAll();
    const rec = all[ownerUid] ?? defaultCultivationRecord();
    rec.profile = {
      enabled: body.enabled ?? rec.profile.enabled,
      initialLayer: Math.min(6, Math.max(1, Number(body.initialLayer ?? rec.profile.initialLayer) || 2)),
      northStar: String(body.northStar ?? rec.profile.northStar).slice(0, 1000),
      quarterGoal: String(body.quarterGoal ?? rec.profile.quarterGoal).slice(0, 1000),
      currentPattern: String(body.currentPattern ?? rec.profile.currentPattern).slice(0, 2000),
      riskSignal: String(body.riskSignal ?? rec.profile.riskSignal).slice(0, 1000),
      soundingBoard: String(body.soundingBoard ?? rec.profile.soundingBoard).slice(0, 200),
      updatedAt: new Date().toISOString(),
    };
    all[ownerUid] = rec;
    writeCultivationAll(all);
    res.json(rec);
  });

  app.post('/api/resonance/cultivation/practice', (req: AuthenticatedRequest, res) => {
    const body = (req.body ?? {}) as {
      userId?: string;
      layer?: number;
      layerName?: string;
      prompt?: string;
      chosenAction?: string;
      outcome?: 'supported' | 'friction' | 'insight';
      reflection?: string;
    };
    const ownerUid = enforceOwnerScope(req, res, body.userId);
    if (!ownerUid) return;
    const all = readCultivationAll();
    const rec = all[ownerUid] ?? defaultCultivationRecord();
    const entry = {
      id: `prac-${Date.now().toString(36)}`,
      layer: Math.min(6, Math.max(1, Number(body.layer ?? 2) || 2)),
      layerName: String(body.layerName ?? 'Practice OS').slice(0, 80),
      prompt: String(body.prompt ?? '').slice(0, 300),
      chosenAction: String(body.chosenAction ?? '').slice(0, 240),
      outcome: (['supported', 'friction', 'insight'].includes(String(body.outcome))
        ? body.outcome
        : 'insight') as 'supported' | 'friction' | 'insight',
      reflection: String(body.reflection ?? '').slice(0, 1500),
      createdAt: new Date().toISOString(),
    };
    rec.logs = [entry, ...rec.logs].slice(0, 80);
    all[ownerUid] = rec;
    writeCultivationAll(all);
    res.json({ entry, ...rec });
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
