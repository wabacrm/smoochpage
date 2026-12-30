<?php
declare(strict_types=1);

require_once __DIR__ . '/lib/bootstrap.php';
require_once __DIR__ . '/lib/auth.php';
require_once __DIR__ . '/lib/payments.php';
require_once __DIR__ . '/lib/catalog.php';
require_once __DIR__ . '/lib/rate_limit.php';
require_once __DIR__ . '/lib/card_payload.php';
require_once __DIR__ . '/lib/email_engine.php';
require_once __DIR__ . '/lib/template_packages.php';

$pdo = requireDbConnection();
$method = requireHttpMethod(['GET', 'POST', 'PUT', 'DELETE']);
$action = sanitizeStringInput($_GET['action'] ?? '', 24);

function sanitizeCardPayload(array $data): array {
    return sanitizeCardPayloadWithCallback($data, 'jsonError');
}

/** Package templates use the manifest-driven validator; built-in templates keep the legacy sanitizer. */
function sanitizeAnyCardPayload(PDO $pdo, array $raw, string $userId): array {
    try {
        $pkgCard = tplCardFromRequest($pdo, $raw, $userId);
    } catch (InvalidArgumentException $e) {
        jsonError(400, $e->getMessage(), 'invalid_template_payload');
    }
    if ($pkgCard !== null) {
        return [$pkgCard['clean'], $pkgCard['media_urls']];
    }
    $clean = sanitizeCardPayload($raw);
    // Special gifts are only ever published by special-checkout.php, once their own payment has cleared.
    if (specialGiftProduct($clean) !== null) {
        jsonError(402, 'This gift goes live after its payment. Please use its own page.', 'special_gift_checkout');
    }
    return [$clean, []];
}

function cardRequiresProEntitlement(PDO $pdo, array $payload, bool $hasPasscode): bool {
    $tpl = resolveTemplateForCard($pdo, (string)$payload['k'], isset($payload['tpl_slug']) ? (string)$payload['tpl_slug'] : null);
    if (isset($tpl['is_active']) && !$tpl['is_active']) {
        jsonError(400, 'Selected template is currently unavailable', 'template_unavailable');
    }
    if (!empty($tpl['is_pro']) || in_array(($tpl['template_key'] ?? ''), ['starlight', 'boardexam', 'openwhen', 'photopuzzle', 'midnightbday', 'bdaycountdown', 'missionmanana', 'bestieworld', 'dilsefm', 'littleworld', 'ourlittleworld', 'supposedtobehere', 'makeyourown', 'oursong', 'nightoflights', 'dilsebook', 'museum3d', 'christmas3d', 'newyear3d', 'dreamybday', 'album3d', 'myhero'], true)) {
        return true;
    }
    // Existing designated free templates (bday, sorry, thanks, cheer) remain free without payment/subscription
    return false;
}

// 1. Public Recipient View (strips private content if passcode-locked)
if ($method === 'GET') {
    $id = preg_replace('/[^a-z0-9]/', '', strtolower((string)($_GET['id'] ?? '')));
    if (!isValidCardId($id)) {
        jsonError(400, 'Invalid card ID', 'invalid_card_id');
    }

    $stmt = $pdo->prepare(
        'SELECT id, template_key, to_name, from_name, payload_json, passcode_hash
         FROM cards WHERE id = ? AND is_active = 1 LIMIT 1'
    );
    $stmt->execute([$id]);
    $row = $stmt->fetch();
    if (!$row) {
        jsonError(404, 'Card not found', 'card_not_found');
    }

    $payload = json_decode((string)$row['payload_json'], true) ?: [];
    $payload['i'] = $row['id'];
    $hasPasscode = !empty($row['passcode_hash']) || !empty($payload['pc']);

    if ($hasPasscode) {
        jsonSuccess([
            'locked' => true,
            'card' => [
                'i' => $row['id'],
                'k' => $payload['k'] ?? $row['template_key'],
                't' => $payload['t'] ?? $row['to_name'],
                'f' => $payload['f'] ?? $row['from_name'],
                'oc' => $payload['oc'] ?? '',
                'th' => $payload['th'] ?? 'parchment',
                'lg' => $payload['lg'] ?? 'hinglish',
                'pq' => $payload['pq'] ?? '',
                'locked' => true,
            ],
        ]);
    }

    $payload = stripPrivateCardFields($payload);
    if (isset($payload['pkg']) && is_array($payload['pkg'])) {
        $payload['pkg_runtime'] = tplCardRuntimeInfo($pdo, $payload['pkg']);
    }
    jsonResponse(200, $payload);
}

