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
$keyId = $config['razorpay_key_id'] ?? getenv('RAZORPAY_KEY_ID') ?: '';
$keySecret = $config['razorpay_key_secret'] ?? getenv('RAZORPAY_KEY_SECRET') ?: '';

if (!$keyId || !$keySecret) {
    respond(500, ['error' => 'Razorpay credentials not configured on server']);
}

$raw = file_get_contents('php://input');
$body = json_decode($raw, true);
$plan = $body['plan'] ?? 'pro_card';
$userEmail = strtolower(trim($body['user_email'] ?? ''));
$couponCode = strtoupper(trim($body['coupon'] ?? ''));

$pdo = getDbConnection();
$settingsFile = __DIR__ . '/site-settings.json';
$siteSettings = [];
if ($pdo) {
    $row = $pdo->query("SELECT setting_value FROM site_settings WHERE setting_key = 'config' LIMIT 1")->fetch();
    if ($row) $siteSettings = json_decode($row['setting_value'], true) ?: [];
} elseif (file_exists($settingsFile)) {
    $siteSettings = json_decode(file_get_contents($settingsFile), true) ?: [];
}

// Server-side authoritative pricing in paise (INR * 100)
$plans = [
    'pro_card' => ['amount' => ((int)($siteSettings['pro_price_inr'] ?? 49)) * 100, 'label' => 'SmoochPage Keepsake Pro Pass (1 Card)'],
    'couple_bundle' => ['amount' => ((int)($siteSettings['bundle_price_inr'] ?? 149)) * 100, 'label' => 'SmoochPage 5-Card Couple Pack'],
    'lifetime_vip' => ['amount' => ((int)($siteSettings['lifetime_price_inr'] ?? 299)) * 100, 'label' => 'SmoochPage Lifetime VIP Studio'],
];

if (!isset($plans[$plan])) {
    respond(400, ['error' => 'Invalid plan selected']);
}

$amount = $plans[$plan]['amount'];

// Apply valid coupon discount if provided
if ($couponCode && !empty($siteSettings['coupons'])) {
    foreach ($siteSettings['coupons'] as $c) {
        if (strtoupper($c['code'] ?? '') === $couponCode) {
            if (($c['type'] ?? '') === 'percent') {
                $amount = (int)round($amount * (1 - ((int)$c['value'] / 100)));
            } else {
                $amount = $amount - ((int)$c['value'] * 100);
            }
            $amount = max(100, $amount); // Razorpay minimum 1 INR (100 paise)
            break;
        }
    }
}
$receipt = 'smp_' . substr(bin2hex(random_bytes(6)), 0, 12);

$ch = curl_init('https://api.razorpay.com/v1/orders');
curl_setopt($ch, CURLOPT_RETURNTRANSFER, true);
curl_setopt($ch, CURLOPT_POST, true);
curl_setopt($ch, CURLOPT_USERPWD, $keyId . ':' . $keySecret);
curl_setopt($ch, CURLOPT_HTTPHEADER, ['Content-Type: application/json']);
curl_setopt($ch, CURLOPT_POSTFIELDS, json_encode([
    'amount' => $amount,
    'currency' => 'INR',
    'receipt' => $receipt,
    'notes' => [
        'plan' => $plan,
        'platform' => 'smoochpage.store',
    ],
]));

$response = curl_exec($ch);
$httpCode = curl_getinfo($ch, CURLINFO_HTTP_CODE);
$curlErr = curl_error($ch);
curl_close($ch);

if ($response === false || $httpCode >= 400) {
    respond(502, [
        'error' => 'Failed to create Razorpay order',
        'details' => $curlErr ?: json_decode($response, true),
    ]);
}

$order = json_decode($response, true);
$orderId = $order['id'] ?? '';

if (!$orderId) {
    respond(502, ['error' => 'Invalid order response from Razorpay']);
}

if ($pdo) {
    try {
        $stmt = $pdo->prepare('INSERT INTO orders (order_id, user_email, plan, amount_paise, currency, receipt, status, created_at) VALUES (?, ?, ?, ?, "INR", ?, "created", ?)');
        $stmt->execute([$orderId, $userEmail, $plan, $amount, $receipt, time()]);
    } catch (Throwable $e) {
        // Fallback below
    }
}

$ordersDir = __DIR__ . '/orders';
if (!is_dir($ordersDir)) {
    @mkdir($ordersDir, 0755, true);
}

file_put_contents($ordersDir . '/' . $orderId . '.json', json_encode([
    'order_id' => $orderId,
    'user_email' => $userEmail,
    'plan' => $plan,
    'amount' => $amount,
    'currency' => 'INR',
    'receipt' => $receipt,
    'status' => 'created',
    'created_at' => time(),
]));

respond(200, [
    'order_id' => $orderId,
    'amount' => $amount,
    'currency' => 'INR',
    'key_id' => $keyId,
    'plan' => $plan,
    'label' => $plans[$plan]['label'],
]);
