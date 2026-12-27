<?php
declare(strict_types=1);

require_once __DIR__ . '/lib/bootstrap.php';
require_once __DIR__ . '/lib/auth.php';
require_once __DIR__ . '/lib/payments.php';
require_once __DIR__ . '/lib/mailer.php';
require_once __DIR__ . '/lib/meta_capi.php';
require_once __DIR__ . '/lib/referrals.php';

function ensureGuestGiftClaimsTable(PDO $pdo): void {
    $driver = $pdo->getAttribute(PDO::ATTR_DRIVER_NAME);
    if ($driver === 'sqlite') {
        $pdo->exec(
            'CREATE TABLE IF NOT EXISTS guest_gift_claims (
                id TEXT PRIMARY KEY,
                order_id TEXT NOT NULL UNIQUE,
                guest_user_id TEXT NOT NULL,
                claimed_user_id TEXT DEFAULT NULL,
                email TEXT NOT NULL,
                phone TEXT DEFAULT \'\',
                template_slug TEXT NOT NULL,
                template_key TEXT NOT NULL,
                payload_json TEXT DEFAULT NULL,
                token_hash TEXT DEFAULT NULL,
                status TEXT NOT NULL DEFAULT \'pending_payment\',
                expires_at INTEGER DEFAULT NULL,
                claimed_at INTEGER DEFAULT NULL,
                email_sent_at INTEGER DEFAULT NULL,
                created_at INTEGER NOT NULL,
                updated_at INTEGER NOT NULL
            )'
        );
        return;
    }

    $pdo->exec(
        'CREATE TABLE IF NOT EXISTS `guest_gift_claims` (
            `id` VARCHAR(32) PRIMARY KEY,
            `order_id` VARCHAR(64) NOT NULL UNIQUE,
            `guest_user_id` VARCHAR(32) NOT NULL,
            `claimed_user_id` VARCHAR(32) DEFAULT NULL,
            `email` VARCHAR(190) NOT NULL,
            `phone` VARCHAR(30) DEFAULT \'\',
            `template_slug` VARCHAR(64) NOT NULL,
            `template_key` VARCHAR(48) NOT NULL,
            `payload_json` LONGTEXT DEFAULT NULL,
            `token_hash` CHAR(64) DEFAULT NULL,
            `status` VARCHAR(24) NOT NULL DEFAULT \'pending_payment\',
            `expires_at` INT UNSIGNED DEFAULT NULL,
            `claimed_at` INT UNSIGNED DEFAULT NULL,
            `email_sent_at` INT UNSIGNED DEFAULT NULL,
            `created_at` INT UNSIGNED NOT NULL,
            `updated_at` INT UNSIGNED NOT NULL,
            INDEX `idx_ggc_email` (`email`),
            INDEX `idx_ggc_token_hash` (`token_hash`),
            INDEX `idx_ggc_status` (`status`)
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci'
    );
}

