/**
 * Central source of truth for internal SmoochPage routes.
 *
 * The storefront lives at the domain root. The classic studio (CreatorPage) lives at /old/.
 * Recipient links (/{templateKey}/#c=… and /{templateKey}/#m=…) and /api/* are unchanged.
 * Legacy /mohit/* URLs are permanently redirected to their root equivalents
 * (server-side in public/.htaccess, client-side via `legacyMohitToRoot`).
 */

export const ROUTES = {
  home: '/',
  templates: '/templates',
  bouquet: '/bouquet',
  bouquetCreate: '/bouquet/create',
  auth: '/auth',
  start: '/start',
  account: '/account',
  partner: '/partner',
  notifications: '/notifications',
  classic: '/old/',
  admin: '/admin',
  about: '/about',
  pricing: '/pricing',
  privacyPolicy: '/privacy-policy',
  terms: '/terms',
  refundPolicy: '/refund-policy',
  contact: '/contact',
} as const;

export const templatesCategoryPath = (category: string): string =>
  `${ROUTES.templates}?category=${encodeURIComponent(category)}`;
export const templatePath = (slug: string): string => `${ROUTES.templates}/${encodeURIComponent(slug)}`;
export const demoPath = (slug: string): string => `/demo/${encodeURIComponent(slug)}`;
export const createPath = (slug: string): string => `/create/${encodeURIComponent(slug)}`;
export const bouquetPreviewPath = (id: string): string => `/bouquet/preview/${encodeURIComponent(id)}`;
export const bouquetCheckoutPath = (id: string): string => `/bouquet/checkout/${encodeURIComponent(id)}`;
export const bouquetRecipientPath = (slug: string): string => `/b/${encodeURIComponent(slug)}`;
export const analyticsPath = (id: string): string => `/analytics/${encodeURIComponent(id)}`;
export const accountPath = (params?: { tab?: string; order?: string }): string => {
  const qs = new URLSearchParams();
  if (params?.tab) qs.set('tab', params.tab);
  if (params?.order) qs.set('order', params.order);
  const s = qs.toString();
  return s ? `${ROUTES.account}?${s}` : ROUTES.account;
};

/** Builds /auth (or /start) with sanitised-on-read next/back parameters. */
export const authPath = (opts: { next?: string; back?: string; mode?: 'auth' | 'start' } = {}): string => {
  const base = opts.mode === 'start' ? ROUTES.start : ROUTES.auth;
  const qs = new URLSearchParams();
  if (opts.next) qs.set('next', opts.next);
  if (opts.back) qs.set('back', opts.back);
  const s = qs.toString();
  return s ? `${base}?${s}` : base;
};

/**
 * First path segments owned by the application. A template key must never equal one of these,
 * otherwise the recipient catch-all would collide with an application route.
 * Keep in sync with RESERVED_TEMPLATE_KEYS in public/api/lib/catalog.php.
 */
export const RESERVED_ROOT_SEGMENTS: readonly string[] = [
  'templates', 'demo', 'create', 'bouquet', 'b', 'auth', 'start', 'account', 'partner', 'r', 'analytics', 'notifications',
  'old', 'mohit', 'admin', 'api', 'assets',
  'about', 'pricing', 'privacy-policy', 'terms', 'refund-policy', 'contact',
  'special',
];

/**
 * Maps a legacy /mohit path to its root equivalent, preserving the rest of the path.
 * Returns null when the input is not a /mohit path.
 *   /mohit            → /
 *   /mohit/           → /
 *   /mohit/templates  → /templates
 *   /mohitx           → null (not a legacy path)
 */
export function legacyMohitToRoot(pathname: string): string | null {
  if (pathname === '/mohit' || pathname === '/mohit/') return '/';
  if (pathname.startsWith('/mohit/')) {
    const rest = pathname.slice('/mohit'.length);
    return rest.startsWith('//') ? '/' : rest;
  }
  return null;
}
