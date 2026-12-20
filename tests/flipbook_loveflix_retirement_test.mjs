import assert from 'node:assert/strict';
import fs from 'node:fs';
import { registerHooks } from 'node:module';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const REACT_STUB_URL = 'test-stub:flipbook-react';
const FIREBASE_STUB_URL = 'test-stub:flipbook-firebase';

registerHooks({
  resolve(specifier, context, nextResolve) {
    if (specifier === 'react') {
      return { url: REACT_STUB_URL, shortCircuit: true };
    }
    if (
      context.parentURL?.endsWith('/src/lib/api.ts') &&
      (specifier === './firebase' || specifier === './firebase.ts')
    ) {
      return { url: FIREBASE_STUB_URL, shortCircuit: true };
    }
    if (
      specifier.startsWith('.') &&
      !path.extname(specifier) &&
      context.parentURL?.startsWith('file:')
    ) {
      const candidate = path.resolve(
        path.dirname(fileURLToPath(context.parentURL)),
        `${specifier}.ts`
      );
      if (fs.existsSync(candidate)) {
        return { url: pathToFileURL(candidate).href, shortCircuit: true };
      }
    }
    return nextResolve(specifier, context);
  },
  load(url, context, nextLoad) {
    if (url === REACT_STUB_URL) {
      return {
        format: 'module',
        shortCircuit: true,
        source: `
          export function useState(init) {
            return [typeof init === 'function' ? init() : init, () => {}];
          }
          export function useEffect() {}
        `,
      };
    }
    if (url === FIREBASE_STUB_URL) {
      return {
        format: 'module',
        shortCircuit: true,
        source: `export function getFirebaseAuth() { return { currentUser: null }; }`,
      };
    }
    return nextLoad(url, context);
  },
});

const {
  MOHIT_PRODUCTS,
  PUBLIC_RETIRED_TEMPLATE_KEYS,
  isRetiredPublicTemplate,
  storefrontOrder,
} = await import('../src/mohit/data/catalog.ts');

test('loveflix is retired from public catalog helpers while record remains for historical lookup', () => {
  assert.equal(PUBLIC_RETIRED_TEMPLATE_KEYS.has('loveflix'), true);
  assert.equal(isRetiredPublicTemplate('loveflix'), true);
  assert.equal(isRetiredPublicTemplate('LOVEFLIX'), true);
  assert.equal(isRetiredPublicTemplate(' 3d-photo-album '), false);
  assert.equal(isRetiredPublicTemplate(undefined), false);

  // Historical MOHIT_PRODUCTS metadata stays intact so old orders/cards remain readable.
  assert.ok(MOHIT_PRODUCTS.some((p) => p.slug === 'loveflix' && p.templateKey === 'loveos'));
});

test('storefrontOrder removes loveflix, pins active midnightbday first, and preserves relative server order', () => {
  const sample = [
    { slug: 'loveflix', templateKey: 'loveos', comingSoon: false },
    { slug: 'for-my-princess', templateKey: 'love', comingSoon: false },
    { slug: '3d-photo-album', templateKey: 'album3d', comingSoon: false },
    { slug: 'midnight-birthday-bash', templateKey: 'midnightbday', comingSoon: false },
    { slug: 'sweet-proposal', templateKey: 'proposal', comingSoon: false },
  ];
  const ordered = storefrontOrder(sample);
  assert.deepEqual(
    ordered.map((p) => p.slug),
    ['midnight-birthday-bash', 'for-my-princess', '3d-photo-album', 'sweet-proposal']
  );

  // Does not promote comingSoon midnightbday ahead of server order.
  const withComingSoon = [
    { slug: 'for-my-princess', templateKey: 'love', comingSoon: false },
    { slug: 'midnight-birthday-bash', templateKey: 'midnightbday', comingSoon: true },
    { slug: 'loveflix', templateKey: 'loveos', comingSoon: false },
  ];
  assert.deepEqual(
    storefrontOrder(withComingSoon).map((p) => p.slug),
    ['for-my-princess', 'midnight-birthday-bash']
  );
});

test('FlipbookHomeSection uses real flipbook spreads, concise copy, and red CTA to Dil Se Book', () => {
  const flipbook = fs.readFileSync(
    path.join(ROOT, 'src/mohit/components/FlipbookHomeSection.tsx'),
    'utf8'
  );
  assert.match(flipbook, /Turn your memories into a flipbook\./);
  assert.match(flipbook, /Make yours/);
  assert.match(flipbook, /\/dil-se-book\/assets\/home\/vol1-spread\.webp/);
  assert.match(flipbook, /\/dil-se-book\/assets\/home\/vol2-spread\.webp/);
  assert.match(flipbook, /\/dil-se-book\//);
});

test('MohitHomePage places FlipbookHomeSection after discovery/category sections, above BouquetHomeHero, and before template grid', () => {
  const home = fs.readFileSync(
    path.join(ROOT, 'src/mohit/pages/MohitHomePage.tsx'),
    'utf8'
  );
  const discoveryIdx = home.indexOf('m-discovery-panel');
  const exploreIdx = home.indexOf('m-explore-grid');
  const flipbookIdx = home.indexOf('<FlipbookHomeSection />');
  const bouquetIdx = home.indexOf('<BouquetHomeHero />');
  const gridIdx = home.indexOf('className="m-tpl-grid"');

  assert.ok(discoveryIdx > -1);
  assert.ok(exploreIdx > discoveryIdx);
  assert.ok(flipbookIdx > exploreIdx);
  assert.ok(bouquetIdx > flipbookIdx);
  assert.ok(gridIdx > bouquetIdx);
});

test('MohitProductPage and MohitCreatePage guard retired templates while preserving ?edit= access', () => {
  const productPage = fs.readFileSync(
    path.join(ROOT, 'src/mohit/pages/MohitProductPage.tsx'),
    'utf8'
  );
  assert.match(productPage, /if \(isRetiredPublicTemplate\(slug\)\) \{\s*return <RetiredTemplateNotice slug=\{slug\} \/>;\s*\}/);

  const createPage = fs.readFileSync(
    path.join(ROOT, 'src/mohit/pages/MohitCreatePage.tsx'),
    'utf8'
  );
  assert.match(createPage, /if \(isRetiredPublicTemplate\(slug\) && !edit\) \{\s*return <RetiredTemplateNotice slug=\{slug\} \/>;\s*\}/);

  const notice = fs.readFileSync(
    path.join(ROOT, 'src/mohit/components/RetiredTemplateNotice.tsx'),
    'utf8'
  );
  assert.match(notice, /data-testid="retired-template-notice"/);
  assert.match(notice, /\/templates\/3d-photo-album|templatePath\('3d-photo-album'\)/);
  assert.match(notice, /ROUTES\.account/);
});

test('PHP catalog and SEO exclude loveflix publicly while preserving historical card resolution', () => {
  const catalogPhp = fs.readFileSync(
    path.join(ROOT, 'public/api/lib/catalog.php'),
    'utf8'
  );
  assert.match(catalogPhp, /\(string\)\(\$tpl\['slug'\] \?\? ''\) !== 'loveflix'/);
  assert.match(catalogPhp, /function resolveTemplateForCard\(/);

  const seoPhp = fs.readFileSync(
    path.join(ROOT, 'public/api/lib/seo.php'),
    'utf8'
  );
  assert.match(seoPhp, /if \(!\$isActive \|\| \$slug === 'loveflix'\)/);
  assert.match(seoPhp, /if \(\$slug === 'loveflix'\) \{\s*return seoGonePayload/);
  assert.match(seoPhp, /'loveos'/); // recipient route stays preserved
});
