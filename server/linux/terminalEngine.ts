import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { RUNTIME_ROOT } from '../symbolic/storage.ts';

/**
 * Confined Native Linux Terminal & Workspace Engine
 * Reuses and adapts the security-hardened POSIX command runner, virtual root confinement,
 * file management, and GAS mount tree from justappgrabbin/Automind- (server/vmEngine.ts).
 *
 * Security guarantees:
 *  - ZERO shell: true, ZERO child_process.exec()
 *  - Strict path confinement inside runtime-store/linux-vm with trailing path.sep boundary check
 *  - Allowlisted real Linux binaries (node, python3, git https-only, uname, date, whoami, etc.)
 *  - Integrated workspace package manager (pkg) + AutoMind host CLI bridge (automind)
 */

export const VM_ROOT = path.resolve(RUNTIME_ROOT, 'linux-vm');
export const VM_QUOTA_BYTES = 128 * 1024 * 1024; // 128 MiB confined workspace disk quota
const VM_BOOT_TIME = Date.now();

export interface VmFsNode {
  name: string;
  path: string;
  type: 'file' | 'directory';
  size: number;
  modifiedAt: string;
  children?: VmFsNode[];
}

export interface VmQuota {
  usedBytes: number;
  quotaBytes: number;
  usedPercent: number;
  fileCount: number;
  dirCount: number;
  mountRoot: string;
  kernel: string;
  hostname: string;
  uptimeSeconds: number;
}

export interface VmCommandResult {
  command: string;
  cwd: string;
  stdout: string;
  stderr: string;
  exitCode: number;
  durationMs: number;
  launchAppId?: string;
}

export interface WorkspacePackage {
  name: string;
  version: string;
  category: 'runtime' | 'science' | 'morphology' | 'utility' | 'studio';
  description: string;
  installed: boolean;
  installedAt?: string;
  entryCommand?: string;
}

export interface TerminalHostBridge {
  listApps: () => Array<{ id: string; name: string; category: string; state?: string }>;
  listResidents: () => Array<{ id: string; name: string; status: string; sourceOrigin?: string; gasCanonicalKey?: string | null }>;
  listConstituents: () => Array<{ id: string; name: string; locus: string; ontologicalAddress: string }>;
  getMemorySummary: () => { effectiveHostMb: number; ceilingMb: number; utilizationPct: number };
  runMaintenanceObserve?: () => { healthy: boolean; issueCount: number; summary: string };
}

const PACKAGE_CATALOG: ReadonlyArray<Omit<WorkspacePackage, 'installed' | 'installedAt'>> = [
  {
    name: 'automind-cli',
    version: '2.1.0',
    category: 'runtime',
    description: 'Native AutoMind host CLI for apps, residents, GAS addressing, and maintenance',
    entryCommand: 'automind',
  },
  {
    name: 'gas-tools',
    version: '0.2.1',
    category: 'morphology',
    description: 'Canonical 5-Base Generative Address System inspection & grammar utilities',
    entryCommand: 'gas',
  },
  {
    name: 'creissels-morph',
    version: '1.4.0',
    category: 'morphology',
    description: 'Bantu 10-slot verbal morphology & non-commutative derivation analyzer',
    entryCommand: 'morph',
  },
  {
    name: 'stellar-ephemeris',
    version: '1.2.0',
    category: 'science',
    description: 'Four-Zodiac (Tropical, Sidereal, Draconic, Heliocentric) & 64-Gate ephemeris toolkit',
    entryCommand: 'ephem',
  },
  {
    name: 'youniverse-studio-kit',
    version: '1.0.0',
    category: 'studio',
    description: 'Self-served web root (/workspace/www) & live declarative Studio page builder',
    entryCommand: 'studio',
  },
  {
    name: 'python-science-bridge',
    version: '3.11.0',
    category: 'science',
    description: 'Local Python 3 execution harness for workspace lab scripts',
    entryCommand: 'python3',
  },
  {
    name: 'node-module-runner',
    version: '22.0.0',
    category: 'runtime',
    description: 'Direct Node.js ESM script execution inside confined /workspace',
    entryCommand: 'node',
  },
  {
    name: 'repair-composer',
    version: '1.5.0',
    category: 'utility',
    description: 'Automind-wb deterministic fault diagnosis & Level-4/5 typed primitive composer',
    entryCommand: 'repair',
  },
];

const STARTER_README = `# AutoMind Native Linux Workspace (/workspace)

Welcome to AutoMind's integrated POSIX shell and confined Linux host workspace.

## Core Paths
- /workspace/README.md             This guide
- /workspace/www/index.html        YOU-N-I-VERSE Studio live web root (/serve/index.html)
- /workspace/projects/             Editable user scripts & scaffolds
- /workspace/packages.json         Installed workspace package manifest
- /etc/gas/registry.json           Canonical GAS & mounted app registry
- /mnt/gas/                        Mounted ontological manifests

## Quick Commands
- ls -la /workspace                Inspect files
- pkg list                         List installed & available workspace packages
- pkg install stellar-ephemeris    Install a workspace package
- automind apps                    List installed & constructed AutoMind applications
- automind residents               Inspect active & checkpointed residents
- automind memory                  Check real Linux RSS against the 384 MiB host ceiling
- automind open app-notebook       Launch an AutoMind application directly from Terminal
- node /workspace/projects/hello.mjs   Execute native Node.js code inside /workspace
`;

