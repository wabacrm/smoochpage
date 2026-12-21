<?php
declare(strict_types=1);

require_once __DIR__ . '/lib/bootstrap.php';
require_once __DIR__ . '/lib/auth.php';
require_once __DIR__ . '/lib/payments.php';
require_once __DIR__ . '/lib/meta_capi.php';
require_once __DIR__ . '/lib/referrals.php';

requireHttpMethod(['POST']);

$pdo = requireDbConnection();
$user = requireFirebaseUser($pdo);

$cfg = loadAppConfig();
$keySecret = trim((string)($cfg['razorpay_key_secret'] ?? ''));
if ($keySecret === '') {
    logApiError('razorpay_secret_missing');
    jsonError(500, 'Payment verification is not configured', 'razorpay_not_configured');
}

$body = readJsonBody(16384);
$orderId = sanitizeStringInput($body['razorpay_order_id'] ?? '', 64);
$paymentId = sanitizeStringInput($body['razorpay_payment_id'] ?? '', 64);
$signature = sanitizeStringInput($body['razorpay_signature'] ?? '', 128);

if ($orderId === '' || $paymentId === '' || $signature === '') {
    jsonError(400, 'Missing Razorpay payment verification fields', 'missing_fields');
}
if (preg_match('/^order_[A-Za-z0-9]+$/', $orderId) !== 1 || preg_match('/^pay_[A-Za-z0-9]+$/', $paymentId) !== 1) {
    jsonError(400, 'Malformed order or payment ID', 'malformed_ids');
}

$expectedSignature = hash_hmac('sha256', $orderId . '|' . $paymentId, $keySecret);
if (!hash_equals($expectedSignature, $signature)) {
    logApiError('razorpay_invalid_signature', null, ['order_id' => $orderId, 'user_id' => $user['id']]);
    jsonError(400, 'Invalid payment signature', 'invalid_signature');
}

try {
    $result = fulfillPaidOrder($pdo, $orderId, $paymentId, $signature, null, 'INR', $user['id']);
} catch (PaymentException $e) {
    jsonError($e->httpStatus, $e->getMessage(), $e->errorCode);
} catch (Throwable $e) {
    logApiError('razorpay_verify_tx_failed', $e, ['order_id' => $orderId, 'user_id' => $user['id']]);
    jsonError(500, 'Failed to finalize payment', 'payment_finalize_failed');
}

$entitlements = getUserEntitlementSummary($pdo, $user['id']);

// Record verified capture in Instagram Partner ledger (fee stays awaiting_reconciliation until webhook/API/admin supplies it).
try {
    $ordFeeStmt = $pdo->prepare('SELECT amount_paise FROM orders WHERE order_id = ? LIMIT 1');
    $ordFeeStmt->execute([$orderId]);
    $ordAmtPaise = (int)($ordFeeStmt->fetchColumn() ?: 0);
    referralRecordOrderCaptured($pdo, [
        'order_source' => 'template',
        'order_id' => $orderId,
        'payment_id' => $paymentId,
        'captured_paise' => $ordAmtPaise,
        'gateway_fee_paise' => null,
        'gateway_tax_paise' => null,
    ]);
} catch (Throwable $e) {
    logApiError('referral_verify_capture_failed', $e, ['order_id' => $orderId]);
}

if (empty($result['already_fulfilled'])) {
    $ordStmt = $pdo->prepare('SELECT amount_paise, currency, template_slug, plan FROM orders WHERE order_id = ? LIMIT 1');
    $ordStmt->execute([$orderId]);
    $ordRow = $ordStmt->fetch();
    $amtInr = $ordRow ? ((int)($ordRow['amount_paise'] ?? 0)) / 100 : 0.0;
    metaCapiSendPurchase($pdo, [
        'order_id' => $orderId,
        'value' => $amtInr,
        'currency' => (string)($ordRow['currency'] ?? 'INR'),
        'content_name' => (string)(($ordRow['template_slug'] ?? '') !== '' ? $ordRow['template_slug'] : ($result['plan'] ?? 'template')),
        'email' => (string)($user['email'] ?? ''),
        'user_id' => (string)($user['id'] ?? ''),
    ], $cfg);
}

jsonSuccess([
    'verified' => true,
    'order_id' => $result['order_id'],
    'payment_id' => $result['payment_id'],
    'plan' => $result['plan'],
    'purchase_id' => $result['purchase_id'],
    'already_fulfilled' => $result['already_fulfilled'],
    'entitlements' => $entitlements,
]);
