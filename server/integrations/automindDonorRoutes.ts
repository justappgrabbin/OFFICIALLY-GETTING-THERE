// Integration of selected infrastructure from justappgrabbin/Automind- (see donor/automind/PROVENANCE.md).
// Route handler bodies follow the donor server.ts. Changes:
//  * paths are namespaced so nothing collides with the primary computer's existing routes
//  * auth uses the primary computer's model instead of the donor's single shared session token:
//      - individual agent bearer credentials with scoped permissions (Autoassembler workspaceStore), or
//      - the signed-in owner (verified Firebase ID token)
//    The administrator token is never returned or embedded anywhere by these routes.
import fs from 'node:fs';
import type express from 'express';
import { workspaceStore } from '../../autoassembler/server/workspaceStore.ts';
import type { AgentScope } from '../../autoassembler/src/types/automind.ts';
import { verifyFirebaseIdToken } from '../auth/firebaseTokenVerifier.ts';
import {
  deleteVmFile,
  executeVmCommand,
  exportPortableWorkspaceBundle,
  getVmQuota,
  importPortableWorkspaceBundle,
  initVmFilesystem,
  listServedPages,
  listVmTree,
  readGasRegistry,
  readGasStateSpace,
  readSelfUiConfig,
  readVmFile,
  resolveServedWebFile,
  saveSelfUiConfig,
  writeVmFile,
} from '../donor-automind/vmEngine.ts';
import {
  callExternalMcpTool,
  connectExternalMcpServer,
  createStarterLocalMcpServer,
  deleteExternalMcpServer,
  listExternalMcpServers,
  type ExternalMcpMode,
} from '../donor-automind/mcpClientManager.ts';
import { buildStdioBridgeScript } from '../donor-automind/stdioBridge.ts';
import { aiEditSelfUi, callOutboundAi, runAutoMindWorkflow } from '../donor-automind/aiRouter.ts';
import { checkGitHubUpdates, pullSelfUiFromGitHub, pushSelfUiToGitHub } from '../donor-automind/githubSync.ts';
import {
  commitGitHubAppFile,
  installCatalogApp,
  installGitHubApp,
  listCatalogApps,
  listGitHubAppFiles,
  listInstalledOsApps,
  readInstalledAppFile,
  saveInstalledAppFile,
  toggleAppHomeMount,
  uninstallOsApp,
} from '../donor-automind/osAppsEngine.ts';
import type { AiProviderId } from '../../src/types/linuxvm.ts';

export interface IntegrationPrincipal {
  kind: 'agent' | 'owner';
  id: string;
  scopes: AgentScope[] | 'all';
}

type Req = express.Request & { integrationPrincipal?: IntegrationPrincipal };

/** Agent credential with the required scope, or the verified owner. */
export function requireIntegrationAuth(scope: AgentScope): express.RequestHandler {
  return async (req, res, next) => {
    const header = req.headers.authorization;
    if (!header || !header.startsWith('Bearer ')) {
      res.status(401).json({ error: 'Authentication required (agent token or signed-in owner).' });
      return;
    }
    try {
      const agent = workspaceStore.authenticateBearer(header);
      workspaceStore.assertScope(agent, scope);
      (req as Req).integrationPrincipal = { kind: 'agent', id: agent.id, scopes: agent.scopes };
      next();
      return;
    } catch (agentErr) {
      const name = agentErr instanceof Error ? agentErr.name : '';
      if (name === 'ForbiddenError') {
        res.status(403).json({ error: agentErr instanceof Error ? agentErr.message : 'Forbidden' });
        return;
      }
    }
    try {
      const identity = await verifyFirebaseIdToken(header.slice('Bearer '.length).trim());
      (req as Req).integrationPrincipal = { kind: 'owner', id: identity.uid, scopes: 'all' };
      next();
    } catch {
      res.status(401).json({ error: 'Invalid agent token or owner identity.' });
    }
  };
}

const SERVE_MIME_TYPES: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.htm': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.mjs': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.txt': 'text/plain; charset=utf-8',
  '.md': 'text/markdown; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.xml': 'application/xml; charset=utf-8',
  '.csv': 'text/csv; charset=utf-8',
};

