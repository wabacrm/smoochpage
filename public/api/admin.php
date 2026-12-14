<?php
header('Content-Type: application/json; charset=utf-8');
header('X-Content-Type-Options: nosniff');
require_once __DIR__ . '/db.php';

function respond($code, $data) {
    http_response_code($code);
    echo json_encode($data);
    exit;
}

$settingsFile = __DIR__ . '/site-settings.json';
$cardsDir = __DIR__ . '/cards';
$ordersDir = __DIR__ . '/orders';

$defaultSettings = [
    'admin_pin' => 'smooch2026',
    'announcement' => '',
    'maintenance_mode' => false,
    'pro_price_inr' => 49,
    'bundle_price_inr' => 149,
    'lifetime_price_inr' => 299,
    'support_email' => 'support@smoochpage.store',
    'meta_pixel_id' => '',
    'ga4_id' => '',
    'clarity_id' => '',
    'coupons' => [
        ['code' => 'LOVE20', 'type' => 'percent', 'value' => 20],
    ],
];

$pdo = getDbConnection();

function loadSettings($file, $defaults, $pdo) {
    if ($pdo) {
        try {
            $row = $pdo->query("SELECT setting_value FROM site_settings WHERE setting_key = 'config' LIMIT 1")->fetch();
            if ($row && !empty($row['setting_value'])) {
                $raw = json_decode($row['setting_value'], true);
                if (is_array($raw)) return array_merge($defaults, $raw);
            }
        } catch (Throwable $e) {
            // fallback
        }
    }
    if (!file_exists($file)) return $defaults;
    $raw = json_decode(file_get_contents($file), true);
    return is_array($raw) ? array_merge($defaults, $raw) : $defaults;
}

$settings = loadSettings($settingsFile, $defaultSettings, $pdo);
$action = $_GET['action'] ?? '';
$method = $_SERVER['REQUEST_METHOD'] ?? 'GET';

// Public endpoints (no admin PIN required)
if ($method === 'GET' && $action === 'public_settings') {
    respond(200, [
        'announcement' => $settings['announcement'],
        'maintenance_mode' => (bool)$settings['maintenance_mode'],
        'pro_price_inr' => (int)$settings['pro_price_inr'],
        'bundle_price_inr' => (int)$settings['bundle_price_inr'],
        'lifetime_price_inr' => (int)$settings['lifetime_price_inr'],
        'support_email' => $settings['support_email'],
        'meta_pixel_id' => $settings['meta_pixel_id'] ?? '',
        'ga4_id' => $settings['ga4_id'] ?? '',
        'clarity_id' => $settings['clarity_id'] ?? '',
    ]);
}

if ($method === 'POST' && $action === 'validate_coupon') {
    $body = json_decode(file_get_contents('php://input'), true) ?: [];
    $code = strtoupper(trim($body['code'] ?? ''));
    foreach ($settings['coupons'] as $c) {
        if (strtoupper($c['code']) === $code) {
            respond(200, ['valid' => true, 'coupon' => $c]);
        }
    }
    respond(404, ['valid' => false, 'error' => 'Invalid coupon code']);
}

if ($method === 'POST' && $action === 'send_card_email') {
    $body = json_decode(file_get_contents('php://input'), true) ?: [];
    $toEmail = filter_var(trim($body['to_email'] ?? ''), FILTER_VALIDATE_EMAIL);
    $toName = htmlspecialchars(trim($body['to_name'] ?? 'Someone Special'), ENT_QUOTES, 'UTF-8');
    $fromName = htmlspecialchars(trim($body['from_name'] ?? 'Your Secret Admirer'), ENT_QUOTES, 'UTF-8');
    $cardUrl = trim($body['card_url'] ?? '');

    if (!$toEmail || !preg_match('#^https?://#i', $cardUrl)) {
        respond(400, ['error' => 'Valid recipient email and card URL required']);
    }

    $subject = "💌 $fromName sent you a SmoochPage surprise!";
    $html = "<div style='font-family:sans-serif;max-width:520px;margin:0 auto;padding:24px;background:#F6F1E8;border-radius:16px;color:#2B2320'>"
        . "<h2 style='color:#8E2F43;margin-top:0'>Hey $toName! 💌</h2>"
        . "<p><strong>$fromName</strong> made an interactive mini-game card just for you on SmoochPage.</p>"
        . "<p style='margin:24px 0'><a href='" . htmlspecialchars($cardUrl, ENT_QUOTES, 'UTF-8') . "' style='background:#8E2F43;color:#fff;padding:12px 24px;border-radius:999px;text-decoration:none;font-weight:bold'>Open Your Surprise ✨</a></p>"
        . "<p style='font-size:12px;color:#5E5650'>Private link · smoochpage.store</p></div>";

    $headers = "MIME-Version: 1.0\r\nContent-type:text/html;charset=UTF-8\r\nFrom: SmoochPage <{$settings['support_email']}>\r\nReply-To: {$settings['support_email']}\r\n";
    $sent = @mail($toEmail, $subject, $html, $headers);
    respond($sent ? 200 : 500, $sent ? ['ok' => true] : ['error' => 'Mail server could not send email']);
}

