import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  DILSEBOOK_DEFAULT_DATA,
  DILSEBOOK_MANIFEST,
  DILSEBOOK_THEME_TOKENS,
} from '../src/templates/dilsebook/manifest.ts';

test('TPL-019 Dil Se Book manifest and defaults are valid', () => {
  assert.equal(DILSEBOOK_MANIFEST.templateKey, 'dilsebook');
  assert.equal(DILSEBOOK_MANIFEST.slug, 'dil-se-book-vol-1');
  assert.equal(DILSEBOOK_MANIFEST.scenes.length, 8);
  assert.ok(DILSEBOOK_DEFAULT_DATA.songs.length >= 3);
  assert.ok(DILSEBOOK_DEFAULT_DATA.chats.length >= 3);
  assert.ok(Object.keys(DILSEBOOK_THEME_TOKENS).includes('crimson'));
  assert.ok(Object.keys(DILSEBOOK_THEME_TOKENS).includes('royal'));
  assert.ok(Object.keys(DILSEBOOK_THEME_TOKENS).includes('marigold'));
});

test('TPL-019 Dil Se Book is wired into registry, RecipientPage and TemplateLivePreview', () => {
  const root = path.resolve(import.meta.dirname, '..');
  const reg = fs.readFileSync(path.join(root, 'src/templates/registry.ts'), 'utf8');
  const rec = fs.readFileSync(path.join(root, 'src/pages/RecipientPage.tsx'), 'utf8');
  const prev = fs.readFileSync(path.join(root, 'src/mohit/components/TemplateLivePreview.tsx'), 'utf8');
  assert.match(reg, /DILSEBOOK_MANIFEST/);
  assert.match(rec, /payload\.k === 'dilsebook'/);
  assert.match(prev, /dilsebook:/);
});
