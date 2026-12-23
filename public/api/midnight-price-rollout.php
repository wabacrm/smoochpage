<?php
declare(strict_types=1);

/** One-time, signed deployment change for the owner-approved Midnight Birthday Bash price. */
require_once __DIR__ . '/lib/bootstrap.php';
requireHttpMethod(['POST']);

$config = loadAppConfig();
$secret = trim((string)($config['template_signing_secret'] ?? ''));
$body = file_get_contents('php://input');
$timestamp = (string)($_SERVER['HTTP_X_DEPLOY_TIMESTAMP'] ?? '');
$signature = (string)($_SERVER['HTTP_X_DEPLOY_SIGNATURE'] ?? '');
if ($secret === '' || !is_string($body) || $body !== '{}' ||
    !ctype_digit($timestamp) || abs(time() - (int)$timestamp) > 300 ||
    !hash_equals(hash_hmac('sha256', $timestamp . ':' . $body, $secret), $signature)) {
    jsonError(403, 'Invalid deployment authorization', 'invalid_deploy_authorization');
}

$storage = __DIR__ . '/storage';
if (!is_dir($storage) && !@mkdir($storage, 0750, true)) {
    jsonError(500, 'Protected storage unavailable', 'storage_unavailable');
}
$markerPath = $storage . '/midnight-price-99-rollout.json';
$marker = @fopen($markerPath, 'c+');
if ($marker === false || !flock($marker, LOCK_EX)) {
    jsonError(500, 'Could not lock price rollout', 'rollout_lock_failed');
}
@chmod($markerPath, 0640);
if (fstat($marker)['size'] > 0) {
    jsonSuccess(['status' => 'already_applied']);
}

$pdo = requireDbConnection();
$phase = 'begin';
try {
    $pdo->beginTransaction();
    $phase = 'lookup';
    $stmt = $pdo->prepare('SELECT slug, template_key, price_inr, mrp_inr, discount_pct FROM templates WHERE slug = ? FOR UPDATE');
    $stmt->execute(['midnight-birthday-bash']);
    $before = $stmt->fetch(PDO::FETCH_ASSOC);
    if ($before && ((string)$before['template_key'] !== 'midnightbday' || !in_array((int)$before['price_inr'], [49, 99], true))) {
        throw new RuntimeException('Unexpected template row or price; rollout stopped');
    }
    if (!$before) {
        // New canonical templates can be served from PHP defaults before a DB row exists.
        // Insert only this exact template so checkout and Admin use the same price.
        $phase = 'insert';
        $insert = $pdo->prepare('INSERT INTO templates (slug, template_key, title, category, price_inr, mrp_inr, discount_pct, is_pro, is_active, sort_order, created_at, updated_at) VALUES (?, ?, ?, ?, 99, 499, 80, 1, 1, 16, ?, ?)');
        $insert->execute(['midnight-birthday-bash', 'midnightbday', 'Midnight Birthday Bash', 'birthday', time(), time()]);
    } elseif ((int)$before['price_inr'] === 49) {
        $phase = 'update';
        $update = $pdo->prepare('UPDATE templates SET price_inr = 99, discount_pct = ?, updated_at = ? WHERE slug = ? AND template_key = ? AND price_inr = 49');
        $mrp = (int)$before['mrp_inr'];
        $discount = $mrp > 99 ? (int)round((($mrp - 99) / $mrp) * 100) : 0;
        $update->execute([$discount, time(), 'midnight-birthday-bash', 'midnightbday']);
        if ($update->rowCount() !== 1) {
            throw new RuntimeException('Price row changed during rollout');
        }
    }
    $phase = 'commit';
    $pdo->commit();
    $phase = 'record';
    $record = json_encode(['applied_at' => gmdate('c'), 'previous' => $before, 'new_price_inr' => 99], JSON_THROW_ON_ERROR);
    if (fwrite($marker, $record) !== strlen($record) || !fflush($marker)) {
        throw new RuntimeException('Price changed but rollout record could not be written');
    }
    jsonSuccess(['status' => 'applied', 'price_inr' => 99]);
} catch (Throwable $error) {
    if ($pdo->inTransaction()) {
        $pdo->rollBack();
    }
    logApiError('midnight_price_rollout', $error, ['phase' => $phase]);
    jsonError(500, 'Price rollout failed; review server log before retrying', 'price_rollout_failed_' . $phase);
}