const STARTER_WWW_INDEX = `<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <title>YOU-N-I-VERSE Studio — Local Host Portal</title>
    <style>
      :root { color-scheme: dark; }
      body {
        margin: 0;
        font-family: system-ui, -apple-system, sans-serif;
        background: radial-gradient(circle at 20% 20%, #1d1035, #09070f 70%);
        color: #f4eefa;
        padding: 2rem;
        line-height: 1.6;
        min-height: 100vh;
      }
      .card {
        max-width: 720px;
        margin: 0 auto;
        background: rgba(21, 14, 36, 0.92);
        border: 1px solid #3f2b63;
        border-radius: 16px;
        padding: 1.75rem 2rem;
        box-shadow: 0 20px 60px rgba(4, 2, 10, 0.65);
      }
      h1 { margin: 0 0 0.5rem; font-size: 1.55rem; color: #f7f1fc; }
      p { color: #b9a4cf; margin: 0 0 1.15rem; font-size: 0.95rem; }
      code {
        font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
        background: #0e0a17;
        padding: 0.15rem 0.45rem;
        border-radius: 6px;
        color: #6ee7b7;
        border: 1px solid #2c2044;
      }
      ul { padding-left: 1.25rem; color: #dfccf6; font-size: 0.92rem; }
      li { margin-bottom: 0.45rem; }
    </style>
  </head>
  <body>
    <main class="card">
      <h1>YOU-N-I-VERSE Studio · Live Local Host</h1>
      <p>
        Served directly from <code>/workspace/www/index.html</code> inside AutoMind's native Linux workspace.
        Edit this page in Terminal or YOU-N-I-VERSE Studio to publish live changes immediately.
      </p>
      <ul>
        <li>Live Portal: <code>/serve/index.html</code></li>
        <li>Mounted GAS Registry: <code>/etc/gas/registry.json</code></li>
        <li>Workspace Scripts: <code>/workspace/projects/hello.mjs</code></li>
      </ul>
    </main>
  </body>
</html>`;

const STARTER_HELLO_MJS = `// Native Node.js script running directly in AutoMind's Linux Terminal
const now = new Date().toISOString();
console.log('AutoMind Native Node Runtime active at', now);
console.log('Platform:', process.platform, process.arch, 'Node', process.version);
`;

export function normalizeVirtualPath(inputPath: string, cwd = '/workspace'): string {
  const raw = (inputPath || '').trim() || cwd;
  const joined = raw.startsWith('/') ? raw : path.posix.join(cwd, raw);
  const normalized = path.posix.normalize(joined);
  return normalized.startsWith('/') ? normalized : `/${normalized}`;
}

export function resolveVmPath(
  virtualPath: string,
  cwd = '/workspace'
): { virtualPath: string; hostPath: string } {
  const normVirtual = normalizeVirtualPath(virtualPath, cwd);
  const relative = normVirtual.replace(/^\/+/, '');
  const resolved = path.resolve(VM_ROOT, relative);
  if (resolved !== VM_ROOT && !resolved.startsWith(VM_ROOT + path.sep)) {
    throw new Error(`Access denied: path '${virtualPath}' escapes confined Linux root.`);
  }
  return { virtualPath: normVirtual, hostPath: resolved };
}

function writeConfinedSync(virtualPath: string, content: string): void {
  const { hostPath } = resolveVmPath(virtualPath);
  fs.mkdirSync(path.dirname(hostPath), { recursive: true });
  fs.writeFileSync(hostPath, content, 'utf8');
}

export function initLinuxWorkspace(): void {
  const dirs = [
    '/workspace',
    '/workspace/www',
    '/workspace/projects',
    '/etc/gas',
    '/mnt/gas',
    '/home/automind',
    '/tmp',
  ];
  for (const d of dirs) {
    fs.mkdirSync(resolveVmPath(d).hostPath, { recursive: true });
  }
  if (!fs.existsSync(resolveVmPath('/workspace/README.md').hostPath)) {
    writeConfinedSync('/workspace/README.md', STARTER_README);
  }
  if (!fs.existsSync(resolveVmPath('/workspace/www/index.html').hostPath)) {
    writeConfinedSync('/workspace/www/index.html', STARTER_WWW_INDEX);
  }
  if (!fs.existsSync(resolveVmPath('/workspace/projects/hello.mjs').hostPath)) {
    writeConfinedSync('/workspace/projects/hello.mjs', STARTER_HELLO_MJS);
  }
  if (!fs.existsSync(resolveVmPath('/workspace/packages.json').hostPath)) {
    const initialPkgs: WorkspacePackage[] = PACKAGE_CATALOG.map((p) => ({
      ...p,
      installed: ['automind-cli', 'gas-tools', 'creissels-morph', 'node-module-runner', 'repair-composer'].includes(p.name),
      installedAt: ['automind-cli', 'gas-tools', 'creissels-morph', 'node-module-runner', 'repair-composer'].includes(p.name)
        ? new Date().toISOString()
        : undefined,
    }));
    writeConfinedSync('/workspace/packages.json', JSON.stringify(initialPkgs, null, 2));
  }
}

