<?php
declare(strict_types=1);

require_once __DIR__ . '/lib/bootstrap.php';
require_once __DIR__ . '/lib/auth.php';
require_once __DIR__ . '/lib/payments.php';
require_once __DIR__ . '/lib/card_payload.php';
require_once __DIR__ . '/lib/notifications.php';

$pdo = requireDbConnection();
$action = sanitizeStringInput($_GET['action'] ?? 'summary', 32);

if ($action === 'summary') {
    requireHttpMethod(['GET']);
    $user = requireFirebaseUser($pdo);

    $cStmt = $pdo->prepare(
        'SELECT id, template_key, to_name, from_name, payload_json, opens_count, visits_count, responses_count, created_at
         FROM cards
         WHERE user_id = ? AND is_active = 1
         ORDER BY created_at DESC
         LIMIT 50'
    );
    $cStmt->execute([$user['id']]);
    $gifts = [];
    foreach ($cStmt->fetchAll() as $row) {
        $payload = json_decode((string)$row['payload_json'], true) ?: [];
        $payload = stripPrivateCardFields($payload);
        $gifts[] = [
            'id' => $row['id'],
            'createdAt' => ((int)$row['created_at']) * 1000,
            'opens' => (int)$row['opens_count'],
            'visits' => (int)$row['visits_count'],
            'responses' => (int)$row['responses_count'],
            'payload' => $payload,
        ];
    }

    $oStmt = $pdo->prepare(
        'SELECT order_id, payment_id, plan, template_slug, coupon_code, discount_paise, amount_paise, currency, status, created_at, paid_at
         FROM orders
         WHERE user_id = ?
         ORDER BY created_at DESC
         LIMIT 50'
    );
    $oStmt->execute([$user['id']]);
    $orders = $oStmt->fetchAll();

    $entitlements = getUserEntitlementSummary($pdo, $user['id']);

    jsonSuccess([
        'user' => $user,
        'entitlements' => $entitlements,
        'gifts' => $gifts,
        'orders' => $orders,
    ]);
}

if ($action === 'notifications') {
    requireHttpMethod(['GET']);
    $user = requireFirebaseUser($pdo);
    $before = isset($_GET['before']) ? substr((string)$_GET['before'], 0, 140) : null;
    $limit = (int)($_GET['limit'] ?? NOTIFICATIONS_DEFAULT_LIMIT);
    $feed = buildUserNotifications($pdo, (string)$user['id'], $before, $limit);
    jsonSuccess([
        'items' => $feed['items'],
        'next_cursor' => $feed['next_cursor'],
        'server_time' => time(),
    ]);
}

if ($action === 'update_name') {
    requireHttpMethod(['POST']);
    $user = requireFirebaseUser($pdo);
    $body = readJsonBody(16384);
    $name = sanitizeStringInput($body['name'] ?? '', 120);
    if ($name === '') {
        jsonError(400, 'Name is required', 'invalid_name');
    }

    $pdo->prepare('UPDATE users SET name = ? WHERE id = ?')->execute([$name, $user['id']]);
    jsonSuccess(['name' => $name]);
}

if ($action === 'update_photo') {
    requireHttpMethod(['POST']);
    $user = requireFirebaseUser($pdo);
    $body = readJsonBody(16384);
    $photoUrl = sanitizeStringInput($body['photo_url'] ?? '', 500);
    if ($photoUrl !== '' && !preg_match('#^(/uploads/media/[a-f0-9]+/med_[a-f0-9]+\.(webp|jpg|png)|https://)#i', $photoUrl)) {
        jsonError(400, 'Invalid photo URL', 'invalid_photo_url');
    }

    ensureUsersPhotoColumn($pdo);
    $pdo->prepare('UPDATE users SET photo_url = ? WHERE id = ?')->execute([$photoUrl !== '' ? $photoUrl : null, $user['id']]);
    jsonSuccess(['photo_url' => $photoUrl !== '' ? $photoUrl : null]);
}

