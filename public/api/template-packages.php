<?php
declare(strict_types=1);

/**
 * Admin-only Template Package Manager API.
 * The importer and activation are fail-closed behind config `template_import_enabled`.
 * Listing, inspection and the disable kill switch always remain available to administrators.
 */

require_once __DIR__ . '/lib/bootstrap.php';
require_once __DIR__ . '/lib/auth.php';
require_once __DIR__ . '/lib/audit.php';
require_once __DIR__ . '/lib/template_packages.php';

$pdo = requireDbConnection();
$admin = requireAdminUser($pdo);
$adminId = (string)$admin['id'];
$action = sanitizeStringInput($_GET['action'] ?? 'list', 32);
// Tables are created by the first (flag-gated) import, never by read-only admin calls.

$importEnabled = tplConfig()['import_enabled'];
$requireEnabled = static function () use ($importEnabled): void {
    if (!$importEnabled) {
        jsonError(403, 'The template importer is switched off. Enable template_import_enabled in the server config after the security and acceptance tests pass.', 'template_import_disabled');
    }
};
$packageIdFrom = static function (array $src): string {
    $id = (string)($src['id'] ?? '');
    if (preg_match('/^tpk_[a-f0-9]{16}$/', $id) !== 1) {
        jsonError(400, 'Invalid package id', 'invalid_package_id');
    }
    return $id;
};
$run = static function (callable $fn) {
    try {
        return $fn();
    } catch (DomainException | InvalidArgumentException $e) {
        jsonError(409, $e->getMessage(), 'invalid_transition');
    } catch (RuntimeException $e) {
        jsonError(404, $e->getMessage(), 'not_found');
    }
};

if ($action === 'status') {
    requireHttpMethod(['GET']);
    $storageOk = true;
    try {
        tplStorageRoot();
    } catch (Throwable $e) {
        $storageOk = false;
    }
    jsonSuccess([
        'import_enabled' => $importEnabled,
        'storage_ok' => $storageOk,
        'protocol' => TPL_PROTOCOL,
        'runtime_origin' => tplRuntimeOrigin(),
        'runtime_isolated_origin' => tplConfig()['runtime_origin'] !== '',
        'limits' => [
            'max_zip_mb' => (int)(TPL_LIMITS['max_zip_bytes'] / 1048576),
            'max_expanded_mb' => (int)(TPL_LIMITS['max_expanded_bytes'] / 1048576),
            'max_files' => TPL_LIMITS['max_files'],
        ],
    ]);
}

if ($action === 'list') {
    requireHttpMethod(['GET']);
    jsonSuccess(['packages' => tplListPackages($pdo), 'import_enabled' => $importEnabled]);
}

if ($action === 'events') {
    requireHttpMethod(['GET']);
    $tid = preg_replace('/[^a-z0-9-]/', '', strtolower((string)($_GET['template_id'] ?? '')));
    jsonSuccess(['events' => tplListEvents($pdo, $tid, 200)]);
}

if ($action === 'detail') {
    requireHttpMethod(['GET']);
    $id = $packageIdFrom($_GET);
    $pkg = $run(static fn() => tplRequirePackage($pdo, $id));
    $manifest = json_decode((string)($pkg['manifest_json'] ?? ''), true);
    $preview = null;
    if (is_array($manifest) && $pkg['status'] !== 'rejected' && !empty($pkg['storage_key'])) {
        $ref = '~' . tplMakePreviewToken($id);
        $base = tplRuntimeOrigin() . tplRuntimeBasePath($ref);
        $sf = $manifest['storefront'];
        $preview = [
            'base' => $base,
            'builder' => $base . $manifest['entrypoint'] . '?mode=builder',
            'preview' => $base . $manifest['entrypoint'] . '?mode=preview',
            'recipient' => $base . $manifest['entrypoint'] . '?mode=recipient',
            'thumbnail' => $base . $sf['thumbnail']['path'],
            'gallery' => array_map(static fn($g) => ['url' => $base . $g['path'], 'alt' => $g['alt'], 'caption' => $g['caption'], 'role' => $g['role'], 'width' => $g['width'], 'height' => $g['height']], $sf['gallery']),
            'demo_video' => $base . $sf['demoVideo']['path'],
            'demo_poster' => $base . $sf['demoVideo']['poster'],
            'audio' => array_merge(
                array_map(static fn($t) => ['kind' => 'music', 'id' => $t['id'], 'url' => $base . $t['path'], 'scenes' => $t['sceneIds'] ?? [], 'duration' => $t['durationSeconds'] ?? null], $manifest['audio']['musicTracks'] ?? []),
                array_map(static fn($t) => ['kind' => 'sfx', 'id' => $t['id'], 'url' => $base . $t['path'], 'scenes' => $t['sceneIds'] ?? [], 'duration' => $t['durationSeconds'] ?? null], $manifest['audio']['soundEffects'] ?? [])
            ),
            'demo_payload_url' => $base . $manifest['preview']['demoPayload'],
            'qa_evidence' => array_map(static fn($p) => $base . $p, $manifest['preview']['qaEvidence']),
        ];
        $preview['listing'] = tplPublicListing($pkg, $ref);
    }
    $catalog = $pdo->prepare('SELECT slug, template_key, title, price_inr, mrp_inr, is_active, coming_soon FROM templates WHERE slug = ? LIMIT 1');
    $catalog->execute([$pkg['slug']]);
    $versions = $pdo->prepare('SELECT id, version, status, created_at, activated_at FROM template_packages WHERE template_id = ? ORDER BY created_at DESC');
    $versions->execute([$pkg['template_id']]);
    jsonSuccess([
        'package' => [
            'id' => $pkg['id'], 'template_id' => $pkg['template_id'], 'template_key' => $pkg['template_key'], 'slug' => $pkg['slug'],
            'version' => $pkg['version'], 'status' => $pkg['status'], 'sha256' => $pkg['sha256'], 'size_bytes' => (int)$pkg['size_bytes'],
            'file_count' => (int)$pkg['file_count'], 'uploaded_by' => $pkg['uploaded_by'], 'approved_by' => $pkg['approved_by'],
            'approved_at' => $pkg['approved_at'] !== null ? (int)$pkg['approved_at'] : null,
            'activated_at' => $pkg['activated_at'] !== null ? (int)$pkg['activated_at'] : null,
            'created_at' => (int)$pkg['created_at'],
        ],
        'manifest' => $manifest,
        'report' => json_decode((string)($pkg['report_json'] ?? ''), true),
        'product_content' => json_decode((string)($pkg['product_content_json'] ?? ''), true),
        'catalog' => $catalog->fetch(PDO::FETCH_ASSOC) ?: null,
        'versions' => $versions->fetchAll(PDO::FETCH_ASSOC),
        'events' => tplListEvents($pdo, (string)$pkg['template_id'], 100),
        'preview' => $preview,
    ]);
}

