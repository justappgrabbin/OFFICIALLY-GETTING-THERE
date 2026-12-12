import crypto from 'node:crypto';
import fs from 'node:fs';
import { RUNTIME_ROOT, atomicWriteFile, resolveConfinedPath } from '../symbolic/storage.ts';
import type { ProjectIngestor } from '../symbolic/ingestor.ts';
import type { PersonalizedConstructor } from '../symbolic/personalizedConstructor.ts';
import type { AssembledAppStore } from '../symbolic/assembledApps.ts';
import type { ResonanceNetworkStore } from '../resonance-network/nodeRuntimeBridge.ts';
import { review, type Glyph, type Review } from '../foundry/overseer.ts';
import { checkCodeSafety } from './codeSafety.ts';
import { buildResonanceContext, tailorHtml } from './resonanceTailoring.ts';

/**
 * Drop-off → deliver pipeline.
 *
 * Anyone with an address in the system (the owner, or an agent holding a credential) can drop work
 * for a person. The system then, with no human approval step:
 *   1. addresses the drop (who sent it, for whom, what it is),
 *   2. finishes it if marked unfinished (existing ProjectIngestor completion),
 *   3. assembles it into a runnable app (ported Autoassembler pipeline, versioned),
 *   4. personalizes it for the recipient if asked (existing PersonalizedConstructor, recipient's
 *      resonance profile + live transit),
 *   5. runs the Foundry overseer (lineage + anomaly warnings) plus code-safety checks,
 *   6. releases it to the recipient automatically when nothing blocks it; otherwise holds it with
 *      the reasons, and the producer's address is on record either way.
 *
 * Requests (the MCP Studio idea): the person states what they want; agents see open requests and
 * can start work proactively, dropping deliveries that reference the request.
 */

export type ProducerKind = 'owner' | 'agent';

export interface DeliveryProducer {
  kind: ProducerKind;
  id: string;
  name?: string;
  address: string;
}

export interface DeliverySettings {
  finished: boolean;
  personalize: boolean;
}

export type DeliveryStatus = 'released' | 'held' | 'rejected' | 'failed';

export interface DeliveryRecord {
  id: string;
  address: string;
  name: string;
  note?: string;
  recipientUserId: string;
  producer: DeliveryProducer;
  settings: DeliverySettings;
  requestId?: string;
  status: DeliveryStatus;
  statusReason: string;
  steps: Array<{ step: string; ok: boolean; detail: string }>;
  ingestedProjectId?: string;
  ingestedAddress?: string;
  assembledSlug?: string;
  assembledVersion?: number;
  personalization?: {
    compositionId: string;
    slug: string;
    dimension: string;
    contextKind: string;
    profileName: string | null;
  } | null;
  review?: Review;
  safety?: ReturnType<typeof checkCodeSafety>;
  glyphId?: string;
  createdAt: string;
  updatedAt: string;
}

export interface DeliveryRequest {
  id: string;
  address: string;
  recipientUserId: string;
  title: string;
  description: string;
  status: 'open' | 'delivered' | 'closed';
  deliveryIds: string[];
  createdAt: string;
  updatedAt: string;
}

interface DeliveryState {
  deliveries: DeliveryRecord[];
  requests: DeliveryRequest[];
  glyphs: Glyph[];
}

const DELIVERY_DIR = resolveConfinedPath(RUNTIME_ROOT, 'deliveries');
const STATE_FILE = resolveConfinedPath(DELIVERY_DIR, '_state.json');

const sha = (s: string) => crypto.createHash('sha256').update(s).digest('hex');
const shortId = (prefix: string) => `${prefix}-${crypto.randomBytes(5).toString('hex')}`;
const slugPart = (s: string) =>
  s
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 40) || 'item';

export class DeliveryEngine {
  private state: DeliveryState = { deliveries: [], requests: [], glyphs: [] };

  constructor(
    private deps: {
      ingestor: ProjectIngestor;
      personalizedConstructor: PersonalizedConstructor;
      assembledApps: AssembledAppStore;
      rnStore: ResonanceNetworkStore;
    }
  ) {
    if (fs.existsSync(STATE_FILE)) {
      try {
        const parsed = JSON.parse(fs.readFileSync(STATE_FILE, 'utf8')) as Partial<DeliveryState>;
        this.state = {
          deliveries: parsed.deliveries ?? [],
          requests: parsed.requests ?? [],
          glyphs: parsed.glyphs ?? [],
        };
      } catch {
        // keep empty state; file on disk is left untouched
      }
    }
  }

  private persist(): void {
    atomicWriteFile(STATE_FILE, JSON.stringify(this.state, null, 2));
  }

  private getGlyph = (id: string): Glyph | null => this.state.glyphs.find((g) => g.id === id) ?? null;

