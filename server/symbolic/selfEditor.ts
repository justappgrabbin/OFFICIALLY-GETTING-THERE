import { execFile } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { promisify } from 'node:util';
import type { SelfLogicFileState, SelfLogicSnapshot } from '../../src/types/runtime.ts';
import type { HypergraphStore } from './hypergraph.ts';
import {
  SANDBOX_TMP_DIR,
  SELF_LOGIC_DIR,
  SNAPSHOTS_DIR,
  atomicWriteFile,
  resolveConfinedPath,
  sha256Short,
} from './storage.ts';

const execFileAsync = promisify(execFile);

const INITIAL_PLANNER_HEURISTICS = `// Persistent Operational Logic: Planner Heuristics
// Rewritten autonomously by the symbolic runtime when execution outcomes shift strategy weights.
export const LOGIC_VERSION = 1;

export const STRATEGY_WEIGHTS = {
  reuseExistingConstituent: 1.4,
  morphologicalComposition: 1.15,
  defensiveFallbackSynthesis: 0.95,
  ruleGuidedNormalization: 1.25,
};

export function rankStrategyCandidates(candidates, context = {}) {
  const preferSafety = Boolean(context.requireStrictValidation);
  return [...candidates].sort((a, b) => {
    const baseA = (STRATEGY_WEIGHTS[a.strategy] ?? 1.0) + (a.reuseCount ?? 0) * 0.2;
    const baseB = (STRATEGY_WEIGHTS[b.strategy] ?? 1.0) + (b.reuseCount ?? 0) * 0.2;
    const safetyA = preferSafety && a.hasGuards ? 0.5 : 0;
    const safetyB = preferSafety && b.hasGuards ? 0.5 : 0;
    return (baseB + safetyB) - (baseA + safetyA);
  });
}

export function selectRepairOperator(failureMessage) {
  const msg = String(failureMessage || '').toLowerCase();
  if (msg.includes('null') || msg.includes('undefined') || msg.includes('empty')) {
    return 'inject-null-guard';
  }
  if (msg.includes('nan') || msg.includes('divide') || msg.includes('zero')) {
    return 'inject-zero-divisor-guard';
  }
  if (msg.includes('type') || msg.includes('number') || msg.includes('coerce')) {
    return 'inject-numeric-coercion';
  }
  return 'wrap-defensive-fallback';
}
`;

const INITIAL_SYNTHESIS_OPERATORS = `// Persistent Operational Logic: Deterministic Synthesis & Repair Operators
// Used directly by the program synthesizer to generate and repair TypeScript code.
export const LOGIC_VERSION = 1;

export function applyRepairOperator(sourceCode, operatorName) {
  if (operatorName === 'inject-zero-divisor-guard') {
    return sourceCode.replace(
      /\\/\\s*([a-zA-Z0-9_$.]+)/g,
      '/ ((($1) === 0 || !Number.isFinite($1)) ? 1 : ($1))'
    );
  }
  if (operatorName === 'inject-null-guard') {
    return sourceCode.replace(
      /export function ([a-zA-Z0-9_]+)\\(([^)]*)\\)\\s*\\{/g,
      'export function $1($2) {\\n  if (arguments[0] === null || arguments[0] === undefined) return { ok: false, error: "Null input guarded", value: null };'
    );
  }
  if (operatorName === 'inject-numeric-coercion') {
    return sourceCode.replace(
      /Number\\(([^)]+)\\)/g,
      '(Number.isFinite(Number($1)) ? Number($1) : 0)'
    );
  }
  return sourceCode;
}

export function synthesizeReducerBody(metricField) {
  return [
    'const values = items.map((item) => Number(item?.[' + JSON.stringify(metricField) + '] ?? item?.value ?? 0)).filter((v) => Number.isFinite(v));',
    'const count = values.length;',
    'const sum = values.reduce((acc, v) => acc + v, 0);',
    'const mean = count > 0 ? Number((sum / count).toFixed(4)) : 0;',
    'const min = count > 0 ? Math.min(...values) : 0;',
    'const max = count > 0 ? Math.max(...values) : 0;',
    'return { count, sum, mean, min, max };',
  ].join('\\n  ');
}
`;

const INITIAL_LEARNED_RULES = `// Persistent Operational Logic: Compiled Symbolic Rules
// Automatically regenerated whenever new symbolic rules are verified and activated.
export const LOGIC_VERSION = 1;

export const ACTIVE_RULES = [];

export function applyLearnedRules(record) {
  if (!record || typeof record !== 'object') return record;
  let next = { ...record };
  for (const rule of ACTIVE_RULES) {
    try {
      if (rule.predicate(next)) {
        next = rule.transform(next);
      }
    } catch {
      // Isolated rule evaluation error leaves record intact
    }
  }
  return next;
}
`;