export function readWorkspacePackages(): WorkspacePackage[] {
  initLinuxWorkspace();
  try {
    const raw = fs.readFileSync(resolveVmPath('/workspace/packages.json').hostPath, 'utf8');
    const parsed = JSON.parse(raw) as WorkspacePackage[];
    if (Array.isArray(parsed) && parsed.length > 0) return parsed;
  } catch {
    // fallback to catalog
  }
  return PACKAGE_CATALOG.map((p) => ({ ...p, installed: p.name === 'automind-cli' }));
}

export function mutateWorkspacePackage(
  action: 'install' | 'remove',
  pkgName: string
): { ok: boolean; message: string; packages: WorkspacePackage[] } {
  const clean = pkgName.trim().toLowerCase();
  const list = readWorkspacePackages();
  const idx = list.findIndex((p) => p.name.toLowerCase() === clean);
  if (idx < 0) {
    return {
      ok: false,
      message: `Package '${pkgName}' is not in the verified AutoMind workspace catalog. Run 'pkg list' to view available packages.`,
      packages: list,
    };
  }
  const pkg = list[idx];
  if (action === 'remove' && pkg.name === 'automind-cli') {
    return { ok: false, message: 'Cannot remove core system package automind-cli.', packages: list };
  }
  const updated: WorkspacePackage = {
    ...pkg,
    installed: action === 'install',
    installedAt: action === 'install' ? new Date().toISOString() : undefined,
  };
  list[idx] = updated;
  writeConfinedSync('/workspace/packages.json', JSON.stringify(list, null, 2));
  return {
    ok: true,
    message:
      action === 'install'
        ? `Installed ${updated.name}@${updated.version} into /workspace/packages.json.`
        : `Removed ${updated.name} from active workspace packages.`,
    packages: list,
  };
}

export function getLinuxQuota(): VmQuota {
  initLinuxWorkspace();
  let usedBytes = 0;
  let fileCount = 0;
  let dirCount = 0;

  function walk(dir: string, depth: number): void {
    if (depth > 10) return;
    let entries: fs.Dirent[];
    try {
      entries = fs.readdirSync(dir, { withFileTypes: true });
    } catch {
      return;
    }
    for (const e of entries) {
      if (e.isSymbolicLink()) continue;
      const full = path.join(dir, e.name);
      if (e.isDirectory()) {
        dirCount += 1;
        walk(full, depth + 1);
      } else if (e.isFile()) {
        fileCount += 1;
        try {
          usedBytes += fs.statSync(full).size;
        } catch {
          // ignore transient
        }
      }
    }
  }
  walk(VM_ROOT, 0);

  return {
    usedBytes,
    quotaBytes: VM_QUOTA_BYTES,
    usedPercent: Math.min(100, Number(((usedBytes / VM_QUOTA_BYTES) * 100).toFixed(2))),
    fileCount,
    dirCount,
    mountRoot: '/workspace',
    kernel: `${os.type()} ${os.release()} (${os.arch()})`,
    hostname: 'automind-linux-host',
    uptimeSeconds: Math.floor((Date.now() - VM_BOOT_TIME) / 1000),
  };
}

export function listLinuxTree(virtualDir = '/workspace', maxDepth = 4): VmFsNode[] {
  initLinuxWorkspace();
  const { hostPath, virtualPath } = resolveVmPath(virtualDir);
  if (!fs.existsSync(hostPath)) return [];

  function build(dirHost: string, dirVirt: string, depth: number): VmFsNode[] {
    if (depth > maxDepth) return [];
    let entries: fs.Dirent[];
    try {
      entries = fs.readdirSync(dirHost, { withFileTypes: true });
    } catch {
      return [];
    }
    const sorted = entries
      .filter((e) => e.name !== '.git')
      .sort((a, b) => {
        if (a.isDirectory() && !b.isDirectory()) return -1;
        if (!a.isDirectory() && b.isDirectory()) return 1;
        return a.name.localeCompare(b.name);
      });
    const nodes: VmFsNode[] = [];
    for (const entry of sorted.slice(0, 120)) {
      if (entry.isSymbolicLink()) continue;
      const childHost = path.join(dirHost, entry.name);
      const childVirt = dirVirt === '/' ? `/${entry.name}` : `${dirVirt}/${entry.name}`;
      let st: fs.Stats;
      try {
        st = fs.statSync(childHost);
      } catch {
        continue;
      }
      if (entry.isDirectory()) {
        nodes.push({
          name: entry.name,
          path: childVirt,
          type: 'directory',
          size: 0,
          modifiedAt: st.mtime.toISOString(),
          children: build(childHost, childVirt, depth + 1),
        });
      } else {
        nodes.push({
          name: entry.name,
          path: childVirt,
          type: 'file',
          size: st.size,
          modifiedAt: st.mtime.toISOString(),
        });
      }
    }
    return nodes;
  }

  return build(hostPath, virtualPath, 0);
}

export function readLinuxFile(virtualPath: string): { path: string; content: string; size: number } {
  initLinuxWorkspace();
  const { hostPath, virtualPath: normPath } = resolveVmPath(virtualPath);
  if (!fs.existsSync(hostPath)) throw new Error(`File not found: ${normPath}`);
  const st = fs.statSync(hostPath);
  if (st.isDirectory()) throw new Error(`Path is a directory: ${normPath}`);
  if (st.size > 1024 * 1024) throw new Error(`File exceeds 1 MiB read limit: ${normPath}`);
  return {
    path: normPath,
    content: fs.readFileSync(hostPath, 'utf8'),
    size: st.size,
  };
}

