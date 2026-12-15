import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  STARLIGHT_DEFAULT_DATA,
  STARLIGHT_MANIFEST,
  hasDuplicateParagraphs,
  validateStarlightStep,
} from '../src/templates/starlight/manifest.ts';
import { resolveActiveScenes } from '../src/templates/runtime.ts';

const root = path.resolve(import.meta.dirname, '..');

// 1. Manifest structure
assert.equal(STARLIGHT_MANIFEST.id, 'birthday-starlight-keepsake-v1');
assert.equal(STARLIGHT_MANIFEST.slug, 'birthday-starlight-keepsake');
assert.equal(STARLIGHT_MANIFEST.templateKey, 'starlight');
assert.equal(STARLIGHT_MANIFEST.steps.length, 5);
assert.equal(STARLIGHT_MANIFEST.scenes.length, 9);

// 2. 5-step builder validation
assert.ok(validateStarlightStep(1, STARLIGHT_DEFAULT_DATA) !== null, 'Step 1 requires names');
assert.equal(
  validateStarlightStep(1, { ...STARLIGHT_DEFAULT_DATA, recipientName: 'Ananya', senderName: 'Aarav', age: 24 }),
  null
);
assert.ok(
  validateStarlightStep(1, { ...STARLIGHT_DEFAULT_DATA, recipientName: 'Ananya', senderName: 'Aarav', age: 150 }) !== null,
  'Age > 120 rejected'
);
assert.equal(validateStarlightStep(2, STARLIGHT_DEFAULT_DATA), null, 'Default Strawberry Blush cake is valid');
assert.ok(validateStarlightStep(3, STARLIGHT_DEFAULT_DATA) !== null, 'Step 3 requires 5 non-empty balloons');
assert.equal(
  validateStarlightStep(3, { ...STARLIGHT_DEFAULT_DATA, balloons: ['One', 'Two', 'Three', 'Four', 'Five'] }),
  null
);
assert.equal(validateStarlightStep(4, STARLIGHT_DEFAULT_DATA), null, 'Step 4 allows 0 photos (optional)');
assert.ok(validateStarlightStep(5, { ...STARLIGHT_DEFAULT_DATA, letter: 'Too short' }) !== null, 'Step 5 requires >= 10 chars');
assert.equal(
  validateStarlightStep(5, { ...STARLIGHT_DEFAULT_DATA, letter: 'Happy birthday! Wishing you all the joy in the world.' }),
  null
);
assert.equal(hasDuplicateParagraphs('Hello there friend.\n\nHello there friend.'), true);

// 3. Scene 6 conditional skip when photos.length === 0
const skipped = resolveActiveScenes(STARLIGHT_MANIFEST.scenes, new Set(['memory-gallery']));
assert.equal(skipped.length, 8, 'Scene 6 skipped when 0 photos');
assert.ok(!skipped.some((s) => s.id === 'memory-gallery'));
const full = resolveActiveScenes(STARLIGHT_MANIFEST.scenes, new Set());
assert.equal(full.length, 9, 'All 9 scenes active when photos present');

// 4. Experience & CSS checks
const expSrc = fs.readFileSync(path.join(root, 'src/templates/starlight/StarlightExperience.tsx'), 'utf8');
const cssSrc = fs.readFileSync(path.join(root, 'src/templates/starlight/starlight.css'), 'utf8');
assert.ok(expSrc.includes("mode === 'preview'"), 'Separates preview vs published mode');
assert.ok(expSrc.includes("mode === 'published'"), 'Published mode renders share/replay without checkout');
assert.ok(expSrc.includes('poppedIndices.length >= 5'), 'Enforces popping all 5 balloons');
assert.ok(expSrc.includes('onError={() => setVideoError(true)}'), 'Handles missing/failed video gracefully');
assert.ok(cssSrc.includes('prefers-reduced-motion: reduce'), 'Supports prefers-reduced-motion');

// 5. Verify Starlight routes through shared MohitProductPage & MohitCreatePage (no dark-special or custom-builder override)
const catalogTs = fs.readFileSync(path.join(root, 'src/mohit/data/catalog.ts'), 'utf8');
assert.ok(!/slug:\s*'birthday-starlight-keepsake'[\s\S]*?isDarkSpecial:\s*true/.test(catalogTs), 'Starlight must not use isDarkSpecial override');
const createTs = fs.readFileSync(path.join(root, 'src/mohit/pages/MohitCreatePage.tsx'), 'utf8');
assert.ok(!createTs.includes('registered.BuilderComponent'), 'MohitCreatePage must use shared creation flow');

console.log('Template Platform & Starlight tests: PASSED');
