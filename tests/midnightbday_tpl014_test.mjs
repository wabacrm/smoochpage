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
  assert.deepEqual(MIDNIGHTBDAY_MANIFEST.scenes.map(scene => scene.id),
    ['bow','flash','tree','cake','balloons','memories','letter','wheel','party','finale']);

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

test('Midnight shared links and PIN unlock retain the server card, never the PIN in the link', async () => {
  await import('./support/ts-resolve.mjs');
  const { fetchCardFromServer, unlockCardOnServer } = await import('../src/utils/codec.ts');
  const original = globalThis.fetch;
  const card = { k: 'midnightbday', t: 'Sam', f: 'Jo', midnightbday: {
    ...MIDNIGHTBDAY_DEFAULT_DATA, wishes: ['First','Second','Third','Fourth','Fifth','Sixth'],
  }};
  try {
    for (const response of [card, {card,locked:false}]) {
      globalThis.fetch = async () => Response.json(response);
      const result = await fetchCardFromServer('abcd1234','midnightbday');
      assert.deepEqual(result.midnightbday, card.midnightbday);
    }
    globalThis.fetch = async () => Response.json({card:{k:card.k},locked:true});
    const locked = await fetchCardFromServer('abcd1234','midnightbday');
    assert.equal(locked.locked,true);
    assert.equal(locked.midnightbday, undefined);
    globalThis.fetch = async (url,init) => {
      assert.equal(init.method,'POST');
      assert.ok(!url.includes('1357'));
      return Response.json({card,unlocked:true});
    };
    const result = await unlockCardOnServer('abcd1234','1357','midnightbday');
    assert.ok(result.ok);
    assert.equal(result.card.midnightbday.wishes[5],'Sixth');
  } finally {
    globalThis.fetch = original;
  }
});
