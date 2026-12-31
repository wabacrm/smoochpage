import './support/ts-resolve.mjs';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';

const ROOT = process.cwd();
const { saveCardAndBuildShareUrl } = await import('../src/utils/codec.ts');

test('Native builders use server order pricing or pass templatePriceInr to ProUpgradeModal', () => {
  const builders = fs
    .readdirSync(path.join(ROOT, 'src/templates'), { recursive: true })
    .filter((f) => typeof f === 'string' && f.endsWith('Builder.tsx'));
  assert.ok(builders.length >= 21, `Expected >=21 builders, found ${builders.length}`);

  const missing = [];
  for (const rel of builders) {
    const src = fs.readFileSync(path.join(ROOT, 'src/templates', rel), 'utf8');
    if (rel === 'midnightbday/MidnightBdayBuilder.tsx') {
      assert.match(src, /template_slug: productSlug/);
      assert.match(src, /amount: order.amount/);
      assert.match(src, /order_id: order.order_id/);
      continue;
    }
    const match = src.match(/<ProUpgradeModal[\s\S]*?\/>/);
    assert.ok(match, `${rel} must render ProUpgradeModal`);
    if (!match[0].includes('templatePriceInr=')) {
      missing.push(rel);
    }
  }
  assert.deepEqual(missing, [], `Builders missing templatePriceInr: ${missing.join(', ')}`);
});

test('MohitProductPage uses dynamic Create now / Start free label with zero hardcoded Start free CTAs', () => {
  const src = fs.readFileSync(path.join(ROOT, 'src/mohit/pages/MohitProductPage.tsx'), 'utf8');
  assert.ok(
    src.includes("const createLabel = product.price > 0 ? 'Create now' : 'Start free';"),
    'MohitProductPage must derive createLabel from product.price'
  );
  assert.equal(
    />Start free</.test(src),
    false,
    'MohitProductPage must not contain hardcoded >Start free< button text'
  );
  const usages = (src.match(/\{createLabel\}/g) || []).length;
  assert.ok(usages >= 6, `Expected >=6 {createLabel} CTA usages, got ${usages}`);
});

test('saveCardAndBuildShareUrl distinguishes create (POST) from edit (PUT) and fixes legacy cardId arg', async () => {
  const origFetch = globalThis.fetch;
  const origWindow = globalThis.window;
  const calls = [];

  try {
    globalThis.window = { location: { origin: 'https://smoochpage.store', hostname: 'smoochpage.store' } };
    globalThis.fetch = async (url, init) => {
      calls.push({ url, method: init?.method, body: JSON.parse(init?.body || '{}') });
      return Response.json({ ok: true, id: 'abc12345' });
    };

    const samplePayload = {
      k: 'christmas3d',
      t: 'Aanya',
      f: 'Kabir',
      m: 'Merry Christmas!',
      s: 'b',
      i: 'temp01',
    };

    // Mock missing Firebase token? apiRequest throws without token — verify by providing minimal stub via auth?
    // Test directly by ensuring code handles options & origin cleanly when backend responds via fetch override.
    const rCreate = await saveCardAndBuildShareUrl(samplePayload, 'https://smoochpage.store');
    // Without Firebase auth in Node, apiRequest returns 401 unauthorized cleanly (never fabricates share URL).
    assert.equal(rCreate.ok, false);
    assert.equal(rCreate.code, 'unauthorized');

    const codecSrc = fs.readFileSync(path.join(ROOT, 'src/utils/codec.ts'), 'utf8');
    assert.ok(codecSrc.includes("method: isUpdate ? 'PUT' : 'POST'"), 'codec must use PUT for edits');
    assert.ok(codecSrc.includes('/api/card.php?action=update&id='), 'codec must target update endpoint');
    assert.ok(codecSrc.includes("'newyear3d'") && codecSrc.includes("'christmas3d'"), 'VALID_TEMPLATES includes 3D keys');
    assert.ok(
      codecSrc.includes('if (/^https?:\\/\\//i.test(trimmed))'),
      'codec must not interpolate a non-URL editCardId as origin'
    );
  } finally {
    globalThis.fetch = origFetch;
    globalThis.window = origWindow;
  }
});

test('runtime.ts preserves resolveActiveScenes, exports draft status hook, and strips secret fields', () => {
  const src = fs.readFileSync(path.join(ROOT, 'src/templates/runtime.ts'), 'utf8');
  assert.ok(src.includes('export function resolveActiveScenes'), 'resolveActiveScenes must stay exported');
  assert.ok(src.includes('export function useTemplateDraftStatus'), 'useTemplateDraftStatus must be exported');
  assert.ok(src.includes('passcode|pin|password|pc'), 'secret keys must be stripped from drafts');
  assert.ok(src.includes("{ auth: true }"), 'native draft requests must authenticate');
  assert.ok(src.includes("result.source === 'guest_handoff'"), 'guest handoff fallback revision must stay aligned');
  assert.ok(src.includes("method: 'DELETE'"), 'clearDraft must delete server draft');
});
