import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  MAKEYOUROWN_DEFAULT_DATA,
  MAKEYOUROWN_MANIFEST,
  validateMakeYourOwnStep,
} from '../src/templates/makeyourown/manifest.ts';

test('TPL-011 manifest, defaults, and step validation work', () => {
  assert.equal(MAKEYOUROWN_MANIFEST.templateKey, 'makeyourown');
  assert.equal(MAKEYOUROWN_MANIFEST.slug, 'make-your-own');
  assert.equal(MAKEYOUROWN_MANIFEST.scenes.length, 2);

  assert.equal(validateMakeYourOwnStep(1, MAKEYOUROWN_DEFAULT_DATA), null);
  assert.equal(validateMakeYourOwnStep(2, MAKEYOUROWN_DEFAULT_DATA), null);

  assert.ok(validateMakeYourOwnStep(2, { ...MAKEYOUROWN_DEFAULT_DATA, pages: [] }));
});

test('TPL-011 is wired into registry, TemplateLivePreview, and RecipientPage', () => {
  const root = path.resolve(import.meta.dirname, '..');
  const reg = fs.readFileSync(path.join(root, 'src/templates/registry.ts'), 'utf8');
  const rec = fs.readFileSync(path.join(root, 'src/pages/RecipientPage.tsx'), 'utf8');
  const prev = fs.readFileSync(path.join(root, 'src/mohit/components/TemplateLivePreview.tsx'), 'utf8');
  assert.match(reg, /MAKEYOUROWN_MANIFEST/);
  assert.match(rec, /payload\.k === 'makeyourown'/);
  assert.match(prev, /makeyourown:/);
});
