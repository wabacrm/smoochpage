<?php
declare(strict_types=1);

require_once __DIR__ . '/lib/bootstrap.php';
require_once __DIR__ . '/lib/auth.php';

$pdo = requireDbConnection();
$user = requireFirebaseUser($pdo);
$action = sanitizeStringInput($_GET['action'] ?? 'upload', 24);

$userDirHash = substr(hash('sha256', (string)$user['id']), 0, 16);
$uploadBaseDir = dirname(__DIR__) . '/uploads/media/' . $userDirHash;

function ensureUserMediaDir(string $dir): void {
    if (!is_dir($dir)) {
        if (!@mkdir($dir, 0755, true) && !is_dir($dir)) {
            jsonError(500, 'Unable to initialize media directory', 'media_dir_failed');
        }
    }
    @chmod(dirname($dir), 0755);
    @chmod($dir, 0755);
}

if ($action === 'upload') {
    requireHttpMethod(['POST']);

    if (empty($_FILES['file']) || !is_array($_FILES['file'])) {
        jsonError(400, 'No media file uploaded', 'missing_file');
    }

    $file = $_FILES['file'];
    if (($file['error'] ?? UPLOAD_ERR_NO_FILE) !== UPLOAD_ERR_OK) {
        jsonError(400, 'File upload failed or exceeded server limit', 'upload_error');
    }

    $size = (int)($file['size'] ?? 0);
    if ($size <= 0 || $size > 5 * 1024 * 1024) {
        jsonError(400, 'Image must be between 1 byte and 5 MB', 'invalid_file_size');
    }

    $tmpPath = (string)($file['tmp_name'] ?? '');
    if ($tmpPath === '' || !is_uploaded_file($tmpPath)) {
        jsonError(400, 'Invalid upload source', 'invalid_upload');
    }

    $finfo = new finfo(FILEINFO_MIME_TYPE);
    $mime = (string)$finfo->file($tmpPath);
    $allowedMimes = ['image/jpeg', 'image/png', 'image/webp'];
    if (!in_array($mime, $allowedMimes, true)) {
        jsonError(400, 'Only JPEG, PNG, and WebP images are supported', 'unsupported_mime');
    }

    ensureUserMediaDir($uploadBaseDir);

    // Enforce bounded per-user media file count (max 40 files)
    $existingFiles = glob($uploadBaseDir . '/med_*') ?: [];
    if (count($existingFiles) >= 40) {
        jsonError(429, 'Media storage limit reached for this account', 'media_limit_reached');
    }

    $randId = 'med_' . bin2hex(random_bytes(8));
    $destExt = 'webp';
    $destPath = $uploadBaseDir . '/' . $randId . '.' . $destExt;

    // Re-encode via GD to strip EXIF/GPS metadata and optimize size
    $gdOk = false;
    if (function_exists('imagecreatefromstring')) {
        $rawBytes = @file_get_contents($tmpPath);
        $img = is_string($rawBytes) ? @imagecreatefromstring($rawBytes) : false;
        if ($img !== false) {
            if (function_exists('imagewebp')) {
                imagepalettetotruecolor($img);
                imagealphablending($img, true);
                imagesavealpha($img, true);
                $gdOk = @imagewebp($img, $destPath, 84);
            } elseif (function_exists('imagejpeg')) {
                $destExt = 'jpg';
                $destPath = $uploadBaseDir . '/' . $randId . '.jpg';
                $gdOk = @imagejpeg($img, $destPath, 86);
            }
            imagedestroy($img);
        }
    }

    if (!$gdOk) {
        $extMap = ['image/jpeg' => 'jpg', 'image/png' => 'png', 'image/webp' => 'webp'];
        $destExt = $extMap[$mime];
        $destPath = $uploadBaseDir . '/' . $randId . '.' . $destExt;
        if (!@move_uploaded_file($tmpPath, $destPath)) {
            jsonError(500, 'Failed to store uploaded image', 'storage_failed');
        }
    }

    @chmod($destPath, 0644);
    $publicUrl = '/uploads/media/' . $userDirHash . '/' . $randId . '.' . $destExt;

    jsonSuccess([
        'media_id' => $randId,
        'url' => $publicUrl,
        'bytes' => (int)@filesize($destPath),
    ], 201);
}

if ($action === 'delete') {
    requireHttpMethod(['POST']);
    $body = readJsonBody(4096);
    $rawUrl = sanitizeStringInput($body['url'] ?? '', 255);
    $fileName = basename($rawUrl);
    if (preg_match('/^med_[a-f0-9]{16}\.(webp|jpg|png)$/', $fileName) !== 1) {
        jsonError(400, 'Invalid media identifier', 'invalid_media_id');
    }

    // Scoped strictly to this authenticated user's hashed folder (prevents IDOR & traversal)
    $targetPath = $uploadBaseDir . '/' . $fileName;
    if (is_file($targetPath)) {
        @unlink($targetPath);
    }
    jsonSuccess(['deleted' => true]);
}

jsonError(400, 'Unknown media action', 'unknown_action');
