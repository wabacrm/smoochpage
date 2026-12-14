<?php
header('Content-Type: application/json; charset=utf-8');
header('X-Content-Type-Options: nosniff');
require_once __DIR__ . '/db.php';

function respond($code, $data) {
    http_response_code($code);
    echo json_encode($data);
    exit;
}

$pdo = getDbConnection();
$action = $_GET['action'] ?? 'summary';
$method = $_SERVER['REQUEST_METHOD'] ?? 'GET';

if ($method === 'GET' && $action === 'summary') {
    $email = strtolower(trim($_GET['email'] ?? ''));
    if (!$email) respond(400, ['error' => 'Email required']);

    $gifts = [];
    $orders = [];

    if ($pdo) {
        try {
            $cStmt = $pdo->prepare('SELECT id, template_key, to_name, from_name, payload_json, opens_count, visits_count, responses_count, created_at FROM cards WHERE user_email = ? ORDER BY created_at DESC LIMIT 50');
            $cStmt->execute([$email]);
            foreach ($cStmt->fetchAll() as $row) {
                $payload = json_decode($row['payload_json'], true) ?: [];
                $gifts[] = [
                    'id' => $row['id'],
                    'createdAt' => ((int)$row['created_at']) * 1000,
                    'opens' => (int)$row['opens_count'],
                    'visits' => (int)$row['visits_count'],
                    'responses' => (int)$row['responses_count'],
                    'payload' => $payload,
                ];
            }

            $oStmt = $pdo->prepare('SELECT order_id, payment_id, plan, amount_paise, currency, status, created_at, paid_at FROM orders WHERE user_email = ? ORDER BY created_at DESC LIMIT 50');
            $oStmt->execute([$email]);
            $orders = $oStmt->fetchAll();
        } catch (Throwable $e) {
            // Fallback below
        }
    }

    if (empty($orders)) {
        $ordersDir = __DIR__ . '/orders';
        if (is_dir($ordersDir)) {
            foreach (glob($ordersDir . '/*.json') as $f) {
                $o = json_decode(file_get_contents($f), true);
                if ($o && strtolower($o['user_email'] ?? '') === $email) {
                    $orders[] = [
                        'order_id' => $o['order_id'] ?? '',
                        'payment_id' => $o['payment_id'] ?? null,
                        'plan' => $o['plan'] ?? 'pro_card',
                        'amount_paise' => (int)($o['amount'] ?? 4900),
                        'currency' => $o['currency'] ?? 'INR',
                        'status' => $o['status'] ?? 'created',
                        'created_at' => (int)($o['created_at'] ?? time()),
                        'paid_at' => $o['paid_at'] ?? null,
                    ];
                }
            }
            usort($orders, fn($a, $b) => $b['created_at'] <=> $a['created_at']);
        }
    }

    respond(200, [
        'ok' => true,
        'gifts' => $gifts,
        'orders' => $orders,
    ]);
}

if ($method === 'POST' && $action === 'update_name') {
    $body = json_decode(file_get_contents('php://input'), true) ?: [];
    $email = strtolower(trim($body['email'] ?? ''));
    $name = trim($body['name'] ?? '');
    if (!$email || !$name) respond(400, ['error' => 'Email and name required']);

    if ($pdo) {
        $pdo->prepare('UPDATE users SET name = ? WHERE email = ?')->execute([$name, $email]);
    }
    respond(200, ['ok' => true]);
}

if ($method === 'POST' && $action === 'record_visit') {
    $body = json_decode(file_get_contents('php://input'), true) ?: [];
    $cardId = preg_replace('/[^a-z0-9]/', '', strtolower($body['card_id'] ?? ''));
    $eventType = in_array($body['event_type'] ?? '', ['visit', 'open', 'response'], true)
        ? $body['event_type']
        : 'visit';

    if (!$cardId) respond(400, ['error' => 'Card ID required']);

    if ($pdo) {
        try {
            $col = $eventType === 'open' ? 'opens_count' : ($eventType === 'response' ? 'responses_count' : 'visits_count');
            $pdo->prepare("UPDATE cards SET {$col} = {$col} + 1, last_opened_at = ? WHERE id = ?")
                ->execute([time(), $cardId]);
            $sid = 'ses_' . substr(bin2hex(random_bytes(5)), 0, 10);
            $pdo->prepare('INSERT INTO gift_sessions (id, card_id, event_type, created_at) VALUES (?, ?, ?, ?)')
                ->execute([$sid, $cardId, $eventType, time()]);
        } catch (Throwable $e) {
            // ignore if schema not migrated yet
        }
    }
    respond(200, ['ok' => true]);
}

if ($method === 'GET' && $action === 'analytics') {
    $cardId = preg_replace('/[^a-z0-9]/', '', strtolower($_GET['id'] ?? ''));
    if (!$cardId) respond(400, ['error' => 'Card ID required']);

    if ($pdo) {
        try {
            $stmt = $pdo->prepare('SELECT id, template_key, to_name, from_name, opens_count, visits_count, responses_count, last_opened_at, created_at FROM cards WHERE id = ? LIMIT 1');
            $stmt->execute([$cardId]);
            $card = $stmt->fetch();
            $sStmt = $pdo->prepare('SELECT id, event_type, created_at FROM gift_sessions WHERE card_id = ? ORDER BY created_at DESC LIMIT 30');
            $sStmt->execute([$cardId]);
            $sessions = $sStmt->fetchAll();
            if ($card) {
                respond(200, ['ok' => true, 'card' => $card, 'sessions' => $sessions]);
            }
        } catch (Throwable $e) {
            // ignore
        }
    }
    respond(200, ['ok' => true, 'card' => null, 'sessions' => []]);
}

if ($method === 'POST' && $action === 'feedback') {
    $body = json_decode(file_get_contents('php://input'), true) ?: [];
    $email = strtolower(trim($body['email'] ?? ''));
    $score = isset($body['score']) ? (int)$body['score'] : null;
    $heardFrom = substr(trim($body['heard_from'] ?? ''), 0, 64);

    if ($pdo) {
        try {
            $fid = 'fb_' . substr(bin2hex(random_bytes(5)), 0, 10);
            $pdo->prepare('INSERT INTO feedbacks (id, user_email, score, heard_from, created_at) VALUES (?, ?, ?, ?, ?)')
                ->execute([$fid, $email, $score, $heardFrom, time()]);
        } catch (Throwable $e) {
            // ignore
        }
    }
    respond(200, ['ok' => true]);
}

respond(400, ['error' => 'Unknown action']);
