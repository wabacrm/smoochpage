import { useEffect, useState } from 'react';
import {
  browserLocalPersistence,
  browserSessionPersistence,
  createUserWithEmailAndPassword,
  onAuthStateChanged,
  sendEmailVerification,
  sendPasswordResetEmail,
  setPersistence,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  updateProfile,
  type User as FirebaseUser,
} from 'firebase/auth';
import { apiRequest, ApiError, getFreshIdToken } from './api';
import { getFirebaseAuth, googleProvider, isFirebaseConfigured } from './firebase';

export interface AppUser {
  id: string;
  firebase_uid: string;
  name: string;
  email: string;
  phone?: string;
  auth_provider: string;
  photo_url?: string | null;
  email_verified?: boolean;
  member_since?: string | null;
  role: 'customer' | 'admin';
  is_pro: boolean;
  is_new_user?: boolean;
}

export interface AuthState {
  user: AppUser | null;
  loading: boolean;
  error: string | null;
  initialized: boolean;
}

interface AuthSyncResponse {
  ok: boolean;
  authenticated: boolean;
  user: AppUser;
}

const LEGACY_USER_KEY = 'mohit_user_v1';

let state: AuthState = {
  user: null,
  loading: isFirebaseConfigured(),
  error: null,
  initialized: !isFirebaseConfigured(),
};

const listeners = new Set<(next: AuthState) => void>();
let listenerAttached = false;
let activeSyncPromise: Promise<AppUser> | null = null;
let activeSyncUid: string | null = null;

function emit(patch: Partial<AuthState>): void {
  state = { ...state, ...patch };
  for (const fn of listeners) {
    fn(state);
  }
}

function clearLegacyLocalUser(): void {
  try {
    localStorage.removeItem(LEGACY_USER_KEY);
  } catch {
    // ignore storage errors
  }
}

export function mapFirebaseAuthError(err: unknown): string {
  if (err instanceof ApiError) {
    return err.message;
  }
  const code =
    err && typeof err === 'object' && 'code' in err
      ? String((err as { code?: unknown }).code || '')
      : '';

  switch (code) {
    case 'auth/invalid-email':
      return 'Please enter a valid email address.';
    case 'auth/user-disabled':
      return 'This account has been disabled.';
    case 'auth/user-not-found':
    case 'auth/wrong-password':
    case 'auth/invalid-credential':
      return 'Incorrect email or password.';
    case 'auth/email-already-in-use':
      return 'An account with this email already exists. Please sign in.';
    case 'auth/weak-password':
      return 'Password must be at least 6 characters.';
    case 'auth/too-many-requests':
      return 'Too many attempts. Please wait a moment and try again.';
    case 'auth/popup-closed-by-user':
    case 'auth/cancelled-popup-request':
      return 'Google sign-in was cancelled.';
    case 'auth/popup-blocked':
      return 'Popup was blocked by your browser. Please allow popups and try again.';
    case 'auth/network-request-failed':
      return 'Network error. Please check your internet connection.';
    default:
      return err instanceof Error ? err.message : 'Authentication failed. Please try again.';
  }
}

async function syncWithBackend(fbUser: FirebaseUser, forceTokenRefresh = false): Promise<AppUser> {
  if (activeSyncPromise && activeSyncUid === fbUser.uid && !forceTokenRefresh) {
    return activeSyncPromise;
  }

  activeSyncUid = fbUser.uid;
  activeSyncPromise = (async () => {
    const idToken = await fbUser.getIdToken(forceTokenRefresh);
    const res = await apiRequest<AuthSyncResponse>('/api/auth-sync.php', {
      method: 'POST',
      auth: false,
      headers: {
        Authorization: `Bearer ${idToken}`,
      },
    });
    if (!res.authenticated || !res.user) {
      throw new ApiError(401, 'Account verification failed on server.', 'sync_failed');
    }
    const enrichedUser: AppUser = {
      ...res.user,
      photo_url: res.user.photo_url || fbUser.photoURL || null,
      email_verified: Boolean(fbUser.emailVerified),
      member_since: fbUser.metadata?.creationTime || res.user.member_since || null,
    };
    clearLegacyLocalUser();
    emit({ user: enrichedUser, loading: false, error: null, initialized: true });
    return enrichedUser;
  })();

  try {
    return await activeSyncPromise;
  } finally {
    if (activeSyncUid === fbUser.uid) {
      activeSyncPromise = null;
      activeSyncUid = null;
    }
  }
}

export function initAuthListener(): void {
  if (listenerAttached) return;
  listenerAttached = true;

  // Local end-to-end harness only (compile-time flag; absent from production bundles).
  if (import.meta.env.VITE_E2E_AUTH === '1') {
    const e2eToken = sessionStorage.getItem('smooch_e2e_token');
    if (e2eToken) {
      emit({ loading: true, error: null });
      void apiRequest<AuthSyncResponse>('/api/auth-sync.php', { method: 'POST', auth: false, headers: { Authorization: `Bearer ${e2eToken}` } })
        .then((res) => emit({ user: res.user ?? null, loading: false, error: null, initialized: true }))
        .catch(() => emit({ user: null, loading: false, error: 'E2E sign-in failed', initialized: true }));
      return;
    }
  }

  const auth = getFirebaseAuth();
  if (!auth) {
    clearLegacyLocalUser();
    emit({ user: null, loading: false, error: null, initialized: true });
    return;
  }

  onAuthStateChanged(auth, async (fbUser) => {
    if (!fbUser) {
      clearLegacyLocalUser();
      emit({ user: null, loading: false, error: null, initialized: true });
      return;
    }

    if (state.user && state.user.firebase_uid === fbUser.uid) {
      emit({ loading: false, initialized: true });
      return;
    }

    emit({ loading: true, error: null });
    try {
      await syncWithBackend(fbUser, false);
    } catch (err) {
      emit({
        user: null,
        loading: false,
        error: mapFirebaseAuthError(err),
        initialized: true,
      });
    }
  });
}

