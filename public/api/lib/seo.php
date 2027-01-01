<?php
declare(strict_types=1);

require_once __DIR__ . '/catalog.php';

const SEO_SITE_ORIGIN = 'https://smoochpage.store';
const SEO_SITE_NAME = 'SmoochPage';
const SEO_SNAPSHOT_TTL_SECONDS = 900; // 15 minutes max trusted outage snapshot
const SEO_CACHE_MAX_AGE_SECONDS = 60; // 60 seconds max browser/proxy cache TTL

function seoStorageDir(?string $override = null): string {
    if ($override !== null && $override !== '') {
        return rtrim($override, '/');
    }
    return __DIR__ . '/../storage';
}

function seoReadCacheMarker(?string $storageDir = null): array {
    $file = seoStorageDir($storageDir) . '/seo-cache.json';
    if (is_file($file)) {
        $raw = @file_get_contents($file);
        $decoded = is_string($raw) ? json_decode($raw, true) : null;
        if (is_array($decoded)) {
            return [
                'updated_at' => (int)($decoded['updated_at'] ?? 0),
                'version' => (int)($decoded['version'] ?? 1),
            ];
        }
    }
    return ['updated_at' => 0, 'version' => 1];
}

function seoIsIntentionalDevFallback(array $cfg): bool {
    if (getenv('SEO_ALLOW_DEV_DEFAULTS') === '1') {
        return true;
    }
    $env = strtolower(trim((string)($cfg['app_env'] ?? '')));
    return in_array($env, ['local', 'development', 'dev'], true)
        && trim((string)($cfg['db_name'] ?? '')) === '';
}

function seoEsc(string $v): string {
    return htmlspecialchars($v, ENT_QUOTES | ENT_SUBSTITUTE, 'UTF-8');
}

function seoLoadManifest(string $rootDir): array {
    $candidates = [
        $rootDir . '/seo-manifest.json',
        __DIR__ . '/../../seo-manifest.json',
    ];
    foreach ($candidates as $path) {
        if (is_file($path)) {
            $raw = file_get_contents($path);
            $decoded = is_string($raw) ? json_decode($raw, true) : null;
            if (is_array($decoded)) {
                return $decoded;
            }
        }
    }
    return [
        'headTagsHtml' => '<link rel="icon" type="image/png" href="/favicon.png" />',
        'staticPages' => [],
        'templates' => [],
        'privatePrefixes' => [
            '/special', '/newyear', '/new-year-2027',
            '/account', '/analytics', '/create', '/auth', '/start',
            '/notifications', '/admin', '/partner', '/r', '/old', '/bouquet/create',
            '/bouquet/preview', '/bouquet/checkout', '/b',
        ],
        'recipientKeys' => [
            'sorry', 'miss', 'thanks', 'bday', 'love', 'cheer',
            'loveos', 'bestie', 'membook', 'diwali', 'dinner',
            'starlight', 'boardexam', 'openwhen', 'photopuzzle',
            'midnightbday', 'bdaycountdown', 'missionmanana', 'bestieworld',
            'dilsefm', 'littleworld', 'ourlittleworld', 'supposedtobehere',
            'makeyourown', 'oursong', 'nightoflights', 'dilsebook',
            'museum3d', 'christmas3d', 'dreamybday', 'album3d', 'myhero',
        ],
    ];
}

/**
 * Attempt to connect to MySQL for live SEO/sitemap metadata without failing hard
 * if the database is temporarily unavailable or unconfigured in local preview.
 */
function seoTryDbConnection(): ?PDO {
    try {
        if (!function_exists('loadAppConfig')) {
            return null;
        }
        $cfg = loadAppConfig();
        if (($cfg['app_env'] ?? '') === 'test' && str_starts_with((string)($cfg['db_dsn'] ?? ''), 'sqlite:')) {
            return new PDO((string)$cfg['db_dsn'], null, null, [
                PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
                PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
            ]);
        }
        $dbName = trim((string)($cfg['db_name'] ?? ''));
        $dbUser = trim((string)($cfg['db_user'] ?? ''));
        if ($dbName === '' || $dbUser === '') {
            return null;
        }
        if (function_exists('assertStagingDatabaseGuard')) {
            assertStagingDatabaseGuard($cfg);
        }
        $host = trim((string)($cfg['db_host'] ?? '127.0.0.1'));
        $port = (int)($cfg['db_port'] ?? 3306);
        $pass = (string)($cfg['db_pass'] ?? '');
        $dsn = "mysql:host={$host};port={$port};dbname={$dbName};charset=utf8mb4";
        return new PDO($dsn, $dbUser, $pass, [
            PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
            PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
            PDO::ATTR_TIMEOUT => 2,
        ]);
    } catch (Throwable $e) {
        return null;
    }
}

/**
 * Load live catalog state from MySQL, separating a valid 0-row DB result from a DB failure.
 *
 * Returns:
 *  - source: 'db' | 'snapshot' | 'dev_defaults' | 'unavailable'
 *  - templates: array (empty [] is valid when source === 'db')
 *  - withdrawn_slugs: string[]
 *  - updated_map: array<string, string>
 *  - cache_version: int
 */
