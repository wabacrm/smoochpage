<?php
declare(strict_types=1);

require_once __DIR__ . '/lib/bootstrap.php';
require_once __DIR__ . '/lib/auth.php';
require_once __DIR__ . '/lib/payments.php';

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
    CURLOPT_TIMEOUT => 12,
    CURLOPT_CONNECTTIMEOUT => 5,
    CURLOPT_USERPWD => $keyId . ':' . $keySecret,
    CURLOPT_HTTPHEADER => ['Content-Type: application/json'],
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
$pdo->beginTransaction();
try {
    $stmt = $pdo->prepare(
        'INSERT INTO orders (
            order_id, user_id, user_email, plan, order_type, template_slug,
            original_amount_paise, subscription_id, subscription_plan_code, subscription_discount_paise,
            coupon_code, discount_paise, discount_source, amount_paise, currency, receipt, status, created_at
         ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)'
    );
    $stmt->execute([
        $orderId,
        $user['id'],
        $user['email'],
        $pricing['plan'],
        $pricing['order_type'],
        $resolvedSlug,
        $pricing['original_amount_paise'],
        $pricing['subscription_id'],
        $pricing['subscription_plan_code'],
        $pricing['subscription_discount_paise'],
        $pricing['coupon_code'],
        $pricing['discount_paise'],
        $pricing['discount_source'],
        $amountPaise,
        'INR',
        $receipt,
        'created',
        $now,
    ]);

    if (!empty($pricing['subscription_id']) && (int)$pricing['subscription_discount_paise'] > 0) {
        $reservedOk = reserveSubscriptionDiscountForOrder(
            $pdo,
            $orderId,
            (string)$pricing['subscription_id'],
            (string)$user['id'],
            (int)$pricing['subscription_discount_paise'],
            $now
        );
        if (!$reservedOk) {
            $pdo->rollBack();
            jsonError(409, 'Your subscription discount quota was reserved by another checkout session. Please retry.', 'discount_quota_exhausted');
        }
    }
    $pdo->commit();
} catch (Throwable $e) {
    if ($pdo->inTransaction()) {
        $pdo->rollBack();
    }
    // Graceful fallback if new Module 1 columns are not yet migrated
    $stmt = $pdo->prepare(
        'INSERT INTO orders (order_id, user_id, user_email, plan, template_slug, coupon_code, discount_paise, amount_paise, currency, receipt, status, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)'
    );
    $stmt->execute([
        $orderId,
        $user['id'],
        $user['email'],
        $pricing['plan'],
        $resolvedSlug,
        $pricing['coupon_code'],
        $pricing['discount_paise'],
        $amountPaise,
        'INR',
        $receipt,
        'created',
        $now,
    ]);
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
