import { useCallback, useEffect, useState } from 'react';

/**
 * Shared local draft persistence hook for code-driven templates.
 * Never stores payment secrets or server tokens; isolates draft state by templateId.
 */
export function useTemplateDraft<T extends Record<string, unknown>>(
  templateId: string,
  initialValue: T
): [T, (updater: T | ((prev: T) => T)) => void, () => void] {
  const storageKey = `smooch_tpl_draft_${templateId}`;

  const [draft, setDraftState] = useState<T>(() => {
    if (typeof window === 'undefined') return initialValue;
    try {
      const raw = window.localStorage.getItem(storageKey);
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

  useEffect(() => {
    if (typeof window === 'undefined') return;
    try {
      window.localStorage.setItem(storageKey, JSON.stringify(draft));
    } catch {
      // Ignore storage quota errors
    }
  }, [storageKey, draft]);

  const setDraft = useCallback((updater: T | ((prev: T) => T)) => {
    setDraftState((prev) => (typeof updater === 'function' ? updater(prev) : updater));
  }, []);

  const clearDraft = useCallback(() => {
    setDraftState(initialValue);
    if (typeof window !== 'undefined') {
      try {
        window.localStorage.removeItem(storageKey);
      } catch {
        // Ignore
      }
    }
  }, [storageKey, initialValue]);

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
