import assert from 'node:assert/strict';
import fs from 'node:fs';
import { registerHooks } from 'node:module';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const REACT_STUB_URL = 'test-stub:react';
const FIREBASE_STUB_URL = 'test-stub:firebase';

globalThis.__wave1AuthState = { currentUser: null };

registerHooks({
  resolve(specifier, context, nextResolve) {
    if (specifier === 'react') {
      return { url: REACT_STUB_URL, shortCircuit: true };
    }
    if (
      context.parentURL?.endsWith('/src/lib/api.ts') &&
      (specifier === './firebase' || specifier === './firebase.ts')
    ) {
      return { url: FIREBASE_STUB_URL, shortCircuit: true };
    }
    if (
      specifier.startsWith('.') &&
      !path.extname(specifier) &&
      context.parentURL?.startsWith('file:')
    ) {
      const candidate = path.resolve(
        path.dirname(fileURLToPath(context.parentURL)),
        `${specifier}.ts`
      );
      if (fs.existsSync(candidate)) {
        return { url: pathToFileURL(candidate).href, shortCircuit: true };
      }
    }
    return nextResolve(specifier, context);
  },
  load(url, _context, nextLoad) {
    if (url === REACT_STUB_URL) {
      return {
        format: 'module',
        shortCircuit: true,
        source: `
          export function useState(init) { return [typeof init === 'function' ? init() : init, () => {}]; }
          export function useEffect() {}
        `,
      };
    }
    if (url === FIREBASE_STUB_URL) {
      return {
        format: 'module',
        shortCircuit: true,
        source: `
          export function getFirebaseAuth() {
            return { currentUser: globalThis.__wave1AuthState?.currentUser ?? null };
          }
        `,
      };
    }
    return nextLoad(url, _context);
  },
});

const { safeInternalPath } = await import('../src/utils/url.ts');
const {
  isValidMetaPixelId,
  isValidGa4Id,
  isValidClarityId,
  isPrivateOrRecipientPath,
  shouldAllowTracking,
  injectMetaPixel,
  injectGA4,
  injectClarity,
  initTracking,
  resetTrackingForTests,
} = await import('../src/utils/analytics.ts');
const codec = await import('../src/utils/codec.ts');
const { MOHIT_PRODUCTS } = await import('../src/mohit/data/catalog.ts');

// Helper mock DOM for analytics injection tests
function installMockDom(hostname = 'smoochpage.store', pathname = '/') {
  const elements = new Map();
  const appended = [];
  const doc = {
    getElementById(id) {
      return elements.get(id) ?? null;
    },
    createElement(tag) {
      return {
        tagName: tag.toUpperCase(),
        id: '',
        async: false,
        src: '',
        textContent: '',
      };
    },
    head: {
      appendChild(el) {
        if (el.id) elements.set(el.id, el);
        appended.push(el);
        return el;
      },
    },
  };
  const win = {
    location: { hostname, pathname, origin: `https://${hostname}` },
  };
  const prev = { window: globalThis.window, document: globalThis.document, navigator: globalThis.navigator };
  globalThis.window = win;
  globalThis.document = doc;
  Object.defineProperty(globalThis, 'navigator', {
    configurable: true,
    value: { doNotTrack: '0', globalPrivacyControl: false },
  });
  return {
    appended,
    win,
    restore() {
      globalThis.window = prev.window;
      globalThis.document = prev.document;
      Object.defineProperty(globalThis, 'navigator', {
        configurable: true,
        value: prev.navigator,
      });
    },
  };
}

// FE-001: safeInternalPath redirect validation
test('FE-001: safeInternalPath allows safe relative paths and rejects malicious redirects', () => {
  assert.equal(safeInternalPath('/create/birthday-special?a=1#h'), '/create/birthday-special?a=1#h');
  assert.equal(safeInternalPath('/account'), '/account');
  assert.equal(safeInternalPath('/old/'), '/old/');
  assert.equal(safeInternalPath('/'), '/');
  // Default fallback is now the storefront root
  assert.equal(safeInternalPath(null), '/');
  // Legacy /mohit/... destinations (old emails, open tabs) are normalised to root paths
  assert.equal(safeInternalPath('/mohit/create/birthday-special?a=1#h'), '/create/birthday-special?a=1#h');
  assert.equal(safeInternalPath('/mohit/account'), '/account');
  assert.equal(safeInternalPath('/mohit'), '/');

  const hostile = [
    null,
    undefined,
    '',
    '   ',
    '//evil.example/phish',
    '///evil.example',
    'https://evil.example',
    'http://evil.example/mohit',
    'javascript:alert(1)',
    'data:text/html,<script>alert(1)</script>',
    '/\\evil.example',
    '/mohit/%5cevil',
    '/mohit/%00bad',
    '/mohit/%0d%0aheader:1',
    'mohit/account',
    '/foo:bar',
    '/mohit\nSet-Cookie:a=b',
  ];
  for (const input of hostile) {
    assert.equal(safeInternalPath(input, '/mohit'), '/mohit', `Expected fallback for ${String(input)}`);
  }
});