function seoLoadCatalogState(?PDO $pdo, array $cfg = [], ?string $storageDir = null): array {
    $dir = seoStorageDir($storageDir);
    $cache = seoReadCacheMarker($dir);
    $snapshotFile = $dir . '/seo-catalog-snapshot.json';

    $defaults = getCanonicalTemplateCatalogDefaults();
    $defaultsBySlug = [];
    $defaultsByKey = [];
    foreach ($defaults as $item) {
        $defaultsBySlug[$item['slug']] = $item;
        $defaultsByKey[$item['template_key']] = $item;
    }

    $dbQueryOk = false;
    $active = [];
    $withdrawn = [];
    $updatedMap = [];

    if ($pdo instanceof PDO) {
        try {
            $stmt = $pdo->query('SELECT * FROM templates ORDER BY sort_order ASC, created_at DESC');
            $dbRows = $stmt ? $stmt->fetchAll(PDO::FETCH_ASSOC) : [];
            $dbQueryOk = true;
            $seenSlugs = [];

            foreach ($dbRows as $row) {
                $slug = (string)($row['slug'] ?? '');
                $seenSlugs[$slug] = true;
                $isActive = (bool)($row['is_active'] ?? true);
                if (!$isActive || $slug === 'loveflix') {
                    if ($slug !== '') {
                        $withdrawn[] = $slug;
                    }
                    continue;
                }
                $merged = mergeTemplateRowWithDefault($row, $defaultsBySlug, $defaultsByKey);
                $active[] = $merged;
                $ts = (int)($row['updated_at'] ?? 0);
                if ($slug !== '' && $ts > 0) {
                    $updatedMap[$slug] = gmdate('Y-m-d\TH:i:s\Z', $ts);
                }
            }

            // The shop also sells the built-in templates that have no row yet (see listPublicTemplates),
            // so their pages must not answer 404. A hidden row keeps its template out, and an empty
            // table still publishes nothing.
            if (!empty($dbRows)) {
                foreach ($defaults as $item) {
                    if (!isset($seenSlugs[$item['slug']]) && !empty($item['is_active']) && $item['slug'] !== 'loveflix') {
                        $active[] = $item;
                    }
                }
                usort($active, static fn(array $a, array $b): int => ($a['sort_order'] ?? 99) <=> ($b['sort_order'] ?? 99));
            }

            // Persist short-lived trusted last-known-good snapshot
            if (!is_dir($dir)) {
                @mkdir($dir, 0755, true);
            }
            @file_put_contents(
                $snapshotFile,
                json_encode([
                    'saved_at' => time(),
                    'templates' => $active,
                    'withdrawn_slugs' => array_values(array_unique($withdrawn)),
                    'updated_map' => $updatedMap,
                ], JSON_UNESCAPED_SLASHES)
            );

            return [
                'source' => 'db',
                'templates' => $active,
                'withdrawn_slugs' => array_values(array_unique($withdrawn)),
                'updated_map' => $updatedMap,
                'cache_version' => $cache['version'],
                'cache_updated_at' => $cache['updated_at'],
            ];
        } catch (Throwable $e) {
            $dbQueryOk = false;
        }
    }

    if (!$dbQueryOk) {
        if (seoIsIntentionalDevFallback($cfg)) {
            $publicDefaults = array_values(array_filter(
                $defaults,
                static fn($t) => (string)($t['slug'] ?? '') !== 'loveflix'
            ));
            return [
                'source' => 'dev_defaults',
                'templates' => $publicDefaults,
                'withdrawn_slugs' => ['loveflix'],
                'updated_map' => [],
                'cache_version' => $cache['version'],
                'cache_updated_at' => $cache['updated_at'],
            ];
        }

        if (is_file($snapshotFile)) {
            $raw = @file_get_contents($snapshotFile);
            $snap = is_string($raw) ? json_decode($raw, true) : null;
            if (is_array($snap) && isset($snap['saved_at'], $snap['templates']) && is_array($snap['templates'])) {
                $age = time() - (int)$snap['saved_at'];
                if ($age >= 0 && $age <= SEO_SNAPSHOT_TTL_SECONDS) {
                    $withdrawnSet = array_flip(array_merge(['loveflix'], array_map('strval', $snap['withdrawn_slugs'] ?? [])));
                    $filtered = array_values(array_filter(
                        $snap['templates'],
                        static fn($t) => is_array($t) && !isset($withdrawnSet[(string)($t['slug'] ?? '')])
                    ));
                    return [
                        'source' => 'snapshot',
                        'templates' => $filtered,
                        'withdrawn_slugs' => array_keys($withdrawnSet),
                        'updated_map' => is_array($snap['updated_map'] ?? null) ? $snap['updated_map'] : [],
                        'cache_version' => $cache['version'],
                        'cache_updated_at' => $cache['updated_at'],
                    ];
                }
            }
        }
    }

    return [
        'source' => 'unavailable',
        'templates' => [],
        'withdrawn_slugs' => [],
        'updated_map' => [],
        'cache_version' => $cache['version'],
        'cache_updated_at' => $cache['updated_at'],
    ];
}

/**
 * Backwards-compatible wrapper for callers/tests expecting templates array.
 */
function seoLoadActiveTemplates(?PDO $pdo, array $cfg = [], ?string $storageDir = null): array {
    $state = seoLoadCatalogState($pdo, $cfg, $storageDir);
    return $state['templates'];
}

function seoPurgeSnapshotWithdrawal(string $slug, ?string $storageDir = null): void {
    $cleanSlug = trim($slug);
    if ($cleanSlug === '') return;
    $snapshotFile = seoStorageDir($storageDir) . '/seo-catalog-snapshot.json';
    if (!is_file($snapshotFile)) return;
    $raw = @file_get_contents($snapshotFile);
    $snap = is_string($raw) ? json_decode($raw, true) : null;
    if (!is_array($snap)) return;

    $withdrawn = array_values(array_unique(array_merge(
        array_map('strval', $snap['withdrawn_slugs'] ?? []),
        [$cleanSlug]
    )));
    $templates = array_values(array_filter(
        $snap['templates'] ?? [],
        static fn($t) => is_array($t) && (string)($t['slug'] ?? '') !== $cleanSlug
    ));
    $snap['withdrawn_slugs'] = $withdrawn;
    $snap['templates'] = $templates;
    @file_put_contents($snapshotFile, json_encode($snap, JSON_UNESCAPED_SLASHES));
}

