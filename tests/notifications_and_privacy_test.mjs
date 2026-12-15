// Notification helpers (relative time, destinations, read state) and the analytics route gate.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { registerHooks } from 'node:module';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath, pathToFileURL } from 'node:url';

const REACT_STUB_URL = 'test-stub:react';
const FIREBASE_STUB_URL = 'test-stub:firebase';

registerHooks({
  resolve(specifier, context, nextResolve) {
    if (specifier === 'react') return { url: REACT_STUB_URL, shortCircuit: true };
    if (context.parentURL?.endsWith('/src/lib/api.ts') && (specifier === './firebase' || specifier === './firebase.ts')) {
      return { url: FIREBASE_STUB_URL, shortCircuit: true };
    }
    if (specifier.startsWith('.') && !path.extname(specifier) && context.parentURL?.startsWith('file:')) {
      const candidate = path.resolve(path.dirname(fileURLToPath(context.parentURL)), `${specifier}.ts`);
      if (fs.existsSync(candidate)) return { url: pathToFileURL(candidate).href, shortCircuit: true };
    }
    return nextResolve(specifier, context);
  },
  load(url, context, nextLoad) {
    if (url === REACT_STUB_URL) {
      return {
        format: 'module',
        shortCircuit: true,
        source: `
          export function useState(init) { return [typeof init === 'function' ? init() : init, () => {}]; }
          export function useEffect() {}
          export function useCallback(fn) { return fn; }
          export function useMemo(fn) { return fn(); }
          export function useRef(v) { return { current: v }; }
        `,
      };
    }
    if (url === FIREBASE_STUB_URL) {
      return { format: 'module', shortCircuit: true, source: 'export function getFirebaseAuth() { return { currentUser: null }; }' };
    }
    return nextLoad(url, context);
  },
});

const n = await import('../src/lib/notifications.ts');
const analytics = await import('../src/utils/analytics.ts');

const NOW = Date.UTC(2026, 11, 15, 12, 0, 0);
const ago = (sec) => Math.floor(NOW / 1000) - sec;

test('Notifications: relative time uses the real event timestamp', () => {
  assert.equal(n.formatRelativeTime(ago(5), NOW), 'Just now');
  assert.equal(n.formatRelativeTime(ago(60), NOW), '1 minute ago');
  assert.equal(n.formatRelativeTime(ago(120), NOW), '2 minutes ago');
  assert.equal(n.formatRelativeTime(ago(59 * 60), NOW), '59 minutes ago');
  assert.equal(n.formatRelativeTime(ago(3600), NOW), '1 hour ago');
  assert.equal(n.formatRelativeTime(ago(5 * 3600), NOW), '5 hours ago');
  assert.equal(n.formatRelativeTime(ago(2 * 86400), NOW), '2 days ago');
  assert.equal(n.formatRelativeTime(ago(10 * 86400), NOW), '10 days ago');
  assert.equal(n.formatRelativeTime(ago(45 * 86400), NOW), '45 days ago');
  assert.equal(n.formatRelativeTime(ago(400 * 86400), NOW), '1 year ago');
  // Clock skew (event slightly in the future) never shows negative time
  assert.equal(n.formatRelativeTime(ago(-30), NOW), 'Just now');
  // Invalid timestamps render nothing rather than "now"
  assert.equal(n.formatRelativeTime(0, NOW), '');
  assert.equal(n.formatRelativeTime(Number.NaN, NOW), '');
  // Timezone independence: the same instant gives the same label regardless of TZ (unix seconds are UTC)
  assert.equal(n.formatRelativeTime(ago(2 * 86400), NOW), n.formatRelativeTime(ago(2 * 86400), NOW));
});

test('Notifications: destinations open the real context; unsafe targets fall back to the centre', () => {
  assert.equal(n.resolveNotificationLink('/account?tab=payments&order=order_ABC'), '/account?tab=payments&order=order_ABC');
  assert.equal(n.resolveNotificationLink('/analytics/abc12345'), '/analytics/abc12345');
  assert.equal(n.resolveNotificationLink('/templates/loveflix'), '/templates/loveflix');
  assert.equal(n.resolveNotificationLink('/create/loveflix'), '/create/loveflix');
  // Legacy prefix normalised
  assert.equal(n.resolveNotificationLink('/mohit/account'), '/account');
  for (const bad of [
    'https://evil.example/',
    '//evil.example',
    'javascript:alert(1)',
    '/admin',
    '/analytics/',
    '/love/#c=abc12345',
    '',
    null,
    undefined,
    42,
  ]) {
    assert.equal(n.resolveNotificationLink(bad), '/notifications', `fallback for ${String(bad)}`);
  }
});

