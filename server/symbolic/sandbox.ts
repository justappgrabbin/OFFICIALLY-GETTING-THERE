import { execFile } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { promisify } from 'node:util';
import * as esbuild from 'esbuild';
import { SANDBOX_TMP_DIR, resolveConfinedPath, sha256Short } from './storage.ts';

const execFileAsync = promisify(execFile);

export interface AstSymbolSummary {
  functions: Array<{ name: string; params: string[]; hasStubBody: boolean; exported: boolean }>;
  classes: string[];
  interfaces: string[];
  imports: Array<{ moduleSpecifier: string; namedImports: string[] }>;
  exports: string[];
  todoMarkers: string[];
}

function extractBalancedBody(source: string, openBraceIdx: number): string {
  let depth = 0;
  let inSingle = false;
  let inDouble = false;
  let inTemplate = false;
  for (let i = openBraceIdx; i < source.length; i++) {
    const ch = source[i];
    const prev = i > 0 ? source[i - 1] : '';
    if (ch === "'" && !inDouble && !inTemplate && prev !== '\\') inSingle = !inSingle;
    else if (ch === '"' && !inSingle && !inTemplate && prev !== '\\') inDouble = !inDouble;
    else if (ch === '`' && !inSingle && !inDouble && prev !== '\\') inTemplate = !inTemplate;
    else if (!inSingle && !inDouble && !inTemplate) {
      if (ch === '{') depth += 1;
      else if (ch === '}') {
        depth -= 1;
        if (depth === 0) return source.slice(openBraceIdx, i + 1);
      }
    }
  }
  return source.slice(openBraceIdx);
}

function splitParams(rawParams: string): string[] {
  const cleaned = rawParams.trim();
  if (!cleaned) return [];
  const params: string[] = [];
  let depth = 0;
  let start = 0;
  for (let i = 0; i < cleaned.length; i++) {
    const ch = cleaned[i];
    if (ch === '{' || ch === '(' || ch === '<' || ch === '[') depth += 1;
    else if (ch === '}' || ch === ')' || ch === '>' || ch === ']') depth -= 1;
    else if (ch === ',' && depth === 0) {
      params.push(cleaned.slice(start, i));
      start = i + 1;
    }
  }
  params.push(cleaned.slice(start));
  return params
    .map((p) => p.trim().split(/[:=]/)[0]?.trim() ?? '')
    .filter(Boolean);
}

