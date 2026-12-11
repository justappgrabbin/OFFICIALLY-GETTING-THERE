import React, { useEffect, useRef, useState } from 'react';
import {
  FileCode2,
  Folder,
  FolderOpen,
  Package,
  Play,
  RefreshCw,
  Save,
  Terminal,
  Trash2,
} from 'lucide-react';
import { authFetch } from '../lib/firebase.ts';

interface VmFsNode {
  name: string;
  path: string;
  type: 'file' | 'directory';
  size: number;
  modifiedAt: string;
  children?: VmFsNode[];
}

interface VmQuota {
  usedBytes: number;
  quotaBytes: number;
  usedPercent: number;
  fileCount: number;
  dirCount: number;
  kernel: string;
  hostname: string;
  uptimeSeconds: number;
}

interface WorkspacePackage {
  name: string;
  version: string;
  category: string;
  description: string;
  installed: boolean;
  entryCommand?: string;
}

interface TerminalLine {
  id: string;
  cwd: string;
  command: string;
  stdout: string;
  stderr: string;
  exitCode: number;
  durationMs: number;
}

const QUICK_COMMANDS = [
  'automind status',
  'automind apps',
  'automind memory',
  'ls -la',
  'pkg list',
  'node -v',
];

export function LinuxTerminalApp({
  userId,
  onLaunchApp,
}: {
  userId: string;
  onLaunchApp?: (appId: string) => void;
}) {
  const [subTab, setSubTab] = useState<'shell' | 'files' | 'packages'>('shell');
  const [cwd, setCwd] = useState('/workspace');
  const [input, setInput] = useState('');
  const [history, setHistory] = useState<string[]>([]);
  const [histIdx, setHistIdx] = useState(-1);
  const [lines, setLines] = useState<TerminalLine[]>([]);
  const [running, setRunning] = useState(false);

  const [quota, setQuota] = useState<VmQuota | null>(null);
  const [tree, setTree] = useState<VmFsNode[]>([]);
  const [packages, setPackages] = useState<WorkspacePackage[]>([]);

  const [selectedFile, setSelectedFile] = useState<string | null>(null);
  const [fileContent, setFileContent] = useState('');
  const [fileStatus, setFileStatus] = useState<string | null>(null);
  const [newFilePath, setNewFilePath] = useState('/workspace/scratch.mjs');
  const [expandedDirs, setExpandedDirs] = useState<Record<string, boolean>>({
    '/workspace': true,
    '/workspace/www': true,
  });

  const scrollRef = useRef<HTMLDivElement>(null);

  const loadStatus = async () => {
    try {
      const res = await authFetch(`/api/terminal/status?userId=${encodeURIComponent(userId)}`);
      if (!res.ok) return;
      const data = await res.json();
      setQuota(data.quota ?? null);
      setTree(data.tree ?? []);
      setPackages(data.packages ?? []);
    } catch {
      // ignore
    }
  };

  useEffect(() => {
    void loadStatus();
  }, [userId]);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [lines]);

  const runCommand = async (raw: string) => {
    const cmd = raw.trim();
    if (!cmd || running) return;
    if (cmd === 'clear') {
      setLines([]);
      setInput('');
      return;
    }
    setRunning(true);
    setHistory((prev) => [cmd, ...prev.slice(0, 49)]);
    setHistIdx(-1);
    setInput('');
    try {
      const res = await authFetch('/api/terminal/exec', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ command: cmd, cwd, userId }),
      });
      const data = await res.json();
      if (!res.ok) {
        setLines((prev) => [
          ...prev,
          {
            id: `ln-${Date.now()}`,
            cwd,
            command: cmd,
            stdout: '',
            stderr: data.error || 'Command failed',
            exitCode: 1,
            durationMs: 0,
          },
        ]);
      } else {
        const result = data.result;
        setCwd(result.cwd || cwd);
        setQuota(data.quota ?? quota);
        setTree(data.tree ?? tree);
        setPackages(data.packages ?? packages);
        setLines((prev) => [
          ...prev,
          {
            id: `ln-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
            cwd,
            command: cmd,
            stdout: result.stdout || '',
            stderr: result.stderr || '',
            exitCode: result.exitCode ?? 0,
            durationMs: result.durationMs ?? 0,
          },
        ]);
        if (result.launchAppId && onLaunchApp) {
          onLaunchApp(result.launchAppId);
        }
      }
    } catch (err) {
      setLines((prev) => [
        ...prev,
        {
          id: `ln-${Date.now()}`,
          cwd,
          command: cmd,
          stdout: '',
          stderr: err instanceof Error ? err.message : 'Network error',
          exitCode: 1,
          durationMs: 0,
        },
      ]);
    } finally {
      setRunning(false);
    }
  };

  const openFile = async (filePath: string) => {
    setFileStatus('Loading...');
    try {
      const res = await authFetch(
        `/api/terminal/file?userId=${encodeURIComponent(userId)}&path=${encodeURIComponent(filePath)}`
      );
      const data = await res.json();
      if (!res.ok) {
        setFileStatus(data.error || 'Unable to read file');
        return;
      }
      setSelectedFile(data.path);
      setFileContent(data.content);
      setFileStatus(`${data.size} bytes`);
    } catch {
      setFileStatus('Read error');
    }
  };

  const saveFile = async () => {
    const target = selectedFile || newFilePath.trim();
    if (!target) return;
    setFileStatus('Saving...');
    try {
      const res = await authFetch('/api/terminal/file', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ path: target, content: fileContent, userId }),
      });
      const data = await res.json();
      if (!res.ok) {
        setFileStatus(data.error || 'Save failed');
        return;
      }
      setSelectedFile(data.path);
      setTree(data.tree ?? tree);
      setFileStatus(`Saved (${data.size} bytes)`);
    } catch {
      setFileStatus('Save error');
    }
  };

  const removeFile = async (filePath: string) => {
    try {
      const res = await authFetch(
        `/api/terminal/file?userId=${encodeURIComponent(userId)}&path=${encodeURIComponent(filePath)}`,
        { method: 'DELETE' }
      );
      const data = await res.json();
      if (res.ok) {
        setTree(data.tree ?? tree);
        if (selectedFile === filePath) {
          setSelectedFile(null);
          setFileContent('');
        }
        setFileStatus('Removed');
      }
    } catch {
      // ignore
    }
  };

  const togglePackage = async (pkg: WorkspacePackage) => {
    const action = pkg.installed ? 'remove' : 'install';
    const res = await authFetch('/api/terminal/pkg', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action, name: pkg.name, userId }),
    });
    if (res.ok) {
      const data = await res.json();
      setPackages(data.packages ?? packages);
    }
  };

  const renderTree = (nodes: VmFsNode[], depth = 0): React.ReactNode =>
    nodes.map((node) => {
      if (node.type === 'directory') {
        const isOpen = expandedDirs[node.path] ?? depth < 1;
        return (
          <div key={node.path}>
            <button
              type="button"
              onClick={() => setExpandedDirs((prev) => ({ ...prev, [node.path]: !isOpen }))}
              style={{ paddingLeft: `${depth * 12 + 8}px` }}
              className="w-full flex items-center gap-1.5 py-1 pr-2 rounded-lg text-left text-xs text-[#DFCFFB] hover:bg-[#23193B]"
            >
              {isOpen ? (
                <FolderOpen className="w-3.5 h-3.5 text-[#C88FB8] shrink-0" />
              ) : (
                <Folder className="w-3.5 h-3.5 text-[#9E87B8] shrink-0" />
              )}
              <span className="truncate">{node.name}</span>
            </button>
            {isOpen && node.children && renderTree(node.children, depth + 1)}
          </div>
        );
      }
      return (
        <div
          key={node.path}
          style={{ paddingLeft: `${depth * 12 + 8}px` }}
          className={`group flex items-center justify-between py-1 pr-1.5 rounded-lg text-xs ${
            selectedFile === node.path
              ? 'bg-[#2B1F48] text-[#F5EEFF]'
              : 'text-[#B9A6D4] hover:bg-[#1E1633]'
          }`}
        >
          <button
            type="button"
            onClick={() => void openFile(node.path)}
            className="flex items-center gap-1.5 min-w-0 flex-1 text-left"
          >
            <FileCode2 className="w-3.5 h-3.5 text-[#34D399] shrink-0" />
            <span className="truncate">{node.name}</span>
          </button>
          <button
            type="button"
            onClick={() => void removeFile(node.path)}
            title="Delete file"
            className="opacity-0 group-hover:opacity-100 p-1 text-[#A28AB8] hover:text-rose-300"
          >
            <Trash2 className="w-3 h-3" />
          </button>
        </div>
      );
    });

  return (
    <div className="h-full flex flex-col bg-[#100B1C] text-[#EFE7FF]">
      {/* Header Bar */}
      <div className="px-4 py-2.5 border-b border-[#2A1E44] bg-[#160F26] flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-1.5">
          {[
            { id: 'shell', label: 'Terminal', icon: Terminal },
            { id: 'files', label: 'Files', icon: Folder },
            { id: 'packages', label: 'Packages', icon: Package },
          ].map((t) => {
            const Icon = t.icon;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setSubTab(t.id as 'shell' | 'files' | 'packages')}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium flex items-center gap-1.5 transition-colors ${
                  subTab === t.id
                    ? 'bg-[#2C1E4B] text-[#F5EEFF] border border-[#5B3E94]'
                    : 'text-[#A992C2] hover:text-[#EFE7FF] hover:bg-[#1E1534]'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                {t.label}
              </button>
            );
          })}
        </div>

        <div className="flex items-center gap-3 text-[11px] text-[#9E87B8]">
          {quota && (
            <span>
              {quota.hostname} · {quota.fileCount} files · {(quota.usedBytes / 1024).toFixed(1)} KB used
            </span>
          )}
          <button
            type="button"
            onClick={() => void loadStatus()}
            className="p-1.5 rounded-lg hover:bg-[#23193B] text-[#C8B4E3]"
            title="Refresh workspace"
          >
            <RefreshCw className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {subTab === 'shell' && (
        <div className="flex-1 flex flex-col min-h-0">
          {/* Quick Host Commands */}
          <div className="px-3 py-2 border-b border-[#221838] bg-[#130D21] flex items-center gap-2 overflow-x-auto no-scrollbar shrink-0">
            {QUICK_COMMANDS.map((q) => (
              <button
                key={q}
                type="button"
                onClick={() => void runCommand(q)}
                className="min-h-[38px] px-3 py-1.5 rounded-lg bg-[#1D1531] hover:bg-[#291E45] border border-[#322452] text-xs font-mono text-[#D8B4FE] whitespace-nowrap shrink-0"
              >
                {q}
              </button>
            ))}
          </div>

          {/* Output Console */}
          <div
            ref={scrollRef}
            className="flex-1 overflow-y-auto p-4 font-mono text-sm md:text-xs space-y-3 bg-[#0C0816]"
          >
            <div className="text-[#9E87B8]">
              AutoMind Confined Linux Shell ({quota?.kernel ?? 'Linux'}) · Workspace root <span className="text-[#34D399]">/workspace</span>. Type <span className="text-[#E0AAFF]">help</span>, <span className="text-[#E0AAFF]">pkg list</span>, or <span className="text-[#E0AAFF]">automind apps</span>.
            </div>
            {lines.map((ln) => (
              <div key={ln.id} className="space-y-1">
                <div className="flex items-center gap-2 text-[#D8B4FE]">
                  <span className="text-[#34D399]">automind</span>
                  <span className="text-[#8E77A8]">{ln.cwd}$</span>
                  <span className="text-[#F5EEFF]">{ln.command}</span>
                  <span className="ml-auto text-[11px] text-[#7A6594]">{ln.durationMs}ms</span>
                </div>
                {ln.stdout && (
                  <pre className="whitespace-pre-wrap text-[#E5DAFB] pl-2 border-l border-[#2B1F47]">
                    {ln.stdout}
                  </pre>
                )}
                {ln.stderr && (
                  <pre className="whitespace-pre-wrap text-rose-300 pl-2 border-l border-rose-500/40">
                    {ln.stderr}
                  </pre>
                )}
              </div>
            ))}
          </div>

          {/* Command Prompt Input */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void runCommand(input);
            }}
            className="px-3 py-2.5 border-t border-[#2A1E44] bg-[#140E23] flex items-center gap-2 shrink-0"
          >
            <span className="font-mono text-sm md:text-xs text-[#34D399] shrink-0">{cwd}$</span>
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'ArrowUp' && history.length > 0) {
                  e.preventDefault();
                  const next = Math.min(histIdx + 1, history.length - 1);
                  setHistIdx(next);
                  setInput(history[next]);
                } else if (e.key === 'ArrowDown') {
                  e.preventDefault();
                  if (histIdx <= 0) {
                    setHistIdx(-1);
                    setInput('');
                  } else {
                    const next = histIdx - 1;
                    setHistIdx(next);
                    setInput(history[next]);
                  }
                }
              }}
              placeholder="Enter Linux command or automind apps..."
              className="flex-1 min-h-[42px] bg-transparent text-sm font-mono text-[#F5EEFF] placeholder-[#7B6696] focus:outline-none"
              autoComplete="off"
            />
            <button
              type="submit"
              disabled={running}
              className="min-h-[42px] px-4 py-2 rounded-xl bg-[#34D399]/15 hover:bg-[#34D399]/25 border border-[#34D399]/40 text-[#34D399] text-sm md:text-xs font-semibold flex items-center gap-1.5 disabled:opacity-50 shrink-0"
            >
              <Play className="w-3.5 h-3.5" /> Run
            </button>
          </form>
        </div>
      )}

      {subTab === 'files' && (
        <div className="flex-1 overflow-y-auto md:overflow-hidden grid grid-cols-1 md:grid-cols-12 min-h-0">
          <div className="md:col-span-4 border-b md:border-b-0 md:border-r border-[#271C40] p-3.5 md:overflow-y-auto bg-[#130D21]">
            <div className="text-xs font-semibold text-[#A992C2] mb-2">Confined /workspace</div>
            <div className="space-y-1">{renderTree(tree)}</div>
          </div>
          <div className="md:col-span-8 flex flex-col min-h-[340px] md:min-h-0 p-3.5 bg-[#0E0A19]">
            <div className="flex flex-wrap items-center gap-2 mb-2.5">
              <input
                type="text"
                value={selectedFile ?? newFilePath}
                onChange={(e) => {
                  setSelectedFile(null);
                  setNewFilePath(e.target.value);
                }}
                className="flex-1 min-h-[42px] px-3 py-2 rounded-xl bg-[#19122B] border border-[#322452] text-sm font-mono text-[#F3ECFF]"
              />
              <button
                type="button"
                onClick={() => void saveFile()}
                className="min-h-[42px] px-4 py-2 rounded-xl bg-[#7E3AF2]/30 hover:bg-[#7E3AF2]/45 border border-[#C084FC]/50 text-sm text-[#F5EEFF] flex items-center gap-1.5"
              >
                <Save className="w-4 h-4" /> Save
              </button>
            </div>
            {fileStatus && <div className="text-xs text-[#9E87B8] mb-2">{fileStatus}</div>}
            <textarea
              value={fileContent}
              onChange={(e) => setFileContent(e.target.value)}
              placeholder="Select a file from /workspace or write a new file here..."
              className="flex-1 min-h-[260px] w-full rounded-xl bg-[#130D21] border border-[#2B1F47] p-3 font-mono text-sm text-[#EFE7FF] resize-none focus:outline-none focus:border-[#9B6CE2]"
            />
          </div>
        </div>
      )}

      {subTab === 'packages' && (
        <div className="flex-1 overflow-y-auto p-4 grid grid-cols-1 md:grid-cols-2 gap-3">
          {packages.map((pkg) => (
            <div
              key={pkg.name}
              className="rounded-xl border border-[#2D214A] bg-[#161026] p-3.5 flex flex-col justify-between gap-3"
            >
              <div>
                <div className="flex items-center justify-between gap-2">
                  <div className="font-mono text-xs font-semibold text-[#F3ECFF]">{pkg.name}</div>
                  <span className="text-[10px] font-mono text-[#A992C2]">v{pkg.version}</span>
                </div>
                <p className="text-xs text-[#B9A6D4] mt-1">{pkg.description}</p>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-[11px] text-[#8F78AB] capitalize">{pkg.category}</span>
                <button
                  type="button"
                  onClick={() => void togglePackage(pkg)}
                  className={`px-3 py-1 rounded-lg text-xs font-medium border transition-colors ${
                    pkg.installed
                      ? 'bg-[#34D399]/10 border-[#34D399]/40 text-[#34D399] hover:bg-rose-500/15 hover:border-rose-400/40 hover:text-rose-200'
                      : 'bg-[#281C44] border-[#4F3780] text-[#E0AAFF] hover:bg-[#352559]'
                  }`}
                >
                  {pkg.installed ? 'Installed (Remove)' : 'Install Package'}
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