// 2. Public Recipient Passcode Unlock (with persistent per-card + per-IP rate limiting)
if ($method === 'POST' && $action === 'unlock') {
    $body = readJsonBody(16384);
    $id = preg_replace('/[^a-z0-9]/', '', strtolower((string)($body['id'] ?? $_GET['id'] ?? '')));
    $passcode = trim((string)($body['passcode'] ?? ''));

    if (!isValidCardId($id) || $passcode === '') {
        jsonError(400, 'Card ID and passcode are required', 'invalid_unlock_request');
    }

    $ipHash = getUnlockIpHash();
    try {
        $limit = checkCardUnlockRateLimit($pdo, $id, $ipHash);
        if (!$limit['allowed']) {
            $retryAfter = max(1, (int)$limit['retry_after']);
            header('Retry-After: ' . $retryAfter);
            jsonResponse(429, [
                'ok' => false,
                'error' => "Too many incorrect passcode attempts. Please wait {$retryAfter} seconds before trying again.",
                'code' => 'rate_limit_exceeded',
                'retry_after' => $retryAfter,
            ]);
        }
    } catch (Throwable $e) {
        logApiError('unlock_rate_limit_check_failed', $e, ['card_id' => $id]);
    }

    $stmt = $pdo->prepare('SELECT id, payload_json, passcode_hash FROM cards WHERE id = ? AND is_active = 1 LIMIT 1');
    $stmt->execute([$id]);
    $row = $stmt->fetch();

    // Constant-work dummy hash verification mitigates timing differences when card does not exist
    $dummyHash = '$2y$10$92IXUNpkjO0rOQ5byMi.Ye4oKoEa3Ro9llC/.og/at2.uheWG/igi';
    if (!$row) {
        password_verify($passcode, $dummyHash);
        jsonError(404, 'Card not found', 'card_not_found');
    }

    $payload = json_decode((string)$row['payload_json'], true) ?: [];
    $valid = false;
    if (!empty($row['passcode_hash'])) {
        $valid = password_verify($passcode, (string)$row['passcode_hash']);
    } elseif (!empty($payload['pc'])) {
        $valid = hash_equals((string)$payload['pc'], $passcode);
    } else {
        password_verify($passcode, $dummyHash);
    }

    if (!$valid) {
        try {
            $failInfo = recordFailedCardUnlockAttempt($pdo, $id, $ipHash);
            if ($failInfo['retry_after'] > 0) {
                $retryAfter = (int)$failInfo['retry_after'];
                header('Retry-After: ' . $retryAfter);
                jsonResponse(429, [
                    'ok' => false,
                    'error' => "Too many incorrect passcode attempts. Please try again in {$retryAfter} seconds.",
                    'code' => 'rate_limit_exceeded',
                    'retry_after' => $retryAfter,
                ]);
            }
        } catch (Throwable $e) {
            logApiError('unlock_rate_limit_record_failed', $e, ['card_id' => $id]);
        }
        jsonError(401, 'Incorrect passcode', 'invalid_passcode');
    }

    try {
        clearCardUnlockAttempts($pdo, $id, $ipHash);
    } catch (Throwable $e) {
        logApiError('unlock_rate_limit_clear_failed', $e, ['card_id' => $id]);
    }

    $payload = stripPrivateCardFields($payload);
    $payload['i'] = $row['id'];
    if (isset($payload['pkg']) && is_array($payload['pkg'])) {
        $payload['pkg_runtime'] = tplCardRuntimeInfo($pdo, $payload['pkg']);
    }
    jsonSuccess(['unlocked' => true, 'card' => $payload]);
}

