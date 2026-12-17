import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const read = (rel) => fs.readFileSync(path.join(ROOT, rel), 'utf8');

test('Mobile UI: mFadeIn uses opacity only so sticky/fixed bars never flicker', () => {
  const css = read('src/mohit/mohit.css');
  const fadeBlock = css.match(/@keyframes mFadeIn\s*\{[\s\S]*?\n\}/);
  assert.ok(fadeBlock, 'missing @keyframes mFadeIn');
  assert.equal(fadeBlock[0].includes('transform'), false, 'mFadeIn must not apply transform');
  assert.match(css, /\.m-jump-nav[\s\S]*?position:\s*sticky/);
  assert.match(css, /\.m-jump-nav[\s\S]*?transform:\s*translateZ\(0\)/);
});

test('Mobile Create Page: sticky responsive header, inline non-overlapping errors, full-width device frame', () => {
  const css = read('src/mohit/mohit.css');
  assert.match(css, /\.m-create-header[\s\S]*?position:\s*sticky/);
  assert.match(css, /\.m-create-header[\s\S]*?grid-template-columns:\s*auto/);
  assert.match(css, /\.m-create-bottom-bar[\s\S]*?flex-direction:\s*column/);
  assert.match(css, /\.m-device-frame[\s\S]*?width:\s*100%/);
  assert.match(css, /\.m-step3-email-form/);

  const create = read('src/mohit/pages/MohitCreatePage.tsx');
  assert.equal(create.includes('m-create-error-inline'), true);
  assert.equal(create.includes("bottom: 78"), false, 'hardcoded overlapping bottom: 78 toast should be removed');
  assert.equal(create.includes("PageSkeleton variant=\"create\""), true);
  assert.equal(create.includes('draftIframeLoaded'), true);
});

test('Product Page: screenshots section, Create + ArrowRight CTAs, scroll-to-top, and scroll-gated sticky CTA', () => {
  const css = read('src/mohit/mohit.css');
  assert.match(css, /\.m-mobile-sticky-bar[\s\S]*?transform:\s*translateY\(110%\)/);
  assert.match(css, /\.m-mobile-sticky-bar\.is-visible[\s\S]*?transform:\s*translateY\(0\)/);
  assert.match(css, /\.m-shots-strip/);
  assert.match(css, /\.m-prod-lower\s*\{[\s\S]*?minmax\(0,/);
  assert.match(css, /\.m-prod-lower\s*>\s*\*\s*\{[\s\S]*?min-width:\s*0/);

  const product = read('src/mohit/pages/MohitProductPage.tsx');
  assert.equal(product.includes('Inside Screenshots'), true);
  assert.equal(product.includes('id="screenshots"'), true);
  assert.equal(product.includes('Personalise Template'), false);
  assert.equal(product.includes('Personalise this template'), false);
  assert.equal(product.includes('Personalise →'), false);
  assert.equal(product.includes('heroCtaRef'), true);
  assert.equal(product.includes("showStickyCta ? 'is-visible' : ''"), true);
  assert.match(product, /!catalogLoading \|\| catalogSource !== 'fallback'/);
  assert.equal(product.includes("window.scrollTo({ top: 0, behavior: 'auto' })"), true);
  assert.equal(product.includes('ArrowRight'), true);

  const demo = read('src/mohit/pages/MohitDemoPage.tsx');
  assert.equal(demo.includes('Personalise Now'), false);
  assert.equal(demo.includes('PageSkeleton variant="demo"'), true);
});

test('Skeleton Loading: RouteProgressBar mounted globally and all customer pages use PageSkeleton', () => {
  const app = read('src/App.tsx');
  assert.equal(app.includes('<RouteProgressBar />'), true);

  assert.match(app, /fallback=\{<RouteSkeleton/);
  assert.match(read('src/index.css'), /prefers-reduced-motion: reduce/);

  const skel = read('src/components/PageSkeleton.tsx');
  for (const v of ['home', 'catalog', 'product', 'create', 'account', 'demo', 'auth', 'generic']) {
    assert.equal(skel.includes(`'${v}'`), true, `PageSkeleton missing variant ${v}`);
  }

  for (const file of [
    'src/mohit/pages/MohitHomePage.tsx',
    'src/mohit/pages/MohitTemplatesPage.tsx',
    'src/mohit/pages/MohitProductPage.tsx',
    'src/mohit/pages/MohitCreatePage.tsx',
    'src/mohit/pages/MohitDemoPage.tsx',
    'src/mohit/pages/MohitAccountPage.tsx',
    'src/mohit/pages/MohitAuthPage.tsx',
    'src/mohit/pages/MohitNotificationsPage.tsx',
  ]) {
    assert.doesNotMatch(read(file), /usePageReady/);
    assert.match(read(file), /catalogLoading|authLoading/);
    assert.equal(read(file).includes('PageSkeleton'), true, `${file} missing PageSkeleton`);
  }
});
