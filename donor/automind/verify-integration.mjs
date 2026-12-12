// Verification harness for the Automind- infrastructure integration.
// Usage: node donor/automind/verify-integration.mjs http://localhost:3311 > receipt.json
// Requires a running primary server. Creates scoped agent credentials via the studio admin session.
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const BASE = process.argv[2] || 'http://localhost:3000';
const results = [];
const record = (capability, check, ok, detail) => {
  results.push({ capability, check, ok: Boolean(ok), detail: detail === undefined ? null : detail });
};

async function call(method, url, token, body, raw = false) {
  const res = await fetch(BASE + url, {
    method,
    headers: {
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...(body !== undefined ? { 'Content-Type': 'application/json' } : {}),
    },
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });
  const text = await res.text();
  let json = null;
  if (!raw) {
    try {
      json = JSON.parse(text);
    } catch {
      /* not json */
    }
  }
  return { status: res.status, json, text };
}

const host = new URL(BASE).host;
const studio = await fetch(BASE + '/api/auth/studio-session', {
  method: 'POST',
  headers: { 'x-automind-studio': '1', Origin: BASE, Host: host },
});
const admin = (await studio.json()).token;

async function makeAgent(name, scopes) {
  const r = await call('POST', '/api/mcp/agents', admin, { name, scopes, allowedWorkspaceIds: '*' });
  return r.json?.token;
}
// The primary's MCP host ships switched off; the owner enables it (Settings > MCP Server).
await call('POST', '/api/mcp/config', admin, { enabled: true });
const readAgent = await makeAgent('verify-read', ['read']);
const workAgent = await makeAgent('verify-work', ['read', 'write', 'execute']);

// ---------------- Auth model ----------------
{
  const noTok = await call('GET', '/api/linuxvm/export');
  record('auth', 'no credentials -> 401', noTok.status === 401, noTok.status);
  const bad = await call('GET', '/api/linuxvm/export', 'not-a-real-token');
  record('auth', 'unknown token -> 401', bad.status === 401, bad.status);
  const readOk = await call('GET', '/api/linuxvm/export', readAgent);
  record('auth', 'read agent can read', readOk.status === 200, readOk.status);
  const readExec = await call('POST', '/api/linuxvm/import', readAgent, {});
  record('auth', 'read agent cannot write (import) -> 403', readExec.status === 403, readExec.json?.error);
  const workConnect = await call('POST', '/api/mcp-clients/connect', workAgent, {
    name: 'x',
    mode: 'local_stdio',
    command: 'node',
  });
  record('auth', 'non-admin agent cannot spawn local MCP process -> 403', workConnect.status === 403, workConnect.json?.error);
  const anyLeak = [readOk.text, workConnect.text].some((t) => t.includes(admin));
  record('auth', 'admin token never appears in agent responses', !anyLeak, anyLeak ? 'LEAK' : 'none');
}

// ---------------- 4. Portable workspace import/export (one workspace with the primary terminal) ----------------
{
  const marker = `verify-${Date.now()}`;
  const w = await call('POST', '/api/terminal/file', null, { path: '/workspace/www/verify.html', content: `<p>${marker}</p>` });
  record('vmEngine import/export', 'write file via primary terminal', w.status === 200, w.json?.path ?? w.json?.error);
  const exp = await call('GET', '/api/linuxvm/export', readAgent);
  const inBundle = exp.json?.wwwFiles?.some((f) => f.content.includes(marker));
  record('single workspace', 'file written by primary terminal appears in donor export', exp.json?.format === 'linuxvm-bundle/v1' && inBundle, exp.json?.format);
  await call('DELETE', '/api/terminal/file?path=/workspace/www/verify.html', null);
  const gone = await call('GET', '/api/terminal/file?path=/workspace/www/verify.html', null);
  record('vmEngine import/export', 'file deleted before import', gone.status !== 200, gone.status);
  const imp = await call('POST', '/api/linuxvm/import', workAgent, exp.json);
  const back = await call('GET', '/api/terminal/file?path=/workspace/www/verify.html', null);
  record('vmEngine import/export', 'import restores file (seen by primary terminal)', imp.status === 200 && back.json?.content?.includes(marker), imp.json?.restoredWwwCount);
  const served = await call('GET', '/serve/verify.html', null, undefined, true);
  record('single /serve', 'primary /serve serves the file', served.status === 200 && served.text.includes(marker), served.status);
}