function seoLoadRedirects(?string $storageDir = null): array {
    $file = seoStorageDir($storageDir) . '/seo-redirects.json';
    if (!is_file($file)) return [];
    $raw = @file_get_contents($file);
    $decoded = is_string($raw) ? json_decode($raw, true) : null;
    return is_array($decoded) ? $decoded : [];
}

function seoRecordTemplateRedirect(string $oldSlug, ?string $newSlug, int $status = 301, ?string $storageDir = null): void {
    $cleanOld = trim($oldSlug);
    if ($cleanOld === '') return;
    $dir = seoStorageDir($storageDir);
    if (!is_dir($dir)) {
        @mkdir($dir, 0755, true);
    }
    $redirects = seoLoadRedirects($dir);
    if ($newSlug !== null && trim($newSlug) !== '' && $status === 301) {
        $redirects[$cleanOld] = ['status' => 301, 'to' => trim($newSlug), 'updated_at' => time()];
    } else {
        $redirects[$cleanOld] = ['status' => 410, 'to' => null, 'updated_at' => time()];
    }
    @file_put_contents($dir . '/seo-redirects.json', json_encode($redirects, JSON_UNESCAPED_SLASHES));
}

function seoFetchTemplateUpdatedMap(?PDO $pdo): array {
    $map = [];
    if (!($pdo instanceof PDO)) {
        return $map;
    }
    try {
        $stmt = $pdo->query('SELECT slug, updated_at FROM templates');
        if ($stmt) {
            while ($row = $stmt->fetch(PDO::FETCH_ASSOC)) {
                $slug = (string)($row['slug'] ?? '');
                $ts = (int)($row['updated_at'] ?? 0);
                if ($slug !== '' && $ts > 0) {
                    $map[$slug] = gmdate('Y-m-d\TH:i:s\Z', $ts);
                }
            }
        }
    } catch (Throwable $e) {
        // Ignore if table unavailable
    }
    return $map;
}

function seoNormalizePath(string $uri): string {
    $path = parse_url($uri, PHP_URL_PATH);
    if (!is_string($path) || $path === '') {
        return '/';
    }
    if (strlen($path) > 1) {
        $path = rtrim($path, '/');
        if ($path === '') {
            $path = '/';
        }
    }
    return $path;
}

function seoIsPrivateOrRecipientPath(string $cleanPath, array $manifest, array $templates): bool {
    $lower = strtolower($cleanPath);
    foreach (($manifest['privatePrefixes'] ?? []) as $prefix) {
        if ($lower === $prefix || str_starts_with($lower, $prefix . '/')) {
            return true;
        }
    }

    $seg = explode('/', ltrim($lower, '/'))[0] ?? '';
    if ($seg === '') {
        return false;
    }

    $keys = $manifest['recipientKeys'] ?? [];
    foreach ($templates as $tpl) {
        $k = strtolower((string)($tpl['template_key'] ?? ''));
        if ($k !== '') {
            $keys[] = $k;
        }
    }
    return in_array($seg, array_unique($keys), true);
}

function seoBuildSitemapXml(array $manifest, array $templates, array $updatedMap = [], array $articles = []): string {
    $urls = [];
    $seen = [];

    $addUrl = static function (string $loc, string $priority, string $changefreq, ?string $lastmod = null) use (&$urls, &$seen): void {
        if (isset($seen[$loc])) {
            return;
        }
        $seen[$loc] = true;
        $urls[] = [
            'loc' => $loc,
            'priority' => $priority,
            'changefreq' => $changefreq,
            'lastmod' => $lastmod,
        ];
    };

    foreach (($manifest['staticPages'] ?? []) as $path => $meta) {
        $addUrl(
            SEO_SITE_ORIGIN . $path,
            (string)($meta['priority'] ?? '0.7'),
            (string)($meta['changefreq'] ?? 'weekly'),
            isset($meta['lastmod']) && is_string($meta['lastmod']) ? $meta['lastmod'] : null
        );
    }

    foreach ($templates as $tpl) {
        $active = !array_key_exists('is_active', $tpl) || !empty($tpl['is_active']);
        $comingSoon = !empty($tpl['coming_soon']);
        $slug = (string)($tpl['slug'] ?? '');
        if (!$active || $comingSoon || $slug === '' || $slug === 'loveflix') {
            continue;
        }
        $loc = SEO_SITE_ORIGIN . '/templates/' . rawurlencode($slug);
        $lastmod = $updatedMap[$slug] ?? null;
        $addUrl($loc, '0.8', 'weekly', $lastmod);
    }

    // Optional future CMS / blog articles plugged into the same publication workflow
    $publishedArticles = array_values(array_filter(
        $articles,
        static fn($a) => is_array($a) && !empty($a['is_published']) && !empty($a['slug'])
    ));
    if (!empty($publishedArticles)) {
        $latestArticleTs = null;
        foreach ($publishedArticles as $art) {
            $ts = isset($art['updated_at']) ? (int)$art['updated_at'] : 0;
            $lastmod = $ts > 0 ? gmdate('Y-m-d\TH:i:s\Z', $ts) : null;
            if ($lastmod !== null && ($latestArticleTs === null || $lastmod > $latestArticleTs)) {
                $latestArticleTs = $lastmod;
            }
            $addUrl(SEO_SITE_ORIGIN . '/blog/' . rawurlencode((string)$art['slug']), '0.7', 'monthly', $lastmod);
        }
        $addUrl(SEO_SITE_ORIGIN . '/blog', '0.75', 'weekly', $latestArticleTs);
    }

    $out = ["<?xml version=\"1.0\" encoding=\"UTF-8\"?>", '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">'];
    foreach ($urls as $u) {
        $line = '  <url><loc>' . seoEsc($u['loc']) . '</loc>';
        if (!empty($u['lastmod'])) {
            $line .= '<lastmod>' . seoEsc((string)$u['lastmod']) . '</lastmod>';
        }
        $line .= '<changefreq>' . seoEsc($u['changefreq']) . '</changefreq>';
        $line .= '<priority>' . seoEsc($u['priority']) . '</priority></url>';
        $out[] = $line;
    }
    $out[] = '</urlset>';
    return implode("\n", $out) . "\n";
}

