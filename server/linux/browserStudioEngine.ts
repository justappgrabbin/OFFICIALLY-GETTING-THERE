import dns from 'node:dns/promises';
import fs from 'node:fs';
import net from 'node:net';
import path from 'node:path';
import {
  initLinuxWorkspace,
  listLinuxTree,
  readLinuxFile,
  resolveVmPath,
  writeLinuxFile,
  type VmFsNode,
} from './terminalEngine.ts';

/**
 * YOU-N-I-VERSE Browser & Studio Engine
 * Adapted directly from justappgrabbin/Automind- (server/browserEngine.ts & Studio self-serve portal).
 * Includes strict IPv4/IPv6 SSRF protection and local self-served /workspace/www publishing.
 */

export interface BrowserLink {
  text: string;
  href: string;
}

export interface BrowserBookmark {
  id: string;
  title: string;
  url: string;
}

export interface BrowserPageResponse {
  requestedUrl: string;
  finalUrl: string;
  status: number;
  statusText: string;
  contentType: string;
  title: string;
  description: string;
  renderMode: 'html' | 'json' | 'text';
  sandboxHtml: string;
  readerText: string;
  rawBody: string;
  links: BrowserLink[];
  durationMs: number;
  isInternal: boolean;
}

export interface ServedStudioPage {
  name: string;
  path: string;
  serveUrl: string;
  size: number;
  modifiedAt: string;
}

const DEFAULT_BOOKMARKS: BrowserBookmark[] = [
  { id: 'bm-portal', title: 'Studio Portal', url: '/serve/index.html' },
  { id: 'bm-readme', title: 'Workspace README', url: '/workspace/README.md' },
  { id: 'bm-pkgs', title: 'Installed Packages', url: '/workspace/packages.json' },
  { id: 'bm-gas', title: 'GAS Canon Authority', url: '/gas/canon' },
  { id: 'bm-wiki', title: 'I Ching (Wikipedia)', url: 'https://en.wikipedia.org/wiki/I_Ching' },
];

export function readBrowserBookmarks(): BrowserBookmark[] {
  initLinuxWorkspace();
  try {
    const raw = readLinuxFile('/workspace/browser_bookmarks.json').content;
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed) && parsed.length > 0) return parsed.slice(0, 30);
  } catch {
    try {
      writeLinuxFile('/workspace/browser_bookmarks.json', JSON.stringify(DEFAULT_BOOKMARKS, null, 2));
    } catch {
      // ignore
    }
  }
  return DEFAULT_BOOKMARKS;
}

export function saveBrowserBookmarks(bookmarks: BrowserBookmark[]): BrowserBookmark[] {
  const cleaned = bookmarks
    .filter((b) => b && typeof b.url === 'string' && b.url.trim().length > 0)
    .slice(0, 30)
    .map((b, i) => ({
      id: typeof b.id === 'string' && b.id.trim() ? b.id.trim().slice(0, 48) : `bm-${i + 1}`,
      title: typeof b.title === 'string' && b.title.trim() ? b.title.trim().slice(0, 64) : b.url.slice(0, 48),
      url: b.url.trim().slice(0, 400),
    }));
  writeLinuxFile('/workspace/browser_bookmarks.json', JSON.stringify(cleaned, null, 2));
  return cleaned;
}

export function listServedStudioPages(): ServedStudioPage[] {
  initLinuxWorkspace();
  const nodes = listLinuxTree('/workspace/www', 3);
  const pages: ServedStudioPage[] = [];
  const walk = (list: VmFsNode[]) => {
    for (const n of list) {
      if (n.type === 'file') {
        const rel = n.path.replace(/^\/workspace\/www\/?/, '');
        pages.push({
          name: rel,
          path: n.path,
          serveUrl: `/serve/${rel}`,
          size: n.size,
          modifiedAt: n.modifiedAt,
        });
      } else if (n.children) {
        walk(n.children);
      }
    }
  };
  walk(nodes);
  return pages;
}

