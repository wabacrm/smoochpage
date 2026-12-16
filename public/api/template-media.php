<?php
declare(strict_types=1);

/**
 * Host-managed customer media for package templates.
 *   POST ?action=upload   multipart: file, template_id    -> {media_id, url}
 *   POST ?action=delete   JSON: {url}                     -> {deleted}
 *   GET  ?action=list&template_id=...                    -> {media: [...]}
 *
 * Images are re-encoded server-side (strips EXIF/GPS) and stored under /uploads/tplmedia/<user-hash>/.
 * Packages never receive filesystem paths; they receive root-relative URLs that only this endpoint issues.
 */

require_once __DIR__ . '/lib/bootstrap.php';
require_once __DIR__ . '/lib/auth.php';
require_once __DIR__ . '/lib/template_packages.php';

$pdo = requireDbConnection();
$user = requireFirebaseUser($pdo);
$userId = (string)$user['id'];
$action = sanitizeStringInput($_GET['action'] ?? 'upload', 16);
if (!tplTablesExist($pdo)) {
    jsonError(404, 'This template is not available', 'template_unavailable');
}

/** The package a customer is building with: the active version, or any reviewable version for administrators. */
function tplMediaPackageFor(PDO $pdo, string $templateId, array $user): array {
    $pkg = tplActivePackageForTemplate($pdo, $templateId);
    if (!$pkg && ($user['role'] ?? '') === 'admin') {
        $stmt = $pdo->prepare("SELECT * FROM template_packages WHERE template_id = ? AND status IN ('validated','approved','retired','disabled') ORDER BY created_at DESC LIMIT 1");
        $stmt->execute([$templateId]);
        $pkg = $stmt->fetch(PDO::FETCH_ASSOC) ?: null;
    }
    if (!$pkg) {
        jsonError(404, 'This template is not available', 'template_unavailable');
    }
    return $pkg;
}

