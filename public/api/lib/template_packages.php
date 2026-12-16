<?php
declare(strict_types=1);

/**
 * SmoochPage Template Package Platform (protocol smoochpage-template/3.0).
 *
 * Responsibilities:
 * - Inspect untrusted ZIP packages without extracting them (structure, paths, sizes, types, magic bytes,
 *   manifest schema, journey graph, journey tests, checksums, asset references, network policy).
 * - Import validated packages into private storage outside any PHP-executable location, as immutable
 *   versions in a fail-closed lifecycle: validated -> approved -> active (-> retired | disabled).
 * - Resolve which stored files may be served by the isolated runtime (api/template-files.php).
 * - Validate customer payloads against the manifest and issue host-managed media references.
 *
 * Packages never control price, MRP, activation, ownership, payments or publishing.
 */

require_once __DIR__ . '/response.php';
require_once __DIR__ . '/json_schema.php';
require_once __DIR__ . '/catalog.php';

const TPL_PROTOCOL = 'smoochpage-template/3.0';
const TPL_SDK_PROTOCOL = '3.0';
const TPL_SCHEMA_FILE = __DIR__ . '/schemas/template-manifest-v3.schema.json';

/** Host hard limits. Manifest values may only tighten these. */
const TPL_LIMITS = [
    'max_zip_bytes' => 60 * 1024 * 1024,
    'max_expanded_bytes' => 150 * 1024 * 1024,
    'max_files' => 500,
    'max_file_bytes' => 60 * 1024 * 1024,
    'max_text_file_bytes' => 8 * 1024 * 1024,
    'max_manifest_bytes' => 512 * 1024,
    'max_path_length' => 180,
    'max_path_depth' => 10,
    'max_compression_ratio' => 250,
    'max_payload_bytes' => 262144,
    'max_media_bytes' => 8 * 1024 * 1024,
    'max_media_items_per_user' => 120,
    'media_retention_days' => 30,
];

const TPL_ROOT_FILES = ['manifest.json', 'PACKAGE-REPORT.md', 'checksums.sha256'];
const TPL_ROOT_DIRS = ['dist', 'media', 'listing', 'preview'];

/** Extension => [mime, kind]. kind drives location rules and magic checks. */
const TPL_FILE_TYPES = [
    'html' => ['text/html; charset=utf-8', 'html'],
    'js' => ['text/javascript; charset=utf-8', 'script'],
    'mjs' => ['text/javascript; charset=utf-8', 'script'],
    'css' => ['text/css; charset=utf-8', 'text'],
    'json' => ['application/json; charset=utf-8', 'text'],
    'txt' => ['text/plain; charset=utf-8', 'text'],
    'md' => ['text/markdown; charset=utf-8', 'text'],
    'vtt' => ['text/vtt; charset=utf-8', 'text'],
    'svg' => ['image/svg+xml', 'svg'],
    'sha256' => ['text/plain; charset=utf-8', 'text'],
    'webp' => ['image/webp', 'image'],
    'png' => ['image/png', 'image'],
    'jpg' => ['image/jpeg', 'image'],
    'jpeg' => ['image/jpeg', 'image'],
    'gif' => ['image/gif', 'image'],
    'avif' => ['image/avif', 'image'],
    'ico' => ['image/x-icon', 'image'],
    'mp3' => ['audio/mpeg', 'audio'],
    'ogg' => ['audio/ogg', 'audio'],
    'm4a' => ['audio/mp4', 'audio'],
    'wav' => ['audio/wav', 'audio'],
    'mp4' => ['video/mp4', 'video'],
    'webm' => ['video/webm', 'video'],
    'woff' => ['font/woff', 'font'],
    'woff2' => ['font/woff2', 'font'],
    'ttf' => ['font/ttf', 'font'],
    'otf' => ['font/otf', 'font'],
    'glb' => ['model/gltf-binary', 'model'],
    'gltf' => ['model/gltf+json', 'text'],
];

/** Kinds allowed per top-level directory. Script-capable kinds (html/script/svg) only inside dist/. */
const TPL_LOCATION_KINDS = [
    'dist' => ['html', 'script', 'text', 'svg', 'image', 'audio', 'video', 'font', 'model'],
    'media' => ['image', 'audio', 'video', 'font', 'model', 'text'],
    'listing' => ['image', 'video', 'text'],
    'preview' => ['image', 'video', 'text'],
];

const TPL_FORBIDDEN_EXTENSIONS = [
    'php', 'php3', 'php4', 'php5', 'php7', 'php8', 'phtml', 'phar', 'phps', 'inc', 'shtml', 'cgi', 'pl', 'py',
    'rb', 'sh', 'bash', 'zsh', 'exe', 'dll', 'so', 'dylib', 'bat', 'cmd', 'com', 'msi', 'jar', 'war', 'jsp',
    'asp', 'aspx', 'htaccess', 'htpasswd', 'ini', 'map', 'wasm', 'swf', 'xhtml', 'xml', 'env', 'pem', 'key',
];

const TPL_STATUSES = ['rejected', 'validated', 'approved', 'active', 'retired', 'disabled'];

/** Hosts that commonly appear in bundled library strings (error-doc links, XML namespaces). Not fetched. */
const TPL_BENIGN_REFERENCE_HOSTS = ['react.dev', 'reactjs.org', 'www.w3.org', 'w3.org', 'fb.me', 'github.com', 'developer.mozilla.org'];

/* ------------------------------------------------------------------------------------------------
 * Configuration and storage
 * ---------------------------------------------------------------------------------------------- */

function tplConfig(): array {
    $cfg = function_exists('loadAppConfig') ? loadAppConfig() : [];
    return [
        'import_enabled' => (bool)($cfg['template_import_enabled'] ?? false),
        'storage_dir' => (string)($cfg['template_storage_dir'] ?? ''),
        'runtime_origin' => rtrim((string)($cfg['template_runtime_origin'] ?? ''), '/'),
        'signing_secret' => (string)($cfg['template_signing_secret'] ?? ''),
        'db_secret_seed' => (string)($cfg['db_pass'] ?? '') . '|' . (string)($cfg['db_name'] ?? '') . '|' . (string)($cfg['razorpay_webhook_secret'] ?? ''),
    ];
}

/**
 * Private package storage. Preference: configured path, then a folder next to (outside) the web root,
 * then api/storage (denied by api/.htaccess). Files are only ever read and streamed, never included.
 */
function tplStorageRoot(): string {
    $cfg = tplConfig();
    $candidates = [];
    if ($cfg['storage_dir'] !== '') {
        $candidates[] = $cfg['storage_dir'];
    }
    $apiDir = dirname(__DIR__);
    $candidates[] = dirname($apiDir, 2) . '/smoochpage-template-store';
    $candidates[] = $apiDir . '/storage/templates';
    foreach ($candidates as $dir) {
        if (is_dir($dir) && is_writable($dir)) {
            return rtrim($dir, '/');
        }
        $parent = dirname($dir);
        if (!is_dir($dir) && is_dir($parent) && is_writable($parent) && @mkdir($dir, 0750, true)) {
            tplWriteStorageGuards($dir);
            return rtrim($dir, '/');
        }
    }
    throw new RuntimeException('Template package storage is not writable');
}

function tplWriteStorageGuards(string $dir): void {
    // Defence in depth in case the storage folder ends up inside a web-served tree.
    @file_put_contents($dir . '/.htaccess', "Require all denied\nOptions -Indexes -ExecCGI\n<IfModule mod_php.c>\nphp_flag engine off\n</IfModule>\nRemoveHandler .php .phtml .phar\nRemoveType .php .phtml .phar\n");
    @file_put_contents($dir . '/index.html', '');
}

function tplSigningSecret(): string {
    $cfg = tplConfig();
    if (strlen($cfg['signing_secret']) >= 32) {
        return $cfg['signing_secret'];
    }
    // Server-only derivation; never exposed. Changing secrets simply invalidates outstanding preview links.
    return hash('sha256', 'smoochpage-template-preview|' . $cfg['db_secret_seed']);
}

/* ------------------------------------------------------------------------------------------------
 * Database
 * ---------------------------------------------------------------------------------------------- */

/** Creates the package platform tables (new tables only; no existing table is altered). */
/**
 * True once the package tables exist. Tables are only ever created by an administrator import
 * (fail-closed flag on), so public, customer and catalogue paths never change the schema.
 */
function tplTablesExist(PDO $pdo): bool {
    static $cache = [];
    $key = spl_object_id($pdo);
    if (!empty($cache[$key])) {
        return true;
    }
    try {
        $pdo->query('SELECT 1 FROM template_packages LIMIT 1');
        return $cache[$key] = true;
    } catch (Throwable $e) {
        return false;
    }
}

function tplEnsureTables(PDO $pdo): void {
    static $done = [];
    $key = spl_object_id($pdo);
    if (isset($done[$key])) {
        return;
    }
    $pdo->exec(
        'CREATE TABLE IF NOT EXISTS template_packages (
            id VARCHAR(40) NOT NULL PRIMARY KEY,
            template_id VARCHAR(100) NOT NULL,
            template_key VARCHAR(24) NOT NULL,
            slug VARCHAR(64) NOT NULL,
            version VARCHAR(40) NOT NULL,
            status VARCHAR(16) NOT NULL,
            sha256 CHAR(64) NOT NULL,
            size_bytes BIGINT NOT NULL DEFAULT 0,
            file_count INT NOT NULL DEFAULT 0,
            storage_key VARCHAR(190) NULL,
            manifest_json MEDIUMTEXT NULL,
            files_json MEDIUMTEXT NULL,
            report_json MEDIUMTEXT NULL,
            product_content_json MEDIUMTEXT NULL,
            uploaded_by VARCHAR(64) NOT NULL,
            approved_by VARCHAR(64) NULL,
            approved_at INT NULL,
            activated_at INT NULL,
            created_at INT NOT NULL,
            updated_at INT NOT NULL,
            UNIQUE (template_id, version)
        )'
    );
    $pdo->exec(
        'CREATE TABLE IF NOT EXISTS template_package_events (
            id VARCHAR(40) NOT NULL PRIMARY KEY,
            package_id VARCHAR(40) NULL,
            template_id VARCHAR(100) NOT NULL,
            action VARCHAR(40) NOT NULL,
            actor_id VARCHAR(64) NOT NULL,
            detail_json TEXT NULL,
            created_at INT NOT NULL
        )'
    );
    $pdo->exec(
        'CREATE TABLE IF NOT EXISTS template_drafts (
            id VARCHAR(40) NOT NULL PRIMARY KEY,
            user_id VARCHAR(64) NOT NULL,
            template_id VARCHAR(100) NOT NULL,
            package_id VARCHAR(40) NOT NULL,
            payload_json MEDIUMTEXT NOT NULL,
            created_at INT NOT NULL,
            updated_at INT NOT NULL,
            UNIQUE (user_id, template_id)
        )'
    );
    $pdo->exec(
        'CREATE TABLE IF NOT EXISTS template_media (
            id VARCHAR(40) NOT NULL PRIMARY KEY,
            user_id VARCHAR(64) NOT NULL,
            template_id VARCHAR(100) NOT NULL,
            url VARCHAR(255) NOT NULL,
            mime VARCHAR(40) NOT NULL,
            bytes INT NOT NULL,
            width INT NULL,
            height INT NULL,
            card_id VARCHAR(16) NULL,
            created_at INT NOT NULL,
            deleted_at INT NULL,
            UNIQUE (url)
        )'
    );
    $done[$key] = true;
}

function tplNewId(string $prefix): string {
    return $prefix . '_' . bin2hex(random_bytes(8));
}

function tplRecordEvent(PDO $pdo, ?string $packageId, string $templateId, string $action, string $actorId, array $detail = []): void {
    try {
        $pdo->prepare(
            'INSERT INTO template_package_events (id, package_id, template_id, action, actor_id, detail_json, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)'
        )->execute([
            tplNewId('tpe'),
            $packageId,
            mb_substr($templateId, 0, 100),
            mb_substr($action, 0, 40),
            mb_substr($actorId, 0, 64),
            $detail ? json_encode($detail, JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE) : null,
            time(),
        ]);
    } catch (Throwable $e) {
        logApiError('template_event_failed', $e, ['action' => $action]);
    }
    if (function_exists('recordAdminAuditLog') && $actorId !== 'system') {
        recordAdminAuditLog($pdo, $actorId, 'template_package_' . $action, 'template_package', (string)($packageId ?? $templateId), $detail);
    }
}

