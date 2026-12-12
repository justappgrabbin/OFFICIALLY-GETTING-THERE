import crypto from 'node:crypto';
import fs from 'node:fs';
import { RUNTIME_ROOT, atomicWriteFile, resolveConfinedPath } from './storage.ts';
import {
  autoAssembleFiles,
  type AssemblyInputFile,
} from '../../src/lib/autoassembler/pipeline.ts';

const ASSEMBLED_DIR = resolveConfinedPath(RUNTIME_ROOT, 'assembled-apps');

export interface AssembledVersionSummary {
  version: number;
  createdAt: string;
  reason: string;
  pieceCount: number;
  screenCount: number;
  operationalStatus: string;
  diagnostics: Array<{ severity: string; message: string; pieceName?: string }>;
}

export interface AssembledAppRecord {
  slug: string;
  name: string;
  sourceOrigin: 'ingest' | 'manual' | 'self-edit';
  sourceProjectId?: string;
  currentVersion: number;
  versions: AssembledVersionSummary[];
  updatedAt: string;
}

function slugify(name: string): string {
  const base = name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 40);
  return `${base || 'app'}-${crypto.randomBytes(3).toString('hex')}`;
}

/**
 * Stores apps produced by the ported Autoassembler pipeline. Every change is a new version and
 * any earlier version can be made current again (back button) without losing later versions.
 */
export class AssembledAppStore {
  private indexFile = resolveConfinedPath(ASSEMBLED_DIR, '_index.json');
  private apps = new Map<string, AssembledAppRecord>();

  constructor() {
    if (fs.existsSync(this.indexFile)) {
      try {
        const parsed = JSON.parse(fs.readFileSync(this.indexFile, 'utf8')) as AssembledAppRecord[];
        for (const r of parsed) this.apps.set(r.slug, r);
      } catch {
        // malformed index: start empty, files on disk are preserved
      }
    }
  }

  private persist(): void {
    atomicWriteFile(this.indexFile, JSON.stringify([...this.apps.values()], null, 2));
  }

  private versionPath(slug: string, version: number, kind: 'html' | 'files'): string {
    return resolveConfinedPath(ASSEMBLED_DIR, `${slug}/v${version}.${kind === 'html' ? 'html' : 'files.json'}`);
  }

  private writeVersion(
    record: AssembledAppRecord,
    files: AssemblyInputFile[],
    reason: string
  ): AssembledAppRecord {
    const result = autoAssembleFiles(record.name, files);
    const version = record.versions.length + 1;
    atomicWriteFile(this.versionPath(record.slug, version, 'html'), result.html);
    atomicWriteFile(this.versionPath(record.slug, version, 'files'), JSON.stringify(files));
    record.versions.push({
      version,
      createdAt: new Date().toISOString(),
      reason,
      pieceCount: result.pieces.length,
      screenCount: result.pieces.filter((p) => p.role === 'screen').length,
      operationalStatus: result.assembled.mountVerification?.operationalStatus ?? 'unknown',
      diagnostics: result.assembled.diagnostics.slice(0, 20),
    });
    record.currentVersion = version;
    record.updatedAt = new Date().toISOString();
    this.apps.set(record.slug, record);
    this.persist();
    return record;
  }

  assemble(input: {
    name: string;
    files: AssemblyInputFile[];
    sourceOrigin: AssembledAppRecord['sourceOrigin'];
    sourceProjectId?: string;
  }): AssembledAppRecord {
    const record: AssembledAppRecord = {
      slug: slugify(input.name),
      name: input.name.trim().slice(0, 100) || 'Assembled App',
      sourceOrigin: input.sourceOrigin,
      sourceProjectId: input.sourceProjectId,
      currentVersion: 0,
      versions: [],
      updatedAt: new Date().toISOString(),
    };
    return this.writeVersion(record, input.files, `Assembled from ${input.sourceOrigin}`);
  }

  list(): AssembledAppRecord[] {
    return [...this.apps.values()].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  }

  get(slug: string): AssembledAppRecord | null {
    return this.apps.get(slug) ?? null;
  }

  getHtml(slug: string, version?: number): string | null {
    const rec = this.apps.get(slug);
    if (!rec) return null;
    const v = version ?? rec.currentVersion;
    const p = this.versionPath(slug, v, 'html');
    return fs.existsSync(p) ? fs.readFileSync(p, 'utf8') : null;
  }

  getFiles(slug: string, version?: number): AssemblyInputFile[] | null {
    const rec = this.apps.get(slug);
    if (!rec) return null;
    const p = this.versionPath(slug, version ?? rec.currentVersion, 'files');
    return fs.existsSync(p) ? (JSON.parse(fs.readFileSync(p, 'utf8')) as AssemblyInputFile[]) : null;
  }

  /** Self-edit: change/add files and re-run the assembler as a new version. */
  edit(slug: string, changes: AssemblyInputFile[], reason: string): AssembledAppRecord {
    const rec = this.apps.get(slug);
    if (!rec) throw new Error(`Unknown assembled app: ${slug}`);
    const current = this.getFiles(slug) ?? [];
    const byPath = new Map(current.map((f) => [f.path, f]));
    for (const c of changes) byPath.set(c.path, { path: c.path, content: c.content });
    return this.writeVersion(rec, [...byPath.values()], reason || 'Self-edit');
  }

  /**
   * New version whose page is a transform of the current page (same source files), e.g. tailoring a
   * delivered app to its recipient. Earlier versions stay restorable.
   */
  transformHtml(slug: string, transform: (html: string) => string, reason: string): AssembledAppRecord {
    const rec = this.apps.get(slug);
    if (!rec) throw new Error(`Unknown assembled app: ${slug}`);
    const html = this.getHtml(slug);
    const files = this.getFiles(slug) ?? [];
    if (html === null) throw new Error(`No page for ${slug}`);
    const prev = rec.versions[rec.versions.length - 1];
    const version = rec.versions.length + 1;
    atomicWriteFile(this.versionPath(slug, version, 'html'), transform(html));
    atomicWriteFile(this.versionPath(slug, version, 'files'), JSON.stringify(files));
    rec.versions.push({ ...prev, version, createdAt: new Date().toISOString(), reason });
    rec.currentVersion = version;
    rec.updatedAt = new Date().toISOString();
    this.persist();
    return rec;
  }

  /** Back button: make an earlier version current again (stored as a new version, nothing lost). */
  rollback(slug: string, toVersion: number): AssembledAppRecord {
    const files = this.getFiles(slug, toVersion);
    const rec = this.apps.get(slug);
    if (!rec || !files) throw new Error(`Unknown version ${toVersion} for ${slug}`);
    return this.writeVersion(rec, files, `Back to version ${toVersion}`);
  }
}
