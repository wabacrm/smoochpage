<?php
declare(strict_types=1);

require_once __DIR__ . '/bouquet.php';
require_once __DIR__ . '/coupons.php';
require_once __DIR__ . '/meta_capi.php';
require_once __DIR__ . '/referrals.php';

/**
 * Verify a Razorpay checkout payment signature (order_id|payment_id).
 */
function bouquetVerifyRazorpaySignature(string $orderId, string $paymentId, string $signature, string $keySecret): bool {
    if (preg_match('/^order_[A-Za-z0-9]+$/', $orderId) !== 1) {
        return false;
    }
    if (preg_match('/^pay_[A-Za-z0-9]+$/', $paymentId) !== 1) {
        return false;
    }
    if ($signature === '' || $keySecret === '') {
        return false;
    }
    $expected = hash_hmac('sha256', $orderId . '|' . $paymentId, $keySecret);
    return hash_equals($expected, $signature);
}

/**
 * Generate a unique recipient slug for a published bouquet.
 */
function bouquetGenerateUniqueSlug(PDO $pdo, array $config, string $bouquetId): string {
    if (!empty($config['customUrlEnabled'])) {
        $requested = bouquetNormalizeCustomSlug((string)($config['customSlug'] ?? ''));
        if ($requested !== '') {
            $chk = $pdo->prepare('SELECT id FROM bouquet_creations WHERE recipient_slug = ? AND id <> ? LIMIT 1');
            $chk->execute([$requested, $bouquetId]);
            if (!$chk->fetch(PDO::FETCH_ASSOC)) {
                return $requested;
            }
        }
    }

    $recipientRaw = strtolower(trim((string)($config['messages']['recipientName'] ?? '')));
    $prefix = preg_replace('/[^a-z0-9]+/', '-', $recipientRaw);
    $prefix = trim((string)$prefix, '-');
    $prefix = substr($prefix, 0, 18);
    if ($prefix === '') {
        $prefix = 'gift';
    }

    for ($i = 0; $i < 8; $i++) {
        $candidate = $prefix . '-' . substr(bin2hex(random_bytes(4)), 0, 6);
        $chk = $pdo->prepare('SELECT id FROM bouquet_creations WHERE recipient_slug = ? LIMIT 1');
        $chk->execute([$candidate]);
        if (!$chk->fetch(PDO::FETCH_ASSOC)) {
            return $candidate;
        }
    }

    return 'bq-' . substr(bin2hex(random_bytes(6)), 0, 10);
}

/**
 * Call Razorpay Orders API to create an order in integer paise.
 */
function bouquetCallRazorpayOrderApi(string $keyId, string $keySecret, int $amountPaise, string $receipt, array $notes): string {
    $ch = curl_init('https://api.razorpay.com/v1/orders');
    curl_setopt_array($ch, [
        CURLOPT_RETURNTRANSFER => true,
        CURLOPT_POST => true,
        CURLOPT_TIMEOUT => 12,
        CURLOPT_CONNECTTIMEOUT => 5,
        CURLOPT_USERPWD => $keyId . ':' . $keySecret,
        CURLOPT_HTTPHEADER => ['Content-Type: application/json'],
        CURLOPT_POSTFIELDS => json_encode([
            'amount' => $amountPaise,
            'currency' => 'INR',
            'receipt' => $receipt,
            'notes' => $notes,
        ]),
    ]);

    $response = curl_exec($ch);
    $httpCode = (int)curl_getinfo($ch, CURLINFO_HTTP_CODE);
    curl_close($ch);

    if (!is_string($response) || $httpCode >= 400 || $httpCode === 0) {
        throw new BouquetValidationException('Failed to create Razorpay order', 502, 'razorpay_order_failed');
    }

    $order = json_decode($response, true);
    $orderId = is_array($order) ? (string)($order['id'] ?? '') : '';
    if ($orderId === '' || preg_match('/^order_[A-Za-z0-9]+$/', $orderId) !== 1) {
        throw new BouquetValidationException('Invalid order response from Razorpay', 502, 'razorpay_invalid_response');
    }

    return $orderId;
}

