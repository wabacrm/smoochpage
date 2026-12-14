import { useEffect, useState } from 'react';

/**
 * Brief shimmer skeleton while fonts and layout settle on route mount
 * so pages fade in smoothly without jagged pop-in.
 */
export function usePageReady(delayMs = 240): boolean {
  const [ready, setReady] = useState(false);

  useEffect(() => {
    setReady(false);
    const t = window.setTimeout(() => setReady(true), delayMs);
    return () => window.clearTimeout(t);
  }, [delayMs]);

  return ready;
}
