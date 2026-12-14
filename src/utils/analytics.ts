let initPromise: Promise<void> | null = null;
let loadedProviders = false;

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
  '/mohit/account',
  '/mohit/analytics',
  '/mohit/create',
];

const PUBLIC_ROUTE_EXACT = new Set([
  '/',
  '/about',
  '/pricing',
  '/privacy-policy',
  '/terms',
  '/refund-policy',
  '/contact',
  '/mohit',
  '/mohit/templates',
  '/mohit/auth',
  '/mohit/start',
]);

const PUBLIC_ROUTE_PREFIXES = ['/mohit/templates/', '/mohit/demo/'];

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
  const clean = (pathname || '/').split(/[?#]/, 1)[0].toLowerCase() || '/';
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

export function resetTrackingForTests(): void {
  initPromise = null;
  loadedProviders = false;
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
