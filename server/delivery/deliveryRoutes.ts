// The two delivery routes + the MCP tools that let agents (ChatGPT, Claude, …) take part.
//   GET  /api/deliveries  — what this person (or this agent) can see: deliveries + requests
//   POST /api/deliveries  — drop off work, make a request, or (recipient only) release / reject
// Callers are always addressed:
//   * an agent with its own credential (Settings / MCP agents), scope "write" to drop, "read" to look
//   * the signed-in owner (verified Firebase ID token)
//   * the local owner when the host runs without sign-in (same rule as the rest of the host)
import type express from 'express';
import { z } from 'zod';
import { workspaceStore } from '../../autoassembler/server/workspaceStore.ts';
import { registerMcpToolExtension } from '../../autoassembler/server/mcpServer.ts';
import { verifyFirebaseIdToken } from '../auth/firebaseTokenVerifier.ts';
import type { DeliveryEngine, DeliveryProducer } from './deliveryEngine.ts';

const LOCAL_OWNER = 'local-user';

type Caller =
  | { kind: 'agent'; producer: DeliveryProducer; canWrite: boolean }
  | { kind: 'owner'; userId: string; producer: DeliveryProducer };

async function resolveCaller(req: express.Request): Promise<Caller> {
  const header = req.headers.authorization;
  if (header && header.startsWith('Bearer ')) {
    try {
      const agent = workspaceStore.authenticateBearer(header);
      const canWrite = agent.scopes.includes('admin') || agent.scopes.includes('write');
      if (!canWrite && !agent.scopes.includes('read')) throw Object.assign(new Error('Agent has no read or write scope.'), { status: 403 });
      return {
        kind: 'agent',
        canWrite,
        producer: { kind: 'agent', id: agent.id, name: agent.name, address: `agent://${agent.id}` },
      };
    } catch (agentErr) {
      if ((agentErr as { status?: number }).status === 403) throw agentErr;
      const identity = await verifyFirebaseIdToken(header.slice('Bearer '.length).trim()).catch(() => null);
      if (!identity) throw Object.assign(new Error('Unknown agent token or owner identity.'), { status: 401 });
      return {
        kind: 'owner',
        userId: identity.uid,
        producer: { kind: 'owner', id: identity.uid, name: identity.name ?? undefined, address: `person://${identity.uid}` },
      };
    }
  }
  return {
    kind: 'owner',
    userId: LOCAL_OWNER,
    producer: { kind: 'owner', id: LOCAL_OWNER, address: `person://${LOCAL_OWNER}` },
  };
}

const fileSchema = z.object({ path: z.string().min(1).max(400), content: z.string().max(5_000_000) });

export function registerDeliveryRoutes(app: express.Express, engine: DeliveryEngine): void {
  app.get('/api/deliveries', async (req, res) => {
    try {
      const caller = await resolveCaller(req);
      if (caller.kind === 'owner') {
        res.json({
          viewer: caller.producer,
          deliveries: engine.listDeliveries({ recipientUserId: caller.userId }),
          requests: engine.listRequests({ recipientUserId: caller.userId }),
        });
      } else {
        // agents see what they dropped and the open requests they can work on
        res.json({
          viewer: caller.producer,
          deliveries: engine.listDeliveries({ producerAddress: caller.producer.address }),
          requests: engine.listRequests({ openOnly: true }),
        });
      }
    } catch (err) {
      res.status((err as { status?: number }).status ?? 400).json({ error: err instanceof Error ? err.message : String(err) });
    }
  });

  app.post('/api/deliveries', async (req, res) => {
    try {
      const caller = await resolveCaller(req);
      const body = (req.body ?? {}) as Record<string, unknown>;
      const kind = String(body.kind ?? 'dropoff');

      if (kind === 'request') {
        if (caller.kind !== 'owner') {
          res.status(403).json({ error: 'Only the person can make a request for themselves.' });
          return;
        }
        const title = String(body.title ?? '').trim();
        if (!title) {
          res.status(400).json({ error: 'title is required' });
          return;
        }
        res.json({ request: engine.createRequest({ recipientUserId: caller.userId, title, description: String(body.description ?? '') }) });
        return;
      }

      if (kind === 'release' || kind === 'reject') {
        if (caller.kind !== 'owner') {
          res.status(403).json({ error: 'Only the recipient can release or reject a delivery.' });
          return;
        }
        res.json({ delivery: engine.decide(String(body.deliveryId ?? ''), caller.userId, kind) });
        return;
      }

      // drop-off
      if (caller.kind === 'agent' && !caller.canWrite) {
        res.status(403).json({ error: 'This agent credential cannot drop off work (needs "write").' });
        return;
      }
      const files = z.array(fileSchema).min(1).max(500).safeParse(body.files);
      if (!files.success) {
        res.status(400).json({ error: 'files: a non-empty array of { path, content } is required' });
        return;
      }
      const recipientUserId =
        caller.kind === 'owner' ? caller.userId : String(body.recipientUserId ?? LOCAL_OWNER).slice(0, 120);
      const delivery = await engine.drop({
        producer: caller.producer,
        recipientUserId,
        name: String(body.name ?? 'Delivery'),
        note: typeof body.note === 'string' ? body.note : undefined,
        files: files.data,
        settings: {
          finished: body.finished === true,
          personalize: body.personalize !== false,
        },
        requestId: typeof body.requestId === 'string' ? body.requestId : undefined,
      });
      res.json({ delivery });
    } catch (err) {
      res.status((err as { status?: number }).status ?? 400).json({ error: err instanceof Error ? err.message : String(err) });
    }
  });

  // Agents connected over MCP (the MCP Studio idea): see open requests, drop off work.
  registerMcpToolExtension((server, ctx) => {
    const producer: DeliveryProducer = { kind: 'agent', id: ctx.agent.id, name: ctx.agent.name, address: `agent://${ctx.agent.id}` };
    const canWrite = ctx.agent.scopes.includes('admin') || ctx.agent.scopes.includes('write');

    server.registerTool(
      'delivery_requests',
      {
        description:
          'List open requests people have made, so you can start working on them proactively, and the deliveries you have already dropped off with their release status.',
        inputSchema: {},
      },
      async () => {
        ctx.countCall();
        try {
          return ctx.ok({
            openRequests: engine.listRequests({ openOnly: true }),
            yourDeliveries: engine.listDeliveries({ producerAddress: producer.address }),
          });
        } catch (err) {
          return ctx.fail(err);
        }
      }
    );

    server.registerTool(
      'delivery_dropoff',
      {
        description:
          'Drop off work for a person. Say whether it is finished (unfinished work is completed by the system) and whether to personalize it to the person. It is assembled, checked by the overseer and released automatically when safe.',
        inputSchema: {
          name: z.string().min(1).max(100),
          files: z.array(fileSchema).min(1).max(200),
          finished: z.boolean().default(false),
          personalize: z.boolean().default(true),
          recipientUserId: z.string().max(120).optional(),
          requestId: z.string().max(60).optional(),
          note: z.string().max(2000).optional(),
        },
      },
      async (args) => {
        ctx.countCall();
        try {
          if (!canWrite) throw new Error('This agent credential cannot drop off work (needs "write").');
          const delivery = await engine.drop({
            producer,
            recipientUserId: args.recipientUserId ?? LOCAL_OWNER,
            name: args.name,
            note: args.note,
            files: args.files,
            settings: { finished: args.finished, personalize: args.personalize },
            requestId: args.requestId,
          });
          return ctx.ok({ delivery });
        } catch (err) {
          return ctx.fail(err);
        }
      }
    );
  });
}