// ---------------- 1. External MCP connections ----------------
{
  const starter = await call('POST', '/api/mcp-clients/starter-local', admin);
  const server = starter.json?.server;
  record('mcpClientManager', 'admin connects starter local stdio MCP server', starter.status === 200 && server?.status !== 'error', {
    status: starter.status,
    mode: server?.mode,
    tools: server?.tools?.map((t) => t.name),
    error: starter.json?.error || server?.lastError,
  });
  if (server?.id && server?.tools?.length) {
    const tool = server.tools[0];
    const callRes = await call('POST', `/api/mcp-clients/${server.id}/call`, workAgent, { toolName: tool.name, arguments: {} });
    record('mcpClientManager', `execute agent calls tool "${tool.name}"`, callRes.status === 200, callRes.json?.result ?? callRes.json?.error);
  }
  const list = await call('GET', '/api/mcp-clients', readAgent);
  record('mcpClientManager', 'read agent lists servers', list.status === 200 && Array.isArray(list.json?.servers), list.json?.servers?.length);
  const remote = await call('POST', '/api/mcp-clients/connect', admin, { name: 'self', mode: 'local_http', url: `${BASE}/api/mcp`, authToken: workAgent });
  record('mcpClientManager', 'admin connects local HTTP MCP (primary /api/mcp)', remote.status === 200 && remote.json?.server?.tools?.length > 0, {
    status: remote.status,
    tools: remote.json?.server?.tools?.length,
    error: remote.json?.error || remote.json?.server?.lastError,
  });
}

// ---------------- 3. Stdio bridge -> primary /api/mcp ----------------
{
  const s = await call('GET', '/api/mcp-bridge/stdio?target=remote', readAgent, undefined, true);
  const script = s.text;
  record('stdio bridge', 'script served', s.status === 200 && script.includes('readline'), s.status);
  record('stdio bridge', 'targets primary /api/mcp', script.includes(`${BASE}/api/mcp`) || script.includes('/api/mcp"'), script.match(/const ENDPOINT = [^\n]+/)?.[0]);
  record('stdio bridge', 'no credential embedded', !script.includes(admin) && !script.includes(readAgent) && !script.includes(workAgent), 'checked');
  const tmp = path.join(os.tmpdir(), `automind-bridge-${Date.now()}.mjs`);
  fs.writeFileSync(tmp, script);
  const child = spawn(process.execPath, [tmp], {
    env: { ...process.env, AUTOMIND_MCP_URL: `${BASE}/api/mcp`, AUTOMIND_MCP_TOKEN: readAgent },
  });
  const lines = [];
  child.stdout.on('data', (d) => lines.push(...d.toString().split('\n').filter(Boolean)));
  const send = (o) => child.stdin.write(JSON.stringify(o) + '\n');
  send({ jsonrpc: '2.0', id: 1, method: 'initialize', params: { protocolVersion: '2025-03-26', capabilities: {}, clientInfo: { name: 'verify', version: '1' } } });
  await new Promise((r) => setTimeout(r, 1500));
  send({ jsonrpc: '2.0', method: 'notifications/initialized' });
  send({ jsonrpc: '2.0', id: 2, method: 'tools/list' });
  await new Promise((r) => setTimeout(r, 2000));
  child.kill();
  const parsed = lines.map((l) => {
    try {
      return JSON.parse(l);
    } catch {
      return null;
    }
  });
  const init = parsed.find((p) => p?.id === 1);
  const tools = parsed.find((p) => p?.id === 2);
  record('stdio bridge', 'initialize via bridge with agent token', Boolean(init?.result), init?.result?.serverInfo ?? init?.error);
  record('stdio bridge', 'tools/list via bridge', Array.isArray(tools?.result?.tools), tools?.result?.tools?.length ?? tools?.error);
}

