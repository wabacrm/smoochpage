import assert from 'node:assert/strict';
import test from 'node:test';
import './support/ts-resolve.mjs';

const { ApiError, apiRequest } = await import('../src/lib/api.ts');

test('unauthenticated apiRequest with auth:true throws ApiError 401', async () => {
  await assert.rejects(
    () => apiRequest('/api/account.php?action=summary', { auth: true }),
    (err) => err instanceof ApiError && err.status === 401 && err.code === 'missing_token'
  );
});

test('public apiRequest with auth:false succeeds without Authorization header', async () => {
  const originalFetch = globalThis.fetch;
  let capturedHeaders = {};
  globalThis.fetch = async (_url, init) => {
    capturedHeaders = init?.headers || {};
    return new Response(JSON.stringify({ ok: true, announcement: 'hi' }), {
      status: 200,
      headers: { 'content-type': 'application/json' },
    });
  };
  try {
    const res = await apiRequest('/api/admin.php?action=public_settings', { auth: false });
    assert.equal(res.ok, true);
    assert.equal(capturedHeaders.Authorization, undefined);
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test('apiRequest with explicit Bearer header handles backend 503/500 failure cleanly', async () => {
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async () =>
    new Response(JSON.stringify({ ok: false, error: 'Database service unavailable', code: 'db_unavailable' }), {
      status: 503,
      headers: { 'content-type': 'application/json' },
    });
  try {
    await assert.rejects(
      () =>
        apiRequest('/api/auth-sync.php', {
          method: 'POST',
          auth: false,
          headers: { Authorization: 'Bearer fake.jwt.token' },
        }),
      (err) => err instanceof ApiError && err.status === 503 && err.code === 'db_unavailable'
    );
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test('apiRequest handles non-JSON/missing backend response gracefully', async () => {
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async () =>
    new Response('<html>502 Bad Gateway</html>', {
      status: 502,
      headers: { 'content-type': 'text/html' },
    });
  try {
    await assert.rejects(
      () => apiRequest('/api/auth-sync.php', { method: 'POST', auth: false }),
      (err) => err instanceof ApiError && err.status === 502
    );
  } finally {
    globalThis.fetch = originalFetch;
  }
});
