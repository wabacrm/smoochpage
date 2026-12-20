import assert from 'node:assert/strict';
import fs from 'node:fs';
import { registerHooks } from 'node:module';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath, pathToFileURL } from 'node:url';

// Controllable auth stub used only inside this test process so we execute the
// real src/lib/api.ts and src/mohit/data/catalog.ts modules without altering
// package.json or tsconfig module settings.
globalThis.__testAuthState = {
  currentUser: null,
  tokenCalls: [],
};

const REACT_STUB_URL = 'test-stub:react';
const FIREBASE_STUB_URL = 'test-stub:firebase';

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
  load(url, context, nextLoad) {
    if (url === REACT_STUB_URL) {
      return {
        format: 'module',
        shortCircuit: true,
        source: `
          export function useState(init) {
            return [typeof init === 'function' ? init() : init, () => {}];
          }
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
            const state = globalThis.__testAuthState;
            return { currentUser: state?.currentUser ?? null };
          }
        `,
      };
    }
    return nextLoad(url, context);
  },
});

const { ApiError, apiRequest } = await import('../src/lib/api.ts');
const { MOHIT_PRODUCTS, isRetiredPublicTemplate, refreshCatalog, useCatalog } = await import(
  '../src/mohit/data/catalog.ts'
);

const SAMPLE_LIVE_TEMPLATES = [
  {
    slug: 'loveflix',
    template_key: 'loveos',
    title: 'LoveFlix',
    category: 'proposal',
    category_label: 'Cinematic Special',
    tagline: 'Retired legacy template',
    price_inr: 149,
    mrp_inr: 499,
    discount_pct: 70,
    rating: 0,
    review_count: 0,
    likes: 341,
    badge: null,
    is_dark_special: true,
    coming_soon: false,
    gradient: 'linear-gradient(135deg, #1E1418 0%, #581828 100%)',
    accent: '#E50914',
    emoji: '🎬',
    highlights: ['Live highlight'],
    best_for: ['Anniversary'],
    is_pro: true,
    is_active: true,
    sort_order: 1,
  },
  {
    slug: 'for-my-princess',
    template_key: 'love',
    title: 'For My Princess',
    category: 'romance',
    category_label: 'Romance',
    tagline: 'Live MySQL catalog tagline',
    price_inr: 49,
    mrp_inr: 199,
    discount_pct: 75,
    rating: 0,
    review_count: 0,
    likes: 120,
    badge: 'Popular',
    is_dark_special: false,
    coming_soon: false,
    gradient: 'linear-gradient(135deg, #FFF0F3 0%, #FFD6E0 100%)',
    accent: '#B32B49',
    emoji: '👑',
    highlights: ['Live highlight'],
    best_for: ['Partner'],
    is_pro: false,
    is_active: true,
    sort_order: 2,
  },
];

function jsonResponse(payload, status = 200) {
  return new Response(JSON.stringify(payload), {
    status,
    headers: { 'content-type': 'application/json' },
  });
}

function getHeaderCaseInsensitive(headers, name) {
  if (!headers) return undefined;
  const target = name.toLowerCase();
  for (const [k, v] of Object.entries(headers)) {
    if (k.toLowerCase() === target) return v;
  }
  return undefined;
}

test('initial catalog state treats offline defaults as fallback, never live, and hides retired products', () => {
  const initial = useCatalog();
  assert.equal(initial.source, 'fallback');
  assert.equal(initial.error, null);
  assert.equal(
    initial.products.length,
    MOHIT_PRODUCTS.filter((p) => !isRetiredPublicTemplate(p.slug)).length
  );
  assert.equal(initial.products.some((p) => p.slug === 'loveflix'), false);
});

