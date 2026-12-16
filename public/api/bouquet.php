<?php
declare(strict_types=1);

require_once __DIR__ . '/lib/bootstrap.php';
require_once __DIR__ . '/lib/auth.php';
require_once __DIR__ . '/lib/rate_limit.php';
require_once __DIR__ . '/lib/bouquet.php';

$action = sanitizeStringInput($_GET['action'] ?? 'catalog', 32);

if ($action === 'catalog') {
    requireHttpMethod(['GET']);
    jsonSuccess([
        'piece_price_paise' => BOUQUET_PIECE_PAISE,
        'custom_url_paise' => BOUQUET_CUSTOM_URL_PAISE,
        'varieties' => BOUQUET_ALLOWED_VARIETIES,
        'addons' => BOUQUET_ALLOWED_ADDONS,
        'wraps' => BOUQUET_ALLOWED_WRAPS,
        'studios' => BOUQUET_ALLOWED_STUDIOS,
    ]);
}

if ($action === 'price') {
    requireHttpMethod(['POST']);
    $body = readJsonBody(131072);
    $config = is_array($body['config'] ?? null) ? $body['config'] : $body;
    try {
        $validated = validateAndPriceBouquet($config);
        jsonSuccess(['pricing' => $validated['pricing']]);
    } catch (BouquetValidationException $e) {
        jsonError($e->httpStatus, $e->getMessage(), $e->errorCode);
    }
}

$pdo = requireDbConnection();

if ($action === 'recipient') {
    requireHttpMethod(['GET']);
    $slug = sanitizeStringInput($_GET['slug'] ?? '', 80);
    $token = sanitizeStringInput($_GET['token'] ?? ($_SERVER['HTTP_X_BOUQUET_UNLOCK_TOKEN'] ?? ''), 512);
    try {
        $data = bouquetGetPublicRecipient($pdo, $slug, $token);
        jsonSuccess($data);
    } catch (BouquetValidationException $e) {
        jsonError($e->httpStatus, $e->getMessage(), $e->errorCode);
    }
}

if ($action === 'unlock') {
    requireHttpMethod(['POST']);
    $body = readJsonBody(4096);
    $slug = sanitizeStringInput($body['slug'] ?? '', 80);
    $pin = (string)($body['pin'] ?? '');
    if ($slug === '' || trim($pin) === '') {
        jsonError(400, 'Slug and PIN are required', 'missing_fields');
    }
    try {
        $result = bouquetVerifyPinAndIssueToken($pdo, $slug, $pin, getUnlockIpHash());
        jsonSuccess($result);
    } catch (BouquetValidationException $e) {
        jsonError($e->httpStatus, $e->getMessage(), $e->errorCode);
    }
}

$user = requireFirebaseUser($pdo);

if ($action === 'save_draft') {
    requireHttpMethod(['POST']);
    $body = readJsonBody(131072);
    $draftId = isset($body['id']) ? (string)$body['id'] : null;
    $config = is_array($body['config'] ?? null) ? $body['config'] : [];
    $pinPlain = isset($body['pin']) ? (string)$body['pin'] : null;
    $pinEnabledInput = array_key_exists('pin_enabled', $body) ? (bool)$body['pin_enabled'] : null;
    try {
        $saved = bouquetSaveDraft($pdo, $user, $draftId, $config, $pinPlain, $pinEnabledInput);
        jsonSuccess($saved);
    } catch (BouquetValidationException $e) {
        jsonError($e->httpStatus, $e->getMessage(), $e->errorCode);
    }
}

if ($action === 'get_draft') {
    requireHttpMethod(['GET']);
    $draftId = sanitizeStringInput($_GET['id'] ?? '', 32);
    if ($draftId === '') {
        jsonError(400, 'Draft ID is required', 'invalid_id');
    }
    try {
        $bouquet = bouquetGetDraft($pdo, $user, $draftId);
        jsonSuccess(['bouquet' => $bouquet]);
    } catch (BouquetValidationException $e) {
        jsonError($e->httpStatus, $e->getMessage(), $e->errorCode);
    }
}

if ($action === 'list_drafts') {
    requireHttpMethod(['GET']);
    $stmt = $pdo->prepare('SELECT id, recipient_name, recipient_slug, piece_count, price_paise, payment_status, is_published, updated_at FROM bouquet_creations WHERE user_id = ? ORDER BY updated_at DESC LIMIT 30');
    $stmt->execute([$user['id']]);
    jsonSuccess(['drafts' => $stmt->fetchAll(PDO::FETCH_ASSOC)]);
}

jsonError(400, 'Unknown bouquet action', 'unknown_action');