function tplGetPackage(PDO $pdo, string $packageId): ?array {
    if (!tplTablesExist($pdo)) return null;
    $stmt = $pdo->prepare('SELECT * FROM template_packages WHERE id = ? LIMIT 1');
    $stmt->execute([$packageId]);
    $row = $stmt->fetch(PDO::FETCH_ASSOC);
    return $row ?: null;
}

function tplActivePackageForTemplate(PDO $pdo, string $templateIdOrSlugOrKey): ?array {
    if (!tplTablesExist($pdo)) return null;
    $stmt = $pdo->prepare(
        "SELECT * FROM template_packages WHERE status = 'active' AND (template_id = ? OR slug = ? OR template_key = ?) ORDER BY activated_at DESC LIMIT 1"
    );
    $stmt->execute([$templateIdOrSlugOrKey, $templateIdOrSlugOrKey, $templateIdOrSlugOrKey]);
    $row = $stmt->fetch(PDO::FETCH_ASSOC);
    return $row ?: null;
}

/* ------------------------------------------------------------------------------------------------
 * Small helpers
 * ---------------------------------------------------------------------------------------------- */

function tplExt(string $path): string {
    $base = basename($path);
    $dot = strrpos($base, '.');
    return $dot === false ? '' : strtolower(substr($base, $dot + 1));
}

/** Returns null when the archive path is safe, otherwise the reason. */
function tplPathProblem(string $path): ?string {
    if ($path === '' || strlen($path) > TPL_LIMITS['max_path_length']) return 'path is empty or too long';
    if (str_contains($path, "\0") || str_contains($path, '\\') || str_contains($path, ':')) return 'path contains a forbidden character';
    if ($path[0] === '/' || str_contains($path, '//')) return 'absolute or malformed path';
    if (preg_match('#^[A-Za-z0-9._\-/@]+$#', $path) !== 1) return 'path contains characters outside A-Z a-z 0-9 . _ - / @';
    $segments = explode('/', rtrim($path, '/'));
    if (count($segments) > TPL_LIMITS['max_path_depth']) return 'path is nested too deeply';
    foreach ($segments as $seg) {
        if ($seg === '' || $seg === '.' || $seg === '..') return 'path traversal segment';
        if ($seg[0] === '.') return 'hidden files and dot-segments are not allowed';
    }
    return null;
}

function tplSemverCompare(string $a, string $b): int {
    $pa = array_map('intval', explode('.', $a));
    $pb = array_map('intval', explode('.', $b));
    for ($i = 0; $i < 3; $i++) {
        $d = ($pa[$i] ?? 0) <=> ($pb[$i] ?? 0);
        if ($d !== 0) return $d;
    }
    return 0;
}

function tplMagicOk(string $kind, string $ext, string $head): bool {
    $h = $head;
    switch ($ext) {
        case 'png': return str_starts_with($h, "\x89PNG\r\n\x1a\n");
        case 'jpg':
        case 'jpeg': return str_starts_with($h, "\xFF\xD8\xFF");
        case 'gif': return str_starts_with($h, 'GIF87a') || str_starts_with($h, 'GIF89a');
        case 'webp': return str_starts_with($h, 'RIFF') && substr($h, 8, 4) === 'WEBP';
        case 'avif': return substr($h, 4, 4) === 'ftyp';
        case 'ico': return str_starts_with($h, "\x00\x00\x01\x00");
        case 'mp4':
        case 'm4a': return substr($h, 4, 4) === 'ftyp';
        case 'webm': return str_starts_with($h, "\x1A\x45\xDF\xA3");
        case 'mp3': return str_starts_with($h, 'ID3') || (strlen($h) > 1 && ord($h[0]) === 0xFF && (ord($h[1]) & 0xE0) === 0xE0);
        case 'ogg': return str_starts_with($h, 'OggS');
        case 'wav': return str_starts_with($h, 'RIFF') && substr($h, 8, 4) === 'WAVE';
        case 'woff': return str_starts_with($h, 'wOFF');
        case 'woff2': return str_starts_with($h, 'wOF2');
        case 'ttf': return str_starts_with($h, "\x00\x01\x00\x00") || str_starts_with($h, 'true');
        case 'otf': return str_starts_with($h, 'OTTO');
        case 'glb': return str_starts_with($h, 'glTF');
    }
    return true;
}

/** Reads the duration (seconds) from an MP4 'moov/mvhd' box. Returns null when not found. */
function tplMp4Duration(string $bytes): ?float {
    $find = static function (string $data, string $type, int $start, int $end) {
        $pos = $start;
        while ($pos + 8 <= $end) {
            $size = unpack('N', substr($data, $pos, 4))[1];
            $boxType = substr($data, $pos + 4, 4);
            $header = 8;
            if ($size === 1) {
                if ($pos + 16 > $end) return null;
                $hi = unpack('N', substr($data, $pos + 8, 4))[1];
                $lo = unpack('N', substr($data, $pos + 12, 4))[1];
                $size = $hi * 4294967296 + $lo;
                $header = 16;
            } elseif ($size === 0) {
                $size = $end - $pos;
            }
            if ($size < $header) return null;
            if ($boxType === $type) return [$pos + $header, min($end, $pos + $size)];
            $pos += $size;
        }
        return null;
    };
    $len = strlen($bytes);
    $moov = $find($bytes, 'moov', 0, $len);
    if (!$moov) return null;
    $mvhd = $find($bytes, 'mvhd', $moov[0], $moov[1]);
    if (!$mvhd) return null;
    $p = $mvhd[0];
    $version = ord($bytes[$p]);
    if ($version === 1) {
        $timescale = unpack('N', substr($bytes, $p + 20, 4))[1];
        $hi = unpack('N', substr($bytes, $p + 24, 4))[1];
        $lo = unpack('N', substr($bytes, $p + 28, 4))[1];
        $duration = $hi * 4294967296 + $lo;
    } else {
        $timescale = unpack('N', substr($bytes, $p + 12, 4))[1];
        $duration = unpack('N', substr($bytes, $p + 16, 4))[1];
    }
    return $timescale > 0 ? $duration / $timescale : null;
}

/* ------------------------------------------------------------------------------------------------
 * Journey graph evaluation (mirrors the package's own semantics)
 * ---------------------------------------------------------------------------------------------- */

function tplEvaluateCondition(mixed $cond, array $payload): bool {
    if ($cond === null) return true;
    $c = is_object($cond) ? json_decode((string)json_encode($cond), true) : $cond;
    if (!is_array($c)) return true;
    if (isset($c['all'])) {
        foreach ((array)$c['all'] as $sub) if (!tplEvaluateCondition($sub, $payload)) return false;
        return true;
    }
    if (isset($c['any'])) {
        foreach ((array)$c['any'] as $sub) if (tplEvaluateCondition($sub, $payload)) return true;
        return false;
    }
    if (isset($c['not'])) return !tplEvaluateCondition($c['not'], $payload);
    $v = $payload[(string)($c['field'] ?? '')] ?? null;
    $empty = $v === null || $v === '' || (is_array($v) && count($v) === 0);
    $target = $c['value'] ?? null;
    return match ((string)($c['op'] ?? '')) {
        'equals' => $v === $target,
        'notEquals' => $v !== $target,
        'isEmpty' => $empty,
        'isNotEmpty' => !$empty,
        'contains' => is_array($v) ? in_array($target, $v, true) : (is_string($v) && is_string($target) && str_contains($v, $target)),
        'greaterThan' => is_numeric($v) && is_numeric($target) && $v > $target,
        'lessThan' => is_numeric($v) && is_numeric($target) && $v < $target,
        'in' => is_array($target) && in_array($v, $target, true),
        'notIn' => is_array($target) && !in_array($v, $target, true),
        default => false,
    };
}

/** @param array<int, array> $nodes  @return string[] visited ids */
function tplWalkGraph(array $nodes, string $startId, array $payload): array {
    $byId = [];
    foreach ($nodes as $n) $byId[(string)$n['id']] = $n;
    $path = [];
    $cur = $startId;
    while ($cur !== null && isset($byId[$cur]) && count($path) <= count($nodes)) {
        $path[] = $cur;
        $next = $byId[$cur]['next'] ?? [];
        usort($next, static fn($a, $b) => ((int)($a['priority'] ?? 0)) <=> ((int)($b['priority'] ?? 0)));
        $cur = null;
        foreach ($next as $t) {
            if (tplEvaluateCondition($t['when'] ?? null, $payload)) { $cur = (string)$t['to']; break; }
        }
    }
    return $path;
}

/** Structural graph checks: targets exist, all nodes reachable, dead ends only at allowed terminals. */
function tplCheckGraph(array $nodes, string $startId, ?string $completionId, string $label, array &$errors): array {
    $ids = [];
    foreach ($nodes as $n) {
        $id = (string)($n['id'] ?? '');
        if (isset($ids[$id])) $errors[] = "{$label}: duplicate id '{$id}'";
        $ids[$id] = true;
    }
    if (!isset($ids[$startId])) $errors[] = "{$label}: start '{$startId}' does not exist";
    if ($completionId !== null && !isset($ids[$completionId])) $errors[] = "{$label}: completion '{$completionId}' does not exist";
    $edges = [];
    $adj = [];
    foreach ($nodes as $n) {
        $id = (string)$n['id'];
        $adj[$id] = [];
        foreach (($n['next'] ?? []) as $t) {
            $to = (string)($t['to'] ?? '');
            if (!isset($ids[$to])) $errors[] = "{$label}: '{$id}' points to missing '{$to}'";
            $adj[$id][] = $to;
            $edges["{$id}>{$to}"] = true;
        }
        if (empty($n['next']) && $completionId !== null && $id !== $completionId) {
            $errors[] = "{$label}: '{$id}' is a dead end";
        }
    }
    $seen = [$startId => true];
    $queue = [$startId];
    while ($queue) {
        $cur = array_shift($queue);
        foreach ($adj[$cur] ?? [] as $to) {
            if (!isset($seen[$to])) { $seen[$to] = true; $queue[] = $to; }
        }
    }
    foreach (array_keys($ids) as $id) {
        if (!isset($seen[$id])) $errors[] = "{$label}: '{$id}' is unreachable";
    }
    $terminals = array_filter($nodes, static fn($n) => empty($n['next']));
    if (count($terminals) === 0) $errors[] = "{$label}: no terminal node";
    return array_keys($edges);
}

/* ------------------------------------------------------------------------------------------------
 * Package inspection (no extraction)
 * ---------------------------------------------------------------------------------------------- */

/**
 * Inspects an untrusted ZIP. Never extracts; reads bounded entries by index.
 *
 * @return array{ok: bool, errors: string[], warnings: string[], checks: array<string, string>,
 *               files: array<string, array>, manifest: ?array, product_content: ?array, sha256: string, size: int}
 */