const errMsg = (err: unknown) => (err instanceof Error ? err.message : String(err));

export function registerAutomindDonorRoutes(app: express.Express): void {
  initVmFilesystem();

  // ---- Live web root for installed VM apps (donor /serve, sandboxed) ----
  app.get(['/serve', '/serve/*'], (req, res) => {
    try {
      const relPath = req.path.replace(/^\/serve\/?/, '') || 'index.html';
      const resolved = resolveServedWebFile(relPath);
      if (!resolved) {
        res.status(404).type('text/plain').send(`LinuxVM /serve: file not found (${relPath})`);
        return;
      }
      const mime = SERVE_MIME_TYPES[resolved.ext] || 'application/octet-stream';
      res.setHeader('Content-Type', mime);
      res.setHeader('X-Content-Type-Options', 'nosniff');
      if (resolved.ext === '.html' || resolved.ext === '.htm' || resolved.ext === '.svg') {
        res.setHeader('Content-Security-Policy', "sandbox allow-scripts; default-src 'self' 'unsafe-inline' data:;");
      }
      res.send(fs.readFileSync(resolved.hostPath));
    } catch {
      res.status(400).type('text/plain').send('Invalid /serve path.');
    }
  });

  // ---- 4. Portable workspace (vmEngine) — /api/linuxvm/* ----
  app.get('/api/linuxvm/status', requireIntegrationAuth('read'), (_req, res) => {
    res.json({
      quota: getVmQuota(),
      tree: listVmTree('/', 4),
      selfUi: readSelfUiConfig(),
      gasRegistry: readGasRegistry(),
      gasStateSpace: readGasStateSpace(),
      servedPages: listServedPages(),
    });
  });

  app.get('/api/linuxvm/export', requireIntegrationAuth('read'), (_req, res) => {
    res.json(exportPortableWorkspaceBundle());
  });

  app.post('/api/linuxvm/import', requireIntegrationAuth('write'), (req, res) => {
    try {
      const result = importPortableWorkspaceBundle(req.body);
      res.json({ ...result, tree: listVmTree('/', 4), gasStateSpace: readGasStateSpace(), servedPages: listServedPages() });
    } catch (err) {
      res.status(400).json({ error: errMsg(err) });
    }
  });

  app.get('/api/linuxvm/file', requireIntegrationAuth('read'), (req, res) => {
    try {
      const filePath = typeof req.query.path === 'string' ? req.query.path : '';
      if (!filePath) {
        res.status(400).json({ error: 'Missing path query parameter.' });
        return;
      }
      res.json(readVmFile(filePath));
    } catch (err) {
      res.status(400).json({ error: errMsg(err) });
    }
  });

  app.put('/api/linuxvm/file', requireIntegrationAuth('write'), (req, res) => {
    try {
      const { path: filePath, content } = req.body as { path?: string; content?: string };
      if (typeof filePath !== 'string' || typeof content !== 'string') {
        res.status(400).json({ error: 'Both path and content strings are required.' });
        return;
      }
      if (filePath === '/workspace/self_ui.json') {
        const saved = saveSelfUiConfig(JSON.parse(content), 'user');
        res.json({ path: filePath, quota: getVmQuota(), selfUi: saved });
        return;
      }
      res.json(writeVmFile(filePath, content, 'user'));
    } catch (err) {
      res.status(400).json({ error: errMsg(err) });
    }
  });

  app.delete('/api/linuxvm/file', requireIntegrationAuth('write'), (req, res) => {
    try {
      const filePath = typeof req.query.path === 'string' ? req.query.path : '';
      if (!filePath) {
        res.status(400).json({ error: 'Missing path query parameter.' });
        return;
      }
      res.json(deleteVmFile(filePath));
    } catch (err) {
      res.status(400).json({ error: errMsg(err) });
    }
  });

  app.post('/api/linuxvm/exec', requireIntegrationAuth('execute'), async (req, res) => {
    try {
      const { command, cwd } = req.body as { command?: string; cwd?: string };
      if (typeof command !== 'string') {
        res.status(400).json({ error: 'Command string is required.' });
        return;
      }
      res.json(await executeVmCommand(command, typeof cwd === 'string' ? cwd : '/workspace'));
    } catch (err) {
      res.status(400).json({ error: errMsg(err) });
    }
  });

  // ---- 1. External MCP connections (mcpClientManager) — /api/mcp-clients/* ----
  app.get('/api/mcp-clients', requireIntegrationAuth('read'), (_req, res) => {
    res.json({ servers: listExternalMcpServers() });
  });

  // Connecting launches local processes (local_stdio) or opens outbound links: administrator scope.
  app.post('/api/mcp-clients/connect', requireIntegrationAuth('admin'), async (req, res) => {
    try {
      const { id, name, mode, url, command, args, authToken } = req.body as {
        id?: string;
        name?: string;
        mode?: ExternalMcpMode;
        url?: string;
        command?: string;
        args?: string[];
        authToken?: string;
      };
      if (!name || !mode) {
        res.status(400).json({ error: 'Server name and mode (remote_http | local_http | local_stdio) are required.' });
        return;
      }
      const server = await connectExternalMcpServer({ id, name, mode, url, command, args, authToken });
      res.json({ server, servers: listExternalMcpServers() });
    } catch (err) {
      res.status(400).json({ error: errMsg(err) });
    }
  });

  app.post('/api/mcp-clients/starter-local', requireIntegrationAuth('admin'), async (_req, res) => {
    try {
      const server = await createStarterLocalMcpServer();
      res.json({ server, servers: listExternalMcpServers(), quota: getVmQuota() });
    } catch (err) {
      res.status(400).json({ error: errMsg(err) });
    }
  });

  app.post('/api/mcp-clients/:id/call', requireIntegrationAuth('execute'), async (req, res) => {
    try {
      const { toolName, arguments: toolArgs } = req.body as { toolName?: string; arguments?: Record<string, unknown> };
      if (!toolName) {
        res.status(400).json({ error: 'toolName is required.' });
        return;
      }
      const result = await callExternalMcpTool({ serverId: req.params.id, toolName, arguments: toolArgs || {} });
      res.json({ result });
    } catch (err) {
      res.status(400).json({ error: errMsg(err) });
    }
  });

  app.delete('/api/mcp-clients/:id', requireIntegrationAuth('admin'), (req, res) => {
    deleteExternalMcpServer(req.params.id);
    res.json({ servers: listExternalMcpServers() });
  });

  // ---- 3. Stdio bridge for the primary's authenticated MCP endpoint (/api/mcp) ----
  const bridgeUrl = (req: express.Request, target: string) => {
    const port = Number(process.env.PORT ?? 3000);
    const rawBase = process.env.APP_URL || `${req.protocol}://${req.get('host')}`;
    return target === 'local' ? `http://localhost:${port}/api/mcp` : `${rawBase.replace(/\/+$/, '')}/api/mcp`;
  };

  app.get('/api/mcp-bridge/stdio', requireIntegrationAuth('read'), (req, res) => {
    const target = req.query.target === 'local' ? 'local' : 'remote';
    res.setHeader('Content-Type', 'text/javascript; charset=utf-8');
    res.setHeader('Content-Disposition', 'attachment; filename="automind-mcp-stdio.mjs"');
    res.send(buildStdioBridgeScript(bridgeUrl(req, target)));
  });

  app.post('/api/mcp-bridge/stdio/write-workspace', requireIntegrationAuth('write'), (req, res) => {
    try {
      const target = (req.body as { target?: string })?.target === 'local' ? 'local' : 'remote';
      const written = writeVmFile('/workspace/mcp/automind-mcp-stdio.mjs', buildStdioBridgeScript(bridgeUrl(req, target)), 'system');
      res.json({ path: written.path, quota: getVmQuota() });
    } catch (err) {
      res.status(400).json({ error: errMsg(err) });
    }
  });

  // ---- 7. External AI provider routing (aiRouter) — /api/ai-router/* ----
  app.post('/api/ai-router/chat', requireIntegrationAuth('execute'), async (req, res) => {
    try {
      const { provider, model, prompt, systemInstruction, userApiKey } = req.body as {
        provider?: AiProviderId;
        model?: string;
        prompt?: string;
        systemInstruction?: string;
        userApiKey?: string;
      };
      if (!prompt || typeof prompt !== 'string') {
        res.status(400).json({ error: 'Prompt string is required.' });
        return;
      }
      const reply = await callOutboundAi({
        provider: provider || 'gemini',
        model: model || 'gemini-4-hydrogen',
        systemInstruction: systemInstruction || 'You are a concise systems engineer assisting inside the LinuxVM workspace.',
        prompt,
        userApiKey,
      });
      res.json({ reply });
    } catch (err) {
      res.status(502).json({ error: errMsg(err) });
    }
  });

  app.post('/api/ai-router/edit-ui', requireIntegrationAuth('execute'), async (req, res) => {
    try {
      const { instruction, provider, model, userApiKey } = req.body as {
        instruction?: string;
        provider?: AiProviderId;
        model?: string;
        userApiKey?: string;
      };
      if (!instruction || typeof instruction !== 'string') {
        res.status(400).json({ error: 'Edit instruction is required.' });
        return;
      }
      const result = await aiEditSelfUi({ instruction, provider: provider || 'gemini', model: model || 'gemini-4-hydrogen', userApiKey });
      res.json({ ...result, quota: getVmQuota() });
    } catch (err) {
      res.status(502).json({ error: errMsg(err) });
    }
  });

  app.post('/api/ai-router/automind/run', requireIntegrationAuth('execute'), async (req, res) => {
    try {
      const { goal, provider, model, userApiKey } = req.body as {
        goal?: string;
        provider?: AiProviderId;
        model?: string;
        userApiKey?: string;
      };
      if (!goal || typeof goal !== 'string') {
        res.status(400).json({ error: 'Goal string is required for AutoMind run.' });
        return;
      }
      const run = await runAutoMindWorkflow({ goal, provider: provider || 'gemini', model: model || 'gemini-4-hydrogen', userApiKey });
      res.json({ run, quota: getVmQuota(), tree: listVmTree('/', 4) });
    } catch (err) {
      res.status(502).json({ error: errMsg(err) });
    }
  });

  // ---- 5. GitHub synchronization (githubSync) — /api/github-sync/* ----
  app.post('/api/github-sync/check', requireIntegrationAuth('read'), async (req, res) => {
    try {
      const { repo, branch, filePath, token, lastSyncedSha } = req.body as {
        repo?: string;
        branch?: string;
        filePath?: string;
        token?: string;
        lastSyncedSha?: string | null;
      };
      res.json(
        await checkGitHubUpdates({ repo: repo || '', branch: branch || 'main', filePath: filePath || 'self_ui.json', token, lastSyncedSha })
      );
    } catch (err) {
      res.status(400).json({ error: errMsg(err) });
    }
  });

  app.post('/api/github-sync/push', requireIntegrationAuth('write'), async (req, res) => {
    try {
      const { repo, branch, filePath, token, commitMessage, includeGasConfig } = req.body as {
        repo?: string;
        branch?: string;
        filePath?: string;
        token?: string;
        commitMessage?: string;
        includeGasConfig?: boolean;
      };
      res.json(
        await pushSelfUiToGitHub({
          repo: repo || '',
          branch: branch || 'main',
          filePath: filePath || 'self_ui.json',
          token: token || '',
          commitMessage,
          includeGasConfig: Boolean(includeGasConfig),
        })
      );
    } catch (err) {
      res.status(400).json({ error: errMsg(err) });
    }
  });

  app.post('/api/github-sync/pull', requireIntegrationAuth('write'), async (req, res) => {
    try {
      const { repo, branch, filePath, token } = req.body as { repo?: string; branch?: string; filePath?: string; token?: string };
      const result = await pullSelfUiFromGitHub({ repo: repo || '', branch: branch || 'main', filePath: filePath || 'self_ui.json', token });
      res.json({ ...result, quota: getVmQuota() });
    } catch (err) {
      res.status(400).json({ error: errMsg(err) });
    }
  });

  // ---- 6. GitHub app importing & file management (osAppsEngine) — /api/os-apps/* ----
  app.get('/api/os-apps', requireIntegrationAuth('read'), (_req, res) => {
    res.json({ apps: listInstalledOsApps(), catalog: listCatalogApps(), quota: getVmQuota() });
  });

  app.get('/api/os-apps/catalog', requireIntegrationAuth('read'), (_req, res) => {
    res.json({ catalog: listCatalogApps() });
  });

  app.post('/api/os-apps/install', requireIntegrationAuth('write'), (req, res) => {
    try {
      const { slug } = req.body as { slug?: string };
      if (!slug || typeof slug !== 'string') {
        res.status(400).json({ error: 'Catalog app slug is required.' });
        return;
      }
      res.json({ ...installCatalogApp(slug), quota: getVmQuota(), tree: listVmTree('/', 4) });
    } catch (err) {
      res.status(400).json({ error: errMsg(err) });
    }
  });

  app.post('/api/os-apps/toggle-mount', requireIntegrationAuth('write'), (req, res) => {
    try {
      const { appId, mountedOnHome } = req.body as { appId?: string; mountedOnHome?: boolean };
      if (!appId) {
        res.status(400).json({ error: 'appId is required.' });
        return;
      }
      res.json(toggleAppHomeMount(appId, Boolean(mountedOnHome)));
    } catch (err) {
      res.status(400).json({ error: errMsg(err) });
    }
  });

  app.delete('/api/os-apps/:appId', requireIntegrationAuth('write'), (req, res) => {
    try {
      res.json({ ...uninstallOsApp(req.params.appId), quota: getVmQuota(), tree: listVmTree('/', 4) });
    } catch (err) {
      res.status(400).json({ error: errMsg(err) });
    }
  });

  app.post('/api/os-apps/github-install', requireIntegrationAuth('write'), async (req, res) => {
    try {
      const { repo, branch, token } = req.body as { repo?: string; branch?: string; token?: string };
      if (!repo || typeof repo !== 'string') {
        res.status(400).json({ error: 'GitHub repo (owner/repo) is required.' });
        return;
      }
      const result = await installGitHubApp({ repo, branch, token });
      res.json({ ...result, quota: getVmQuota(), tree: listVmTree('/', 4) });
    } catch (err) {
      res.status(400).json({ error: errMsg(err) });
    }
  });

  app.get('/api/os-apps/:appId/files', requireIntegrationAuth('read'), (req, res) => {
    try {
      res.json(listGitHubAppFiles(req.params.appId));
    } catch (err) {
      res.status(400).json({ error: errMsg(err) });
    }
  });

  app.get('/api/os-apps/:appId/file', requireIntegrationAuth('read'), (req, res) => {
    try {
      const relPath = typeof req.query.path === 'string' ? req.query.path : '';
      if (!relPath) {
        res.status(400).json({ error: 'Missing path query parameter.' });
        return;
      }
      res.json(readInstalledAppFile(req.params.appId, relPath));
    } catch (err) {
      res.status(400).json({ error: errMsg(err) });
    }
  });

  app.put('/api/os-apps/:appId/file', requireIntegrationAuth('write'), (req, res) => {
    try {
      const { relPath, content } = req.body as { relPath?: string; content?: string };
      if (!relPath || typeof content !== 'string') {
        res.status(400).json({ error: 'relPath and content are required.' });
        return;
      }
      res.json({ ...saveInstalledAppFile(req.params.appId, relPath, content), apps: listInstalledOsApps() });
    } catch (err) {
      res.status(400).json({ error: errMsg(err) });
    }
  });

  app.post('/api/os-apps/:appId/github-commit', requireIntegrationAuth('write'), async (req, res) => {
    try {
      const { relPath, content, commitMessage, token } = req.body as {
        relPath?: string;
        content?: string;
        commitMessage?: string;
        token?: string;
      };
      if (!relPath || typeof content !== 'string' || !token) {
        res.status(400).json({ error: 'relPath, content, and GitHub PAT token are required.' });
        return;
      }
      res.json(
        await commitGitHubAppFile({
          appId: req.params.appId,
          relPath,
          content,
          commitMessage: commitMessage || `Update ${relPath} from LinuxVM`,
          token,
        })
      );
    } catch (err) {
      res.status(400).json({ error: errMsg(err) });
    }
  });
}