/**
 * Create a server-priced Razorpay checkout order for an owned bouquet draft.
 *
 * @param callable|null $orderCreator Optional fn(int $amountPaise, string $receipt, array $notes): string for tests
 */
function bouquetCreateCheckoutOrder(
    PDO $pdo,
    array $user,
    string $bouquetId,
    array $razorpayCfg,
    ?callable $orderCreator = null,
    ?string $couponCode = null
): array {
    $id = preg_replace('/[^a-zA-Z0-9_-]/', '', $bouquetId);
    if ($id === '') {
        throw new BouquetValidationException('Missing bouquet_id', 400, 'missing_bouquet_id');
    }

    $stmt = $pdo->prepare('SELECT * FROM bouquet_creations WHERE id = ? LIMIT 1');
    $stmt->execute([$id]);
    $row = $stmt->fetch(PDO::FETCH_ASSOC);
    if (!$row) {
        throw new BouquetValidationException('Bouquet not found', 404, 'not_found');
    }
    if ((string)$row['user_id'] !== (string)$user['id']) {
        throw new BouquetValidationException('Forbidden', 403, 'forbidden');
    }
    if ((string)$row['payment_status'] === 'paid' && (int)$row['is_published'] === 1) {
        throw new BouquetValidationException('This bouquet is already paid and published', 409, 'already_paid');
    }

    $config = json_decode((string)$row['bouquet_json'], true);
    if (!is_array($config)) {
        throw new BouquetValidationException('Invalid bouquet configuration', 400, 'invalid_bouquet');
    }

    $validated = validateAndPriceBouquet($config);
    $pricing = $validated['pricing'];

    if ($pricing['piece_count'] < 1 || $pricing['total_paise'] < BOUQUET_PIECE_PAISE) {
        throw new BouquetValidationException('Add at least 1 flower or add-on before checkout', 400, 'empty_bouquet');
    }

    $baseAmountPaise = (int)$pricing['total_paise'];
    $couponDiscountPaise = 0;
    $appliedCoupon = null;
    $cleanCoupon = normalizeCouponCode((string)($couponCode ?? ''));

    if ($cleanCoupon !== '') {
        $couponRow = null;
        try {
            $cStmt = $pdo->prepare(
                'SELECT code, discount_type, discount_value, min_order_inr, max_uses, used_count, expires_at, is_active
                 FROM coupons WHERE code = ? LIMIT 1'
            );
            $cStmt->execute([$cleanCoupon]);
            $couponRow = $cStmt->fetch(PDO::FETCH_ASSOC);
        } catch (Throwable $e) {
            $couponRow = null;
        }

        if ($couponRow) {
            $now = time();
            if (!(bool)$couponRow['is_active']) {
                throw new BouquetValidationException('Coupon code is inactive', 400, 'invalid_coupon');
            }
            if ($couponRow['expires_at'] !== null && (int)$couponRow['expires_at'] < $now) {
                throw new BouquetValidationException('Coupon code has expired', 400, 'expired_coupon');
            }
            if ($couponRow['max_uses'] !== null && (int)$couponRow['used_count'] >= (int)$couponRow['max_uses']) {
                throw new BouquetValidationException('Coupon usage limit reached', 400, 'coupon_exhausted');
            }
            if ((int)$couponRow['min_order_inr'] * 100 > $baseAmountPaise) {
                throw new BouquetValidationException('Order amount does not meet coupon minimum', 400, 'coupon_min_not_met');
            }

            $type = (string)$couponRow['discount_type'];
            $val = (int)$couponRow['discount_value'];
            $couponDiscountPaise = $type === 'percent'
                ? (int)round($baseAmountPaise * (min(95, max(0, $val)) / 100), 0, PHP_ROUND_HALF_UP)
                : min(max(0, $baseAmountPaise - 100), max(0, $val * 100));
            $appliedCoupon = (string)$couponRow['code'];
        } else {
            try {
                $sRow = $pdo->query("SELECT setting_value FROM site_settings WHERE setting_key = 'config' LIMIT 1")->fetch(PDO::FETCH_ASSOC);
                $sData = ($sRow && !empty($sRow['setting_value'])) ? (json_decode((string)$sRow['setting_value'], true) ?: []) : [];
                foreach (($sData['coupons'] ?? []) as $c) {
                    if (normalizeCouponCode((string)($c['code'] ?? '')) === $cleanCoupon) {
                        $type = (string)($c['type'] ?? 'percent');
                        $val = (int)($c['value'] ?? 0);
                        $couponDiscountPaise = $type === 'percent'
                            ? (int)round($baseAmountPaise * (min(95, max(0, $val)) / 100), 0, PHP_ROUND_HALF_UP)
                            : min(max(0, $baseAmountPaise - 100), max(0, $val * 100));
                        $appliedCoupon = $cleanCoupon;
                        break;
                    }
                }
            } catch (Throwable $e) {
                // ignore if site_settings absent in isolated test DB
            }
            if ($appliedCoupon === null) {
                throw new BouquetValidationException('Invalid coupon code', 400, 'invalid_coupon');
            }
        }
    }

    $finalAmountPaise = max(100, $baseAmountPaise - $couponDiscountPaise);

    if (!empty($config['customUrlEnabled'])) {
        $requestedSlug = bouquetNormalizeCustomSlug((string)($config['customSlug'] ?? ''));
        if ($requestedSlug === '') {
            throw new BouquetValidationException('Invalid custom URL slug (min 3 alphanumeric characters)', 400, 'invalid_custom_slug');
        }
        $slugChk = $pdo->prepare('SELECT id FROM bouquet_creations WHERE recipient_slug = ? AND id <> ? LIMIT 1');
        $slugChk->execute([$requestedSlug, $id]);
        if ($slugChk->fetch(PDO::FETCH_ASSOC)) {
            throw new BouquetValidationException('That custom URL is already taken. Please choose another.', 409, 'slug_taken');
        }
    }

    $keyId = trim((string)($razorpayCfg['razorpay_key_id'] ?? ''));
    $keySecret = trim((string)($razorpayCfg['razorpay_key_secret'] ?? ''));
    if ($orderCreator === null && ($keyId === '' || $keySecret === '')) {
        throw new BouquetValidationException('Payment gateway is not configured on server', 500, 'razorpay_not_configured');
    }

    $receipt = 'bq_' . substr(bin2hex(random_bytes(8)), 0, 14);
    $notes = [
        'product' => 'bouquet_studio',
        'bouquet_id' => $id,
        'user_id' => (string)$user['id'],
        'piece_count' => (string)$pricing['piece_count'],
    ];
    if ($appliedCoupon !== null) {
        $notes['coupon_code'] = $appliedCoupon;
    }

    $orderId = $orderCreator !== null
        ? (string)$orderCreator($finalAmountPaise, $receipt, $notes)
        : bouquetCallRazorpayOrderApi($keyId, $keySecret, $finalAmountPaise, $receipt, $notes);

    if (preg_match('/^order_[A-Za-z0-9]+$/', $orderId) !== 1) {
        throw new BouquetValidationException('Invalid order id generated', 502, 'razorpay_invalid_response');
    }

    $now = time();
    $pdo->beginTransaction();
    try {
        $pdo->prepare(
            'INSERT INTO bouquet_orders (order_id, bouquet_id, user_id, amount_paise, currency, status, created_at)
             VALUES (?, ?, ?, ?, ?, ?, ?)'
        )->execute([$orderId, $id, $user['id'], $finalAmountPaise, 'INR', 'created', $now]);

        $pdo->prepare(
            'UPDATE bouquet_creations
             SET piece_count = ?, price_paise = ?, custom_url_paise = ?, razorpay_order_id = ?, payment_status = ?, updated_at = ?
             WHERE id = ? AND user_id = ?'
        )->execute([
            $pricing['piece_count'],
            $finalAmountPaise,
            $pricing['custom_url_paise'],
            $orderId,
            'pending',
            $now,
            $id,
            $user['id'],
        ]);

        $pdo->commit();
    } catch (Throwable $e) {
        if ($pdo->inTransaction()) {
            $pdo->rollBack();
        }
        throw $e;
    }

    // Capture immutable Instagram Partner attribution snapshot for Bouquet order (never blocks checkout).
    try {
        referralSnapshotOrderAttribution($pdo, [
            'order_source' => 'bouquet',
            'order_id' => $orderId,
            'user_id' => (string)$user['id'],
            'order_type' => 'bouquet',
            'product_slug' => '3d-bouquet',
            'amount_paise' => $finalAmountPaise,
            'visitor_token' => referralExtractVisitorCookie($_COOKIE),
            'cfg' => $razorpayCfg,
            'now' => $now,
        ]);
    } catch (Throwable $e) {
        logApiError('referral_bouquet_snapshot_failed', $e, ['order_id' => $orderId]);
    }

    return [
        'order_id' => $orderId,
        'amount_paise' => $finalAmountPaise,
        'base_amount_paise' => $baseAmountPaise,
        'discount_paise' => $couponDiscountPaise,
        'coupon_code' => $appliedCoupon,
        'currency' => 'INR',
        'key_id' => $keyId,
        'bouquet_id' => $id,
        'pricing' => $pricing,
    ];
}