export function analyzeTypeScriptAst(_filePath: string, sourceCode: string): AstSymbolSummary {
  const functions: AstSymbolSummary['functions'] = [];
  const classes: string[] = [];
  const interfaces: string[] = [];
  const imports: AstSymbolSummary['imports'] = [];
  const exports: string[] = [];
  const todoMarkers: string[] = [];

  const todoMatches = sourceCode.match(/TODO|FIXME|NOT_IMPLEMENTED|Not implemented/gi);
  if (todoMatches) {
    todoMarkers.push(...Array.from(new Set(todoMatches)));
  }

  // Parse import declarations
  const importRegex = /import\s+(?:type\s+)?(?:\{([^}]*)\}|([A-Za-z0-9_$]+))\s+from\s+['"]([^'"]+)['"]/g;
  for (const match of sourceCode.matchAll(importRegex)) {
    const namedRaw = match[1] ?? '';
    const defaultName = match[2];
    const modSpec = match[3];
    const namedImports = namedRaw
      ? namedRaw
          .split(',')
          .map((s) => s.trim().replace(/^type\s+/, '').split(/\s+as\s+/)[0]?.trim() ?? '')
          .filter(Boolean)
      : defaultName
        ? [defaultName]
        : [];
    imports.push({ moduleSpecifier: modSpec, namedImports });
  }

  // Parse function declarations
  const fnDeclRegex = /(export\s+)?(?:async\s+)?function\s+([A-Za-z0-9_$]+)\s*\(([^)]*)\)(?:\s*:\s*[^{]+)?\s*\{/g;
  for (const match of sourceCode.matchAll(fnDeclRegex)) {
    const exported = Boolean(match[1]);
    const name = match[2];
    const params = splitParams(match[3] ?? '');
    const openBraceIdx = (match.index ?? 0) + match[0].length - 1;
    const bodyText = extractBalancedBody(sourceCode, openBraceIdx);
    const hasStubBody =
      /throw\s+new\s+Error\s*\(\s*['"`].*not\s+implemented/i.test(bodyText) ||
      /TODO|FIXME/i.test(bodyText) ||
      bodyText.replace(/[\s{}]/g, '') === '';
    if (exported) exports.push(name);
    functions.push({ name, params, hasStubBody, exported });
  }

  // Parse arrow functions assigned to const/let
  const arrowFnRegex = /(export\s+)?(?:const|let)\s+([A-Za-z0-9_$]+)\s*=\s*(?:async\s*)?\(([^)]*)\)(?:\s*:\s*[^=]+)?\s*=>\s*\{/g;
  for (const match of sourceCode.matchAll(arrowFnRegex)) {
    const exported = Boolean(match[1]);
    const name = match[2];
    const params = splitParams(match[3] ?? '');
    const openBraceIdx = (match.index ?? 0) + match[0].length - 1;
    const bodyText = extractBalancedBody(sourceCode, openBraceIdx);
    const hasStubBody =
      /throw\s+new\s+Error\s*\(\s*['"`].*not\s+implemented/i.test(bodyText) ||
      /TODO|FIXME/i.test(bodyText);
    if (exported) exports.push(name);
    functions.push({ name, params, hasStubBody, exported });
  }

  // Parse classes & interfaces
  const classRegex = /(export\s+)?class\s+([A-Za-z0-9_$]+)/g;
  for (const match of sourceCode.matchAll(classRegex)) {
    classes.push(match[2]);
    if (match[1]) exports.push(match[2]);
  }

  const ifaceRegex = /(export\s+)?interface\s+([A-Za-z0-9_$]+)/g;
  for (const match of sourceCode.matchAll(ifaceRegex)) {
    interfaces.push(match[2]);
    if (match[1]) exports.push(match[2]);
  }

  return {
    functions,
    classes,
    interfaces,
    imports,
    exports: Array.from(new Set(exports)),
    todoMarkers,
  };
}

export function compileTypeScriptModuleSync(
  sourceCode: string,
  loader: 'ts' | 'js' = 'ts'
): { ok: boolean; compiledJs: string; errors: string[] } {
  try {
    const result = esbuild.transformSync(sourceCode, {
      loader,
      format: 'esm',
      target: 'node22',
      sourcemap: false,
    });
    return {
      ok: true,
      compiledJs: result.code,
      errors: result.warnings.map((w) => w.text),
    };
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    return {
      ok: false,
      compiledJs: '',
      errors: [message],
    };
  }
}

export async function compileTypeScriptModule(
  sourceCode: string,
  loader: 'ts' | 'js' = 'ts'
): Promise<{ ok: boolean; compiledJs: string; errors: string[] }> {
  return compileTypeScriptModuleSync(sourceCode, loader);
}

export async function compileProjectBundle(
  entryFilePath: string
): Promise<{ ok: boolean; outputFile: string; errors: string[] }> {
  const outFile = `${entryFilePath}.bundle.mjs`;
  try {
    await esbuild.build({
      entryPoints: [entryFilePath],
      outfile: outFile,
      bundle: true,
      platform: 'node',
      format: 'esm',
      target: 'node22',
      write: true,
      logLevel: 'silent',
    });
    return { ok: true, outputFile: outFile, errors: [] };
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    return { ok: false, outputFile: '', errors: [message] };
  }
}

export async function runIsolatedModuleExecution(params: {
  moduleFilePath: string;
  exportName: string;
  args: unknown[];
  timeoutMs?: number;
}): Promise<{ ok: boolean; result: unknown; error?: string; durationMs: number }> {
  const start = Date.now();
  const runId = sha256Short(`${params.moduleFilePath}:${Date.now()}:${Math.random()}`, 10);
  const runnerPath = resolveConfinedPath(SANDBOX_TMP_DIR, `runner-${runId}.mjs`);

  const runnerScript = `
import { pathToFileURL } from 'node:url';
const [,, modPath, exportName, argsJson] = process.argv;
try {
  const mod = await import(pathToFileURL(modPath).href + '?t=' + Date.now());
  const fn = mod[exportName] || mod.default;
  if (typeof fn !== 'function') {
    process.stdout.write(JSON.stringify({ ok: false, error: 'Export is not callable: ' + exportName }));
    process.exit(1);
  }
  const args = JSON.parse(argsJson);
  const output = await fn(...args);
  process.stdout.write(JSON.stringify({ ok: true, result: output }));
} catch (err) {
  process.stdout.write(JSON.stringify({ ok: false, error: err instanceof Error ? err.message : String(err) }));
  process.exit(1);
}
`;

  fs.writeFileSync(runnerPath, runnerScript, 'utf8');
  try {
    const { stdout } = await execFileAsync(
      process.execPath,
      [
        runnerPath,
        path.resolve(params.moduleFilePath),
        params.exportName,
        JSON.stringify(params.args),
      ],
      {
        timeout: params.timeoutMs ?? 4500,
        maxBuffer: 1024 * 1024,
        env: { NODE_ENV: 'sandbox' },
      }
    );
    const parsed = JSON.parse(stdout.trim()) as { ok: boolean; result?: unknown; error?: string };
    return {
      ok: parsed.ok,
      result: parsed.result,
      error: parsed.error,
      durationMs: Date.now() - start,
    };
  } catch (err) {
    const msg =
      err && typeof err === 'object' && 'stdout' in err && typeof err.stdout === 'string' && err.stdout.trim()
        ? (() => {
            try {
              const p = JSON.parse(err.stdout.trim()) as { error?: string };
              return p.error ?? err.stdout.trim();
            } catch {
              return err.stdout.trim();
            }
          })()
        : err instanceof Error
          ? err.message
          : String(err);
    return {
      ok: false,
      result: null,
      error: msg,
      durationMs: Date.now() - start,
    };
  } finally {
    if (fs.existsSync(runnerPath)) {
      fs.unlinkSync(runnerPath);
    }
  }
}
