import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  BDAYCOUNTDOWN_DEFAULT_DATA,
  BDAYCOUNTDOWN_MANIFEST,
  validateBdayCountdownStep,
} from '../src/templates/bdaycountdown/manifest.ts';

test('TPL-015 manifest, defaults, and step validation work', () => {
  assert.equal(BDAYCOUNTDOWN_MANIFEST.templateKey, 'bdaycountdown');
  assert.equal(BDAYCOUNTDOWN_MANIFEST.slug, 'birthday-countdown');
  assert.equal(BDAYCOUNTDOWN_MANIFEST.scenes.length, 3);

  assert.equal(validateBdayCountdownStep(1, BDAYCOUNTDOWN_DEFAULT_DATA), null);
  assert.equal(validateBdayCountdownStep(2, BDAYCOUNTDOWN_DEFAULT_DATA), null);
  assert.equal(validateBdayCountdownStep(3, BDAYCOUNTDOWN_DEFAULT_DATA), null);

  assert.ok(validateBdayCountdownStep(2, { ...BDAYCOUNTDOWN_DEFAULT_DATA, days: [] }));
  assert.ok(validateBdayCountdownStep(3, { ...BDAYCOUNTDOWN_DEFAULT_DATA, finaleLetter: 'hi' }));
});

test('TPL-015 is wired into registry, TemplateLivePreview, and RecipientPage', () => {
  const root = path.resolve(import.meta.dirname, '..');
  const reg = fs.readFileSync(path.join(root, 'src/templates/registry.ts'), 'utf8');
  const rec = fs.readFileSync(path.join(root, 'src/pages/RecipientPage.tsx'), 'utf8');
  const prev = fs.readFileSync(path.join(root, 'src/mohit/components/TemplateLivePreview.tsx'), 'utf8');
  assert.match(reg, /BDAYCOUNTDOWN_MANIFEST/);
  assert.match(rec, /payload\.k === 'bdaycountdown'/);
  assert.match(prev, /bdaycountdown:/);
});