/**
 * Offloads inline base64 memory photos to /uploads/media/ so cards.payload_json stays tiny (~2 KB)
 * while preserving 100% original image quality and avoiding MySQL packet/column size failures.
 */
function externalizeMidnightBdayPhotos(array $clean, string $userId): array {
    if (empty($clean['midnightbday']['memories']) || !is_array($clean['midnightbday']['memories'])) {
        return $clean;
    }
    $userDirHash = substr(hash('sha256', $userId), 0, 16);
    $uploadBaseDir = dirname(__DIR__) . '/uploads/media/' . $userDirHash;
    $extMap = ['jpeg' => 'jpg', 'jpg' => 'jpg', 'png' => 'png', 'webp' => 'webp'];

    foreach ($clean['midnightbday']['memories'] as $idx => $mem) {
        if (!is_array($mem)) continue;
        $url = (string)($mem['photoUrl'] ?? '');
        if (preg_match('/^data:image\/(jpeg|jpg|png|webp);base64,([A-Za-z0-9+\/=]+)$/', $url, $m) !== 1) {
            continue;
        }
        $bytes = base64_decode($m[2], true);
        if (!is_string($bytes) || $bytes === '') {
            continue;
        }
        if (!is_dir($uploadBaseDir) && !@mkdir($uploadBaseDir, 0755, true) && !is_dir($uploadBaseDir)) {
            continue;
        }
        $ext = $extMap[strtolower($m[1])] ?? 'jpg';
        $randId = 'med_' . bin2hex(random_bytes(8));
        $destPath = $uploadBaseDir . '/' . $randId . '.' . $ext;
        if (@file_put_contents($destPath, $bytes) !== false) {
            @chmod($destPath, 0644);
            $clean['midnightbday']['memories'][$idx]['photoUrl'] = '/uploads/media/' . $userDirHash . '/' . $randId . '.' . $ext;
        }
    }
    return $clean;
}

