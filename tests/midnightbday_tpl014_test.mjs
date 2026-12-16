import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  MIDNIGHTBDAY_DEFAULT_DATA,
  MIDNIGHTBDAY_MANIFEST,
  validateMidnightBdayStep,
} from '../src/templates/midnightbday/manifest.ts';

test('TPL-014 manifest, defaults, and step validation work', () => {
  assert.equal(MIDNIGHTBDAY_MANIFEST.templateKey, 'midnightbday');
  assert.equal(MIDNIGHTBDAY_MANIFEST.slug, 'midnight-birthday-bash');
  assert.equal(MIDNIGHTBDAY_MANIFEST.scenes.length, 6);

  assert.equal(validateMidnightBdayStep(1, MIDNIGHTBDAY_DEFAULT_DATA), null);
  assert.equal(validateMidnightBdayStep(2, MIDNIGHTBDAY_DEFAULT_DATA), null);
  assert.equal(validateMidnightBdayStep(3, MIDNIGHTBDAY_DEFAULT_DATA), null);

  assert.ok(validateMidnightBdayStep(2, { ...MIDNIGHTBDAY_DEFAULT_DATA, wishes: ['Only one'] }));
  assert.ok(validateMidnightBdayStep(3, { ...MIDNIGHTBDAY_DEFAULT_DATA, prizes: ['One'] }));
});

test('TPL-014 is wired into registry and RecipientPage', () => {
  const root = path.resolve(import.meta.dirname, '..');
  const reg = fs.readFileSync(path.join(root, 'src/templates/registry.ts'), 'utf8');
  const rec = fs.readFileSync(path.join(root, 'src/pages/RecipientPage.tsx'), 'utf8');
  assert.match(reg, /MIDNIGHTBDAY_MANIFEST/);
  assert.match(rec, /payload\.k === 'midnightbday'/);
});
