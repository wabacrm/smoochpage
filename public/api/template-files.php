<?php
declare(strict_types=1);

/**
 * Isolated template runtime file server.
 *
 *   GET /api/template-files.php/<ref>/<path inside package>
 *   <ref> = tpk_<id> for live/retired versions, or ~<signed preview token> for administrator previews.
 *
 * Only files recorded in the package's validated file index are served, from private storage, never executed.
 * HTML documents are delivered with a CSP `sandbox allow-scripts` policy, so package code always runs in an
 * opaque origin without access to SmoochPage cookies, storage, credentials or privileged APIs, and may only
 * load resources from its own package path and host-issued customer media.
 */

require_once __DIR__ . '/lib/config.php';
require_once __DIR__ . '/lib/response.php';
require_once __DIR__ . '/lib/db.php';
require_once __DIR__ . '/lib/template_packages.php';

ini_set('display_errors', '0');

function tplFilesFail(int $status, string $message): never {
    http_response_code($status);
    header('Content-Type: text/plain; charset=utf-8');
    header('X-Content-Type-Options: nosniff');
    header('Cache-Control: no-store');
    header("Content-Security-Policy: sandbox; default-src 'none'");
    echo $message;
    exit;
}

$method = $_SERVER['REQUEST_METHOD'] ?? 'GET';
if ($method === 'OPTIONS') {
    header('Access-Control-Allow-Origin: *');
    header('Access-Control-Allow-Methods: GET, HEAD');
    header('Access-Control-Max-Age: 3600');
    http_response_code(204);
    exit;
}
if ($method !== 'GET' && $method !== 'HEAD') {
    tplFilesFail(405, 'Method not allowed');
}

$pathInfo = (string)($_SERVER['PATH_INFO'] ?? '');
if ($pathInfo === '' && isset($_SERVER['REQUEST_URI'])) {
    $uri = (string)parse_url((string)$_SERVER['REQUEST_URI'], PHP_URL_PATH);
    $marker = '/template-files.php';
    $pos = strpos($uri, $marker);
    $pathInfo = $pos !== false ? substr($uri, $pos + strlen($marker)) : '';
}
$pathInfo = rawurldecode($pathInfo);
if (preg_match('#^/(~[A-Za-z0-9_\-]+\.[A-Za-z0-9_\-]+|tpk_[a-f0-9]{16})/(.+)$#', $pathInfo, $m) !== 1) {
    tplFilesFail(404, 'Not found');
}
[$all, $ref, $path] = $m;

try {
    $pdo = requireDbConnection();
    $pkg = tplResolveRuntimeRef($pdo, $ref);
} catch (Throwable $e) {
    logApiError('template_files_lookup_failed', $e);
    tplFilesFail(503, 'Temporarily unavailable');
}
if ($pkg === null) {
    tplFilesFail(410, 'This template version is not available');
}
try {
    $file = tplStoredFilePath($pkg, $path);
} catch (Throwable $e) {
    logApiError('template_files_storage_failed', $e);
    tplFilesFail(503, 'Temporarily unavailable');
}
if ($file === null) {
    tplFilesFail(404, 'Not found');
}

foreach (tplRuntimeHeaders($ref, $path, $file['meta']) as $name => $value) {
    header($name . ': ' . $value);
}
header('ETag: "' . substr((string)$file['meta']['sha256'], 0, 32) . '"');
if (trim((string)($_SERVER['HTTP_IF_NONE_MATCH'] ?? ''), '" ') === substr((string)$file['meta']['sha256'], 0, 32)) {
    http_response_code(304);
    exit;
}

$size = (int)filesize($file['path']);
$start = 0;
$end = $size - 1;
header('Accept-Ranges: bytes');
$range = (string)($_SERVER['HTTP_RANGE'] ?? '');
if ($range !== '' && preg_match('/^bytes=(\d*)-(\d*)$/', $range, $rm) === 1 && ($rm[1] !== '' || $rm[2] !== '')) {
    if ($rm[1] === '') {
        $start = max(0, $size - (int)$rm[2]);
    } else {
        $start = (int)$rm[1];
        $end = $rm[2] !== '' ? min((int)$rm[2], $size - 1) : $size - 1;
    }
    if ($start > $end || $start >= $size) {
        header('Content-Range: bytes */' . $size);
        tplFilesFail(416, 'Range not satisfiable');
    }
    http_response_code(206);
    header("Content-Range: bytes {$start}-{$end}/{$size}");
}
header('Content-Length: ' . ($end - $start + 1));
if ($method === 'HEAD') {
    exit;
}
$fh = fopen($file['path'], 'rb');
if ($fh === false) {
    tplFilesFail(500, 'Read error');
}
fseek($fh, $start);
$left = $end - $start + 1;
while ($left > 0 && !feof($fh)) {
    $chunk = fread($fh, min(65536, $left));
    if ($chunk === false) break;
    echo $chunk;
    $left -= strlen($chunk);
}
fclose($fh);