if ($action === 'upload') {
    requireHttpMethod(['POST']);
    $requireEnabled();
    if (empty($_FILES['package']) || !is_array($_FILES['package']) || is_array($_FILES['package']['name'] ?? null)) {
        jsonError(400, 'Attach exactly one ZIP file as "package"', 'missing_file');
    }
    $file = $_FILES['package'];
    if (($file['error'] ?? UPLOAD_ERR_NO_FILE) !== UPLOAD_ERR_OK) {
        jsonError(400, 'Upload failed or exceeded the server upload limit', 'upload_error');
    }
    $size = (int)($file['size'] ?? 0);
    if ($size <= 0 || $size > TPL_LIMITS['max_zip_bytes']) {
        jsonError(413, 'ZIP must be smaller than ' . (int)(TPL_LIMITS['max_zip_bytes'] / 1048576) . ' MB', 'package_too_large');
    }
    $tmp = (string)($file['tmp_name'] ?? '');
    if ($tmp === '' || !is_uploaded_file($tmp)) {
        jsonError(400, 'Invalid upload source', 'invalid_upload');
    }
    try {
        $root = tplStorageRoot();
    } catch (Throwable $e) {
        logApiError('template_storage_unavailable', $e);
        jsonError(503, 'Package storage is unavailable', 'storage_unavailable');
    }
    $quarantine = $root . '/quarantine';
    if (!is_dir($quarantine)) {
        @mkdir($quarantine, 0750, true);
    }
    $qPath = $quarantine . '/' . bin2hex(random_bytes(12)) . '.zip';
    if (!@move_uploaded_file($tmp, $qPath)) {
        jsonError(500, 'Could not quarantine the upload', 'quarantine_failed');
    }
    try {
        $result = tplImportPackageZip($pdo, $qPath, $adminId, $root);
    } finally {
        @unlink($qPath);
    }
    jsonResponse($result['ok'] ? ($result['duplicate'] ?? false ? 200 : 201) : 422, ['ok' => $result['ok']] + $result);
}

if (in_array($action, ['approve', 'reject', 'activate', 'disable', 'rollback'], true)) {
    requireHttpMethod(['POST']);
    $body = readJsonBody(8192);
    $id = $packageIdFrom($body);
    if ($action !== 'disable') {
        $requireEnabled();
    }
    $pkg = $run(static function () use ($action, $pdo, $id, $adminId) {
        return match ($action) {
            'approve' => tplApprovePackage($pdo, $id, $adminId),
            'reject' => tplRejectPackage($pdo, $id, $adminId),
            'activate', 'rollback' => tplActivatePackage($pdo, $id, $adminId),
            'disable' => tplDisablePackage($pdo, $id, $adminId),
        };
    });
    jsonSuccess(['package' => ['id' => $pkg['id'], 'status' => $pkg['status'], 'version' => $pkg['version']]]);
}

if ($action === 'set_pricing') {
    requireHttpMethod(['POST']);
    $requireEnabled();
    $body = readJsonBody(8192);
    $slug = preg_replace('/[^a-z0-9-]/', '', strtolower((string)($body['slug'] ?? '')));
    $res = $run(static fn() => tplSetPricing($pdo, $slug, (int)($body['price_inr'] ?? 0), (int)($body['mrp_inr'] ?? 0), $adminId));
    jsonSuccess($res);
}

jsonError(400, 'Unknown action', 'unknown_action');
