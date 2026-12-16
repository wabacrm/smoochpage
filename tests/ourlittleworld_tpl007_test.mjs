import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  OURLITTLEWORLD_DEFAULT_DATA,
  OURLITTLEWORLD_MANIFEST,
  validateOurLittleWorldStep,
} from '../src/templates/ourlittleworld/manifest.ts';

test('TPL-007 manifest, defaults, and step validation work', () => {
  assert.equal(OURLITTLEWORLD_MANIFEST.templateKey, 'ourlittleworld');
  assert.equal(OURLITTLEWORLD_MANIFEST.slug, 'our-little-world');
  assert.equal(OURLITTLEWORLD_MANIFEST.scenes.length, 2);

  assert.equal(validateOurLittleWorldStep(1, OURLITTLEWORLD_DEFAULT_DATA), null);
  assert.equal(validateOurLittleWorldStep(2, OURLITTLEWORLD_DEFAULT_DATA), null);
  assert.equal(validateOurLittleWorldStep(3, OURLITTLEWORLD_DEFAULT_DATA), null);

  assert.ok(validateOurLittleWorldStep(2, { ...OURLITTLEWORLD_DEFAULT_DATA, chats: [] }));
  assert.ok(validateOurLittleWorldStep(3, { ...OURLITTLEWORLD_DEFAULT_DATA, secretNote: 'hi' }));
});

test('TPL-007 is wired into registry, TemplateLivePreview, and RecipientPage', () => {
  const root = path.resolve(import.meta.dirname, '..');
  const reg = fs.readFileSync(path.join(root, 'src/templates/registry.ts'), 'utf8');
  const rec = fs.readFileSync(path.join(root, 'src/pages/RecipientPage.tsx'), 'utf8');
  const prev = fs.readFileSync(path.join(root, 'src/mohit/components/TemplateLivePreview.tsx'), 'utf8');
  assert.match(reg, /OURLITTLEWORLD_MANIFEST/);
  assert.match(rec, /payload\.k === 'ourlittleworld'/);
  assert.match(prev, /ourlittleworld:/);
});
