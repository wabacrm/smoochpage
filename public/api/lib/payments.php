<?php
declare(strict_types=1);

require_once __DIR__ . '/config.php';
require_once __DIR__ . '/response.php';

class PaymentException extends RuntimeException {
    public int $httpStatus;
    public string $errorCode;

    public function __construct(string $message, int $httpStatus = 400, string $errorCode = 'payment_error') {
        parent::__construct($message);
        $this->httpStatus = $httpStatus;
        $this->errorCode = $errorCode;
    }
}

function getPlanCatalog(PDO $pdo): array {
    $siteSettings = [];
    try {
        $row = $pdo->query("SELECT setting_value FROM site_settings WHERE setting_key = 'config' LIMIT 1")->fetch();
        if ($row && !empty($row['setting_value'])) {
            $siteSettings = json_decode((string)$row['setting_value'], true) ?: [];
        }
    } catch (Throwable $e) {
        // Fallback to default pricing if site_settings has no config row yet
    }

    return [
        'pro_card' => [
            'amount_paise' => max(100, (int)($siteSettings['pro_price_inr'] ?? 49) * 100),
            'credits' => 1,
            'label' => 'SmoochPage Keepsake Pro Pass (1 Card)',
        ],
        'couple_bundle' => [
            'amount_paise' => max(100, (int)($siteSettings['bundle_price_inr'] ?? 149) * 100),
            'credits' => 5,
            'label' => 'SmoochPage 5-Card Couple Pack',
        ],
        'lifetime_vip' => [
            'amount_paise' => max(100, (int)($siteSettings['lifetime_price_inr'] ?? 299) * 100),
            'credits' => -1,
            'label' => 'SmoochPage Lifetime VIP Studio',
        ],
    ];
}

function resolveOrderPricing(PDO $pdo, string $plan, string $couponCode = '', ?string $templateSlug = null): array {
    $catalog = getPlanCatalog($pdo);
    if (!isset($catalog[$plan])) {
        throw new PaymentException('Invalid plan selected', 400, 'invalid_plan');
    }

    $baseAmountPaise = $catalog[$plan]['amount_paise'];
    $label = $catalog[$plan]['label'];
    $credits = $catalog[$plan]['credits'];

    // If a template slug is provided and exists in active MySQL `templates`, verify availability
    if ($templateSlug !== null && $templateSlug !== '') {
        try {
            $tStmt = $pdo->prepare('SELECT slug, title, price_inr, is_active FROM templates WHERE slug = ? LIMIT 1');
            $tStmt->execute([$templateSlug]);
            $tpl = $tStmt->fetch();
            if ($tpl && !(bool)$tpl['is_active']) {
                throw new PaymentException('Selected template is currently unavailable', 400, 'template_unavailable');
            }
        } catch (PaymentException $e) {
            throw $e;
        } catch (Throwable $e) {
            // `templates` table may be empty initially; catalog plans remain authoritative
        }
    }

    $discountPaise = 0;
    $appliedCoupon = null;
    $cleanCoupon = strtoupper(trim($couponCode));

    if ($cleanCoupon !== '') {
        $couponRow = null;
        try {
            $cStmt = $pdo->prepare(
                'SELECT code, discount_type, discount_value, min_order_inr, max_uses, used_count, expires_at, is_active
                 FROM coupons WHERE code = ? LIMIT 1'
            );
            $cStmt->execute([$cleanCoupon]);
            $couponRow = $cStmt->fetch();
        } catch (Throwable $e) {
            $couponRow = null;
        }

        if ($couponRow) {
            $now = time();
            if (!(bool)$couponRow['is_active']) {
                throw new PaymentException('Coupon code is inactive', 400, 'invalid_coupon');
            }
            if ($couponRow['expires_at'] !== null && (int)$couponRow['expires_at'] < $now) {
                throw new PaymentException('Coupon code has expired', 400, 'expired_coupon');
            }
            if ($couponRow['max_uses'] !== null && (int)$couponRow['used_count'] >= (int)$couponRow['max_uses']) {
                throw new PaymentException('Coupon usage limit reached', 400, 'coupon_exhausted');
            }
            if ((int)$couponRow['min_order_inr'] * 100 > $baseAmountPaise) {
                throw new PaymentException('Order amount does not meet coupon minimum', 400, 'coupon_min_not_met');
            }

            $type = (string)$couponRow['discount_type'];
            $val = (int)$couponRow['discount_value'];
            $discountPaise = $type === 'percent'
                ? (int)round($baseAmountPaise * (min(95, max(0, $val)) / 100))
                : min($baseAmountPaise - 100, max(0, $val * 100));
            $appliedCoupon = (string)$couponRow['code'];
        } else {
            // Fallback to site_settings.coupons if `coupons` table has not been seeded yet
            $sRow = $pdo->query("SELECT setting_value FROM site_settings WHERE setting_key = 'config' LIMIT 1")->fetch();
            $sData = ($sRow && !empty($sRow['setting_value'])) ? (json_decode((string)$sRow['setting_value'], true) ?: []) : [];
            foreach (($sData['coupons'] ?? []) as $c) {
                if (strtoupper((string)($c['code'] ?? '')) === $cleanCoupon) {
                    $type = (string)($c['type'] ?? 'percent');
                    $val = (int)($c['value'] ?? 0);
                    $discountPaise = $type === 'percent'
                        ? (int)round($baseAmountPaise * (min(95, max(0, $val)) / 100))
                        : min($baseAmountPaise - 100, max(0, $val * 100));
                    $appliedCoupon = $cleanCoupon;
                    break;
                }
            }
            if ($appliedCoupon === null) {
                throw new PaymentException('Invalid coupon code', 400, 'invalid_coupon');
            }
        }
    }

    $finalAmountPaise = max(100, $baseAmountPaise - max(0, $discountPaise));

    return [
        'plan' => $plan,
        'label' => $label,
        'credits' => $credits,
        'base_amount_paise' => $baseAmountPaise,
        'discount_paise' => $baseAmountPaise - $finalAmountPaise,
        'amount_paise' => $finalAmountPaise,
        'coupon_code' => $appliedCoupon,
    ];
}

