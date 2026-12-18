import { resolveClientSeoMeta, RECIPIENT_KEY_PREFIXES } from '../src/seo/policy.ts';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const read = (rel) => fs.readFileSync(path.join(ROOT, rel), 'utf8');

test('Wave 2: mobile viewport allows zoom and private robots rules and recipient noindex protect all templates', () => {
  const html = read('index.html');
  assert.equal(html.includes('user-scalable=no'), false);
  assert.equal(html.includes('maximum-scale=1.0'), false);

  const robots = read('public/robots.txt');
  for (const r of [
    '/admin',
    '/account',
    '/analytics',
    '/create',
    '/auth',
    '/start',
  ]) {
    assert.equal(robots.includes(`Disallow: ${r}`), true, `robots.txt missing ${r}`);
  }
  // Crawlers need to read the recipient noindex directive.
  for (const key of RECIPIENT_KEY_PREFIXES) {
    const meta = resolveClientSeoMeta('/' + key + '/', []);
    assert.equal(meta.robots, 'noindex, nofollow', key);
    assert.equal(meta.canonical, null, key);
  }
});

test('Wave 2: navbar breakpoints prevent 320px/768px overflow and mobile drawer links to /pricing', () => {
  const css = read('src/mohit/mohit.css');
  assert.match(css, /@media \(max-width: 900px\)/);
  assert.match(css, /\.m-signin-pill[\s\S]*?white-space:\s*nowrap/);
  assert.match(css, /\.mohit-root[\s\S]*?overflow-x:\s*clip/);
  assert.match(css, /@media \(hover: hover\)[\s\S]*?\.m-jump-nav a:hover/);

  const nav = read('src/mohit/components/MohitNavbar.tsx');
  assert.equal(nav.includes('No templates matched'), true);
  assert.equal(nav.includes('to="/pricing"'), true);
  assert.equal(nav.includes('notifWrapRef'), true);
});

test('Wave 2: fake social proof, static rating bars, and fake ContactPage/Review submit removed', () => {
  const home = read('src/mohit/pages/MohitHomePage.tsx');
  assert.equal(home.includes('SOCIAL_PROOFS'), false);
  assert.equal(home.includes('m-proof-toast'), false);
  assert.equal(home.includes("catalogSource === 'live' && p.reviewCount > 0"), true);

  const templates = read('src/mohit/pages/MohitTemplatesPage.tsx');
  assert.equal(templates.includes("catalogSource === 'live' && p.reviewCount > 0"), true);

  const catalog = read('src/mohit/data/catalog.ts');
  assert.match(catalog, /reviews:\s*\[\],/);
  assert.equal(catalog.includes('localMatch?.reviewCount'), false);
  assert.equal(catalog.includes('localMatch?.rating'), false);
  assert.equal(catalog.includes('localMatch?.likes'), false);

  const product = read('src/mohit/pages/MohitProductPage.tsx');
  assert.equal(product.includes('pct: 88'), false);
  assert.equal(product.includes('Review saved — it will appear once approved.'), false);
  assert.equal(product.includes('product.reviewCount + liveReviews.length'), false);
  assert.equal(product.includes('product.likes + (liked ? 1 : 0)'), false);
  assert.equal(product.includes('<option value={1}>1 ★</option>'), true);
  assert.equal(product.includes('revSubmitting'), true);
  assert.equal(product.includes('atBottom'), true);

  const legal = read('src/pages/LegalPages.tsx');
  assert.equal(legal.includes('Message Received!'), false);
  assert.equal(legal.includes('mailto:support@smoochpage.store?subject='), true);
});

test('Wave 2: all 11 templates & recipient interactions meet reliability/a11y baseline', () => {
  const letter = read('src/components/LetterReveal.tsx');
  assert.equal(letter.includes('Array.from(message)'), true);
  assert.equal(letter.includes('timerRef.current'), true);

  const mini = read('src/components/games/MiniGames.tsx');
  assert.equal(mini.includes('onPointerDown'), true);
  assert.equal(mini.includes('onPointerCancel'), true);
  assert.equal(mini.includes('touchAction: \'none\''), true);
  assert.equal(mini.includes('chaiTimeoutRef'), true);
  assert.equal((mini.match(/playCelebration\(\)/g) || []).length, 4, 'MissGame, BdayGame effect, LoveGame, and CheerGame only (no double playCelebration in BdayGame button)');

  const worlds = read('src/components/games/NewWorlds.tsx');
  assert.equal(worlds.includes('memories?: MemoryItem[]'), true);
  assert.equal(worlds.includes('photoDataUrl?: string'), true);
  assert.equal(worlds.includes('aria-pressed={isChecked}'), true);
  assert.equal(worlds.includes('<div className="choice-btn">'), false);

  const env = read('src/components/WaxSealEnvelope.tsx');
  assert.equal(env.includes("showPin ? 'text' : 'password'"), true);
  assert.equal(env.includes('e.preventDefault();'), true);

  const rec = read('src/pages/RecipientPage.tsx');
  assert.equal(rec.includes('VALID_TEMPLATE_KEYS'), true);
  assert.equal(rec.includes('useCallback'), true);
  assert.equal(rec.includes('memories={payload.mem}'), true);
  assert.equal(rec.includes('Page Not Found'), true);
});

test('Wave 2: checkout script timeout, payment.failed handler, and API timeout guards exist', () => {
  const payment = read('src/utils/payment.ts');
  assert.equal(payment.includes("rzp.on('payment.failed'"), true);
  assert.equal(payment.includes('12000'), true);
  assert.equal(payment.includes('orderData.amount || 4900'), false);

  const api = read('src/lib/api.ts');
  assert.equal(api.includes('authStateReady'), true);
  assert.equal(api.includes('AbortController'), true);
  assert.equal(api.includes('15000'), true);
});