export function subscribeAuth(listener: (next: AuthState) => void): () => void {
  initAuthListener();
  listeners.add(listener);
  listener(state);
  return () => {
    listeners.delete(listener);
  };
}

export function useAuth(): AuthState {
  const [authState, setAuthState] = useState<AuthState>(() => {
    initAuthListener();
    return state;
  });

  useEffect(() => subscribeAuth(setAuthState), []);
  return authState;
}

export function getCurrentUser(): AppUser | null {
  return state.user;
}

export async function getIdToken(forceRefresh = false): Promise<string | null> {
  return getFreshIdToken(forceRefresh);
}

export async function registerWithEmail(params: {
  email: string;
  password: string;
  name?: string;
}): Promise<AppUser> {
  const auth = getFirebaseAuth();
  if (!auth) {
    throw new Error('Firebase authentication is not configured.');
  }

  emit({ loading: true, error: null });
  try {
    const cred = await createUserWithEmailAndPassword(auth, params.email.trim(), params.password);
    const trimmedName = params.name?.trim() || '';
    if (trimmedName) {
      await updateProfile(cred.user, { displayName: trimmedName });
    }
    return await syncWithBackend(cred.user, true);
  } catch (err) {
    const msg = mapFirebaseAuthError(err);
    emit({ user: null, loading: false, error: msg, initialized: true });
    throw new Error(msg);
  }
}

export async function loginWithEmail(params: {
  email: string;
  password: string;
  remember?: boolean;
}): Promise<AppUser> {
  const auth = getFirebaseAuth();
  if (!auth) {
    throw new Error('Firebase authentication is not configured.');
  }

  emit({ loading: true, error: null });
  try {
    await setPersistence(
      auth,
      params.remember === false ? browserSessionPersistence : browserLocalPersistence
    );
    const cred = await signInWithEmailAndPassword(auth, params.email.trim(), params.password);
    return await syncWithBackend(cred.user, false);
  } catch (err) {
    const msg = mapFirebaseAuthError(err);
    emit({ user: null, loading: false, error: msg, initialized: true });
    throw new Error(msg);
  }
}

export async function loginWithGoogle(): Promise<AppUser> {
  const auth = getFirebaseAuth();
  if (!auth) {
    throw new Error('Firebase authentication is not configured.');
  }

  emit({ loading: true, error: null });
  try {
    const cred = await signInWithPopup(auth, googleProvider);
    return await syncWithBackend(cred.user, false);
  } catch (err) {
    const msg = mapFirebaseAuthError(err);
    emit({ user: null, loading: false, error: msg, initialized: true });
    throw new Error(msg);
  }
}

export async function sendPasswordReset(email: string): Promise<void> {
  const auth = getFirebaseAuth();
  if (!auth) {
    throw new Error('Firebase authentication is not configured.');
  }
  try {
    await sendPasswordResetEmail(auth, email.trim());
  } catch (err) {
    throw new Error(mapFirebaseAuthError(err));
  }
}

export async function logout(): Promise<void> {
  clearLegacyLocalUser();
  // Clear opaque first-party referral cookie on logout to avoid cross-account leakage on shared devices
  try {
    await fetch('/api/referral-session.php?action=clear_visitor', {
      method: 'POST',
      credentials: 'same-origin',
    });
  } catch {
    // Non-blocking: logout must always succeed
  }
  const auth = getFirebaseAuth();
  if (auth) {
    await signOut(auth);
  }
  emit({ user: null, loading: false, error: null, initialized: true });
}

export function updateLocalUserProfile(patch: Partial<AppUser>): void {
  if (!state.user) return;
  emit({ user: { ...state.user, ...patch } });
}

export async function updateUserPhoto(photoUrl: string): Promise<void> {
  const auth = getFirebaseAuth();
  if (!auth?.currentUser) {
    throw new Error('Please sign in again to update your profile photo.');
  }
  await apiRequest<{ ok: boolean; photo_url: string | null }>('/api/account.php?action=update_photo', {
    method: 'POST',
    auth: true,
    body: { photo_url: photoUrl },
  });
  try {
    await updateProfile(auth.currentUser, { photoURL: photoUrl });
  } catch {
    // Non-fatal: DB is authoritative
  }
  updateLocalUserProfile({ photo_url: photoUrl });
}

export async function updateUserPhone(phone: string): Promise<string> {
  const res = await apiRequest<{ ok: boolean; phone: string }>('/api/account.php?action=update_phone', {
    method: 'POST',
    auth: true,
    body: { phone },
  });
  updateLocalUserProfile({ phone: res.phone });
  return res.phone;
}

export async function refreshAuthUser(): Promise<AppUser | null> {
  const auth = getFirebaseAuth();
  if (!auth?.currentUser) return null;
  await auth.currentUser.reload();
  return syncWithBackend(auth.currentUser, true);
}

export async function sendVerificationEmail(): Promise<void> {
  const auth = getFirebaseAuth();
  if (!auth?.currentUser) {
    throw new Error('Please sign in again to verify your email.');
  }
  try {
    await sendEmailVerification(auth.currentUser);
  } catch (err) {
    throw new Error(mapFirebaseAuthError(err));
  }
}