function fulfillPaidOrder(
    PDO $pdo,
    string $orderId,
    string $paymentId,
    ?string $signature = null,
    ?int $paidAmountPaise = null,
    string $paidCurrency = 'INR',
    ?string $expectedUserId = null
): array {
    $driver = $pdo->getAttribute(PDO::ATTR_DRIVER_NAME);
    $forUpdate = $driver === 'mysql' ? ' FOR UPDATE' : '';

    $startedTx = !$pdo->inTransaction();
    if ($startedTx) {
        $pdo->beginTransaction();
    }

    try {
        $oStmt = $pdo->prepare("SELECT * FROM orders WHERE order_id = ? LIMIT 1{$forUpdate}");
        $oStmt->execute([$orderId]);
        $order = $oStmt->fetch();

        if (!$order) {
            throw new PaymentException('Order not found', 404, 'order_not_found');
        }

        if ($expectedUserId !== null && (string)$order['user_id'] !== $expectedUserId) {
            throw new PaymentException('Order does not belong to the authenticated user', 403, 'order_forbidden');
        }

        if ($paidAmountPaise !== null && (int)$order['amount_paise'] !== $paidAmountPaise) {
            throw new PaymentException('Payment amount mismatch', 400, 'amount_mismatch');
        }

        if ($paidCurrency !== '' && strtoupper((string)$order['currency']) !== strtoupper($paidCurrency)) {
            throw new PaymentException('Payment currency mismatch', 400, 'currency_mismatch');
        }

        // Check if purchase already exists (idempotency against duplicate verify/webhook)
        $pStmt = $pdo->prepare("SELECT * FROM purchases WHERE order_id = ? LIMIT 1{$forUpdate}");
        $pStmt->execute([$orderId]);
        $existingPurchase = $pStmt->fetch();

        if ($existingPurchase) {
            if ((string)$order['status'] !== 'paid') {
                $pdo->prepare('UPDATE orders SET status = ?, payment_id = ?, paid_at = COALESCE(paid_at, ?) WHERE order_id = ?')
                    ->execute(['paid', $paymentId, time(), $orderId]);
            }
            if ($startedTx) {
                $pdo->commit();
            }
            return [
                'already_fulfilled' => true,
                'order_id' => $orderId,
                'payment_id' => (string)($order['payment_id'] ?: $paymentId),
                'plan' => (string)$order['plan'],
                'purchase_id' => (string)$existingPurchase['id'],
            ];
        }

        $userId = (string)($order['user_id'] ?? '');
        if ($userId === '' && !empty($order['user_email'])) {
            $uStmt = $pdo->prepare('SELECT id FROM users WHERE email = ? LIMIT 1');
            $uStmt->execute([strtolower((string)$order['user_email'])]);
            $uRow = $uStmt->fetch();
            if ($uRow) {
                $userId = (string)$uRow['id'];
            }
        }
        if ($userId === '') {
            throw new PaymentException('Order is missing a valid user owner', 400, 'missing_order_owner');
        }

        $now = time();
        $updOrder = $pdo->prepare(
            'UPDATE orders SET status = ?, payment_id = ?, razorpay_signature = COALESCE(?, razorpay_signature), paid_at = ? WHERE order_id = ?'
        );
        $updOrder->execute(['paid', $paymentId, $signature, $now, $orderId]);

        $catalog = getPlanCatalog($pdo);
        $plan = (string)$order['plan'];
        $credits = $catalog[$plan]['credits'] ?? 1;
        $purchaseId = 'pur_' . substr(bin2hex(random_bytes(5)), 0, 10);

        $insPurchase = $pdo->prepare(
            'INSERT INTO purchases (id, user_id, order_id, plan, template_slug, credits_total, credits_remaining, status, expires_at, created_at)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, NULL, ?)'
        );
        $insPurchase->execute([
            $purchaseId,
            $userId,
            $orderId,
            $plan,
            $order['template_slug'] ?? null,
            $credits,
            $credits,
            'active',
            $now,
        ]);

        $txId = 'ctx_' . substr(bin2hex(random_bytes(5)), 0, 10);
        $insCreditTx = $pdo->prepare(
            'INSERT INTO credit_transactions (id, user_id, purchase_id, order_id, card_id, delta, balance_after, reason, created_at)
             VALUES (?, ?, ?, ?, NULL, ?, ?, ?, ?)'
        );
        $insCreditTx->execute([
            $txId,
            $userId,
            $purchaseId,
            $orderId,
            $credits,
            $credits,
            'purchase_fulfilled',
            $now,
        ]);

        if (!empty($order['coupon_code'])) {
            $redId = 'crd_' . substr(bin2hex(random_bytes(5)), 0, 10);
            try {
                $pdo->prepare(
                    'INSERT INTO coupon_redemptions (id, coupon_code, order_id, user_id, discount_paise, created_at)
                     VALUES (?, ?, ?, ?, ?, ?)'
                )->execute([
                    $redId,
                    (string)$order['coupon_code'],
                    $orderId,
                    $userId,
                    (int)($order['discount_paise'] ?? 0),
                    $now,
                ]);
                $pdo->prepare('UPDATE coupons SET used_count = used_count + 1 WHERE code = ?')
                    ->execute([(string)$order['coupon_code']]);
            } catch (Throwable $e) {
                // Ignore if coupon exists only in site_settings fallback or already redeemed
            }
        }

        $pdo->prepare('UPDATE users SET is_pro = 1 WHERE id = ?')->execute([$userId]);

        if ($startedTx) {
            $pdo->commit();
        }

        return [
            'already_fulfilled' => false,
            'order_id' => $orderId,
            'payment_id' => $paymentId,
            'plan' => $plan,
            'purchase_id' => $purchaseId,
        ];
    } catch (Throwable $e) {
        if ($startedTx && $pdo->inTransaction()) {
            $pdo->rollBack();
        }
        throw $e;
    }
}

