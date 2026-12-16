import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  SUPPOSEDTOBEHERE_DEFAULT_DATA,
  SUPPOSEDTOBEHERE_MANIFEST,
  validateSupposedToBeHereStep,
} from '../src/templates/supposedtobehere/manifest.ts';

test('TPL-008 manifest, defaults, and step validation work', () => {
  assert.equal(SUPPOSEDTOBEHERE_MANIFEST.templateKey, 'supposedtobehere');
  assert.equal(SUPPOSEDTOBEHERE_MANIFEST.slug, 'you-were-supposed-to-be-here');
  assert.equal(SUPPOSEDTOBEHERE_MANIFEST.scenes.length, 5);

  assert.equal(validateSupposedToBeHereStep(1, SUPPOSEDTOBEHERE_DEFAULT_DATA), null);
  assert.equal(validateSupposedToBeHereStep(2, SUPPOSEDTOBEHERE_DEFAULT_DATA), null);
  assert.equal(validateSupposedToBeHereStep(3, SUPPOSEDTOBEHERE_DEFAULT_DATA), null);

  assert.ok(validateSupposedToBeHereStep(2, { ...SUPPOSEDTOBEHERE_DEFAULT_DATA, unsentDrafts: ['One'] }));
  assert.ok(validateSupposedToBeHereStep(3, { ...SUPPOSEDTOBEHERE_DEFAULT_DATA, keepsakeNote: 'hi' }));
});

test('TPL-008 is wired into registry, TemplateLivePreview, and RecipientPage', () => {
  const root = path.resolve(import.meta.dirname, '..');
  const reg = fs.readFileSync(path.join(root, 'src/templates/registry.ts'), 'utf8');
  const rec = fs.readFileSync(path.join(root, 'src/pages/RecipientPage.tsx'), 'utf8');
  const prev = fs.readFileSync(path.join(root, 'src/mohit/components/TemplateLivePreview.tsx'), 'utf8');
  assert.match(reg, /SUPPOSEDTOBEHERE_MANIFEST/);
  assert.match(rec, /payload\.k === 'supposedtobehere'/);
  assert.match(prev, /supposedtobehere:/);
});