// FE-002: Analytics ID allowlists & zero inline <script> injection
test('FE-002: analytics validators reject hostile IDs and inject zero inline scripts', () => {
  assert.equal(isValidMetaPixelId('123456789012345'), true);
  assert.equal(isValidMetaPixelId("1');alert(1);//"), false);
  assert.equal(isValidMetaPixelId('abc12345'), false);

  assert.equal(isValidGa4Id('G-9557734GXX'), true);
  assert.equal(isValidGa4Id("G-ABC123');alert(1);//"), false);
  assert.equal(isValidGa4Id('UA-12345-1'), false);

  assert.equal(isValidClarityId('abc123XYZ9'), true);
  assert.equal(isValidClarityId('x";alert(1);//'), false);
  assert.equal(isValidClarityId('short'), false);

  const dom = installMockDom('smoochpage.store', '/mohit');
  try {
    assert.equal(injectMetaPixel("1');alert(1);//"), false);
    assert.equal(injectGA4("G-BAD');alert(1);//"), false);
    assert.equal(injectClarity('bad"id;alert(1)'), false);
    assert.equal(dom.appended.length, 0);

    assert.equal(injectMetaPixel('1234567890123'), true);
    assert.equal(injectGA4('G-9557734GXX'), true);
    assert.equal(injectClarity('clarity12345'), true);
    assert.equal(dom.appended.length, 3);
    for (const el of dom.appended) {
      assert.equal(el.textContent, '', 'Inline script textContent must remain empty');
      assert.match(el.src, /^https:\/\//);
    }

    // Idempotent duplicate calls must not append duplicate scripts
    assert.equal(injectMetaPixel('1234567890123'), true);
    assert.equal(injectGA4('G-9557734GXX'), true);
    assert.equal(injectClarity('clarity12345'), true);
    assert.equal(dom.appended.length, 3);
  } finally {
    dom.restore();
  }
});

// FE-002 + FE-017: Private routes, DNT/GPC, retryable init
test('FE-002/FE-017: tracking blocks private/recipient paths, honors DNT/GPC, and retries after error', async () => {
  const blocked = [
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
    '/bday/#c=abc12345',
    '/admin',
    '/account',
    '/analytics',
    '/analytics/abc12345',
    '/create/loveflix',
    '/auth',
    '/start',
    '/notifications',
    '/old',
    '/old/',
    '/mohit/account',
    '/mohit/analytics',
    '/mohit/create/loveflix',
    '/unknown-slug-route',
  ];
  for (const p of blocked) {
    assert.equal(isPrivateOrRecipientPath(p), true, `Expected ${p} to be blocked`);
    assert.equal(shouldAllowTracking(p, { doNotTrack: '0', globalPrivacyControl: false }), false);
  }

  assert.equal(isPrivateOrRecipientPath('/'), false);
  assert.equal(isPrivateOrRecipientPath('/templates'), false);
  assert.equal(isPrivateOrRecipientPath('/templates/'), false);
  assert.equal(isPrivateOrRecipientPath('/templates/loveflix'), false);
  assert.equal(isPrivateOrRecipientPath('/demo/loveflix'), false);
  assert.equal(shouldAllowTracking('/', { doNotTrack: '1', globalPrivacyControl: false }), false);
  assert.equal(shouldAllowTracking('/', { doNotTrack: '0', globalPrivacyControl: true }), false);
  assert.equal(shouldAllowTracking('/', { doNotTrack: '0', globalPrivacyControl: false }), true);

  const dom = installMockDom('smoochpage.store', '/');
  const origFetch = globalThis.fetch;
  try {
    resetTrackingForTests();
    let fetchCalls = 0;
    globalThis.fetch = async () => {
      fetchCalls += 1;
      if (fetchCalls === 1) {
        return new Response(JSON.stringify({ ok: false }), { status: 503 });
      }
      return new Response(
        JSON.stringify({
          ok: true,
          meta_pixel_id: '1234567890123',
          ga4_id: 'G-9557734GXX',
          clarity_id: 'clarity12345',
        }),
        { status: 200, headers: { 'content-type': 'application/json' } }
      );
    };

    // Private route must not even fetch settings
    await initTracking('/bday');
    assert.equal(fetchCalls, 0);

    // First public attempt fails with 503 -> must clear promise and allow retry
    await initTracking('/');
    assert.equal(fetchCalls, 1);
    assert.equal(dom.appended.length, 0);

    await initTracking('/');
    assert.equal(fetchCalls, 2);
    assert.equal(dom.appended.length, 3);
  } finally {
    globalThis.fetch = origFetch;
    dom.restore();
    resetTrackingForTests();
  }
});

// FE-003 + FE-017: codec sanitization, strip pc/ue, remove buildSmartShareUrl, honest errors
test('FE-003/FE-017: buildSmartShareUrl is removed, encodePayload strips pc/ue, palette rejects CSS injection', () => {
  assert.equal('buildSmartShareUrl' in codec, false, 'Legacy buildSmartShareUrl must be removed');

  const safePal = codec.sanitizePalette({
    bg: '#FFF8F0',
    card: '#FFFFFF',
    ink: '#2B2320',
    mute: '#6E5F5A',
    wine: '#8E2F43',
    line: '#E8DDD2',
  });
  assert.deepEqual(safePal, {
    bg: '#FFF8F0',
    card: '#FFFFFF',
    ink: '#2B2320',
    mute: '#6E5F5A',
    wine: '#8E2F43',
    line: '#E8DDD2',
  });
  assert.equal(
    codec.sanitizePalette({
      bg: 'url(https://evil.example/x)',
      card: '#FFFFFF',
      ink: '#2B2320',
      mute: '#6E5F5A',
      wine: '#8E2F43',
      line: '#E8DDD2',
    }),
    undefined
  );

  const encoded = codec.encodePayload({
    k: 'love',
    t: 'Aditi',
    f: 'Rohan',
    m: 'Happy day!',
    s: 'b',
    i: 'abc123',
    pc: 'secret-pin-1234',
    ue: 'creator@example.com',
    pal: {
      bg: 'expression(alert(1))',
      card: '#FFFFFF',
      ink: '#2B2320',
      mute: '#6E5F5A',
      wine: '#8E2F43',
      line: '#E8DDD2',
    },
    song: 'javascript:alert(1)',
  });
  const decoded = codec.decodePayload(`m=${encoded}`, 'love');
  assert.ok(decoded);
  assert.equal(decoded.pc, undefined, 'pc must never be encoded into new URLs');
  assert.equal(decoded.ue, undefined, 'ue must never be encoded into new URLs');
  assert.equal(decoded.pal, undefined, 'invalid palette must be dropped');
  assert.equal(decoded.song, undefined, 'non-allowlisted song URL must be dropped');
});

test('FE-003: saveCardAndBuildShareUrl returns honest errors instead of silent #m= fallback', async () => {
  const dom = installMockDom('smoochpage.store', '/create/loveflix');
  const origFetch = globalThis.fetch;
  globalThis.__wave1AuthState = {
    currentUser: { async getIdToken() { return 'fake-token'; } },
  };
  const payload = {
    k: 'loveos',
    t: 'Aditi',
    f: 'Rohan',
    m: 'Hello',
    s: 'b',
    i: 'abc123',
  };
  try {
    // 402 template_purchase_required
    globalThis.fetch = async () =>
      new Response(JSON.stringify({ ok: false, code: 'template_purchase_required', error: 'Buy template first' }), { status: 402 });
    let res = await codec.saveCardAndBuildShareUrl(payload);
    assert.equal(res.ok, false);
    assert.equal(res.code, 'no_credits');
    assert.equal(res.status, 402);

    // 401 unauthorized
    globalThis.fetch = async () =>
      new Response(JSON.stringify({ ok: false, code: 'invalid_token', error: 'Sign in required' }), { status: 401 });
    res = await codec.saveCardAndBuildShareUrl(payload);
    assert.equal(res.ok, false);
    assert.equal(res.code, 'unauthorized');

    // 500 server error
    globalThis.fetch = async () =>
      new Response(JSON.stringify({ ok: false, code: 'card_save_failed', error: 'DB down' }), { status: 500 });
    res = await codec.saveCardAndBuildShareUrl(payload);
    assert.equal(res.ok, false);
    assert.equal(res.code, 'server_error');

    // 404 on production hostname must NOT fall back to #m=
    globalThis.fetch = async () =>
      new Response(JSON.stringify({ ok: false, code: 'api_error', error: 'Not found' }), { status: 404 });
    res = await codec.saveCardAndBuildShareUrl(payload);
    assert.equal(res.ok, false);
    assert.equal(res.status, 404);

    // Network failure on production hostname must NOT fall back to #m=
    globalThis.fetch = async () => { throw new TypeError('Offline'); };
    res = await codec.saveCardAndBuildShareUrl(payload);
    assert.equal(res.ok, false);
    assert.equal(res.status, 0);

    // Partner reply URL must never call fetch and must strip pc/ue
    let replyFetchCalls = 0;
    globalThis.fetch = async () => { replyFetchCalls += 1; return new Response('{}'); };
    const replyUrl = codec.buildPartnerReplyUrl(
      { ...payload, pc: '9999', ue: 'private@example.com' },
      { thoughts: 'Loved this!', betterAnswer: 'More chai dates', updatedAt: 1700000000000 },
      'https://smoochpage.store'
    );
    assert.equal(replyFetchCalls, 0);
    assert.match(replyUrl, /^https:\/\/smoochpage\.store\/loveos\/#m=/);
    const decodedReply = codec.decodePayload(replyUrl.split('#')[1], 'loveos');
    assert.equal(decodedReply?.pc, undefined);
    assert.equal(decodedReply?.ue, undefined);
    assert.equal(decodedReply?.rep?.thoughts, 'Loved this!');
  } finally {
    globalThis.fetch = origFetch;
    globalThis.__wave1AuthState = { currentUser: null };
    dom.restore();
  }
});

// FE-005: Verify every class used in ProUpgradeModal.tsx + btn-soft in AdminPage.tsx exists in CSS
test('FE-005: all ProUpgradeModal classes and Admin btn-soft exist in stylesheets', () => {
  const css =
    fs.readFileSync(path.join(ROOT, 'src/index.css'), 'utf8') +
    '\n' +
    fs.readFileSync(path.join(ROOT, 'src/mohit/mohit.css'), 'utf8');
  const required = [
    'modal-backdrop',
    'modal-card',
    'modal-head',
    'modal-close',
    'modal-body',
    'pro-checkout-modal',
    'btn-primary',
    'btn-soft',
    'pro-plan-grid',
    'pro-plan-card',
    'pro-plan-badge',
    'pro-plan-price',
    'pro-perks-list',
    'pro-form-row',
    'pro-coupon-row',
    'pro-coupon-msg',
    'pro-coupon-remove',
    'pro-error-msg',
    'pro-pay-btn',
    'pro-trust-line',
    'pro-receipt-box',
    'pro-receipt-id',
  ];
  for (const cls of required) {
    assert.match(css, new RegExp(`\\.${cls}\\b`), `Missing CSS selector .${cls}`);
  }
});

// FE-015: Authoritative catalog pricing parity & removal of hardcoded ₹49 CTA
test('FE-015: catalog pricing matches approved 4 free / 7 paid model and product page drops hardcoded ₹49 pass', () => {
  const expected = {
    bday: 0,
    sorry: 0,
    thanks: 0,
    cheer: 0,
    miss: 25,
    love: 49,
    bestie: 49,
    diwali: 49,
    membook: 59,
    dinner: 69,
    loveos: 149,
    starlight: 0,
    boardexam: 49,
    openwhen: 99,
    photopuzzle: 49,
    midnightbday: 49,
    bdaycountdown: 49,
    missionmanana: 49,
    bestieworld: 49,
    dilsefm: 49,
    littleworld: 99,
    ourlittleworld: 99,
    supposedtobehere: 99,
    makeyourown: 99,
    oursong: 49,
    nightoflights: 49,
    dilsebook: 99,
    museum3d: 149,
    christmas3d: 99,
    dreamybday: 99,
    album3d: 99,
    myhero: 99,
  };
  assert.equal(MOHIT_PRODUCTS.length, 32);
  for (const p of MOHIT_PRODUCTS) {
    assert.equal(p.price, expected[p.templateKey], `Unexpected price for ${p.templateKey}`);
  }
  const productSrc = fs.readFileSync(path.join(ROOT, 'src/mohit/pages/MohitProductPage.tsx'), 'utf8');
  assert.equal(productSrc.includes('Instant Pro Pass'), false);
  assert.equal(productSrc.includes('templateSlug={product.slug}'), true);
});