function tplInspectZip(string $zipPath, array $limits = TPL_LIMITS): array {
    $errors = [];
    $warnings = [];
    $checks = [];
    $files = [];
    $result = static function () use (&$errors, &$warnings, &$checks, &$files, $zipPath, &$manifest, &$productContent) {
        return [
            'ok' => $errors === [],
            'errors' => array_values(array_unique($errors)),
            'warnings' => array_values(array_unique($warnings)),
            'checks' => $checks,
            'files' => $files,
            'manifest' => $manifest ?? null,
            'product_content' => $productContent ?? null,
            'sha256' => is_file($zipPath) ? (string)hash_file('sha256', $zipPath) : '',
            'size' => is_file($zipPath) ? (int)filesize($zipPath) : 0,
        ];
    };
    $manifest = null;
    $productContent = null;

    // 1. Archive container
    $size = is_file($zipPath) ? (int)filesize($zipPath) : 0;
    if ($size <= 0) {
        $errors[] = 'Upload is empty';
        $checks['archive'] = 'FAIL';
        return $result();
    }
    if ($size > $limits['max_zip_bytes']) {
        $errors[] = 'ZIP exceeds the ' . (int)($limits['max_zip_bytes'] / 1048576) . ' MB upload limit';
        $checks['archive'] = 'FAIL';
        return $result();
    }
    $fh = fopen($zipPath, 'rb');
    $sig = $fh ? (string)fread($fh, 4) : '';
    if ($fh) fclose($fh);
    if ($sig !== "PK\x03\x04") {
        $errors[] = 'File is not a ZIP archive';
        $checks['archive'] = 'FAIL';
        return $result();
    }
    $zip = new ZipArchive();
    if ($zip->open($zipPath, ZipArchive::RDONLY) !== true) {
        $errors[] = 'ZIP archive could not be opened';
        $checks['archive'] = 'FAIL';
        return $result();
    }
    $checks['archive'] = 'PASS';

    // 2. Entries: paths, duplicates, symlinks, encryption, sizes, ratios, file types
    $total = 0;
    $lowerSeen = [];
    $entryErrors = 0;
    if ($zip->numFiles > $limits['max_files']) {
        $errors[] = "Archive has {$zip->numFiles} entries (limit {$limits['max_files']})";
    }
    for ($i = 0; $i < $zip->numFiles && $i < $limits['max_files'] + 1; $i++) {
        $st = $zip->statIndex($i, ZipArchive::FL_UNCHANGED);
        if ($st === false) { $errors[] = "Unreadable entry #{$i}"; $entryErrors++; continue; }
        $name = (string)$st['name'];
        $isDir = str_ends_with($name, '/');
        $problem = tplPathProblem($name);
        if ($problem !== null) { $errors[] = "Unsafe path '" . substr($name, 0, 120) . "': {$problem}"; $entryErrors++; continue; }
        $lower = strtolower(rtrim($name, '/'));
        if (isset($lowerSeen[$lower])) { $errors[] = "Duplicate path '{$name}'"; $entryErrors++; continue; }
        $lowerSeen[$lower] = true;

        $opsys = 0; $attr = 0;
        if ($zip->getExternalAttributesIndex($i, $opsys, $attr, ZipArchive::FL_UNCHANGED) && $opsys === ZipArchive::OPSYS_UNIX) {
            $mode = ($attr >> 16) & 0xF000;
            if ($mode === 0xA000) { $errors[] = "Symbolic link not allowed: '{$name}'"; $entryErrors++; continue; }
            if (!$isDir && $mode !== 0 && $mode !== 0x8000) { $errors[] = "Special file not allowed: '{$name}'"; $entryErrors++; continue; }
        }
        if (($st['encryption_method'] ?? 0) !== 0) { $errors[] = "Encrypted entry not allowed: '{$name}'"; $entryErrors++; continue; }
        $method = (int)($st['comp_method'] ?? 0);
        if (!in_array($method, [ZipArchive::CM_STORE, ZipArchive::CM_DEFLATE], true)) { $errors[] = "Unsupported compression for '{$name}'"; $entryErrors++; continue; }
        if ($isDir) continue;

        $top = explode('/', $name)[0];
        $isRootFile = !str_contains($name, '/');
        if ($isRootFile && !in_array($name, TPL_ROOT_FILES, true)) { $errors[] = "Unexpected top-level file '{$name}'"; $entryErrors++; continue; }
        if (!$isRootFile && !in_array($top, TPL_ROOT_DIRS, true)) { $errors[] = "Unexpected top-level folder '{$top}/'"; $entryErrors++; continue; }

        $ext = tplExt($name);
        if (in_array($ext, TPL_FORBIDDEN_EXTENSIONS, true)) { $errors[] = "Executable or server-side file type not allowed: '{$name}'"; $entryErrors++; continue; }
        if (!isset(TPL_FILE_TYPES[$ext])) { $errors[] = "File type '.{$ext}' is not allowed: '{$name}'"; $entryErrors++; continue; }
        [$mime, $kind] = TPL_FILE_TYPES[$ext];
        if (!$isRootFile && !in_array($kind, TPL_LOCATION_KINDS[$top], true)) {
            $errors[] = "'{$name}': {$kind} files are not allowed in {$top}/ (script-capable files may only live in dist/)";
            $entryErrors++;
            continue;
        }
        $usize = (int)$st['size'];
        $csize = (int)$st['comp_size'];
        if ($usize > $limits['max_file_bytes']) { $errors[] = "'{$name}' exceeds the per-file size limit"; $entryErrors++; continue; }
        if (in_array($kind, ['html', 'script', 'text', 'svg'], true) && $usize > $limits['max_text_file_bytes']) { $errors[] = "'{$name}' text file too large"; $entryErrors++; continue; }
        if ($usize > 1048576 && $csize > 0 && $usize / $csize > $limits['max_compression_ratio']) { $errors[] = "'{$name}' has a suspicious compression ratio (possible ZIP bomb)"; $entryErrors++; continue; }
        $total += $usize;
        $files[$name] = ['index' => $i, 'size' => $usize, 'mime' => $mime, 'kind' => $kind, 'ext' => $ext, 'crc' => (int)$st['crc']];
    }
    if ($total > $limits['max_expanded_bytes']) {
        $errors[] = 'Expanded size exceeds the ' . (int)($limits['max_expanded_bytes'] / 1048576) . ' MB limit (possible ZIP bomb)';
    }
    $checks['structure_and_paths'] = $entryErrors === 0 && $zip->numFiles <= $limits['max_files'] ? 'PASS' : 'FAIL';
    if ($errors) {
        $zip->close();
        return $result();
    }

    // Bounded reader: refuses to read beyond the declared size (defends against lying headers).
    $read = static function (string $path) use ($zip, &$files): ?string {
        if (!isset($files[$path])) return null;
        $stream = $zip->getStreamIndex($files[$path]['index'], ZipArchive::FL_UNCHANGED);
        if (!$stream) return null;
        $limit = $files[$path]['size'];
        $buf = '';
        while (!feof($stream)) {
            $chunk = fread($stream, 65536);
            if ($chunk === false) break;
            $buf .= $chunk;
            if (strlen($buf) > $limit) { fclose($stream); return null; }
        }
        fclose($stream);
        if (strlen($buf) !== $limit) return null;
        if ((crc32($buf) & 0xFFFFFFFF) !== ($files[$path]['crc'] & 0xFFFFFFFF)) return null;
        return $buf;
    };

    // 3. Content: magic bytes, UTF-8, no PHP open tags, hashes
    $contentErrors = 0;
    foreach ($files as $path => $meta) {
        $data = $read($path);
        if ($data === null) { $errors[] = "'{$path}' could not be read or its size/CRC does not match the archive header"; $contentErrors++; continue; }
        $files[$path]['sha256'] = hash('sha256', $data);
        if (preg_match('/<\?(php|=)/i', $data) === 1 && in_array($meta['kind'], ['html', 'script', 'text', 'svg'], true)) {
            $errors[] = "'{$path}' contains a PHP open tag"; $contentErrors++;
        }
        if (in_array($meta['kind'], ['html', 'script', 'text', 'svg'], true)) {
            if (!mb_check_encoding($data, 'UTF-8')) { $errors[] = "'{$path}' is not valid UTF-8 text"; $contentErrors++; }
        } elseif (!tplMagicOk($meta['kind'], $meta['ext'], substr($data, 0, 16))) {
            $errors[] = "'{$path}' content does not match its .{$meta['ext']} extension"; $contentErrors++;
        }
    }
    $checks['content_types'] = $contentErrors === 0 ? 'PASS' : 'FAIL';

    // 4. Checksums
    $sumErrors = 0;
    $sumText = $read('checksums.sha256');
    if ($sumText === null) {
        $errors[] = 'checksums.sha256 is missing'; $sumErrors++;
    } else {
        $listed = [];
        foreach (preg_split('/\r?\n/', trim($sumText)) as $line) {
            if ($line === '') continue;
            if (preg_match('/^([a-f0-9]{64})\s+\*?(.+)$/', trim($line), $m) !== 1) { $errors[] = 'Malformed line in checksums.sha256'; $sumErrors++; continue; }
            $p = ltrim($m[2], './');
            $listed[$p] = $m[1];
        }
        foreach ($files as $path => $meta) {
            if ($path === 'checksums.sha256') continue;
            if (!isset($listed[$path])) { $errors[] = "'{$path}' is not listed in checksums.sha256"; $sumErrors++; }
            elseif (!hash_equals($listed[$path], (string)($meta['sha256'] ?? ''))) { $errors[] = "Checksum mismatch for '{$path}'"; $sumErrors++; }
        }
        foreach (array_keys($listed) as $p) {
            if (!isset($files[$p])) { $errors[] = "checksums.sha256 lists a missing file '{$p}'"; $sumErrors++; }
        }
    }
    $checks['checksums'] = $sumErrors === 0 ? 'PASS' : 'FAIL';

    // 5. Manifest schema
    $manifestText = $read('manifest.json');
    if ($manifestText === null || strlen($manifestText) > $limits['max_manifest_bytes']) {
        $errors[] = 'manifest.json is missing or too large';
        $checks['manifest_schema'] = 'FAIL';
        $zip->close();
        return $result();
    }
    $manifestObj = json_decode($manifestText, false, 64);
    if (!is_object($manifestObj)) {
        $errors[] = 'manifest.json is not a JSON object';
        $checks['manifest_schema'] = 'FAIL';
        $zip->close();
        return $result();
    }
    $schema = json_decode((string)file_get_contents(TPL_SCHEMA_FILE), false);
    $schemaErrors = (new JsonSchemaValidator($schema))->validate($manifestObj);
    foreach ($schemaErrors as $se) $errors[] = 'Manifest schema: ' . $se;
    $checks['manifest_schema'] = $schemaErrors === [] ? 'PASS' : 'FAIL';
    $manifest = json_decode($manifestText, true, 64);
    if ($schemaErrors) {
        $zip->close();
        return $result();
    }

    // 6. Commerce fields must never come from a package
    $commerceHits = [];
    $scan = static function ($node, string $path) use (&$scan, &$commerceHits): void {
        if (!is_array($node)) return;
        foreach ($node as $k => $v) {
            if (is_string($k) && preg_match('/^(price|price_inr|mrp|mrp_inr|discount|discount_pct|is_active|active|coupon|subscription)$/i', $k)) {
                $commerceHits[] = $path . '.' . $k;
            }
            $scan($v, $path . '.' . $k);
        }
    };
    $scan($manifest, '$');
    foreach ($commerceHits as $hit) $errors[] = "Manifest must not set commerce/activation fields ({$hit})";
    $checks['no_commerce_fields'] = $commerceHits === [] ? 'PASS' : 'FAIL';

    // 7. Identity
    $tpl = $manifest['template'];
    $templateKey = normalizeTemplateKey((string)$tpl['id']);
    $idErrors = 0;
    if ($tpl['id'] !== $tpl['slug']) { $warnings[] = 'template.id and template.slug differ; the slug is used for the product URL'; }
    if (strlen($templateKey) < 3 || strlen($templateKey) > 24) { $errors[] = "Template key '{$templateKey}' must be 3-24 characters after normalisation"; $idErrors++; }
    if (isReservedTemplateKey($templateKey) || isReservedTemplateKey((string)$tpl['slug'])) { $errors[] = 'Template id/slug collides with a reserved SmoochPage route'; $idErrors++; }
    foreach (getCanonicalTemplateCatalogDefaults() as $def) {
        if ($def['template_key'] === $templateKey || $def['slug'] === $tpl['slug']) { $errors[] = 'Template id/slug collides with a built-in SmoochPage template'; $idErrors++; break; }
    }
    if (in_array($templateKey, ALLOWED_CARD_TEMPLATE_KEYS_FOR_PACKAGES_RESERVED, true)) { $errors[] = 'Template key collides with a built-in card template key'; $idErrors++; }
    $checks['identity'] = $idErrors === 0 ? 'PASS' : 'FAIL';

    // 8. Runtime + entrypoint
    $rtErrors = 0;
    if (($manifest['runtime']['sdkProtocol'] ?? '') !== TPL_SDK_PROTOCOL) { $errors[] = 'Unsupported SDK protocol'; $rtErrors++; }
    $entry = (string)$manifest['entrypoint'];
    if (!str_starts_with($entry, 'dist/') || tplExt($entry) !== 'html' || !isset($files[$entry])) { $errors[] = "Entrypoint '{$entry}' must be an existing dist/*.html file"; $rtErrors++; }
    $checks['entrypoint'] = $rtErrors === 0 ? 'PASS' : 'FAIL';

    // 9. Asset references
    $refErrors = 0;
    $need = static function (string $p, string $what) use (&$files, &$errors, &$refErrors): bool {
        if (!isset($files[$p])) { $errors[] = "{$what} '{$p}' is missing from the archive"; $refErrors++; return false; }
        return true;
    };
    $sf = $manifest['storefront'];
    $imageChecks = [['thumbnail', $sf['thumbnail']]];
    foreach ($sf['gallery'] as $gi => $g) $imageChecks[] = ['gallery #' . ($gi + 1), $g];
    foreach ($imageChecks as [$what, $img]) {
        if (!$need((string)$img['path'], $what)) continue;
        $bytes = $read((string)$img['path']);
        $info = $bytes !== null ? @getimagesizefromstring($bytes) : false;
        if (!$info) { $errors[] = "{$what} is not a readable image"; $refErrors++; continue; }
        if ((int)$info[0] !== (int)$img['width'] || (int)$info[1] !== (int)$img['height']) {
            $errors[] = "{$what} is {$info[0]}x{$info[1]} but the manifest declares {$img['width']}x{$img['height']}"; $refErrors++;
        }
    }
    $thumbRatio = $sf['thumbnail']['width'] / max(1, $sf['thumbnail']['height']);
    if (abs($thumbRatio - 5 / 3) > 0.04) { $errors[] = 'Thumbnail must use the 5:3 product-card ratio (e.g. 1500x900)'; $refErrors++; }
    foreach ($sf['gallery'] as $gi => $g) {
        if (abs(($g['width'] / max(1, $g['height'])) - 0.6) > 0.03) $warnings[] = 'Gallery #' . ($gi + 1) . ' is not 9:15; it will be letterboxed in the phone frame';
    }
    $demo = $sf['demoVideo'];
    if ($need((string)$demo['path'], 'Demo video') && $need((string)$demo['poster'], 'Demo poster')) {
        $mp4 = $read((string)$demo['path']);
        $dur = $mp4 !== null ? tplMp4Duration($mp4) : null;
        if ($dur === null) { $errors[] = 'Demo video is not a readable MP4 (no moov/mvhd box)'; $refErrors++; }
        elseif (abs($dur - (float)$demo['durationSeconds']) > 0.75) { $errors[] = sprintf('Demo video is %.1fs but the manifest declares %.1fs', $dur, $demo['durationSeconds']); $refErrors++; }
        elseif ($dur < 8 || $dur > 120) { $errors[] = 'Demo video must be 8-120 seconds'; $refErrors++; }
        $posterInfo = ($pb = $read((string)$demo['poster'])) !== null ? @getimagesizefromstring($pb) : false;
        if (!$posterInfo) { $errors[] = 'Demo poster is not a readable image'; $refErrors++; }
    }
    foreach (['demoPayload', 'capturePlan', 'journeyTests'] as $k) $need((string)$manifest['preview'][$k], "preview.{$k}");
    foreach ($manifest['preview']['qaEvidence'] as $q) $need((string)$q, 'QA evidence');
    if (isset($files['listing/product-content.json'])) {
        $pc = json_decode((string)$read('listing/product-content.json'), true);
        if (!is_array($pc)) { $errors[] = 'listing/product-content.json is not valid JSON'; $refErrors++; }
        else $productContent = $pc;
    }
    foreach ($manifest['media'] as $m) {
        if (!empty($m['packagePath'])) $need((string)$m['packagePath'], "media '{$m['id']}'");
    }
    $checks['asset_references'] = $refErrors === 0 ? 'PASS' : 'FAIL';

    // 10. Journey graph + fields
    $jErrors = [];
    $builder = $manifest['journey']['builder'];
    $recipient = $manifest['journey']['recipient'];
    $builderEdges = tplCheckGraph($builder['screens'], (string)$builder['startScreenId'], (string)$builder['completionScreenId'], 'builder', $jErrors);
    $recipientEdges = tplCheckGraph($recipient['scenes'], (string)$recipient['startSceneId'], null, 'recipient', $jErrors);
    $fieldNames = [];
    foreach ($manifest['fields'] as $f) {
        $fieldNames[(string)$f['name']] = true;
        foreach (($f['repeatableFields'] ?? []) as $rf) $fieldNames[(string)$rf['name']] = true;
    }
    foreach ($builder['screens'] as $s) foreach ($s['fieldNames'] as $fn) if (!isset($fieldNames[$fn])) $jErrors[] = "builder screen '{$s['id']}' references unknown field '{$fn}'";
    foreach ($recipient['scenes'] as $s) foreach (($s['fieldBindings'] ?? []) as $fn) if (!isset($fieldNames[$fn])) $jErrors[] = "scene '{$s['id']}' binds unknown field '{$fn}'";
    foreach ($jErrors as $je) $errors[] = 'Journey: ' . $je;
    $checks['journey_graph'] = $jErrors === [] ? 'PASS' : 'FAIL';

    // 11. Journey tests: re-run every declared case against the declared graphs; require full edge coverage.
    $jtErrors = [];
    $jt = json_decode((string)$read((string)$manifest['preview']['journeyTests']), true);
    $coveredB = [];
    $coveredR = [];
    if (!is_array($jt) || !isset($jt['cases']) || !is_array($jt['cases']) || count($jt['cases']) === 0) {
        $jtErrors[] = 'journey-tests.json has no cases';
    } else {
        foreach ($jt['cases'] as $case) {
            $payload = is_array($case['payload'] ?? null) ? $case['payload'] : [];
            $bp = tplWalkGraph($builder['screens'], (string)$builder['startScreenId'], $payload);
            $rp = tplWalkGraph($recipient['scenes'], (string)$recipient['startSceneId'], $payload);
            $cid = (string)($case['id'] ?? '?');
            if (isset($case['expectedBuilderPath']) && $bp !== $case['expectedBuilderPath']) $jtErrors[] = "case '{$cid}' builder path " . implode('>', $bp) . ' differs from expected';
            if (isset($case['expectedRecipientPath']) && $rp !== $case['expectedRecipientPath']) $jtErrors[] = "case '{$cid}' recipient path " . implode('>', $rp) . ' differs from expected';
            for ($i = 1; $i < count($bp); $i++) $coveredB[$bp[$i - 1] . '>' . $bp[$i]] = true;
            for ($i = 1; $i < count($rp); $i++) $coveredR[$rp[$i - 1] . '>' . $rp[$i]] = true;
        }
        foreach ($builderEdges as $e) if (!isset($coveredB[$e])) $jtErrors[] = "builder transition {$e} is not covered by any journey test";
        foreach ($recipientEdges as $e) if (!isset($coveredR[$e])) $jtErrors[] = "recipient transition {$e} is not covered by any journey test";
    }
    foreach ($jtErrors as $je) $errors[] = 'Journey tests: ' . $je;
    $checks['journey_tests'] = $jtErrors === [] ? 'PASS' : 'FAIL';

    // 12. Audio contract
    $aErrors = [];
    $audio = $manifest['audio'];
    $licenseIds = array_column($manifest['assetLicenses'], 'id');
    $sceneIds = array_column($recipient['scenes'], 'id');
    $trackIds = [];
    if (!empty($audio['enabled'])) {
        if (($audio['unlockPolicy'] ?? '') !== 'explicit-user-gesture') $aErrors[] = 'audio must unlock only after an explicit user gesture';
        if (empty($audio['startMusicAfterGesture'])) $aErrors[] = 'music must start only after a gesture';
        if (empty($audio['controls']['visible']) || empty($audio['controls']['musicToggle']) || empty($audio['controls']['sfxToggle'])) $aErrors[] = 'separate visible music and sound-effect controls are required';
        foreach (array_merge($audio['musicTracks'], $audio['soundEffects'], $audio['narration'] ?? []) as $t) {
            $p = (string)$t['path'];
            if (!isset($files[$p])) { $aErrors[] = "audio file '{$p}' is missing"; continue; }
            if (!str_starts_with($p, 'media/audio/')) $aErrors[] = "audio file '{$p}' must live under media/audio/";
            if ($files[$p]['kind'] !== 'audio') $aErrors[] = "'{$p}' is not an audio file";
            if (isset($t['format']) && tplExt($p) !== $t['format']) $aErrors[] = "'{$p}' extension does not match format '{$t['format']}'";
            if (isset($t['licenseRef']) && !in_array($t['licenseRef'], $licenseIds, true)) $aErrors[] = "'{$p}' references unknown license '{$t['licenseRef']}'";
            foreach (($t['sceneIds'] ?? []) as $sid) if (!in_array($sid, $sceneIds, true)) $aErrors[] = "'{$p}' references unknown scene '{$sid}'";
        }
        $trackIds = array_column($audio['musicTracks'], 'id');
        foreach ($audio['sceneAudio'] as $sa) {
            if (!in_array($sa['sceneId'], $sceneIds, true)) $aErrors[] = "sceneAudio references unknown scene '{$sa['sceneId']}'";
            if (isset($sa['musicTrackId']) && !in_array($sa['musicTrackId'], $trackIds, true)) $aErrors[] = "sceneAudio references unknown track '{$sa['musicTrackId']}'";
        }
    }
    foreach ($aErrors as $ae) $errors[] = 'Audio: ' . $ae;
    $checks['audio_contract'] = $aErrors === [] ? 'PASS' : 'FAIL';

    // 13. Network/dependency policy (static). Runtime CSP is the real enforcement.
    $nErrors = 0;
    $externalHosts = [];
    $inlineScripts = 0;
    foreach ($files as $path => $meta) {
        if (!str_starts_with($path, 'dist/') || !in_array($meta['kind'], ['html', 'script', 'text', 'svg'], true)) continue;
        $text = (string)$read($path);
        if ($meta['kind'] === 'html') {
            if (preg_match_all('#<(script|link|img|iframe|frame|source|audio|video|embed|object|track|image)\b[^>]*\b(src|href|data|poster|srcset)\s*=\s*["\']?\s*(https?:)?//#i', $text, $mm)) {
                $errors[] = "'{$path}' loads resources from an external host"; $nErrors++;
            }
            if (preg_match('#<base\b#i', $text)) { $errors[] = "'{$path}' must not use a <base> element"; $nErrors++; }
            if (preg_match('#<meta[^>]+http-equiv\s*=\s*["\']?refresh#i', $text)) { $errors[] = "'{$path}' must not use meta refresh"; $nErrors++; }
            if (preg_match_all('#<script\b(?![^>]*\bsrc=)[^>]*>\s*\S#i', $text, $im)) $inlineScripts += count($im[0]);
        }
        if ($meta['ext'] === 'css' && preg_match('#(@import|url\()\s*["\']?\s*(https?:)?//#i', $text)) {
            $errors[] = "'{$path}' imports CSS or assets from an external host"; $nErrors++;
        }
        if (preg_match_all('#https?://([a-z0-9.-]+\.[a-z]{2,})#i', $text, $hm)) {
            foreach ($hm[1] as $host) {
                $host = strtolower($host);
                if (!in_array($host, TPL_BENIGN_REFERENCE_HOSTS, true) && !str_ends_with($host, 'smoochpage.store')) $externalHosts[$host] = true;
            }
        }
        if ($meta['kind'] === 'script' && preg_match('/\beval\s*\(|new\s+Function\s*\(/', $text)) {
            $warnings[] = "'{$path}' uses eval/new Function; blocked at runtime by CSP (no unsafe-eval)";
        }
    }
    if ($inlineScripts > 0) $warnings[] = "{$inlineScripts} inline script block(s) found; they are blocked at runtime by CSP";
    if ($externalHosts) $warnings[] = 'Bundled code mentions external hosts (' . implode(', ', array_slice(array_keys($externalHosts), 0, 10)) . '); all network access outside the package is blocked at runtime by CSP';
    $checks['network_policy'] = $nErrors === 0 ? 'PASS' : 'FAIL';

    // 14. Host bridge conformance. In SmoochPage the package runs in an opaque-origin sandbox with no storage,
    // so a builder must autosave through the host and customer images must be uploaded through the host.
    // A package that keeps photos as local blob:/data: previews can never be saved or published.
    $hbErrors = [];
    $modes = (array)($manifest['runtime']['modes'] ?? []);
    if (in_array('builder', $modes, true)) {
        $bundle = '';
        foreach ($files as $path => $meta) {
            if (str_starts_with($path, 'dist/') && in_array($meta['kind'], ['html', 'script'], true)) $bundle .= (string)$read($path) . "\n";
        }
        $needs = ['draft-saved' => 'autosave drafts through the host (draft / draft-saved)', 'publish-request' => 'publish through the host (publish-request / publish-result)'];
        if (tplManifestHasFieldType((array)($manifest['fields'] ?? []), 'image-upload')) {
            $needs['media-upload-request'] = 'upload customer images through the host (media-upload-request)';
        }
        foreach ($needs as $token => $what) {
            if (!str_contains($bundle, $token)) $hbErrors[] = "Builder does not {$what}";
        }
    }
    foreach ($hbErrors as $he) $errors[] = 'Host bridge: ' . $he . ' as required by smoochpage-template/3.0';
    $checks['host_bridge'] = $hbErrors === [] ? 'PASS' : 'FAIL';

    $zip->close();
    return $result();
}

