<?php
header('Content-Type: application/json; charset=utf-8');
header('X-Content-Type-Options: nosniff');
require_once __DIR__ . '/db.php';

function respond($code, $data) {
    http_response_code($code);
    echo json_encode($data);
    exit;
}

if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
    respond(405, ['error' => 'Method not allowed']);
}

$configPath = __DIR__ . '/config.php';
$config = file_exists($configPath) ? require $configPath : [];
$keySecret = $config['razorpay_key_secret'] ?? getenv('RAZORPAY_KEY_SECRET') ?: '';

if (!$keySecret) {
    respond(500, ['error' => 'Razorpay secret not configured']);
}

$raw = file_get_contents('php://input');
$body = json_decode($raw, true);

$orderId = $body['razorpay_order_id'] ?? '';
$paymentId = $body['razorpay_payment_id'] ?? '';
$signature = $body['razorpay_signature'] ?? '';

if (!$orderId || !$paymentId || !$signature) {
    respond(400, ['error' => 'Missing Razorpay payment verification fields']);
}

if (!preg_match('/^order_[A-Za-z0-9]+$/', $orderId) || !preg_match('/^pay_[A-Za-z0-9]+$/', $paymentId)) {
    respond(400, ['error' => 'Malformed order or payment ID']);
}

$expectedSignature = hash_hmac('sha256', $orderId . '|' . $paymentId, $keySecret);
if (!hash_equals($expectedSignature, $signature)) {
    respond(400, ['verified' => false, 'error' => 'Invalid payment signature']);
}

$pdo = getDbConnection();
$ordersDir = __DIR__ . '/orders';
$orderFile = $ordersDir . '/' . $orderId . '.json';
$plan = 'pro_card';

if ($pdo) {
    $row = $pdo->prepare('SELECT plan, user_email FROM orders WHERE order_id = ? LIMIT 1');
    $row->execute([$orderId]);
    $found = $row->fetch();
    if ($found && !empty($found['plan'])) $plan = $found['plan'];
    $pdo->prepare('UPDATE orders SET status = "paid", payment_id = ?, paid_at = ? WHERE order_id = ?')
        ->execute([$paymentId, time(), $orderId]);
    if ($found && !empty($found['user_email'])) {
        $pdo->prepare('UPDATE users SET is_pro = 1 WHERE email = ?')->execute([$found['user_email']]);
    }
}

if (file_exists($orderFile)) {
    $orderData = json_decode(file_get_contents($orderFile), true) ?: [];
    $plan = $orderData['plan'] ?? 'pro_card';
    $orderData['status'] = 'paid';
    $orderData['payment_id'] = $paymentId;
    $orderData['paid_at'] = time();
    file_put_contents($orderFile, json_encode($orderData));
}

$proToken = hash_hmac('sha256', $paymentId . '|' . $plan, $keySecret);

respond(200, [
    'verified' => true,
    'order_id' => $orderId,
    'payment_id' => $paymentId,
    'plan' => $plan,
    'pro_token' => $proToken,
]);