const SELF_LOGIC_INDEX_FILE = path.resolve(SELF_LOGIC_DIR, 'meta.json');

interface SelfLogicMeta {
  files: Record<
    string,
    {
      ontologicalAddress: string;
      version: number;
      lastModified: string;
      snapshots: SelfLogicSnapshot[];
    }
  >;
}

export class SelfLogicManager {
  private meta: SelfLogicMeta;
  private hypergraph: HypergraphStore;

  constructor(hypergraph: HypergraphStore) {
    this.hypergraph = hypergraph;
    this.meta = { files: {} };
    this.bootstrap();
  }

  private bootstrap(): void {
    const defaults: Array<{ fileName: string; content: string; name: string }> = [
      {
        fileName: 'planner-heuristics.mjs',
        content: INITIAL_PLANNER_HEURISTICS,
        name: 'planner-heuristics',
      },
      {
        fileName: 'synthesis-operators.mjs',
        content: INITIAL_SYNTHESIS_OPERATORS,
        name: 'synthesis-operators',
      },
      {
        fileName: 'learned-rules.mjs',
        content: INITIAL_LEARNED_RULES,
        name: 'learned-rules',
      },
    ];

    if (fs.existsSync(SELF_LOGIC_INDEX_FILE)) {
      try {
        this.meta = JSON.parse(fs.readFileSync(SELF_LOGIC_INDEX_FILE, 'utf8')) as SelfLogicMeta;
      } catch {
        this.meta = { files: {} };
      }
    }

    for (const def of defaults) {
      const filePath = resolveConfinedPath(SELF_LOGIC_DIR, def.fileName);
      if (!fs.existsSync(filePath)) {
        atomicWriteFile(filePath, def.content);
      }
      if (!this.meta.files[def.fileName]) {
        const node = this.hypergraph.registerConstituent({
          name: def.name,
          identity: {
            intrinsicKind: 'module',
            rootSignature: `self-logic:${def.fileName}`,
            baseTypeSignature: { input: 'runtime-state', output: 'operational-decision' },
          },
          locus: 'mu-scope',
          extensions: ['is', 'ik', 'ul'],
          codePath: filePath,
          executable: true,
          properties: { selfEditable: true, fileName: def.fileName },
        });

        const content = fs.readFileSync(filePath, 'utf8');
        this.meta.files[def.fileName] = {
          ontologicalAddress: node.ontologicalAddress,
          version: 1,
          lastModified: new Date().toISOString(),
          snapshots: [
            {
              id: `snap-${sha256Short(content, 8)}`,
              fileName: def.fileName,
              version: 1,
              reason: 'Initial deterministic self-logic bootstrap',
              timestamp: new Date().toISOString(),
              testsPassed: true,
              rolledBack: false,
              codeHash: sha256Short(content, 12),
              diffSummary: 'Initial module created on disk',
            },
          ],
        };
      }
    }
    this.saveMeta();
  }

  private saveMeta(): void {
    atomicWriteFile(SELF_LOGIC_INDEX_FILE, JSON.stringify(this.meta, null, 2));
  }

  listFiles(): SelfLogicFileState[] {
    return Object.entries(this.meta.files).map(([fileName, info]) => {
      const filePath = resolveConfinedPath(SELF_LOGIC_DIR, fileName);
      const content = fs.existsSync(filePath) ? fs.readFileSync(filePath, 'utf8') : '';
      return {
        fileName,
        ontologicalAddress: info.ontologicalAddress,
        version: info.version,
        content,
        lastModified: info.lastModified,
        snapshots: info.snapshots,
      };
    });
  }

  async loadLiveModule<T = Record<string, unknown>>(fileName: string): Promise<T> {
    const filePath = resolveConfinedPath(SELF_LOGIC_DIR, fileName);
    const url = `${pathToFileURL(filePath).href}?v=${Date.now()}-${Math.random()}`;
    return (await import(url)) as T;
  }