// ---------------- 6. GitHub app import ----------------
{
  const first = await call('POST', '/api/os-apps/github-install', workAgent, { repo: 'octocat/Hello-World' });
  const app1 = first.json?.app;
  record('osAppsEngine', 'import repo (actual default branch recorded)', first.status === 200 && app1?.githubBranch === 'master', {
    status: first.status,
    branch: app1?.githubBranch,
    slug: app1?.slug,
    error: first.json?.error,
  });
  record('osAppsEngine', 'repo without web entry is a preview, not a functioning app', app1 && app1.entryType === 'github_repo_preview' && app1.functional === false && app1.mountedOnHome === false, {
    entryType: app1?.entryType,
    functional: app1?.functional,
    mountedOnHome: app1?.mountedOnHome,
  });
  record('osAppsEngine', 'slug includes owner (no cross-owner collision)', app1?.slug?.includes('octocat'), app1?.slug);

  if (app1) {
    await call('PUT', `/api/os-apps/${app1.id}/file`, workAgent, { relPath: 'LOCAL_EDIT.txt', content: 'my edit' });
  }
  const second = await call('POST', '/api/os-apps/github-install', workAgent, { repo: 'octocat/Hello-World', branch: 'test' });
  const app2 = second.json?.app;
  record('osAppsEngine', 'explicit branch actually cloned', second.status === 200 && app2?.githubBranch === 'test', {
    status: second.status,
    branch: app2?.githubBranch,
    error: second.json?.error,
  });
  if (app2) {
    const branchCheck = await call('POST', '/api/terminal/exec', null, { command: `git rev-parse --abbrev-ref HEAD`, cwd: app2.repoDir });
    const out = branchCheck.json?.result ?? branchCheck.json;
    record('osAppsEngine', 'checked-out branch on disk = test', out?.stdout?.trim() === 'test', out?.stdout?.trim() || out?.stderr);
    const prev = app2.previousRepoDir;
    const prevEdit = prev ? await call('GET', `/api/terminal/file?path=${encodeURIComponent(prev + '/LOCAL_EDIT.txt')}`, null) : null;
    record('osAppsEngine', 're-import keeps earlier clone with local edit', Boolean(prev) && prevEdit?.json?.content === 'my edit', prev);
  }
  const bad = await call('POST', '/api/os-apps/github-install', workAgent, { repo: 'octocat/Hello-World', branch: 'no-such-branch-xyz' });
  const after = await call('GET', '/api/os-apps', readAgent);
  const still = after.json?.apps?.find((a) => a.slug === app2?.slug);
  record('osAppsEngine', 'failed re-import leaves existing install intact', bad.status === 400 && still?.githubBranch === 'test', {
    status: bad.status,
    error: bad.json?.error?.slice(0, 160),
    stillBranch: still?.githubBranch,
  });
  if (app2) {
    const seen = await call('GET', `/api/terminal/file?path=${encodeURIComponent(app2.repoDir + '/README')}`, null);
    record('single workspace', 'GitHub-imported repo visible to primary terminal', seen.status === 200, seen.status);
    const files = await call('GET', `/api/os-apps/${app2.id}/files`, readAgent);
    record('osAppsEngine', 'file management lists repo files', files.status === 200 && files.json?.files?.length > 0, files.json?.files?.length);
  }
}