// 3. Authenticated Card Creation (POST)
if ($method === 'POST' && ($action === '' || $action === 'create')) {
    $user = requireFirebaseUser($pdo);
    $raw = readJsonBody(2097152);
    [$clean, $packageMediaUrls] = sanitizeAnyCardPayload($pdo, $raw, (string)$user['id']);
    $passcode = trim((string)($raw['pc'] ?? ''));
    $hasPasscode = $passcode !== '';
    $passcodeHash = $hasPasscode ? password_hash($passcode, PASSWORD_DEFAULT) : null;

    // Server-generated unique card ID prevents IDOR overwrite
    $cardId = substr(bin2hex(random_bytes(5)), 0, 8);
    $clean['i'] = $cardId;
    if ($hasPasscode) {
        $clean['has_pc'] = true;
    }
    $clean = externalizeMidnightBdayPhotos($clean, (string)$user['id']);

    $encoded = json_encode($clean, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
    $now = time();

    $pdo->beginTransaction();
    try {
        $purchaseId = null;
        $creditTxId = null;
        $entitlementSource = 'free_template';
        $tpl = resolveTemplateForCard($pdo, (string)$clean['k'], null);

        if (cardRequiresProEntitlement($pdo, $clean, $hasPasscode)) {
            if (userOwnsTemplate($pdo, $user['id'], (string)$clean['k'], (string)($tpl['slug'] ?? ''))) {
                $entitlementSource = 'template_purchase';
            } else {
                // Fallback to historical legacy Pro/VIP credits if the customer holds them
                try {
                    $purchaseId = consumeCreditForCard($pdo, $user['id'], $cardId, $creditTxId);
                    $entitlementSource = 'legacy_credit';
                } catch (PaymentException $e) {
                    if ($e->errorCode === 'no_credits') {
                        throw new PaymentException(
                            'Please purchase this template to publish your card.',
                            402,
                            'template_purchase_required'
                        );
                    }
                    throw $e;
                }
            }
        }

        try {
            $stmt = $pdo->prepare(
                'INSERT INTO cards (id, user_id, purchase_id, entitlement_source, user_email, template_key, to_name, from_name, payload_json, passcode_hash, is_active, created_at, updated_at)
                 VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?, ?)'
            );
            $stmt->execute([
                $cardId,
                $user['id'],
                $purchaseId,
                $entitlementSource,
                $user['email'],
                $clean['k'],
                $clean['t'],
                $clean['f'],
                $encoded,
                $passcodeHash,
                $now,
                $now,
            ]);
        } catch (Throwable $colErr) {
            // Dynamic column-aware fallback so older or partially migrated schemas never fail card creation
            $allData = [
                'id' => $cardId,
                'user_id' => $user['id'],
                'purchase_id' => $purchaseId,
                'entitlement_source' => $entitlementSource,
                'user_email' => $user['email'],
                'template_key' => $clean['k'],
                'to_name' => $clean['t'],
                'from_name' => $clean['f'],
                'payload_json' => $encoded,
                'passcode_hash' => $passcodeHash,
                'is_active' => 1,
                'created_at' => $now,
                'updated_at' => $now,
            ];
            $existingCols = [];
            try {
                $desc = $pdo->query('SHOW COLUMNS FROM cards');
                if ($desc) {
                    foreach ($desc->fetchAll() as $colRow) {
                        $existingCols[] = (string)($colRow['Field'] ?? '');
                    }
                }
            } catch (Throwable $dErr) {
                $existingCols = [];
            }
            if (!empty($existingCols)) {
                $cols = [];
                $placeholders = [];
                $vals = [];
                foreach ($allData as $k => $v) {
                    if (in_array($k, $existingCols, true)) {
                        $cols[] = "`{$k}`";
                        $placeholders[] = '?';
                        $vals[] = $v;
                    }
                }
                $stmt = $pdo->prepare(
                    'INSERT INTO cards (' . implode(', ', $cols) . ') VALUES (' . implode(', ', $placeholders) . ')'
                );
                $stmt->execute($vals);
            } else {
                throw $colErr;
            }
        }

        if ($creditTxId !== null) {
            $pdo->prepare('UPDATE credit_transactions SET card_id = ? WHERE id = ?')
                ->execute([$cardId, $creditTxId]);
        }

        tplAttachMediaToCard($pdo, $packageMediaUrls, $cardId, (string)$user['id']);
        $pdo->commit();
    } catch (PaymentException $e) {
        if ($pdo->inTransaction()) {
            $pdo->rollBack();
        }
        jsonError($e->httpStatus, $e->getMessage(), $e->errorCode);
    } catch (Throwable $e) {
        if ($pdo->inTransaction()) {
            $pdo->rollBack();
        }
        $errCode = ($e instanceof PDOException && isset($e->errorInfo[1])) ? (string)$e->errorInfo[1] : (string)$e->getCode();
        $sqlState = ($e instanceof PDOException && isset($e->errorInfo[0])) ? (string)$e->errorInfo[0] : '';
        logApiError('card_create_failed', $e, [
            'user_id' => $user['id'],
            'template_key' => $clean['k'] ?? '',
            'payload_bytes' => strlen((string)$encoded),
            'sql_state' => $sqlState,
            'err_code' => $errCode,
            'reason' => substr($e->getMessage(), 0, 180),
        ]);
        $tag = $sqlState !== '' ? " (ref: {$sqlState}/{$errCode})" : '';
        jsonError(500, 'Failed to save card. Please try again or contact support.' . $tag, 'card_save_failed');
    }

    // Dispatch email automation off the critical response path so Publish returns instantly
    $publishEmailVars = [
        'template_name' => (string)($tpl['title'] ?? $clean['k']),
        'card_title' => 'For ' . (string)$clean['t'],
        'card_url' => 'https://smoochpage.store/c/' . $cardId,
    ];
    $publishUser = [
        'user_id' => $user['id'],
        'email' => $user['email'],
        'name' => $user['name'] ?? 'Creator',
        'vars' => $publishEmailVars,
    ];
    register_shutdown_function(static function () use ($pdo, $cardId, $publishUser): void {
        if (function_exists('fastcgi_finish_request')) {
            @fastcgi_finish_request();
        }
        try {
            emailEngineDispatchEvent($pdo, 'card.published', $cardId, $publishUser);
        } catch (Throwable $e) {
            // Never affect published card response
        }
    });

    jsonSuccess(['id' => $cardId], 201);
}

