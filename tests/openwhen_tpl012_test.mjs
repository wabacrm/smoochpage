import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  OPENWHEN_DEFAULT_DATA,
  OPENWHEN_MANIFEST,
  validateOpenWhenStep,
} from '../src/templates/openwhen/manifest.ts';

const ROOT = process.cwd();

test('TPL-012 manifest, defaults, and step validation work', () => {
  assert.equal(OPENWHEN_MANIFEST.slug, 'open-when-letters');
  assert.equal(OPENWHEN_MANIFEST.templateKey, 'openwhen');
  assert.equal(OPENWHEN_DEFAULT_DATA.letters.length, 5);
  assert.equal(validateOpenWhenStep(1, OPENWHEN_DEFAULT_DATA), null);
  assert.equal(validateOpenWhenStep(2, OPENWHEN_DEFAULT_DATA), null);
  assert.equal(validateOpenWhenStep(3, OPENWHEN_DEFAULT_DATA), null);

  const badDraft = { ...OPENWHEN_DEFAULT_DATA, letters: OPENWHEN_DEFAULT_DATA.letters.slice(0, 2) };
  assert.notEqual(validateOpenWhenStep(2, badDraft), null);
});

test('TPL-012 is wired into registry, TemplateLivePreview, and RecipientPage', () => {
  const reg = fs.readFileSync(path.join(ROOT, 'src/templates/registry.ts'), 'utf8');
  assert.equal(reg.includes('OPENWHEN_MANIFEST'), true);

  const livePrev = fs.readFileSync(path.join(ROOT, 'src/mohit/components/TemplateLivePreview.tsx'), 'utf8');
  assert.equal(livePrev.includes('OPENWHEN_DEFAULT_DATA'), true);

  const recPage = fs.readFileSync(path.join(ROOT, 'src/pages/RecipientPage.tsx'), 'utf8');
  assert.equal(recPage.includes("'openwhen'"), true);
  assert.equal(recPage.includes('payload.openwhen'), true);
});