  private async runRegressionCheck(fileName: string, candidatePath: string): Promise<{ ok: boolean; error?: string }> {
    const checkId = sha256Short(`${fileName}:${Date.now()}`, 8);
    const testRunnerPath = resolveConfinedPath(SANDBOX_TMP_DIR, `self-check-${checkId}.mjs`);

    let testBody = '';
    if (fileName === 'planner-heuristics.mjs') {
      testBody = `
import { pathToFileURL } from 'node:url';
const mod = await import(pathToFileURL(process.argv[2]).href);
if (typeof mod.rankStrategyCandidates !== 'function' || typeof mod.selectRepairOperator !== 'function') {
  throw new Error('Missing required exports rankStrategyCandidates or selectRepairOperator');
}
const ranked = mod.rankStrategyCandidates([
  { strategy: 'defensiveFallbackSynthesis', hasGuards: true, reuseCount: 0 },
  { strategy: 'reuseExistingConstituent', hasGuards: false, reuseCount: 2 },
], { requireStrictValidation: true });
if (!Array.isArray(ranked) || ranked.length !== 2) throw new Error('Invalid ranking output');
if (typeof mod.selectRepairOperator('division by zero') !== 'string') throw new Error('Invalid repair operator');
`;
    } else if (fileName === 'synthesis-operators.mjs') {
      testBody = `
import { pathToFileURL } from 'node:url';
const mod = await import(pathToFileURL(process.argv[2]).href);
if (typeof mod.applyRepairOperator !== 'function' || typeof mod.synthesizeReducerBody !== 'function') {
  throw new Error('Missing required exports applyRepairOperator or synthesizeReducerBody');
}
const repaired = mod.applyRepairOperator('const r = a / b;', 'inject-zero-divisor-guard');
if (!repaired.includes('=== 0')) throw new Error('Zero divisor guard failed to apply');
`;
    } else {
      testBody = `
import { pathToFileURL } from 'node:url';
const mod = await import(pathToFileURL(process.argv[2]).href);
if (typeof mod.applyLearnedRules !== 'function' || !Array.isArray(mod.ACTIVE_RULES)) {
  throw new Error('Missing required exports applyLearnedRules or ACTIVE_RULES');
}
const sample = mod.applyLearnedRules({ id: 'test', amount_cents: 1200 });
if (!sample || typeof sample !== 'object') throw new Error('applyLearnedRules did not return object');
`;
    }

    fs.writeFileSync(testRunnerPath, testBody, 'utf8');
    try {
      await execFileAsync(process.execPath, [testRunnerPath, path.resolve(candidatePath)], {
        timeout: 4000,
        env: { NODE_ENV: 'sandbox' },
      });
      return { ok: true };
    } catch (err) {
      return { ok: false, error: err instanceof Error ? err.message : String(err) };
    } finally {
      if (fs.existsSync(testRunnerPath)) fs.unlinkSync(testRunnerPath);
    }
  }

  async rewriteLogic(params: {
    fileName: 'planner-heuristics.mjs' | 'synthesis-operators.mjs' | 'learned-rules.mjs';
    newContent: string;
    reason: string;
    diffSummary: string;
  }): Promise<{
    ok: boolean;
    version: number;
    rolledBack: boolean;
    snapshot: SelfLogicSnapshot;
    error?: string;
  }> {
    const targetPath = resolveConfinedPath(SELF_LOGIC_DIR, params.fileName);
    const metaInfo = this.meta.files[params.fileName];
    if (!metaInfo) {
      throw new Error(`Unknown self-logic file: ${params.fileName}`);
    }

    const previousContent = fs.existsSync(targetPath) ? fs.readFileSync(targetPath, 'utf8') : '';
    const backupSnapPath = resolveConfinedPath(
      SNAPSHOTS_DIR,
      `${params.fileName}.v${metaInfo.version}.bak.mjs`
    );
    atomicWriteFile(backupSnapPath, previousContent);

    const candidatePath = resolveConfinedPath(
      SANDBOX_TMP_DIR,
      `candidate-${Date.now()}-${params.fileName}`
    );
    atomicWriteFile(candidatePath, params.newContent);

    const check = await this.runRegressionCheck(params.fileName, candidatePath);
    if (fs.existsSync(candidatePath)) fs.unlinkSync(candidatePath);

    if (!check.ok) {
      const failedSnap: SelfLogicSnapshot = {
        id: `snap-${sha256Short(`${params.fileName}:fail:${Date.now()}`, 8)}`,
        fileName: params.fileName,
        version: metaInfo.version,
        reason: params.reason,
        timestamp: new Date().toISOString(),
        testsPassed: false,
        rolledBack: true,
        codeHash: sha256Short(params.newContent, 12),
        diffSummary: `Rolled back: ${check.error ?? 'Regression test failed'}`,
      };
      metaInfo.snapshots.unshift(failedSnap);
      this.saveMeta();
      this.hypergraph.recordEvent({
        cyclePhase: 'Validate',
        kind: 'recover',
        summary: `Self-edit to ${params.fileName} failed regression and was rolled back`,
        addresses: [metaInfo.ontologicalAddress],
        success: false,
      });
      return {
        ok: false,
        version: metaInfo.version,
        rolledBack: true,
        snapshot: failedSnap,
        error: check.error,
      };
    }

    const nextVersion = metaInfo.version + 1;
    atomicWriteFile(targetPath, params.newContent);
    const versionSnapPath = resolveConfinedPath(
      SNAPSHOTS_DIR,
      `${params.fileName}.v${nextVersion}.mjs`
    );
    atomicWriteFile(versionSnapPath, params.newContent);

    const snap: SelfLogicSnapshot = {
      id: `snap-${sha256Short(`${params.fileName}:v${nextVersion}:${Date.now()}`, 8)}`,
      fileName: params.fileName,
      version: nextVersion,
      reason: params.reason,
      timestamp: new Date().toISOString(),
      testsPassed: true,
      rolledBack: false,
      codeHash: sha256Short(params.newContent, 12),
      diffSummary: params.diffSummary,
    };

    metaInfo.version = nextVersion;
    metaInfo.lastModified = new Date().toISOString();
    metaInfo.snapshots.unshift(snap);
    this.saveMeta();

    this.hypergraph.updateNode(metaInfo.ontologicalAddress, {
      version: nextVersion,
      properties: {
        selfEditable: true,
        fileName: params.fileName,
        lastReason: params.reason,
      },
    });
    this.hypergraph.recordEvent({
      cyclePhase: 'Persist',
      kind: 'self-edit',
      summary: `Rewrote ${params.fileName} to v${nextVersion}: ${params.reason}`,
      addresses: [metaInfo.ontologicalAddress],
      success: true,
    });

    return {
      ok: true,
      version: nextVersion,
      rolledBack: false,
      snapshot: snap,
    };
  }