function tplManifestHasFieldType(array $fields, string $type): bool {
    foreach ($fields as $f) {
        if (!is_array($f)) continue;
        if (($f['type'] ?? '') === $type) return true;
        if (tplManifestHasFieldType((array)($f['repeatableFields'] ?? []), $type)) return true;
    }
    return false;
}

/** Built-in card keys a package may never take over (mirrors ALLOWED_CARD_TEMPLATE_KEYS in card_payload.php). */
const ALLOWED_CARD_TEMPLATE_KEYS_FOR_PACKAGES_RESERVED = [
    'sorry', 'miss', 'thanks', 'bday', 'love', 'cheer', 'loveos', 'bestie', 'membook', 'diwali', 'dinner', 'starlight',
];

/* ------------------------------------------------------------------------------------------------
 * Import
 * ---------------------------------------------------------------------------------------------- */

function tplRemoveTree(string $dir): void {
    if (!is_dir($dir) || is_link($dir)) {
        if (is_link($dir) || is_file($dir)) @unlink($dir);
        return;
    }
    foreach (scandir($dir) ?: [] as $f) {
        if ($f === '.' || $f === '..') continue;
        $p = $dir . '/' . $f;
        is_dir($p) && !is_link($p) ? tplRemoveTree($p) : @unlink($p);
    }
    @rmdir($dir);
}

