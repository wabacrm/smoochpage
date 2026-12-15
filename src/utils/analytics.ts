let initPromise: Promise<void> | null = null;
let loadedProviders = false;
let activeGa4Id: string | null = null;
let historyHookInstalled = false;
let lastGatedPath: string | null = null;
let lastAllowed: boolean | null = null;

// Routes where no third-party tracking may run (recipient cards, private account/creation flows,
// authentication, admin and the classic studio where private photos and notes are entered).
const PRIVATE_ROUTE_PREFIXES = [
  '/sorry',
  '/miss',
  '/thanks',
  '/bday',
  '/love',
  '/cheer',
  '/loveos',
  '/bestie',
  '/membook',
  '/diwali',
  '/dinner',
  '/admin',
  '/account',
  '/analytics',
  '/create',
  '/auth',
  '/start',
  '/notifications',
  '/old',
  // Legacy storefront prefix: always redirected, never tracked on its own
  '/mohit',
];

const PUBLIC_ROUTE_EXACT = new Set([
  '/',
  '/templates',
  '/about',
  '/pricing',
  '/privacy-policy',
  '/terms',
  '/refund-policy',
  '/contact',
]);

const PUBLIC_ROUTE_PREFIXES = ['/templates/', '/demo/'];

declare global {
  interface Window {
    fbq?: ((...args: unknown[]) => void) & {
      callMethod?: (...args: unknown[]) => void;
      queue?: unknown[];
      push?: (...args: unknown[]) => void;
      loaded?: boolean;
      version?: string;
    };
    _fbq?: unknown;
    gtag?: (...args: unknown[]) => void;
    dataLayer?: unknown[];
    clarity?: ((...args: unknown[]) => void) & { q?: unknown[] };
  }
}

export function isValidMetaPixelId(value: unknown): value is string {
  return typeof value === 'string' && /^\d{5,20}$/.test(value.trim());
}

export function isValidGa4Id(value: unknown): value is string {
  return typeof value === 'string' && /^G-[A-Z0-9]{4,16}$/.test(value.trim());
}

export function isValidClarityId(value: unknown): value is string {
  return typeof value === 'string' && /^[A-Za-z0-9]{6,20}$/.test(value.trim());
}

