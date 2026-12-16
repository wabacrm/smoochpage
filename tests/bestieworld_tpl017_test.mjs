import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  BESTIEWORLD_DEFAULT_DATA,
  BESTIEWORLD_MANIFEST,
  validateBestieWorldStep,
} from '../src/templates/bestieworld/manifest.ts';

test('TPL-017 manifest, defaults, and step validation work', () => {
  assert.equal(BESTIEWORLD_MANIFEST.templateKey, 'bestieworld');
  assert.equal(BESTIEWORLD_MANIFEST.slug, 'bestie-world-friendship');
  assert.equal(BESTIEWORLD_MANIFEST.scenes.length, 5);

  assert.equal(validateBestieWorldStep(1, BESTIEWORLD_DEFAULT_DATA), null);
  assert.equal(validateBestieWorldStep(2, BESTIEWORLD_DEFAULT_DATA), null);
  assert.equal(validateBestieWorldStep(3, BESTIEWORLD_DEFAULT_DATA), null);

  assert.ok(validateBestieWorldStep(2, { ...BESTIEWORLD_DEFAULT_DATA, memories: [] }));
  assert.ok(validateBestieWorldStep(3, { ...BESTIEWORLD_DEFAULT_DATA, jarNotes: ['One'] }));
});

test('TPL-017 is wired into registry, TemplateLivePreview, and RecipientPage', () => {
  const root = path.resolve(import.meta.dirname, '..');
  const reg = fs.readFileSync(path.join(root, 'src/templates/registry.ts'), 'utf8');
  const rec = fs.readFileSync(path.join(root, 'src/pages/RecipientPage.tsx'), 'utf8');
  const prev = fs.readFileSync(path.join(root, 'src/mohit/components/TemplateLivePreview.tsx'), 'utf8');
  assert.match(reg, /BESTIEWORLD_MANIFEST/);
  assert.match(rec, /payload\.k === 'bestieworld'/);
  assert.match(prev, /bestieworld:/);
});