/**
 * Imports a ZIP into a new immutable package version in "validated" (draft) state.
 * A failed import records a rejected row (no files kept) and never touches other versions.
 *
 * @return array{ok: bool, status: string, package_id: ?string, duplicate?: bool, report: array, error?: string, code?: string}
 */
function tplImportPackageZip(PDO $pdo, string $zipPath, string $actorId, ?string $storageRoot = null): array {
    tplEnsureTables($pdo);
    $report = tplInspectZip($zipPath);
    $manifest = $report['manifest'];
    $templateId = is_array($manifest) ? (string)($manifest['template']['id'] ?? 'unknown') : 'unknown';
    $version = is_array($manifest) ? (string)($manifest['template']['version'] ?? '0.0.0') : '0.0.0';
    $publicReport = $report;
    unset($publicReport['manifest'], $publicReport['product_content']);
    foreach ($publicReport['files'] as $p => $meta) unset($publicReport['files'][$p]['index'], $publicReport['files'][$p]['crc']);

    $reject = static function (string $code, string $message) use ($pdo, $actorId, $templateId, $version, &$publicReport, $report): array {
        $publicReport['ok'] = false;
        if (!in_array($message, $publicReport['errors'], true)) $publicReport['errors'][] = $message;
        $id = tplNewId('tpk');
        try {
            $pdo->prepare(
                'INSERT INTO template_packages (id, template_id, template_key, slug, version, status, sha256, size_bytes, file_count, report_json, uploaded_by, created_at, updated_at)
                 VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)'
            )->execute([
                $id, mb_substr($templateId, 0, 100), '', '', mb_substr('rejected-' . $version . '-' . substr($id, 4, 6), 0, 40), 'rejected',
                $report['sha256'] ?: str_repeat('0', 64), $report['size'], count($report['files']),
                json_encode($publicReport, JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE), $actorId, time(), time(),
            ]);
        } catch (Throwable $e) {
            logApiError('template_reject_record_failed', $e);
            $id = null;
        }
        tplRecordEvent($pdo, $id, $templateId, 'import_rejected', $actorId, ['code' => $code, 'version' => $version, 'errors' => array_slice($publicReport['errors'], 0, 10)]);
        return ['ok' => false, 'status' => 'rejected', 'package_id' => $id, 'report' => $publicReport, 'error' => $message, 'code' => $code];
    };

    if (!$report['ok'] || !is_array($manifest)) {
        return $reject('validation_failed', 'Package failed validation');
    }

    $slug = (string)$manifest['template']['slug'];
    $templateKey = normalizeTemplateKey($templateId);

    // Idempotency + version conflicts
    $existing = $pdo->prepare("SELECT id, sha256, status FROM template_packages WHERE template_id = ? AND version = ? LIMIT 1");
    $existing->execute([$templateId, $version]);
    if ($row = $existing->fetch(PDO::FETCH_ASSOC)) {
        if (hash_equals((string)$row['sha256'], $report['sha256'])) {
            return ['ok' => true, 'status' => (string)$row['status'], 'package_id' => (string)$row['id'], 'duplicate' => true, 'report' => $publicReport];
        }
        return $reject('version_conflict', "Version {$version} of {$templateId} already exists with different contents; bump the version");
    }
    $others = $pdo->prepare("SELECT template_id, slug, template_key, version FROM template_packages WHERE status <> 'rejected' AND (slug = ? OR template_key = ? OR template_id = ?)");
    $others->execute([$slug, $templateKey, $templateId]);
    foreach ($others->fetchAll(PDO::FETCH_ASSOC) as $o) {
        if ($o['template_id'] !== $templateId) {
            return $reject('template_conflict', 'Slug or template key is already used by another template package');
        }
        if (tplSemverCompare($version, (string)$o['version']) <= 0) {
            return $reject('version_not_newer', "Version {$version} must be newer than existing version {$o['version']}");
        }
    }
    $tplRow = $pdo->prepare('SELECT slug, template_key FROM templates WHERE slug = ? OR template_key = ? LIMIT 1');
    $tplRow->execute([$slug, $templateKey]);
    if ($t = $tplRow->fetch(PDO::FETCH_ASSOC)) {
        $owned = $pdo->prepare("SELECT 1 FROM template_packages WHERE template_id = ? AND status <> 'rejected' LIMIT 1");
        $owned->execute([$templateId]);
        if (!$owned->fetchColumn()) {
            return $reject('template_conflict', 'A non-package template with this slug or key already exists');
        }
    }

    // Extract validated entries one by one into a staging folder, then move into place.
    $root = $storageRoot ?? tplStorageRoot();
    $pkgId = tplNewId('tpk');
    $storageKey = $templateId . '/' . $version . '-' . substr($report['sha256'], 0, 12);
    $final = $root . '/packages/' . $storageKey;
    $staging = $root . '/staging/' . $pkgId;
    if (!is_dir($root . '/staging') && !@mkdir($root . '/staging', 0750, true)) {
        return $reject('storage_failed', 'Package storage is not writable');
    }
    $zip = new ZipArchive();
    try {
        if ($zip->open($zipPath, ZipArchive::RDONLY) !== true) throw new RuntimeException('reopen failed');
        foreach ($report['files'] as $path => $meta) {
            $dest = $staging . '/' . $path;
            if (!is_dir(dirname($dest)) && !@mkdir(dirname($dest), 0750, true)) throw new RuntimeException('mkdir failed');
            $in = $zip->getStreamIndex($meta['index'], ZipArchive::FL_UNCHANGED);
            $out = @fopen($dest, 'xb');
            if (!$in || !$out) throw new RuntimeException('stream failed');
            $written = 0;
            $ctx = hash_init('sha256');
            while (!feof($in)) {
                $chunk = fread($in, 65536);
                if ($chunk === false) break;
                $written += strlen($chunk);
                if ($written > $meta['size']) throw new RuntimeException('size overflow');
                hash_update($ctx, $chunk);
                fwrite($out, $chunk);
            }
            fclose($in);
            fclose($out);
            if ($written !== $meta['size'] || !hash_equals((string)$meta['sha256'], hash_final($ctx))) throw new RuntimeException('content changed during extraction');
            @chmod($dest, 0640);
        }
        $zip->close();
        if (!is_dir(dirname($final)) && !@mkdir(dirname($final), 0750, true)) throw new RuntimeException('mkdir final failed');
        if (is_dir($final)) tplRemoveTree($final);
        if (!@rename($staging, $final)) throw new RuntimeException('move failed');
    } catch (Throwable $e) {
        @$zip->close();
        tplRemoveTree($staging);
        logApiError('template_extract_failed', $e, ['template' => $templateId]);
        return $reject('storage_failed', 'Package could not be stored safely');
    }

    $fileIndex = [];
    foreach ($report['files'] as $path => $meta) $fileIndex[$path] = ['size' => $meta['size'], 'mime' => $meta['mime'], 'sha256' => $meta['sha256']];
    $now = time();
    try {
        $pdo->beginTransaction();
        $pdo->prepare(
            'INSERT INTO template_packages (id, template_id, template_key, slug, version, status, sha256, size_bytes, file_count, storage_key,
                manifest_json, files_json, report_json, product_content_json, uploaded_by, created_at, updated_at)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)'
        )->execute([
            $pkgId, $templateId, $templateKey, $slug, $version, 'validated', $report['sha256'], $report['size'], count($fileIndex), $storageKey,
            json_encode($manifest, JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE),
            json_encode($fileIndex, JSON_UNESCAPED_SLASHES),
            json_encode($publicReport, JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE),
            $report['product_content'] !== null ? json_encode($report['product_content'], JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE) : null,
            $actorId, $now, $now,
        ]);
        tplEnsureCatalogRow($pdo, $manifest, $report['product_content']);
        $pdo->commit();
    } catch (Throwable $e) {
        if ($pdo->inTransaction()) $pdo->rollBack();
        tplRemoveTree($final);
        logApiError('template_import_db_failed', $e, ['template' => $templateId]);
        return $reject('storage_failed', 'Package record could not be saved');
    }
    tplRecordEvent($pdo, $pkgId, $templateId, 'imported', $actorId, ['version' => $version, 'sha256' => $report['sha256'], 'files' => count($fileIndex), 'warnings' => count($report['warnings'])]);
    return ['ok' => true, 'status' => 'validated', 'package_id' => $pkgId, 'report' => $publicReport];
}

/** Creates the catalogue row for a new package template: inactive, unpriced, hidden. Never changes an existing price. */
function tplEnsureCatalogRow(PDO $pdo, array $manifest, ?array $productContent): void {
    $slug = (string)$manifest['template']['slug'];
    $stmt = $pdo->prepare('SELECT slug FROM templates WHERE slug = ? LIMIT 1');
    $stmt->execute([$slug]);
    if ($stmt->fetchColumn()) return;
    $category = strtolower((string)$manifest['template']['category']);
    $valid = ['birthday', 'proposal', 'romance', 'friendship', 'festive', 'apology'];
    if (!in_array($category, $valid, true)) $category = 'romance';
    $now = time();
    $pdo->prepare(
        'INSERT INTO templates (slug, template_key, title, tagline, category, category_label, badge, price_inr, mrp_inr, discount_pct,
            is_pro, is_active, coming_soon, sort_order, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, 0, 0, 0, 1, 0, 1, 50, ?, ?)'
    )->execute([
        $slug,
        normalizeTemplateKey((string)$manifest['template']['id']),
        mb_substr((string)$manifest['template']['name'], 0, 120),
        mb_substr((string)$manifest['storefront']['shortDescription'], 0, 255),
        $category,
        mb_substr(ucfirst($category) . ' Experience', 0, 80),
        'Admin Price Pending',
        $now,
        $now,
    ]);
}