function findOrCreateGuestUser(PDO $pdo, string $email, string $phone, int $now): string {
    $normEmail = strtolower(trim($email));
    $stmt = $pdo->prepare('SELECT id, phone FROM users WHERE LOWER(email) = ? LIMIT 1');
    $stmt->execute([$normEmail]);
    $existing = $stmt->fetch();
    if ($existing && !empty($existing['id'])) {
        if ($phone !== '' && trim((string)($existing['phone'] ?? '')) === '') {
            try {
                $pdo->prepare('UPDATE users SET phone = ? WHERE id = ?')->execute([$phone, (string)$existing['id']]);
            } catch (Throwable $e) {
                // Non-blocking
            }
        }
        return (string)$existing['id'];
    }

    $newId = 'usr_' . substr(bin2hex(random_bytes(8)), 0, 16);
    $namePart = trim(explode('@', $normEmail)[0] ?: 'Guest');
    $displayName = substr(ucfirst(preg_replace('/[^a-zA-Z0-9 ]+/', ' ', $namePart) ?: 'Guest'), 0, 60);

    try {
        $pdo->prepare(
            'INSERT INTO users (id, name, email, phone, password_hash, is_pro, created_at, last_login)
             VALUES (?, ?, ?, ?, \'\', 0, ?, ?)'
        )->execute([$newId, $displayName, $normEmail, $phone, $now, $now]);
        return $newId;
    } catch (Throwable $e) {
        // Handle concurrent insert race gracefully
        $stmt2 = $pdo->prepare('SELECT id FROM users WHERE LOWER(email) = ? LIMIT 1');
        $stmt2->execute([$normEmail]);
        $row2 = $stmt2->fetch();
        if ($row2 && !empty($row2['id'])) {
            return (string)$row2['id'];
        }
        throw $e;
    }
}

$pdo = requireDbConnection();
ensureGuestGiftClaimsTable($pdo);

$action = sanitizeStringInput($_GET['action'] ?? '', 32);
$cfg = loadAppConfig();
$now = time();

if ($action === 'create_order') {
    requireHttpMethod(['POST']);

    $keyId = trim((string)($cfg['razorpay_key_id'] ?? ''));
    $keySecret = trim((string)($cfg['razorpay_key_secret'] ?? ''));
    if ($keyId === '' || $keySecret === '') {
        logApiError('guest_checkout_razorpay_missing');
        jsonError(500, 'Payment gateway is not configured on server', 'razorpay_not_configured');
    }

    $body = readJsonBody(2097152);
    $rawEmail = strtolower(trim((string)($body['email'] ?? '')));
    $email = filter_var($rawEmail, FILTER_VALIDATE_EMAIL);
    if (!$email) {
        jsonError(400, 'Please enter a valid email address.', 'invalid_email');
    }

    $cleanPhone = preg_replace('/\D+/', '', (string)($body['phone'] ?? '')) ?: '';
    if (strlen($cleanPhone) > 10) {
        $cleanPhone = substr($cleanPhone, -10);
    }
    if (strlen($cleanPhone) !== 10) {
        jsonError(400, 'Please enter a valid 10-digit mobile number.', 'invalid_phone');
    }

    $templateSlug = sanitizeStringInput($body['template_slug'] ?? 'midnight-birthday-bash', 64);
    $couponCode = sanitizeStringInput($body['coupon'] ?? '', 32);
    $payloadRaw = $body['payload'] ?? null;
    $payloadJson = null;
    if (is_array($payloadRaw)) {
        $encoded = json_encode($payloadRaw, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
        if (is_string($encoded) && strlen($encoded) <= 1900000) {
            $payloadJson = $encoded;
        }
    }

    $guestUserId = findOrCreateGuestUser($pdo, (string)$email, $cleanPhone, $now);

    try {
        $pricing = resolveOrderPricing(
            $pdo,
            'template',
            $couponCode,
            $templateSlug,
            'template',
            $guestUserId
        );
    } catch (PaymentException $e) {
        jsonError($e->httpStatus, $e->getMessage(), $e->errorCode);
    }

    $receipt = 'smp_g_' . substr(bin2hex(random_bytes(7)), 0, 12);
    $amountPaise = (int)$pricing['amount_paise'];
    $claimId = 'clm_' . substr(bin2hex(random_bytes(10)), 0, 20);
    $resolvedSlug = (string)($pricing['template_slug'] ?? $templateSlug);
    $resolvedKey = (string)($pricing['template_key'] ?? 'midnightbday');

    $ch = curl_init('https://api.razorpay.com/v1/orders');
    curl_setopt_array($ch, [
        CURLOPT_RETURNTRANSFER => true,
        CURLOPT_POST => true,
        CURLOPT_TIMEOUT => 20,
        CURLOPT_CONNECTTIMEOUT => 8,
        CURLOPT_USERPWD => $keyId . ':' . $keySecret,
        CURLOPT_HTTPHEADER => ['Content-Type: application/json', 'Expect:'],
        CURLOPT_POSTFIELDS => json_encode([
            'amount' => $amountPaise,
            'currency' => 'INR',
            'receipt' => $receipt,
            'notes' => [
                'plan' => 'template',
                'guest_email' => (string)$email,
                'guest_phone' => $cleanPhone,
                'claim_id' => $claimId,
                'template_slug' => $resolvedSlug,
                'platform' => 'smoochpage.store',
            ],
        ]),
    ]);
    $response = curl_exec($ch);
    $httpCode = (int)curl_getinfo($ch, CURLINFO_HTTP_CODE);
    $curlErr = curl_error($ch);
    curl_close($ch);

    if (!is_string($response) || $httpCode >= 400 || $httpCode === 0) {
        logApiError('guest_razorpay_order_failed', null, ['http' => $httpCode, 'curl_err' => $curlErr]);
        jsonError(502, 'Failed to create Razorpay order', 'razorpay_order_failed');
    }

    $order = json_decode($response, true);
    $orderId = is_array($order) ? (string)($order['id'] ?? '') : '';
    if ($orderId === '' || preg_match('/^order_[A-Za-z0-9]+$/', $orderId) !== 1) {
        logApiError('guest_razorpay_invalid_order');
        jsonError(502, 'Invalid order response from Razorpay', 'razorpay_invalid_response');
    }

    try {
        persistOrderWithReservation(
            $pdo,
            $orderId,
            $guestUserId,
            (string)$email,
            $pricing,
            $resolvedSlug,
            $receipt,
            $now
        );

        $pdo->prepare(
            'INSERT INTO guest_gift_claims (id, order_id, guest_user_id, email, phone, template_slug, template_key, payload_json, status, created_at, updated_at)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)'
        )->execute([
            $claimId,
            $orderId,
            $guestUserId,
            (string)$email,
            $cleanPhone,
            $resolvedSlug,
            $resolvedKey,
            $payloadJson,
            'pending_payment',
            $now,
            $now,
        ]);
    } catch (PaymentException $e) {
        jsonError($e->httpStatus, $e->getMessage(), $e->errorCode);
    } catch (Throwable $e) {
        logApiError('guest_order_persist_failed', $e, ['order_id' => $orderId]);
        jsonError(500, 'Failed to save payment order cleanly', 'order_persist_failed');
    }

    try {
        referralSnapshotOrderAttribution($pdo, [
            'order_source' => 'template',
            'order_id' => $orderId,
            'user_id' => $guestUserId,
            'order_type' => 'template',
            'product_slug' => $resolvedSlug,
            'amount_paise' => $amountPaise,
            'visitor_token' => referralExtractVisitorCookie($_COOKIE),
            'cfg' => $cfg,
            'now' => $now,
        ]);
    } catch (Throwable $e) {
        logApiError('referral_guest_snapshot_failed', $e, ['order_id' => $orderId]);
    }

    jsonSuccess([
        'claim_id' => $claimId,
        'order_id' => $orderId,
        'amount' => $amountPaise,
        'original_amount' => $pricing['original_amount_paise'],
        'discount_amount' => $pricing['discount_paise'],
        'currency' => 'INR',
        'key_id' => $keyId,
        'label' => $pricing['label'],
        'template_slug' => $resolvedSlug,
    ]);
}

if ($action === 'verify_payment') {
    requireHttpMethod(['POST']);

    $keySecret = trim((string)($cfg['razorpay_key_secret'] ?? ''));
    if ($keySecret === '') {
        jsonError(500, 'Payment verification is not configured', 'razorpay_not_configured');
    }

    $body = readJsonBody(16384);
    $claimId = sanitizeStringInput($body['claim_id'] ?? '', 32);
    $orderId = sanitizeStringInput($body['razorpay_order_id'] ?? '', 64);
    $paymentId = sanitizeStringInput($body['razorpay_payment_id'] ?? '', 64);
    $signature = sanitizeStringInput($body['razorpay_signature'] ?? '', 128);

    if ($claimId === '' || $orderId === '' || $paymentId === '' || $signature === '') {
        jsonError(400, 'Missing payment verification fields', 'missing_fields');
    }
    if (preg_match('/^order_[A-Za-z0-9]+$/', $orderId) !== 1 || preg_match('/^pay_[A-Za-z0-9]+$/', $paymentId) !== 1) {
        jsonError(400, 'Malformed order or payment ID', 'malformed_ids');
    }

    $cStmt = $pdo->prepare('SELECT * FROM guest_gift_claims WHERE id = ? AND order_id = ? LIMIT 1');
    $cStmt->execute([$claimId, $orderId]);
    $claim = $cStmt->fetch();
    if (!$claim) {
        jsonError(404, 'Order claim record not found', 'claim_not_found');
    }

    $expectedSignature = hash_hmac('sha256', $orderId . '|' . $paymentId, $keySecret);
    if (!hash_equals($expectedSignature, $signature)) {
        logApiError('guest_invalid_signature', null, ['order_id' => $orderId, 'claim_id' => $claimId]);
        jsonError(400, 'Invalid payment signature', 'invalid_signature');
    }

    try {
        $result = fulfillPaidOrder($pdo, $orderId, $paymentId, $signature, null, 'INR', (string)$claim['guest_user_id']);
    } catch (PaymentException $e) {
        jsonError($e->httpStatus, $e->getMessage(), $e->errorCode);
    } catch (Throwable $e) {
        logApiError('guest_verify_tx_failed', $e, ['order_id' => $orderId]);
        jsonError(500, 'Failed to finalize payment', 'payment_finalize_failed');
    }

    // Mint a 30-day CSPRNG claim token so the buyer can click from email, create/sign in with the exact email, and claim ownership.
    $rawToken = bin2hex(random_bytes(32));
    $tokenHash = hash('sha256', $rawToken);
    $expiresAt = $now + (30 * 86400);
    $claimUrl = 'https://smoochpage.store/claim?token=' . urlencode($rawToken);

    $pdo->prepare(
        'UPDATE guest_gift_claims
         SET token_hash = ?, status = ?, expires_at = ?, updated_at = ?
         WHERE id = ? AND status = \'pending_payment\''
    )->execute([$tokenHash, 'paid', $expiresAt, $now, $claimId]);

    // Send access email after flushing the payment-confirmed response so SMTP never blocks the customer
    $claimUrl = 'https://smoochpage.store/claim?token=' . urlencode($rawToken);
    $email = (string)$claim['email'];
    $templateSlug = (string)$claim['template_slug'];
    $templateName = ucwords(str_replace('-', ' ', $templateSlug));
    $safeEmail = htmlspecialchars($email, ENT_QUOTES, 'UTF-8');
    $safeOrder = htmlspecialchars($orderId, ENT_QUOTES, 'UTF-8');
    $safeName = htmlspecialchars($templateName, ENT_QUOTES, 'UTF-8');
    $safeUrl = htmlspecialchars($claimUrl, ENT_QUOTES, 'UTF-8');

    $html = <<<HTML
<div style="font-family:Inter,Arial,sans-serif;max-width:560px;margin:0 auto;padding:28px 24px;background:#ffffff;border:1px solid #f2dbe3;border-radius:18px;color:#1d1218;">
  <div style="font-size:12px;font-weight:700;letter-spacing:0.08em;text-transform:uppercase;color:#c8385a;margin-bottom:8px;">Payment Confirmed</div>
  <h1 style="font-size:24px;margin:0 0 12px;color:#1d1218;">Your {$safeName} is ready! 🎉</h1>
  <p style="font-size:14.5px;line-height:1.6;color:#4a3340;margin:0 0 18px;">
    Thank you for your order (<strong>{$safeOrder}</strong>). Click the button below to accept your gift, create or sign in to your SmoochPage account with <strong>{$safeEmail}</strong>, publish your private link, and track every view.
  </p>
  <div style="margin:24px 0;">
    <a href="{$safeUrl}" style="display:inline-block;background:#c8385a;color:#ffffff;text-decoration:none;font-weight:700;font-size:15px;padding:13px 28px;border-radius:999px;">
      Access Now &amp; Verify Email →
    </a>
  </div>
  <p style="font-size:12.5px;line-height:1.5;color:#7a606c;margin:16px 0 0;">
    Clicking <strong>Access Now</strong> verifies <strong>{$safeEmail}</strong> and opens your gift portal automatically — no password required.
  </p>
</div>
HTML;

    $guestUserId = (string)$claim['guest_user_id'];
    register_shutdown_function(static function () use ($pdo, $email, $templateName, $orderId, $claimUrl, $html, $guestUserId, $claimId, $now): void {
        if (function_exists('fastcgi_finish_request')) {
            @fastcgi_finish_request();
        }
        try {
            $mailRes = sendSmtpEmail($pdo, [
                'to' => $email,
                'subject' => "Your {$templateName} Gift Link — Order Confirmed",
                'html' => $html,
                'text' => "Payment confirmed for {$templateName} (Order {$orderId}). Accept and claim your gift using {$email}: {$claimUrl}",
                'template_type' => 'guest_gift_claim',
                'user_id' => $guestUserId,
            ]);
            if (!empty($mailRes['ok'])) {
                $pdo->prepare('UPDATE guest_gift_claims SET email_sent_at = ?, updated_at = ? WHERE id = ?')
                    ->execute([$now, $now, $claimId]);
            }
        } catch (Throwable $e) {
            logApiError('guest_async_email_failed', $e, ['order_id' => $orderId]);
        }
    });

    try {
        $ordFeeStmt = $pdo->prepare('SELECT amount_paise, currency FROM orders WHERE order_id = ? LIMIT 1');
        $ordFeeStmt->execute([$orderId]);
        $ordRow = $ordFeeStmt->fetch();
        $ordAmtPaise = (int)($ordRow['amount_paise'] ?? 0);
        referralRecordOrderCaptured($pdo, [
            'order_source' => 'template',
            'order_id' => $orderId,
            'payment_id' => $paymentId,
            'captured_paise' => $ordAmtPaise,
            'gateway_fee_paise' => null,
            'gateway_tax_paise' => null,
        ]);
        if (empty($result['already_fulfilled'])) {
            metaCapiSendPurchase($pdo, [
                'order_id' => $orderId,
                'value' => $ordAmtPaise / 100,
                'currency' => (string)($ordRow['currency'] ?? 'INR'),
                'content_name' => $templateSlug,
                'email' => $email,
                'user_id' => (string)$claim['guest_user_id'],
            ], $cfg);
        }
    } catch (Throwable $e) {
        logApiError('guest_post_verify_hook_failed', $e, ['order_id' => $orderId]);
    }

    jsonSuccess([
        'verified' => true,
        'order_id' => $orderId,
        'payment_id' => $paymentId,
        'email' => $email,
        'email_sent' => true,
        'claim_url' => $claimUrl,
    ]);
}

if ($action === 'inspect_claim') {
    requireHttpMethod(['GET']);
    $rawToken = trim((string)($_GET['token'] ?? ''));
    if (strlen($rawToken) < 32 || !ctype_xdigit($rawToken)) {
        jsonError(400, 'Invalid claim link.', 'invalid_token');
    }

    $tokenHash = hash('sha256', $rawToken);
    $stmt = $pdo->prepare(
        'SELECT id, order_id, email, template_slug, template_key, status, expires_at, claimed_at, payload_json
         FROM guest_gift_claims WHERE token_hash = ? LIMIT 1'
    );
    $stmt->execute([$tokenHash]);
    $claim = $stmt->fetch();
    if (!$claim) {
        jsonError(404, 'Claim link not found or already replaced.', 'claim_not_found');
    }
    if (!empty($claim['expires_at']) && (int)$claim['expires_at'] < $now && $claim['status'] !== 'claimed') {
        jsonError(410, 'This claim link has expired. Please contact support with your Order ID.', 'claim_expired');
    }

    jsonSuccess([
        'order_id' => (string)$claim['order_id'],
        'email' => (string)$claim['email'],
        'template_slug' => (string)$claim['template_slug'],
        'template_key' => (string)$claim['template_key'],
        'template_title' => ucwords(str_replace('-', ' ', (string)$claim['template_slug'])),
        'status' => (string)$claim['status'],
        'expires_at' => (int)($claim['expires_at'] ?? 0),
        'claimed_at' => $claim['claimed_at'] !== null ? (int)$claim['claimed_at'] : null,
        'has_payload' => !empty($claim['payload_json']),
    ]);
}

if ($action === 'verify_magic_link') {
    requireHttpMethod(['POST']);
    $body = readJsonBody(4096);
    $rawToken = trim((string)($body['token'] ?? ''));
    if (strlen($rawToken) < 32 || !ctype_xdigit($rawToken)) {
        jsonError(400, 'Invalid verification link.', 'invalid_token');
    }

    $tokenHash = hash('sha256', $rawToken);
    $stmt = $pdo->prepare('SELECT * FROM guest_gift_claims WHERE token_hash = ? LIMIT 1');
    $stmt->execute([$tokenHash]);
    $claim = $stmt->fetch();
    if (!$claim) {
        jsonError(404, 'Verification link not found.', 'claim_not_found');
    }
    if (!empty($claim['expires_at']) && (int)$claim['expires_at'] < $now && $claim['status'] !== 'claimed') {
        jsonError(410, 'This link has expired. Use Email OTP to verify and access your order.', 'claim_expired');
    }

    // Issue verified 24h email session cookie (HttpOnly, SameSite=Lax) using HMAC-SHA256
    $email = strtolower(trim((string)$claim['email']));
    $secret = trim((string)($cfg['otp_session_secret'] ?? ''));
    if ($secret === '') {
        $secret = trim((string)($cfg['razorpay_key_secret'] ?? ''));
    }
    if ($secret === '') {
        $secret = hash('sha256', (string)($cfg['db_pass'] ?? 'smoochpage_fallback_key') . ':sp_otp_v1');
    }
    $signingKey = hash('sha256', 'sp_otp_signing_key:' . $secret, true);
    $sessionPayload = base64_encode(json_encode([
        'email' => $email,
        'iat' => $now,
        'exp' => $now + 86400,
    ]));
    $sessionSig = hash_hmac('sha256', $sessionPayload, $signingKey);
    $sessionCookie = 'sp_otp_v1.' . $sessionPayload . '.' . $sessionSig;
    $isHttps = (!empty($_SERVER['HTTPS']) && $_SERVER['HTTPS'] !== 'off')
        || (($_SERVER['HTTP_X_FORWARDED_PROTO'] ?? '') === 'https');
    setcookie('sp_otp_session', $sessionCookie, [
        'expires' => $now + 86400,
        'path' => '/',
        'secure' => $isHttps,
        'httponly' => true,
        'samesite' => 'Lax',
    ]);

    $payload = null;
    if (!empty($claim['payload_json'])) {
        $decoded = json_decode((string)$claim['payload_json'], true);
        if (is_array($decoded)) {
            $payload = $decoded;
        }
    }

    jsonSuccess([
        'verified' => true,
        'email' => $email,
        'order_id' => (string)$claim['order_id'],
        'template_slug' => (string)$claim['template_slug'],
        'template_title' => ucwords(str_replace('-', ' ', (string)$claim['template_slug'])),
        'payload' => $payload,
    ]);
}

if ($action === 'accept_claim') {
    requireHttpMethod(['POST']);
    $user = requireFirebaseUser($pdo);
    $body = readJsonBody(16384);
    $rawToken = trim((string)($body['token'] ?? ''));
    if (strlen($rawToken) < 32 || !ctype_xdigit($rawToken)) {
        jsonError(400, 'Invalid claim token.', 'invalid_token');
    }

    $tokenHash = hash('sha256', $rawToken);
    $stmt = $pdo->prepare('SELECT * FROM guest_gift_claims WHERE token_hash = ? LIMIT 1');
    $stmt->execute([$tokenHash]);
    $claim = $stmt->fetch();
    if (!$claim) {
        jsonError(404, 'Claim link not found.', 'claim_not_found');
    }
    if (!empty($claim['expires_at']) && (int)$claim['expires_at'] < $now && $claim['status'] !== 'claimed') {
        jsonError(410, 'This claim link has expired.', 'claim_expired');
    }
    if (strtolower(trim((string)$user['email'])) !== strtolower(trim((string)$claim['email']))) {
        jsonError(
            403,
            'Please sign in with ' . (string)$claim['email'] . ' to claim this gift.',
            'email_mismatch'
        );
    }

    $guestUserId = (string)$claim['guest_user_id'];
    $authUserId = (string)$user['id'];
    $orderId = (string)$claim['order_id'];

    if ($claim['status'] !== 'claimed') {
        $pdo->beginTransaction();
        try {
            if ($guestUserId !== $authUserId) {
                $pdo->prepare('UPDATE orders SET user_id = ? WHERE order_id = ? AND user_id = ?')
                    ->execute([$authUserId, $orderId, $guestUserId]);
                $pdo->prepare('UPDATE template_entitlements SET user_id = ? WHERE order_id = ? AND user_id = ?')
                    ->execute([$authUserId, $orderId, $guestUserId]);
            }
            $pdo->prepare(
                'UPDATE guest_gift_claims SET status = ?, claimed_user_id = ?, claimed_at = ?, updated_at = ? WHERE id = ?'
            )->execute(['claimed', $authUserId, $now, $now, (string)$claim['id']]);
            $pdo->commit();
        } catch (Throwable $e) {
            $pdo->rollBack();
            logApiError('guest_accept_claim_failed', $e, ['order_id' => $orderId]);
            jsonError(500, 'Could not complete gift claim. Please try again.', 'claim_failed');
        }
    }

    $payload = null;
    if (!empty($claim['payload_json'])) {
        $decoded = json_decode((string)$claim['payload_json'], true);
        if (is_array($decoded)) {
            $payload = $decoded;
        }
    }

    jsonSuccess([
        'claimed' => true,
        'order_id' => $orderId,
        'template_slug' => (string)$claim['template_slug'],
        'template_key' => (string)$claim['template_key'],
        'payload' => $payload,
        'entitlements' => getUserEntitlementSummary($pdo, $authUserId),
    ]);
}

jsonError(400, 'Unsupported action', 'invalid_action');
