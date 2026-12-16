import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  ALBUM3D_DEFAULT_DATA,
  ALBUM3D_MANIFEST,
  ALBUM3D_THEME_TOKENS,
} from '../src/templates/album3d/manifest.ts';

test('TPL-004 3D Photo Album manifest and defaults are valid', () => {
  assert.equal(ALBUM3D_MANIFEST.templateKey, 'album3d');
  assert.equal(ALBUM3D_MANIFEST.slug, '3d-photo-album');
  assert.equal(ALBUM3D_DEFAULT_DATA.chapters.length, 3);
  assert.ok(Object.keys(ALBUM3D_THEME_TOKENS).includes('linen'));
  assert.ok(Object.keys(ALBUM3D_THEME_TOKENS).includes('velvet'));
  assert.ok(Object.keys(ALBUM3D_THEME_TOKENS).includes('cream'));
});

test('TPL-004 3D Photo Album is wired into registry, RecipientPage and TemplateLivePreview', () => {
  const root = path.resolve(import.meta.dirname, '..');
  const reg = fs.readFileSync(path.join(root, 'src/templates/registry.ts'), 'utf8');
  const rec = fs.readFileSync(path.join(root, 'src/pages/RecipientPage.tsx'), 'utf8');
  const prev = fs.readFileSync(path.join(root, 'src/mohit/components/TemplateLivePreview.tsx'), 'utf8');
  assert.match(reg, /ALBUM3D_MANIFEST/);
  assert.match(rec, /payload\.k === 'album3d'/);
  assert.match(prev, /album3d:/);
});
