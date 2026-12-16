import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  MISSIONMANANA_DEFAULT_DATA,
  MISSIONMANANA_MANIFEST,
  validateMissionMananaStep,
} from '../src/templates/missionmanana/manifest.ts';

test('TPL-016 manifest, defaults, and step validation work', () => {
  assert.equal(MISSIONMANANA_MANIFEST.templateKey, 'missionmanana');
  assert.equal(MISSIONMANANA_MANIFEST.slug, 'mission-manana-apology');
  assert.equal(MISSIONMANANA_MANIFEST.scenes.length, 6);

  assert.equal(validateMissionMananaStep(1, MISSIONMANANA_DEFAULT_DATA), null);
  assert.equal(validateMissionMananaStep(2, MISSIONMANANA_DEFAULT_DATA), null);
  assert.equal(validateMissionMananaStep(3, MISSIONMANANA_DEFAULT_DATA), null);

  assert.ok(validateMissionMananaStep(2, { ...MISSIONMANANA_DEFAULT_DATA, promises: ['Only one'] }));
  assert.ok(validateMissionMananaStep(3, { ...MISSIONMANANA_DEFAULT_DATA, maafiLetter: 'hi' }));
});

test('TPL-016 is wired into registry, TemplateLivePreview, and RecipientPage', () => {
  const root = path.resolve(import.meta.dirname, '..');
  const reg = fs.readFileSync(path.join(root, 'src/templates/registry.ts'), 'utf8');
  const rec = fs.readFileSync(path.join(root, 'src/pages/RecipientPage.tsx'), 'utf8');
  const prev = fs.readFileSync(path.join(root, 'src/mohit/components/TemplateLivePreview.tsx'), 'utf8');
  assert.match(reg, /MISSIONMANANA_MANIFEST/);
  assert.match(rec, /payload\.k === 'missionmanana'/);
  assert.match(prev, /missionmanana:/);
});
