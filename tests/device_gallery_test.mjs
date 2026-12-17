import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {templateShots} from '../src/mohit/data/templateShots.ts';
import './support/ts-resolve.mjs';

test('Every local product has its own distinct screenshots and no shared fallback art', async () => {
  const {MOHIT_PRODUCTS} = await import('../src/mohit/data/catalog.ts');
  const used = new Set();
  for (const product of MOHIT_PRODUCTS) {
    const shots = product.screenshots ?? templateShots(product.templateKey, product.title);
    assert.ok(shots.length >= 2, product.slug);
    for (const shot of shots) {
      const contents = fs.readFileSync('public'+shot.src).toString('base64');
      assert.ok(shot.title && shot.label && !used.has(contents), shot.src);
      used.add(contents);
    }
  }
  assert.deepEqual(templateShots('unknown','Missing'),[]);
});

test('Builder previews use the shared responsive device frame', () => {
  for (const path of fs.globSync('src/templates/*/*Builder.tsx')) {
    const source = fs.readFileSync(path,'utf8');
    if (source.includes('mode="preview"')) assert.match(source, /<DevicePreview[^>]*>[\s\S]*mode="preview"[\s\S]*<\/DevicePreview>/, path);
  }
});
