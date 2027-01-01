<?php
declare(strict_types=1);

require_once __DIR__ . '/../public/api/lib/seo.php';

$passed = 0;
$failed = 0;

function seoAssert(bool $cond, string $label): void {
    global $passed, $failed;
    if ($cond) {
        $passed++;
        echo "PASS: {$label}\n";
    } else {
        $failed++;
        echo "FAIL: {$label}\n";
    }
}

$tmpStorage = sys_get_temp_dir() . '/smooch_seo_test_' . uniqid('', true);
@mkdir($tmpStorage, 0755, true);

$manifest = seoLoadManifest(realpath(__DIR__ . '/../dist') ?: (__DIR__ . '/..'));
seoAssert(!empty($manifest['staticPages']), 'seo-manifest.json loads staticPages');
seoAssert(!empty($manifest['privatePrefixes']), 'seo-manifest.json loads privatePrefixes');
seoAssert(!empty($manifest['recipientKeys']), 'seo-manifest.json loads recipientKeys');

$pdo = new PDO('sqlite::memory:');
$pdo->setAttribute(PDO::ATTR_ERRMODE, PDO::ERRMODE_EXCEPTION);
$pdo->setAttribute(PDO::ATTR_DEFAULT_FETCH_MODE, PDO::FETCH_ASSOC);

