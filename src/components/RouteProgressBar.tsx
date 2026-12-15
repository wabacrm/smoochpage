import React, { useEffect, useState } from 'react';
import { useLocation } from 'react-router-dom';

type Listener = () => void;
const listeners = new Set<Listener>();

/** Immediately pulses the top loading bar when a button starts a navigation or redirect. */
export function triggerNavigationPulse(): void {
  listeners.forEach((fn) => fn());
}

/**
 * Global route progress shimmer bar + scroll-to-top restoration.
 * Ensures every navigation, redirect, and product switch feels responsive
 * and jumps cleanly to the top hero (while preserving #hash anchors).
 */
export const RouteProgressBar: React.FC = () => {
  const { pathname, search, hash } = useLocation();
  const [active, setActive] = useState(false);

  useEffect(() => {
    if (!hash) {
      window.scrollTo({ top: 0, behavior: 'auto' });
    }
    setActive(true);
    const t = window.setTimeout(() => setActive(false), 320);
    return () => window.clearTimeout(t);
  }, [pathname, search, hash]);

  useEffect(() => {
    let timer: number | null = null;
    const onPulse = () => {
      setActive(true);
      if (timer !== null) window.clearTimeout(timer);
      timer = window.setTimeout(() => setActive(false), 450);
    };
    listeners.add(onPulse);
    return () => {
      listeners.delete(onPulse);
      if (timer !== null) window.clearTimeout(timer);
    };
  }, []);

  if (!active) return null;
  return <div className="m-route-progress" role="progressbar" aria-label="Loading page" />;
};
