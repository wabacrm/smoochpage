import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  NIGHTOFLIGHTS_DEFAULT_DATA,
  NIGHTOFLIGHTS_MANIFEST,
  validateNightOfLightsStep,
} from '../src/templates/nightoflights/manifest.ts';

test('TPL-018 manifest, defaults, and step validation work', () => {
  assert.equal(NIGHTOFLIGHTS_MANIFEST.templateKey, 'nightoflights');
  assert.equal(NIGHTOFLIGHTS_MANIFEST.slug, 'a-night-full-of-lights');
  assert.equal(NIGHTOFLIGHTS_MANIFEST.scenes.length, 6);

  assert.equal(validateNightOfLightsStep(1, NIGHTOFLIGHTS_DEFAULT_DATA), null);
  assert.equal(validateNightOfLightsStep(2, NIGHTOFLIGHTS_DEFAULT_DATA), null);
  assert.equal(validateNightOfLightsStep(3, NIGHTOFLIGHTS_DEFAULT_DATA), null);

  assert.ok(validateNightOfLightsStep(3, { ...NIGHTOFLIGHTS_DEFAULT_DATA, letterBody: 'hi' }));
});

test('TPL-018 is wired into registry, TemplateLivePreview, and RecipientPage', () => {
  const root = path.resolve(import.meta.dirname, '..');
  const reg = fs.readFileSync(path.join(root, 'src/templates/registry.ts'), 'utf8');
  const rec = fs.readFileSync(path.join(root, 'src/pages/RecipientPage.tsx'), 'utf8');
  const prev = fs.readFileSync(path.join(root, 'src/mohit/components/TemplateLivePreview.tsx'), 'utf8');
  assert.match(reg, /NIGHTOFLIGHTS_MANIFEST/);
  assert.match(rec, /payload\.k === 'nightoflights'/);
  assert.match(prev, /nightoflights:/);
});