function getUserEntitlementSummary(PDO $pdo, string $userId): array {
    $stmt = $pdo->prepare(
        "SELECT id, order_id, plan, template_slug, credits_total, credits_remaining, status, created_at
         FROM purchases
         WHERE user_id = ? AND status = 'active'
         ORDER BY created_at DESC"
    );
    $stmt->execute([$userId]);
    $rows = $stmt->fetchAll();

    $hasUnlimited = false;
    $creditsRemaining = 0;
    foreach ($rows as $r) {
        if ((int)$r['credits_total'] === -1) {
            $hasUnlimited = true;
        } elseif ((int)$r['credits_remaining'] > 0) {
            $creditsRemaining += (int)$r['credits_remaining'];
        }
    }

    return [
        'is_pro' => $hasUnlimited || $creditsRemaining > 0,
        'has_unlimited' => $hasUnlimited,
        'credits_remaining' => $hasUnlimited ? -1 : $creditsRemaining,
        'active_purchases' => $rows,
    ];
}

function consumeCreditForCard(PDO $pdo, string $userId, string $cardId): string {
    $driver = $pdo->getAttribute(PDO::ATTR_DRIVER_NAME);
    $forUpdate = $driver === 'mysql' ? ' FOR UPDATE' : '';

    // Check unlimited VIP first
    $vipStmt = $pdo->prepare(
        "SELECT id FROM purchases WHERE user_id = ? AND status = 'active' AND credits_total = -1 ORDER BY created_at ASC LIMIT 1{$forUpdate}"
    );
    $vipStmt->execute([$userId]);
    $vip = $vipStmt->fetch();
    if ($vip) {
        return (string)$vip['id'];
    }

    $pStmt = $pdo->prepare(
        "SELECT id, credits_remaining FROM purchases
         WHERE user_id = ? AND status = 'active' AND credits_remaining > 0
         ORDER BY created_at ASC LIMIT 1{$forUpdate}"
    );
    $pStmt->execute([$userId]);
    $purchase = $pStmt->fetch();
    if (!$purchase) {
        throw new PaymentException('No active Pro credits remaining. Please purchase a pass.', 402, 'no_credits');
    }

    $newBalance = max(0, (int)$purchase['credits_remaining'] - 1);
    $newStatus = $newBalance === 0 ? 'exhausted' : 'active';
    $upd = $pdo->prepare('UPDATE purchases SET credits_remaining = ?, status = ? WHERE id = ? AND credits_remaining > 0');
    $upd->execute([$newBalance, $newStatus, $purchase['id']]);
    if ($upd->rowCount() === 0) {
        throw new PaymentException('Credit balance changed concurrently. Please retry.', 409, 'credit_conflict');
    }

    $txId = 'ctx_' . substr(bin2hex(random_bytes(5)), 0, 10);
    $pdo->prepare(
        'INSERT INTO credit_transactions (id, user_id, purchase_id, order_id, card_id, delta, balance_after, reason, created_at)
         VALUES (?, ?, ?, NULL, ?, -1, ?, ?, ?)'
    )->execute([
        $txId,
        $userId,
        (string)$purchase['id'],
        $cardId,
        $newBalance,
        'card_created',
        time(),
    ]);

    return (string)$purchase['id'];
}

