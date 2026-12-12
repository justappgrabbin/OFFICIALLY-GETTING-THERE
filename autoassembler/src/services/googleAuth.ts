// Autoassembler inside AutoMind uses the host app's Google login (src/lib/firebase.ts) — one sign-in
// for the whole app. Same exports and call shapes as Autoassembler's own googleAuth.ts
// (kept unused beside this file as googleAuth.original.ts).
import type { User } from 'firebase/auth';
import {
  DRIVE_SCOPES,
  getAccessToken as hostGetAccessToken,
  googleSignIn as hostGoogleSignIn,
  initAuth as hostInitAuth,
  logout as hostLogout,
} from '../../../src/lib/firebase.ts';

export const SCOPES = [...DRIVE_SCOPES];

export const initAuth = (
  onAuthSuccess?: (user: User, token: string) => void,
  onAuthFailure?: (user: User | null) => void
) =>
  hostInitAuth(({ user, accessToken }) => {
    if (user && accessToken) {
      onAuthSuccess?.(user, accessToken);
    } else {
      onAuthFailure?.(user);
    }
  });

export const googleSignIn = async (): Promise<{ user: User; accessToken: string }> => hostGoogleSignIn();

export const getAccessToken = (): string | null => hostGetAccessToken();

export const logout = async (): Promise<void> => hostLogout();
