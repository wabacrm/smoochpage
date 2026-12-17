import { useEffect, useState } from 'react';

export type CreativeDeviceTier = 'low' | 'mid' | 'high';

export interface CreativeCapabilities {
  tier: CreativeDeviceTier;
  webglSupported: boolean;
  reducedMotion: boolean;
  dpr: [number, number];
}

function detectWebGL(): boolean {
  if (typeof document === 'undefined') return false;
  try {
    const canvas = document.createElement('canvas');
    return Boolean(canvas.getContext('webgl2') || canvas.getContext('webgl'));
  } catch {
    return false;
  }
}

export function getCreativeCapabilities(): CreativeCapabilities {
  const reducedMotion =
    typeof window !== 'undefined' &&
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  const webglSupported = detectWebGL();
  if (!webglSupported) {
    return { tier: 'low', webglSupported: false, reducedMotion, dpr: [1, 1] };
  }

  const nav = typeof navigator !== 'undefined' ? (navigator as Navigator & { deviceMemory?: number }) : undefined;
  const mem = nav?.deviceMemory ?? 4;
  const cores = nav?.hardwareConcurrency ?? 4;

  if (mem <= 2 || cores <= 2) {
    return { tier: 'low', webglSupported: true, reducedMotion, dpr: [1, 1.25] };
  }
  if (mem >= 6 && cores >= 6 && !reducedMotion) {
    return { tier: 'high', webglSupported: true, reducedMotion, dpr: [1, 2] };
  }
  return { tier: 'mid', webglSupported: true, reducedMotion, dpr: [1, 1.5] };
}

export function useCreativeCapabilities(): CreativeCapabilities {
  const [caps, setCaps] = useState<CreativeCapabilities>(() => getCreativeCapabilities());

  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return;
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    const onChange = () => setCaps(getCreativeCapabilities());
    mq.addEventListener?.('change', onChange);
    return () => mq.removeEventListener?.('change', onChange);
  }, []);

  return caps;
}