// Protected Admin Endpoints
$providedPin = $_SERVER['HTTP_X_ADMIN_PIN'] ?? '';
if (!$providedPin || !hash_equals((string)$settings['admin_pin'], (string)$providedPin)) {
    respond(401, ['error' => 'Unauthorized: Invalid Admin PIN']);
}

if ($method === 'GET' && $action === 'stats') {
    if ($pdo) {
        $totalCards = (int)$pdo->query('SELECT COUNT(*) FROM cards')->fetchColumn();
        $recentCards = $pdo->query('SELECT id, template_key AS k, to_name AS t, from_name AS f, created_at AS mtime FROM cards ORDER BY created_at DESC LIMIT 25')->fetchAll();
        $totalOrders = (int)$pdo->query('SELECT COUNT(*) FROM orders')->fetchColumn();
        $paidOrders = (int)$pdo->query("SELECT COUNT(*) FROM orders WHERE status = 'paid'")->fetchColumn();
        $revenuePaise = (int)$pdo->query("SELECT COALESCE(SUM(amount_paise), 0) FROM orders WHERE status = 'paid'")->fetchColumn();
        $recentOrders = $pdo->query('SELECT order_id, payment_id, plan, amount_paise AS amount, status, created_at FROM orders ORDER BY created_at DESC LIMIT 25')->fetchAll();

        respond(200, [
            'total_cards' => $totalCards,
            'total_orders' => $totalOrders,
            'paid_orders' => $paidOrders,
            'revenue_inr' => round($revenuePaise / 100, 2),
            'recent_cards' => $recentCards,
            'recent_orders' => $recentOrders,
            'settings' => $settings,
            'db_connected' => true,
        ]);
    }

    $cards = [];
    if (is_dir($cardsDir)) {
        foreach (glob($cardsDir . '/*.json') as $f) {
            $d = json_decode(file_get_contents($f), true);
            if ($d) {
                $cards[] = [
                    'id' => basename($f, '.json'),
                    'k' => $d['k'] ?? 'sorry',
                    't' => $d['t'] ?? '',
                    'f' => $d['f'] ?? '',
                    'mtime' => filemtime($f),
                ];
            }
        }
        usort($cards, fn($a, $b) => $b['mtime'] <=> $a['mtime']);
    }

    $orders = [];
    $totalRevenuePaise = 0;
    $paidCount = 0;
    if (is_dir($ordersDir)) {
        foreach (glob($ordersDir . '/*.json') as $f) {
            $o = json_decode(file_get_contents($f), true);
            if ($o) {
                $orders[] = $o;
                if (($o['status'] ?? '') === 'paid') {
                    $paidCount++;
                    $totalRevenuePaise += (int)($o['amount'] ?? 0);
                }
            }
        }
        usort($orders, fn($a, $b) => ($b['created_at'] ?? 0) <=> ($a['created_at'] ?? 0));
    }

    respond(200, [
        'total_cards' => count($cards),
        'total_orders' => count($orders),
        'paid_orders' => $paidCount,
        'revenue_inr' => round($totalRevenuePaise / 100, 2),
        'recent_cards' => array_slice($cards, 0, 25),
        'recent_orders' => array_slice($orders, 0, 25),
        'settings' => $settings,
    ]);
}

