// Styles of a gift page stay loaded after going back to the home page, so the two must not share class names.
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import test from 'node:test';

const names = (file, pattern) => {
  const css = readFileSync(new URL('../' + file, import.meta.url), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
  return [...css.matchAll(pattern)].map((m) => m[1]);
};
const special = readdirSync(new URL('../src/special', import.meta.url), { recursive: true }).filter((f) => f.endsWith('.css')).map((f) => 'src/special/' + f);
const home = ['src/v2/components/sorryHero.css', 'src/v2/components/newYearSky.css', 'src/v2/components/specialGifts.css'];

for (const [what, pattern] of [['class', /\.([a-zA-Z][\w-]*)(?=[^{}]*\{)/g], ['animation', /@keyframes\s+([\w-]+)/g]]) {
  test(`home page ${what} names are not reused by the special gift pages`, () => {
    const taken = new Set(special.flatMap((f) => names(f, pattern)));
    assert.ok(taken.size > 5);
    assert.deepEqual([...new Set(home.flatMap((f) => names(f, pattern)))].filter((n) => taken.has(n)), []);
  });
}

test('the picture of the sorry hero that phones see first says the same as the real one', () => {
  const read = (file) => readFileSync(new URL('../' + file, import.meta.url), 'utf8');
  const first = read('index.html'), hero = read('src/v2/components/SorryHero.tsx');
  const price = read('src/special/prices.ts').match(/'maan-jao-rooftop':(\d+)/)[1];
  assert.ok(first.includes(`Make yours · ₹${price}<`));
  for (const words of ['Someone’s gussa? <em>Say sorry in 3D.</em>', 'Maan Jao, the rooftop from our reels. Your names, photos and letter inside.', 'Play free demo', '/special/create/sorry']) {
    assert.ok(first.includes(words), words);
    assert.ok(hero.includes(words), words);
  }
});
