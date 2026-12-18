import { createContext, useContext, useCallback, useEffect, useState } from 'react';

export const DraftOwner = createContext<string | null>(null);

/**
 * Shared local draft persistence hook for code-driven templates.
 * Never stores payment secrets or server tokens; isolates draft state by templateId.
 */
export function useTemplateDraft<T extends Record<string, unknown>>(
  templateId: string,
  initialValue: T
): [T, (updater: T | ((prev: T) => T)) => void, () => void] {
  const user = useContext(DraftOwner);
  const guestKey = `smooch_guest_${templateId}`;
  const storageKey = user ? `smooch_tpl_draft_${user}:${templateId}` : guestKey;

  // A draft begun as a guest stays in this tab, even after login. This
  // prevents an in-progress guest edit from overwriting a saved account draft.
  const [startedAsGuest] = useState(!user);
  const [draft, setDraftState] = useState<T>(() => {
    if (typeof window === 'undefined') return initialValue;
    try {
      const raw = window.sessionStorage.getItem(storageKey)
        ?? (user ? window.localStorage.getItem(storageKey) : null);
      if (!raw) return initialValue;
      const parsed = JSON.parse(raw) as Partial<T>;
      if (parsed && typeof parsed === 'object') {
        return { ...initialValue, ...parsed };
      }
    } catch {
      // Ignore corrupt draft storage and fall back cleanly
    }
    return initialValue;
  });

  const [tabOnly] = useState(() => {
    try { return startedAsGuest || window.sessionStorage.getItem(storageKey) !== null; }
    catch { return true; }
  });

  useEffect(() => {
    if (typeof window === 'undefined') return;
    try {
      (tabOnly ? window.sessionStorage : window.localStorage).setItem(storageKey, JSON.stringify(draft, (key, value) =>
        /^(passcode|pin|password)$/i.test(key) ? undefined : value));
    } catch {
      // Still available in the mounted editor if the browser denied storage.
    } finally {
      if (user) {
        try { window.sessionStorage.removeItem(guestKey); } catch { /* storage disabled */ }
      }
    }
  }, [storageKey, draft, user, guestKey, tabOnly]);

  const setDraft = useCallback((updater: T | ((prev: T) => T)) => {
    setDraftState((prev) => (typeof updater === 'function' ? updater(prev) : updater));
  }, []);

  const clearDraft = useCallback(() => {
    setDraftState(initialValue);
    if (typeof window !== 'undefined') {
      try {
        (tabOnly ? window.sessionStorage : window.localStorage).removeItem(storageKey);
      } catch {
        // Ignore
      }
    }
  }, [storageKey, initialValue, tabOnly]);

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
