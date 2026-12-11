import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import type { NextFunction, Request, Response } from 'express';

const GOOGLE_CERTS_URL =
  'https://www.googleapis.com/robot/v1/metadata/x509/securetoken@system.gserviceaccount.com';

interface FirebaseConfigSubset {
  projectId?: string;
}

function loadProjectId(): string {
  try {
    const cfgPath = path.resolve(process.cwd(), 'firebase-applet-config.json');
    if (fs.existsSync(cfgPath)) {
      const parsed = JSON.parse(fs.readFileSync(cfgPath, 'utf8')) as FirebaseConfigSubset;
      if (parsed.projectId) return parsed.projectId;
    }
  } catch {
    // Fallback below
  }
  return process.env.FIREBASE_PROJECT_ID ?? 'gen-lang-client-0013030506';
}

const FIREBASE_PROJECT_ID = loadProjectId();

let cachedCerts: Record<string, string> = {};
let certsExpiresAt = 0;

async function getFirebasePublicCerts(): Promise<Record<string, string>> {
  const now = Date.now();
  if (Object.keys(cachedCerts).length > 0 && now < certsExpiresAt) {
    return cachedCerts;
  }
  const res = await fetch(GOOGLE_CERTS_URL);
  if (!res.ok) {
    throw new Error(`Unable to fetch Firebase public certificates (${res.status})`);
  }
  const cacheControl = res.headers.get('cache-control') ?? '';
  const maxAgeMatch = /max-age=(\d+)/i.exec(cacheControl);
  const maxAgeSec = maxAgeMatch ? Number(maxAgeMatch[1]) : 3600;
  cachedCerts = (await res.json()) as Record<string, string>;
  certsExpiresAt = now + Math.max(60, maxAgeSec) * 1000;
  return cachedCerts;
}

function base64UrlDecodeToBuffer(segment: string): Buffer {
  const normalized = segment.replace(/-/g, '+').replace(/_/g, '/');
  const pad = normalized.length % 4 === 0 ? '' : '='.repeat(4 - (normalized.length % 4));
  return Buffer.from(normalized + pad, 'base64');
}

export interface VerifiedIdentity {
  uid: string;
  email: string | null;
  name: string | null;
  authenticated: boolean;
  authMethod: 'firebase-id-token' | 'local-guest';
  tokenExpiresAt?: number;
}

export interface AuthenticatedRequest extends Request {
  verifiedIdentity?: VerifiedIdentity;
}

export async function verifyFirebaseIdToken(idToken: string): Promise<VerifiedIdentity> {
  const parts = idToken.split('.');
  if (parts.length !== 3) {
    throw new Error('Malformed Firebase ID token');
  }
  const [headerB64, payloadB64, sigB64] = parts;
  const header = JSON.parse(base64UrlDecodeToBuffer(headerB64).toString('utf8')) as {
    alg?: string;
    kid?: string;
  };
  if (header.alg !== 'RS256' || !header.kid) {
    throw new Error('Unsupported Firebase token signing algorithm or missing key ID');
  }

  const certs = await getFirebasePublicCerts();
  const pem = certs[header.kid];
  if (!pem) {
    // Force refresh once in case keys rotated
    certsExpiresAt = 0;
    const refreshed = await getFirebasePublicCerts();
    if (!refreshed[header.kid]) {
      throw new Error('Firebase signing key ID not recognized');
    }
  }
  const activePem = cachedCerts[header.kid];
  const verifier = crypto.createVerify('RSA-SHA256');
  verifier.update(`${headerB64}.${payloadB64}`);
  verifier.end();
  const signature = base64UrlDecodeToBuffer(sigB64);
  if (!verifier.verify(activePem, signature)) {
    throw new Error('Firebase ID token signature verification failed');
  }

  const payload = JSON.parse(base64UrlDecodeToBuffer(payloadB64).toString('utf8')) as {
    aud?: string;
    iss?: string;
    sub?: string;
    exp?: number;
    iat?: number;
    auth_time?: number;
    email?: string;
    name?: string;
  };

  const nowSec = Math.floor(Date.now() / 1000);
  const expectedIss = `https://securetoken.google.com/${FIREBASE_PROJECT_ID}`;
  if (payload.aud !== FIREBASE_PROJECT_ID) {
    throw new Error('Firebase ID token audience mismatch');
  }
  if (payload.iss !== expectedIss) {
    throw new Error('Firebase ID token issuer mismatch');
  }
  if (!payload.sub || typeof payload.sub !== 'string' || payload.sub.length > 128) {
    throw new Error('Firebase ID token subject missing or invalid');
  }
  if (typeof payload.exp !== 'number' || payload.exp <= nowSec) {
    throw new Error('Firebase ID token has expired');
  }
  if (typeof payload.iat !== 'number' || payload.iat > nowSec + 300) {
    throw new Error('Firebase ID token issued-at timestamp is invalid');
  }

  return {
    uid: payload.sub,
    email: typeof payload.email === 'string' ? payload.email : null,
    name: typeof payload.name === 'string' ? payload.name : null,
    authenticated: true,
    authMethod: 'firebase-id-token',
    tokenExpiresAt: payload.exp * 1000,
  };
}