function seoResolvePagePayload(string $requestPath, array $manifest, array $templates, array $options = []): array {
    $clean = seoNormalizePath($requestPath);
    $staticPages = $manifest['staticPages'] ?? [];
    $catalogSource = (string)($options['catalog_source'] ?? 'db');
    $storageDir = isset($options['storage_dir']) ? (string)$options['storage_dir'] : null;
    $articles = is_array($options['articles'] ?? null) ? $options['articles'] : [];

    $navLinksHtml = '<nav aria-label="Primary navigation" style="display:flex;gap:16px;flex-wrap:wrap;margin-bottom:18px;">'
        . '<a href="/">Home</a>'
        . '<a href="/templates">Browse Templates</a>'
        . '<a href="/bouquet">3D Bouquet Studio</a>'
        . '<a href="/pricing">Pricing</a>'
        . '<a href="/about">About</a>'
        . '<a href="/contact">Contact</a>'
        . '</nav>';

    $footerHtml = '<footer style="margin-top:32px;padding-top:16px;border-top:1px solid #eee;font-size:13px;">'
        . '<a href="/about">About</a> · <a href="/pricing">Pricing</a> · '
        . '<a href="/privacy-policy">Privacy Policy</a> · <a href="/terms">Terms</a> · '
        . '<a href="/refund-policy">Refund Policy</a> · <a href="/contact">Contact</a>'
        . '</footer>';

    if (isset($staticPages[$clean])) {
        if ($clean === '/templates' && $catalogSource === 'unavailable') {
            return seoUnavailablePayload($navLinksHtml, $footerHtml);
        }
        $meta = $staticPages[$clean];
        $url = SEO_SITE_ORIGIN . $clean;
        $jsonLd = [];
        if ($clean === '/') {
            $jsonLd[] = [
                '@context' => 'https://schema.org',
                '@type' => 'WebSite',
                'name' => SEO_SITE_NAME,
                'url' => SEO_SITE_ORIGIN . '/',
                'potentialAction' => [
                    '@type' => 'SearchAction',
                    'target' => SEO_SITE_ORIGIN . '/templates?q={search_term_string}',
                    'query-input' => 'required name=search_term_string',
                ],
            ];
            $jsonLd[] = [
                '@context' => 'https://schema.org',
                '@type' => 'Organization',
                'name' => 'SmoochPage Studio',
                'url' => SEO_SITE_ORIGIN . '/',
                'logo' => SEO_SITE_ORIGIN . '/logo.png',
                'email' => 'support@smoochpage.store',
            ];
        } else {
            $jsonLd[] = [
                '@context' => 'https://schema.org',
                '@type' => 'BreadcrumbList',
                'itemListElement' => [
                    ['@type' => 'ListItem', 'position' => 1, 'name' => 'Home', 'item' => SEO_SITE_ORIGIN . '/'],
                    ['@type' => 'ListItem', 'position' => 2, 'name' => (string)$meta['h1'], 'item' => $url],
                ],
            ];
        }

        if ($clean === '/bouquet') {
            $jsonLd[] = [
                '@context' => 'https://schema.org',
                '@type' => 'Product',
                'name' => '3D Bouquet Studio Custom Digital Bouquet',
                'description' => (string)$meta['description'],
                'image' => (string)$meta['ogImage'],
                'brand' => ['@type' => 'Brand', 'name' => SEO_SITE_NAME],
                'offers' => [
                    '@type' => 'Offer',
                    'url' => $url,
                    'priceCurrency' => 'INR',
                    'price' => '1',
                    'availability' => 'https://schema.org/InStock',
                ],
            ];
        }

        $extraHtml = '';
        if ($clean === '/' || $clean === '/templates') {
            $items = [];
            foreach (array_slice($templates, 0, $clean === '/' ? 12 : 60) as $tpl) {
                $slug = (string)($tpl['slug'] ?? '');
                $tTitle = (string)($tpl['title'] ?? '');
                if ($slug === '' || $tTitle === '' || !empty($tpl['coming_soon'])) continue;
                $priceLabel = ((int)($tpl['price_inr'] ?? 0) === 0) ? 'Free' : ('₹' . (int)$tpl['price_inr']);
                $items[] = '<li><a href="/templates/' . seoEsc(rawurlencode($slug)) . '">' . seoEsc($tTitle) . '</a> — ' . seoEsc($priceLabel) . '</li>';
            }
            $extraHtml = '<ul>' . implode('', $items) . '</ul>';
        }

        $bodyHtml = '<div style="max-width:860px;margin:24px auto;padding:0 16px;font-family:sans-serif;">'
            . $navLinksHtml
            . '<h1>' . seoEsc((string)$meta['h1']) . '</h1>'
            . '<p>' . seoEsc((string)$meta['lead']) . '</p>'
            . $extraHtml
            . (!empty($meta['ctaHref']) ? '<p><a href="' . seoEsc((string)$meta['ctaHref']) . '">' . seoEsc((string)$meta['ctaLabel']) . '</a></p>' : '')
            . $footerHtml
            . '</div>';

        return [
            'status' => 200,
            'indexable' => true,
            'title' => (string)$meta['title'],
            'description' => (string)$meta['description'],
            'robots' => 'index, follow',
            'canonical' => $url,
            'ogType' => (string)($meta['ogType'] ?? 'website'),
            'ogImage' => (string)($meta['ogImage'] ?? (SEO_SITE_ORIGIN . '/logo.png')),
            'ogImageAlt' => (string)($meta['ogImageAlt'] ?? SEO_SITE_NAME),
            'jsonLd' => $jsonLd,
            'bodyHtml' => $bodyHtml,
        ];
    }

    if (str_starts_with($clean, '/templates/')) {
        if ($catalogSource === 'unavailable') {
            return seoUnavailablePayload($navLinksHtml, $footerHtml);
        }
        $slug = rawurldecode(substr($clean, strlen('/templates/')));
        if ($slug === 'loveflix') {
            return seoGonePayload($navLinksHtml, $footerHtml);
        }
        $found = null;
        foreach ($templates as $tpl) {
            if ((string)($tpl['slug'] ?? '') === $slug) {
                $found = $tpl;
                break;
            }
        }
        if (!$found || (array_key_exists('is_active', $found) && empty($found['is_active']))) {
            $redirects = seoLoadRedirects($storageDir);
            if (isset($redirects[$slug]) && is_array($redirects[$slug])) {
                $rule = $redirects[$slug];
                if ((int)($rule['status'] ?? 0) === 301 && !empty($rule['to'])) {
                    return [
                        'status' => 301,
                        'indexable' => false,
                        'redirect_to' => '/templates/' . rawurlencode((string)$rule['to']),
                        'title' => 'Moved Permanently | ' . SEO_SITE_NAME,
                        'description' => 'This template has moved to a new URL.',
                        'robots' => 'noindex, nofollow',
                        'canonical' => null,
                        'ogType' => 'website',
                        'ogImage' => SEO_SITE_ORIGIN . '/logo.png',
                        'ogImageAlt' => SEO_SITE_NAME,
                        'jsonLd' => [],
                        'bodyHtml' => '',
                    ];
                }
                if ((int)($rule['status'] ?? 0) === 410) {
                    return seoGonePayload($navLinksHtml, $footerHtml);
                }
            }
            return seoNotFoundPayload($navLinksHtml, $footerHtml);
        }

        $title = (string)$found['title'];
        $tagline = (string)($found['tagline'] ?? '');
        $price = (int)($found['price_inr'] ?? 0);
        $cat = (string)($found['category'] ?? 'romance');
        $comingSoon = !empty($found['coming_soon']);
        $url = SEO_SITE_ORIGIN . '/templates/' . rawurlencode($slug);
        $ogImage = $cat === 'birthday'
            ? SEO_SITE_ORIGIN . '/hero-birthday.jpg'
            : ($cat === 'festive' ? SEO_SITE_ORIGIN . '/hero-festive.jpg' : SEO_SITE_ORIGIN . '/hero-romance.jpg');

        $desc = trim($tagline . ' Preview the live sample free, customize names and messages, and share via private link' . ($price === 0 ? ' for free.' : (' for ₹' . $price . ' (one-time).')));
        $jsonLd = [
            [
                '@context' => 'https://schema.org',
                '@type' => 'BreadcrumbList',
                'itemListElement' => [
                    ['@type' => 'ListItem', 'position' => 1, 'name' => 'Home', 'item' => SEO_SITE_ORIGIN . '/'],
                    ['@type' => 'ListItem', 'position' => 2, 'name' => 'Templates', 'item' => SEO_SITE_ORIGIN . '/templates'],
                    ['@type' => 'ListItem', 'position' => 3, 'name' => $title, 'item' => $url],
                ],
            ],
            [
                '@context' => 'https://schema.org',
                '@type' => 'Product',
                'name' => $title,
                'description' => $tagline,
                'image' => $ogImage,
                'brand' => ['@type' => 'Brand', 'name' => SEO_SITE_NAME],
                'offers' => [
                    '@type' => 'Offer',
                    'url' => $url,
                    'priceCurrency' => 'INR',
                    'price' => (string)$price,
                    'availability' => $comingSoon ? 'https://schema.org/PreOrder' : 'https://schema.org/InStock',
                ],
            ],
        ];

        $highlightsHtml = '';
        if (!empty($found['highlights']) && is_array($found['highlights'])) {
            $lis = array_map(static fn($h) => '<li>' . seoEsc((string)$h) . '</li>', $found['highlights']);
            $highlightsHtml = '<ul>' . implode('', $lis) . '</ul>';
        }

        $bodyHtml = '<div style="max-width:860px;margin:24px auto;padding:0 16px;font-family:sans-serif;">'
            . $navLinksHtml
            . '<h1>' . seoEsc($title) . '</h1>'
            . '<p>' . seoEsc($tagline) . '</p>'
            . '<p><strong>Price:</strong> ' . ($price === 0 ? 'Free' : ('₹' . $price . ' one-time')) . '</p>'
            . $highlightsHtml
            . '<p><a href="/demo/' . seoEsc(rawurlencode($slug)) . '">Preview the card</a> · <a href="/create/' . seoEsc(rawurlencode($slug)) . '">Make this card</a></p>'
            . $footerHtml
            . '</div>';

        return [
            'status' => 200,
            'indexable' => !$comingSoon,
            'title' => $title . ' — Interactive ' . ($cat === 'birthday' ? 'Birthday Card' : 'Digital Gift') . ' | ' . SEO_SITE_NAME,
            'description' => mb_substr($desc, 0, 160),
            'robots' => $comingSoon ? 'noindex, nofollow' : 'index, follow',
            'canonical' => $comingSoon ? null : $url,
            'ogType' => 'product',
            'ogImage' => $ogImage,
            'ogImageAlt' => $title . ' interactive digital card preview',
            'jsonLd' => $jsonLd,
            'bodyHtml' => $bodyHtml,
        ];
    }

    // Optional future CMS / blog workflow routes (active only when articles are provided)
    if (!empty($articles) && ($clean === '/blog' || str_starts_with($clean, '/blog/'))) {
        $published = array_values(array_filter(
            $articles,
            static fn($a) => is_array($a) && !empty($a['is_published']) && !empty($a['slug'])
        ));
        if ($clean === '/blog') {
            $items = array_map(
                static fn($a) => '<li><a href="/blog/' . seoEsc(rawurlencode((string)$a['slug'])) . '">' . seoEsc((string)($a['title'] ?? $a['slug'])) . '</a></li>',
                $published
            );
            $url = SEO_SITE_ORIGIN . '/blog';
            return [
                'status' => 200,
                'indexable' => true,
                'title' => 'Blog & Gifting Guides | ' . SEO_SITE_NAME,
                'description' => 'Stories, gift ideas, and creative digital card guides from SmoochPage Studio.',
                'robots' => 'index, follow',
                'canonical' => $url,
                'ogType' => 'website',
                'ogImage' => SEO_SITE_ORIGIN . '/logo.png',
                'ogImageAlt' => 'SmoochPage Blog',
                'jsonLd' => [[
                    '@context' => 'https://schema.org',
                    '@type' => 'BreadcrumbList',
                    'itemListElement' => [
                        ['@type' => 'ListItem', 'position' => 1, 'name' => 'Home', 'item' => SEO_SITE_ORIGIN . '/'],
                        ['@type' => 'ListItem', 'position' => 2, 'name' => 'Blog', 'item' => $url],
                    ],
                ]],
                'bodyHtml' => '<div style="max-width:860px;margin:24px auto;padding:0 16px;font-family:sans-serif;">'
                    . $navLinksHtml . '<h1>SmoochPage Journal</h1><ul>' . implode('', $items) . '</ul>' . $footerHtml . '</div>',
            ];
        }
        $artSlug = rawurldecode(substr($clean, strlen('/blog/')));
        foreach ($published as $art) {
            if ((string)$art['slug'] === $artSlug) {
                $url = SEO_SITE_ORIGIN . '/blog/' . rawurlencode($artSlug);
                $artTitle = (string)($art['title'] ?? $artSlug);
                $artDesc = (string)($art['description'] ?? 'Read on SmoochPage Journal.');
                return [
                    'status' => 200,
                    'indexable' => true,
                    'title' => $artTitle . ' | ' . SEO_SITE_NAME,
                    'description' => mb_substr($artDesc, 0, 160),
                    'robots' => 'index, follow',
                    'canonical' => $url,
                    'ogType' => 'article',
                    'ogImage' => SEO_SITE_ORIGIN . '/logo.png',
                    'ogImageAlt' => $artTitle,
                    'jsonLd' => [[
                        '@context' => 'https://schema.org',
                        '@type' => 'Article',
                        'headline' => $artTitle,
                        'description' => $artDesc,
                        'mainEntityOfPage' => $url,
                    ]],
                    'bodyHtml' => '<div style="max-width:860px;margin:24px auto;padding:0 16px;font-family:sans-serif;">'
                        . $navLinksHtml . '<h1>' . seoEsc($artTitle) . '</h1><p>' . seoEsc($artDesc) . '</p>'
                        . '<p><a href="/blog">All articles</a></p>' . $footerHtml . '</div>',
                ];
            }
        }
        return seoNotFoundPayload($navLinksHtml, $footerHtml);
    }

    if (str_starts_with($clean, '/demo/')) {
        return [
            'status' => 200,
            'indexable' => false,
            'title' => 'Interactive Demo | ' . SEO_SITE_NAME,
            'description' => 'Try an interactive greeting card preview on SmoochPage.',
            'robots' => 'noindex, nofollow',
            'canonical' => null,
            'ogType' => 'website',
            'ogImage' => SEO_SITE_ORIGIN . '/logo.png',
            'ogImageAlt' => SEO_SITE_NAME,
            'jsonLd' => [],
            'bodyHtml' => '<div style="max-width:720px;margin:24px auto;padding:16px;font-family:sans-serif;"><h1>Interactive Demo</h1><p><a href="/templates">Browse all templates</a></p></div>',
        ];
    }

    if (seoIsPrivateOrRecipientPath($clean, $manifest, $templates)) {
        return [
            'status' => 200,
            'indexable' => false,
            'title' => SEO_SITE_NAME . ' — Private Interactive Greeting Card',
            'description' => 'Private interactive gift experience on SmoochPage.',
            'robots' => 'noindex, nofollow',
            'canonical' => null,
            'ogType' => 'website',
            'ogImage' => SEO_SITE_ORIGIN . '/logo.png',
            'ogImageAlt' => SEO_SITE_NAME,
            'jsonLd' => [],
            'bodyHtml' => '<div style="max-width:560px;margin:32px auto;padding:16px;font-family:sans-serif;text-align:center;"><h1>SmoochPage</h1><p>Loading your private experience…</p></div>',
        ];
    }

    return seoNotFoundPayload($navLinksHtml, $footerHtml);
}