/* ------------------------------------------------------------------------------------------------
 * Lifecycle (admin)
 * ---------------------------------------------------------------------------------------------- */

function tplRequirePackage(PDO $pdo, string $packageId): array {
    $pkg = tplGetPackage($pdo, $packageId);
    if (!$pkg) throw new RuntimeException('Package not found');
    return $pkg;
}

function tplApprovePackage(PDO $pdo, string $packageId, string $actorId): array {
    $pkg = tplRequirePackage($pdo, $packageId);
    if ($pkg['status'] !== 'validated') throw new DomainException('Only validated packages can be approved');
    $pdo->prepare("UPDATE template_packages SET status = 'approved', approved_by = ?, approved_at = ?, updated_at = ? WHERE id = ? AND status = 'validated'")
        ->execute([$actorId, time(), time(), $packageId]);
    tplRecordEvent($pdo, $packageId, (string)$pkg['template_id'], 'approved', $actorId, ['version' => $pkg['version']]);
    return tplRequirePackage($pdo, $packageId);
}

function tplRejectPackage(PDO $pdo, string $packageId, string $actorId, ?string $storageRoot = null): array {
    $pkg = tplRequirePackage($pdo, $packageId);
    if (!in_array($pkg['status'], ['validated', 'approved'], true)) throw new DomainException('Only unpublished packages can be rejected');
    $pdo->prepare("UPDATE template_packages SET status = 'rejected', storage_key = NULL, updated_at = ? WHERE id = ?")->execute([time(), $packageId]);
    if (!empty($pkg['storage_key'])) {
        tplRemoveTree(($storageRoot ?? tplStorageRoot()) . '/packages/' . $pkg['storage_key']);
    }
    tplRecordEvent($pdo, $packageId, (string)$pkg['template_id'], 'rejected_by_admin', $actorId, ['version' => $pkg['version']]);
    return tplRequirePackage($pdo, $packageId);
}

function tplSetPricing(PDO $pdo, string $slug, int $priceInr, int $mrpInr, string $actorId): array {
    if (!tplTablesExist($pdo)) throw new RuntimeException('No package template with this slug');
    $own = $pdo->prepare("SELECT template_id FROM template_packages WHERE slug = ? AND status <> 'rejected' LIMIT 1");
    $own->execute([$slug]);
    $templateId = $own->fetchColumn();
    if (!$templateId) throw new RuntimeException('No package template with this slug');
    if ($priceInr < 1 || $priceInr > 100000) throw new InvalidArgumentException('Price must be between ₹1 and ₹100000');
    if ($mrpInr < $priceInr || $mrpInr > 200000) throw new InvalidArgumentException('MRP must be at least the price');
    $discount = $mrpInr > $priceInr ? (int)round((($mrpInr - $priceInr) / $mrpInr) * 100) : 0;
    $pdo->prepare('UPDATE templates SET price_inr = ?, mrp_inr = ?, discount_pct = ?, is_pro = 1, badge = NULL, updated_at = ? WHERE slug = ?')
        ->execute([$priceInr, $mrpInr, $discount, time(), $slug]);
    tplRecordEvent($pdo, null, (string)$templateId, 'pricing_set', $actorId, ['price_inr' => $priceInr, 'mrp_inr' => $mrpInr]);
    return ['slug' => $slug, 'price_inr' => $priceInr, 'mrp_inr' => $mrpInr, 'discount_pct' => $discount];
}

/** Activates an approved (or previously active) version. Also used for rollback. Requires admin pricing. */
function tplActivatePackage(PDO $pdo, string $packageId, string $actorId): array {
    $pkg = tplRequirePackage($pdo, $packageId);
    if (!in_array($pkg['status'], ['approved', 'retired', 'disabled'], true)) throw new DomainException('Package must be approved before activation');
    if ($pkg['status'] === 'disabled' && empty($pkg['approved_at'])) throw new DomainException('Package was never approved');
    $price = $pdo->prepare('SELECT price_inr, mrp_inr FROM templates WHERE slug = ? LIMIT 1');
    $price->execute([$pkg['slug']]);
    $p = $price->fetch(PDO::FETCH_ASSOC);
    if (!$p || (int)$p['price_inr'] < 1 || (int)$p['mrp_inr'] < (int)$p['price_inr']) {
        throw new DomainException('Set the price and MRP before activating');
    }
    $manifest = json_decode((string)$pkg['manifest_json'], true) ?: [];
    $now = time();
    $previous = tplActivePackageForTemplate($pdo, (string)$pkg['template_id']);
    $pdo->beginTransaction();
    try {
        $pdo->prepare("UPDATE template_packages SET status = 'retired', updated_at = ? WHERE template_id = ? AND status = 'active' AND id <> ?")
            ->execute([$now, $pkg['template_id'], $packageId]);
        $pdo->prepare("UPDATE template_packages SET status = 'active', activated_at = ?, updated_at = ? WHERE id = ?")->execute([$now, $now, $packageId]);
        $pdo->prepare('UPDATE templates SET title = ?, tagline = ?, is_active = 1, coming_soon = 0, is_pro = 1, updated_at = ? WHERE slug = ?')->execute([
            mb_substr((string)($manifest['template']['name'] ?? $pkg['slug']), 0, 120),
            mb_substr((string)($manifest['storefront']['shortDescription'] ?? ''), 0, 255),
            $now,
            $pkg['slug'],
        ]);
        $pdo->commit();
    } catch (Throwable $e) {
        if ($pdo->inTransaction()) $pdo->rollBack();
        throw $e;
    }
    // Re-activating a version that was live before (retired), or a lower version than the one replaced, is a rollback.
    $isRollback = (string)$pkg['status'] === 'retired'
        || ($previous && tplSemverCompare((string)$pkg['version'], (string)$previous['version']) < 0);
    $action = $isRollback ? 'rolled_back' : 'activated';
    tplRecordEvent($pdo, $packageId, (string)$pkg['template_id'], $action, $actorId, ['version' => $pkg['version'], 'previous' => $previous['version'] ?? null]);
    return tplRequirePackage($pdo, $packageId);
}

/** Kill switch for one version. Disabling the active version hides the product (existing cards show an unavailable notice). */
function tplDisablePackage(PDO $pdo, string $packageId, string $actorId): array {
    $pkg = tplRequirePackage($pdo, $packageId);
    if (!in_array($pkg['status'], ['active', 'retired', 'approved'], true)) throw new DomainException('Package is not live');
    $pdo->beginTransaction();
    try {
        $pdo->prepare("UPDATE template_packages SET status = 'disabled', updated_at = ? WHERE id = ?")->execute([time(), $packageId]);
        if ($pkg['status'] === 'active') {
            $pdo->prepare('UPDATE templates SET is_active = 0, updated_at = ? WHERE slug = ?')->execute([time(), $pkg['slug']]);
        }
        $pdo->commit();
    } catch (Throwable $e) {
        if ($pdo->inTransaction()) $pdo->rollBack();
        throw $e;
    }
    tplRecordEvent($pdo, $packageId, (string)$pkg['template_id'], 'disabled', $actorId, ['version' => $pkg['version'], 'was' => $pkg['status']]);
    return tplRequirePackage($pdo, $packageId);
}

function tplListPackages(PDO $pdo): array {
    if (!tplTablesExist($pdo)) return [];
    $rows = $pdo->query('SELECT id, template_id, template_key, slug, version, status, sha256, size_bytes, file_count, uploaded_by, approved_by, approved_at, activated_at, created_at, updated_at FROM template_packages ORDER BY created_at DESC')->fetchAll(PDO::FETCH_ASSOC);
    $prices = [];
    foreach ($pdo->query('SELECT slug, price_inr, mrp_inr, is_active FROM templates')->fetchAll(PDO::FETCH_ASSOC) as $t) $prices[$t['slug']] = $t;
    foreach ($rows as &$r) {
        $r['catalog'] = $prices[$r['slug']] ?? null;
    }
    return $rows;
}

function tplListEvents(PDO $pdo, string $templateId = '', int $limit = 100): array {
    if (!tplTablesExist($pdo)) return [];
    if ($templateId !== '') {
        $stmt = $pdo->prepare('SELECT * FROM template_package_events WHERE template_id = ? ORDER BY created_at DESC LIMIT ' . max(1, min(500, $limit)));
        $stmt->execute([$templateId]);
    } else {
        $stmt = $pdo->query('SELECT * FROM template_package_events ORDER BY created_at DESC LIMIT ' . max(1, min(500, $limit)));
    }
    return $stmt->fetchAll(PDO::FETCH_ASSOC);
}

/* ------------------------------------------------------------------------------------------------
 * Runtime serving
 * ---------------------------------------------------------------------------------------------- */

function tplB64Url(string $raw): string {
    return rtrim(strtr(base64_encode($raw), '+/', '-_'), '=');
}

/** Short-lived signed reference that lets administrators preview unpublished versions. */
function tplMakePreviewToken(string $packageId, int $ttl = 7200): string {
    $body = tplB64Url((string)json_encode(['p' => $packageId, 'e' => time() + $ttl]));
    return $body . '.' . tplB64Url(hash_hmac('sha256', $body, tplSigningSecret(), true));
}

function tplVerifyPreviewToken(string $token): ?string {
    $parts = explode('.', $token);
    if (count($parts) !== 2) return null;
    $expected = tplB64Url(hash_hmac('sha256', $parts[0], tplSigningSecret(), true));
    if (!hash_equals($expected, $parts[1])) return null;
    $data = json_decode((string)base64_decode(strtr($parts[0], '-_', '+/')), true);
    if (!is_array($data) || !isset($data['p'], $data['e']) || time() > (int)$data['e']) return null;
    return preg_match('/^tpk_[a-f0-9]{16}$/', (string)$data['p']) === 1 ? (string)$data['p'] : null;
}

/** Statuses whose files are publicly servable: the live version and versions that published cards still use. */
const TPL_PUBLIC_STATUSES = ['active', 'retired'];

/** Resolves a runtime path reference ("tpk_…" or "~<previewToken>") to a package row, or null. */
function tplResolveRuntimeRef(PDO $pdo, string $ref): ?array {
    if (str_starts_with($ref, '~')) {
        $pid = tplVerifyPreviewToken(substr($ref, 1));
        if ($pid === null) return null;
        $pkg = tplGetPackage($pdo, $pid);
        return $pkg && $pkg['status'] !== 'rejected' ? $pkg : null;
    }
    if (preg_match('/^tpk_[a-f0-9]{16}$/', $ref) !== 1) return null;
    $pkg = tplGetPackage($pdo, $ref);
    return $pkg && in_array($pkg['status'], TPL_PUBLIC_STATUSES, true) ? $pkg : null;
}

function tplRuntimeOrigin(): string {
    $cfg = tplConfig();
    if ($cfg['runtime_origin'] !== '') return $cfg['runtime_origin'];
    $https = (!empty($_SERVER['HTTPS']) && $_SERVER['HTTPS'] !== 'off') || (($_SERVER['HTTP_X_FORWARDED_PROTO'] ?? '') === 'https');
    $host = preg_replace('/[^A-Za-z0-9.:\-]/', '', (string)($_SERVER['HTTP_HOST'] ?? 'smoochpage.store'));
    return ($https ? 'https' : 'http') . '://' . $host;
}

/** Root-relative runtime base for a package reference, e.g. /api/template-files.php/tpk_…/ */
function tplRuntimeBasePath(string $ref): string {
    return '/api/template-files.php/' . $ref . '/';
}