/**
 * Transactionally fulfill a paid bouquet order and publish the bouquet.
 * Idempotent across verify + webhook replays.
 */
function bouquetFulfillPaidOrder(
    PDO $pdo,
    string $orderId,
    string $paymentId,
    ?string $signature = null,
    ?int $expectedAmountPaise = null,
    ?int $now = null
): array {
    $nowTs = $now ?? time();
    $driver = (string)$pdo->getAttribute(PDO::ATTR_DRIVER_NAME);
    $forUpdate = $driver === 'mysql' ? ' FOR UPDATE' : '';

    $pdo->beginTransaction();
    try {
        $oStmt = $pdo->prepare("SELECT * FROM bouquet_orders WHERE order_id = ? LIMIT 1{$forUpdate}");
        $oStmt->execute([$orderId]);
        $order = $oStmt->fetch(PDO::FETCH_ASSOC);
        if (!$order) {
            $pdo->rollBack();
            return ['ok' => false, 'status' => 'order_not_found'];
        }

        $bouquetId = (string)$order['bouquet_id'];
        $bStmt = $pdo->prepare("SELECT * FROM bouquet_creations WHERE id = ? LIMIT 1{$forUpdate}");
        $bStmt->execute([$bouquetId]);
        $bouquet = $bStmt->fetch(PDO::FETCH_ASSOC);
        if (!$bouquet) {
            $pdo->rollBack();
            return ['ok' => false, 'status' => 'bouquet_not_found'];
        }

        if ((string)$order['status'] === 'paid') {
            $pdo->commit();
            return [
                'ok' => true,
                'already_paid' => true,
                'bouquet_id' => $bouquetId,
                'recipient_slug' => $bouquet['recipient_slug'],
            ];
        }

        if ((string)$order['status'] === 'refunded') {
            $pdo->rollBack();
            return ['ok' => false, 'status' => 'already_refunded'];
        }

        if ((string)$bouquet['payment_status'] === 'paid' && (string)($bouquet['razorpay_order_id'] ?? '') !== $orderId) {
            $pdo->prepare('UPDATE bouquet_creations SET reconciliation_note = ?, updated_at = ? WHERE id = ?')
                ->execute(['duplicate_order_paid:' . $orderId, $nowTs, $bouquetId]);
            bouquetFlagPaidOrder($pdo, $orderId, $paymentId, 'already_paid', $nowTs);
            $pdo->commit();
            return ['ok' => false, 'status' => 'bouquet_already_paid'];
        }

        if ($expectedAmountPaise !== null && (int)$order['amount_paise'] !== $expectedAmountPaise) {
            $pdo->prepare('UPDATE bouquet_creations SET reconciliation_note = ?, updated_at = ? WHERE id = ?')
                ->execute(['amount_mismatch', $nowTs, $bouquetId]);
            bouquetFlagPaidOrder($pdo, $orderId, $paymentId, 'amount_mismatch', $nowTs);
            $pdo->commit();
            return ['ok' => false, 'status' => 'amount_mismatch'];
        }

        $config = json_decode((string)$bouquet['bouquet_json'], true);
        if (!is_array($config)) {
            $config = [];
        }

        $slug = trim((string)($bouquet['recipient_slug'] ?? ''));
        if ($slug === '') {
            $slug = bouquetGenerateUniqueSlug($pdo, $config, $bouquetId);
        }

        $pdo->prepare(
            'UPDATE bouquet_orders
             SET status = ?, payment_id = ?, razorpay_signature = COALESCE(?, razorpay_signature), paid_at = COALESCE(paid_at, ?)
             WHERE order_id = ?'
        )->execute(['paid', $paymentId, $signature, $nowTs, $orderId]);

        $pdo->prepare(
            'UPDATE bouquet_creations
             SET payment_status = ?, is_published = 1, published_at = COALESCE(published_at, ?),
                 razorpay_order_id = ?, razorpay_payment_id = ?, recipient_slug = ?, updated_at = ?
             WHERE id = ?'
        )->execute(['paid', $nowTs, $orderId, $paymentId, $slug, $nowTs, $bouquetId]);

        $pdo->commit();
        try {
            referralRecordOrderCaptured($pdo, [
                'order_source' => 'bouquet',
                'order_id' => $orderId,
                'payment_id' => $paymentId,
                'captured_paise' => (int)($order['amount_paise'] ?? 0),
                'gateway_fee_paise' => null,
                'gateway_tax_paise' => null,
                'now' => $nowTs,
            ]);
        } catch (Throwable $e) {
            logApiError('referral_bouquet_capture_failed', $e, ['order_id' => $orderId]);
        }
        metaCapiSendPurchase($pdo, [
            'order_id' => $orderId,
            'value' => ((int)($order['amount_paise'] ?? 0)) / 100,
            'currency' => 'INR',
            'content_name' => '3D Bouquet Studio',
            'user_id' => (string)($bouquet['user_id'] ?? ''),
        ]);
        return [
            'ok' => true,
            'already_paid' => false,
            'bouquet_id' => $bouquetId,
            'recipient_slug' => $slug,
        ];
    } catch (Throwable $e) {
        if ($pdo->inTransaction()) {
            $pdo->rollBack();
        }
        throw $e;
    }
}

