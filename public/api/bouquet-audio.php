<?php
declare(strict_types=1);

require_once __DIR__ . '/lib/bootstrap.php';
require_once __DIR__ . '/lib/auth.php';
require_once __DIR__ . '/lib/bouquet.php';

$action = sanitizeStringInput($_GET['action'] ?? 'stream', 24);
$pdo = requireDbConnection();
$storageRoot = __DIR__ . '/storage/bouquet_audio';

if ($action === 'upload') {
    requireHttpMethod(['POST']);
    $user = requireFirebaseUser($pdo);
    $bouquetId = preg_replace('/[^a-zA-Z0-9_-]/', '', (string)($_POST['bouquet_id'] ?? ''));
    if ($bouquetId === '') {
        jsonError(400, 'Save your bouquet draft before uploading audio', 'missing_bouquet_id');
    }

    $stmt = $pdo->prepare('SELECT id, user_id, audio_url, payment_status FROM bouquet_creations WHERE id = ? LIMIT 1');
    $stmt->execute([$bouquetId]);
    $bouquet = $stmt->fetch(PDO::FETCH_ASSOC);
    if (!$bouquet) {
        jsonError(404, 'Bouquet draft not found', 'not_found');
    }
    if ((string)$bouquet['user_id'] !== (string)$user['id']) {
        jsonError(403, 'Forbidden', 'forbidden');
    }
    if (in_array((string)$bouquet['payment_status'], ['paid', 'refunded'], true)) {
        jsonError(409, 'Paid or refunded bouquet audio cannot be modified', 'already_paid');
    }

    $file = !empty($_FILES['file']) && is_array($_FILES['file'])
        ? $_FILES['file']
        : (!empty($_FILES['audio']) && is_array($_FILES['audio']) ? $_FILES['audio'] : null);
    if ($file === null) {
        jsonError(400, 'No audio file uploaded', 'missing_file');
    }
    if (($file['error'] ?? UPLOAD_ERR_NO_FILE) !== UPLOAD_ERR_OK) {
        jsonError(400, 'Audio upload failed or exceeded server limit', 'upload_error');
    }
    $tmpPath = (string)($file['tmp_name'] ?? '');
    if ($tmpPath === '' || !is_uploaded_file($tmpPath)) {
        jsonError(400, 'Invalid upload source', 'invalid_upload');
    }

    try {
        $meta = bouquetValidateAudioUpload($tmpPath, (int)($file['size'] ?? 0));
    } catch (BouquetValidationException $e) {
        jsonError($e->httpStatus, $e->getMessage(), $e->errorCode);
    }

    $userDirHash = substr(hash('sha256', (string)$user['id']), 0, 16);
    $userDir = $storageRoot . '/' . $userDirHash;
    if (!is_dir($userDir) && !@mkdir($userDir, 0750, true) && !is_dir($userDir)) {
        jsonError(500, 'Failed to initialize audio storage', 'storage_init_failed');
    }

    $fileId = 'aud_' . bin2hex(random_bytes(8)) . '.' . $meta['ext'];
    $destPath = $userDir . '/' . $fileId;
    if (!@move_uploaded_file($tmpPath, $destPath)) {
        jsonError(500, 'Failed to store uploaded audio', 'storage_failed');
    }
    @chmod($destPath, 0640);

    // Delete previous audio file if replacing
    if (!empty($bouquet['audio_url'])) {
        $oldRel = basename((string)$bouquet['audio_url']);
        if (preg_match('/^aud_[a-f0-9]{16}\.(mp3|wav|ogg)$/', $oldRel) === 1 && is_file($userDir . '/' . $oldRel)) {
            @unlink($userDir . '/' . $oldRel);
        }
    }

    $storedRef = $userDirHash . '/' . $fileId;
    $bytes = (int)@filesize($destPath);
    $pdo->prepare('UPDATE bouquet_creations SET audio_url = ?, audio_mime = ?, audio_bytes = ?, updated_at = ? WHERE id = ? AND user_id = ?')
        ->execute([$storedRef, $meta['mime'], $bytes, time(), $bouquetId, $user['id']]);

    jsonSuccess([
        'audio_url' => '/api/bouquet-audio.php?action=stream&id=' . rawurlencode($bouquetId) . '&token=' . rawurlencode(bouquetIssueUnlockToken($bouquetId)),
        'mime' => $meta['mime'],
        'bytes' => $bytes,
    ], 201);
}