  async rollbackToVersion(fileName: string, version: number): Promise<{ ok: boolean; version: number; error?: string }> {
    const snapPath = resolveConfinedPath(SNAPSHOTS_DIR, `${fileName}.v${version}.mjs`);
    const bakPath = resolveConfinedPath(SNAPSHOTS_DIR, `${fileName}.v${version}.bak.mjs`);
    const sourcePath = fs.existsSync(snapPath) ? snapPath : fs.existsSync(bakPath) ? bakPath : '';
    if (!sourcePath) {
      return { ok: false, version, error: `Snapshot for ${fileName} v${version} not found` };
    }
    const content = fs.readFileSync(sourcePath, 'utf8');
    const res = await this.rewriteLogic({
      fileName: fileName as 'planner-heuristics.mjs' | 'synthesis-operators.mjs' | 'learned-rules.mjs',
      newContent: content,
      reason: `Manual or autonomous rollback to v${version} logic state`,
      diffSummary: `Restored v${version} code hash ${sha256Short(content, 8)}`,
    });
    return { ok: res.ok, version: res.version, error: res.error };
  }

  async evolvePlannerWeights(outcome: { strategy: string; succeeded: boolean; recovered: boolean }): Promise<void> {
    const filePath = resolveConfinedPath(SELF_LOGIC_DIR, 'planner-heuristics.mjs');
    const current = fs.readFileSync(filePath, 'utf8');
    const live = await this.loadLiveModule<{
      LOGIC_VERSION?: number;
      STRATEGY_WEIGHTS?: Record<string, number>;
    }>('planner-heuristics.mjs');

    const weights = { ...(live.STRATEGY_WEIGHTS ?? {}) };
    const delta = outcome.succeeded ? (outcome.recovered ? 0.08 : 0.12) : -0.1;
    if (outcome.strategy in weights) {
      weights[outcome.strategy] = Number(Math.max(0.2, Math.min(3.0, weights[outcome.strategy] + delta)).toFixed(3));
    }
    if (outcome.recovered && 'defensiveFallbackSynthesis' in weights) {
      weights.defensiveFallbackSynthesis = Number(
        Math.min(3.0, weights.defensiveFallbackSynthesis + 0.15).toFixed(3)
      );
    }

    const nextVersion = (live.LOGIC_VERSION ?? 1) + 1;
    const updated = current
      .replace(/export const LOGIC_VERSION = \d+;/, `export const LOGIC_VERSION = ${nextVersion};`)
      .replace(
        /export const STRATEGY_WEIGHTS = \{[\s\S]*?\};/,
        `export const STRATEGY_WEIGHTS = ${JSON.stringify(weights, null, 2)};`
      );

    if (updated !== current) {
      await this.rewriteLogic({
        fileName: 'planner-heuristics.mjs',
        newContent: updated,
        reason: `Adaptive weight update after ${outcome.strategy} (${outcome.succeeded ? 'success' : 'failure'})`,
        diffSummary: `Updated STRATEGY_WEIGHTS -> ${JSON.stringify(weights)}`,
      });
    }
  }
}