/** Money arrived for an order that can't be delivered. Keep the payment on the order, so the admin panel shows it. */
function bouquetFlagPaidOrder(PDO $pdo, string $orderId, string $paymentId, string $why, int $now): void {
    $pdo->prepare('UPDATE bouquet_orders SET payment_id = ?, failure_reason = ?, paid_at = COALESCE(paid_at, ?) WHERE order_id = ?')
        ->execute([$paymentId, 'needs_review:' . $why, $now, $orderId]);
}

/**
 * Mark an unpaid bouquet order as failed without ever publishing the bouquet.
 */
function bouquetMarkOrderFailed(PDO $pdo, string $orderId, string $paymentId = '', string $reason = 'payment_failed', ?int $now = null): array {
    $nowTs = $now ?? time();
    $pdo->beginTransaction();
    try {
        $stmt = $pdo->prepare('SELECT order_id, bouquet_id, status FROM bouquet_orders WHERE order_id = ? LIMIT 1');
        $stmt->execute([$orderId]);
        $order = $stmt->fetch(PDO::FETCH_ASSOC);
        if (!$order) {
            $pdo->rollBack();
            return ['ok' => false, 'status' => 'order_not_found'];
        }
        if (in_array((string)$order['status'], ['paid', 'refunded'], true)) {
            $pdo->commit();
            return ['ok' => false, 'status' => 'already_finalized'];
        }

        $pdo->prepare(
            "UPDATE bouquet_orders SET status = 'failed', failure_reason = ?, payment_id = COALESCE(NULLIF(?, ''), payment_id) WHERE order_id = ?"
        )->execute([mb_substr($reason, 0, 255), $paymentId, $orderId]);

        $pdo->prepare(
            "UPDATE bouquet_creations SET payment_status = 'failed', is_published = 0, updated_at = ? WHERE id = ? AND payment_status <> 'paid'"
        )->execute([$nowTs, $order['bouquet_id']]);

        $pdo->commit();
        return ['ok' => true, 'status' => 'marked_failed', 'order_id' => (string)$order['order_id'], 'bouquet_id' => $order['bouquet_id']];
    } catch (Throwable $e) {
        if ($pdo->inTransaction()) {
            $pdo->rollBack();
        }
        throw $e;
    }
}

