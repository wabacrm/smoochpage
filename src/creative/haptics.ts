export type HapticPattern = 'tap' | 'heart' | 'pop' | 'celebrate';

const PATTERNS: Record<HapticPattern, number | number[]> = {
  tap: 12,
  heart: [18, 45, 24],
  pop: [10, 20, 14],
  celebrate: [20, 40, 20, 40, 35],
};

/**
 * Triggers subtle mobile haptic feedback when supported, degrading silently
 * on desktop/iOS Safari or when reduced-motion is preferred.
 */
export function triggerHaptic(pattern: HapticPattern = 'tap'): void {
  if (typeof window === 'undefined' || typeof navigator === 'undefined') return;
  if (
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches
  ) {
    return;
  }
  if (typeof navigator.vibrate === 'function') {
    try {
      navigator.vibrate(PATTERNS[pattern]);
    } catch {
      // Ignore unsupported vibration calls
    }
  }
}
