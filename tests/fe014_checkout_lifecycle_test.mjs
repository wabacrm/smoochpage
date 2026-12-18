import assert from 'node:assert/strict';
import fs from 'node:fs';
import { registerHooks } from 'node:module';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const REACT_STUB_URL = 'test-stub:react';
const FIREBASE_STUB_URL = 'test-stub:firebase';
const AUTH_STUB_URL = 'test-stub:auth';
const ANALYTICS_STUB_URL = 'test-stub:analytics';

globalThis.__fe014AuthState = {
  currentUser: { async getIdToken() { return 'fake-firebase-token'; } },
};
globalThis.__fe014Events = [];

registerHooks({
  resolve(specifier, context, nextResolve) {
    if (specifier === 'react') {
      return { url: REACT_STUB_URL, shortCircuit: true };
    }
    if (context.parentURL?.endsWith('/src/lib/api.ts') && specifier.startsWith('./firebase')) {
      return { url: FIREBASE_STUB_URL, shortCircuit: true };
    }
    if (context.parentURL?.endsWith('/src/utils/payment.ts') && specifier === '../lib/auth') {
      return { url: AUTH_STUB_URL, shortCircuit: true };
    }
    if (context.parentURL?.endsWith('/src/utils/payment.ts') && specifier === './analytics') {
      return { url: ANALYTICS_STUB_URL, shortCircuit: true };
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
            return { currentUser: globalThis.__fe014AuthState?.currentUser ?? null };
          }
        `,
      };
    }
    if (url === AUTH_STUB_URL) {
      return {
        format: 'module',
        shortCircuit: true,
        source: `export function subscribeAuth() { return () => {}; }`,
      };
    }
    if (url === ANALYTICS_STUB_URL) {
      return {
        format: 'module',
        shortCircuit: true,
        source: `
          export function trackConfirmedPurchase({ transactionId, value, currency }) {
            trackEvent('Purchase', { transaction_id: transactionId, value, currency });
          }
          export function trackEvent(name, params) {
            globalThis.__fe014Events.push({ name, params });
          }
        `,
      };
    }
    return nextLoad(url, _context);
  },
});

const { startRazorpayCheckout, useEntitlements } = await import('../src/utils/payment.ts');

function installFakeBrowser(razorpayFactory) {
  const prevWin = globalThis.window;
  globalThis.window = {
    location: { hostname: '127.0.0.1', origin: 'http://127.0.0.1:4173', pathname: '/create/for-my-princess' },
    Razorpay: razorpayFactory,
  };
  return () => {
    globalThis.window = prevWin;
  };
}

function jsonResp(body, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json' },
  });
}

test('FE-014: server-verified checkout returns actual payment_id and updates entitlements', async () => {
  let lastOpts = null;
  const restore = installFakeBrowser(function FakeRazorpay(opts) {
    lastOpts = opts;
    this.open = () => {};
  });
  const origFetch = globalThis.fetch;
  globalThis.__fe014Events = [];

  try {
    const ownedEntitlements = {
      is_pro: true,
      has_unlimited: false,
      credits_remaining: 0,
      active_purchases: [],
      owned_templates: [
        { template_slug: 'for-my-princess', template_key: 'love', order_id: 'order_TEST001', source: 'purchase', granted_at: 1700000000 },
      ],
      subscription: null,
    };

    const calls = [];
    globalThis.fetch = async (url, init) => {
      calls.push({ url: String(url), body: init?.body ? JSON.parse(String(init.body)) : null });
      if (String(url).includes('razorpay-order.php')) {
        return jsonResp({ ok: true, order_id: 'order_TEST001', amount: 4900, currency: 'INR', key_id: 'rzp_test_unit' });
      }
      if (String(url).includes('razorpay-verify.php')) {
        return jsonResp({
          ok: true,
          verified: true,
          order_id: 'order_TEST001',
          payment_id: 'pay_ACTUAL123',
          plan: 'template',
          purchase_id: 'pur_001',
          entitlements: ownedEntitlements,
        });
      }
      throw new Error(`Unexpected fetch ${url}`);
    };

    let successLicense = null;
    let errorMsg = null;
    let cancelled = false;
    await startRazorpayCheckout({
      plan: 'template',
      purchaseType: 'template',
      templateSlug: 'for-my-princess',
      customerName: '',
      customerEmail: '',
      onSuccess: (license) => { successLicense = license; },
      onCancel: () => { cancelled = true; },
      onError: (msg) => { errorMsg = msg; },
    });

    assert.ok(lastOpts, 'Razorpay.open should have been called');
    assert.equal(successLicense, null, 'Success must NOT fire before server verification');

    // Duplicate startRazorpayCheckout while checkout is open must be suppressed
    await startRazorpayCheckout({
      plan: 'template',
      purchaseType: 'template',
      templateSlug: 'for-my-princess',
      onSuccess: () => {},
      onError: () => {},
    });
    assert.equal(calls.filter((c) => c.url.includes('razorpay-order.php')).length, 1);

    // Invoke Razorpay handler callback (server verifies)
    await lastOpts.handler({
      razorpay_order_id: 'order_TEST001',
      razorpay_payment_id: 'pay_ACTUAL123',
      razorpay_signature: 'valid-hmac-sig',
    });

    assert.equal(cancelled, false);
    assert.equal(errorMsg, null);
    assert.equal(successLicense?.paymentId, 'pay_ACTUAL123');
    assert.equal(successLicense?.orderId, 'order_TEST001');
    assert.equal(useEntitlements().owned_templates?.length, 1);
    assert.equal(
      globalThis.__fe014Events.some((e) => e.name === 'Purchase' && e.params.transaction_id === 'order_TEST001' && e.params.value === 49),
      true
    );

    // Duplicate handler callback keeps single owned template record (no client duplication)
    await lastOpts.handler({
      razorpay_order_id: 'order_TEST001',
      razorpay_payment_id: 'pay_ACTUAL123',
      razorpay_signature: 'valid-hmac-sig',
    });
    assert.equal(useEntitlements().owned_templates?.length, 1);
  } finally {
    globalThis.fetch = origFetch;
    restore();
  }
});

test('FE-014: unverified payment and cancelled modal never trigger success receipt', async () => {
  let lastOpts = null;
  const restore = installFakeBrowser(function FakeRazorpay(opts) {
    lastOpts = opts;
    this.open = () => {};
  });
  const origFetch = globalThis.fetch;

  try {
    // 1. Server returns verified: false
    globalThis.fetch = async (url) => {
      if (String(url).includes('razorpay-order.php')) {
        return jsonResp({ ok: true, order_id: 'order_TEST002', amount: 4900, currency: 'INR', key_id: 'rzp_test_unit' });
      }
      return jsonResp({ ok: true, verified: false, error: 'Signature mismatch' });
    };

    let succeeded = false;
    let errorMsg = null;
    await startRazorpayCheckout({
      plan: 'template',
      purchaseType: 'template',
      templateSlug: 'for-my-princess',
      onSuccess: () => { succeeded = true; },
      onError: (msg) => { errorMsg = msg; },
    });
    await lastOpts.handler({
      razorpay_order_id: 'order_TEST002',
      razorpay_payment_id: 'pay_FAKE',
      razorpay_signature: 'bad-sig',
    });
    assert.equal(succeeded, false);
    assert.match(errorMsg ?? '', /verification failed/i);

    // 2. HTTP 400 invalid_signature from verify endpoint
    globalThis.fetch = async (url) => {
      if (String(url).includes('razorpay-order.php')) {
        return jsonResp({ ok: true, order_id: 'order_TEST003', amount: 4900, currency: 'INR', key_id: 'rzp_test_unit' });
      }
      return jsonResp({ ok: false, error: 'Invalid payment signature', code: 'invalid_signature' }, 400);
    };
    succeeded = false;
    errorMsg = null;
    await startRazorpayCheckout({
      plan: 'template',
      purchaseType: 'template',
      templateSlug: 'for-my-princess',
      onSuccess: () => { succeeded = true; },
      onError: (msg) => { errorMsg = msg; },
    });
    await lastOpts.handler({
      razorpay_order_id: 'order_TEST003',
      razorpay_payment_id: 'pay_BAD',
      razorpay_signature: 'tampered',
    });
    assert.equal(succeeded, false);
    assert.match(errorMsg ?? '', /Invalid payment signature/i);

    // 3. User dismisses/cancels Razorpay checkout
    let cancelled = false;
    succeeded = false;
    await startRazorpayCheckout({
      plan: 'template',
      purchaseType: 'template',
      templateSlug: 'for-my-princess',
      onSuccess: () => { succeeded = true; },
      onCancel: () => { cancelled = true; },
      onError: () => {},
    });
    lastOpts.modal.ondismiss();
    assert.equal(cancelled, true);
    assert.equal(succeeded, false);
  } finally {
    globalThis.fetch = origFetch;
    restore();
  }
});

test('FE-014: ProUpgradeModal and MohitCreatePage preserve receipt visibility, close guards, and clearable inputs', () => {
  const modalSrc = fs.readFileSync(path.join(ROOT, 'src/components/ProUpgradeModal.tsx'), 'utf8');
  const createSrc = fs.readFileSync(path.join(ROOT, 'src/mohit/pages/MohitCreatePage.tsx'), 'utf8');

  assert.equal(modalSrc.includes('if (open && !wasOpenRef.current)'), true, 'Inputs prefilled once per open');
  assert.equal(modalSrc.includes("if (e.key === 'Escape' && !loading)"), true, 'Escape blocked while loading');
  assert.equal(modalSrc.includes('if (loading) return;'), true, 'Backdrop/close blocked while loading');
  assert.equal(modalSrc.includes('disabled={loading}'), true, 'Close & form controls disabled while loading');
  assert.equal(modalSrc.includes('Payment ID: {receipt.paymentId}'), true, 'Receipt displays actual Payment ID');
  assert.equal(modalSrc.includes('onClick={() => (onContinue ? onContinue() : onClose())}'), true, 'Continue triggers explicit callback');
  assert.equal(createSrc.includes('void finalizePublish();'), true, 'MohitCreatePage publishes on Continue');
  assert.equal(
    /onUnlocked=\{\(\) => \{\s*void refreshUserEntitlements\(\);\s*\}\}/.test(createSrc),
    true,
    'MohitCreatePage onUnlocked refreshes entitlements without closing the receipt modal'
  );
});