test('signed-out visitor loads public catalog without Authorization header or missing_token error', async () => {
  const originalFetch = globalThis.fetch;
  globalThis.__testAuthState = { currentUser: null, tokenCalls: [] };
  const calls = [];
  globalThis.fetch = async (url, init) => {
    calls.push({ url: String(url), headers: init?.headers || {} });
    return jsonResponse({ ok: true, templates: SAMPLE_LIVE_TEMPLATES, source: 'mysql' });
  };
  try {
    await refreshCatalog(true);
    const state = useCatalog();
    assert.equal(calls.length, 1);
    assert.equal(calls[0].url, '/api/templates.php');
    assert.equal(getHeaderCaseInsensitive(calls[0].headers, 'authorization'), undefined);
    assert.equal(globalThis.__testAuthState.tokenCalls.length, 0);
    assert.equal(state.source, 'live');
    assert.equal(state.error, null);
    assert.equal(state.products.length, 1);
    assert.equal(state.products[0].slug, 'for-my-princess');
    assert.equal(state.products[0].title, 'For My Princess');
    assert.equal(state.products.some((p) => p.slug === 'loveflix'), false);
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test('signed-in visitor can still load the public catalog', async () => {
  const originalFetch = globalThis.fetch;
  const tokenCalls = [];
  globalThis.__testAuthState = {
    currentUser: {
      async getIdToken(forceRefresh) {
        tokenCalls.push(forceRefresh);
        return 'fake-firebase-id-token';
      },
    },
    tokenCalls,
  };
  const calls = [];
  globalThis.fetch = async (url, init) => {
    calls.push({ url: String(url), headers: init?.headers || {} });
    return jsonResponse({ ok: true, templates: SAMPLE_LIVE_TEMPLATES, source: 'mysql' });
  };
  try {
    await refreshCatalog(true);
    const state = useCatalog();
    assert.equal(calls.length, 1);
    assert.equal(calls[0].url, '/api/templates.php');
    assert.equal(getHeaderCaseInsensitive(calls[0].headers, 'authorization'), undefined);
    assert.equal(tokenCalls.length, 0);
    assert.equal(state.source, 'live');
    assert.equal(state.error, null);
    assert.equal(state.products[0].slug, 'for-my-princess');
    assert.equal(state.products.some((p) => p.slug === 'loveflix'), false);
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test('private API requests still require authentication by default and when auth:true', async () => {
  const originalFetch = globalThis.fetch;
  globalThis.__testAuthState = { currentUser: null, tokenCalls: [] };
  let fetchCount = 0;
  globalThis.fetch = async () => {
    fetchCount += 1;
    return jsonResponse({ ok: true });
  };
  try {
    await assert.rejects(
      () => apiRequest('/api/account.php?action=summary'),
      (err) => err instanceof ApiError && err.status === 401 && err.code === 'missing_token'
    );
    await assert.rejects(
      () => apiRequest('/api/admin.php?action=stats', { auth: true }),
      (err) => err instanceof ApiError && err.status === 401 && err.code === 'missing_token'
    );
    assert.equal(fetchCount, 0);
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test('private API 401/403 authentication failures remain unchanged', async () => {
  const originalFetch = globalThis.fetch;
  const tokenCalls = [];
  globalThis.__testAuthState = {
    currentUser: {
      async getIdToken(forceRefresh) {
        tokenCalls.push(forceRefresh);
        return forceRefresh ? 'refreshed-token' : 'expired-token';
      },
    },
    tokenCalls,
  };
  const authHeadersSeen = [];
  globalThis.fetch = async (_url, init) => {
    authHeadersSeen.push(getHeaderCaseInsensitive(init?.headers, 'authorization'));
    return jsonResponse({ ok: false, error: 'Unauthorized', code: 'invalid_token' }, 401);
  };
  try {
    await assert.rejects(
      () => apiRequest('/api/account.php?action=summary', { auth: true }),
      (err) => err instanceof ApiError && err.status === 401 && err.code === 'invalid_token'
    );
    assert.deepEqual(tokenCalls, [false, true]);
    assert.deepEqual(authHeadersSeen, ['Bearer expired-token', 'Bearer refreshed-token']);

    tokenCalls.length = 0;
    authHeadersSeen.length = 0;
    globalThis.fetch = async (_url, init) => {
      authHeadersSeen.push(getHeaderCaseInsensitive(init?.headers, 'authorization'));
      return jsonResponse({ ok: false, error: 'Forbidden', code: 'forbidden' }, 403);
    };
    await assert.rejects(
      () => apiRequest('/api/admin.php?action=stats', { auth: true }),
      (err) => err instanceof ApiError && err.status === 403 && err.code === 'forbidden'
    );
    assert.deepEqual(tokenCalls, [false]);
    assert.deepEqual(authHeadersSeen, ['Bearer expired-token']);
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test('catalog falls back safely on server unavailability and empty payload', async () => {
  const originalFetch = globalThis.fetch;
  globalThis.__testAuthState = { currentUser: null, tokenCalls: [] };
  try {
    // 1. Server 503 error must NOT be treated as live data
    globalThis.fetch = async () =>
      jsonResponse({ ok: false, error: 'Database unavailable', code: 'db_unavailable' }, 503);
    await refreshCatalog(true);
    let state = useCatalog();
    assert.equal(state.source, 'fallback');
    assert.match(state.error ?? '', /Database unavailable/);

    // 2. Empty templates array must NOT be treated as live data
    globalThis.fetch = async () =>
      jsonResponse({ ok: true, templates: [], source: 'mysql' }, 200);
    await refreshCatalog(true);
    state = useCatalog();
    assert.equal(state.source, 'fallback');
    assert.match(state.error ?? '', /empty template catalog/i);

    // 3. Network failure must NOT be treated as live data
    globalThis.fetch = async () => {
      throw new TypeError('Failed to fetch');
    };
    await refreshCatalog(true);
    state = useCatalog();
    assert.equal(state.source, 'fallback');
    assert.match(state.error ?? '', /Failed to fetch/);
  } finally {
    globalThis.fetch = originalFetch;
  }
});