export function writeLinuxFile(
  virtualPath: string,
  content: string
): { path: string; size: number; quota: VmQuota } {
  initLinuxWorkspace();
  const incomingBytes = Buffer.byteLength(content, 'utf8');
  if (incomingBytes > 2 * 1024 * 1024) {
    throw new Error('Single file write limit is 2 MiB.');
  }
  const quotaBefore = getLinuxQuota();
  if (quotaBefore.usedBytes + incomingBytes > VM_QUOTA_BYTES) {
    throw new Error('Workspace disk quota exceeded.');
  }
  const { hostPath, virtualPath: normPath } = resolveVmPath(virtualPath);
  fs.mkdirSync(path.dirname(hostPath), { recursive: true });
  fs.writeFileSync(hostPath, content, 'utf8');
  return { path: normPath, size: incomingBytes, quota: getLinuxQuota() };
}

export function deleteLinuxFile(virtualPath: string): { path: string; quota: VmQuota } {
  initLinuxWorkspace();
  const { hostPath, virtualPath: normPath } = resolveVmPath(virtualPath);
  const protectedPaths = [
    '/',
    '/workspace',
    '/workspace/www',
    '/workspace/projects',
    '/workspace/packages.json',
    '/etc',
    '/etc/gas',
    '/mnt',
    '/mnt/gas',
  ];
  if (protectedPaths.includes(normPath)) {
    throw new Error(`Protected system path cannot be deleted: ${normPath}`);
  }
  if (!fs.existsSync(hostPath)) throw new Error(`Path not found: ${normPath}`);
  fs.rmSync(hostPath, { recursive: true, force: true });
  return { path: normPath, quota: getLinuxQuota() };
}

const REAL_BINARIES: Record<string, string[]> = {
  node: ['/usr/local/bin/node', '/usr/bin/node'],
  python3: ['/usr/bin/python3', '/usr/local/bin/python3'],
  python: ['/usr/bin/python3', '/usr/local/bin/python3'],
  git: ['/usr/bin/git', '/usr/local/bin/git'],
  uname: ['/usr/bin/uname', '/bin/uname'],
  date: ['/usr/bin/date', '/bin/date'],
  whoami: ['/usr/bin/whoami', '/bin/whoami'],
  sha256sum: ['/usr/bin/sha256sum'],
  sort: ['/usr/bin/sort'],
  uniq: ['/usr/bin/uniq'],
  diff: ['/usr/bin/diff'],
};

function findRealBinary(cmd: string): string | null {
  const candidates = REAL_BINARIES[cmd];
  if (!candidates) return null;
  for (const p of candidates) {
    if (fs.existsSync(p)) return p;
  }
  return null;
}

function tokenizeCommand(input: string): string[] {
  const tokens: string[] = [];
  let current = '';
  let quote: "'" | '"' | null = null;
  let escape = false;

  for (let i = 0; i < input.length; i++) {
    const ch = input[i];
    if (escape) {
      current += ch;
      escape = false;
      continue;
    }
    if (ch === '\\' && quote !== "'") {
      escape = true;
      continue;
    }
    if (quote) {
      if (ch === quote) quote = null;
      else current += ch;
      continue;
    }
    if (ch === "'" || ch === '"') {
      quote = ch;
      continue;
    }
    if (/\s/.test(ch)) {
      if (current.length > 0) {
        tokens.push(current);
        current = '';
      }
      continue;
    }
    if (ch === '>' || ch === '|') {
      if (current.length > 0) {
        tokens.push(current);
        current = '';
      }
      if (ch === '>' && input[i + 1] === '>') {
        tokens.push('>>');
        i += 1;
      } else {
        tokens.push(ch);
      }
      continue;
    }
    current += ch;
  }
  if (current.length > 0) tokens.push(current);
  return tokens;
}

function validateGitUrl(urlStr: string): string {
  const parsed = new URL(urlStr);
  if (parsed.protocol !== 'https:') {
    throw new Error('Only https:// git repository URLs are allowed inside AutoMind Terminal.');
  }
  const allowedHosts = ['github.com', 'gitlab.com', 'codeberg.org', 'huggingface.co'];
  if (!allowedHosts.includes(parsed.hostname.toLowerCase())) {
    throw new Error(`Git host '${parsed.hostname}' is not in the allowlist (${allowedHosts.join(', ')}).`);
  }
  return parsed.toString();
}

function runRealBinary(
  binPath: string,
  args: string[],
  cwdHost: string,
  stdinText?: string
): Promise<{ stdout: string; stderr: string; exitCode: number }> {
  return new Promise((resolve) => {
    const child = spawn(binPath, args, {
      shell: false,
      cwd: cwdHost,
      env: {
        PATH: '/usr/local/bin:/usr/bin:/bin',
        HOME: resolveVmPath('/home/automind').hostPath,
        USER: 'automind',
        LANG: 'C.UTF-8',
        TERM: 'xterm-256color',
        PYTHONUNBUFFERED: '1',
        GIT_TERMINAL_PROMPT: '0',
      },
      stdio: ['pipe', 'pipe', 'pipe'],
    });

    let stdout = '';
    let stderr = '';
    const MAX_OUT = 96 * 1024;
    let timedOut = false;

    const timer = setTimeout(() => {
      timedOut = true;
      child.kill('SIGKILL');
    }, 30_000);

    child.stdout.on('data', (chunk: Buffer) => {
      if (stdout.length < MAX_OUT) stdout += chunk.toString('utf8');
    });
    child.stderr.on('data', (chunk: Buffer) => {
      if (stderr.length < MAX_OUT) stderr += chunk.toString('utf8');
    });

    if (stdinText !== undefined) child.stdin.write(stdinText);
    child.stdin.end();

    child.on('error', (err) => {
      clearTimeout(timer);
      resolve({ stdout, stderr: `${stderr}\n${err.message}`.trim(), exitCode: 1 });
    });
    child.on('close', (code) => {
      clearTimeout(timer);
      if (timedOut) {
        resolve({ stdout, stderr: `${stderr}\nExecution timed out (30s limit).`.trim(), exitCode: 124 });
        return;
      }
      resolve({ stdout, stderr, exitCode: code ?? 0 });
    });
  });
}