/** Absolute URL to the package entrypoint for a given mode. */
function tplRuntimeEntryUrl(array $pkg, string $mode, bool $preview = false): string {
    $manifest = json_decode((string)$pkg['manifest_json'], true) ?: [];
    $entry = (string)($manifest['entrypoint'] ?? 'dist/index.html');
    $ref = $preview ? '~' . tplMakePreviewToken((string)$pkg['id']) : (string)$pkg['id'];
    return tplRuntimeOrigin() . tplRuntimeBasePath($ref) . $entry . '?mode=' . rawurlencode($mode);
}

/** Origins allowed to frame the runtime (the main site). */
function tplHostOrigins(): array {
    $cfg = function_exists('loadAppConfig') ? loadAppConfig() : [];
    $origins = array_values(array_filter((array)($cfg['allowed_origins'] ?? []), static fn($o) => is_string($o) && preg_match('#^https?://[A-Za-z0-9.\-:]+$#', $o) === 1));
    return $origins ?: ['https://smoochpage.store'];
}

/** Security headers for a runtime file. HTML documents are always sandboxed into an opaque origin. */
function tplRuntimeHeaders(string $ref, string $path, array $fileMeta): array {
    $origin = tplRuntimeOrigin();
    $base = $origin . tplRuntimeBasePath($ref);
    $media = $origin . '/uploads/tplmedia/';
    $headers = [
        'Content-Type' => $fileMeta['mime'],
        'X-Content-Type-Options' => 'nosniff',
        'Referrer-Policy' => 'strict-origin-when-cross-origin',
        'Cross-Origin-Resource-Policy' => 'cross-origin',
        'Permissions-Policy' => 'camera=(), microphone=(), geolocation=(), payment=(), usb=(), serial=(), bluetooth=(), clipboard-read=()',
    ];
    if (tplExt($path) === 'html') {
        $ancestors = implode(' ', tplHostOrigins());
        $headers['Content-Security-Policy'] = implode('; ', [
            // allow-forms only lets in-page form submit handlers run; form-action 'none' blocks any submission.
            'sandbox allow-scripts allow-forms',
            "default-src 'none'",
            "script-src {$base}",
            "style-src {$base} 'unsafe-inline'",
            "img-src {$base} {$media} data: blob:",
            "media-src {$base} {$media} blob:",
            "font-src {$base}",
            "connect-src {$base}",
            "object-src 'none'",
            "frame-src 'none'",
            "child-src 'none'",
            "worker-src 'none'",
            "base-uri 'none'",
            "form-action 'none'",
            "frame-ancestors {$ancestors}",
        ]);
        $headers['Cache-Control'] = 'no-cache';
    } else {
        // Module scripts and fetches from the opaque-origin document are CORS requests without credentials.
        $headers['Access-Control-Allow-Origin'] = '*';
        $headers['Cache-Control'] = str_starts_with($ref, '~') ? 'private, max-age=600' : 'public, max-age=31536000, immutable';
        if (in_array(tplExt($path), ['svg'], true)) {
            $headers['Content-Security-Policy'] = "sandbox; default-src 'none'; style-src 'unsafe-inline'";
        }
    }
    return $headers;
}

/** Resolves the on-disk path of a stored package file, or null if it is not part of the package. */
function tplStoredFilePath(array $pkg, string $path, ?string $storageRoot = null): ?array {
    if (tplPathProblem($path) !== null) return null;
    $files = json_decode((string)($pkg['files_json'] ?? ''), true);
    if (!is_array($files) || !isset($files[$path]) || empty($pkg['storage_key'])) return null;
    $base = ($storageRoot ?? tplStorageRoot()) . '/packages/' . $pkg['storage_key'];
    $full = $base . '/' . $path;
    $realBase = realpath($base);
    $realFull = realpath($full);
    if ($realBase === false || $realFull === false || !str_starts_with($realFull, $realBase . DIRECTORY_SEPARATOR) || is_link($full)) return null;
    return ['path' => $realFull, 'meta' => $files[$path]];
}

/* ------------------------------------------------------------------------------------------------
 * Customer payloads
 * ---------------------------------------------------------------------------------------------- */

const TPL_MEDIA_URL_PATTERN = '#^/uploads/tplmedia/[a-f0-9]{16}/tm_[a-f0-9]{16}\.(webp|jpg|png)$#';

/**
 * Package-owned image reference: a path relative to the package entrypoint folder (as the package itself uses it,
 * e.g. "demo/photos/01-sunset.webp"). No scheme, no leading slash, no dot segments.
 */
const TPL_PACKAGE_ASSET_PATTERN = '#^[A-Za-z0-9][A-Za-z0-9_-]*(?:/[A-Za-z0-9][A-Za-z0-9._-]*)*\.(webp|png|jpe?g)$#';
const TPL_IMAGE_MIMES = ['image/webp', 'image/png', 'image/jpeg'];

/**
 * True only when $ref names an image file that was verified (checksummed) and stored as part of this exact,
 * admin-reviewed package version, inside its entrypoint folder. The recipient runtime is pinned to that version,
 * so the relative path resolves to the same file through template-files.php.
 */
function tplIsPackageImageAsset(?array $pkg, string $ref): bool {
    if ($pkg === null || strlen($ref) > 200 || preg_match(TPL_PACKAGE_ASSET_PATTERN, $ref) !== 1) return false;
    if (tplPathProblem($ref) !== null) return false;
    $manifest = json_decode((string)($pkg['manifest_json'] ?? ''), true);
    $files = json_decode((string)($pkg['files_json'] ?? ''), true);
    if (!is_array($manifest) || !is_array($files)) return false;
    $entryDir = dirname((string)($manifest['entrypoint'] ?? 'dist/index.html'));
    if ($entryDir === '.' || $entryDir === '') return false;
    $path = $entryDir . '/' . $ref;
    return isset($files[$path]) && in_array((string)($files[$path]['mime'] ?? ''), TPL_IMAGE_MIMES, true);
}

/**
 * Validates a customer payload against the manifest's declared fields.
 * Unknown keys are dropped; hidden (visibleWhen=false) fields are dropped; image URLs must be host media.
 * In "publish" mode required fields are enforced and image ownership is verified.
 *
 * @return array{payload: array, errors: array<string, string>, media_urls: string[]}
 */
function tplValidatePayload(PDO $pdo, array $manifest, mixed $raw, string $userId, string $mode = 'publish', ?array $pkg = null): array {
    $errors = [];
    $clean = [];
    $mediaUrls = [];
    if (!is_array($raw)) return ['payload' => [], 'errors' => ['_' => 'Payload must be an object'], 'media_urls' => []];
    $maxBytes = min((int)($manifest['payload']['maxBytes'] ?? TPL_LIMITS['max_payload_bytes']), TPL_LIMITS['max_payload_bytes']);
    $encoded = json_encode($raw);
    if (!is_string($encoded) || strlen($encoded) > $maxBytes) {
        return ['payload' => [], 'errors' => ['_' => 'Payload is too large'], 'media_urls' => []];
    }
    $strict = $mode === 'publish';
    $templateId = (string)($manifest['template']['id'] ?? '');

    $validateValue = static function (array $f, mixed $v, string $label) use (&$errors, &$mediaUrls, $strict, $pdo, $userId, $templateId, $pkg, &$validateValue): mixed {
        $type = (string)$f['type'];
        $name = (string)$f['name'];
        switch ($type) {
            case 'text':
            case 'textarea':
            case 'email':
            case 'phone':
                if (!is_string($v)) { $errors[$label] = 'must be text'; return null; }
                $v = preg_replace('/[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]/u', '', $v) ?? '';
                if ($type !== 'textarea') $v = trim(preg_replace('/\s+/u', ' ', $v) ?? '');
                $len = mb_strlen($v, 'UTF-8');
                if (isset($f['maxLength']) && $len > (int)$f['maxLength']) { $errors[$label] = "must be at most {$f['maxLength']} characters"; return null; }
                if ($strict && $len > 0 && isset($f['minLength']) && $len < (int)$f['minLength']) { $errors[$label] = "must be at least {$f['minLength']} characters"; return null; }
                if ($type === 'email' && $v !== '' && !filter_var($v, FILTER_VALIDATE_EMAIL)) { $errors[$label] = 'must be an email address'; return null; }
                return $v;
            case 'number':
            case 'slider':
                if (!is_int($v) && !is_float($v)) { $errors[$label] = 'must be a number'; return null; }
                if (isset($f['min']) && $v < $f['min']) { $errors[$label] = "must be at least {$f['min']}"; return null; }
                if (isset($f['max']) && $v > $f['max']) { $errors[$label] = "must be at most {$f['max']}"; return null; }
                return $v;
            case 'date':
                if (!is_string($v) || ($v !== '' && (preg_match('/^(\d{4})-(\d{2})-(\d{2})$/', $v, $m) !== 1 || !checkdate((int)$m[2], (int)$m[3], (int)$m[1])))) { $errors[$label] = 'must be a date (YYYY-MM-DD)'; return null; }
                return $v;
            case 'toggle':
            case 'checkbox':
                if (!is_bool($v)) { $errors[$label] = 'must be true or false'; return null; }
                return $v;
            case 'radio':
            case 'select':
            case 'font-choice':
            case 'image-choice':
                $allowed = array_column($f['options'] ?? [], 'value');
                if (!in_array($v, $allowed, true)) { $errors[$label] = 'is not one of the allowed options'; return null; }
                return $v;
            case 'multi-select':
                $allowed = array_column($f['options'] ?? [], 'value');
                if (!is_array($v) || array_diff($v, $allowed)) { $errors[$label] = 'contains an unknown option'; return null; }
                return array_values(array_unique($v));
            case 'color':
                if (!is_string($v) || preg_match('/^#[0-9a-fA-F]{6}$/', $v) !== 1) { $errors[$label] = 'must be a #RRGGBB colour'; return null; }
                return $v;
            case 'image-upload':
                // Package-owned images: verified files of this exact package version (no ownership row needed).
                if (is_string($v) && $pkg !== null && (string)($pkg['template_id'] ?? '') === $templateId && tplIsPackageImageAsset($pkg, $v)) {
                    return $v;
                }
                if (!is_string($v) || preg_match(TPL_MEDIA_URL_PATTERN, $v) !== 1) { $errors[$label] = 'must be an image uploaded through SmoochPage'; return null; }
                if ($strict) {
                    $q = $pdo->prepare('SELECT user_id, template_id FROM template_media WHERE url = ? AND deleted_at IS NULL LIMIT 1');
                    $q->execute([$v]);
                    $row = $q->fetch(PDO::FETCH_ASSOC);
                    if (!$row || (string)$row['user_id'] !== $userId || (string)$row['template_id'] !== $templateId) { $errors[$label] = 'image is not one of your uploads for this template'; return null; }
                }
                $mediaUrls[] = $v;
                return $v;
            case 'repeatable-group':
                if (!is_array($v) || !array_is_list($v)) { $errors[$label] = 'must be a list'; return null; }
                if (isset($f['maxItems']) && count($v) > (int)$f['maxItems']) { $errors[$label] = "must have at most {$f['maxItems']} items"; return null; }
                $items = [];
                foreach ($v as $i => $item) {
                    if (!is_array($item)) { $errors["{$label}[{$i}]"] = 'must be an object'; continue; }
                    $cleanItem = [];
                    foreach (($f['repeatableFields'] ?? []) as $rf) {
                        $sub = str_starts_with((string)$rf['name'], $name . '.') ? substr((string)$rf['name'], strlen($name) + 1) : (string)$rf['name'];
                        $val = $item[$sub] ?? null;
                        $missing = $val === null || $val === '';
                        if ($missing) {
                            if ($strict && !empty($rf['required'])) $errors["{$label}[{$i}].{$sub}"] = 'is required';
                            elseif (in_array($rf['type'], ['text', 'textarea'], true)) $cleanItem[$sub] = '';
                            continue;
                        }
                        $res = $validateValue($rf, $val, "{$label}[{$i}].{$sub}");
                        if ($res !== null) $cleanItem[$sub] = $res;
                    }
                    $items[] = $cleanItem;
                }
                return $items;
        }
        $errors[$label] = 'has an unsupported field type';
        return null;
    };

    foreach (($manifest['fields'] ?? []) as $f) {
        $name = (string)$f['name'];
        if (str_contains($name, '.')) continue;
        if (isset($f['visibleWhen']) && !tplEvaluateCondition($f['visibleWhen'], $raw)) continue;
        $v = $raw[$name] ?? null;
        $missing = $v === null || $v === '' || (is_array($v) && $v === []);
        if ($missing) {
            if ($strict && !empty($f['required'])) $errors[$name] = 'is required';
            if (is_array($v)) $clean[$name] = [];
            elseif ($v === '') $clean[$name] = '';
            continue;
        }
        $res = $validateValue($f, $v, $name);
        if ($res === null) continue;
        if ($f['type'] === 'repeatable-group' && $strict && isset($f['minItems']) && count($res) < (int)$f['minItems']) {
            $errors[$name] = "needs at least {$f['minItems']} item(s)";
        }
        $clean[$name] = $res;
    }
    return ['payload' => $clean, 'errors' => $errors, 'media_urls' => array_values(array_unique($mediaUrls))];
}

