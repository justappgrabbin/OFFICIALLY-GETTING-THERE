// Verification for the delivery system. Usage: node server/delivery/verify-deliveries.mjs http://localhost:3311
const BASE = process.argv[2] || 'http://localhost:3000';
const results = [];
const rec = (check, ok, detail) => results.push({ check, ok: Boolean(ok), detail: detail ?? null });
async function call(method, url, token, body, extraHeaders = {}) {
  const res = await fetch(BASE + url, {
    method,
    headers: {
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...(body !== undefined ? { 'Content-Type': 'application/json' } : {}),
      ...extraHeaders,
    },
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });
  const text = await res.text();
  let json = null;
  try { json = JSON.parse(text); } catch { /* sse or html */ }
  return { status: res.status, json, text, headers: res.headers };
}
const host = new URL(BASE).host;
const admin = (await (await fetch(BASE + '/api/auth/studio-session', { method: 'POST', headers: { 'x-automind-studio': '1', Origin: BASE, Host: host } })).json()).token;
await call('POST', '/api/mcp/config', admin, { enabled: true });
const mk = async (name, scopes) => (await call('POST', '/api/mcp/agents', admin, { name, scopes, allowedWorkspaceIds: '*' })).json.token;
const writer = await mk('agent-chatgpt', ['read', 'write']);
const reader = await mk('agent-readonly', ['read']);

const appFiles = [
  { path: 'src/core/mesh.js', content: 'export function step(x){ return x*2; }\nexport function todo(){ /* TODO: implement */ }' },
  { path: 'src/screens/HomeScreen.tsx', content: "import React from 'react';\nexport default function HomeScreen(){ return <div>Home</div>; }" },
];

// 1. owner (local) drops unfinished work, personalized
const d1 = await call('POST', '/api/deliveries', null, { name: 'Focus Timer', files: appFiles, finished: false, personalize: true, note: 'helps me focus' });
const x1 = d1.json?.delivery;
rec('owner drop: unfinished + personalized is processed', d1.status === 200 && x1, x1?.steps?.map((s) => `${s.ok ? '✓' : '✗'}${s.step}`).join(' '));
rec('owner drop: addressed (who, for whom, what)', x1?.address?.startsWith('delivery://local-user/owner:local-user/focus-timer/'), x1?.address);
rec('owner drop: finished by ingestor', x1?.steps?.find((s) => s.step === 'finish')?.detail?.startsWith('ingestor'), x1?.steps?.find((s) => s.step === 'finish')?.detail);
rec('owner drop: personalized composition built', Boolean(x1?.personalization?.compositionId), x1?.personalization);
rec('owner drop: released automatically (no approval)', x1?.status === 'released', x1?.statusReason);
const html1 = x1?.assembledSlug ? await call('GET', `/api/assembled/${x1.assembledSlug}/html`) : null;
rec('released app opens', html1?.status === 200 && /<html/i.test(html1.text), html1?.status);
rec('app tailored to the recipient (resonance context + For you panel)', x1?.steps?.find((s) => s.step === 'tailor')?.detail?.startsWith('app tailored') && html1?.text?.includes('window.AUTOMIND_RESONANCE') && html1.text.includes('automind-for-you'), x1?.steps?.find((s) => s.step === 'tailor')?.detail);
rec('served app uses local runtimes (no unpkg / tailwind CDN)', html1 && !/unpkg\.com|cdn\.tailwindcss\.com/.test(html1.text) && html1.text.includes('/vendor/react.production.min.js'), (html1?.text.match(/src="[^"]*vendor[^"]*"/g) || []).slice(0, 3));
const vendor = await fetch(BASE + '/vendor/react.production.min.js');
rec('local React runtime served with CORS for sandboxed apps', vendor.status === 200 && vendor.headers.get('access-control-allow-origin') === '*', vendor.status);

// 2. agent drops finished app with a remote script -> held by safety
const d2 = await call('POST', '/api/deliveries', writer, {
  name: 'Sketchy Widget',
  finished: true,
  personalize: false,
  files: [{ path: 'index.html', content: '<html><body><script src="https://evil.example.com/x.js"></script></body></html>' }],
});
const x2 = d2.json?.delivery;
rec('agent drop: producer addressed as agent', x2?.producer?.address?.startsWith('agent://'), x2?.producer);
rec('agent drop with remote script is held, not released', x2?.status === 'held', x2?.statusReason);
const releaseByAgent = await call('POST', '/api/deliveries', writer, { kind: 'release', deliveryId: x2?.id });
rec('agent cannot release its own held delivery', releaseByAgent.status === 403, releaseByAgent.json?.error);
const releaseByOwner = await call('POST', '/api/deliveries', null, { kind: 'release', deliveryId: x2?.id });
rec('recipient can release a held delivery', releaseByOwner.json?.delivery?.status === 'released', releaseByOwner.json?.delivery?.statusReason);