// 4. Authenticated Card Update (PUT or POST ?action=update)
if ($method === 'PUT' || ($method === 'POST' && $action === 'update')) {
    $user = requireFirebaseUser($pdo);
    $raw = readJsonBody(2097152);
    $cardId = preg_replace('/[^a-z0-9]/', '', strtolower((string)($raw['i'] ?? $_GET['id'] ?? '')));
    if (!isValidCardId($cardId)) {
        jsonError(400, 'Invalid card ID', 'invalid_card_id');
    }

    $check = $pdo->prepare('SELECT * FROM cards WHERE id = ? AND is_active = 1 LIMIT 1');
    $check->execute([$cardId]);
    $existing = $check->fetch();
    if (!$existing) {
        jsonError(404, 'Card not found', 'card_not_found');
    }
    if ((string)$existing['user_id'] !== $user['id']) {
        jsonError(403, 'You do not have permission to edit this card', 'forbidden');
    }
    if (($existing['entitlement_source'] ?? '') === 'special_gift' || specialGiftProduct(json_decode((string)$existing['payload_json'], true) ?: []) !== null) {
        jsonError(403, 'This gift is live, so it can’t be changed.', 'special_gift_locked');
    }

    [$clean, $packageMediaUrls] = sanitizeAnyCardPayload($pdo, $raw, (string)$user['id']);
    $clean['i'] = $cardId;
    $clean = externalizeMidnightBdayPhotos($clean, (string)$user['id']);
    $passcode = trim((string)($raw['pc'] ?? ''));
    $passcodeHash = $passcode !== '' ? password_hash($passcode, PASSWORD_DEFAULT) : $existing['passcode_hash'];
    if ($passcodeHash) {
        $clean['has_pc'] = true;
    }

    $encoded = json_encode($clean, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
    $pdo->prepare(
        'UPDATE cards SET template_key = ?, to_name = ?, from_name = ?, payload_json = ?, passcode_hash = ?, updated_at = ? WHERE id = ? AND user_id = ?'
    )->execute([
        $clean['k'],
        $clean['t'],
        $clean['f'],
        $encoded,
        $passcodeHash,
        time(),
        $cardId,
        $user['id'],
    ]);
    tplAttachMediaToCard($pdo, $packageMediaUrls, $cardId, (string)$user['id']);

    jsonSuccess(['id' => $cardId]);
}

// 5. Authenticated Card Delete (DELETE or POST ?action=delete)
if ($method === 'DELETE' || ($method === 'POST' && $action === 'delete')) {
    $user = requireFirebaseUser($pdo);
    $body = $method === 'POST' ? readJsonBody(8192) : [];
    $cardId = preg_replace('/[^a-z0-9]/', '', strtolower((string)($body['id'] ?? $_GET['id'] ?? '')));
    if (!isValidCardId($cardId)) {
        jsonError(400, 'Invalid card ID', 'invalid_card_id');
    }

    $check = $pdo->prepare('SELECT id, user_id FROM cards WHERE id = ? AND is_active = 1 LIMIT 1');
    $check->execute([$cardId]);
    $existing = $check->fetch();
    if (!$existing) {
        jsonError(404, 'Card not found', 'card_not_found');
    }
    if ((string)$existing['user_id'] !== $user['id']) {
        jsonError(403, 'You do not have permission to delete this card', 'forbidden');
    }

    $pdo->prepare('UPDATE cards SET is_active = 0, updated_at = ? WHERE id = ? AND user_id = ?')
        ->execute([time(), $cardId, $user['id']]);

    jsonSuccess(['deleted' => true, 'id' => $cardId]);
}

jsonError(400, 'Unknown card action', 'unknown_action');
