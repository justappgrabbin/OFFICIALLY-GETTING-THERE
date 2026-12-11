import fs from 'node:fs';
import {
  compileTypeScriptModule,
  runIsolatedModuleExecution,
} from './sandbox.ts';
import {
  RUNTIME_ROOT,
  SANDBOX_TMP_DIR,
  atomicWriteFile,
  resolveConfinedPath,
  sha256Short,
} from './storage.ts';

/**
 * Deterministic Repair & Level-4/5 Typed Primitive Composer Bridge
 * Ported directly from justappgrabbin/Automind-wb
 *   (app/src/main/java/com/example/agent/RepairEngine.kt & PrimitiveComposer.kt)
 * into AutoMind's zero-LLM TypeScript/Node native runtime.
 */

export type PrimitiveIOType = 'STRING' | 'STRING_LIST' | 'NUMBER' | 'RECORD_LIST' | 'OBJECT';

export interface ExecutablePrimitive {
  id: string;
  inputType: PrimitiveIOType;
  outputType: PrimitiveIOType;
  emitExpr: (varName: string) => string;
  description: string;
}

export interface FaultDiagnosisReport {
  faultSignature: string;
  category:
    | 'UNIMPLEMENTED_STUB'
    | 'WHITESPACE_SPLIT_BUG'
    | 'CASE_PUNCTUATION_NORM'
    | 'MISSING_NULL_GUARD'
    | 'SYNTAX_OR_EXPORT_DEFECT'
    | 'HEALTHY';
  targetFunction: string | null;
  summary: string;
  rootCause: string;
}

export interface LearnedPrimitiveCapability {
  id: string;
  faultSignature: string;
  pipelineIds: string[];
  inputType: PrimitiveIOType;
  outputType: PrimitiveIOType;
  generatedExpr: string;
  verifiedAt: string;
  reuseCount: number;
}

export interface RepairCompositionResult {
  repaired: boolean;
  diagnosis: FaultDiagnosisReport;
  patchedSource: string;
  pipelineIds: string[];
  generatedExpr: string | null;
  operationsEvaluated: number;
  fromSelfExtendedCapability: boolean;
  verifiedOutput: unknown;
}

const ATOMIC_PRIMITIVES: readonly ExecutablePrimitive[] = [
  {
    id: 'TRIM',
    inputType: 'STRING',
    outputType: 'STRING',
    emitExpr: (v) => `String(${v} ?? '').trim()`,
    description: 'Trim surrounding whitespace safely',
  },
  {
    id: 'LOWERCASE',
    inputType: 'STRING',
    outputType: 'STRING',
    emitExpr: (v) => `String(${v} ?? '').toLowerCase()`,
    description: 'Normalize ASCII/Unicode text to lowercase',
  },
  {
    id: 'SPLIT_WS',
    inputType: 'STRING',
    outputType: 'STRING_LIST',
    emitExpr: (v) => `String(${v} ?? '').trim().split(/\\s+/).filter(Boolean)`,
    description: 'Collapse arbitrary whitespace into non-empty tokens',
  },
  {
    id: 'EXTRACT_WORDS',
    inputType: 'STRING',
    outputType: 'STRING_LIST',
    emitExpr: (v) => `(String(${v} ?? '').match(/[a-zA-Z0-9']+/g) ?? [])`,
    description: 'Extract clean alphanumeric/apostrophe words without punctuation',
  },
  {
    id: 'UNIQUE',
    inputType: 'STRING_LIST',
    outputType: 'STRING_LIST',
    emitExpr: (v) => `Array.from(new Set(${v}))`,
    description: 'Deduplicate token list preserving order',
  },
  {
    id: 'SORT_ASC',
    inputType: 'STRING_LIST',
    outputType: 'STRING_LIST',
    emitExpr: (v) => `[...${v}].sort((a, b) => a.localeCompare(b))`,
    description: 'Sort string list ascending',
  },
  {
    id: 'COUNT',
    inputType: 'STRING_LIST',
    outputType: 'NUMBER',
    emitExpr: (v) => `(${v}).length`,
    description: 'Count elements in list',
  },
  {
    id: 'JOIN_SPACE',
    inputType: 'STRING_LIST',
    outputType: 'STRING',
    emitExpr: (v) => `(${v}).join(' ')`,
    description: 'Join tokens with single spaces',
  },
  {
    id: 'TOKEN_FREQ',
    inputType: 'STRING_LIST',
    outputType: 'OBJECT',
    emitExpr: (v) =>
      `(${v}).reduce((acc, t) => { acc[t] = (acc[t] || 0) + 1; return acc; }, {})`,
    description: 'Compute deterministic frequency map from normalized tokens',
  },
];

