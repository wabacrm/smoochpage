import assert from 'node:assert/strict';
import test from 'node:test';
import './support/ts-resolve.mjs';

const { fetchCardFromServer, saveCardAndBuildShareUrl, unlockCardOnServer } = await import('../src/utils/codec.ts');
const { getFirebaseAuth } = await import('../src/lib/firebase.ts');

test('fetchCardFromServer keeps locked flag and never exposes private content before unlock', async () => {
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async () =>
    new Response(
      JSON.stringify({
        ok: true,
        locked: true,
        card: { i: 'abc1234', k: 'love', t: 'Aditi', f: 'Rohan', pq: 'Our anniversary', locked: true },
      }),
      { status: 200, headers: { 'content-type': 'application/json' } }
    );
  try {
    const card = await fetchCardFromServer('abc1234', 'love');
    assert.ok(card);
    assert.equal(card.locked, true);
    assert.equal(card.pq, 'Our anniversary');
    assert.equal(card.pc, undefined);
    assert.equal(card.m, '');
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test('unlockCardOnServer returns unlocked private content on correct passcode', async () => {
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async (_url, init) => {
    const body = JSON.parse(String(init?.body || '{}'));
    assert.equal(body.id, 'abc1234');
    assert.equal(body.passcode, '1402');
    return new Response(
      JSON.stringify({
        ok: true,
        unlocked: true,
        card: { i: 'abc1234', k: 'love', t: 'Aditi', f: 'Rohan', m: 'Secret message!' },
      }),
      { status: 200, headers: { 'content-type': 'application/json' } }
    );
  };
  try {
    const res = await unlockCardOnServer('abc1234', '1402', 'love');
    assert.equal(res.ok, true);
    if (res.ok) {
      assert.equal(res.card.m, 'Secret message!');
      assert.equal(res.card.pc, undefined);
    }
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test('unlockCardOnServer returns 401 error on incorrect passcode', async () => {
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async () =>
    new Response(JSON.stringify({ ok: false, error: 'Incorrect passcode', code: 'invalid_passcode' }), {
      status: 401,
      headers: { 'content-type': 'application/json' },
    });
  try {
    const res = await unlockCardOnServer('abc1234', '0000', 'love');
    assert.equal(res.ok, false);
    if (!res.ok) {
      assert.equal(res.status, 401);
      assert.equal(res.error, 'Incorrect passcode');
    }
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test('unlockCardOnServer handles missing passcode (400) and unauthorized/not-found (404)', async () => {
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async () =>
    new Response(
      JSON.stringify({ ok: false, error: 'Card ID and passcode are required', code: 'invalid_unlock_request' }),
      { status: 400, headers: { 'content-type': 'application/json' } }
    );
  try {
    const missing = await unlockCardOnServer('abc1234', '', 'love');
    assert.equal(missing.ok, false);
    if (!missing.ok) assert.equal(missing.status, 400);

    globalThis.fetch = async () =>
      new Response(JSON.stringify({ ok: false, error: 'Card not found', code: 'card_not_found' }), {
        status: 404,
        headers: { 'content-type': 'application/json' },
      });
    const notFound = await unlockCardOnServer('abc1234', '1402', 'love');
    assert.equal(notFound.ok, false);
    if (!notFound.ok) assert.equal(notFound.status, 404);
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test('unlockCardOnServer handles network error gracefully', async () => {
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async () => {
    throw new Error('Network down');
  };
  try {
    const res = await unlockCardOnServer('abc1234', '1402', 'love');
    assert.equal(res.ok, false);
    if (!res.ok) {
      assert.equal(res.status, 0);
      assert.match(res.error, /Network error/i);
    }
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test('saveCardAndBuildShareUrl returns structured unauthorized error (401) and never falls back to #m= hash', async () => {
  assert.equal(getFirebaseAuth(), null);
  const res = await saveCardAndBuildShareUrl(
    { k: 'love', t: 'Aditi', f: 'Rohan', m: 'Hi', s: 'b', i: 'tmp1' },
    'https://smoochpage.store'
  );
  assert.equal(res.ok, false);
  if (!res.ok) {
    assert.equal(res.code, 'unauthorized');
    assert.equal(res.status, 401);
  }
});