export function resolveServedStudioFile(relativeRequestPath: string): {
  hostPath: string;
  virtualPath: string;
  ext: string;
} | null {
  initLinuxWorkspace();
  const wwwRootHost = resolveVmPath('/workspace/www').hostPath;
  const cleaned = (relativeRequestPath || '').replace(/^\/+/, '') || 'index.html';
  const { hostPath, virtualPath } = resolveVmPath(`/workspace/www/${cleaned}`);
  if (hostPath !== wwwRootHost && !hostPath.startsWith(wwwRootHost + path.sep)) {
    return null;
  }
  if (!fs.existsSync(hostPath) || !fs.statSync(hostPath).isFile()) {
    return null;
  }
  return { hostPath, virtualPath, ext: path.extname(hostPath).toLowerCase() };
}

function isBlockedIp(ip: string): boolean {
  const clean = ip.toLowerCase().trim();
  if (net.isIPv4(clean)) {
    const parts = clean.split('.').map(Number);
    if (parts.length !== 4 || parts.some(Number.isNaN)) return true;
    const [a, b] = parts;
    if (a === 0 || a === 10 || a === 127 || a >= 224) return true;
    if (a === 169 && b === 254) return true;
    if (a === 172 && b >= 16 && b <= 31) return true;
    if (a === 192 && b === 168) return true;
    if (a === 100 && b >= 64 && b <= 127) return true;
    return false;
  }
  if (net.isIPv6(clean)) {
    if (clean === '::' || clean === '::1') return true;
    if (clean.startsWith('fe80:') || clean.startsWith('fc') || clean.startsWith('fd')) return true;
    if (clean.startsWith('::ffff:')) return isBlockedIp(clean.slice('::ffff:'.length));
    return false;
  }
  return true;
}

async function assertPublicHttpUrl(urlStr: string): Promise<URL> {
  let parsed: URL;
  try {
    parsed = new URL(urlStr);
  } catch {
    throw new Error(`Invalid URL: ${urlStr}`);
  }
  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    throw new Error('Only http:// and https:// URLs are permitted.');
  }
  const host = parsed.hostname.toLowerCase();
  if (host === 'localhost' || host.endsWith('.local') || host.endsWith('.internal')) {
    throw new Error('Blocked local or private host.');
  }
  if (net.isIP(host)) {
    if (isBlockedIp(host)) throw new Error('Blocked private/loopback IP address.');
    return parsed;
  }
  const records = await dns.lookup(host, { all: true });
  if (!records.length || records.some((r) => isBlockedIp(r.address))) {
    throw new Error(`Resolved address for '${host}' is blocked by SSRF boundary.`);
  }
  return parsed;
}

function stripScriptsForSandbox(html: string): string {
  return html
    .replace(/<script\b[^<]*(?:(?!<\/script>)<[^<]*)*<\/script>/gi, '')
    .replace(/\son[a-z]+\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)/gi, '');
}