if ($method === 'POST' && $action === 'save_settings') {
    $body = json_decode(file_get_contents('php://input'), true);
    if (!is_array($body)) respond(400, ['error' => 'Invalid settings payload']);

    $updated = [
        'admin_pin' => trim($body['admin_pin'] ?? $settings['admin_pin']) ?: $settings['admin_pin'],
        'announcement' => trim($body['announcement'] ?? ''),
        'maintenance_mode' => (bool)($body['maintenance_mode'] ?? false),
        'pro_price_inr' => max(1, (int)($body['pro_price_inr'] ?? 49)),
        'bundle_price_inr' => max(1, (int)($body['bundle_price_inr'] ?? 149)),
        'lifetime_price_inr' => max(1, (int)($body['lifetime_price_inr'] ?? 299)),
        'support_email' => trim($body['support_email'] ?? 'support@smoochpage.store'),
        'meta_pixel_id' => preg_replace('/[^0-9]/', '', trim($body['meta_pixel_id'] ?? '')),
        'ga4_id' => preg_replace('/[^A-Za-z0-9-]/', '', trim($body['ga4_id'] ?? '')),
        'clarity_id' => preg_replace('/[^A-Za-z0-9]/', '', trim($body['clarity_id'] ?? '')),
        'coupons' => is_array($body['coupons'] ?? null) ? $body['coupons'] : $settings['coupons'],
    ];

    $jsonPayload = json_encode($updated, JSON_PRETTY_PRINT);
    if ($pdo) {
        $stmt = $pdo->prepare(
            "INSERT INTO site_settings (setting_key, setting_value, updated_at)
             VALUES ('config', ?, ?)
             ON DUPLICATE KEY UPDATE setting_value = VALUES(setting_value), updated_at = VALUES(updated_at)"
        );
        $stmt->execute([$jsonPayload, time()]);
    }
    file_put_contents($settingsFile, $jsonPayload);
    respond(200, ['ok' => true, 'settings' => $updated]);
}

if ($method === 'POST' && $action === 'delete_card') {
    $body = json_decode(file_get_contents('php://input'), true) ?: [];
    $id = $body['id'] ?? '';
    if (!preg_match('/^[a-z0-9]{5,12}$/', $id)) respond(400, ['error' => 'Invalid card ID']);
    if ($pdo) {
        $pdo->prepare('DELETE FROM cards WHERE id = ?')->execute([$id]);
    }
    $file = $cardsDir . '/' . $id . '.json';
    if (file_exists($file)) @unlink($file);
    respond(200, ['ok' => true]);
}

if ($method === 'POST' && $action === 'send_email') {
    $body = json_decode(file_get_contents('php://input'), true) ?: [];
    $to = filter_var(trim($body['to'] ?? ''), FILTER_VALIDATE_EMAIL);
    $subject = trim($body['subject'] ?? '');
    $message = trim($body['message'] ?? '');

    if (!$to || !$subject || !$message) {
        respond(400, ['error' => 'Recipient email, subject, and message are required']);
    }

    $safeBody = nl2br(htmlspecialchars($message, ENT_QUOTES, 'UTF-8'));
    $html = "<div style='font-family:sans-serif;max-width:560px;margin:0 auto;padding:24px;background:#F6F1E8;border-radius:16px;color:#2B2320'>"
        . "<div style='background:#FFFCF7;padding:22px;border-radius:12px;border:1px solid #E7DCCD'>"
        . "<h2 style='color:#8E2F43;margin-top:0'>SmoochPage Studio 💌</h2>"
        . "<p style='line-height:1.6'>$safeBody</p>"
        . "<hr style='border:none;border-top:1px solid #E7DCCD;margin:18px 0'/>"
        . "<p style='font-size:12px;color:#5E5650;margin:0'>Sent from SmoochPage Admin · <a href='https://smoochpage.store'>smoochpage.store</a></p>"
        . "</div></div>";

    $headers = "MIME-Version: 1.0\r\nContent-type:text/html;charset=UTF-8\r\nFrom: SmoochPage <{$settings['support_email']}>\r\nReply-To: {$settings['support_email']}\r\n";
    $ok = @mail($to, $subject, $html, $headers);
    respond($ok ? 200 : 500, $ok ? ['ok' => true] : ['error' => 'PHP mail() failed on server']);
}

respond(400, ['error' => 'Unknown action']);