  // ---------------------------------------------------------------- requests
  createRequest(input: { recipientUserId: string; title: string; description?: string }): DeliveryRequest {
    const id = shortId('req');
    const now = new Date().toISOString();
    const request: DeliveryRequest = {
      id,
      address: `request://${input.recipientUserId}/${slugPart(input.title)}/${id}`,
      recipientUserId: input.recipientUserId,
      title: input.title.trim().slice(0, 140),
      description: (input.description ?? '').trim().slice(0, 4000),
      status: 'open',
      deliveryIds: [],
      createdAt: now,
      updatedAt: now,
    };
    this.state.requests.unshift(request);
    this.persist();
    return request;
  }

  listRequests(filter: { recipientUserId?: string; openOnly?: boolean } = {}): DeliveryRequest[] {
    return this.state.requests.filter(
      (r) =>
        (!filter.recipientUserId || r.recipientUserId === filter.recipientUserId) &&
        (!filter.openOnly || r.status === 'open')
    );
  }

  // ---------------------------------------------------------------- deliveries
  listDeliveries(filter: { recipientUserId?: string; producerAddress?: string } = {}): DeliveryRecord[] {
    return this.state.deliveries.filter(
      (d) =>
        (!filter.recipientUserId || d.recipientUserId === filter.recipientUserId) &&
        (!filter.producerAddress || d.producer.address === filter.producerAddress)
    );
  }

  getDelivery(id: string): DeliveryRecord | null {
    return this.state.deliveries.find((d) => d.id === id) ?? null;
  }

  /** Owner override for a held delivery (release anyway) or rejecting a delivery. */
  decide(id: string, recipientUserId: string, action: 'release' | 'reject'): DeliveryRecord {
    const d = this.getDelivery(id);
    if (!d || d.recipientUserId !== recipientUserId) throw new Error('Delivery not found for this person.');
    d.status = action === 'release' ? 'released' : 'rejected';
    d.statusReason = action === 'release' ? 'Released by the recipient.' : 'Rejected by the recipient.';
    d.updatedAt = new Date().toISOString();
    const g = d.glyphId ? this.getGlyph(d.glyphId) : null;
    if (g) g.quality = action === 'release' ? 'production' : 'archived';
    this.persist();
    return d;
  }

