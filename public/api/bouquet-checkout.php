<?php
declare(strict_types=1);

require_once __DIR__ . '/lib/bootstrap.php';
require_once __DIR__ . '/lib/auth.php';
require_once __DIR__ . '/lib/bouquet_payments.php';

$action = trim((string)($_GET['action'] ?? ''));

$pdo = requireDbConnection();
$user = requireFirebaseUser($pdo);
$cfg = loadAppConfig();

try {
    if ($action === 'create_order') {
        requireHttpMethod(['POST']);
        $body = readJsonBody(8192);
        $bouquetId = sanitizeStringInput($body['bouquet_id'] ?? '', 32);
        $couponCode = sanitizeStringInput($body['coupon_code'] ?? '', 32);
        $order = bouquetCreateCheckoutOrder($pdo, $user, $bouquetId, $cfg, null, $couponCode);
        jsonSuccess($order);
    }

    if ($action === 'verify') {
        requireHttpMethod(['POST']);
        $body = readJsonBody(8192);
        $orderId = sanitizeStringInput($body['razorpay_order_id'] ?? '', 64);
        $paymentId = sanitizeStringInput($body['razorpay_payment_id'] ?? '', 64);
        $signature = trim((string)($body['razorpay_signature'] ?? ''));

        $keySecret = trim((string)($cfg['razorpay_key_secret'] ?? ''));
        if (!bouquetVerifyRazorpaySignature($orderId, $paymentId, $signature, $keySecret)) {
            jsonError(400, 'Invalid Razorpay payment signature', 'invalid_signature');
        }

        $oStmt = $pdo->prepare('SELECT user_id FROM bouquet_orders WHERE order_id = ? LIMIT 1');
        $oStmt->execute([$orderId]);
        $orderRow = $oStmt->fetch(PDO::FETCH_ASSOC);
        if (!$orderRow) {
            jsonError(404, 'Bouquet order not found', 'order_not_found');
        }
        if ((string)$orderRow['user_id'] !== (string)$user['id']) {
            jsonError(403, 'Forbidden', 'forbidden');
        }

        $result = bouquetFulfillPaidOrder($pdo, $orderId, $paymentId, $signature);
        if (empty($result['ok'])) {
            jsonError(409, 'Order fulfillment could not be completed: ' . (string)($result['status'] ?? 'error'), (string)($result['status'] ?? 'fulfill_failed'));
        }

        $slug = (string)$result['recipient_slug'];
        jsonSuccess([
            'bouquet_id' => $result['bouquet_id'],
            'recipient_slug' => $slug,
            'share_path' => '/b/' . $slug,
        ]);
    }

    if ($action === 'status') {
        requireHttpMethod(['GET']);
        $bouquetId = sanitizeStringInput($_GET['id'] ?? '', 32);
        $draft = bouquetGetDraft($pdo, $user, $bouquetId);
        jsonSuccess([
            'bouquet_id' => $draft['id'],
            'payment_status' => $draft['payment_status'],
            'is_published' => $draft['is_published'],
            'recipient_slug' => $draft['recipient_slug'],
            'price_paise' => $draft['price_paise'],
        ]);
    }

    jsonError(400, 'Unknown action', 'unknown_action');
} catch (BouquetValidationException $e) {
    jsonError($e->httpStatus, $e->getMessage(), $e->errorCode);
}
