import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  OURSONG_DEFAULT_DATA,
  OURSONG_MANIFEST,
  validateOurSongStep,
} from '../src/templates/oursong/manifest.ts';

test('TPL-013 manifest, defaults, and step validation work', () => {
  assert.equal(OURSONG_MANIFEST.templateKey, 'oursong');
  assert.equal(OURSONG_MANIFEST.slug, 'you-are-my-favourite-song');
  assert.equal(OURSONG_MANIFEST.scenes.length, 2);

  assert.equal(validateOurSongStep(1, OURSONG_DEFAULT_DATA), null);
  assert.equal(validateOurSongStep(2, OURSONG_DEFAULT_DATA), null);
  assert.equal(validateOurSongStep(3, OURSONG_DEFAULT_DATA), null);

  assert.ok(validateOurSongStep(2, { ...OURSONG_DEFAULT_DATA, frames: [] }));
});

test('TPL-013 is wired into registry, TemplateLivePreview, and RecipientPage', () => {
  const root = path.resolve(import.meta.dirname, '..');
  const reg = fs.readFileSync(path.join(root, 'src/templates/registry.ts'), 'utf8');
  const rec = fs.readFileSync(path.join(root, 'src/pages/RecipientPage.tsx'), 'utf8');
  const prev = fs.readFileSync(path.join(root, 'src/mohit/components/TemplateLivePreview.tsx'), 'utf8');
  assert.match(reg, /OURSONG_MANIFEST/);
  assert.match(rec, /payload\.k === 'oursong'/);
  assert.match(prev, /oursong:/);
});