function formatSize(bytes: number): string {
  if (bytes < 1024) return `${bytes}B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)}K`;
  return `${(bytes / (1024 * 1024)).toFixed(1)}M`;
}

async function executeSegment(
  rawTokens: string[],
  cwdVirt: string,
  stdinText: string | undefined,
  bridge?: TerminalHostBridge
): Promise<{ stdout: string; stderr: string; exitCode: number; nextCwd: string; launchAppId?: string }> {
  if (rawTokens.length === 0) {
    return { stdout: '', stderr: '', exitCode: 0, nextCwd: cwdVirt };
  }

  let redirectMode: '>' | '>>' | null = null;
  let redirectTarget: string | null = null;
  const tokens: string[] = [];

  for (let i = 0; i < rawTokens.length; i++) {
    if (rawTokens[i] === '>' || rawTokens[i] === '>>') {
      redirectMode = rawTokens[i] as '>' | '>>';
      redirectTarget = rawTokens[i + 1] || null;
      break;
    }
    tokens.push(rawTokens[i]);
  }

  const cmd = tokens[0];
  const args = tokens.slice(1);
  let stdout = '';
  let stderr = '';
  let exitCode = 0;
  let nextCwd = cwdVirt;
  let launchAppId: string | undefined;

  const finalize = () => {
    if (redirectMode && redirectTarget) {
      try {
        const { virtualPath, hostPath } = resolveVmPath(redirectTarget, nextCwd);
        const existing =
          redirectMode === '>>' && fs.existsSync(hostPath) && fs.statSync(hostPath).isFile()
            ? fs.readFileSync(hostPath, 'utf8')
            : '';
        writeLinuxFile(virtualPath, existing + stdout);
        stdout = '';
      } catch (err) {
        stderr = err instanceof Error ? err.message : String(err);
        exitCode = 1;
      }
    }
    return {
      stdout: stdout.split(VM_ROOT).join(''),
      stderr: stderr.split(VM_ROOT).join(''),
      exitCode,
      nextCwd,
      launchAppId,
    };
  };

  try {
    switch (cmd) {
      case 'help': {
        stdout = [
          'AutoMind Native Linux Terminal — Confined POSIX Shell & Host CLI',
          '',
          'Files & FS:    ls [-la], cd, pwd, cat, mkdir, touch, rm [-rf], cp, mv, echo, find, grep, head, tail, wc, tree, du, df',
          'Packages:      pkg list | pkg installed | pkg search <term> | pkg install <name> | pkg remove <name>',
          'AutoMind CLI:  automind apps | automind open <app-id> | automind residents | automind constituents | automind memory | automind status',
          'Native Tools:  node, python3, git (https clone/status/log), uname, date, whoami, sha256sum, sort, uniq, diff',
          '',
        ].join('\n');
        return finalize();
      }

      case 'pwd': {
        stdout = `${cwdVirt}\n`;
        return finalize();
      }

      case 'cd': {
        const target = args[0] || '/workspace';
        const { virtualPath, hostPath } = resolveVmPath(target, cwdVirt);
        if (!fs.existsSync(hostPath) || !fs.statSync(hostPath).isDirectory()) {
          stderr = `cd: no such directory: ${target}\n`;
          exitCode = 1;
        } else {
          nextCwd = virtualPath;
        }
        return finalize();
      }

      case 'ls': {
        const flags = args.filter((a) => a.startsWith('-')).join('');
        const showLong = flags.includes('l');
        const showAll = flags.includes('a');
        const targetArg = args.find((a) => !a.startsWith('-')) || cwdVirt;
        const { hostPath, virtualPath } = resolveVmPath(targetArg, cwdVirt);
        if (!fs.existsSync(hostPath)) {
          stderr = `ls: cannot access '${targetArg}': No such file or directory\n`;
          exitCode = 1;
          return finalize();
        }
        const st = fs.statSync(hostPath);
        if (!st.isDirectory()) {
          stdout = showLong
            ? `-rw-r--r-- 1 automind automind ${String(st.size).padStart(8)} ${st.mtime.toISOString().slice(0, 16)} ${virtualPath}\n`
            : `${path.basename(virtualPath)}\n`;
          return finalize();
        }
        const entries = fs
          .readdirSync(hostPath, { withFileTypes: true })
          .filter((e) => showAll || !e.name.startsWith('.'))
          .sort((a, b) => a.name.localeCompare(b.name));
        if (showLong) {
          stdout =
            entries
              .map((e) => {
                const full = path.join(hostPath, e.name);
                const est = fs.statSync(full);
                const mode = e.isDirectory() ? 'drwxr-xr-x' : '-rw-r--r--';
                return `${mode} 1 automind automind ${String(est.size).padStart(8)} ${est.mtime.toISOString().slice(0, 16)} ${e.name}${e.isDirectory() ? '/' : ''}`;
              })
              .join('\n') + (entries.length ? '\n' : '');
        } else {
          stdout = entries.map((e) => `${e.name}${e.isDirectory() ? '/' : ''}`).join('  ') + (entries.length ? '\n' : '');
        }
        return finalize();
      }

      case 'cat': {
        if (args.length === 0) {
          stdout = stdinText ?? '';
          return finalize();
        }
        const parts: string[] = [];
        for (const a of args) {
          const { virtualPath } = resolveVmPath(a, cwdVirt);
          parts.push(readLinuxFile(virtualPath).content);
        }
        stdout = parts.join('');
        return finalize();
      }

      case 'echo': {
        stdout = `${args.join(' ')}\n`;
        return finalize();
      }

      case 'mkdir': {
        const targets = args.filter((a) => !a.startsWith('-'));
        if (targets.length === 0) {
          stderr = 'mkdir: missing operand\n';
          exitCode = 1;
          return finalize();
        }
        for (const t of targets) {
          const { hostPath } = resolveVmPath(t, cwdVirt);
          fs.mkdirSync(hostPath, { recursive: true });
        }
        return finalize();
      }

      case 'touch': {
        const targets = args.filter((a) => !a.startsWith('-'));
        for (const t of targets) {
          const { virtualPath, hostPath } = resolveVmPath(t, cwdVirt);
          if (!fs.existsSync(hostPath)) {
            writeLinuxFile(virtualPath, '');
          } else {
            const now = new Date();
            fs.utimesSync(hostPath, now, now);
          }
        }
        return finalize();
      }

      case 'rm': {
        const targets = args.filter((a) => !a.startsWith('-'));
        for (const t of targets) {
          const { virtualPath } = resolveVmPath(t, cwdVirt);
          deleteLinuxFile(virtualPath);
        }
        return finalize();
      }

      case 'cp': {
        const paths = args.filter((a) => !a.startsWith('-'));
        if (paths.length < 2) {
          stderr = 'cp: missing file operand\n';
          exitCode = 1;
          return finalize();
        }
        const src = resolveVmPath(paths[0], cwdVirt);
        const dst = resolveVmPath(paths[1], cwdVirt);
        const content = readLinuxFile(src.virtualPath).content;
        writeLinuxFile(dst.virtualPath, content);
        return finalize();
      }

      case 'mv': {
        const paths = args.filter((a) => !a.startsWith('-'));
        if (paths.length < 2) {
          stderr = 'mv: missing file operand\n';
          exitCode = 1;
          return finalize();
        }
        const src = resolveVmPath(paths[0], cwdVirt);
        const dst = resolveVmPath(paths[1], cwdVirt);
        if (!fs.existsSync(src.hostPath)) {
          stderr = `mv: cannot stat '${paths[0]}': No such file or directory\n`;
          exitCode = 1;
          return finalize();
        }
        fs.mkdirSync(path.dirname(dst.hostPath), { recursive: true });
        fs.renameSync(src.hostPath, dst.hostPath);
        return finalize();
      }

      case 'head':
      case 'tail': {
        let lines = 20;
        const nIdx = args.indexOf('-n');
        if (nIdx >= 0 && args[nIdx + 1]) {
          lines = Math.max(1, Math.min(500, Number(args[nIdx + 1]) || 20));
        }
        const fileArg = args.find((a, idx) => !a.startsWith('-') && idx !== nIdx + 1);
        const text = fileArg ? readLinuxFile(resolveVmPath(fileArg, cwdVirt).virtualPath).content : stdinText ?? '';
        const arr = text.split('\n');
        stdout = (cmd === 'head' ? arr.slice(0, lines) : arr.slice(-lines)).join('\n') + '\n';
        return finalize();
      }

      case 'wc': {
        const fileArg = args.find((a) => !a.startsWith('-'));
        const text = fileArg ? readLinuxFile(resolveVmPath(fileArg, cwdVirt).virtualPath).content : stdinText ?? '';
        const lineCount = text ? text.split('\n').length : 0;
        const wordCount = text.trim() ? text.trim().split(/\s+/).length : 0;
        const byteCount = Buffer.byteLength(text, 'utf8');
        stdout = `  ${lineCount}  ${wordCount}  ${byteCount}${fileArg ? ` ${fileArg}` : ''}\n`;
        return finalize();
      }

      case 'grep': {
        const ignoreCase = args.includes('-i');
        const positional = args.filter((a) => !a.startsWith('-'));
        const pattern = positional[0];
        if (!pattern) {
          stderr = 'grep: missing pattern\n';
          exitCode = 1;
          return finalize();
        }
        const text = positional[1]
          ? readLinuxFile(resolveVmPath(positional[1], cwdVirt).virtualPath).content
          : stdinText ?? '';
        const needle = ignoreCase ? pattern.toLowerCase() : pattern;
        const matched = text
          .split('\n')
          .filter((line) => (ignoreCase ? line.toLowerCase().includes(needle) : line.includes(needle)));
        stdout = matched.length ? matched.join('\n') + '\n' : '';
        return finalize();
      }

      case 'find': {
        const rootArg = args.find((a) => !a.startsWith('-')) || cwdVirt;
        const tree = listLinuxTree(resolveVmPath(rootArg, cwdVirt).virtualPath, 5);
        const out: string[] = [];
        const walk = (nodes: VmFsNode[]) => {
          for (const n of nodes) {
            out.push(n.path);
            if (n.children) walk(n.children);
          }
        };
        walk(tree);
        stdout = out.join('\n') + (out.length ? '\n' : '');
        return finalize();
      }

      case 'tree': {
        const rootArg = args.find((a) => !a.startsWith('-')) || cwdVirt;
        const norm = resolveVmPath(rootArg, cwdVirt).virtualPath;
        const tree = listLinuxTree(norm, 4);
        const lines: string[] = [norm];
        const render = (nodes: VmFsNode[], prefix: string) => {
          nodes.forEach((n, idx) => {
            const last = idx === nodes.length - 1;
            lines.push(`${prefix}${last ? '└── ' : '├── '}${n.name}${n.type === 'directory' ? '/' : ''}`);
            if (n.children?.length) render(n.children, `${prefix}${last ? '    ' : '│   '}`);
          });
        };
        render(tree, '');
        stdout = lines.join('\n') + '\n';
        return finalize();
      }

      case 'du':
      case 'df': {
        const q = getLinuxQuota();
        stdout =
          cmd === 'df'
            ? `Filesystem         Size    Used   Avail Use% Mounted on\nautomind-rootfs   128M  ${formatSize(q.usedBytes).padStart(6)}  ${formatSize(q.quotaBytes - q.usedBytes).padStart(6)} ${String(Math.round(q.usedPercent)).padStart(3)}% /workspace\n`
            : `${formatSize(q.usedBytes)}\t/workspace (${q.fileCount} files, ${q.dirCount} dirs)\n`;
        return finalize();
      }

      case 'pkg':
      case 'apt': {
        const sub = (args[0] || 'list').toLowerCase();
        const list = readWorkspacePackages();
        if (sub === 'list') {
          stdout =
            'NAME                     VERSION   STATUS      CATEGORY     DESCRIPTION\n' +
            list
              .map(
                (p) =>
                  `${p.name.padEnd(24)} ${p.version.padEnd(9)} ${(p.installed ? 'installed' : 'available').padEnd(11)} ${p.category.padEnd(12)} ${p.description}`
              )
              .join('\n') +
            '\n';
          return finalize();
        }
        if (sub === 'installed') {
          const inst = list.filter((p) => p.installed);
          stdout = inst.map((p) => `${p.name}@${p.version} (${p.category})`).join('\n') + '\n';
          return finalize();
        }
        if (sub === 'search') {
          const term = (args[1] || '').toLowerCase();
          const hits = list.filter(
            (p) => p.name.toLowerCase().includes(term) || p.description.toLowerCase().includes(term)
          );
          stdout = hits.length
            ? hits.map((p) => `${p.name}@${p.version} [${p.installed ? 'installed' : 'available'}] — ${p.description}`).join('\n') + '\n'
            : `No packages matching '${term}'.\n`;
          return finalize();
        }
        if (sub === 'install' || sub === 'add') {
          if (!args[1]) {
            stderr = 'Usage: pkg install <package-name>\n';
            exitCode = 1;
            return finalize();
          }
          const res = mutateWorkspacePackage('install', args[1]);
          if (res.ok) stdout = `${res.message}\n`;
          else {
            stderr = `${res.message}\n`;
            exitCode = 1;
          }
          return finalize();
        }
        if (sub === 'remove' || sub === 'uninstall') {
          if (!args[1]) {
            stderr = 'Usage: pkg remove <package-name>\n';
            exitCode = 1;
            return finalize();
          }
          const res = mutateWorkspacePackage('remove', args[1]);
          if (res.ok) stdout = `${res.message}\n`;
          else {
            stderr = `${res.message}\n`;
            exitCode = 1;
          }
          return finalize();
        }
        stderr = `pkg: unknown subcommand '${sub}'. Try: pkg list | installed | search <term> | install <name> | remove <name>\n`;
        exitCode = 1;
        return finalize();
      }

      case 'automind': {
        const sub = (args[0] || 'status').toLowerCase();
        if (!bridge) {
          stdout = 'AutoMind host bridge ready.\n';
          return finalize();
        }
        if (sub === 'apps') {
          const apps = bridge.listApps();
          stdout =
            'APP ID                    CATEGORY           STATE             NAME\n' +
            apps
              .map(
                (a) =>
                  `${a.id.padEnd(25)} ${a.category.padEnd(18)} ${(a.state || 'ready').padEnd(17)} ${a.name}`
              )
              .join('\n') +
            '\n';
          return finalize();
        }
        if (sub === 'open' || sub === 'launch') {
          const target = (args[1] || '').trim();
          const apps = bridge.listApps();
          const hit = apps.find(
            (a) =>
              a.id === target ||
              a.id === `app-${target}` ||
              a.name.toLowerCase().includes(target.toLowerCase())
          );
          if (!hit) {
            stderr = `automind open: unknown application '${target}'. Run 'automind apps' to inspect installed apps.\n`;
            exitCode = 1;
            return finalize();
          }
          launchAppId = hit.id;
          stdout = `Requested AutoMind OS launch for ${hit.name} (${hit.id}).\n`;
          return finalize();
        }
        if (sub === 'residents') {
          const residents = bridge.listResidents();
          stdout =
            'RESIDENT ID                       STATUS     ORIGIN       GAS CANONICAL KEY\n' +
            residents
              .map(
                (r) =>
                  `${r.id.padEnd(33)} ${r.status.padEnd(10)} ${(r.sourceOrigin || 'core').padEnd(12)} ${r.gasCanonicalKey || 'unresolved'}`
              )
              .join('\n') +
            '\n';
          return finalize();
        }
        if (sub === 'constituents') {
          const list = bridge.listConstituents().slice(0, 30);
          stdout = list
            .map((c) => `${c.name.padEnd(32)} [${c.locus}]  ${c.ontologicalAddress}`)
            .join('\n') + '\n';
          return finalize();
        }
        if (sub === 'memory') {
          const m = bridge.getMemorySummary();
          stdout = `AutoMind Symbolic Host RSS: ${m.effectiveHostMb.toFixed(2)} MiB / ${m.ceilingMb} MiB ceiling (${m.utilizationPct}% utilized)\n`;
          return finalize();
        }
        if (sub === 'status') {
          const m = bridge.getMemorySummary();
          const apps = bridge.listApps();
          const residents = bridge.listResidents();
          const obs = bridge.runMaintenanceObserve?.();
          stdout = [
            `AutoMind Native Host · ${os.type()} ${os.release()} (${os.arch()})`,
            `Installed Applications : ${apps.length}`,
            `Registered Residents   : ${residents.length} (${residents.filter((r) => r.status === 'open').length} open)`,
            `Host Memory Budget     : ${m.effectiveHostMb.toFixed(2)} MiB / ${m.ceilingMb} MiB (${m.utilizationPct}%)`,
            obs ? `Operational Health     : ${obs.healthy ? 'Healthy' : `${obs.issueCount} attention item(s)`} — ${obs.summary}` : '',
          ]
            .filter(Boolean)
            .join('\n') + '\n';
          return finalize();
        }
        stderr = `automind: unknown subcommand '${sub}'. Try: status | apps | open <id> | residents | constituents | memory\n`;
        exitCode = 1;
        return finalize();
      }

      default: {
        const binPath = findRealBinary(cmd);
        if (!binPath) {
          stderr = `automind-sh: command not found: ${cmd}\nRun 'help' for built-in POSIX, pkg, and automind commands.\n`;
          exitCode = 127;
          return finalize();
        }
        if (cmd === 'git') {
          const sub = args[0];
          if (sub === 'clone') {
            const urlArg = args.find((a) => a.startsWith('http://') || a.startsWith('https://'));
            if (!urlArg) {
              stderr = 'git clone: provide an https:// repository URL.\n';
              exitCode = 1;
              return finalize();
            }
            validateGitUrl(urlArg);
          }
        }
        // Rewrite confined paths for safe binaries
        const safeArgs = args.map((a) => {
          if (a.startsWith('http://') || a.startsWith('https://') || a.startsWith('-')) return a;
          if (a.startsWith('/') || a.includes('..')) {
            return resolveVmPath(a, cwdVirt).hostPath;
          }
          return a;
        });
        const cwdHost = resolveVmPath(cwdVirt).hostPath;
        const res = await runRealBinary(binPath, safeArgs, cwdHost, stdinText);
        stdout = res.stdout;
        stderr = res.stderr;
        exitCode = res.exitCode;
        return finalize();
      }
    }
  } catch (err) {
    stderr = `${err instanceof Error ? err.message : String(err)}\n`;
    exitCode = 1;
    return finalize();
  }
}

