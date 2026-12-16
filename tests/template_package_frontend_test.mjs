// Template package platform: host bridge validation and production-bundle guards.
// Run: node --test tests/template_package_frontend_test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { validateInbound, TEMPLATE_PROTOCOL } from '../src/templates/packages/bridge.ts';

const frame = { postMessage() {} };
const ctx = (mode = 'builder') => ({ frameWindow: frame, templateId: 'lights-on-birthday', mode });
const msg = (data, over = {}) => ({ source: frame, origin: 'null', data: { protocol: TEMPLATE_PROTOCOL, templateId: 'lights-on-birthday', ...data }, ...over });

test('accepts a well-formed message from the package frame', () => {
  assert.deepEqual(validateInbound(msg({ type: 'draft', payload: { a: 1 } }), ctx()), { type: 'draft', payload: { a: 1 } });
});

test('rejects spoofed sources, origins, protocols and template ids', () => {
  assert.equal(validateInbound(msg({ type: 'draft', payload: {} }, { source: {} }), ctx()), null);
  assert.equal(validateInbound(msg({ type: 'draft', payload: {} }, { source: null }), ctx()), null);
  assert.equal(validateInbound(msg({ type: 'draft', payload: {} }, { origin: 'https://smoochpage.com' }), ctx()), null);
  assert.equal(validateInbound(msg({ type: 'draft', payload: {}, protocol: 'smoochpage-template/2.0' }), ctx()), null);
  assert.equal(validateInbound(msg({ type: 'draft', payload: {}, templateId: 'other' }), ctx()), null);
  assert.equal(validateInbound({ source: frame, origin: 'null', data: 'string' }, ctx()), null);
});

test('enforces per-mode message types', () => {
  assert.equal(validateInbound(msg({ type: 'grant-entitlement' }), ctx()), null);
  assert.equal(validateInbound(msg({ type: 'publish-request', payload: {} }), ctx('recipient')), null);
  assert.equal(validateInbound(msg({ type: 'media-upload-request', requestId: 'r1', file: new Blob(['x'], { type: 'image/png' }) }), ctx('preview')), null);
});

test('rejects oversized payloads and bad uploads/deletes', () => {
  assert.equal(validateInbound(msg({ type: 'publish-request', payload: { big: 'x'.repeat(300_000) } }), ctx()), null);
  assert.equal(validateInbound(msg({ type: 'media-upload-request', requestId: 'r1', file: new Blob(['<script>'], { type: 'text/html' }) }), ctx()), null);
  assert.equal(validateInbound(msg({ type: 'media-upload-request', requestId: 'r1', file: 'not-a-blob' }), ctx()), null);
  assert.ok(validateInbound(msg({ type: 'media-upload-request', requestId: 'r1', file: new Blob(['x'], { type: 'image/webp' }) }), ctx()));
  assert.equal(validateInbound(msg({ type: 'media-delete-request', requestId: 'r2', url: '/api/card.php' }), ctx()), null);
  assert.equal(validateInbound(msg({ type: 'media-delete-request', requestId: 'r2', url: '/uploads/tplmedia/0123456789abcdef/../../x.webp' }), ctx()), null);
  assert.ok(validateInbound(msg({ type: 'media-delete-request', requestId: 'r2', url: '/uploads/tplmedia/0123456789abcdef/tm_0123456789abcdef.webp' }), ctx()));
});

test('package iframe never gets same-origin, popups or top navigation', () => {
  const src = readFileSync(new URL('../src/templates/packages/PackageFrame.tsx', import.meta.url), 'utf8');
  const m = src.match(/sandbox="([^"]+)"/);
  assert.ok(m, 'sandbox attribute present');
  assert.deepEqual(m[1].split(/\s+/).sort(), ['allow-forms', 'allow-scripts']);
});

test('test sign-in hook is compile-time gated and the deploy build does not enable it', () => {
  for (const f of ['../src/lib/api.ts', '../src/lib/auth.ts']) {
    const src = readFileSync(new URL(f, import.meta.url), 'utf8');
    const idx = src.indexOf("sessionStorage.getItem('smooch_e2e_token')");
    assert.ok(idx > 0);
    assert.match(src.slice(Math.max(0, idx - 300), idx), /VITE_E2E_AUTH === '1'/);
  }
  const wf = readFileSync(new URL('../.github/workflows/deploy-hostinger.yml', import.meta.url), 'utf8');
  assert.doesNotMatch(wf, /VITE_E2E_AUTH/);
});

test('runtime server is excluded from the site-wide frame and CSP headers only for itself', () => {
  const ht = readFileSync(new URL('../public/api/.htaccess', import.meta.url), 'utf8');
  assert.match(ht, /<Files "template-files\.php">/);
  assert.match(ht, /storage/);
});
