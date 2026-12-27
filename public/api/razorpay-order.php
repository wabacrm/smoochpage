<?php
declare(strict_types=1);

require_once __DIR__ . '/lib/bootstrap.php';
require_once __DIR__ . '/lib/auth.php';
require_once __DIR__ . '/lib/payments.php';
require_once __DIR__ . '/lib/referrals.php';

requireHttpMethod(['POST']);

$pdo = requireDbConnection();
$user = requireFirebaseUser($pdo);

$cfg = loadAppConfig();
$keyId = trim((string)($cfg['razorpay_key_id'] ?? ''));
$keySecret = trim((string)($cfg['razorpay_key_secret'] ?? ''));

if ($keyId === '' || $keySecret === '') {
    logApiError('razorpay_config_missing');
    jsonError(500, 'Payment gateway is not configured on server', 'razorpay_not_configured');
}

$body = readJsonBody(32768);
$plan = sanitizeStringInput($body['plan'] ?? 'pro_card', 32);
$purchaseType = sanitizeStringInput($body['purchase_type'] ?? '', 24);
$couponCode = sanitizeStringInput($body['coupon'] ?? '', 32);
$templateSlug = sanitizeStringInput($body['template_slug'] ?? '', 64);

try {
    $pricing = resolveOrderPricing(
        $pdo,
        $plan,
        $couponCode,
        $templateSlug !== '' ? $templateSlug : null,
        $purchaseType !== '' ? $purchaseType : null,
        $user['id']
    );
} catch (PaymentException $e) {
    jsonError($e->httpStatus, $e->getMessage(), $e->errorCode);
}

$receipt = 'smp_' . substr(bin2hex(random_bytes(8)), 0, 14);
$amountPaise = $pricing['amount_paise'];

$ch = curl_init('https://api.razorpay.com/v1/orders');
curl_setopt_array($ch, [
    CURLOPT_RETURNTRANSFER => true,
    CURLOPT_POST => true,
    CURLOPT_TIMEOUT => 20,
    CURLOPT_CONNECTTIMEOUT => 8,
    CURLOPT_USERPWD => $keyId . ':' . $keySecret,
    CURLOPT_HTTPHEADER => ['Content-Type: application/json', 'Expect:'],
    CURLOPT_POSTFIELDS => json_encode([
        'amount' => $amountPaise,
        'currency' => 'INR',
        'receipt' => $receipt,
        'notes' => [
            'plan' => $pricing['plan'],
            'user_id' => $user['id'],
            'platform' => 'smoochpage.store',
        ],
    ]),
]);

$response = curl_exec($ch);
$httpCode = (int)curl_getinfo($ch, CURLINFO_HTTP_CODE);
$curlErr = curl_error($ch);
curl_close($ch);

if (!is_string($response) || $httpCode >= 400 || $httpCode === 0) {
    logApiError('razorpay_order_create_failed', null, ['http' => $httpCode, 'curl_err' => $curlErr]);
    jsonError(502, 'Failed to create Razorpay order', 'razorpay_order_failed');
}

$order = json_decode($response, true);
$orderId = is_array($order) ? (string)($order['id'] ?? '') : '';
if ($orderId === '' || preg_match('/^order_[A-Za-z0-9]+$/', $orderId) !== 1) {
    logApiError('razorpay_invalid_order_response');
    jsonError(502, 'Invalid order response from Razorpay', 'razorpay_invalid_response');
}

$resolvedSlug = $pricing['template_slug'] ?? ($templateSlug !== '' ? $templateSlug : null);
$now = time();
try {
    persistOrderWithReservation(
        $pdo,
        $orderId,
        (string)$user['id'],
        (string)$user['email'],
        $pricing,
        $resolvedSlug,
        $receipt,
        $now
    );
} catch (PaymentException $e) {
    jsonError($e->httpStatus, $e->getMessage(), $e->errorCode);
} catch (Throwable $e) {
    logApiError('razorpay_order_persist_failed', $e, ['order_id' => $orderId, 'user_id' => $user['id']]);
    jsonError(500, 'Failed to save payment order cleanly', 'order_persist_failed');
}

// Capture immutable Instagram Partner attribution snapshot at order creation (never blocks checkout).
try {
    referralSnapshotOrderAttribution($pdo, [
        'order_source' => 'template',
        'order_id' => $orderId,
        'user_id' => (string)$user['id'],
        'order_type' => (string)$pricing['order_type'],
        'product_slug' => $resolvedSlug,
        'amount_paise' => $amountPaise,
        'visitor_token' => referralExtractVisitorCookie($_COOKIE),
        'cfg' => $cfg,
        'now' => $now,
    ]);
} catch (Throwable $e) {
    logApiError('referral_order_snapshot_failed', $e, ['order_id' => $orderId]);
}

jsonSuccess([
    'order_id' => $orderId,
    'amount' => $amountPaise,
    'original_amount' => $pricing['original_amount_paise'],
    'discount_amount' => $pricing['discount_paise'],
    'subscription_discount' => $pricing['subscription_discount_paise'],
    'coupon_discount' => $pricing['coupon_discount_paise'],
    'discount_source' => $pricing['discount_source'],
    'currency' => 'INR',
    'key_id' => $keyId,
    'order_type' => $pricing['order_type'],
    'plan' => $pricing['plan'],
    'template_slug' => $resolvedSlug,
    'label' => $pricing['label'],
]);