export function isPrivateOrRecipientPath(pathname: string): boolean {
  let clean = (pathname || '/').split(/[?#]/, 1)[0].toLowerCase() || '/';
  if (clean.length > 1) clean = clean.replace(/\/+$/, '') || '/';
  if (
    PRIVATE_ROUTE_PREFIXES.some(
      (prefix) => clean === prefix || clean.startsWith(`${prefix}/`)
    )
  ) {
    return true;
  }
  if (
    PUBLIC_ROUTE_EXACT.has(clean) ||
    PUBLIC_ROUTE_PREFIXES.some((prefix) => clean.startsWith(prefix))
  ) {
    return false;
  }
  // Wildcard `/:templateParam/*` can resolve to a recipient card; treat unknown paths as private
  return true;
}

export function shouldAllowTracking(
  pathname: string,
  nav?: { doNotTrack?: string | null; globalPrivacyControl?: boolean } | null
): boolean {
  if (isPrivateOrRecipientPath(pathname)) {
    return false;
  }
  const n = nav ?? (typeof navigator !== 'undefined' ? navigator : null);
  if (n) {
    if (n.doNotTrack === '1') return false;
    if ((n as { globalPrivacyControl?: boolean }).globalPrivacyControl === true) {
      return false;
    }
  }
  return true;
}

function appendExternalScript(id: string, src: string): void {
  if (document.getElementById(id)) return;
  const s = document.createElement('script');
  s.id = id;
  s.async = true;
  s.src = src;
  document.head.appendChild(s);
}

export function injectMetaPixel(pixelId: string): boolean {
  if (!isValidMetaPixelId(pixelId)) return false;
  if (document.getElementById('rz-meta-pixel')) return true;
  const cleanId = pixelId.trim();

  if (typeof window.fbq !== 'function') {
    const queue: unknown[] = [];
    const fbq = function (...args: unknown[]) {
      if (fbq.callMethod) {
        fbq.callMethod(...args);
      } else {
        queue.push(args);
      }
    } as NonNullable<Window['fbq']>;
    fbq.queue = queue;
    fbq.push = fbq;
    fbq.loaded = true;
    fbq.version = '2.0';
    window.fbq = fbq;
    window._fbq = fbq;
  }
  // SPA route changes are gated in applyRouteTrackingGate(); never let the pixel auto-track history changes.
  (window.fbq as unknown as { disablePushState?: boolean }).disablePushState = true;

  appendExternalScript('rz-meta-pixel', 'https://connect.facebook.net/en_US/fbevents.js');
  window.fbq('init', cleanId);
  window.fbq('track', 'PageView');
  return true;
}

export function injectGA4(ga4Id: string): boolean {
  if (!isValidGa4Id(ga4Id)) return false;
  if (document.getElementById('rz-ga4')) return true;
  const cleanId = ga4Id.trim();

  window.dataLayer = window.dataLayer || [];
  if (typeof window.gtag !== 'function') {
    window.gtag = function gtag(...args: unknown[]) {
      // GA4 gtag expects Arguments-like entries in dataLayer
      window.dataLayer?.push(args);
    };
  }

  appendExternalScript(
    'rz-ga4',
    `https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(cleanId)}`
  );
  window.gtag('js', new Date());
  activeGa4Id = cleanId;
  setGa4Disabled(!shouldAllowTracking(window.location.pathname));
  window.gtag('config', cleanId);
  return true;
}

export function injectClarity(clarityId: string): boolean {
  if (!isValidClarityId(clarityId)) return false;
  if (document.getElementById('rz-clarity')) return true;
  const cleanId = clarityId.trim();

  if (typeof window.clarity !== 'function') {
    const q: unknown[] = [];
    const clarity = function (...args: unknown[]) {
      q.push(args);
    } as NonNullable<Window['clarity']>;
    clarity.q = q;
    window.clarity = clarity;
  }

  appendExternalScript('rz-clarity', `https://www.clarity.ms/tag/${encodeURIComponent(cleanId)}`);
  return true;
}

function setGa4Disabled(disabled: boolean): void {
  if (!activeGa4Id) return;
  (window as unknown as Record<string, unknown>)[`ga-disable-${activeGa4Id}`] = disabled;
}

/**
 * Enforces the private-route rules after providers have loaded. Called on every SPA navigation
 * (and synchronously from the history hook, before GA4 can observe the new URL):
 *  - private route: GA4 hits disabled, Clarity recording stopped, no Meta PageView
 *  - public route:  GA4 re-enabled, Clarity resumed, one Meta PageView per path change
 */
export function applyRouteTrackingGate(pathname: string): void {
  if (typeof window === 'undefined') return;
  const allowed = shouldAllowTracking(pathname);
  setGa4Disabled(!allowed);
  if (typeof window.clarity === 'function' && lastAllowed !== null && lastAllowed !== allowed) {
    try {
      window.clarity(allowed ? 'start' : 'stop');
    } catch {
      // ignore
    }
  }
  lastAllowed = allowed;
  if (allowed && loadedProviders && lastGatedPath !== null && lastGatedPath !== pathname && typeof window.fbq === 'function') {
    try {
      window.fbq('track', 'PageView');
    } catch {
      // ignore
    }
  }
  lastGatedPath = pathname;
}

function installHistoryGate(): void {
  if (historyHookInstalled || typeof window === 'undefined' || !window.history) return;
  historyHookInstalled = true;
  const wrap = (method: 'pushState' | 'replaceState') => {
    const original = window.history[method].bind(window.history);
    window.history[method] = ((data: unknown, unused: string, url?: string | URL | null) => {
      if (url !== undefined && url !== null) {
        try {
          const next = new URL(String(url), window.location.href);
          // Disable before the URL changes so GA4 history listeners never send a hit for a private page.
          if (!shouldAllowTracking(next.pathname)) setGa4Disabled(true);
        } catch {
          // ignore malformed URLs; router will handle them
        }
      }
      return original(data, unused, url);
    }) as History[typeof method];
  };
  wrap('pushState');
  wrap('replaceState');
  window.addEventListener('popstate', () => applyRouteTrackingGate(window.location.pathname));
}

export function resetTrackingForTests(): void {
  initPromise = null;
  loadedProviders = false;
  activeGa4Id = null;
  lastGatedPath = null;
  lastAllowed = null;
}

export async function initTracking(pathname?: string): Promise<void> {
  if (typeof window === 'undefined') return;
  const currentPath = pathname ?? window.location.pathname;
  if (!shouldAllowTracking(currentPath)) {
    return;
  }
  if (loadedProviders) return;
  if (initPromise) return initPromise;

  initPromise = (async () => {
    try {
      const res = await fetch('/api/admin.php?action=public_settings');
      if (!res.ok) {
        return;
      }
      const data = (await res.json()) as Record<string, unknown>;
      if (!shouldAllowTracking(window.location.pathname)) {
        return;
      }
      let anyLoaded = false;
      installHistoryGate();
      if (isValidMetaPixelId(data?.meta_pixel_id)) {
        anyLoaded = injectMetaPixel(data.meta_pixel_id) || anyLoaded;
      }
      if (isValidGa4Id(data?.ga4_id)) {
        anyLoaded = injectGA4(data.ga4_id) || anyLoaded;
      }
      if (isValidClarityId(data?.clarity_id)) {
        anyLoaded = injectClarity(data.clarity_id) || anyLoaded;
      }
      loadedProviders = true;
      lastGatedPath = window.location.pathname;
      lastAllowed = true;
      void anyLoaded;
    } catch {
      // Allow retry on next navigation if transient network failure occurs
    } finally {
      if (!loadedProviders) {
        initPromise = null;
      }
    }
  })();

  return initPromise;
}

export function trackEvent(
  eventName: 'ViewContent' | 'InitiateCheckout' | 'Purchase' | 'Lead' | 'Share',
  params: Record<string, unknown> = {}
): void {
  if (typeof window === 'undefined') return;
  if (!shouldAllowTracking(window.location.pathname)) return;
  try {
    if (typeof window.fbq === 'function') {
      window.fbq('track', eventName, params);
    }
    if (typeof window.gtag === 'function') {
      const gaMap: Record<string, string> = {
        ViewContent: 'view_item',
        InitiateCheckout: 'begin_checkout',
        Purchase: 'purchase',
        Lead: 'generate_lead',
        Share: 'share',
      };
      window.gtag('event', gaMap[eventName] || eventName, params);
    }
  } catch {
    // never block UX on analytics
  }
}