function seoNotFoundPayload(string $navLinksHtml, string $footerHtml): array {
    return [
        'status' => 404,
        'indexable' => false,
        'title' => 'Page Not Found | ' . SEO_SITE_NAME,
        'description' => 'This page could not be found on SmoochPage.',
        'robots' => 'noindex, nofollow',
        'canonical' => null,
        'ogType' => 'website',
        'ogImage' => SEO_SITE_ORIGIN . '/logo.png',
        'ogImageAlt' => SEO_SITE_NAME,
        'jsonLd' => [],
        'bodyHtml' => '<div style="max-width:760px;margin:32px auto;padding:0 16px;font-family:sans-serif;">'
            . $navLinksHtml
            . '<h1>Page not found</h1>'
            . '<p>The page you requested does not exist or has been unpublished.</p>'
            . '<p><a href="/">Go to SmoochPage Home</a> · <a href="/templates">Browse Templates</a></p>'
            . $footerHtml
            . '</div>',
    ];
}

function seoGonePayload(string $navLinksHtml, string $footerHtml): array {
    return [
        'status' => 410,
        'indexable' => false,
        'title' => 'Page Retired | ' . SEO_SITE_NAME,
        'description' => 'This template or page has been permanently retired.',
        'robots' => 'noindex, nofollow',
        'canonical' => null,
        'ogType' => 'website',
        'ogImage' => SEO_SITE_ORIGIN . '/logo.png',
        'ogImageAlt' => SEO_SITE_NAME,
        'jsonLd' => [],
        'bodyHtml' => '<div style="max-width:760px;margin:32px auto;padding:0 16px;font-family:sans-serif;">'
            . $navLinksHtml
            . '<h1>Page permanently retired</h1>'
            . '<p>This experience has been retired without a direct replacement.</p>'
            . '<p><a href="/templates">Browse current templates</a></p>'
            . $footerHtml
            . '</div>',
    ];
}

