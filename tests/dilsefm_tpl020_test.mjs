import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  DILSEFM_DEFAULT_DATA,
  DILSEFM_MANIFEST,
  validateDilSeFmStep,
} from '../src/templates/dilsefm/manifest.ts';

test('TPL-020 manifest, defaults, and step validation work', () => {
  assert.equal(DILSEFM_MANIFEST.templateKey, 'dilsefm');
  assert.equal(DILSEFM_MANIFEST.slug, 'dil-se-fm-dedication');
  assert.equal(DILSEFM_MANIFEST.scenes.length, 2);

  assert.equal(validateDilSeFmStep(1, DILSEFM_DEFAULT_DATA), null);
  assert.equal(validateDilSeFmStep(2, DILSEFM_DEFAULT_DATA), null);
  assert.equal(validateDilSeFmStep(3, DILSEFM_DEFAULT_DATA), null);

  assert.ok(validateDilSeFmStep(2, { ...DILSEFM_DEFAULT_DATA, stations: [] }));
  assert.ok(validateDilSeFmStep(3, { ...DILSEFM_DEFAULT_DATA, secretMessage: 'hi' }));
});

test('TPL-020 is wired into registry, TemplateLivePreview, and RecipientPage', () => {
  const root = path.resolve(import.meta.dirname, '..');
  const reg = fs.readFileSync(path.join(root, 'src/templates/registry.ts'), 'utf8');
  const rec = fs.readFileSync(path.join(root, 'src/pages/RecipientPage.tsx'), 'utf8');
  const prev = fs.readFileSync(path.join(root, 'src/mohit/components/TemplateLivePreview.tsx'), 'utf8');
  assert.match(reg, /DILSEFM_MANIFEST/);
  assert.match(rec, /payload\.k === 'dilsefm'/);
  assert.match(prev, /dilsefm:/);
});