if ($action === 'upload') {
    requireHttpMethod(['POST']);
    $templateId = preg_replace('/[^a-z0-9-]/', '', strtolower((string)($_POST['template_id'] ?? '')));
    $pkg = tplMediaPackageFor($pdo, $templateId, $user);
    $manifest = json_decode((string)$pkg['manifest_json'], true) ?: [];
    $req = tplImageRequirement($manifest, isset($_POST['field']) ? sanitizeStringInput($_POST['field'], 80) : null)
        ?? tplImageRequirement($manifest);
    if ($req === null) {
        jsonError(400, 'This template does not accept photo uploads', 'uploads_not_supported');
    }
    if (empty($_FILES['file']) || !is_array($_FILES['file']) || is_array($_FILES['file']['name'] ?? null)) {
        jsonError(400, 'Attach one image as "file"', 'missing_file');
    }
    $file = $_FILES['file'];
    if (($file['error'] ?? UPLOAD_ERR_NO_FILE) !== UPLOAD_ERR_OK) {
        jsonError(400, 'Upload failed or exceeded the server limit', 'upload_error');
    }
    $size = (int)($file['size'] ?? 0);
    if ($size <= 0 || $size > $req['max_bytes']) {
        jsonError(413, 'Each photo must be at most ' . round($req['max_bytes'] / 1048576, 1) . ' MB', 'invalid_file_size');
    }
    $tmp = (string)($file['tmp_name'] ?? '');
    if ($tmp === '' || !is_uploaded_file($tmp)) {
        jsonError(400, 'Invalid upload source', 'invalid_upload');
    }
    $mime = (string)(new finfo(FILEINFO_MIME_TYPE))->file($tmp);
    if (!in_array($mime, $req['mimes'], true)) {
        jsonError(415, 'Only ' . implode(', ', array_map(static fn($m) => strtoupper(substr($m, 6)), $req['mimes'])) . ' images are accepted', 'unsupported_mime');
    }
    $count = $pdo->prepare('SELECT COUNT(*) FROM template_media WHERE user_id = ? AND deleted_at IS NULL');
    $count->execute([$userId]);
    if ((int)$count->fetchColumn() >= TPL_LIMITS['max_media_items_per_user']) {
        jsonError(429, 'Photo storage limit reached. Remove unused photos and try again.', 'media_limit_reached');
    }
    $raw = (string)file_get_contents($tmp);
    $info = @getimagesizefromstring($raw);
    if (!$info || $info[0] < 1 || $info[1] < 1 || $info[0] * $info[1] > 50_000_000) {
        jsonError(400, 'The image could not be read', 'invalid_image');
    }
    if (!function_exists('imagecreatefromstring') || !function_exists('imagewebp')) {
        jsonError(503, 'Image processing is unavailable', 'image_processing_unavailable');
    }
    $img = @imagecreatefromstring($raw);
    if ($img === false) {
        jsonError(400, 'The image could not be decoded', 'invalid_image');
    }
    // Downscale very large photos; re-encoding also strips EXIF/GPS metadata.
    $w = imagesx($img);
    $h = imagesy($img);
    $max = 2048;
    if ($w > $max || $h > $max) {
        $scale = $max / max($w, $h);
        $resized = imagescale($img, (int)round($w * $scale), (int)round($h * $scale), IMG_BICUBIC);
        if ($resized !== false) {
            imagedestroy($img);
            $img = $resized;
            $w = imagesx($img);
            $h = imagesy($img);
        }
    }
    imagepalettetotruecolor($img);
    imagealphablending($img, true);
    imagesavealpha($img, true);
    $userHash = substr(hash('sha256', 'tplmedia|' . $userId), 0, 16);
    $dir = dirname(__DIR__) . '/uploads/tplmedia/' . $userHash;
    if (!is_dir($dir) && !@mkdir($dir, 0755, true) && !is_dir($dir)) {
        jsonError(500, 'Unable to store the photo', 'storage_failed');
    }
    $mediaId = 'tm_' . bin2hex(random_bytes(8));
    $dest = $dir . '/' . $mediaId . '.webp';
    if (!@imagewebp($img, $dest, 84)) {
        imagedestroy($img);
        jsonError(500, 'Unable to store the photo', 'storage_failed');
    }
    imagedestroy($img);
    @chmod($dest, 0644);
    $url = '/uploads/tplmedia/' . $userHash . '/' . $mediaId . '.webp';
    $bytes = (int)filesize($dest);
    $pdo->prepare('INSERT INTO template_media (id, user_id, template_id, url, mime, bytes, width, height, card_id, created_at, deleted_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, NULL, ?, NULL)')
        ->execute([$mediaId, $userId, (string)$pkg['template_id'], $url, 'image/webp', $bytes, $w, $h, time()]);
    jsonSuccess(['media_id' => $mediaId, 'url' => $url, 'bytes' => $bytes, 'width' => $w, 'height' => $h], 201);
}

if ($action === 'delete') {
    requireHttpMethod(['POST']);
    $body = readJsonBody(4096);
    $url = sanitizeStringInput($body['url'] ?? '', 255);
    if (preg_match(TPL_MEDIA_URL_PATTERN, $url) !== 1) {
        jsonError(400, 'Invalid media reference', 'invalid_media_id');
    }
    $stmt = $pdo->prepare('SELECT id, card_id FROM template_media WHERE url = ? AND user_id = ? AND deleted_at IS NULL LIMIT 1');
    $stmt->execute([$url, $userId]);
    $row = $stmt->fetch(PDO::FETCH_ASSOC);
    if (!$row) {
        jsonSuccess(['deleted' => true]);
    }
    if (!empty($row['card_id'])) {
        // Keep the published card intact; the photo is simply detached from the draft by the template.
        jsonSuccess(['deleted' => false, 'retained_for_published_card' => true]);
    }
    $pdo->prepare('UPDATE template_media SET deleted_at = ? WHERE id = ?')->execute([time(), $row['id']]);
    @unlink(dirname(__DIR__) . $url);
    jsonSuccess(['deleted' => true]);
}

if ($action === 'list') {
    requireHttpMethod(['GET']);
    $templateId = preg_replace('/[^a-z0-9-]/', '', strtolower((string)($_GET['template_id'] ?? '')));
    $stmt = $pdo->prepare('SELECT id, url, bytes, width, height, card_id, created_at FROM template_media WHERE user_id = ? AND template_id = ? AND deleted_at IS NULL ORDER BY created_at DESC LIMIT 200');
    $stmt->execute([$userId, $templateId]);
    jsonSuccess(['media' => $stmt->fetchAll(PDO::FETCH_ASSOC)]);
}

jsonError(400, 'Unknown media action', 'unknown_action');
