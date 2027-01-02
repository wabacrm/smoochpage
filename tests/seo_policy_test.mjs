import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  isPrivateOrRecipientPath,
  trackConfirmedPurchase,
  countedPageTitle,
  shouldAllowTracking,
  resetTrackingForTests,
} from '../src/utils/analytics.ts';
import {
  PRIVATE_ROUTE_PREFIXES,
  resolveClientSeoMeta,
  STATIC_PAGE_META,
} from '../src/seo/policy.ts';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');

test('Analytics private route gating treats /bouquet as public and studio/recipient routes as private', () => {
  assert.equal(isPrivateOrRecipientPath('/'), false);
  assert.equal(isPrivateOrRecipientPath('/templates'), false);
  assert.equal(isPrivateOrRecipientPath('/templates/birthday-special'), false);
  assert.equal(isPrivateOrRecipientPath('/bouquet'), false);
  assert.equal(isPrivateOrRecipientPath('/pricing'), false);

  for (const prefix of PRIVATE_ROUTE_PREFIXES) {
    assert.equal(isPrivateOrRecipientPath(prefix), true, `analytics must block policy private prefix ${prefix}`);
  }
  assert.equal(isPrivateOrRecipientPath('/b/recipient-slug'), true);
  assert.equal(isPrivateOrRecipientPath('/sorry/abc123'), true);
});

test('Client SEO policy matches route publication rules and 404 distinction', () => {
  for (const [routePath, meta] of Object.entries(STATIC_PAGE_META)) {
    const resolved = resolveClientSeoMeta(routePath, []);
    assert.equal(resolved.robots, 'index, follow', `${routePath} should be index, follow`);
    assert.equal(resolved.canonical, `https://smoochpage.store${routePath === '/' ? '/' : routePath}`);
    assert.ok(resolved.title.length >= 20, `${routePath} title non-empty`);
    assert.ok(resolved.description.length >= 50, `${routePath} description non-empty`);
    assert.equal(meta.path, routePath);
  }

  const demoMeta = resolveClientSeoMeta('/demo/birthday-special', []);
  assert.equal(demoMeta.robots, 'noindex, nofollow');
  assert.equal(demoMeta.canonical, null);

  const recipientMeta = resolveClientSeoMeta('/b/my-gift', []);
  assert.equal(recipientMeta.robots, 'noindex, nofollow');
  assert.equal(recipientMeta.canonical, null);

  const notFoundMeta = resolveClientSeoMeta('/totally-missing-route', []);
  assert.equal(notFoundMeta.robots, 'noindex, nofollow');
  assert.equal(notFoundMeta.canonical, null);
  assert.match(notFoundMeta.title, /^Page Not Found \|/);
});

test('Generated dist/robots.txt obeys policy and no static dist/sitemap.xml shadows /seo-sitemap.php', () => {
  const robots = fs.readFileSync(path.join(rootDir, 'dist/robots.txt'), 'utf8');
  assert.match(robots, /Sitemap: https:\/\/smoochpage\.store\/sitemap\.xml/);
  assert.match(robots, /Disallow: \/admin/);
  assert.match(robots, /Disallow: \/bouquet\/create/);
  assert.doesNotMatch(robots, /Disallow: \/demo/);
  assert.doesNotMatch(robots, /Disallow: \/b\b/);

  // Ensure static sitemap.xml cannot shadow runtime /seo-sitemap.php on Apache/LiteSpeed
  assert.equal(fs.existsSync(path.join(rootDir, 'dist/sitemap.xml')), false);
  assert.equal(fs.existsSync(path.join(rootDir, 'public/sitemap.xml')), false);
});