$pdo->exec('
CREATE TABLE templates (
  slug VARCHAR(64) PRIMARY KEY,
  template_key VARCHAR(24) NOT NULL,
  title VARCHAR(120) NOT NULL,
  category VARCHAR(64) NOT NULL DEFAULT "couple",
  category_label VARCHAR(80) NOT NULL DEFAULT "Love Template",
  tagline VARCHAR(255) NOT NULL DEFAULT "",
  price_inr INTEGER NOT NULL DEFAULT 49,
  mrp_inr INTEGER NOT NULL DEFAULT 0,
  discount_pct INTEGER NOT NULL DEFAULT 0,
  rating REAL NOT NULL DEFAULT 4.8,
  review_count INTEGER NOT NULL DEFAULT 0,
  likes_count INTEGER NOT NULL DEFAULT 0,
  badge VARCHAR(40) NULL,
  is_dark_special INTEGER NOT NULL DEFAULT 0,
  coming_soon INTEGER NOT NULL DEFAULT 0,
  gradient VARCHAR(255) NOT NULL DEFAULT "",
  accent VARCHAR(32) NOT NULL DEFAULT "#E04D6D",
  emoji VARCHAR(16) NOT NULL DEFAULT "",
  highlights_json TEXT NULL,
  best_for_json TEXT NULL,
  is_pro INTEGER NOT NULL DEFAULT 1,
  is_active INTEGER NOT NULL DEFAULT 1,
  sort_order INTEGER NOT NULL DEFAULT 0,
  created_at INTEGER NOT NULL DEFAULT 0,
  updated_at INTEGER NULL
);
');

// 1. Valid empty DB (0 published templates) must NOT republish bundled defaults in production
$emptyState = seoLoadCatalogState($pdo, ['app_env' => 'production'], $tmpStorage);
seoAssert($emptyState['source'] === 'db', 'Empty DB returns source=db (not fallback)');
seoAssert(count($emptyState['templates']) === 0, 'Empty DB returns 0 templates without bundling defaults');

// 2. Outage without snapshot returns unavailable (503 on catalog routes, 200 on independent pages)
@unlink($tmpStorage . '/seo-catalog-snapshot.json');
$outageNoSnap = seoLoadCatalogState(null, ['app_env' => 'production'], $tmpStorage);
seoAssert($outageNoSnap['source'] === 'unavailable', 'Null PDO in production without snapshot returns unavailable');
$templatesPage503 = seoResolvePagePayload('/templates', $manifest, [], ['catalog_source' => $outageNoSnap['source']]);
seoAssert($templatesPage503['status'] === 503, '/templates returns 503 during catalog outage without snapshot');
$productPage503 = seoResolvePagePayload('/templates/birthday-special', $manifest, [], ['catalog_source' => $outageNoSnap['source']]);
seoAssert($productPage503['status'] === 503, '/templates/:slug returns 503 instead of false 404 during outage');
$aboutPage200 = seoResolvePagePayload('/about', $manifest, [], ['catalog_source' => $outageNoSnap['source']]);
seoAssert($aboutPage200['status'] === 200, 'Independent /about page stays 200 during catalog outage');

// Intentional local dev still gets dev_defaults when db_name is empty
$devState = seoLoadCatalogState(null, ['app_env' => 'development', 'db_name' => ''], $tmpStorage);
seoAssert($devState['source'] === 'dev_defaults' && count($devState['templates']) >= 10, 'Intentional local dev uses dev_defaults');

// 3. Dynamic publish, edit, rename (301), withdraw (404/410), and snapshot withdrawal exclusion
$t1 = 1760000000;
$t2 = 1760005000;
$pdo->prepare('INSERT INTO templates (slug, template_key, title, category, price_inr, is_pro, is_active, coming_soon, sort_order, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)')
    ->execute(['dyn-valentine-note', 'dvn', 'Dynamic Valentine Note', 'couple', 79, 1, 1, 0, 1, $t1, $t1]);
$pdo->prepare('INSERT INTO templates (slug, template_key, title, category, price_inr, is_pro, is_active, coming_soon, sort_order, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)')
    ->execute(['hidden-draft-tpl', 'hdt', 'Hidden Draft Template', 'couple', 49, 1, 0, 0, 2, $t1, $t1]);
$pdo->prepare('INSERT INTO templates (slug, template_key, title, category, price_inr, is_pro, is_active, coming_soon, sort_order, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)')
    ->execute(['coming-soon-tpl', 'cst', 'Coming Soon Template', 'birthday', 49, 1, 1, 1, 3, $t1, $t1]);
$pdo->prepare('INSERT INTO templates (slug, template_key, title, category, price_inr, is_pro, is_active, coming_soon, sort_order, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)')
    ->execute(['unchanged-tpl', 'utp', 'Unchanged Template', 'birthday', 0, 0, 1, 0, 4, $t1, $t1]);

$state1 = seoLoadCatalogState($pdo, ['app_env' => 'production'], $tmpStorage);
$sitemap1 = seoBuildSitemapXml($manifest, $state1['templates'], $state1['updated_map']);
seoAssert(str_contains($sitemap1, '<loc>https://smoochpage.store/templates/dyn-valentine-note</loc>'), 'Published template included in sitemap');
seoAssert(str_contains($sitemap1, '<lastmod>' . gmdate('Y-m-d\TH:i:s\Z', $t1) . '</lastmod>'), 'Published template has UTC ISO lastmod');
seoAssert(!str_contains($sitemap1, 'hidden-draft-tpl'), 'Unpublished template omitted from sitemap');
seoAssert(!str_contains($sitemap1, 'coming-soon-tpl'), 'Coming soon template omitted from sitemap');
seoAssert(!str_contains($sitemap1, '/demo/') && !str_contains($sitemap1, '/account') && !str_contains($sitemap1, '/b/'), 'Private/demo/recipient URLs omitted from sitemap');

// Built-in templates that the shop sells without a database row must have a working page too
$t = static fn(array $state, string $slug): array => seoResolvePagePayload('/templates/' . $slug, $manifest, $state['templates'], ['catalog_source' => $state['source'], 'storage_dir' => $tmpStorage]);
$shopSlugs = array_column(listPublicTemplates($pdo)['templates'], 'slug');
$missing = array_values(array_filter(
    array_column(array_filter(getCanonicalTemplateCatalogDefaults(), static fn($d) => !empty($d['is_active'])), 'slug'),
    static fn($s) => in_array($s, $shopSlugs, true) && $t($state1, $s)['status'] !== 200
));
seoAssert($missing === [], 'Every built-in template in the shop has a 200 page' . ($missing ? ' (missing: ' . implode(', ', $missing) . ')' : ''));
seoAssert(str_contains($sitemap1, '/templates/our-little-world</loc>'), 'Built-in template without a row is in the sitemap');
seoAssert($t($state1, 'loveflix')['status'] === 410 && !str_contains($sitemap1, 'loveflix'), 'Retired LoveFlix stays gone');
seoAssert($t($state1, 'no-such-template')['status'] === 404, 'Unknown template still returns 404');
$pdo->prepare('INSERT INTO templates (slug, template_key, title, category, is_active, created_at) VALUES (?, ?, ?, ?, 0, ?)')
    ->execute(['our-little-world', 'ourlittleworld', 'Our Little World', 'romance', $t1]);
$stateHidden = seoLoadCatalogState($pdo, ['app_env' => 'production'], $tmpStorage);
seoAssert($t($stateHidden, 'our-little-world')['status'] === 404, 'Built-in template hidden in admin returns 404');

// Edit dyn-valentine-note -> unchanged-tpl preserves lastmod
$pdo->prepare('UPDATE templates SET title = ?, price_inr = ?, updated_at = ? WHERE slug = ?')
    ->execute(['Dynamic Valentine Note Deluxe', 99, $t2, 'dyn-valentine-note']);
$state2 = seoLoadCatalogState($pdo, ['app_env' => 'production'], $tmpStorage);
seoAssert(($state2['updated_map']['unchanged-tpl'] ?? '') === ($state1['updated_map']['unchanged-tpl'] ?? ''), 'Unchanged template preserves original lastmod');
seoAssert(($state2['updated_map']['dyn-valentine-note'] ?? '') !== ($state1['updated_map']['dyn-valentine-note'] ?? ''), 'Edited template updates lastmod');

$prodPayload = seoResolvePagePayload('/templates/dyn-valentine-note', $manifest, $state2['templates'], ['catalog_source' => $state2['source'], 'storage_dir' => $tmpStorage]);
seoAssert($prodPayload['status'] === 200 && $prodPayload['robots'] === 'index, follow', 'Active product returns 200 index, follow');
$prodHtml = seoRenderDocument($prodPayload, $manifest);
seoAssert(str_contains($prodHtml, '"@type":"Product"') && str_contains($prodHtml, '"price":"99"'), 'Product JSON-LD includes Offer price 99');

// Withdraw dyn-valentine-note + purge snapshot, then simulate DB outage -> snapshot MUST NOT resurrect it!
$pdo->prepare('UPDATE templates SET is_active = 0, updated_at = ? WHERE slug = ?')->execute([$t2 + 100, 'dyn-valentine-note']);
seoPurgeSnapshotWithdrawal('dyn-valentine-note', $tmpStorage);
$outageWithSnap = seoLoadCatalogState(null, ['app_env' => 'production'], $tmpStorage);
seoAssert($outageWithSnap['source'] === 'snapshot', 'Outage with fresh snapshot uses snapshot');
$snapSlugs = array_map(static fn($t) => $t['slug'], $outageWithSnap['templates']);
seoAssert(!in_array('dyn-valentine-note', $snapSlugs, true), 'Withdrawn template is excluded from outage snapshot');
seoAssert(in_array('unchanged-tpl', $snapSlugs, true), 'Active template remains available in outage snapshot');

// Recovery from outage
$recoveredState = seoLoadCatalogState($pdo, ['app_env' => 'production'], $tmpStorage);
seoAssert($recoveredState['source'] === 'db', 'Recovery from outage restores source=db');

// 4. Genuine slug move (301) and permanent retirement (410)
seoRecordTemplateRedirect('old-valentine-slug', 'unchanged-tpl', 301, $tmpStorage);
$movePayload = seoResolvePagePayload('/templates/old-valentine-slug', $manifest, $recoveredState['templates'], ['catalog_source' => 'db', 'storage_dir' => $tmpStorage]);
seoAssert($movePayload['status'] === 301 && $movePayload['redirect_to'] === '/templates/unchanged-tpl', 'Moved template slug returns 301 redirect');

seoRecordTemplateRedirect('retired-valentine-slug', null, 410, $tmpStorage);
$gonePayload = seoResolvePagePayload('/templates/retired-valentine-slug', $manifest, $recoveredState['templates'], ['catalog_source' => 'db', 'storage_dir' => $tmpStorage]);
seoAssert($gonePayload['status'] === 410 && $gonePayload['robots'] === 'noindex, nofollow', 'Retired template without replacement returns 410 Gone');

// 5. Cache marker invalidation + IndexNow gating, eligibility & retry
$beforeCache = seoReadCacheMarker($tmpStorage);
seoInvalidateCatalogCache(SEO_SITE_ORIGIN . '/templates/unchanged-tpl', [], $tmpStorage);
$afterCache = seoReadCacheMarker($tmpStorage);
seoAssert($afterCache['version'] === $beforeCache['version'] + 1, 'seoInvalidateCatalogCache increments seo-cache.json version');
seoAssert(seoIsEligiblePublicUrl(SEO_SITE_ORIGIN . '/templates/unchanged-tpl', $manifest) === true, 'Public template URL is IndexNow-eligible');
seoAssert(seoIsEligiblePublicUrl(SEO_SITE_ORIGIN . '/b/secret', $manifest) === false, 'Recipient /b/ URL is rejected by IndexNow filter');
seoAssert(seoIsEligiblePublicUrl(SEO_SITE_ORIGIN . '/demo/birthday-special', $manifest) === false, 'Demo URL is rejected by IndexNow filter');
seoAssert(seoIsEligiblePublicUrl(SEO_SITE_ORIGIN . '/bouquet/checkout/123', $manifest) === false, 'Checkout URL is rejected by IndexNow filter');

$calls = 0;
$res = seoSendIndexNowBatch([SEO_SITE_ORIGIN . '/templates/unchanged-tpl'], 'testkey123', static function () use (&$calls): int {
    $calls++;
    return $calls === 1 ? 503 : 200;
});
seoAssert($res['sent'] === true && $res['attempts'] === 2, 'IndexNow retries transient 503 and succeeds on 200');

// 6. Future CMS / Blog workflow fixture (without building a blog)
$blogFixture = [
    ['slug' => '5-digital-birthday-ideas', 'title' => '5 Digital Birthday Ideas', 'description' => 'Creative ways to surprise someone online.', 'is_published' => true, 'updated_at' => $t1],
    ['slug' => 'unpublished-draft-post', 'title' => 'Draft Post', 'description' => 'Not live yet.', 'is_published' => false, 'updated_at' => $t1],
];
$blogSitemap = seoBuildSitemapXml($manifest, $recoveredState['templates'], $recoveredState['updated_map'], $blogFixture);
seoAssert(str_contains($blogSitemap, '<loc>https://smoochpage.store/blog/5-digital-birthday-ideas</loc>'), 'Blog fixture published post appears in sitemap');
seoAssert(!str_contains($blogSitemap, 'unpublished-draft-post'), 'Blog fixture draft post omitted from sitemap');
$blogListing = seoResolvePagePayload('/blog', $manifest, $recoveredState['templates'], ['articles' => $blogFixture]);
seoAssert($blogListing['status'] === 200 && str_contains($blogListing['bodyHtml'], '/blog/5-digital-birthday-ideas'), 'Blog listing links to published article');
$blogArticle = seoResolvePagePayload('/blog/5-digital-birthday-ideas', $manifest, $recoveredState['templates'], ['articles' => $blogFixture]);
seoAssert($blogArticle['status'] === 200 && $blogArticle['canonical'] === 'https://smoochpage.store/blog/5-digital-birthday-ideas', 'Blog article has self-canonical and 200 status');

// Cleanup temp storage
@array_map('unlink', glob($tmpStorage . '/*') ?: []);
@rmdir($tmpStorage);

echo "\nSEO PHP Suite: {$passed} passed, {$failed} failed.\n";
exit($failed > 0 ? 1 : 0);
