<?php
declare(strict_types=1);

require_once __DIR__ . '/lib/bootstrap.php';
require_once __DIR__ . '/lib/special_orders.php';

requireHttpMethod(['POST']);
header('Cache-Control: no-store');
$action = sanitizeStringInput($_GET['action'] ?? '', 24);
$body = readJsonBody($action === 'save' ? 2097152 : 8192);
$pdo = requireDbConnection();
$cfg = loadAppConfig();
$now = time();

try {
    ensureSpecialGiftTables($pdo);
    switch ($action) {
        case 'save':
            jsonSuccess(specialSave($pdo, $body, getUnlockIpHash(), $now));
        case 'coupon':
            jsonSuccess(specialCheckCoupon($pdo, $body, $now));
        case 'create_order':
            jsonSuccess(specialCreateOrder($pdo, $body, $cfg, getUnlockIpHash(), $now));
        case 'verify':
            $orderId = sanitizeStringInput($body['razorpay_order_id'] ?? '', 64);
            $paymentId = sanitizeStringInput($body['razorpay_payment_id'] ?? '', 64);
            $signature = is_string($body['razorpay_signature'] ?? null) ? $body['razorpay_signature'] : '';
            // Razorpay signs this exact order and payment, and the order's price was set here.
            if (!bouquetVerifyRazorpaySignature($orderId, $paymentId, $signature, trim((string)($cfg['razorpay_key_secret'] ?? '')))) {
                jsonError(400, 'We couldn’t confirm that payment. If money left your account, please don’t pay again.', 'invalid_signature');
            }
            $done = specialComplete($pdo, $orderId, $paymentId, null, $now);
            jsonSuccess(['url' => specialUrl($done['gift']), 'email' => $done['order']['email'], 'email_sent' => $done['email_sent']]);
        case 'status':
            $status = specialStatus($pdo, $body['id'] ?? null, $body['token'] ?? null);
            if (($status['email_sent'] ?? true) === false) {
                $status['email_sent'] = specialSendEmail($pdo, $status['order_id'], $now);
            }
            unset($status['order_id']);
            jsonSuccess($status);
        case 'unlock':
            jsonSuccess(specialUnlock($pdo, $body, $now));
    }
    jsonError(400, 'Unknown action', 'unknown_action');
} catch (SpecialGiftException $e) {
    jsonError($e->httpStatus, $e->getMessage(), $e->errorCode);
}
