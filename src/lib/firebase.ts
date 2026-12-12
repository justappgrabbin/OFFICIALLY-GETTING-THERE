import { initializeApp } from 'firebase/app';
import {
  GoogleAuthProvider,
  getAuth,
  onAuthStateChanged,
  signInWithPopup,
  type User,
} from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocFromServer,
  getDocs,
  getFirestore,
  limit,
  query,
  serverTimestamp,
  setDoc,
  where,
} from 'firebase/firestore';
import firebaseConfig from '../../firebase-applet-config.json';

export const DRIVE_SCOPES = ['https://www.googleapis.com/auth/drive'] as const;

const app = initializeApp(firebaseConfig);
export const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);
export const auth = getAuth(app);

const provider = new GoogleAuthProvider();
for (const scope of DRIVE_SCOPES) {
  provider.addScope(scope);
}

let isSigningIn = false;
// Strictly in-memory OAuth access token cache (never localStorage or sessionStorage)
let cachedAccessToken: string | null = null;

async function testConnection(): Promise<void> {
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Please check your Firebase configuration: client is offline.');
    }
  }
}
void testConnection();

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo: Array<{
      providerId?: string | null;
      email?: string | null;
    }>;
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData?.map((p) => ({
          providerId: p.providerId,
          email: p.email,
        })) ?? [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

export function initAuth(
  onAuthChange: (state: { user: User | null; accessToken: string | null }) => void
): () => void {
  return onAuthStateChanged(auth, (user) => {
    if (user) {
      onAuthChange({ user, accessToken: cachedAccessToken });
    } else if (!isSigningIn) {
      cachedAccessToken = null;
      onAuthChange({ user: null, accessToken: null });
    }
  });
}

export async function googleSignIn(): Promise<{ user: User; accessToken: string }> {
  try {
    isSigningIn = true;
    const result = await signInWithPopup(auth, provider);
    const credential = GoogleAuthProvider.credentialFromResult(result);
    const accessToken = credential?.accessToken ?? '';
    cachedAccessToken = accessToken || null;
    return { user: result.user, accessToken };
  } finally {
    isSigningIn = false;
  }
}

export function getAccessToken(): string | null {
  return cachedAccessToken;
}

export async function logout(): Promise<void> {
  cachedAccessToken = null;
  await auth.signOut();
}

/**
 * Authenticated fetch helper that attaches the user's cryptographic Firebase ID token
 * (`Authorization: Bearer <idToken>`) whenever signed in, enforcing strict server-side
 * owner isolation orthogonal to resonance time-gating.
 */
export async function authFetch(input: RequestInfo | URL, init: RequestInit = {}): Promise<Response> {
  const headers = new Headers(init.headers ?? {});
  const currentUser = auth.currentUser;
  if (currentUser) {
    try {
      const idToken = await currentUser.getIdToken();
      if (idToken) {
        headers.set('Authorization', `Bearer ${idToken}`);
      }
    } catch {
      // Fallback without bearer header if token fetch temporarily fails
    }
  }
  return fetch(input, { ...init, headers });
}

export interface CloudPersonalConfigDoc {
  uid: string;
  email: string;
  displayName: string;
  activeInterfaceView: 'os' | 'bodygraph' | 'notebook' | 'gaming';
  houseSideMode: '12-house' | '8-house';
  timeGateEnforced: boolean;
  driveConnected: boolean;
  birthDate: string;
  birthTime: string;
  birthplace: string;
  timezone: string;
  timezoneOffset: number;
  lat: number;
  lon: number;
}

export async function loadCloudUserConfig(uid: string): Promise<CloudPersonalConfigDoc | null> {
  const path = `users_private/${uid}`;
  try {
    const snap = await getDoc(doc(db, 'users_private', uid));
    if (!snap.exists()) return null;
    return snap.data() as CloudPersonalConfigDoc;
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, path);
  }
}

export async function saveCloudUserConfig(
  uid: string,
  config: Omit<CloudPersonalConfigDoc, 'uid'>
): Promise<void> {
  const path = `users_private/${uid}`;
  try {
    await setDoc(doc(db, 'users_private', uid), {
      uid,
      email: String(config.email ?? '').slice(0, 160),
      displayName: String(config.displayName ?? '').slice(0, 80),
      activeInterfaceView: config.activeInterfaceView,
      houseSideMode: config.houseSideMode,
      timeGateEnforced: Boolean(config.timeGateEnforced),
      driveConnected: Boolean(config.driveConnected),
      birthDate: String(config.birthDate ?? '').slice(0, 16),
      birthTime: String(config.birthTime ?? '').slice(0, 16),
      birthplace: String(config.birthplace ?? '').slice(0, 120),
      timezone: String(config.timezone ?? 'UTC').slice(0, 64),
      timezoneOffset: Number(config.timezoneOffset) || 0,
      lat: Number(config.lat) || 0,
      lon: Number(config.lon) || 0,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function deleteCloudUserConfig(uid: string): Promise<void> {
  const path = `users_private/${uid}`;
  try {
    await deleteDoc(doc(db, 'users_private', uid));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

export async function loadCloudNotebookEntries(uid: string) {
  const path = 'notebook_entries';
  try {
    const q = query(collection(db, path), where('ownerId', '==', uid), limit(50));
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...d.data() }));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

export async function saveCloudNotebookEntry(
  uid: string,
  entry: {
    id: string;
    title: string;
    section: string;
    body: string;
    linkedGate?: number | null;
    linkedGasKey?: string | null;
    diagramKind?: string;
  }
): Promise<void> {
  const path = `notebook_entries/${entry.id}`;
  try {
    await setDoc(doc(db, 'notebook_entries', entry.id), {
      ownerId: uid,
      title: String(entry.title ?? '').slice(0, 140),
      section: String(entry.section ?? 'general').slice(0, 40),
      body: String(entry.body ?? '').slice(0, 12000),
      linkedGate: entry.linkedGate ?? 0,
      linkedGasKey: String(entry.linkedGasKey ?? '').slice(0, 160),
      diagramKind: String(entry.diagramKind ?? 'none').slice(0, 32),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function deleteCloudNotebookEntry(entryId: string): Promise<void> {
  const path = `notebook_entries/${entryId}`;
  try {
    await deleteDoc(doc(db, 'notebook_entries', entryId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}
