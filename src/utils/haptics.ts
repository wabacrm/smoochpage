const patterns = {
  tap: 10, key: 8, pop: [15,30,20], wax: [15,25,40], slap: [35,20,15],
  celebrate: [25,35,25,35,65], heat: 6, stamp: 35,
  boom: [45,40,20,30,12], rattle: [12,18,12,18,12,18,30], ring: [90,60,90], tick: 5, heart: [18,70,26]
}
export function haptic(kind: keyof typeof patterns = 'tap') {
  try {
    if (typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return
    if (typeof navigator !== 'undefined') navigator.vibrate?.(patterns[kind])
  } catch { /* Optional device capability */ }
}