/** Display names for card listings, taken from conventional field names when present. */
function tplCardNames(array $payload): array {
    $to = '';
    foreach (['recipientName', 'toName', 'recipient', 'name'] as $k) if (!empty($payload[$k]) && is_string($payload[$k])) { $to = $payload[$k]; break; }
    $from = '';
    foreach (['senderName', 'fromName', 'sender'] as $k) if (!empty($payload[$k]) && is_string($payload[$k])) { $from = $payload[$k]; break; }
    return [mb_substr($to !== '' ? $to : 'Someone special', 0, 30), mb_substr($from !== '' ? $from : 'A friend', 0, 30)];
}

/** Public listing block exposed through /api/templates.php for an active package. */
function tplPublicListing(array $pkg, ?string $ref = null): array {
    $manifest = json_decode((string)$pkg['manifest_json'], true) ?: [];
    $content = json_decode((string)($pkg['product_content_json'] ?? ''), true) ?: [];
    $sf = $manifest['storefront'] ?? [];
    // Root-relative on the main origin; absolute when a separate isolated runtime origin is configured.
    $base = tplConfig()['runtime_origin'] . tplRuntimeBasePath($ref ?? (string)$pkg['id']);
    $asset = static fn(string $p): string => $base . $p;
    $sections = $sf['sections'] ?? [];
    return [
        'package_id' => (string)$pkg['id'],
        'template_id' => (string)$pkg['template_id'],
        'version' => (string)$pkg['version'],
        'protocol' => TPL_PROTOCOL,
        'entry' => $base . (string)($manifest['entrypoint'] ?? 'dist/index.html'),
        'short_description' => (string)($sf['shortDescription'] ?? ''),
        'description' => (string)($sf['description'] ?? ''),
        'thumbnail' => ['url' => $asset((string)$sf['thumbnail']['path']), 'alt' => (string)$sf['thumbnail']['alt'], 'width' => (int)$sf['thumbnail']['width'], 'height' => (int)$sf['thumbnail']['height'], 'focal_point' => $sf['thumbnail']['focalPoint'] ?? null],
        'gallery' => array_map(static fn($g) => ['url' => $asset((string)$g['path']), 'alt' => (string)$g['alt'], 'caption' => (string)$g['caption'], 'role' => (string)$g['role'], 'width' => (int)$g['width'], 'height' => (int)$g['height']], $sf['gallery'] ?? []),
        'demo_video' => [
            'url' => $asset((string)$sf['demoVideo']['path']),
            'poster' => $asset((string)$sf['demoVideo']['poster']),
            'duration_seconds' => (float)$sf['demoVideo']['durationSeconds'],
            'width' => (int)$sf['demoVideo']['width'],
            'height' => (int)$sf['demoVideo']['height'],
            'caption' => (string)($sf['demoVideo']['caption'] ?? ''),
            'has_audio' => (bool)($sf['demoVideo']['hasAudio'] ?? false),
        ],
        'live_demo' => !empty($sf['liveDemo']['enabled']),
        'sections' => [
            'overview_heading' => (string)($sections['overviewHeading'] ?? ''),
            'highlights' => $sections['highlights'] ?? [],
            'how_it_works' => $sections['howItWorks'] ?? [],
            'whats_included' => $sections['whatsIncluded'] ?? [],
            'faq' => $sections['faq'] ?? [],
        ],
        'audio' => [
            'enabled' => !empty($manifest['audio']['enabled']),
            'music_tracks' => count($manifest['audio']['musicTracks'] ?? []),
            'sound_effects' => count($manifest['audio']['soundEffects'] ?? []),
        ],
        'media_limits' => array_values(array_map(static fn($m) => [
            'id' => $m['id'], 'field' => $m['fieldName'] ?? null, 'max_items' => $m['maxItems'] ?? null,
            'accepted_mime_types' => $m['acceptedMimeTypes'] ?? [], 'max_file_size_bytes' => min((int)($m['maxFileSizeBytes'] ?? TPL_LIMITS['max_media_bytes']), TPL_LIMITS['max_media_bytes']),
        ], array_filter($manifest['media'] ?? [], static fn($m) => ($m['owner'] ?? '') === 'customer'))),
        'has_product_content' => $content !== [],
    ];
}

/** Customer media requirement for an image field (host hard limits always apply). */
function tplImageRequirement(array $manifest, ?string $fieldName = null): ?array {
    foreach (($manifest['media'] ?? []) as $m) {
        if (($m['owner'] ?? '') !== 'customer' || ($m['type'] ?? '') !== 'image') continue;
        if ($fieldName !== null && ($m['fieldName'] ?? null) !== $fieldName) continue;
        $mimes = array_values(array_intersect($m['acceptedMimeTypes'] ?? ['image/jpeg', 'image/png', 'image/webp'], ['image/jpeg', 'image/png', 'image/webp']));
        return [
            'field' => $m['fieldName'] ?? null,
            'max_items' => (int)($m['maxItems'] ?? 1),
            'mimes' => $mimes,
            'max_bytes' => min((int)($m['maxFileSizeBytes'] ?? TPL_LIMITS['max_media_bytes']), TPL_LIMITS['max_media_bytes']),
        ];
    }
    return null;
}

/** Deletes unattached customer media older than the retention window and files of soft-deleted media. */
function tplCleanupMedia(PDO $pdo, string $uploadsRoot, ?int $now = null): array {
    if (!tplTablesExist($pdo)) return ['removed' => 0];
    $now = $now ?? time();
    $cutoff = $now - TPL_LIMITS['media_retention_days'] * 86400;
    $stmt = $pdo->prepare('SELECT id, url FROM template_media WHERE (card_id IS NULL AND created_at < ?) OR (deleted_at IS NOT NULL AND deleted_at < ?)');
    $stmt->execute([$cutoff, $now - 86400]);
    $removed = 0;
    foreach ($stmt->fetchAll(PDO::FETCH_ASSOC) as $row) {
        // Never remove media referenced by a draft that was updated within the retention window.
        $inDraft = $pdo->prepare('SELECT 1 FROM template_drafts WHERE payload_json LIKE ? AND updated_at >= ? LIMIT 1');
        $inDraft->execute(['%' . str_replace(['%', '_'], ['\\%', '\\_'], (string)$row['url']) . '%', $cutoff]);
        if ($inDraft->fetchColumn()) continue;
        if (preg_match(TPL_MEDIA_URL_PATTERN, (string)$row['url']) === 1) {
            @unlink(rtrim($uploadsRoot, '/') . substr((string)$row['url'], strlen('/uploads')));
        }
        $pdo->prepare('DELETE FROM template_media WHERE id = ?')->execute([$row['id']]);
        $removed++;
    }
    return ['removed' => $removed];
}

/* ------------------------------------------------------------------------------------------------
 * Card integration (existing cards table, ownership, entitlements and recipient URLs are reused)
 * ---------------------------------------------------------------------------------------------- */

/**
 * Builds the stored card payload for a package template, or returns null for built-in templates.
 * Throws InvalidArgumentException with a customer-safe message when the payload is not acceptable.
 *
 * @return array{clean: array, media_urls: string[], package: array}|null
 */
function tplCardFromRequest(PDO $pdo, array $raw, string $userId): ?array {
    $key = normalizeTemplateKey((string)($raw['k'] ?? ''));
    if ($key === '' || in_array($key, ALLOWED_CARD_TEMPLATE_KEYS_FOR_PACKAGES_RESERVED, true)) {
        return null;
    }
    try {
        $pkg = tplActivePackageForTemplate($pdo, $key);
    } catch (Throwable $e) {
        logApiError('template_card_lookup_failed', $e);
        $pkg = null;
    }
    if ($pkg === null || $pkg['template_key'] !== $key) {
        if (isset($raw['pkg']) || isset($raw['d'])) {
            throw new InvalidArgumentException('This template is not available right now');
        }
        return null;
    }
    $manifest = json_decode((string)$pkg['manifest_json'], true) ?: [];
    $res = tplValidatePayload($pdo, $manifest, $raw['d'] ?? null, $userId, 'publish', $pkg);
    if ($res['errors']) {
        $first = array_key_first($res['errors']);
        throw new InvalidArgumentException(($first === '_' ? '' : $first . ' ') . $res['errors'][$first]);
    }
    [$to, $from] = tplCardNames($res['payload']);
    return [
        'clean' => [
            'k' => $key,
            't' => $to,
            'f' => $from,
            'm' => '',
            'pkg' => ['tid' => (string)$pkg['template_id'], 'v' => (string)$pkg['version'], 'pid' => (string)$pkg['id']],
            'd' => $res['payload'],
        ],
        'media_urls' => $res['media_urls'],
        'package' => $pkg,
    ];
}

/** Marks uploaded media as belonging to a published card so retention cleanup keeps it. */
function tplAttachMediaToCard(PDO $pdo, array $urls, string $cardId, string $userId): void {
    if (!$urls) return;
    $stmt = $pdo->prepare('UPDATE template_media SET card_id = ? WHERE url = ? AND user_id = ? AND deleted_at IS NULL');
    foreach ($urls as $u) $stmt->execute([$cardId, $u, $userId]);
}

/** Recipient runtime details for a stored package card. A disabled version reports unavailable (kill switch). */
function tplCardRuntimeInfo(PDO $pdo, array $pkgRef): array {
    $pid = (string)($pkgRef['pid'] ?? '');
    try {
        $pkg = preg_match('/^tpk_[a-f0-9]{16}$/', $pid) === 1 ? tplGetPackage($pdo, $pid) : null;
    } catch (Throwable $e) {
        $pkg = null;
    }
    if (!$pkg || !in_array($pkg['status'], TPL_PUBLIC_STATUSES, true)) {
        return ['available' => false, 'template_id' => (string)($pkgRef['tid'] ?? ''), 'protocol' => TPL_PROTOCOL];
    }
    $manifest = json_decode((string)$pkg['manifest_json'], true) ?: [];
    return [
        'available' => true,
        'template_id' => (string)$pkg['template_id'],
        'package_id' => (string)$pkg['id'],
        'version' => (string)$pkg['version'],
        'protocol' => TPL_PROTOCOL,
        'entry' => tplConfig()['runtime_origin'] . tplRuntimeBasePath((string)$pkg['id']) . ($manifest['entrypoint'] ?? 'dist/index.html'),
    ];
}

/** Active package listings keyed by catalogue slug (fails soft to an empty map). */
function tplActiveListingsBySlug(PDO $pdo): array {
    try {
        $rows = $pdo->query("SELECT * FROM template_packages WHERE status = 'active'")->fetchAll(PDO::FETCH_ASSOC);
    } catch (Throwable $e) {
        return [];
    }
    $out = [];
    foreach ($rows as $r) {
        try {
            $out[(string)$r['slug']] = tplPublicListing($r);
        } catch (Throwable $e) {
            logApiError('template_listing_failed', $e, ['package' => $r['id'] ?? '']);
        }
    }
    return $out;
}