function seoUnavailablePayload(string $navLinksHtml, string $footerHtml): array {
    return [
        'status' => 503,
        'indexable' => false,
        'title' => 'Catalog Temporarily Unavailable | ' . SEO_SITE_NAME,
        'description' => 'The template catalog is temporarily unavailable. Please try again shortly.',
        'robots' => 'noindex, nofollow',
        'canonical' => null,
        'ogType' => 'website',
        'ogImage' => SEO_SITE_ORIGIN . '/logo.png',
        'ogImageAlt' => SEO_SITE_NAME,
        'jsonLd' => [],
        'bodyHtml' => '<div style="max-width:760px;margin:32px auto;padding:0 16px;font-family:sans-serif;">'
            . $navLinksHtml
            . '<h1>Catalog temporarily unavailable</h1>'
            . '<p>We are refreshing our catalog database. Please retry in a few moments.</p>'
            . '<p><a href="/">Return to Home</a></p>'
            . $footerHtml
            . '</div>',
    ];
}

function seoRenderDocument(array $payload, array $manifest): string {
    $headAssets = (string)($manifest['headTagsHtml'] ?? '');
    $title = seoEsc((string)$payload['title']);
    $desc = seoEsc((string)$payload['description']);
    $robots = seoEsc((string)$payload['robots']);
    $ogType = seoEsc((string)$payload['ogType']);
    $ogImage = seoEsc((string)$payload['ogImage']);
    $ogAlt = seoEsc((string)$payload['ogImageAlt']);

    $canonicalTag = !empty($payload['canonical'])
        ? '    <link rel="canonical" href="' . seoEsc((string)$payload['canonical']) . "\" />\n"
        : '';
    $ogUrlTag = !empty($payload['canonical'])
        ? '    <meta property="og:url" content="' . seoEsc((string)$payload['canonical']) . "\" />\n"
        : '';

    $jsonLdTag = '';
    if (!empty($payload['jsonLd'])) {
        $ldVal = count($payload['jsonLd']) === 1 ? $payload['jsonLd'][0] : $payload['jsonLd'];
        $json = json_encode($ldVal, JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE);
        if (is_string($json)) {
            $jsonLdTag = '    <script id="sp-jsonld" type="application/ld+json">' . $json . "</script>\n";
        }
    }

    return "<!doctype html>\n<html lang=\"en\">\n  <head>\n    <meta charset=\"UTF-8\" />\n"
        . "    <meta name=\"viewport\" content=\"width=device-width, initial-scale=1.0, viewport-fit=cover\" />\n"
        . "    <meta name=\"robots\" content=\"{$robots}\" />\n"
        . "    <title>{$title}</title>\n"
        . "    <meta name=\"description\" content=\"{$desc}\" />\n"
        . $canonicalTag
        . "    <meta property=\"og:site_name\" content=\"SmoochPage\" />\n"
        . "    <meta property=\"og:type\" content=\"{$ogType}\" />\n"
        . "    <meta property=\"og:title\" content=\"{$title}\" />\n"
        . "    <meta property=\"og:description\" content=\"{$desc}\" />\n"
        . $ogUrlTag
        . "    <meta property=\"og:image\" content=\"{$ogImage}\" />\n"
        . "    <meta property=\"og:image:alt\" content=\"{$ogAlt}\" />\n"
        . "    <meta name=\"twitter:card\" content=\"summary_large_image\" />\n"
        . "    <meta name=\"twitter:title\" content=\"{$title}\" />\n"
        . "    <meta name=\"twitter:description\" content=\"{$desc}\" />\n"
        . "    <meta name=\"twitter:image\" content=\"{$ogImage}\" />\n"
        . $jsonLdTag
        . "    {$headAssets}\n"
        . "  </head>\n  <body>\n    <div id=\"root\">" . (string)$payload['bodyHtml'] . "</div>\n  </body>\n</html>\n";
}

