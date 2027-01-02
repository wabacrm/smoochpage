let initPromise: Promise<void> | null = null;
let loadedProviders = false;
let activeGa4Id: string | null = null;
let ga4Ready: Promise<void> | null = null;
let ga4Quiet = false; // set up on a counted private page, so no public page view has been sent yet
let historyHookInstalled = false;
let lastGatedPath: string | null = null;
let lastAllowed: boolean | null = null;
const trackedPurchases = new Set<string>();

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
  '/partner',
  '/r',
  '/account',
  '/analytics',
  '/create',
  '/auth',
  '/start',
  '/notifications',
  '/old',
  '/special',
  '/bouquet/create',
  '/bouquet/preview',
  '/bouquet/checkout',
  '/b',
  // Legacy storefront prefix: always redirected, never tracked on its own
  '/mohit',
];

const PUBLIC_ROUTE_EXACT = new Set([
  '/',
  '/templates',
  '/bouquet',
  '/about',
  '/pricing',
  '/privacy-policy',
  '/terms',
  '/refund-policy',
  '/contact',
]);

const PUBLIC_ROUTE_PREFIXES = ['/templates/', '/demo/'];

// Private pages whose visits Google Analytics may count, one fixed address and title each. Nothing else
// runs on them: no Meta, no Clarity, and GA4 stays off before and after that single hit.
const COUNTED_PRIVATE_PAGES: Record<string, string> = {
  '/special/new-year': 'New Year gift demo',
  '/special/create/new-year': 'New Year gift creation',
};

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

export function hasTrackingConsent(
  nav?: { doNotTrack?: string | null; globalPrivacyControl?: boolean } | null
): boolean {
  const n = nav ?? (typeof navigator !== 'undefined' ? navigator : null);
  if (n) {
    if (n.doNotTrack === '1') return false;
    if ((n as { globalPrivacyControl?: boolean }).globalPrivacyControl === true) {
      return false;
    }
  }
  return true;
}

export function shouldAllowTracking(
  pathname: string,
  nav?: { doNotTrack?: string | null; globalPrivacyControl?: boolean } | null
): boolean {
  if (isPrivateOrRecipientPath(pathname)) {
    return false;
  }
  return hasTrackingConsent(nav);
}