// ---------------- 5. GitHub sync ----------------
{
  const chk = await call('POST', '/api/github-sync/check', readAgent, {
    repo: 'justappgrabbin/officially-getting-there',
    branch: 'main',
    filePath: 'package.json',
  });
  const rateLimited = chk.status !== 200 && /rate limit/i.test(chk.json?.error || '');
  // Reaching GitHub is proven either by a real result or by GitHub's own rate-limit refusal; the latter is
  // recorded as NOT verified (a token is needed for a full read from a shared-IP sandbox).
  record('githubSync', 'check remote file returns real commit data', chk.status === 200 && Object.keys(chk.json || {}).length > 0, chk.json);
  record('githubSync', 'request reaches GitHub API (wiring)', chk.status === 200 || rateLimited, rateLimited ? 'GitHub unauthenticated rate limit (shared sandbox IP)' : chk.status);
  const pushNoTok = await call('POST', '/api/github-sync/push', workAgent, { repo: 'justappgrabbin/officially-getting-there' });
  record('githubSync', 'push without token refused (no silent write)', pushNoTok.status === 400, pushNoTok.json?.error);
  const pushRead = await call('POST', '/api/github-sync/push', readAgent, { repo: 'x/y', token: 'x' });
  record('githubSync', 'read agent cannot push -> 403', pushRead.status === 403, pushRead.status);
}

// ---------------- 7. AI routing ----------------
{
  const ai = await call('POST', '/api/ai-router/chat', workAgent, { provider: 'openai', model: 'gpt-x', prompt: 'ping' });
  record('aiRouter', 'routes to provider; without key fails cleanly (502, no crash)', ai.status === 502 && typeof ai.json?.error === 'string', ai.json?.error?.slice(0, 160));
  const aiRead = await call('POST', '/api/ai-router/chat', readAgent, { prompt: 'ping' });
  record('aiRouter', 'read agent cannot call AI -> 403', aiRead.status === 403, aiRead.status);
}

// ---------------- Primary computer still intact ----------------
{
  const health = await call('GET', '/api/health');
  record('primary', 'health', health.status === 200, health.json);
  const assembled = await call('GET', '/api/assembled');
  record('primary', 'assembled apps endpoint', assembled.status === 200, assembled.json?.apps?.length);
  const prims = await call('GET', '/api/primitives');
  record('primary', 'autoassembler routes', prims.status === 200, prims.json?.builtinCount);
  const settings = await call('GET', '/api/runtime/settings?userId=local-user');
  record('primary', 'host settings (resonance gating host)', settings.status === 200, settings.json?.settings?.activeInterfaceView ?? settings.status);
  const wasm = await fetch(BASE + '/v86/v86.wasm');
  record('HardwareVmTab', 'v86 wasm served', wasm.status === 200, `${wasm.status} ${wasm.headers.get('content-length')}`);
  const bios = await fetch(BASE + '/v86/seabios.bin');
  record('HardwareVmTab', 'BIOS served', bios.status === 200, bios.status);
}

// ---------------- No duplicate routes ----------------
{
  for (const dup of ['/api/linuxvm/status', '/api/linuxvm/file?path=/workspace/README.md']) {
    // No route handles it any more: an unauthenticated GET falls through to the app's HTML page.
    const r = await call('GET', dup, null);
    record('no duplicates', `removed duplicate route ${dup.split('?')[0]} is gone`, r.json === null && /<!doctype html/i.test(r.text), r.status);
  }
  await call('POST', '/api/terminal/file', null, { path: '/workspace/www/apps/verify-app/index.html', content: '<script>1</script>' });
  const appServe = await fetch(BASE + '/serve/apps/verify-app/index.html');
  record('single /serve', 'installed apps under /serve/apps run sandboxed scripts', (appServe.headers.get('content-security-policy') || '').includes('sandbox allow-scripts'), appServe.headers.get('content-security-policy'));
  const pageServe = await fetch(BASE + '/serve/verify.html');
  record('single /serve', 'other served pages keep strict no-script policy', (pageServe.headers.get('content-security-policy') || '').startsWith("default-src 'none'"), pageServe.headers.get('content-security-policy'));
}

const passed = results.filter((r) => r.ok).length;
console.log(JSON.stringify({ base: BASE, ranAt: new Date().toISOString(), passed, total: results.length, results }, null, 2));