function seoIsEligiblePublicUrl(string $url, array $manifest = []): bool {
    if (!str_starts_with($url, SEO_SITE_ORIGIN . '/')) {
        return false;
    }
    $path = seoNormalizePath(substr($url, strlen(SEO_SITE_ORIGIN)));
    if ($path === '/sitemap.xml' || str_starts_with($path, '/demo/') || str_starts_with($path, '/api/')) {
        return false;
    }
    return !seoIsPrivateOrRecipientPath($path, $manifest, []);
}

function seoSendIndexNowBatch(array $urlList, string $indexNowKey, ?callable $transport = null): array {
    $cleanKey = trim($indexNowKey);
    if ($cleanKey === '' || empty($urlList)) {
        return ['sent' => false, 'attempts' => 0, 'status' => 0, 'urls' => []];
    }

    $payload = json_encode([
        'host' => 'smoochpage.store',
        'key' => $cleanKey,
        'keyLocation' => SEO_SITE_ORIGIN . '/' . rawurlencode($cleanKey) . '.txt',
        'urlList' => array_values($urlList),
    ], JSON_UNESCAPED_SLASHES);

    $attempts = 0;
    $maxAttempts = 3;
    $lastStatus = 0;

    while ($attempts < $maxAttempts) {
        $attempts++;
        if ($transport !== null) {
            $lastStatus = (int)$transport('https://api.indexnow.org/indexnow', $payload);
        } elseif (function_exists('curl_init')) {
            $ch = curl_init('https://api.indexnow.org/indexnow');
            curl_setopt_array($ch, [
                CURLOPT_RETURNTRANSFER => true,
                CURLOPT_POST => true,
                CURLOPT_CONNECTTIMEOUT => 2,
                CURLOPT_TIMEOUT => 3,
                CURLOPT_HTTPHEADER => ['Content-Type: application/json; charset=utf-8'],
                CURLOPT_POSTFIELDS => $payload,
            ]);
            @curl_exec($ch);
            $lastStatus = (int)curl_getinfo($ch, CURLINFO_HTTP_CODE);
            @curl_close($ch);
        } else {
            break;
        }

        if ($lastStatus >= 200 && $lastStatus < 300) {
            return ['sent' => true, 'attempts' => $attempts, 'status' => $lastStatus, 'urls' => array_values($urlList)];
        }
        // Only retry transient failures (network 0, 429, 5xx)
        if ($lastStatus !== 0 && $lastStatus !== 429 && $lastStatus < 500) {
            break;
        }
        if ($attempts < $maxAttempts && $transport === null) {
            usleep(150000 * $attempts);
        }
    }

    return ['sent' => false, 'attempts' => $attempts, 'status' => $lastStatus, 'urls' => array_values($urlList)];
}