/**
 * Attaches verified identity on every API request:
 *  - Valid Authorization: Bearer <firebaseIdToken> -> cryptographically verified UID.
 *  - Invalid/expired Bearer token -> HTTP 401 Unauthorized immediately.
 *  - No Bearer token -> isolated local guest scope ('local-user' or 'guest-<id>') that
 *    cannot access or overwrite any authenticated user's private records.
 */
export async function attachVerifiedIdentity(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  const authHeader = req.headers.authorization;
  if (authHeader && authHeader.startsWith('Bearer ')) {
    const token = authHeader.slice('Bearer '.length).trim();
    if (!token) {
      res.status(401).json({ error: 'Empty Bearer authentication token.' });
      return;
    }
    try {
      req.verifiedIdentity = await verifyFirebaseIdToken(token);
      next();
      return;
    } catch (err) {
      res.status(401).json({
        error: err instanceof Error ? err.message : 'Invalid Firebase authentication token.',
      });
      return;
    }
  }

  const rawGuestHeader = req.headers['x-automind-guest-id'];
  const guestSuffix =
    typeof rawGuestHeader === 'string' && /^[a-zA-Z0-9_-]{4,40}$/.test(rawGuestHeader)
      ? `guest-${rawGuestHeader}`
      : 'local-user';

  req.verifiedIdentity = {
    uid: guestSuffix,
    email: null,
    name: null,
    authenticated: false,
    authMethod: 'local-guest',
  };
  next();
}

/**
 * Enforces strict per-individual data isolation at the server boundary.
 * Rejects any cross-user read/write attempt with HTTP 403 Forbidden.
 * Keeps authentication (401/403) strictly orthogonal to resonance eligibility (423).
 */
export function enforceOwnerScope(
  req: AuthenticatedRequest,
  res: Response,
  requestedUserId?: string | null,
  options?: { allowPeerRegistrationPrefix?: boolean }
): string | null {
  const identity = req.verifiedIdentity ?? {
    uid: 'local-user',
    email: null,
    name: null,
    authenticated: false,
    authMethod: 'local-guest' as const,
  };

  const trimmedReq = typeof requestedUserId === 'string' ? requestedUserId.trim() : '';
  if (!trimmedReq) {
    return identity.uid;
  }

  // Allow explicitly namespaced peer comparison profiles owned by the caller (peer-<callerScope>-...)
  if (options?.allowPeerRegistrationPrefix && trimmedReq.startsWith('peer-')) {
    return `peer-${identity.uid.slice(0, 12)}-${trimmedReq.slice(5).replace(/[^a-zA-Z0-9_-]/g, '')}`;
  }

  // Authenticated Firebase user can ONLY access their own UID
  if (identity.authenticated) {
    if (trimmedReq !== identity.uid) {
      res.status(403).json({
        error: 'Access denied: personal data and state are strictly isolated to the authenticated account owner.',
      });
      return null;
    }
    return identity.uid;
  }

  // Unauthenticated guest session can NEVER access another UID (neither Firebase UIDs nor other guest scopes)
  if (trimmedReq !== identity.uid) {
    res.status(403).json({
      error: 'Authentication required: personal records are isolated to the verified account owner.',
    });
    return null;
  }

  return identity.uid;
}
