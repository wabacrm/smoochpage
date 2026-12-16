import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  LITTLEWORLD_DEFAULT_DATA,
  LITTLEWORLD_MANIFEST,
  validateLittleWorldStep,
} from '../src/templates/littleworld/manifest.ts';

test('TPL-006 manifest, defaults, and step validation work', () => {
  assert.equal(LITTLEWORLD_MANIFEST.templateKey, 'littleworld');
  assert.equal(LITTLEWORLD_MANIFEST.slug, 'little-world');
  assert.equal(LITTLEWORLD_MANIFEST.scenes.length, 2);

  assert.equal(validateLittleWorldStep(1, LITTLEWORLD_DEFAULT_DATA), null);
  assert.equal(validateLittleWorldStep(2, LITTLEWORLD_DEFAULT_DATA), null);
  assert.equal(validateLittleWorldStep(3, LITTLEWORLD_DEFAULT_DATA), null);

  assert.ok(validateLittleWorldStep(2, { ...LITTLEWORLD_DEFAULT_DATA, letterBody: 'hi' }));
  assert.ok(validateLittleWorldStep(3, { ...LITTLEWORLD_DEFAULT_DATA, secretMessage: 'hi' }));
});

test('TPL-006 is wired into registry, TemplateLivePreview, and RecipientPage', () => {
  const root = path.resolve(import.meta.dirname, '..');
  const reg = fs.readFileSync(path.join(root, 'src/templates/registry.ts'), 'utf8');
  const rec = fs.readFileSync(path.join(root, 'src/pages/RecipientPage.tsx'), 'utf8');
  const prev = fs.readFileSync(path.join(root, 'src/mohit/components/TemplateLivePreview.tsx'), 'utf8');
  assert.match(reg, /LITTLEWORLD_MANIFEST/);
  assert.match(rec, /payload\.k === 'littleworld'/);
  assert.match(prev, /littleworld:/);
});
