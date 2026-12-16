import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  PHOTOPUZZLE_DEFAULT_DATA,
  PHOTOPUZZLE_MANIFEST,
  validatePhotoPuzzleStep,
} from '../src/templates/photopuzzle/manifest.ts';

const ROOT = process.cwd();

test('TPL-010 manifest, defaults, and step validation work', () => {
  assert.equal(PHOTOPUZZLE_MANIFEST.slug, 'photo-puzzle');
  assert.equal(PHOTOPUZZLE_MANIFEST.templateKey, 'photopuzzle');
  assert.equal(PHOTOPUZZLE_DEFAULT_DATA.gridSize, 9);
  assert.equal(validatePhotoPuzzleStep(1, PHOTOPUZZLE_DEFAULT_DATA), null);
  assert.equal(validatePhotoPuzzleStep(2, PHOTOPUZZLE_DEFAULT_DATA), null);
  assert.equal(validatePhotoPuzzleStep(3, PHOTOPUZZLE_DEFAULT_DATA), null);
});

test('TPL-010 is wired into registry, TemplateLivePreview, and RecipientPage', () => {
  const reg = fs.readFileSync(path.join(ROOT, 'src/templates/registry.ts'), 'utf8');
  assert.equal(reg.includes('PHOTOPUZZLE_MANIFEST'), true);

  const livePrev = fs.readFileSync(path.join(ROOT, 'src/mohit/components/TemplateLivePreview.tsx'), 'utf8');
  assert.equal(livePrev.includes('PHOTOPUZZLE_DEFAULT_DATA'), true);

  const recPage = fs.readFileSync(path.join(ROOT, 'src/pages/RecipientPage.tsx'), 'utf8');
  assert.equal(recPage.includes("'photopuzzle'"), true);
  assert.equal(recPage.includes('payload.photopuzzle'), true);
});
