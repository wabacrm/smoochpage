import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  CHRISTMAS3D_DEFAULT_DATA,
  CHRISTMAS3D_MANIFEST,
  CHRISTMAS3D_THEME_TOKENS,
} from '../src/templates/christmas3d/manifest.ts';

test('TPL-002 Christmas Wonderland 3D manifest and defaults are valid', () => {
  assert.equal(CHRISTMAS3D_MANIFEST.templateKey, 'christmas3d');
  assert.equal(CHRISTMAS3D_MANIFEST.slug, 'christmas-wonderland-3d');
  assert.equal(CHRISTMAS3D_DEFAULT_DATA.stops.length, 4);
  assert.ok(Object.keys(CHRISTMAS3D_THEME_TOKENS).includes('snowfall'));
  assert.ok(Object.keys(CHRISTMAS3D_THEME_TOKENS).includes('evergreen'));
  assert.ok(Object.keys(CHRISTMAS3D_THEME_TOKENS).includes('midnight'));
});

test('TPL-002 Christmas Wonderland 3D is wired into registry, RecipientPage and TemplateLivePreview', () => {
  const root = path.resolve(import.meta.dirname, '..');
  const reg = fs.readFileSync(path.join(root, 'src/templates/registry.ts'), 'utf8');
  const rec = fs.readFileSync(path.join(root, 'src/pages/RecipientPage.tsx'), 'utf8');
  const prev = fs.readFileSync(path.join(root, 'src/mohit/components/TemplateLivePreview.tsx'), 'utf8');
  assert.match(reg, /CHRISTMAS3D_MANIFEST/);
  assert.match(rec, /payload\.k === 'christmas3d'/);
  assert.match(prev, /christmas3d:/);
});
