import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { RESERVED_ROOT_SEGMENTS, ROUTES } from '../src/routes.ts';
import { calculateBouquetPricing, createDefaultBouquetConfig, createFlowerInstanceId } from '../src/bouquet/pricing.ts';
import { DeterministicFloristFallback } from '../src/bouquet/ai/bouquetAi.ts';
import { FLOWER_VARIETIES, RIBBON_STYLES, WRAP_MATERIALS } from '../src/bouquet/catalog/bouquetCatalog.ts';

const ROOT = process.cwd();

test('Bouquet catalog covers all 132 varieties (396 shades), 17 wraps, and 13 ribbons with honest provenance', () => {
  assert.equal(FLOWER_VARIETIES.length, 132);
  const totalShades = FLOWER_VARIETIES.reduce((sum, v) => sum + Object.keys(v.shades).length, 0);
  assert.equal(totalShades, 396);
  assert.equal(WRAP_MATERIALS.length, 17);
  assert.equal(RIBBON_STYLES.length, 13);
  assert.equal(
    FLOWER_VARIETIES.every((v) => v.assetStatus === 'procedural'),
    true
  );
});

test('Bouquet Studio routes are registered and reserved against template slug collisions', () => {
  assert.equal(ROUTES.bouquet, '/bouquet');
  assert.equal(ROUTES.bouquetCreate, '/bouquet/create');
  assert.equal(RESERVED_ROOT_SEGMENTS.includes('bouquet'), true);
  assert.equal(RESERVED_ROOT_SEGMENTS.includes('b'), true);

  const appSrc = fs.readFileSync(path.join(ROOT, 'src/App.tsx'), 'utf8');
  assert.equal(appSrc.includes('path="/bouquet"'), true);
  assert.equal(appSrc.includes('path="/bouquet/create"'), true);
  assert.equal(appSrc.includes('path="/b/:slug"'), true);
});

test('Bouquet pricing calculates ₹1 per piece and optional ₹49 custom URL', () => {
  const cfg = createDefaultBouquetConfig();
  for (let i = 0; i < 50; i++) {
    cfg.flowers.push({
      instanceId: createFlowerInstanceId(),
      varietyId: 'pink-lotus',
      shade: 'medium',
      slotIndex: i,
      secretMessage: '',
    });
  }
  cfg.addons = [{ addonId: 'eucalyptus', quantity: 5 }];
  const p = calculateBouquetPricing(cfg);
  assert.equal(p.flowerCount, 50);
  assert.equal(p.addonCount, 5);
  assert.equal(p.totalPieces, 55);
  assert.equal(p.totalInr, 55);
  assert.equal(p.totalPaise, 5500);

  cfg.customUrlEnabled = true;
  cfg.customSlug = 'for-maya';
  const pUrl = calculateBouquetPricing(cfg);
  assert.equal(pUrl.customUrlInr, 49);
  assert.equal(pUrl.totalInr, 104);
});

test('DeterministicFloristFallback generates a valid BouquetConfig from natural language', async () => {
  const ai = new DeterministicFloristFallback();
  const res = await ai.generateFromPrompt('Create a romantic pastel pink bouquet with white roses and lavender Korean wrapping');
  assert.equal(res.provider, 'deterministic-fallback');
  assert.equal(res.config.flowers.length >= 10, true);
  assert.equal(res.config.wraps[0].materialId, 'korean-matte');
});

test('Bouquet Checkout, Recipient Reveal, Audio/PIN, and Admin integration are wired', () => {
  const secondary = fs.readFileSync(path.join(ROOT, 'src/bouquet/pages/BouquetSecondaryPages.tsx'), 'utf8');
  assert.equal(secondary.includes('/api/bouquet-checkout.php?action=create_order'), true);
  assert.equal(secondary.includes('/api/bouquet-checkout.php?action=verify'), true);
  assert.equal(secondary.includes("action: 'recipient'"), true);
  assert.equal(secondary.includes('/api/bouquet.php?action=unlock'), true);
  assert.equal(secondary.includes('OPEN MY SURPRISE'), true);
  assert.equal(secondary.includes('Milestone 3 Pending'), false);

  const createPage = fs.readFileSync(path.join(ROOT, 'src/bouquet/pages/BouquetCreatePage.tsx'), 'utf8');
  assert.equal(createPage.includes('/api/bouquet-audio.php?action=upload'), true);
  assert.equal(createPage.includes("fd.append('file', file)"), true);
  assert.equal(createPage.includes('pin_enabled'), true);

  const adminPage = fs.readFileSync(path.join(ROOT, 'src/pages/AdminPage.tsx'), 'utf8');
  assert.equal(adminPage.includes("id: 'bouquets'"), true);
  assert.equal(adminPage.includes('BouquetAdminSection'), true);
});