/**
 * Process a verified refund webhook by marking the order refunded and unpublishing the bouquet.
 */
function bouquetProcessWebhookRefund(PDO $pdo, string $paymentId, string $refundId, ?int $now = null): array {
    $nowTs = $now ?? time();
    $pdo->beginTransaction();
    try {
        $stmt = $pdo->prepare('SELECT order_id, bouquet_id, status FROM bouquet_orders WHERE payment_id = ? LIMIT 1');
        $stmt->execute([$paymentId]);
        $order = $stmt->fetch(PDO::FETCH_ASSOC);
        if (!$order) {
            $pdo->rollBack();
            return ['ok' => false, 'status' => 'order_not_found'];
        }

        $pdo->prepare(
            "UPDATE bouquet_orders SET status = 'refunded', refund_id = ?, refunded_at = COALESCE(refunded_at, ?) WHERE order_id = ?"
        )->execute([$refundId, $nowTs, $order['order_id']]);

        $pdo->prepare(
            // Only the order that paid for the bouquet takes it down. A refunded duplicate leaves it up.
            "UPDATE bouquet_creations SET payment_status = 'refunded', is_published = 0, reconciliation_note = ?, updated_at = ? WHERE id = ? AND (razorpay_payment_id = ? OR razorpay_payment_id IS NULL)"
        )->execute(['refunded:' . $refundId, $nowTs, $order['bouquet_id'], $paymentId]);

        $pdo->commit();
        return ['ok' => true, 'status' => 'refunded', 'order_id' => (string)$order['order_id'], 'bouquet_id' => $order['bouquet_id']];
    } catch (Throwable $e) {
        if ($pdo->inTransaction()) {
            $pdo->rollBack();
        }
        throw $e;
    }
}