  async drop(input: {
    producer: DeliveryProducer;
    recipientUserId: string;
    name: string;
    note?: string;
    files: Array<{ path: string; content: string }>;
    settings: DeliverySettings;
    requestId?: string;
  }): Promise<DeliveryRecord> {
    const id = shortId('dlv');
    const now = new Date().toISOString();
    const name = input.name.trim().slice(0, 100) || 'Delivery';
    const record: DeliveryRecord = {
      id,
      address: `delivery://${input.recipientUserId}/${input.producer.kind}:${input.producer.id}/${slugPart(name)}/${id}`,
      name,
      note: input.note?.slice(0, 2000),
      recipientUserId: input.recipientUserId,
      producer: input.producer,
      settings: input.settings,
      requestId: input.requestId,
      status: 'failed',
      statusReason: '',
      steps: [],
      personalization: null,
      createdAt: now,
      updatedAt: now,
    };
    const step = (s: string, ok: boolean, detail: string) => record.steps.push({ step: s, ok, detail });
    step('address', true, record.address);

    try {
      // 2. finish if unfinished
      let files = input.files;
      if (!input.settings.finished) {
        const ingested = await this.deps.ingestor.ingestAndComplete({ name, files });
        record.ingestedProjectId = ingested.id;
        record.ingestedAddress = ingested.ontologicalAddress;
        const completedByPath = new Map(ingested.completedFiles.map((f) => [f.path, f.content]));
        files = files.map((f) => ({ path: f.path, content: completedByPath.get(f.path) ?? f.content }));
        for (const extra of ingested.completedFiles) {
          if (!files.some((f) => f.path === extra.path)) files.push(extra);
        }
        step(
          'finish',
          ingested.status !== 'failed',
          `ingestor ${ingested.status ?? 'completed'}: ${ingested.analysis.incompleteStubs.length} stub(s) found, ` +
            `${ingested.testResults.passed} test(s) passed, ${ingested.testResults.failed} failed` +
            (ingested.unresolvedDiagnostics?.length ? `, ${ingested.unresolvedDiagnostics.length} file(s) preserved unresolved` : '')
        );
      } else {
        step('finish', true, 'marked finished by the producer: not modified');
      }

      // 3. assemble (versioned, back button lives in AssembledAppStore)
      const assembled = this.deps.assembledApps.assemble({
        name,
        files,
        sourceOrigin: 'manual',
        sourceProjectId: record.ingestedProjectId,
      });
      record.assembledSlug = assembled.slug;
      record.assembledVersion = assembled.currentVersion;
      const html = this.deps.assembledApps.getHtml(assembled.slug) ?? '';
      const v = assembled.versions[assembled.versions.length - 1];
      step('assemble', true, `${v.pieceCount} pieces, ${v.screenCount} screens, ${v.operationalStatus}`);

      // 4. personalize for the recipient
      if (input.settings.personalize) {
        const profile = this.deps.rnStore.getProfile(input.recipientUserId);
        const live = this.deps.rnStore.getLiveTransitState(profile, new Date());
        const composition = await this.deps.personalizedConstructor.constructPersonalizedCapability({
          ownerUserId: input.recipientUserId,
          profile,
          liveSunGate: live.gatesByPlanet.Sun?.gate ?? null,
          contextKind: 'workflow-completion',
          contextPrompt: input.note?.trim() || `Personalize "${name}" for this person`,
          extraConstituentAddresses: record.ingestedAddress ? [record.ingestedAddress] : undefined,
          customName: `${name} · personalized`,
        });
        record.personalization = {
          compositionId: composition.id,
          slug: composition.slug,
          dimension: String(composition.dimension),
          contextKind: String(composition.contextKind),
          profileName: profile?.name ?? null,
        };
        step(
          'personalize',
          true,
          profile
            ? `composition ${composition.slug} built from ${profile.name}'s profile (dimension ${composition.dimension})`
            : `composition ${composition.slug} built without a birth profile (recipient has none registered)`
        );
        if (profile && record.assembledSlug) {
          const ctx = buildResonanceContext(profile, live.gatesByPlanet.Sun?.gate ?? null, {
            slug: composition.slug,
            dimension: String(composition.dimension),
          });
          const tailored = this.deps.assembledApps.transformHtml(
            record.assembledSlug,
            (page) => tailorHtml(page, ctx),
            `Tailored to ${profile.name} (${ctx.type}, ${ctx.authority})`
          );
          record.assembledVersion = tailored.currentVersion;
          step(
            'tailor',
            true,
            `app tailored to ${profile.name}: ${ctx.type} · ${ctx.strategy} · ${ctx.authority} authority (version ${tailored.currentVersion}; earlier version kept)`
          );
        } else {
          step('tailor', true, 'no birth profile registered for the recipient: app left untailored');
        }
      } else {
        step('personalize', true, 'not requested by the producer');
      }

      // 5. overseer + safety (on the final page)
      const finalHtml = record.assembledSlug ? this.deps.assembledApps.getHtml(record.assembledSlug) ?? html : html;
      const previous = this.state.deliveries.find(
        (d) => d.recipientUserId === input.recipientUserId && d.name === name && d.glyphId
      );
      const glyph: Glyph = {
        id: `glyph:${record.address}`,
        contentHash: sha(finalHtml),
        contentSize: finalHtml.length,
        quality: 'draft',
        origin: {
          type: input.settings.personalize ? 'derived' : input.settings.finished ? 'imported' : 'assembled',
          parents: previous?.glyphId ? [previous.glyphId] : undefined,
          changes: record.steps.filter((s) => s.step !== 'address').map((s) => `${s.step}: ${s.detail}`),
          reason: input.note,
        },
        producer: {
          userId: input.producer.address,
          tool: 'automind-delivery',
          environment: 'automind-host',
          humanReadable: input.producer.name,
        },
        createdAt: now,
      };
      this.state.glyphs.push(glyph);
      record.glyphId = glyph.id;
      const result = review(
        {
          newGlyph: glyph.id,
          baseGlyph: previous?.glyphId,
          producer: input.producer.address,
          changes: glyph.origin.changes ?? [],
          reason: input.note ?? '',
          createdAt: now,
        },
        this.getGlyph
      );
      const safety = checkCodeSafety(files);
      record.review = result;
      record.safety = safety;
      step('overseer', result.safe, `${result.severity}${result.recommendation ? ` — ${result.recommendation}` : ''}`);
      step('safety', safety.blocking.length === 0, safety.blocking.length ? safety.blocking.map((b) => b.message).join('; ') : 'no blocking findings');

      // 6. release automatically, or hold with reasons
      if (result.safe && safety.blocking.length === 0) {
        record.status = 'released';
        record.statusReason = 'Released automatically: overseer and safety checks passed.';
        glyph.quality = 'production';
      } else {
        record.status = 'held';
        record.statusReason = [
          ...result.warnings.filter((w) => w.severity === 'error').map((w) => w.message),
          ...safety.blocking.map((b) => b.message),
        ].join('; ');
      }
    } catch (err) {
      record.status = 'failed';
      record.statusReason = err instanceof Error ? err.message : String(err);
      step('error', false, record.statusReason);
    }

    record.updatedAt = new Date().toISOString();
    this.state.deliveries.unshift(record);
    if (input.requestId) {
      const req = this.state.requests.find((r) => r.id === input.requestId);
      if (req) {
        req.deliveryIds.push(record.id);
        if (record.status === 'released') req.status = 'delivered';
        req.updatedAt = record.updatedAt;
      }
    }
    this.persist();
    return record;
  }
}