// 3. read-only agent cannot drop
const d3 = await call('POST', '/api/deliveries', reader, { name: 'x', files: appFiles });
rec('read-only agent cannot drop off', d3.status === 403, d3.json?.error);

// 4. request -> agent sees it -> agent delivers against it
const r = await call('POST', '/api/deliveries', null, { kind: 'request', title: 'A breathing exercise app', description: 'short, calm' });
const reqId = r.json?.request?.id;
rec('person posts a request (addressed)', r.json?.request?.address?.startsWith('request://local-user/'), r.json?.request?.address);
const agentView = await call('GET', '/api/deliveries', writer);
rec('agent sees open request', agentView.json?.requests?.some((q) => q.id === reqId), agentView.json?.requests?.length);
const agentReq = await call('POST', '/api/deliveries', writer, { kind: 'request', title: 'nope' });
rec('agent cannot make requests on the person\'s behalf', agentReq.status === 403, agentReq.status);
const d4 = await call('POST', '/api/deliveries', writer, {
  name: 'Breathe',
  requestId: reqId,
  finished: true,
  personalize: true,
  files: [{ path: 'src/screens/BreatheScreen.tsx', content: "import React from 'react';\nexport default function BreatheScreen(){ return <div>Breathe in</div>; }" }],
});
const owner = await call('GET', '/api/deliveries');
const req = owner.json?.requests?.find((q) => q.id === reqId);
rec('agent delivery fulfils the request', d4.json?.delivery?.status === 'released' && req?.status === 'delivered' && req.deliveryIds.includes(d4.json.delivery.id), req);
rec('owner sees all deliveries for them', owner.json?.deliveries?.length >= 3, owner.json?.deliveries?.map((d) => `${d.name}:${d.status}`));
rec('agent sees only its own deliveries', agentView.json?.deliveries?.every((d) => d.producer.address.startsWith('agent://')), agentView.json?.deliveries?.length);

// 5. overseer lineage: re-drop same name by a different producer
const d5 = await call('POST', '/api/deliveries', writer, { name: 'Focus Timer', recipientUserId: 'local-user', files: appFiles, finished: true, personalize: false });
const x5 = d5.json?.delivery;
rec('overseer: re-drop links to parent (lineage)', x5?.review?.lineage?.parent && x5.review.lineage.depth >= 1, x5?.review?.lineage);
rec('overseer: notes different author', x5?.review?.warnings?.some((w) => /different author/i.test(w.message)), x5?.review?.warnings?.map((w) => w.message));

// 6. MCP: agents use the tools over the primary's /api/mcp
const mcpHeaders = { Accept: 'application/json, text/event-stream' };
const init = await call('POST', '/api/mcp', writer, { jsonrpc: '2.0', id: 1, method: 'initialize', params: { protocolVersion: '2025-03-26', capabilities: {}, clientInfo: { name: 'verify', version: '1' } } }, mcpHeaders);
const sid = init.headers.get('mcp-session-id');
const h2 = { ...mcpHeaders, ...(sid ? { 'Mcp-Session-Id': sid } : {}) };
await call('POST', '/api/mcp', writer, { jsonrpc: '2.0', method: 'notifications/initialized' }, h2);
const parse = (t) => { const line = t.split('\n').find((l) => l.startsWith('data:')); try { return JSON.parse(line ? line.slice(5) : t); } catch { return null; } };
const tl = parse((await call('POST', '/api/mcp', writer, { jsonrpc: '2.0', id: 2, method: 'tools/list' }, h2)).text);
const names = tl?.result?.tools?.map((t) => t.name) ?? [];
rec('MCP tools available to agents', names.includes('delivery_dropoff') && names.includes('delivery_requests'), names.filter((n) => n.startsWith('delivery')));
const tc = parse((await call('POST', '/api/mcp', writer, { jsonrpc: '2.0', id: 3, method: 'tools/call', params: { name: 'delivery_dropoff', arguments: { name: 'Via MCP', finished: true, personalize: false, files: [{ path: 'index.html', content: '<html><body><h1>hi</h1></body></html>' }] } } }, h2)).text);
const mcpDelivery = tc?.result?.content?.[0]?.text ? JSON.parse(tc.result.content[0].text).delivery : null;
rec('agent drops off over MCP and it is released', mcpDelivery?.status === 'released' && mcpDelivery.producer.address.startsWith('agent://'), mcpDelivery ? `${mcpDelivery.status} by ${mcpDelivery.producer.address}` : tc);

const passed = results.filter((x) => x.ok).length;
console.log(JSON.stringify({ base: BASE, ranAt: new Date().toISOString(), passed, total: results.length, results }, null, 2));