const CAPABILITIES_FILE = resolveConfinedPath(RUNTIME_ROOT, 'learned-primitive-capabilities.json');

export function loadLearnedCapabilities(): LearnedPrimitiveCapability[] {
  if (!fs.existsSync(CAPABILITIES_FILE)) return [];
  try {
    const parsed = JSON.parse(fs.readFileSync(CAPABILITIES_FILE, 'utf8'));
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function saveLearnedCapability(cap: LearnedPrimitiveCapability): void {
  const existing = loadLearnedCapabilities();
  const idx = existing.findIndex((c) => c.faultSignature === cap.faultSignature);
  if (idx >= 0) {
    existing[idx] = { ...existing[idx], reuseCount: existing[idx].reuseCount + 1, verifiedAt: cap.verifiedAt };
  } else {
    existing.push(cap);
  }
  atomicWriteFile(CAPABILITIES_FILE, JSON.stringify(existing.slice(-80), null, 2));
}

export function diagnoseSourceFault(source: string): FaultDiagnosisReport {
  const fnMatch = source.match(/export\s+function\s+([a-zA-Z_][a-zA-Z0-9_]*)\s*\(([^)]*)\)/);
  const targetFunction = fnMatch ? fnMatch[1] : null;

  if (/throw\s+new\s+Error\s*\(\s*['"`](?:Not implemented|TODO)/i.test(source) || /\/\/\s*TODO:/i.test(source)) {
    return {
      faultSignature: `UNIMPLEMENTED_STUB::${targetFunction ?? 'module'}`,
      category: 'UNIMPLEMENTED_STUB',
      targetFunction,
      summary: `Unimplemented or TODO stub in ${targetFunction ?? 'module'} eligible for Level-4 primitive composition`,
      rootCause: 'Detected stub/TODO body requiring functional completion via typed primitive composition.',
    };
  }

  if (/\.split\(\s*["'] ["']\s*\)/.test(source)) {
    return {
      faultSignature: `WHITESPACE_SPLIT_BUG::${targetFunction ?? 'module'}`,
      category: 'WHITESPACE_SPLIT_BUG',
      targetFunction,
      summary: `Explicit single-space split in ${targetFunction ?? 'module'} mishandles empty/multi-space text`,
      rootCause: "Explicit `.split(' ')` emits empty tokens on repeated spaces and ignores tabs/newlines.",
    };
  }

  if (!/export\s+(?:default\s+)?(?:async\s+)?(?:function|const|class)\b/.test(source)) {
    return {
      faultSignature: `SYNTAX_OR_EXPORT_DEFECT::${targetFunction ?? 'module'}`,
      category: 'SYNTAX_OR_EXPORT_DEFECT',
      targetFunction,
      summary: 'Module lacks an executable export signature',
      rootCause: 'AutoMind executable residents require at least one named or default export.',
    };
  }

  return {
    faultSignature: 'HEALTHY',
    category: 'HEALTHY',
    targetFunction,
    summary: 'No structural fault detected in source module.',
    rootCause: 'Static inspection passed.',
  };
}

function buildChainExpr(paramName: string, chain: ExecutablePrimitive[]): string {
  return chain.reduce((expr, prim) => prim.emitExpr(expr), paramName);
}

async function runCompiledJsCandidate(
  compiledJs: string,
  exportName: string,
  sampleInput: unknown
): Promise<{ ok: boolean; result: unknown; error?: string; durationMs: number }> {
  const tmpId = sha256Short(`${exportName}:${Date.now()}:${Math.random()}`, 10);
  const tmpModPath = resolveConfinedPath(SANDBOX_TMP_DIR, `repair-${tmpId}.mjs`);
  fs.writeFileSync(tmpModPath, compiledJs, 'utf8');
  try {
    return await runIsolatedModuleExecution({
      moduleFilePath: tmpModPath,
      exportName,
      args: [sampleInput],
    });
  } finally {
    if (fs.existsSync(tmpModPath)) {
      fs.unlinkSync(tmpModPath);
    }
  }
}

/**
 * Runs Automind-wb's Level-4/5 type-guided BFS primitive composition + repair
 * and verifies the repaired module by actually compiling and executing it in the isolated sandbox.
 */
export async function repairAndComposeModule(params: {
  source: string;
  sampleInput: unknown;
  expectedOutput: unknown;
  exportName?: string;
}): Promise<RepairCompositionResult> {
  const diagnosis = diagnoseSourceFault(params.source);

  // Fast deterministic repair for explicit space-split bugs
  if (diagnosis.category === 'WHITESPACE_SPLIT_BUG') {
    const patched = params.source.replace(/\.split\(\s*["'] ["']\s*\)/g, '.trim().split(/\\s+/).filter(Boolean)');
    const comp = await compileTypeScriptModule(patched, 'ts');
    if (comp.ok) {
      const execRes = await runCompiledJsCandidate(
        comp.compiledJs,
        params.exportName ?? diagnosis.targetFunction ?? 'default',
        params.sampleInput
      );
      if (execRes.ok && JSON.stringify(execRes.result) === JSON.stringify(params.expectedOutput)) {
        return {
          repaired: true,
          diagnosis,
          patchedSource: patched,
          pipelineIds: ['TRIM', 'SPLIT_WS'],
          generatedExpr: '.trim().split(/\\s+/).filter(Boolean)',
          operationsEvaluated: 1,
          fromSelfExtendedCapability: false,
          verifiedOutput: execRes.result,
        };
      }
    }
  }

  // Level-4 / Level-5 Type-Guided BFS Primitive Synthesis for string-input functions
  const fnMatch = params.source.match(/export\s+function\s+([a-zA-Z_][a-zA-Z0-9_]*)\s*\(\s*([a-zA-Z_][a-zA-Z0-9_]*)/);
  if (fnMatch && typeof params.sampleInput === 'string') {
    const fnName = params.exportName ?? fnMatch[1];
    const paramName = fnMatch[2];
    const targetType: PrimitiveIOType =
      typeof params.expectedOutput === 'number'
        ? 'NUMBER'
        : Array.isArray(params.expectedOutput)
        ? 'STRING_LIST'
        : typeof params.expectedOutput === 'object' && params.expectedOutput !== null
        ? 'OBJECT'
        : 'STRING';

    const tryCandidate = async (
      chain: ExecutablePrimitive[],
      fromL5: boolean
    ): Promise<RepairCompositionResult | null> => {
      const expr = buildChainExpr(paramName, chain);
      const patched = `export function ${fnName}(${paramName}: string) {\n  return ${expr};\n}\n`;
      const comp = await compileTypeScriptModule(patched, 'ts');
      if (!comp.ok) return null;
      const execRes = await runCompiledJsCandidate(comp.compiledJs, fnName, params.sampleInput);
      if (execRes.ok && JSON.stringify(execRes.result) === JSON.stringify(params.expectedOutput)) {
        const pipelineIds = chain.map((p) => p.id);
        saveLearnedCapability({
          id: `cap-${sha256Short(pipelineIds.join('>'))}`,
          faultSignature: diagnosis.faultSignature,
          pipelineIds,
          inputType: 'STRING',
          outputType: targetType,
          generatedExpr: expr,
          verifiedAt: new Date().toISOString(),
          reuseCount: 1,
        });
        return {
          repaired: true,
          diagnosis,
          patchedSource: patched,
          pipelineIds,
          generatedExpr: expr,
          operationsEvaluated: ops,
          fromSelfExtendedCapability: fromL5,
          verifiedOutput: execRes.result,
        };
      }
      return null;
    };

    let ops = 0;
    // 1. Try previously self-extended L5 capabilities first
    for (const cap of loadLearnedCapabilities()) {
      if (cap.outputType !== targetType) continue;
      const chain = cap.pipelineIds
        .map((id) => ATOMIC_PRIMITIVES.find((p) => p.id === id))
        .filter((p): p is ExecutablePrimitive => Boolean(p));
      if (!chain.length) continue;
      ops += 1;
      const hit = await tryCandidate(chain, true);
      if (hit) return hit;
    }

    // 2. Type-guided BFS over atomic primitives (depth 1..4)
    const queue: Array<{ chain: ExecutablePrimitive[]; currentType: PrimitiveIOType }> = ATOMIC_PRIMITIVES.filter(
      (p) => p.inputType === 'STRING'
    ).map((p) => ({ chain: [p], currentType: p.outputType }));

    while (queue.length > 0 && ops < 48) {
      const node = queue.shift()!;
      if (node.currentType === targetType) {
        ops += 1;
        const hit = await tryCandidate(node.chain, false);
        if (hit) return hit;
      }
      if (node.chain.length < 4) {
        for (const next of ATOMIC_PRIMITIVES) {
          if (next.inputType === node.currentType && !node.chain.some((p) => p.id === next.id)) {
            queue.push({ chain: [...node.chain, next], currentType: next.outputType });
          }
        }
      }
    }
  }

  return {
    repaired: false,
    diagnosis,
    patchedSource: params.source,
    pipelineIds: [],
    generatedExpr: null,
    operationsEvaluated: 0,
    fromSelfExtendedCapability: false,
    verifiedOutput: null,
  };
}
