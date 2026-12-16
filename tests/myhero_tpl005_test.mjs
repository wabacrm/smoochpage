import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  MYHERO_DEFAULT_DATA,
  MYHERO_MANIFEST,
  MYHERO_THEME_TOKENS,
} from '../src/templates/myhero/manifest.ts';

test('TPL-005 My Hero Always manifest and defaults are valid', () => {
  assert.equal(MYHERO_MANIFEST.templateKey, 'myhero');
  assert.equal(MYHERO_MANIFEST.slug, 'my-hero-always');
  assert.equal(MYHERO_DEFAULT_DATA.medals.length, 4);
  assert.ok(Object.keys(MYHERO_THEME_TOKENS).includes('rooftop'));
  assert.ok(Object.keys(MYHERO_THEME_TOKENS).includes('gold'));
  assert.ok(Object.keys(MYHERO_THEME_TOKENS).includes('midnight'));
});

test('TPL-005 My Hero Always is wired into registry, RecipientPage and TemplateLivePreview', () => {
  const root = path.resolve(import.meta.dirname, '..');
  const reg = fs.readFileSync(path.join(root, 'src/templates/registry.ts'), 'utf8');
  const rec = fs.readFileSync(path.join(root, 'src/pages/RecipientPage.tsx'), 'utf8');
  const prev = fs.readFileSync(path.join(root, 'src/mohit/components/TemplateLivePreview.tsx'), 'utf8');
  assert.match(reg, /MYHERO_MANIFEST/);
  assert.match(rec, /payload\.k === 'myhero'/);
  assert.match(prev, /myhero:/);
});