if ($action === 'update_phone') {
    requireHttpMethod(['POST']);
    $user = requireFirebaseUser($pdo);
    $body = readJsonBody(4096);
    $digits = preg_replace('/\D+/', '', (string)($body['phone'] ?? ''));
    if (strlen($digits) === 12 && str_starts_with($digits, '91')) {
        $digits = substr($digits, 2);
    }
    if (strlen($digits) < 10 || strlen($digits) > 15) {
        jsonError(400, 'Please enter a valid 10-digit phone number', 'invalid_phone');
    }

    $pdo->prepare('UPDATE users SET phone = ? WHERE id = ?')->execute([$digits, $user['id']]);
    jsonSuccess(['phone' => $digits]);
}

if ($action === 'analytics') {
    requireHttpMethod(['GET']);
    $user = requireFirebaseUser($pdo);
    $cardId = preg_replace('/[^a-z0-9]/', '', strtolower((string)($_GET['id'] ?? '')));
    if ($cardId === '') {
        jsonError(400, 'Card ID required', 'invalid_card_id');
    }

    $stmt = $pdo->prepare(
        'SELECT id, user_id, template_key, to_name, from_name, opens_count, visits_count, responses_count, last_opened_at, created_at
         FROM cards WHERE id = ? AND is_active = 1 LIMIT 1'
    );
    $stmt->execute([$cardId]);
    $card = $stmt->fetch();

    if (!$card) {
        jsonError(404, 'Card not found', 'card_not_found');
    }
    if ((string)$card['user_id'] !== $user['id']) {
        jsonError(403, 'You do not have permission to view analytics for this card', 'forbidden');
    }
    unset($card['user_id']);

    $sStmt = $pdo->prepare(
        'SELECT id, event_type, created_at FROM gift_sessions WHERE card_id = ? ORDER BY created_at DESC LIMIT 30'
    );
    $sStmt->execute([$cardId]);

    jsonSuccess([
        'card' => $card,
        'sessions' => $sStmt->fetchAll(),
    ]);
}

if ($action === 'record_visit') {
    requireHttpMethod(['POST']);
    $body = readJsonBody(16384);
    $cardId = preg_replace('/[^a-z0-9]/', '', strtolower((string)($body['card_id'] ?? '')));
    $eventType = in_array($body['event_type'] ?? '', ['visit', 'open', 'response'], true)
        ? (string)$body['event_type']
        : 'visit';

    if ($cardId === '') {
        jsonError(400, 'Card ID required', 'invalid_card_id');
    }

    $existsStmt = $pdo->prepare('SELECT id FROM cards WHERE id = ? AND is_active = 1 LIMIT 1');
    $existsStmt->execute([$cardId]);
    if (!$existsStmt->fetch()) {
        jsonError(404, 'Card not found', 'card_not_found');
    }

    $col = $eventType === 'open' ? 'opens_count' : ($eventType === 'response' ? 'responses_count' : 'visits_count');
    $pdo->prepare("UPDATE cards SET {$col} = {$col} + 1, last_opened_at = ? WHERE id = ?")
        ->execute([time(), $cardId]);

    $sid = 'ses_' . substr(bin2hex(random_bytes(5)), 0, 10);
    $pdo->prepare('INSERT INTO gift_sessions (id, card_id, event_type, created_at) VALUES (?, ?, ?, ?)')
        ->execute([$sid, $cardId, $eventType, time()]);

    jsonSuccess();
}

if ($action === 'feedback') {
    requireHttpMethod(['POST']);
    $body = readJsonBody(16384);
    $email = '';
    if (extractBearerToken() !== null) {
        $authUser = requireFirebaseUser($pdo);
        $email = $authUser['email'];
    }
    $score = isset($body['score']) ? max(1, min(5, (int)$body['score'])) : null;
    $heardFrom = sanitizeStringInput($body['heard_from'] ?? '', 64);

    $fid = 'fb_' . substr(bin2hex(random_bytes(5)), 0, 10);
    $pdo->prepare('INSERT INTO feedbacks (id, user_email, score, heard_from, created_at) VALUES (?, ?, ?, ?, ?)')
        ->execute([$fid, $email, $score, $heardFrom, time()]);

    jsonSuccess();
}

jsonError(400, 'Unknown action', 'unknown_action');