function reconcileRefundedPayment(PDO $pdo, string $paymentId): array {
    $driver = $pdo->getAttribute(PDO::ATTR_DRIVER_NAME);
    $forUpdate = $driver === 'mysql' ? ' FOR UPDATE' : '';

    $startedTx = !$pdo->inTransaction();
    if ($startedTx) {
        $pdo->beginTransaction();
    }

    try {
        $oStmt = $pdo->prepare("SELECT order_id, user_id, status FROM orders WHERE payment_id = ? LIMIT 1{$forUpdate}");
        $oStmt->execute([$paymentId]);
        $ord = $oStmt->fetch();

        if (!$ord) {
            if ($startedTx) {
                $pdo->commit();
            }
            return ['found' => false, 'already_refunded' => false];
        }

        $orderId = (string)$ord['order_id'];
        $userId = (string)($ord['user_id'] ?? '');
        $alreadyRefunded = (string)$ord['status'] === 'refunded';

        if (!$alreadyRefunded) {
            $pdo->prepare("UPDATE orders SET status = 'refunded' WHERE order_id = ?")->execute([$orderId]);

            $pStmt = $pdo->prepare("SELECT id, credits_remaining, status FROM purchases WHERE order_id = ? LIMIT 1{$forUpdate}");
            $pStmt->execute([$orderId]);
            $pur = $pStmt->fetch();

            if ($pur && (string)$pur['status'] !== 'refunded') {
                $pdo->prepare("UPDATE purchases SET status = 'refunded' WHERE id = ?")->execute([$pur['id']]);
                $rem = (int)$pur['credits_remaining'];
                if ($userId !== '' && $rem > 0) {
                    $txId = 'ctx_' . substr(bin2hex(random_bytes(5)), 0, 10);
                    $pdo->prepare(
                        'INSERT INTO credit_transactions (id, user_id, purchase_id, order_id, card_id, delta, balance_after, reason, created_at)
                         VALUES (?, ?, ?, ?, NULL, ?, 0, ?, ?)'
                    )->execute([
                        $txId,
                        $userId,
                        (string)$pur['id'],
                        $orderId,
                        -$rem,
                        'order_refunded',
                        time(),
                    ]);
                }
            }
        }

        $hasActive = false;
        if ($userId !== '') {
            $activeStmt = $pdo->prepare(
                "SELECT COUNT(*) FROM purchases
                 WHERE user_id = ? AND status = 'active' AND (credits_total = -1 OR credits_remaining > 0)"
            );
            $activeStmt->execute([$userId]);
            $hasActive = ((int)$activeStmt->fetchColumn()) > 0;
            $pdo->prepare('UPDATE users SET is_pro = ? WHERE id = ?')->execute([$hasActive ? 1 : 0, $userId]);
        }

        if ($startedTx) {
            $pdo->commit();
        }

        return [
            'found' => true,
            'already_refunded' => $alreadyRefunded,
            'order_id' => $orderId,
            'user_id' => $userId,
            'user_is_pro' => $hasActive,
        ];
    } catch (Throwable $e) {
        if ($startedTx && $pdo->inTransaction()) {
            $pdo->rollBack();
        }
        throw $e;
    }
}
