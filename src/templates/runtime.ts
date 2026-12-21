import { apiRequest, ApiError } from '../lib/api';
import { createContext, useContext, useCallback, useEffect, useRef, useState } from 'react';

export const DraftOwner = createContext<string | null>(null);

export type DraftSaveState = 'idle' | 'guest' | 'loading' | 'saving' | 'saved' | 'error' | 'conflict';

export interface DraftStatus {
  state: DraftSaveState;
  message: string | null;
  savedAt: number | null;
}

const statusListeners = new Map<string, Set<(s: DraftStatus) => void>>();
const statusCache = new Map<string, DraftStatus>();

function publishDraftStatus(key: string, next: DraftStatus): void {
  statusCache.set(key, next);
  const subs = statusListeners.get(key);
  if (subs) {
    for (const fn of subs) fn(next);
  }
}

export function useTemplateDraftStatus(templateId: string): DraftStatus {
  const user = useContext(DraftOwner);
  const busKey = `${user ?? 'guest'}:${templateId}`;
  const [status, setStatus] = useState<DraftStatus>(
    () => statusCache.get(busKey) ?? { state: user ? 'idle' : 'guest', message: null, savedAt: null }
  );

  useEffect(() => {
    let set = statusListeners.get(busKey);
    if (!set) {
      set = new Set();
      statusListeners.set(busKey, set);
    }
    set.add(setStatus);
    setStatus(statusCache.get(busKey) ?? { state: user ? 'idle' : 'guest', message: null, savedAt: null });
    return () => {
      set?.delete(setStatus);
    };
  }, [busKey, user]);

  return status;
}

const SECRET_KEY_RE = /^(passcode|pin|password|pc)$/i;

function serializeSafeDraft<T>(value: T): string {
  return JSON.stringify(value, (key, field) => (SECRET_KEY_RE.test(key) ? undefined : field));
}

function safeReadSession(key: string): string | null {
  try {
    return typeof window !== 'undefined' ? window.sessionStorage.getItem(key) : null;
  } catch {
    return null;
  }
}

function safeWriteSession(key: string, value: string): boolean {
  try {
    if (typeof window === 'undefined') return false;
    window.sessionStorage.setItem(key, value);
    return true;
  } catch {
    return false;
  }
}

function safeRemoveSession(key: string): void {
  try {
    if (typeof window !== 'undefined') window.sessionStorage.removeItem(key);
  } catch {
    // ignore
  }
}

function safeReadLocal(key: string): string | null {
  try {
    return typeof window !== 'undefined' ? window.localStorage.getItem(key) : null;
  } catch {
    return null;
  }
}

function safeRemoveLocal(key: string): void {
  try {
    if (typeof window !== 'undefined') window.localStorage.removeItem(key);
  } catch {
    // ignore
  }
}

/**
 * Local-guest / database-backed signed-in draft persistence for native templates.
 * Preserves existing [draft, setDraft, clearDraft] signature across all builders.
 */
