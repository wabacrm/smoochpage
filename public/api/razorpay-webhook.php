<?php
header('Content-Type: application/json; charset=utf-8');
require_once __DIR__ . '/db.php';

$configPath = __DIR__ . '/config.php';
$config = file_exists($configPath) ? require $configPath : [];
$webhookSecret = $config['razorpay_webhook_secret'] ?? getenv('RAZORPAY_WEBHOOK_SECRET') ?: '';

$payload = file_get_contents('php://input');
$signature = $_SERVER['HTTP_X_RAZORPAY_SIGNATURE'] ?? '';

if ($webhookSecret && $signature) {
    $expected = hash_hmac('sha256', $payload, $webhookSecret);
    if (!hash_equals($expected, $signature)) {
        http_response_code(400);
        echo json_encode(['error' => 'Invalid webhook signature']);
        exit;
    }
}

$event = json_decode($payload, true);
$eventType = $event['event'] ?? '';

if ($eventType === 'payment.captured' || $eventType === 'order.paid') {
    $payment = $event['payload']['payment']['entity'] ?? [];
    $orderId = $payment['order_id'] ?? '';
    $paymentId = $payment['id'] ?? '';
    if ($orderId && preg_match('/^order_[A-Za-z0-9]+$/', $orderId)) {
        $pdo = getDbConnection();
        if ($pdo) {
            $pdo->prepare('UPDATE orders SET status = "paid", payment_id = ?, paid_at = ? WHERE order_id = ?')
                ->execute([$paymentId, time(), $orderId]);
        }
        $orderFile = __DIR__ . '/orders/' . $orderId . '.json';
        if (file_exists($orderFile)) {
            $data = json_decode(file_get_contents($orderFile), true) ?: [];
            $data['status'] = 'paid';
            $data['payment_id'] = $paymentId;
            $data['webhook_verified_at'] = time();
            file_put_contents($orderFile, json_encode($data));
        }
    }
}

http_response_code(200);
echo json_encode(['ok' => true]);