if ($action === 'stream') {
    requireHttpMethod(['GET']);
    $slug = sanitizeStringInput($_GET['slug'] ?? '', 80);
    $id = preg_replace('/[^a-zA-Z0-9_-]/', '', (string)($_GET['id'] ?? ''));
    $token = sanitizeStringInput($_GET['token'] ?? ($_SERVER['HTTP_X_BOUQUET_UNLOCK_TOKEN'] ?? ''), 512);

    $row = null;
    if ($slug !== '') {
        $stmt = $pdo->prepare('SELECT id, audio_url, audio_mime, pin_enabled, is_published, payment_status FROM bouquet_creations WHERE recipient_slug = ? LIMIT 1');
        $stmt->execute([$slug]);
        $row = $stmt->fetch(PDO::FETCH_ASSOC);
        if (!$row || !(bool)$row['is_published'] || (string)$row['payment_status'] !== 'paid') {
            jsonError(404, 'Audio not found', 'not_found');
        }
        if ((bool)$row['pin_enabled'] && !bouquetVerifyUnlockToken($token, (string)$row['id'])) {
            jsonError(403, 'PIN verification required', 'pin_required');
        }
    } elseif ($id !== '') {
        if ($token !== '' && bouquetVerifyUnlockToken($token, $id)) {
            $stmt = $pdo->prepare('SELECT id, user_id, audio_url, audio_mime FROM bouquet_creations WHERE id = ? LIMIT 1');
            $stmt->execute([$id]);
            $row = $stmt->fetch(PDO::FETCH_ASSOC);
            if (!$row) {
                jsonError(404, 'Audio not found', 'not_found');
            }
        } else {
            $user = requireFirebaseUser($pdo);
            $stmt = $pdo->prepare('SELECT id, user_id, audio_url, audio_mime FROM bouquet_creations WHERE id = ? LIMIT 1');
            $stmt->execute([$id]);
            $row = $stmt->fetch(PDO::FETCH_ASSOC);
            if (!$row || (string)$row['user_id'] !== (string)$user['id']) {
                jsonError(403, 'Forbidden', 'forbidden');
            }
        }
    } else {
        jsonError(400, 'Bouquet reference required', 'missing_ref');
    }

    $rel = (string)($row['audio_url'] ?? '');
    if (preg_match('#^[a-f0-9]{16}/aud_[a-f0-9]{16}\.(mp3|wav|ogg)$#', $rel) !== 1) {
        jsonError(404, 'No audio attached', 'no_audio');
    }
    $fullPath = $storageRoot . '/' . $rel;
    if (!is_file($fullPath)) {
        jsonError(404, 'Audio file missing', 'missing_file');
    }

    $mime = (string)($row['audio_mime'] ?: 'audio/mpeg');
    header_remove('Content-Type');
    header('Content-Type: ' . $mime);
    header('Content-Length: ' . (string)filesize($fullPath));
    header('Accept-Ranges: bytes');
    header('X-Content-Type-Options: nosniff');
    readfile($fullPath);
    exit;
}

if ($action === 'delete') {
    requireHttpMethod(['POST']);
    $user = requireFirebaseUser($pdo);
    $body = readJsonBody(4096);
    $bouquetId = preg_replace('/[^a-zA-Z0-9_-]/', '', (string)($body['bouquet_id'] ?? ''));
    $stmt = $pdo->prepare('SELECT id, user_id, audio_url, payment_status FROM bouquet_creations WHERE id = ? LIMIT 1');
    $stmt->execute([$bouquetId]);
    $row = $stmt->fetch(PDO::FETCH_ASSOC);
    if (!$row || (string)$row['user_id'] !== (string)$user['id']) {
        jsonError(403, 'Forbidden', 'forbidden');
    }
    if (in_array((string)$row['payment_status'], ['paid', 'refunded'], true)) {
        jsonError(409, 'Paid or refunded bouquet audio cannot be deleted by owner', 'already_paid');
    }
    $rel = (string)($row['audio_url'] ?? '');
    if (preg_match('#^[a-f0-9]{16}/aud_[a-f0-9]{16}\.(mp3|wav|ogg)$#', $rel) === 1 && is_file($storageRoot . '/' . $rel)) {
        @unlink($storageRoot . '/' . $rel);
    }
    $pdo->prepare('UPDATE bouquet_creations SET audio_url = NULL, audio_mime = NULL, audio_bytes = 0, updated_at = ? WHERE id = ?')
        ->execute([time(), $bouquetId]);
    jsonSuccess(['deleted' => true]);
}

jsonError(400, 'Unknown audio action', 'unknown_action');