function bouquetRecordWebhookLog(
    PDO $pdo,
    ?string $eventId,
    string $eventType,
    ?string $orderId,
    ?string $paymentId,
    int $signatureValid,
    string $payloadJson,
    string $processedStatus,
    int $now
): void {
    $logId = 'bqw_' . substr(bin2hex(random_bytes(6)), 0, 12);
    if ($eventId !== null && $eventId !== '') {
        $chk = $pdo->prepare('SELECT id FROM bouquet_webhook_logs WHERE event_id = ? LIMIT 1');
        $chk->execute([$eventId]);
        if ($chk->fetch(PDO::FETCH_ASSOC)) {
            return;
        }
    }
    $pdo->prepare(
        'INSERT INTO bouquet_webhook_logs (id, event_id, event_type, order_id, payment_id, signature_valid, payload_json, processed_status, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)'
    )->execute([$logId, $eventId !== '' ? $eventId : null, $eventType, $orderId, $paymentId, $signatureValid, $payloadJson, $processedStatus, $now]);
}

/**
 * Verify and process an incoming Razorpay webhook event for Bouquet Studio.
 */
function bouquetProcessWebhookEvent(
    PDO $pdo,
    string $rawBody,
    string $signatureHeader,
    string $eventIdHeader,
    string $webhookSecret,
    ?int $now = null
): array {
    $nowTs = $now ?? time();
    if ($webhookSecret === '') {
        return ['http_status' => 500, 'ok' => false, 'error' => 'webhook_not_configured'];
    }

    $expectedSig = hash_hmac('sha256', $rawBody, $webhookSecret);
    if ($signatureHeader === '' || !hash_equals($expectedSig, $signatureHeader)) {
        bouquetRecordWebhookLog($pdo, $eventIdHeader !== '' ? $eventIdHeader : null, 'unknown', null, null, 0, $rawBody, 'invalid_signature', $nowTs);
        return ['http_status' => 400, 'ok' => false, 'error' => 'invalid_signature'];
    }

    if ($eventIdHeader !== '') {
        $dup = $pdo->prepare('SELECT processed_status FROM bouquet_webhook_logs WHERE event_id = ? LIMIT 1');
        $dup->execute([$eventIdHeader]);
        $existing = $dup->fetch(PDO::FETCH_ASSOC);
        if ($existing && (string)$existing['processed_status'] === 'processed') {
            return ['http_status' => 200, 'ok' => true, 'duplicate' => true];
        }
    }

    $payload = json_decode($rawBody, true);
    if (!is_array($payload)) {
        return ['http_status' => 400, 'ok' => false, 'error' => 'invalid_json'];
    }

    $eventType = (string)($payload['event'] ?? 'unknown');
    $payEntity = $payload['payload']['payment']['entity'] ?? [];
    $orderEntity = $payload['payload']['order']['entity'] ?? [];
    $refundEntity = $payload['payload']['refund']['entity'] ?? [];

    $orderId = (string)($payEntity['order_id'] ?? $orderEntity['id'] ?? '');
    $paymentId = (string)($payEntity['id'] ?? $refundEntity['payment_id'] ?? '');
    $refundId = (string)($refundEntity['id'] ?? '');

    $processedStatus = 'ignored';
    if ($eventType === 'payment.captured' || $eventType === 'order.paid') {
        $currency = strtoupper((string)($payEntity['currency'] ?? $orderEntity['currency'] ?? 'INR'));
        $amountPaise = isset($payEntity['amount']) ? (int)$payEntity['amount'] : (isset($orderEntity['amount']) ? (int)$orderEntity['amount'] : null);
        if ($orderId !== '' && $paymentId !== '' && $currency === 'INR') {
            $res = bouquetFulfillPaidOrder($pdo, $orderId, $paymentId, null, $amountPaise, $nowTs);
            $processedStatus = $res['ok'] ? 'processed' : (string)($res['status'] ?? 'error');
            if ($res['ok']) {
                try {
                    $rzpFee = isset($payEntity['fee']) && is_int($payEntity['fee']) && $payEntity['fee'] >= 0 ? $payEntity['fee'] : null;
                    $rzpTax = isset($payEntity['tax']) && is_int($payEntity['tax']) && $payEntity['tax'] >= 0 ? $payEntity['tax'] : null;
                    $rzpSettlement = isset($payEntity['settlement_id']) ? (string)$payEntity['settlement_id'] : null;
                    referralRecordOrderCaptured($pdo, [
                        'order_source' => 'bouquet',
                        'order_id' => $orderId,
                        'payment_id' => $paymentId,
                        'captured_paise' => $amountPaise ?? 0,
                        'gateway_fee_paise' => $rzpFee,
                        'gateway_tax_paise' => $rzpTax,
                        'fee_source' => $rzpFee !== null ? 'razorpay_webhook' : null,
                        'settlement_id' => $rzpSettlement,
                        'now' => $nowTs,
                    ]);
                } catch (Throwable $e) {
                    logApiError('referral_bouquet_wh_capture_failed', $e, ['order_id' => $orderId]);
                }
            }
        } else {
            $processedStatus = 'missing_ids';
        }
    } elseif ($eventType === 'payment.failed') {
        $reason = (string)($payEntity['error_description'] ?? $payEntity['error_reason'] ?? 'payment_failed');
        if ($orderId !== '') {
            $res = bouquetMarkOrderFailed($pdo, $orderId, $paymentId, $reason, $nowTs);
            $processedStatus = $res['ok'] ? 'processed' : (string)($res['status'] ?? 'ignored');
            try {
                referralRecordOrderFailed($pdo, 'bouquet', $orderId, 'failed', $nowTs);
            } catch (Throwable $e) {
                logApiError('referral_bouquet_wh_fail_failed', $e, ['order_id' => $orderId]);
            }
        }
    } elseif ($eventType === 'refund.processed') {
        if ($paymentId !== '' && $refundId !== '') {
            $refundAmount = isset($refundEntity['amount']) ? (int)$refundEntity['amount'] : 0;
            $rfFeeCredit = isset($refundEntity['fee_credit']) && is_int($refundEntity['fee_credit']) ? max(0, $refundEntity['fee_credit']) : 0;
            $rfCurrency = strtoupper((string)($refundEntity['currency'] ?? 'INR'));
            $boChk = $pdo->prepare('SELECT order_id, amount_paise FROM bouquet_orders WHERE payment_id = ? LIMIT 1');
            $boChk->execute([$paymentId]);
            $boRow = $boChk->fetch(PDO::FETCH_ASSOC);
            $isPartial = $boRow && $refundAmount > 0 && $refundAmount < (int)$boRow['amount_paise'];
            if (!$isPartial) {
                $res = bouquetProcessWebhookRefund($pdo, $paymentId, $refundId, $nowTs);
                $processedStatus = $res['ok'] ? 'processed' : (string)($res['status'] ?? 'ignored');
            } else {
                $processedStatus = 'processed';
            }
            try {
                referralRecordRefund($pdo, [
                    'order_source' => 'bouquet',
                    'order_id' => $boRow ? (string)$boRow['order_id'] : $orderId,
                    'payment_id' => $paymentId,
                    'refund_id' => $refundId,
                    'refund_amount_paise' => $refundAmount,
                    'fee_credit_paise' => $rfFeeCredit,
                    'currency' => $rfCurrency,
                    'now' => $nowTs,
                ]);
            } catch (Throwable $e) {
                logApiError('referral_bouquet_wh_refund_failed', $e, ['payment_id' => $paymentId]);
            }
        }
    } elseif (in_array($eventType, ['payment.dispute.created', 'payment.dispute.won', 'payment.dispute.lost'], true)) {
        $disputeEntity = $payload['payload']['dispute']['entity'] ?? [];
        $dispId = (string)($disputeEntity['id'] ?? '');
        $dispPaymentId = (string)($disputeEntity['payment_id'] ?? $paymentId);
        if ($dispId !== '' && $dispPaymentId !== '') {
            try {
                $dispRes = referralRecordDisputeEvent($pdo, [
                    'kind' => match ($eventType) {
                        'payment.dispute.won' => 'won',
                        'payment.dispute.lost' => 'lost',
                        default => 'open',
                    },
                    'dispute_id' => $dispId,
                    'payment_id' => $dispPaymentId,
                    'amount_paise' => isset($disputeEntity['amount']) ? (int)$disputeEntity['amount'] : 0,
                    'now' => $nowTs,
                ]);
                $processedStatus = !empty($dispRes['tracked']) ? 'processed' : 'ignored';
            } catch (Throwable $e) {
                logApiError('referral_bouquet_wh_dispute_failed', $e, ['dispute_id' => $dispId]);
            }
        }
    }

    bouquetRecordWebhookLog(
        $pdo,
        $eventIdHeader !== '' ? $eventIdHeader : null,
        $eventType,
        $orderId !== '' ? $orderId : null,
        $paymentId !== '' ? $paymentId : null,
        1,
        $rawBody,
        $processedStatus,
        $nowTs
    );

    return ['http_status' => 200, 'ok' => true, 'processed_status' => $processedStatus, 'event' => $eventType];
}
