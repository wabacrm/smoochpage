<?php
declare(strict_types=1);

require_once __DIR__ . '/api/lib/db.php';
require_once __DIR__ . '/api/lib/seo.php';

$cfg = function_exists('loadAppConfig') ? loadAppConfig() : [];
$reqUri = (string)($_SERVER['REQUEST_URI'] ?? '/');
$cleanPath = seoNormalizePath($reqUri);

// Official IndexNow key verification endpoint (disabled unless owner configures indexnow_key)
$indexNowKey = trim((string)($cfg['indexnow_key'] ?? ''));
if ($indexNowKey !== '' && $cleanPath === '/' . $indexNowKey . '.txt') {
    header('Content-Type: text/plain; charset=UTF-8');
    header('Cache-Control: public, max-age=300');
    echo $indexNowKey;
    exit;
}

$manifest = seoLoadManifest(__DIR__);
$pdo = seoTryDbConnection();
$catalog = seoLoadCatalogState($pdo, $cfg);
$templates = $catalog['templates'];

$payload = seoResolvePagePayload($reqUri, $manifest, $templates, [
    'catalog_source' => $catalog['source'],
]);

$status = (int)$payload['status'];
if ($status === 301 && !empty($payload['redirect_to'])) {
    http_response_code(301);
    header('Location: ' . (string)$payload['redirect_to'], true, 301);
    header('Cache-Control: public, max-age=300');
    exit;
}

http_response_code($status);
header('Content-Type: text/html; charset=UTF-8');

if ($status === 503) {
    header('Retry-After: 300');
    header('X-Robots-Tag: noindex, nofollow');
    header('Cache-Control: no-cache, no-store, must-revalidate');
} elseif (empty($payload['indexable'])) {
    header('X-Robots-Tag: noindex, nofollow');
    header('Cache-Control: no-cache, no-store, must-revalidate');
} else {
    $etag = '"' . sha1($cleanPath . '|v' . ($catalog['cache_version'] ?? 1) . '|' . ($catalog['cache_updated_at'] ?? 0) . '|' . (string)$payload['title']) . '"';
    header('ETag: ' . $etag);
    header('Cache-Control: public, max-age=' . SEO_CACHE_MAX_AGE_SECONDS . ', must-revalidate');
    if (isset($_SERVER['HTTP_IF_NONE_MATCH']) && trim((string)$_SERVER['HTTP_IF_NONE_MATCH']) === $etag) {
        http_response_code(304);
        exit;
    }
}

echo seoRenderDocument($payload, $manifest);
