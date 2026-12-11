import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';

export const RUNTIME_ROOT = path.resolve(process.cwd(), 'runtime-store');
export const MODULES_DIR = path.resolve(RUNTIME_ROOT, 'modules');
export const SERVICES_DIR = path.resolve(RUNTIME_ROOT, 'services');
export const INGESTED_DIR = path.resolve(RUNTIME_ROOT, 'ingested');
export const SELF_LOGIC_DIR = path.resolve(RUNTIME_ROOT, 'self-logic');
export const SNAPSHOTS_DIR = path.resolve(RUNTIME_ROOT, 'snapshots');
export const SANDBOX_TMP_DIR = path.resolve(RUNTIME_ROOT, 'sandbox-tmp');
export const HYPERGRAPH_FILE = path.resolve(RUNTIME_ROOT, 'hypergraph.json');

export function ensureRuntimeDirectories(): void {
  const dirs = [
    RUNTIME_ROOT,
    MODULES_DIR,
    SERVICES_DIR,
    INGESTED_DIR,
    SELF_LOGIC_DIR,
    SNAPSHOTS_DIR,
    SANDBOX_TMP_DIR,
  ];
  for (const dir of dirs) {
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
  }
}

export function resolveConfinedPath(baseDir: string, relativeTarget: string): string {
  const resolvedBase = path.resolve(baseDir);
  const cleaned = relativeTarget.replace(/^[/\\]+/, '');
  const resolved = path.resolve(resolvedBase, cleaned);
  if (resolved !== resolvedBase && !resolved.startsWith(resolvedBase + path.sep)) {
    throw new Error(`Path confinement violation: ${relativeTarget} escapes ${resolvedBase}`);
  }
  return resolved;
}

export function atomicWriteFile(targetPath: string, content: string): void {
  const dir = path.dirname(targetPath);
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
  const tmpPath = `${targetPath}.${process.pid}.${Date.now()}.tmp`;
  fs.writeFileSync(tmpPath, content, 'utf8');
  fs.renameSync(tmpPath, targetPath);
}

export function sha256Short(input: string, length = 8): string {
  return crypto.createHash('sha256').update(input).digest('hex').slice(0, length);
}

export function sanitizeSlug(input: string): string {
  return input
    .toLowerCase()
    .replace(/[^a-z0-9-]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 48) || 'constituent';
}