export async function executeLinuxCommand(
  rawCommand: string,
  cwdVirt = '/workspace',
  bridge?: TerminalHostBridge
): Promise<VmCommandResult> {
  initLinuxWorkspace();
  const started = Date.now();
  const normCwd = resolveVmPath(cwdVirt).virtualPath;
  const trimmed = rawCommand.trim();
  if (!trimmed) {
    return { command: '', cwd: normCwd, stdout: '', stderr: '', exitCode: 0, durationMs: 0 };
  }

  const allTokens = tokenizeCommand(trimmed);
  // Split into pipeline segments on '|'
  const segments: string[][] = [];
  let cur: string[] = [];
  for (const tok of allTokens) {
    if (tok === '|') {
      segments.push(cur);
      cur = [];
    } else {
      cur.push(tok);
    }
  }
  if (cur.length > 0) segments.push(cur);

  let currentCwd = normCwd;
  let pipeStdin: string | undefined = undefined;
  let lastStdout = '';
  let combinedStderr = '';
  let exitCode = 0;
  let launchAppId: string | undefined;

  for (const seg of segments) {
    const res = await executeSegment(seg, currentCwd, pipeStdin, bridge);
    currentCwd = res.nextCwd;
    lastStdout = res.stdout;
    if (res.stderr) combinedStderr += res.stderr;
    exitCode = res.exitCode;
    if (res.launchAppId) launchAppId = res.launchAppId;
    pipeStdin = res.stdout;
    if (exitCode !== 0) break;
  }

  return {
    command: trimmed,
    cwd: currentCwd,
    stdout: lastStdout,
    stderr: combinedStderr,
    exitCode,
    durationMs: Date.now() - started,
    launchAppId,
  };
}