function extractReaderText(html: string): { title: string; description: string; readerText: string; links: BrowserLink[] } {
  const titleMatch = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
  const title = titleMatch ? titleMatch[1].replace(/\s+/g, ' ').trim() : 'Untitled Page';
  const descMatch = html.match(/<meta[^>]+name=["']description["'][^>]+content=["']([^"']+)["']/i);
  const description = descMatch ? descMatch[1].trim() : '';

  const links: BrowserLink[] = [];
  const linkRegex = /<a\s+[^>]*href=["']([^"']+)["'][^>]*>([\s\S]*?)<\/a>/gi;
  let m: RegExpExecArray | null;
  while ((m = linkRegex.exec(html)) && links.length < 40) {
    const href = m[1].trim();
    if (!href || href.startsWith('javascript:') || href.startsWith('data:')) continue;
    const text = m[2].replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim() || href;
    links.push({ text: text.slice(0, 80), href });
  }

  const readerText = html
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<[^>]+>/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim()
    .slice(0, 24000);

  return { title, description, readerText, links };
}

export async function navigateYouniverseBrowser(
  requestedUrl: string,
  internalProviders?: {
    getGasCanonJson?: () => unknown;
  }
): Promise<BrowserPageResponse> {
  initLinuxWorkspace();
  const started = Date.now();
  const clean = requestedUrl.trim() || '/serve/index.html';

  // Internal Studio /serve/* portal
  if (clean.startsWith('/serve/')) {
    const rel = clean.slice('/serve/'.length);
    const resolved = resolveServedStudioFile(rel);
    if (!resolved) {
      throw new Error(`Local Studio page not found: ${clean}`);
    }
    const rawBody = fs.readFileSync(resolved.hostPath, 'utf8');
    const isHtml = resolved.ext === '.html' || resolved.ext === '.htm';
    const meta = isHtml
      ? extractReaderText(rawBody)
      : { title: path.basename(resolved.virtualPath), description: 'Local Studio artifact', readerText: rawBody, links: [] };
    return {
      requestedUrl: clean,
      finalUrl: clean,
      status: 200,
      statusText: 'OK',
      contentType: isHtml ? 'text/html' : 'text/plain',
      title: meta.title,
      description: meta.description,
      renderMode: isHtml ? 'html' : resolved.ext === '.json' ? 'json' : 'text',
      sandboxHtml: isHtml ? stripScriptsForSandbox(rawBody) : '',
      readerText: meta.readerText,
      rawBody,
      links: meta.links,
      durationMs: Date.now() - started,
      isInternal: true,
    };
  }

  // Internal /workspace/* file viewer
  if (clean.startsWith('/workspace/')) {
    const file = readLinuxFile(clean);
    const isJson = clean.endsWith('.json');
    return {
      requestedUrl: clean,
      finalUrl: file.path,
      status: 200,
      statusText: 'OK',
      contentType: isJson ? 'application/json' : 'text/plain',
      title: path.basename(file.path),
      description: `AutoMind Linux workspace file (${file.size} bytes)`,
      renderMode: isJson ? 'json' : 'text',
      sandboxHtml: '',
      readerText: file.content,
      rawBody: file.content,
      links: [],
      durationMs: Date.now() - started,
      isInternal: true,
    };
  }

  // Internal /gas/canon inspector
  if (clean === '/gas/canon' && internalProviders?.getGasCanonJson) {
    const body = JSON.stringify(internalProviders.getGasCanonJson(), null, 2);
    return {
      requestedUrl: clean,
      finalUrl: '/gas/canon',
      status: 200,
      statusText: 'OK',
      contentType: 'application/json',
      title: 'Canonical Generative Address System Authority',
      description: 'Direct unmodified GAS canon registry & dimension chains',
      renderMode: 'json',
      sandboxHtml: '',
      readerText: body,
      rawBody: body,
      links: [],
      durationMs: Date.now() - started,
      isInternal: true,
    };
  }

  // External SSRF-guarded HTTP/HTTPS navigation
  const urlObj = await assertPublicHttpUrl(clean.startsWith('http') ? clean : `https://${clean}`);
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 12_000);
  try {
    const res = await fetch(urlObj.toString(), {
      method: 'GET',
      redirect: 'follow',
      signal: controller.signal,
      headers: {
        'User-Agent': 'AutoMind-YOUNIVERSE-Browser/1.0',
        Accept: 'text/html,application/json,text/plain;q=0.9,*/*;q=0.5',
      },
    });
    // Re-check final URL after redirects against SSRF rules
    if (res.url) {
      await assertPublicHttpUrl(res.url);
    }
    const contentType = res.headers.get('content-type') || 'text/plain';
    const rawBody = (await res.text()).slice(0, 220_000);
    const isHtml = contentType.includes('text/html');
    const isJson = contentType.includes('application/json');
    const meta = isHtml
      ? extractReaderText(rawBody)
      : { title: urlObj.hostname, description: contentType, readerText: rawBody.slice(0, 24000), links: [] };
    return {
      requestedUrl: clean,
      finalUrl: res.url || urlObj.toString(),
      status: res.status,
      statusText: res.statusText || 'OK',
      contentType,
      title: meta.title,
      description: meta.description,
      renderMode: isHtml ? 'html' : isJson ? 'json' : 'text',
      sandboxHtml: isHtml ? stripScriptsForSandbox(rawBody) : '',
      readerText: meta.readerText,
      rawBody,
      links: meta.links,
      durationMs: Date.now() - started,
      isInternal: false,
    };
  } finally {
    clearTimeout(timeout);
  }
}