function appendExternalScript(id: string, src: string, onload?: () => void): void {
  if (document.getElementById(id)) return;
  const s = document.createElement('script');
  s.id = id;
  s.async = true;
  s.src = src;
  if (onload) s.onload = s.onerror = onload;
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

function startGtag(): NonNullable<Window['gtag']> {
  window.dataLayer = window.dataLayer || [];
  // Google ignores commands queued as plain arrays. They have to be `arguments` objects.
  window.gtag ??= function gtag() {
    window.dataLayer?.push(arguments);
  };
  return window.gtag;
}

/** Resolves once GA4 is ready for hits. It finishes setting up a moment after its script loads. */
function loadGa4Script(ga4Id: string): Promise<void> {
  ga4Ready ??= new Promise((done) =>
    appendExternalScript('rz-ga4', `https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(ga4Id)}`, () =>
      setTimeout(done, 1000)
    )
  );
  return ga4Ready;
}

/**
 * Sets GA4 up on a private page without counting anything. It has to stay off until it is ready, because
 * it sends its own page view with the real address if it is on.
 */
function loadGa4Quietly(ga4Id: string): void {
  activeGa4Id = ga4Id;
  ga4Quiet = true;
  setGa4Disabled(true);
  const gtag = startGtag();
  gtag('js', new Date());
  gtag('config', ga4Id, { send_page_view: false });
  void loadGa4Script(ga4Id);
}

/** Another page of ours could be somebody's gift, so only the site's own address is passed on. */
function safeReferrer(): string {
  const from = document.referrer || '';
  const home = `${window.location.origin}/`;
  return from.startsWith(home) ? home : from;
}

export function injectGA4(ga4Id: string): boolean {
  if (!isValidGa4Id(ga4Id)) return false;
  if (document.getElementById('rz-ga4')) {
    if (ga4Quiet) {
      ga4Quiet = false;
      setGa4Disabled(!shouldAllowTracking(window.location.pathname));
      window.gtag?.('event', 'page_view');
    }
    return true;
  }
  const cleanId = ga4Id.trim();

  const gtag = startGtag();

  void loadGa4Script(cleanId);
  // Only works before the 'js' command.
  if (safeReferrer() !== (document.referrer || '')) gtag('set', 'page_referrer', safeReferrer());
  gtag('js', new Date());
  activeGa4Id = cleanId;
  setGa4Disabled(!shouldAllowTracking(window.location.pathname));
  gtag('config', cleanId);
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
  ga4Ready = null;
  ga4Quiet = false;
  lastGatedPath = null;
  lastAllowed = null;
  trackedPurchases.clear();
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

/** The title to count this page under, or null. A received gift has its id after the #, and is never counted. */
export function countedPageTitle(pathname: string, hash: string): string | null {
  return hash.length > 1 ? null : COUNTED_PRIVATE_PAGES[pathname.replace(/\/+$/, '')] ?? null;
}

/** Sends Google Analytics one page view for a page in COUNTED_PRIVATE_PAGES, with a fixed address and title. */
export async function countPrivatePageVisit(pathname: string): Promise<void> {
  if (typeof window === 'undefined') return;
  const title = countedPageTitle(pathname, window.location.hash);
  if (!title || !hasTrackingConsent()) return;
  try {
    if (!activeGa4Id) {
      const res = await fetch('/api/admin.php?action=public_settings');
      const id = res.ok ? ((await res.json()) as Record<string, unknown>)?.ga4_id : null;
      if (!isValidGa4Id(id)) return;
      if (!activeGa4Id) loadGa4Quietly(id.trim());
    }
    installHistoryGate();
    await ga4Ready;
    if (window.location.pathname !== pathname || !countedPageTitle(pathname, window.location.hash)) return;
    setGa4Disabled(false);
    window.gtag?.('event', 'page_view', {
      page_location: `https://smoochpage.store${pathname.replace(/\/+$/, '')}`,
      page_title: title,
      page_referrer: safeReferrer(),
    });
  } catch {
    // never block UX on analytics
  } finally {
    setGa4Disabled(!shouldAllowTracking(window.location.pathname));
  }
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

function hasPurchaseBeenTracked(transactionId: string): boolean {
  if (trackedPurchases.has(transactionId)) return true;
  try {
    return window.sessionStorage?.getItem(`smooch_tracked_tx_${transactionId}`) === '1';
  } catch {
    return false;
  }
}

function markPurchaseTracked(transactionId: string): void {
  trackedPurchases.add(transactionId);
  try {
    window.sessionStorage?.setItem(`smooch_tracked_tx_${transactionId}`, '1');
  } catch {
    // ignore storage restriction
  }
}

/**
 * Consent-aware, deduplicated conversion tracker for server-confirmed payments.
 * Safe to call from private checkout routes (/bouquet/checkout/:id): never emits
 * page_view/PageView hits and never transmits checkout URLs, recipient slugs,
 * gift text, photos, tokens, or customer PII.
 */
export async function trackConfirmedPurchase(input: {
  transactionId: string;
  value: number;
  currency?: string;
  contentName: string;
}): Promise<boolean> {
  if (typeof window === 'undefined') return false;
  if (!hasTrackingConsent()) return false;

  const txId = (input.transactionId || '').trim();
  const value = Number(input.value);
  const currency = (input.currency || 'INR').trim().toUpperCase() || 'INR';
  const contentName = (input.contentName || 'SmoochPage Gift').trim();

  if (!txId || !Number.isFinite(value) || value < 0) return false;
  if (hasPurchaseBeenTracked(txId)) return false;

  // Mark before async fetch so concurrent retries cannot double-fire
  markPurchaseTracked(txId);

  try {
    let metaId: string | null = null;
    let ga4Id: string | null = activeGa4Id;

    if (typeof window.fbq !== 'function' || typeof window.gtag !== 'function') {
      const res = await fetch('/api/admin.php?action=public_settings');
      if (res.ok) {
        const data = (await res.json()) as Record<string, unknown>;
        if (isValidMetaPixelId(data?.meta_pixel_id)) metaId = data.meta_pixel_id.trim();
        if (isValidGa4Id(data?.ga4_id)) ga4Id = data.ga4_id.trim();
      }
    }

    if (metaId && typeof window.fbq !== 'function') {
      const queue: unknown[] = [];
      const fbq = function (...args: unknown[]) {
        if (fbq.callMethod) fbq.callMethod(...args);
        else queue.push(args);
      } as NonNullable<Window['fbq']>;
      fbq.queue = queue;
      fbq.push = fbq;
      fbq.loaded = true;
      fbq.version = '2.0';
      window.fbq = fbq;
      window._fbq = fbq;
      (window.fbq as unknown as { disablePushState?: boolean }).disablePushState = true;
      appendExternalScript('rz-meta-pixel', 'https://connect.facebook.net/en_US/fbevents.js');
      window.fbq('init', metaId);
    }

    if (ga4Id && typeof window.gtag !== 'function') {
      loadGa4Quietly(ga4Id);
    }

    let emitted = false;
    if (typeof window.fbq === 'function') {
      window.fbq(
        'track',
        'Purchase',
        { value, currency, content_name: contentName, content_type: 'product', order_id: txId },
        { eventID: txId }
      );
      emitted = true;
    }
    if (typeof window.gtag === 'function') {
      // Without this wait, Google drops the purchase when the buyer opened this page directly.
      await ga4Ready;
      if (activeGa4Id) {
        setGa4Disabled(false);
      }
      window.gtag('event', 'purchase', {
        transaction_id: txId,
        value,
        currency,
        content_name: contentName,
        content_type: 'product',
        page_location: 'https://smoochpage.store/purchase-confirmed',
        page_title: 'Purchase Confirmed',
        page_referrer: safeReferrer(),
      });
      if (activeGa4Id) {
        setGa4Disabled(!shouldAllowTracking(window.location.pathname));
      }
      emitted = true;
    }
    return emitted;
  } catch {
    return false;
  }
}
