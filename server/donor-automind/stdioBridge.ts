// buildStdioBridgeScript ported from justappgrabbin/Automind- server/mcpServer.ts (see donor/automind).
// Adapted to the primary computer's authenticated MCP endpoint (/api/mcp, individual agent bearer tokens).
// The generated script never contains a token: the user supplies their own agent token via env.
export function buildStdioBridgeScript(defaultEndpointUrl: string): string {
  return `#!/usr/bin/env node
/**
 * AutoMind Local Stdio-to-HTTP MCP Bridge (adapted from Automind- LinuxVM bridge)
 * Zero-dependency Node.js 18+ script for Claude Desktop, Cursor, Windsurf & local MCP clients.
 *
 * Usage:
 *   AUTOMIND_MCP_URL="${defaultEndpointUrl}" \\
 *   AUTOMIND_MCP_TOKEN="<YOUR_AGENT_TOKEN>" \\
 *   node automind-mcp-stdio.mjs
 *
 * Use an individual agent token (Settings / MCP agents). Never paste the administrator token here.
 */

import readline from 'node:readline';

const ENDPOINT = process.env.AUTOMIND_MCP_URL || process.env.LINUXVM_MCP_URL || ${JSON.stringify(defaultEndpointUrl)};
const TOKEN = process.env.AUTOMIND_MCP_TOKEN || process.env.LINUXVM_MCP_TOKEN || '';

if (!TOKEN) {
  process.stderr.write('[automind-mcp] Warning: AUTOMIND_MCP_TOKEN is empty. Set it in your MCP client env.\\n');
}

let sessionId = null;

const rl = readline.createInterface({
  input: process.stdin,
  crlfDelay: Infinity,
});

rl.on('line', async (line) => {
  const trimmed = line.trim();
  if (!trimmed) return;
  let parsed;
  try {
    parsed = JSON.parse(trimmed);
  } catch {
    return;
  }

  try {
    const headers = {
      'Content-Type': 'application/json',
      'Accept': 'application/json, text/event-stream',
    };
    if (TOKEN) headers['Authorization'] = \`Bearer \${TOKEN}\`;
    if (sessionId) headers['Mcp-Session-Id'] = sessionId;

    const res = await fetch(ENDPOINT, {
      method: 'POST',
      headers,
      body: JSON.stringify(parsed),
    });

    const sid = res.headers.get('mcp-session-id');
    if (sid) sessionId = sid;

    if (res.status === 202) return;

    const text = await res.text();
    if (!text.trim()) return;

    // Handle SSE or JSON responses cleanly
    const ct = res.headers.get('content-type') || '';
    if (ct.includes('text/event-stream')) {
      for (const chunk of text.split('\\n')) {
        if (chunk.startsWith('data:')) {
          const dataStr = chunk.slice(5).trim();
          if (dataStr) process.stdout.write(dataStr + '\\n');
        }
      }
    } else {
      process.stdout.write(text.trim() + '\\n');
    }
  } catch (err) {
    if (parsed && parsed.id !== undefined) {
      const errResp = {
        jsonrpc: '2.0',
        id: parsed.id,
        error: {
          code: -32000,
          message: err instanceof Error ? err.message : String(err),
        },
      };
      process.stdout.write(JSON.stringify(errResp) + '\\n');
    }
  }
});
`;
}