/**
 * Invalidate local SEO cache marker and queue IndexNow notification off the critical path.
 *
 * @param string|array|null $changedPublicUrls Eligible public URLs (including moved/removed template URLs)
 */
function seoInvalidateCatalogCache(string|array|null $changedPublicUrls = null, array $cfg = [], ?string $storageDir = null): void {
    $dir = seoStorageDir($storageDir);
    if (!is_dir($dir)) {
        @mkdir($dir, 0755, true);
    }
    $prev = seoReadCacheMarker($dir);
    $nextVersion = ((int)$prev['version']) + 1;
    @file_put_contents(
        $dir . '/seo-cache.json',
        json_encode(['updated_at' => time(), 'version' => $nextVersion], JSON_UNESCAPED_SLASHES)
    );

    $indexNowKey = trim((string)($cfg['indexnow_key'] ?? ''));
    if ($indexNowKey === '') {
        return; // Disabled until owner configures indexnow_key
    }

    $rawUrls = is_array($changedPublicUrls)
        ? $changedPublicUrls
        : ($changedPublicUrls !== null ? [$changedPublicUrls] : []);

    $manifest = seoLoadManifest(__DIR__ . '/../..');
    $eligible = [];
    foreach ($rawUrls as $u) {
        $uStr = trim((string)$u);
        if ($uStr !== '' && seoIsEligiblePublicUrl($uStr, $manifest)) {
            $eligible[] = $uStr;
        }
    }
    if (!empty($eligible)) {
        $eligible[] = SEO_SITE_ORIGIN . '/templates';
    }
    $eligible = array_values(array_unique($eligible));
    if (empty($eligible)) {
        return;
    }

    register_shutdown_function(static function () use ($eligible, $indexNowKey): void {
        if (function_exists('fastcgi_finish_request')) {
            @fastcgi_finish_request();
        }
        seoSendIndexNowBatch($eligible, $indexNowKey);
    });
}
