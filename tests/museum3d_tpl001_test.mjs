import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  MUSEUM3D_DEFAULT_DATA,
  MUSEUM3D_MANIFEST,
  MUSEUM3D_THEME_TOKENS,
} from '../src/templates/museum3d/manifest.ts';

test('TPL-001 3D Museum manifest and defaults are valid', () => {
  assert.equal(MUSEUM3D_MANIFEST.templateKey, 'museum3d');
  assert.equal(MUSEUM3D_MANIFEST.slug, '3d-museum');
  assert.equal(MUSEUM3D_DEFAULT_DATA.floors.length, 3);
  assert.ok(Object.keys(MUSEUM3D_THEME_TOKENS).includes('ivory'));
  assert.ok(Object.keys(MUSEUM3D_THEME_TOKENS).includes('obsidian'));
  assert.ok(Object.keys(MUSEUM3D_THEME_TOKENS).includes('rose'));
});

test('TPL-001 3D Museum is wired into registry, RecipientPage and TemplateLivePreview', () => {
  const root = path.resolve(import.meta.dirname, '..');
  const reg = fs.readFileSync(path.join(root, 'src/templates/registry.ts'), 'utf8');
  const rec = fs.readFileSync(path.join(root, 'src/pages/RecipientPage.tsx'), 'utf8');
  const prev = fs.readFileSync(path.join(root, 'src/mohit/components/TemplateLivePreview.tsx'), 'utf8');
  assert.match(reg, /MUSEUM3D_MANIFEST/);
  assert.match(rec, /payload\.k === 'museum3d'/);
  assert.match(prev, /museum3d:/);
});
