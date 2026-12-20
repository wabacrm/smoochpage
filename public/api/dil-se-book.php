<?php
declare(strict_types=1);

require_once __DIR__ . '/lib/bootstrap.php';
require_once __DIR__ . '/lib/dil_se_book.php';

$pdo = requireDbConnection();
$cfg = loadAppConfig();
$action = sanitizeStringInput($_GET['action'] ?? '', 32);

try {
    if ($action === 'create_draft') {
        requireHttpMethod(['POST']);
        $body = readJsonBody(8192);
        jsonSuccess(['order' => dsbCreateDraft($pdo, $body)]);
    }

    if ($action === 'get_edit') {
        requireHttpMethod(['GET']);
        dsbEnsureSchema($pdo);
        $editToken = sanitizeStringInput($_GET['edit_token'] ?? '', 64);
        $row = dsbRowByEditToken($pdo, $editToken);
        if (!$row) {
            jsonError(404, 'Book not found for this edit link.', 'not_found');
        }
        jsonSuccess(['order' => dsbFormatOwnerRecord($row)]);
    }

    if ($action === 'save_draft') {
        requireHttpMethod(['POST']);
        $body = readJsonBody(262144);
        $editToken = sanitizeStringInput($body['editToken'] ?? '', 64);
        jsonSuccess(['order' => dsbSaveDraft($pdo, $editToken, $body)]);
    }

    if ($action === 'check_slug') {
        requireHttpMethod(['GET']);
        $slug = sanitizeStringInput($_GET['slug'] ?? '', 40);
        $editToken = sanitizeStringInput($_GET['edit_token'] ?? '', 64);
        jsonSuccess(dsbCheckSlug($pdo, $slug, $editToken));
    }

    if ($action === 'upload_photo') {
        requireHttpMethod(['POST']);
        dsbEnsureSchema($pdo);
        $editToken = sanitizeStringInput($_POST['editToken'] ?? '', 64);
        $slot = preg_replace('/[^a-zA-Z0-9_-]/', '', (string)($_POST['slot'] ?? '')) ?? '';
        $row = dsbRowByEditToken($pdo, $editToken);
        if (!$row || $slot === '') {
            jsonError(403, 'Invalid book edit token or slot.', 'invalid_upload_context');
        }
        if (empty($_FILES['file']) || !is_array($_FILES['file'])) {
            jsonError(400, 'No image uploaded.', 'missing_file');
        }
        $file = $_FILES['file'];
        if (($file['error'] ?? UPLOAD_ERR_NO_FILE) !== UPLOAD_ERR_OK) {
            jsonError(400, 'Upload failed or exceeded limit.', 'upload_error');
        }
        $size = (int)($file['size'] ?? 0);
        if ($size <= 0 || $size > 5 * 1024 * 1024) {
            jsonError(400, 'Image must be under 5 MB.', 'invalid_file_size');
        }
        $tmp = (string)($file['tmp_name'] ?? '');
        if ($tmp === '' || !is_uploaded_file($tmp)) {
            jsonError(400, 'Invalid upload source.', 'invalid_upload');
        }
        $finfo = new finfo(FILEINFO_MIME_TYPE);
        $mime = (string)$finfo->file($tmp);
        if (!in_array($mime, ['image/jpeg', 'image/png', 'image/webp'], true)) {
            jsonError(400, 'Only JPEG, PNG, and WebP images are allowed.', 'unsupported_mime');
        }

        $dirHash = substr(hash('sha256', (string)$row['token']), 0, 16);
        $targetDir = dirname(__DIR__) . '/uploads/dsb/' . $dirHash;
        if (!is_dir($targetDir) && !@mkdir($targetDir, 0755, true) && !is_dir($targetDir)) {
            jsonError(500, 'Could not create upload folder.', 'storage_error');
        }
        $name = 'p_' . bin2hex(random_bytes(8));
        $ext = 'webp';
        $dest = $targetDir . '/' . $name . '.' . $ext;
        $gdOk = false;
        if (function_exists('imagecreatefromstring')) {
            $raw = @file_get_contents($tmp);
            $img = is_string($raw) ? @imagecreatefromstring($raw) : false;
            if ($img !== false) {
                if (function_exists('imagewebp')) {
                    imagepalettetotruecolor($img);
                    imagealphablending($img, true);
                    imagesavealpha($img, true);
                    $gdOk = @imagewebp($img, $dest, 84);
                } elseif (function_exists('imagejpeg')) {
                    $ext = 'jpg';
                    $dest = $targetDir . '/' . $name . '.jpg';
                    $gdOk = @imagejpeg($img, $dest, 86);
                }
                imagedestroy($img);
            }
        }
        if (!$gdOk) {
            $map = ['image/jpeg' => 'jpg', 'image/png' => 'png', 'image/webp' => 'webp'];
            $ext = $map[$mime];
            $dest = $targetDir . '/' . $name . '.' . $ext;
            if (!@move_uploaded_file($tmp, $dest)) {
                jsonError(500, 'Could not save uploaded image.', 'storage_error');
            }
        }
        @chmod($dest, 0644);
        $url = '/uploads/dsb/' . $dirHash . '/' . $name . '.' . $ext;

        $photos = dsbJsonDecode($row['photos_json'], []);
        if (!is_array($photos)) $photos = [];
        $photos[substr($slot, 0, 32)] = $url;
        $pdo->prepare('UPDATE dil_se_book_orders SET photos_json = ?, updated_at = ? WHERE edit_token = ?')
            ->execute([json_encode($photos, JSON_UNESCAPED_SLASHES), time(), $editToken]);

        jsonSuccess(['url' => $url, 'slot' => $slot]);
    }

    if ($action === 'upload_audio') {
        requireHttpMethod(['POST']);
        dsbEnsureSchema($pdo);
        $editToken = sanitizeStringInput($_POST['editToken'] ?? '', 64);
        $row = dsbRowByEditToken($pdo, $editToken);
        if (!$row) {
            jsonError(403, 'Invalid book edit token.', 'invalid_upload_context');
        }
        if (empty($_FILES['file']) || !is_array($_FILES['file'])) {
            jsonError(400, 'No audio file uploaded.', 'missing_file');
        }
        $file = $_FILES['file'];
        if (($file['error'] ?? UPLOAD_ERR_NO_FILE) !== UPLOAD_ERR_OK) {
            jsonError(400, 'Audio upload failed or exceeded limit.', 'upload_error');
        }
        $size = (int)($file['size'] ?? 0);
        if ($size <= 0 || $size > 15 * 1024 * 1024) {
            jsonError(400, 'Audio must be under 15 MB.', 'invalid_file_size');
        }
        $tmp = (string)($file['tmp_name'] ?? '');
        if ($tmp === '' || !is_uploaded_file($tmp)) {
            jsonError(400, 'Invalid upload source.', 'invalid_upload');
        }
        $origName = mb_substr(basename((string)($file['name'] ?? 'audio.mp3')), 0, 120);
        $ext = strtolower(pathinfo($origName, PATHINFO_EXTENSION));
        if (!in_array($ext, ['mp3', 'm4a', 'wav', 'ogg', 'webm', 'mp4'], true)) {
            jsonError(400, 'Unsupported audio format.', 'unsupported_audio');
        }

        $dirHash = substr(hash('sha256', (string)$row['token']), 0, 16);
        $targetDir = dirname(__DIR__) . '/uploads/dsb_audio/' . $dirHash;
        if (!is_dir($targetDir) && !@mkdir($targetDir, 0755, true) && !is_dir($targetDir)) {
            jsonError(500, 'Could not create audio folder.', 'storage_error');
        }
        $destName = 'a_' . bin2hex(random_bytes(8)) . '.' . $ext;
        $dest = $targetDir . '/' . $destName;
        if (!@move_uploaded_file($tmp, $dest)) {
            jsonError(500, 'Could not save audio file.', 'storage_error');
        }
        @chmod($dest, 0644);
        $url = '/uploads/dsb_audio/' . $dirHash . '/' . $destName;
        $pdo->prepare('UPDATE dil_se_book_orders SET song_name = ?, song_url = ?, updated_at = ? WHERE edit_token = ?')
            ->execute([$origName, $url, time(), $editToken]);

        jsonSuccess(['url' => $url, 'songName' => $origName]);
    }

    if ($action === 'price') {
        requireHttpMethod(['POST']);
        dsbEnsureSchema($pdo);
        $body = readJsonBody(16384);
        $editToken = sanitizeStringInput($body['editToken'] ?? '', 64);
        $row = dsbRowByEditToken($pdo, $editToken);
        if (!$row) {
            jsonError(404, 'Draft not found.', 'not_found');
        }
        jsonSuccess(['pricing' => dsbComputePricing($pdo, $row, $body)]);
    }

    if ($action === 'create_checkout') {
        requireHttpMethod(['POST']);
        $body = readJsonBody(262144);
        $editToken = sanitizeStringInput($body['editToken'] ?? '', 64);
        jsonSuccess(dsbCreateCheckoutOrder($pdo, $cfg, $editToken, $body));
    }

    if ($action === 'verify_payment') {
        requireHttpMethod(['POST']);
        $body = readJsonBody(8192);
        $orderId = sanitizeStringInput($body['razorpay_order_id'] ?? '', 64);
        $paymentId = sanitizeStringInput($body['razorpay_payment_id'] ?? '', 64);
        $signature = trim((string)($body['razorpay_signature'] ?? ''));
        $order = dsbVerifyAndFulfillPayment($pdo, $cfg, $orderId, $paymentId, $signature);
        jsonSuccess(['order' => $order]);
    }

    if ($action === 'get_order') {
        requireHttpMethod(['GET']);
        $token = sanitizeStringInput($_GET['token'] ?? '', 40);
        $unlock = sanitizeStringInput($_GET['unlock'] ?? '', 256);
        jsonSuccess(['order' => dsbGetPublicOrder($pdo, $cfg, $token, $unlock)]);
    }

    if ($action === 'unlock') {
        requireHttpMethod(['POST']);
        $body = readJsonBody(4096);
        $token = sanitizeStringInput($body['token'] ?? '', 40);
        $code = (string)($body['code'] ?? '');
        jsonSuccess(dsbUnlockOrder($pdo, $cfg, $token, $code, getUnlockIpHash()));
    }

    if ($action === 'reply') {
        requireHttpMethod(['POST']);
        $body = readJsonBody(4096);
        $token = sanitizeStringInput($body['token'] ?? '', 40);
        $kind = sanitizeStringInput($body['kind'] ?? 'hug', 24);
        $text = (string)($body['text'] ?? 'Loved the book. Sending a hug back.');
        jsonSuccess(dsbRecordReply($pdo, $token, $kind, $text));
    }

    jsonError(400, 'Unknown action', 'unknown_action');
} catch (DsbException $e) {
    jsonError($e->httpStatus, $e->getMessage(), $e->errorCode);
}
