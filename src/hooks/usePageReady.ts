import { useEffect, useState } from 'react';

/**
 * Brief shimmer skeleton while fonts, route state, or a newly selected
 * template settle. Pass `resetKey` (e.g. product slug) so switching between
 * templates on the same route replays the skeleton cleanly.
 */
export function usePageReady(delayMs = 200, resetKey?: string): boolean {
  const [readyKey, setReadyKey] = useState<string | null>(null);
  const key = resetKey ?? '__mount__';

  useEffect(() => {
    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    const wait = prefersReduced ? 0 : delayMs;
    const t = window.setTimeout(() => setReadyKey(key), wait);
    return () => window.clearTimeout(t);
  }, [delayMs, key]);

  return readyKey === key;
}