test('Bouquet confirmed purchase tracking deduplicates, strips PII/URLs, and skips page views on private checkout', async () => {
  const origWindow = globalThis.window;
  const origDocument = globalThis.document;
  const origFetch = globalThis.fetch;

  const fbqCalls = [];
  const gtagCalls = [];
  const store = new Map();

  globalThis.document = {
    getElementById: () => null,
    createElement: () => ({}),
    head: { appendChild: () => {} },
  };
  globalThis.window = {
    location: { pathname: '/bouquet/checkout/bq-secret-999' },
    sessionStorage: {
      getItem: (k) => store.get(k) ?? null,
      setItem: (k, v) => store.set(k, v),
    },
    fbq: (...args) => fbqCalls.push(args),
    gtag: (...args) => gtagCalls.push(args),
    dataLayer: [],
  };
  globalThis.fetch = async () => ({ ok: false });

  try {
    resetTrackingForTests();
    const first = await trackConfirmedPurchase({
      transactionId: 'order_test_1001',
      value: 149,
      currency: 'INR',
      contentName: '3D Bouquet Studio',
    });
    assert.equal(first, true);

    // Duplicate retry or reload with same transactionId must be ignored
    const retry = await trackConfirmedPurchase({
      transactionId: 'order_test_1001',
      value: 149,
      currency: 'INR',
      contentName: '3D Bouquet Studio',
    });
    assert.equal(retry, false);

    // Empty transaction (cancelled/failed) emits nothing
    const failed = await trackConfirmedPurchase({
      transactionId: '',
      value: 149,
      currency: 'INR',
      contentName: '3D Bouquet Studio',
    });
    assert.equal(failed, false);

    assert.equal(fbqCalls.length, 1);
    assert.equal(gtagCalls.length, 1);
    assert.equal(fbqCalls[0][0], 'track');
    assert.equal(fbqCalls[0][1], 'Purchase');
    assert.equal(gtagCalls[0][0], 'event');
    assert.equal(gtagCalls[0][1], 'purchase');

    const serialized = JSON.stringify({ fbqCalls, gtagCalls });
    assert.doesNotMatch(serialized, /bq-secret-999/);
    assert.doesNotMatch(serialized, /PageView/);
    assert.doesNotMatch(serialized, /page_view/);
  } finally {
    globalThis.window = origWindow;
    globalThis.document = origDocument;
    globalThis.fetch = origFetch;
  }
});

test('Khat recipient and builder have private, identifiable routes', () => {
  for (const path of ['/special/thank-you', '/special/create/thank-you']) {
    const meta = resolveClientSeoMeta(path, [])
    assert.match(meta.title, /Thank You Khat/)
    assert.equal(meta.robots, 'noindex, nofollow')
    assert.equal(isPrivateOrRecipientPath(path), true)
  }
})

test('Only the New Year demo and creation pages are counted, and never a received gift', () => {
  const on = { doNotTrack: '0', globalPrivacyControl: false };
  for (const path of ['/special/new-year', '/special/create/new-year', '/special/new-year/']) {
    assert.ok(countedPageTitle(path, ''), path);
    assert.equal(countedPageTitle(path, '#c=someones-gift'), null);
    // Counting a visit does not open the page to the other trackers.
    assert.equal(shouldAllowTracking(path, on), false);
  }
  for (const path of ['/', '/special', '/special/thank-you', '/special/create/thank-you', '/love/abc', '/account', '/create/x'])
    assert.equal(countedPageTitle(path, ''), null, path);
});

test('A purchase on a page opened directly waits until Google Analytics is ready, and sends no private link', async () => {
  const saved = [globalThis.window, globalThis.document, globalThis.fetch];
  const scripts = [];
  const off = 'ga-disable-G-TEST123456';
  globalThis.document = {
    referrer: 'https://smoochpage.store/love/private-gift',
    getElementById: (id) => scripts.find((s) => s.id === id) ?? null,
    createElement: () => ({}),
    head: { appendChild: (s) => scripts.push(s) },
  };
  const win = (globalThis.window = {
    location: { pathname: '/bouquet/checkout/bq-secret', origin: 'https://smoochpage.store' },
  });
  globalThis.fetch = async () => ({ ok: true, json: async () => ({ ga4_id: 'G-TEST123456' }) });
  const purchases = () => (win.dataLayer ?? []).map((a) => [...a]).filter((a) => a[1] === 'purchase');
  try {
    resetTrackingForTests();
    const done = trackConfirmedPurchase({ transactionId: 'order_direct', value: 149, contentName: 'Gift' });
    await new Promise((r) => setTimeout(r, 20));
    assert.equal(win[off], true, 'stays off while it sets up');
    assert.equal(purchases().length, 0);
    scripts.find((s) => s.id === 'rz-ga4').onload();
    assert.equal(await done, true);
    assert.equal(purchases().length, 1);
    assert.equal(win[off], true, 'off again after the purchase');
    assert.doesNotMatch(JSON.stringify(purchases()), /bq-secret|private-gift/);
  } finally {
    resetTrackingForTests();
    [globalThis.window, globalThis.document, globalThis.fetch] = saved;
  }
});
