<?php
declare(strict_types=1);

require_once __DIR__ . '/api/lib/db.php';
require_once __DIR__ . '/api/lib/seo.php';

$cfg = function_exists('loadAppConfig') ? loadAppConfig() : [];
$manifest = seoLoadManifest(__DIR__);
$pdo = seoTryDbConnection();
$catalog = seoLoadCatalogState($pdo, $cfg);

if (($catalog['source'] ?? 'unavailable') === 'unavailable') {
    http_response_code(503);
    header('Content-Type: text/plain; charset=UTF-8');
    header('Retry-After: 300');
    header('Cache-Control: no-cache, no-store, must-revalidate');
    echo 'Sitemap temporarily unavailable';
    exit;
}

$xml = seoBuildSitemapXml($manifest, $catalog['templates'], $catalog['updated_map'] ?? []);
$etag = '"' . sha1('sitemap|v' . ($catalog['cache_version'] ?? 1) . '|' . $xml) . '"';

header('Content-Type: application/xml; charset=UTF-8');
header('ETag: ' . $etag);
header('Cache-Control: public, max-age=' . SEO_CACHE_MAX_AGE_SECONDS . ', must-revalidate');
if (isset($_SERVER['HTTP_IF_NONE_MATCH']) && trim((string)$_SERVER['HTTP_IF_NONE_MATCH']) === $etag) {
    http_response_code(304);
    exit;
}

echo $xml;
