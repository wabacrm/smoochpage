import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  DREAMYBDAY_DEFAULT_DATA,
  DREAMYBDAY_MANIFEST,
  DREAMYBDAY_THEME_TOKENS,
} from '../src/templates/dreamybday/manifest.ts';

test('TPL-003 Dreamy 3D Birthday manifest and defaults are valid', () => {
  assert.equal(DREAMYBDAY_MANIFEST.templateKey, 'dreamybday');
  assert.equal(DREAMYBDAY_MANIFEST.slug, 'dreamy-3d-birthday');
  assert.equal(DREAMYBDAY_DEFAULT_DATA.wishes.length, 3);
  assert.equal(DREAMYBDAY_DEFAULT_DATA.coupons.length, 3);
  assert.ok(Object.keys(DREAMYBDAY_THEME_TOKENS).includes('blush'));
  assert.ok(Object.keys(DREAMYBDAY_THEME_TOKENS).includes('lavender'));
  assert.ok(Object.keys(DREAMYBDAY_THEME_TOKENS).includes('midnight'));
});

test('TPL-003 Dreamy 3D Birthday is wired into registry, RecipientPage and TemplateLivePreview', () => {
  const root = path.resolve(import.meta.dirname, '..');
  const reg = fs.readFileSync(path.join(root, 'src/templates/registry.ts'), 'utf8');
  const rec = fs.readFileSync(path.join(root, 'src/pages/RecipientPage.tsx'), 'utf8');
  const prev = fs.readFileSync(path.join(root, 'src/mohit/components/TemplateLivePreview.tsx'), 'utf8');
  assert.match(reg, /DREAMYBDAY_MANIFEST/);
  assert.match(rec, /payload\.k === 'dreamybday'/);
  assert.match(prev, /dreamybday:/);
});