export function useTemplateDraft<T extends Record<string, unknown>>(
  templateId: string,
  initialValue: T
): [T, (updater: T | ((prev: T) => T)) => void, () => void] {
  const user = useContext(DraftOwner);
  const guestKey = `sp_draft_v1:${templateId}`;
  const storageKey = user ? `sp_draft_v1:${user}:${templateId}` : guestKey;
  const busKey = `${user ?? 'guest'}:${templateId}`;

  // Freeze whether this mounted editor session began as a guest so signing in mid-edit
  // promotes edits into the dedicated `native:guest:` slot rather than silently overwriting
  // an existing account draft from another device.
  const [startedAsGuest] = useState(!user);
  const [hadInitialLocal] = useState(() => {
    const sess = safeReadSession(storageKey) ?? (!user ? null : safeReadSession(guestKey));
    const legacy = user ? safeReadLocal(storageKey) : null;
    return {
      sessionRaw: sess,
      legacyRaw: legacy,
      wasDirty: safeReadSession(`${storageKey}:dirty`) === '1',
      wasHandoff: safeReadSession(`${storageKey}:handoff`) === '1',
    };
  });

  const [draft, setDraftState] = useState<T>(() => {
    const raw = hadInitialLocal.sessionRaw ?? hadInitialLocal.legacyRaw;
    if (!raw) return initialValue;
    try {
      const parsed = JSON.parse(raw) as Partial<T>;
      if (parsed && typeof parsed === 'object') {
        return { ...initialValue, ...parsed };
      }
    } catch {
      // Ignore corrupt stored JSON
    }
    return initialValue;
  });

  const handoffRef = useRef<boolean>(startedAsGuest || hadInitialLocal.wasHandoff);
  const editsRef = useRef<number>(0);
  const latestRef = useRef<T>(draft);
  const versionRef = useRef<number>(0);
  const queueRef = useRef<Promise<void>>(Promise.resolve());
  const clearedRef = useRef<boolean>(false);
  const [syncedKey, setSyncedKey] = useState<string>('');
  const [activeHandoff, setActiveHandoff] = useState<boolean>(handoffRef.current);

  const buildUrl = useCallback(
    (owner: string, useHandoff: boolean) =>
      `/api/native-drafts.php?${new URLSearchParams({
        owner,
        template: templateId,
        handoff: useHandoff ? '1' : '0',
      }).toString()}`,
    [templateId]
  );

  const currentUrl = user ? buildUrl(user, activeHandoff) : '';
  const initialJsonRef = useRef<string>(serializeSafeDraft(initialValue));

  // Initial authenticated load from MySQL (never overwrites newer typing or dirty recovery copy).
  useEffect(() => {
    if (!user) {
      publishDraftStatus(busKey, {
        state: 'guest',
        message: 'Saved in this tab — sign in to save to your account.',
        savedAt: null,
      });
      return;
    }

    let active = true;
    const owner = user;
    const beforeEdits = editsRef.current;
    const loadUrl = buildUrl(owner, handoffRef.current);
    publishDraftStatus(busKey, { state: 'loading', message: 'Loading draft…', savedAt: null });

    async function load() {
      try {
        const result = await apiRequest<{
          payload: Partial<T> | null;
          revision: number;
          source?: 'account' | 'guest_handoff' | 'none';
        }>(loadUrl, { auth: true });

        if (!active) return;

        // If the server fell back to a guest_handoff slot from another device,
        // keep saving into that same slot so revisions stay strictly aligned.
        if (result.source === 'guest_handoff' && !handoffRef.current) {
          handoffRef.current = true;
          setActiveHandoff(true);
          safeWriteSession(`${storageKey}:handoff`, '1');
        }

        const serverRevision = Number(result.revision) || 0;
        const expectedRaw = safeReadSession(`${storageKey}:revision`);
        const expectedRevision = expectedRaw !== null ? Number(expectedRaw) : null;
        const hasPendingLocal =
          Boolean(hadInitialLocal.sessionRaw && hadInitialLocal.wasDirty) ||
          Boolean(hadInitialLocal.legacyRaw && !result.payload) ||
          startedAsGuest ||
          editsRef.current > beforeEdits;

        if (
          hasPendingLocal &&
          !startedAsGuest &&
          hadInitialLocal.wasDirty &&
          expectedRevision !== null &&
          serverRevision !== expectedRevision
        ) {
          versionRef.current = serverRevision;
          publishDraftStatus(busKey, {
            state: 'conflict',
            message: 'A newer draft exists in another tab or device. Your local edits are kept safe in this tab.',
            savedAt: null,
          });
          return;
        }

        versionRef.current = serverRevision;
        safeWriteSession(`${storageKey}:revision`, String(serverRevision));

        if (result.payload && editsRef.current === beforeEdits && !startedAsGuest && !hadInitialLocal.wasDirty) {
          const restored = { ...initialValue, ...result.payload };
          latestRef.current = restored;
          setDraftState(restored);
        }

        setSyncedKey(owner);
        publishDraftStatus(busKey, {
          state: serverRevision > 0 && !hasPendingLocal ? 'saved' : 'idle',
          message: serverRevision > 0 && !hasPendingLocal ? 'Saved to your account' : null,
          savedAt: serverRevision > 0 ? serverRevision * 1000 : null,
        });
      } catch (err) {
        if (!active) return;
        const msg =
          err instanceof ApiError && err.status === 503
            ? 'Cloud draft storage is temporarily unavailable. Your draft is kept safely in this tab.'
            : 'Could not reach cloud drafts. Your edits are kept safely in this tab.';
        publishDraftStatus(busKey, { state: 'error', message: msg, savedAt: null });
      }
    }

    void load();
    return () => {
      active = false;
    };
    // Intentionally run once per signed-in owner + template mount.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user, templateId, buildUrl, storageKey, busKey]);

  // Persist locally immediately, and debounce server saves when authenticated.
  useEffect(() => {
    latestRef.current = draft;
    const serialized = serializeSafeDraft(draft);
    const isDefault = serialized === initialJsonRef.current;

    if (!user) {
      if (!isDefault || editsRef.current > 0) {
        safeWriteSession(guestKey, serialized);
        safeWriteSession(`${guestKey}:dirty`, '1');
      }
      publishDraftStatus(busKey, {
        state: 'guest',
        message: 'Saved in this tab — sign in to save to your account.',
        savedAt: null,
      });
      return;
    }

    // Wait until initial server load finishes (unless user already typed before load completed).
    if (syncedKey !== user) {
      if (editsRef.current > 0 || startedAsGuest || hadInitialLocal.wasDirty) {
        safeWriteSession(storageKey, serialized);
        safeWriteSession(`${storageKey}:dirty`, '1');
      }
      return;
    }

    // Skip spurious initial write when simply rendering defaults or freshly loaded DB state.
    if (
      !clearedRef.current &&
      editsRef.current === 0 &&
      !startedAsGuest &&
      !hadInitialLocal.wasDirty &&
      !hadInitialLocal.legacyRaw
    ) {
      return;
    }
    if (!clearedRef.current && isDefault && versionRef.current === 0 && editsRef.current === 0) {
      return;
    }

    clearedRef.current = false;

    // Keep recovery copy synchronously before the autosave timer fires.
    safeWriteSession(storageKey, serialized);
    safeWriteSession(`${storageKey}:dirty`, '1');
    safeWriteSession(`${storageKey}:revision`, String(versionRef.current));
    if (handoffRef.current) {
      safeWriteSession(`${storageKey}:handoff`, '1');
    }

    let active = true;
    const saveUrl = buildUrl(user, handoffRef.current);
    const timer = window.setTimeout(() => {
      publishDraftStatus(busKey, { state: 'saving', message: 'Saving draft…', savedAt: null });
      queueRef.current = queueRef.current
        .then(async () => {
          if (!active) return;
          const res = await apiRequest<{ revision: number; saved_at?: number }>(saveUrl, {
            method: 'POST',
            auth: true,
            body: { revision: versionRef.current, payload: JSON.parse(serialized) },
          });
          versionRef.current = Number(res.revision) || versionRef.current + 1;
          safeWriteSession(`${storageKey}:revision`, String(versionRef.current));

          // Clear browser-only recovery copies ONLY after server acknowledged the exact snapshot.
          if (active && serializeSafeDraft(latestRef.current) === serialized) {
            safeRemoveLocal(storageKey);
            if (startedAsGuest) safeRemoveSession(guestKey);
            safeRemoveSession(storageKey);
            safeRemoveSession(`${storageKey}:dirty`);
          }

          publishDraftStatus(busKey, {
            state: 'saved',
            message: 'Saved to your account',
            savedAt: Date.now(),
          });
        })
        .catch((err) => {
          if (err instanceof ApiError && err.status === 409) {
            publishDraftStatus(busKey, {
              state: 'conflict',
              message: 'A newer draft exists in another tab or device. Local edits are preserved here.',
              savedAt: null,
            });
            return;
          }
          if (err instanceof ApiError && err.status === 413) {
            publishDraftStatus(busKey, {
              state: 'error',
              message: 'Draft is too large to sync (over 2 MB). Try smaller photos — edits remain in this tab.',
              savedAt: null,
            });
            return;
          }
          const msg =
            err instanceof ApiError
              ? err.message
              : 'Could not save draft to your account. Your edits are kept safe in this tab.';
          publishDraftStatus(busKey, { state: 'error', message: msg, savedAt: null });
        });
    }, 450);

    return () => {
      active = false;
      window.clearTimeout(timer);
    };
    // currentUrl captures user + activeHandoff safely.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [draft, user, currentUrl, syncedKey, storageKey, guestKey, busKey, buildUrl]);

  const setDraft = useCallback((updater: T | ((prev: T) => T)) => {
    editsRef.current += 1;
    setDraftState(updater);
  }, []);

  const clearDraft = useCallback(() => {
    clearedRef.current = true;
    editsRef.current += 1;
    latestRef.current = initialValue;
    setDraftState(initialValue);
    safeRemoveSession(storageKey);
    safeRemoveSession(`${storageKey}:dirty`);
    safeRemoveSession(`${storageKey}:revision`);
    safeRemoveSession(`${storageKey}:handoff`);
    safeRemoveSession(guestKey);
    safeRemoveLocal(storageKey);

    if (user) {
      const delUrl = buildUrl(user, handoffRef.current);
      void apiRequest(delUrl, { method: 'DELETE', auth: true })
        .then(() => {
          versionRef.current = 0;
          publishDraftStatus(busKey, { state: 'idle', message: null, savedAt: null });
        })
        .catch(() => {
          publishDraftStatus(busKey, {
            state: 'error',
            message: 'Reset locally, but could not clear the saved cloud draft yet.',
            savedAt: null,
          });
        });
    }
  }, [initialValue, storageKey, guestKey, user, buildUrl, busKey]);

  return [draft, setDraft, clearDraft];
}

/**
 * Computes active scene indices, automatically skipping optional scenes whose
 * condition is met (e.g. Scene 6 Fairy-Light Memory Gallery when photos.length === 0).
 */
export function resolveActiveScenes<T extends { id: string; optional?: boolean }>(
  scenes: T[],
  skipIds: Set<string>
): T[] {
  return scenes.filter((s) => !(s.optional && skipIds.has(s.id)));
}