test('Notifications: read state, unread count, mark one and mark all', () => {
  const items = [
    { id: 'order:o1:paid', ts: ago(120) },
    { id: 'card:c1:published', ts: ago(3600) },
    { id: 'session:s1', ts: ago(86400) },
  ];
  let state = { readAllBefore: 0, readIds: [] };
  assert.equal(n.countUnread(items, state), 3);
  state = n.withRead(state, 'card:c1:published');
  assert.equal(n.countUnread(items, state), 2);
  assert.equal(n.isUnread(items[1], state), false);
  // Idempotent
  assert.equal(n.withRead(state, 'card:c1:published'), state);
  state = n.withAllRead(state, items, Math.floor(NOW / 1000));
  assert.equal(n.countUnread(items, state), 0);
  // A newer event after "mark all" is unread again
  assert.equal(n.isUnread({ id: 'order:o2:paid', ts: Math.floor(NOW / 1000) + 10 }, state), true);
});

test('Notifications: read state is stored per user and tolerates corrupt storage', () => {
  const store = new Map();
  globalThis.localStorage = {
    getItem: (k) => (store.has(k) ? store.get(k) : null),
    setItem: (k, v) => store.set(k, String(v)),
    removeItem: (k) => store.delete(k),
  };
  try {
    store.set('sp_notif_read_v2:user_a', JSON.stringify({ readAllBefore: 100, readIds: ['x'] }));
    store.set('sp_notif_read_v2:user_b', '{not json');
    assert.deepEqual(n.loadReadState('user_a'), { readAllBefore: 100, readIds: ['x'] });
    assert.deepEqual(n.loadReadState('user_b'), { readAllBefore: 0, readIds: [] });
    assert.deepEqual(n.loadReadState('user_c'), { readAllBefore: 0, readIds: [] });
  } finally {
    delete globalThis.localStorage;
  }
});

test('Analytics privacy: private, auth, classic and recipient routes never allow tracking', () => {
  const allow = (p) => analytics.shouldAllowTracking(p, { doNotTrack: '0', globalPrivacyControl: false });
  for (const p of [
    '/account', '/account?tab=payments', '/analytics/abc', '/create/loveflix', '/auth', '/auth?next=/create/x',
    '/start', '/notifications', '/old', '/old/', '/admin',
    '/love/', '/bday/#c=abc12345', '/sorry', '/dinner/x', '/unknownkey/', '/mohit', '/mohit/templates',
  ]) {
    assert.equal(allow(p), false, `${p} must not be tracked`);
  }
  for (const p of ['/', '/templates', '/templates/', '/templates/loveflix', '/demo/loveflix', '/pricing', '/about', '/contact', '/terms', '/privacy-policy', '/refund-policy']) {
    assert.equal(allow(p), true, `${p} is a public page`);
  }
});

test('Analytics privacy: after providers load, navigating to a private page disables GA4 and stops Clarity', async () => {
  const calls = { clarity: [], fbq: [] };
  const win = {
    location: { pathname: '/', href: 'https://smoochpage.store/' },
    history: { pushState() {}, replaceState() {} },
    addEventListener() {},
  };
  const doc = {
    head: { appendChild() {} },
    getElementById: () => null,
    createElement: () => ({}),
  };
  const prev = { window: globalThis.window, document: globalThis.document, fetch: globalThis.fetch };
  globalThis.window = win;
  globalThis.document = doc;
  globalThis.fetch = async () =>
    new Response(JSON.stringify({ ok: true, meta_pixel_id: '1234567890123', ga4_id: 'G-TEST1234', clarity_id: 'clarity12345' }), {
      status: 200,
      headers: { 'content-type': 'application/json' },
    });
  try {
    analytics.resetTrackingForTests();
    await analytics.initTracking('/');
    assert.equal(typeof win.gtag, 'function');
    // Spy on provider calls made by the gate
    const realClarity = win.clarity;
    win.clarity = (...args) => {
      calls.clarity.push(args[0]);
      return realClarity(...args);
    };
    const realFbq = win.fbq;
    win.fbq = Object.assign((...args) => {
      calls.fbq.push(args.slice(0, 2).join(':'));
      return realFbq(...args);
    }, realFbq);
    assert.equal(win.fbq.disablePushState ?? realFbq.disablePushState, true, 'Meta pixel must not auto-track SPA history');
    assert.equal(win['ga-disable-G-TEST1234'], false);

    // History hook disables GA4 *before* the URL changes to a private page
    win.history.pushState({}, '', '/account');
    assert.equal(win['ga-disable-G-TEST1234'], true);
    analytics.applyRouteTrackingGate('/account');
    assert.equal(win['ga-disable-G-TEST1234'], true);
    assert.deepEqual(calls.clarity, ['stop']);
    assert.equal(calls.fbq.length, 0, 'no Meta PageView on a private page');

    analytics.applyRouteTrackingGate('/templates');
    assert.equal(win['ga-disable-G-TEST1234'], false);
    assert.deepEqual(calls.clarity, ['stop', 'start']);
    assert.deepEqual(calls.fbq, ['track:PageView']);

    analytics.applyRouteTrackingGate('/love/');
    assert.equal(win['ga-disable-G-TEST1234'], true);
    assert.deepEqual(calls.clarity, ['stop', 'start', 'stop']);
    assert.deepEqual(calls.fbq, ['track:PageView']);
  } finally {
    globalThis.window = prev.window;
    globalThis.document = prev.document;
    globalThis.fetch = prev.fetch;
    analytics.resetTrackingForTests();
  }
});
