<?php
declare(strict_types=1);

require_once __DIR__ . '/config.php';
require_once __DIR__ . '/response.php';
require_once __DIR__ . '/catalog.php';
require_once __DIR__ . '/coupons.php';
require_once __DIR__ . '/email_engine.php';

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

function getSubscriptionPlans(PDO $pdo): array {
    $fallback = [
        'creator_starter' => [
            'plan_code' => 'creator_starter',
            'name' => 'Creator Starter',
            'price_inr' => 99,
            'amount_paise' => 9900,
            'billing_interval' => 'monthly',
            'discount_percent' => 15,
            'monthly_redemption_limit' => 5,
            'monthly_discount_cap_inr' => null,
            'monthly_discount_cap_paise' => 0,
            'cap_configured' => false,
            'is_active' => true,
            'sort_order' => 1,
        ],
        'creator_pro' => [
            'plan_code' => 'creator_pro',
            'name' => 'Creator Pro',
            'price_inr' => 249,
            'amount_paise' => 24900,
            'billing_interval' => 'monthly',
            'discount_percent' => 20,
            'monthly_redemption_limit' => 20,
            'monthly_discount_cap_inr' => null,
            'monthly_discount_cap_paise' => 0,
            'cap_configured' => false,
            'is_active' => true,
            'sort_order' => 2,
        ],
        'creator_premium' => [
            'plan_code' => 'creator_premium',
            'name' => 'Creator Premium',
            'price_inr' => 599,
            'amount_paise' => 59900,
            'billing_interval' => 'monthly',
            'discount_percent' => 25,
            'monthly_redemption_limit' => 75,
            'monthly_discount_cap_inr' => null,
            'monthly_discount_cap_paise' => 0,
            'cap_configured' => false,
            'is_active' => true,
            'sort_order' => 3,
        ],
    ];

    try {
        $rows = $pdo->query(
            'SELECT plan_code, name, price_inr, billing_interval, discount_percent, monthly_redemption_limit, monthly_discount_cap_inr, is_active, sort_order
             FROM subscription_plans
             WHERE is_active = 1 AND price_inr > 0
             ORDER BY sort_order ASC'
        )->fetchAll();
        if (!empty($rows)) {
            $plans = [];
            foreach ($rows as $row) {
                $code = (string)$row['plan_code'];
                $priceInr = (int)$row['price_inr'];
                $discountPct = (int)$row['discount_percent'];
                $redemptionLimit = (int)$row['monthly_redemption_limit'];
                // Never allow a free subscription plan or invalid limit
                if ($priceInr <= 0 || $discountPct <= 0 || $redemptionLimit <= 0) {
                    continue;
                }
                $capInr = $row['monthly_discount_cap_inr'] !== null ? (int)$row['monthly_discount_cap_inr'] : null;
                $capPaise = ($capInr !== null && $capInr > 0) ? $capInr * 100 : 0;
                $plans[$code] = [
                    'plan_code' => $code,
                    'name' => (string)$row['name'],
                    'price_inr' => $priceInr,
                    'amount_paise' => $priceInr * 100,
                    'billing_interval' => (string)($row['billing_interval'] ?? 'monthly'),
                    'discount_percent' => $discountPct,
                    'monthly_redemption_limit' => $redemptionLimit,
                    'monthly_discount_cap_inr' => $capInr,
                    'monthly_discount_cap_paise' => $capPaise,
                    'cap_configured' => $capPaise > 0,
                    'is_active' => true,
                    'sort_order' => (int)($row['sort_order'] ?? 0),
                ];
            }
            if (!empty($plans)) {
                return $plans;
            }
        }
    } catch (Throwable $e) {
        // Fallback when subscription_plans table is not yet migrated
    }

    return $fallback;
}

function isCouponSubscriptionStackingEnabled(PDO $pdo): bool {
    try {
        $row = $pdo->query("SELECT setting_value FROM site_settings WHERE setting_key = 'config' LIMIT 1")->fetch();
        if ($row && !empty($row['setting_value'])) {
            $cfg = json_decode((string)$row['setting_value'], true) ?: [];
            return !empty($cfg['allow_coupon_subscription_stacking']);
        }
    } catch (Throwable $e) {
        // Default policy: stacking is disabled
    }
    return false;
}

function userOwnsTemplate(PDO $pdo, string $userId, string $templateKey, ?string $templateSlug = null): bool {
    if ($userId === '') {
        return false;
    }
    try {
        if ($templateSlug !== null && $templateSlug !== '') {
            $stmt = $pdo->prepare(
                "SELECT 1 FROM template_entitlements
                 WHERE user_id = ? AND (template_slug = ? OR template_key = ?) AND status = 'active'
                 LIMIT 1"
            );
            $stmt->execute([$userId, $templateSlug, $templateKey]);
        } else {
            $stmt = $pdo->prepare(
                "SELECT 1 FROM template_entitlements
                 WHERE user_id = ? AND template_key = ? AND status = 'active'
                 LIMIT 1"
            );
            $stmt->execute([$userId, $templateKey]);
        }
        return (bool)$stmt->fetchColumn();
    } catch (Throwable $e) {
        return false;
    }
}

function resolveOrderPricing(
    PDO $pdo,
    string $plan,
    string $couponCode = '',
    ?string $templateSlug = null,
    ?string $purchaseType = null,
    ?string $userId = null
): array {
    $subPlans = getSubscriptionPlans($pdo);
    $legacyCatalog = getPlanCatalog($pdo);

    $orderType = 'legacy_plan';
    if ($purchaseType === 'template' || $plan === 'template') {
        $orderType = 'template';
    } elseif ($purchaseType === 'subscription' || isset($subPlans[$plan])) {
        $orderType = 'subscription';
    }

    $templateKey = null;
    if ($orderType === 'template') {
        $cleanSlug = trim((string)$templateSlug);
        if ($cleanSlug === '') {
            throw new PaymentException('Template slug is required for template purchase', 400, 'missing_template_slug');
        }
        $tpl = resolveTemplateForCard($pdo, $cleanSlug, $cleanSlug);
        if (empty($tpl['slug']) || ($tpl['slug'] !== $cleanSlug && $tpl['template_key'] !== $cleanSlug)) {
            throw new PaymentException('Template not found', 404, 'template_not_found');
        }
        if (isset($tpl['is_active']) && !$tpl['is_active']) {
            throw new PaymentException('Selected template is currently unavailable', 400, 'template_unavailable');
        }
        $priceInr = (int)($tpl['price_inr'] ?? 0);
        if ($priceInr <= 0 || empty($tpl['is_pro'])) {
            throw new PaymentException('Selected template is free and does not require purchase', 400, 'template_is_free');
        }
        if ($userId !== null && userOwnsTemplate($pdo, $userId, (string)$tpl['template_key'], (string)$tpl['slug'])) {
            throw new PaymentException('You already permanently own this template', 409, 'already_owned');
        }
        $baseAmountPaise = $priceInr * 100;
        $label = (string)$tpl['title'] . ' — Permanent Ownership';
        $credits = 0;
        $plan = 'template';
        $templateSlug = (string)$tpl['slug'];
        $templateKey = (string)$tpl['template_key'];
    } elseif ($orderType === 'subscription') {
        if (!isset($subPlans[$plan])) {
            throw new PaymentException('Invalid subscription plan selected', 400, 'invalid_plan');
        }
        $sub = $subPlans[$plan];
        if (empty($sub['cap_configured']) || (int)($sub['monthly_discount_cap_paise'] ?? 0) <= 0) {
            throw new PaymentException(
                'Subscription checkout requires monthly discount cap configuration first.',
                400,
                'subscription_cap_not_configured'
            );
        }
        $baseAmountPaise = (int)$sub['amount_paise'];
        $label = $sub['name'] . ' (Monthly Discount Membership)';
        $credits = 0;
    } else {
        if (!isset($legacyCatalog[$plan])) {
            throw new PaymentException('Invalid plan selected', 400, 'invalid_plan');
        }
        $baseAmountPaise = $legacyCatalog[$plan]['amount_paise'];
        $label = $legacyCatalog[$plan]['label'];
        $credits = $legacyCatalog[$plan]['credits'];
    }

    // Legacy template availability check if templateSlug passed alongside legacy plan
    if ($orderType === 'legacy_plan' && $templateSlug !== null && $templateSlug !== '') {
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

    $couponDiscountPaise = 0;
    $appliedCoupon = null;
    $cleanCoupon = normalizeCouponCode($couponCode);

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
            $couponDiscountPaise = $type === 'percent'
                ? (int)round($baseAmountPaise * (min(95, max(0, $val)) / 100), 0, PHP_ROUND_HALF_UP)
                : min($baseAmountPaise - 100, max(0, $val * 100));
            $appliedCoupon = (string)$couponRow['code'];
        } else {
            // Fallback to site_settings.coupons if `coupons` table has not been seeded yet
            $sRow = $pdo->query("SELECT setting_value FROM site_settings WHERE setting_key = 'config' LIMIT 1")->fetch();
            $sData = ($sRow && !empty($sRow['setting_value'])) ? (json_decode((string)$sRow['setting_value'], true) ?: []) : [];
            foreach (($sData['coupons'] ?? []) as $c) {
                if (normalizeCouponCode((string)($c['code'] ?? '')) === $cleanCoupon) {
                    $type = (string)($c['type'] ?? 'percent');
                    $val = (int)($c['value'] ?? 0);
                    $couponDiscountPaise = $type === 'percent'
                        ? (int)round($baseAmountPaise * (min(95, max(0, $val)) / 100), 0, PHP_ROUND_HALF_UP)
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

    // Apply subscription discount ONLY on individual paid template purchases
    $subscriptionId = null;
    $subscriptionPlanCode = null;
    $subscriptionDiscountPaise = 0;
    $discountSource = $appliedCoupon !== null ? 'coupon' : 'none';
    $stackingEnabled = isCouponSubscriptionStackingEnabled($pdo);

    if ($orderType === 'template' && $userId !== null && ($appliedCoupon === null || $stackingEnabled)) {
        $activeSub = getActiveSubscription($pdo, $userId);
        if (
            $activeSub !== null &&
            !empty($activeSub['cap_configured']) &&
            $activeSub['redemptions_remaining'] > 0 &&
            $activeSub['discount_remaining_paise'] > 0
        ) {
            $rawSubDiscount = (int)round(($baseAmountPaise * (int)$activeSub['discount_percent']) / 100, 0, PHP_ROUND_HALF_UP);
            $maxAllowedAfterCoupon = max(0, $baseAmountPaise - ($stackingEnabled ? $couponDiscountPaise : 0) - 100);
            $subscriptionDiscountPaise = min(
                $rawSubDiscount,
                (int)$activeSub['discount_remaining_paise'],
                $maxAllowedAfterCoupon
            );
            if ($subscriptionDiscountPaise > 0) {
                $subscriptionId = $activeSub['id'];
                $subscriptionPlanCode = $activeSub['plan_code'];
                $discountSource = ($appliedCoupon !== null && $stackingEnabled) ? 'stacked' : 'subscription';
            }
        }
    }

    $totalDiscountPaise = max(0, $couponDiscountPaise + $subscriptionDiscountPaise);
    $finalAmountPaise = max(100, $baseAmountPaise - $totalDiscountPaise);

    return [
        'order_type' => $orderType,
        'plan' => $plan,
        'template_slug' => $templateSlug,
        'template_key' => $templateKey,
        'label' => $label,
        'credits' => $credits,
        'base_amount_paise' => $baseAmountPaise,
        'original_amount_paise' => $baseAmountPaise,
        'coupon_discount_paise' => $couponDiscountPaise,
        'subscription_id' => $subscriptionId,
        'subscription_plan_code' => $subscriptionPlanCode,
        'subscription_discount_paise' => $subscriptionDiscountPaise,
        'discount_source' => $discountSource,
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
    ?string $expectedUserId = null,
    ?int $providerCycleStart = null,
    ?int $providerCycleEnd = null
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

        $subPlans = getSubscriptionPlans($pdo);
        $plan = (string)$order['plan'];
        $orderType = (string)($order['order_type'] ?? '');
        if ($orderType === '') {
            if ($plan === 'template') {
                $orderType = 'template';
            } elseif (isset($subPlans[$plan])) {
                $orderType = 'subscription';
            } else {
                $orderType = 'legacy_plan';
            }
        }

        // If captured payment was already queued for financial reconciliation, remain idempotent
        if (in_array((string)($order['status'] ?? ''), ['reconciliation_required'], true)) {
            if ($startedTx) {
                $pdo->commit();
            }
            return [
                'already_fulfilled' => true,
                'reconciliation_required' => true,
                'order_id' => $orderId,
                'payment_id' => (string)($order['payment_id'] ?: $paymentId),
                'plan' => $plan,
                'order_type' => $orderType,
                'purchase_id' => '',
            ];
        }

        // Check idempotency across the 3 fulfillment tables
        if ($orderType === 'template') {
            $teStmt = $pdo->prepare("SELECT id FROM template_entitlements WHERE order_id = ? LIMIT 1{$forUpdate}");
            $teStmt->execute([$orderId]);
            $existingTe = $teStmt->fetch();
            if ($existingTe) {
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
                    'plan' => $plan,
                    'order_type' => 'template',
                    'purchase_id' => (string)$existingTe['id'],
                ];
            }
        } elseif ($orderType === 'subscription') {
            $subStmt = $pdo->prepare("SELECT id FROM subscriptions WHERE order_id = ? LIMIT 1{$forUpdate}");
            $subStmt->execute([$orderId]);
            $existingSub = $subStmt->fetch();
            if ($existingSub) {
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
                    'plan' => $plan,
                    'order_type' => 'subscription',
                    'purchase_id' => (string)$existingSub['id'],
                ];
            }
        } else {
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
                    'plan' => $plan,
                    'order_type' => 'legacy_plan',
                    'purchase_id' => (string)$existingPurchase['id'],
                ];
            }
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

        $purchaseId = '';
        if ($orderType === 'template') {
            $slug = (string)($order['template_slug'] ?? '');
            $tpl = resolveTemplateForCard($pdo, $slug, $slug);
            $tplKey = (string)($tpl['template_key'] ?? $slug);

            // Enforce atomic redemption & discount cap BEFORE granting permanent ownership
            $subIdUsed = (string)($order['subscription_id'] ?? '');
            $subDiscPaise = (int)($order['subscription_discount_paise'] ?? 0);
            if ($subIdUsed !== '' && $subDiscPaise > 0) {
                $sLock = $pdo->prepare(
                    "SELECT id, redemptions_used, monthly_redemption_limit, discount_used_paise, monthly_discount_cap_paise, cycle_end, status
                     FROM subscriptions WHERE id = ? AND user_id = ? LIMIT 1{$forUpdate}"
                );
                $sLock->execute([$subIdUsed, $userId]);
                $sRow = $sLock->fetch();

                $resRow = null;
                try {
                    $resStmt = $pdo->prepare("SELECT order_id, status, discount_paise, expires_at FROM subscription_discount_reservations WHERE order_id = ? LIMIT 1{$forUpdate}");
                    $resStmt->execute([$orderId]);
                    $resRow = $resStmt->fetch() ?: null;
                } catch (Throwable $e) {
                    $resRow = null;
                }

                $quotaValid = $sRow &&
                    (string)$sRow['status'] === 'active' &&
                    (int)$sRow['cycle_end'] > $now &&
                    (int)$sRow['redemptions_used'] < (int)$sRow['monthly_redemption_limit'] &&
                    (int)$sRow['monthly_discount_cap_paise'] > 0 &&
                    ((int)$sRow['discount_used_paise'] + $subDiscPaise) <= (int)$sRow['monthly_discount_cap_paise'];

                $resValid = $resRow === null || in_array((string)$resRow['status'], ['reserved', 'consumed'], true);

                if (!$quotaValid || !$resValid) {
                    $rec = recordCapturedPaymentReconciliation(
                        $pdo,
                        $order,
                        $paymentId,
                        'discount_reservation_invalid_quota_exceeded',
                        $now
                    );
                    if ($resRow && (string)$resRow['status'] === 'reserved') {
                        $pdo->prepare("UPDATE subscription_discount_reservations SET status = 'expired', updated_at = ? WHERE order_id = ?")
                            ->execute([$now, $orderId]);
                    }
                    if ($startedTx) {
                        $pdo->commit();
                    }
                    throw new PaymentException(
                        'Discount reservation expired or monthly quota/cap exceeded. Captured payment recorded for refund reconciliation (' . $rec['id'] . ').',
                        409,
                        'discount_reservation_invalid'
                    );
                }

                if (!$resRow || (string)$resRow['status'] !== 'consumed') {
                    $pdo->prepare(
                        "UPDATE subscriptions
                         SET redemptions_used = redemptions_used + 1,
                             discount_used_paise = discount_used_paise + ?,
                             updated_at = ?
                         WHERE id = ? AND redemptions_used < monthly_redemption_limit"
                    )->execute([$subDiscPaise, $now, $subIdUsed]);

                    if ($resRow) {
                        $pdo->prepare("UPDATE subscription_discount_reservations SET status = 'consumed', updated_at = ? WHERE order_id = ?")
                            ->execute([$now, $orderId]);
                    }
                }
            }

            $pdo->prepare(
                'UPDATE orders SET status = ?, payment_id = ?, razorpay_signature = COALESCE(?, razorpay_signature), paid_at = ? WHERE order_id = ?'
            )->execute(['paid', $paymentId, $signature, $now, $orderId]);

            $purchaseId = 'tpl_' . substr(bin2hex(random_bytes(5)), 0, 10);
            $pdo->prepare(
                "INSERT INTO template_entitlements (id, user_id, template_slug, template_key, order_id, source, status, granted_at)
                 VALUES (?, ?, ?, ?, ?, 'purchase', 'active', ?)"
            )->execute([$purchaseId, $userId, $slug, $tplKey, $orderId, $now]);
        } elseif ($orderType === 'subscription') {
            $subDef = $subPlans[$plan] ?? null;
            if (!$subDef) {
                throw new PaymentException('Unknown subscription plan during fulfillment', 400, 'invalid_plan');
            }
            $capPaise = (int)($subDef['monthly_discount_cap_paise'] ?? 0);
            if ($capPaise <= 0) {
                throw new PaymentException('Subscription monthly discount cap is not configured', 400, 'subscription_cap_not_configured');
            }
            $discountPct = (int)$subDef['discount_percent'];
            $redemptionLimit = (int)$subDef['monthly_redemption_limit'];

            $pdo->prepare(
                'UPDATE orders SET status = ?, payment_id = ?, razorpay_signature = COALESCE(?, razorpay_signature), paid_at = ? WHERE order_id = ?'
            )->execute(['paid', $paymentId, $signature, $now, $orderId]);

            $cycle = computeAuthoritativeBillingCycle($now, $providerCycleStart, $providerCycleEnd);

            // Out-of-order safety: never overwrite a newer active billing cycle with an older webhook cycle
            $newerStmt = $pdo->prepare(
                "SELECT id, cycle_start FROM subscriptions
                 WHERE user_id = ? AND status = 'active'
                 ORDER BY cycle_start DESC LIMIT 1{$forUpdate}"
            );
            $newerStmt->execute([$userId]);
            $currentActive = $newerStmt->fetch();
            $isOutOfOrderOlder = $currentActive && (int)$currentActive['cycle_start'] > $cycle['cycle_start'];

            if (!$isOutOfOrderOlder) {
                // Expire prior active subscription cycles cleanly; unused redemptions/cap never roll over
                $pdo->prepare("UPDATE subscriptions SET status = 'expired', updated_at = ? WHERE user_id = ? AND status = 'active'")
                    ->execute([$now, $userId]);
            }

            $newSubStatus = $isOutOfOrderOlder ? 'expired' : 'active';
            $purchaseId = 'sub_' . substr(bin2hex(random_bytes(5)), 0, 10);
            $pdo->prepare(
                "INSERT INTO subscriptions (id, user_id, plan_code, order_id, payment_id, status, discount_percent, monthly_redemption_limit, redemptions_used, monthly_discount_cap_paise, discount_used_paise, cycle_start, cycle_end, cancelled_at, created_at, updated_at)
                 VALUES (?, ?, ?, ?, ?, ?, ?, ?, 0, ?, 0, ?, ?, NULL, ?, ?)"
            )->execute([$purchaseId, $userId, $plan, $orderId, $paymentId, $newSubStatus, $discountPct, $redemptionLimit, $capPaise, $cycle['cycle_start'], $cycle['cycle_end'], $now, $now]);
        } else {
            $pdo->prepare(
                'UPDATE orders SET status = ?, payment_id = ?, razorpay_signature = COALESCE(?, razorpay_signature), paid_at = ? WHERE order_id = ?'
            )->execute(['paid', $paymentId, $signature, $now, $orderId]);
            $catalog = getPlanCatalog($pdo);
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
        }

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

        emailEngineCancelAbandonedCart($pdo, $orderId);
        emailEngineCancelAbandonedCartForUser($pdo, $userId);
        $uEmail = (string)($order['user_email'] ?? '');
        $uName = 'Creator';
        $uStmt = $pdo->prepare('SELECT name, email FROM users WHERE id = ? LIMIT 1');
        $uStmt->execute([$userId]);
        if ($uRow = $uStmt->fetch()) {
            $uName = (string)($uRow['name'] ?? 'Creator');
            if ($uEmail === '') {
                $uEmail = (string)($uRow['email'] ?? '');
            }
        }
        $amountLabel = '₹' . number_format(((int)($order['amount_paise'] ?? 0)) / 100, 2);
        $itemLabel = (string)($order['template_slug'] ?: $plan);
        emailEngineDispatchEvent($pdo, 'payment.succeeded', $orderId, [
            'user_id' => $userId,
            'email' => $uEmail,
            'name' => $uName,
            'order_id' => $orderId,
            'vars' => [
                'order_id' => $orderId,
                'payment_id' => $paymentId,
                'order_amount' => $amountLabel,
                'template_name' => $itemLabel,
            ],
        ]);
        if ((string)($order['order_type'] ?? '') === 'subscription') {
            emailEngineDispatchEvent($pdo, 'subscription.activated', $orderId, [
                'user_id' => $userId,
                'email' => $uEmail,
                'name' => $uName,
                'order_id' => $orderId,
                'vars' => [
                    'order_id' => $orderId,
                    'subscription_plan' => (string)($order['subscription_plan_code'] ?: $plan),
                    'expiry_date' => gmdate('d M Y', $now + 30 * 86400),
                ],
            ]);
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

function computeAuthoritativeBillingCycle(int $now, ?int $providerStart = null, ?int $providerEnd = null): array {
    if ($providerStart !== null && $providerEnd !== null && $providerStart > 0 && $providerEnd > $providerStart) {
        return ['cycle_start' => $providerStart, 'cycle_end' => $providerEnd];
    }
    $utc = new DateTimeZone('UTC');
    $dtStart = (new DateTimeImmutable('@' . $now))->setTimezone($utc);
    $year = (int)$dtStart->format('Y');
    $month = (int)$dtStart->format('n');
    $day = (int)$dtStart->format('j');
    $timePart = $dtStart->format('H:i:s');

    $nextMonth = $month === 12 ? 1 : $month + 1;
    $nextYear = $month === 12 ? $year + 1 : $year;
    $daysInNextMonth = (int)(new DateTimeImmutable(sprintf('%04d-%02d-01 00:00:00', $nextYear, $nextMonth), $utc))->format('t');
    $clampedDay = min($day, $daysInNextMonth);

    $dtEnd = new DateTimeImmutable(sprintf('%04d-%02d-%02d %s', $nextYear, $nextMonth, $clampedDay, $timePart), $utc);
    return ['cycle_start' => $dtStart->getTimestamp(), 'cycle_end' => $dtEnd->getTimestamp()];
}

function isMissingColumnError(Throwable $e): bool {
    if (!($e instanceof PDOException)) {
        return false;
    }
    $sqlState = (string)($e->errorInfo[0] ?? $e->getCode());
    $msg = strtolower($e->getMessage());
    return $sqlState === '42S22'
        || str_contains($msg, 'no such column')
        || str_contains($msg, 'has no column named')
        || str_contains($msg, 'unknown column');
}

function persistOrderWithReservation(
    PDO $pdo,
    string $orderId,
    string $userId,
    string $userEmail,
    array $pricing,
    ?string $resolvedSlug,
    string $receipt,
    int $now
): void {
    $isDiscounted = !empty($pricing['subscription_id']) || (int)($pricing['subscription_discount_paise'] ?? 0) > 0;
    $amountPaise = (int)$pricing['amount_paise'];

    $pdo->beginTransaction();
    try {
        $stmt = $pdo->prepare(
            'INSERT INTO orders (
                order_id, user_id, user_email, plan, order_type, template_slug,
                original_amount_paise, subscription_id, subscription_plan_code, subscription_discount_paise,
                coupon_code, discount_paise, discount_source, amount_paise, currency, receipt, status, created_at
             ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)'
        );
        $stmt->execute([
            $orderId,
            $userId,
            $userEmail,
            $pricing['plan'],
            $pricing['order_type'],
            $resolvedSlug,
            $pricing['original_amount_paise'],
            $pricing['subscription_id'],
            $pricing['subscription_plan_code'],
            $pricing['subscription_discount_paise'],
            $pricing['coupon_code'],
            $pricing['discount_paise'],
            $pricing['discount_source'],
            $amountPaise,
            'INR',
            $receipt,
            'created',
            $now,
        ]);

        if ($isDiscounted) {
            $reservedOk = reserveSubscriptionDiscountForOrder(
                $pdo,
                $orderId,
                (string)$pricing['subscription_id'],
                $userId,
                (int)$pricing['subscription_discount_paise'],
                $now
            );
            if (!$reservedOk) {
                $pdo->rollBack();
                throw new PaymentException(
                    'Your subscription discount quota was reserved by another checkout session. Please retry.',
                    409,
                    'discount_quota_exhausted'
                );
            }
        }

        $pdo->commit();

        emailEngineDispatchEvent($pdo, 'order.created', $orderId, [
            'user_id' => $userId,
            'email' => $userEmail,
            'name' => 'Creator',
            'order_id' => $orderId,
            'vars' => [
                'order_id' => $orderId,
                'order_amount' => '₹' . number_format($amountPaise / 100, 2),
                'template_name' => (string)($resolvedSlug ?: $pricing['plan']),
            ],
        ]);

        emailEngineDispatchEvent($pdo, 'cart.abandoned', $orderId, [
            'user_id' => $userId,
            'email' => $userEmail,
            'name' => 'Creator',
            'order_id' => $orderId,
            'template_slug' => $resolvedSlug,
            'plan' => $pricing['plan'],
            'vars' => [
                'order_id' => $orderId,
                'order_amount' => '₹' . number_format($amountPaise / 100, 2),
                'template_name' => (string)($resolvedSlug ?: $pricing['plan']),
            ],
        ]);
    } catch (PaymentException $e) {
        if ($pdo->inTransaction()) {
            $pdo->rollBack();
        }
        throw $e;
    } catch (Throwable $e) {
        if ($pdo->inTransaction()) {
            $pdo->rollBack();
        }
        // Fail closed: discounted orders NEVER fall back; non-discounted fall back ONLY for missing-column schema lag
        if (!$isDiscounted && isMissingColumnError($e)) {
            $pdo->beginTransaction();
            try {
                $stmt = $pdo->prepare(
                    'INSERT INTO orders (order_id, user_id, user_email, plan, template_slug, coupon_code, discount_paise, amount_paise, currency, receipt, status, created_at)
                     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)'
                );
                $stmt->execute([
                    $orderId,
                    $userId,
                    $userEmail,
                    $pricing['plan'],
                    $resolvedSlug,
                    $pricing['coupon_code'],
                    $pricing['discount_paise'],
                    $amountPaise,
                    'INR',
                    $receipt,
                    'created',
                    $now,
                ]);
                $pdo->commit();
                return;
            } catch (Throwable $legacyErr) {
                if ($pdo->inTransaction()) {
                    $pdo->rollBack();
                }
                throw new PaymentException('Failed to persist payment order', 500, 'order_persist_failed');
            }
        }
        throw new PaymentException('Failed to persist payment order cleanly', 500, 'order_persist_failed');
    }
}

function recordCapturedPaymentReconciliation(
    PDO $pdo,
    array $order,
    string $paymentId,
    string $reason,
    ?int $now = null
): array {
    $nowTs = $now ?? time();
    $orderId = (string)$order['order_id'];
    $userId = (string)($order['user_id'] ?? '');
    $amountPaise = (int)($order['amount_paise'] ?? 0);
    $currency = (string)($order['currency'] ?? 'INR');
    $refundRef = 'rec_rf_' . substr(hash('sha256', $paymentId . '|' . $orderId), 0, 24);

    $pdo->prepare("UPDATE orders SET status = 'reconciliation_required', payment_id = ?, failure_reason = ? WHERE order_id = ?")
        ->execute([$paymentId, $reason, $orderId]);

    $existing = $pdo->prepare('SELECT * FROM payment_reconciliations WHERE order_id = ? OR payment_id = ? LIMIT 1');
    $existing->execute([$orderId, $paymentId]);
    $row = $existing->fetch();
    if ($row) {
        return $row;
    }

    $recId = 'rec_' . substr(bin2hex(random_bytes(6)), 0, 12);
    $pdo->prepare(
        "INSERT INTO payment_reconciliations (
            id, order_id, payment_id, user_id, amount_paise, currency, reason, status,
            refund_reference, provider_refund_id, refunded_amount_paise, attempt_count, last_error, created_at, updated_at, resolved_at
         ) VALUES (?, ?, ?, ?, ?, ?, ?, 'refund_pending', ?, NULL, NULL, 0, NULL, ?, ?, NULL)"
    )->execute([$recId, $orderId, $paymentId, $userId, $amountPaise, $currency, $reason, $refundRef, $nowTs, $nowTs]);

    $stmt = $pdo->prepare('SELECT * FROM payment_reconciliations WHERE id = ? LIMIT 1');
    $stmt->execute([$recId]);
    return $stmt->fetch() ?: ['id' => $recId, 'order_id' => $orderId, 'payment_id' => $paymentId, 'status' => 'refund_pending', 'refund_reference' => $refundRef];
}

function defaultRazorpayRefundClient(string $action, array $params): array {
    $cfg = loadAppConfig();
    $keyId = trim((string)($cfg['razorpay_key_id'] ?? ''));
    $keySecret = trim((string)($cfg['razorpay_key_secret'] ?? ''));
    if ($keyId === '' || $keySecret === '') {
        throw new RuntimeException('Razorpay credentials missing for refund reconciliation');
    }

    $paymentId = (string)($params['payment_id'] ?? '');
    if ($action === 'list_refunds') {
        $ch = curl_init("https://api.razorpay.com/v1/payments/{$paymentId}/refunds");
        curl_setopt_array($ch, [
            CURLOPT_RETURNTRANSFER => true,
            CURLOPT_TIMEOUT => 12,
            CURLOPT_CONNECTTIMEOUT => 5,
            CURLOPT_USERPWD => $keyId . ':' . $keySecret,
        ]);
        $resp = curl_exec($ch);
        $code = (int)curl_getinfo($ch, CURLINFO_HTTP_CODE);
        $err = curl_error($ch);
        curl_close($ch);
        if (!is_string($resp) || $code >= 400 || $code === 0) {
            throw new RuntimeException("Razorpay list refunds failed ({$code}): {$err}");
        }
        $decoded = json_decode($resp, true);
        return ['items' => is_array($decoded['items'] ?? null) ? $decoded['items'] : []];
    }

    if ($action === 'create_refund') {
        $ch = curl_init("https://api.razorpay.com/v1/payments/{$paymentId}/refund");
        curl_setopt_array($ch, [
            CURLOPT_RETURNTRANSFER => true,
            CURLOPT_POST => true,
            CURLOPT_TIMEOUT => 12,
            CURLOPT_CONNECTTIMEOUT => 5,
            CURLOPT_USERPWD => $keyId . ':' . $keySecret,
            CURLOPT_HTTPHEADER => ['Content-Type: application/json'],
            CURLOPT_POSTFIELDS => json_encode([
                'amount' => (int)$params['amount_paise'],
                'receipt' => (string)$params['refund_reference'],
                'notes' => [
                    'refund_reference' => (string)$params['refund_reference'],
                    'order_id' => (string)$params['order_id'],
                    'reason' => (string)($params['reason'] ?? 'reconciliation'),
                ],
            ]),
        ]);
        $resp = curl_exec($ch);
        $code = (int)curl_getinfo($ch, CURLINFO_HTTP_CODE);
        $err = curl_error($ch);
        curl_close($ch);
        if (!is_string($resp) || $code >= 400 || $code === 0) {
            throw new RuntimeException("Razorpay refund failed ({$code}): {$err}");
        }
        $decoded = json_decode($resp, true);
        if (!is_array($decoded) || empty($decoded['id'])) {
            throw new RuntimeException('Invalid refund response from Razorpay');
        }
        return $decoded;
    }

    throw new InvalidArgumentException("Unsupported refund client action: {$action}");
}

function matchExistingReconciliationRefund(array $items, array $rec): ?array {
    $expectedPaymentId = (string)($rec['payment_id'] ?? '');
    $expectedCurrency = strtoupper((string)($rec['currency'] ?? 'INR'));
    $expectedAmount = (int)($rec['amount_paise'] ?? 0);
    $expectedRef = (string)($rec['refund_reference'] ?? '');

    $exactMatch = null;
    $untaggedFullMatch = null;

    foreach ($items as $item) {
        if (!is_array($item)) {
            continue;
        }
        $rfStatus = strtolower((string)($item['status'] ?? ''));
        if (!in_array($rfStatus, ['processed', 'pending'], true)) {
            // Never adopt failed or reversed refunds
            continue;
        }
        $itemPaymentId = (string)($item['payment_id'] ?? '');
        if ($itemPaymentId !== '' && $expectedPaymentId !== '' && $itemPaymentId !== $expectedPaymentId) {
            continue;
        }
        $itemCurrency = strtoupper((string)($item['currency'] ?? ''));
        if ($itemCurrency !== '' && $expectedCurrency !== '' && $itemCurrency !== $expectedCurrency) {
            continue;
        }

        $itemAmount = (int)($item['amount'] ?? 0);
        $notesRef = (string)($item['notes']['refund_reference'] ?? '');
        $receiptRef = (string)($item['receipt'] ?? '');

        if ($expectedRef !== '' && ($notesRef === $expectedRef || $receiptRef === $expectedRef)) {
            if ($itemAmount >= $expectedAmount) {
                $exactMatch = $item;
                break;
            }
            continue;
        }

        // Untagged fallback: require NO conflicting tag AND full amount coverage
        if ($notesRef === '' && $receiptRef === '' && $itemAmount >= $expectedAmount && $untaggedFullMatch === null) {
            $untaggedFullMatch = $item;
        }
    }

    return $exactMatch ?? $untaggedFullMatch;
}

function executeReconciliationRefund(
    PDO $pdo,
    string $reconciliationId,
    ?callable $providerClient = null,
    ?int $now = null,
    int $leaseSeconds = 45
): array {
    $nowTs = $now ?? time();
    $leaseSeconds = max(30, $leaseSeconds); // Must exceed max external HTTP timeout (24s)
    $client = $providerClient ?? 'defaultRazorpayRefundClient';
    $driver = $pdo->getAttribute(PDO::ATTR_DRIVER_NAME);
    $forUpdate = $driver === 'mysql' ? ' FOR UPDATE' : '';
    $leaseToken = bin2hex(random_bytes(16));
    $leaseExpiresAt = $nowTs + $leaseSeconds;

    // Phase 1: Atomically claim an exclusive execution lease BEFORE making external API calls
    $pdo->beginTransaction();
    try {
        $stmt = $pdo->prepare("SELECT * FROM payment_reconciliations WHERE id = ? OR order_id = ? LIMIT 1{$forUpdate}");
        $stmt->execute([$reconciliationId, $reconciliationId]);
        $rec = $stmt->fetch();
        if (!$rec) {
            $pdo->rollBack();
            return ['ok' => false, 'status' => 'not_found'];
        }
        $recId = (string)$rec['id'];
        if (in_array((string)$rec['status'], ['refunded', 'resolved'], true)) {
            $pdo->commit();
            return [
                'ok' => true,
                'already_refunded' => true,
                'status' => (string)$rec['status'],
                'provider_refund_id' => $rec['provider_refund_id'],
            ];
        }

        $currentLeaseExp = $rec['lease_expires_at'] !== null ? (int)$rec['lease_expires_at'] : 0;
        if ((string)$rec['status'] === 'refund_processing' && $currentLeaseExp > $nowTs) {
            $pdo->commit();
            return [
                'ok' => false,
                'status' => 'refund_processing',
                'in_progress' => true,
                'lease_expires_at' => $currentLeaseExp,
            ];
        }

        $claim = $pdo->prepare(
            "UPDATE payment_reconciliations
             SET status = 'refund_processing',
                 lease_token = ?,
                 lease_expires_at = ?,
                 attempt_count = attempt_count + 1,
                 updated_at = ?
             WHERE id = ?
               AND status NOT IN ('refunded', 'resolved')
               AND (lease_expires_at IS NULL OR lease_expires_at <= ?)"
        );
        $claim->execute([$leaseToken, $leaseExpiresAt, $nowTs, $recId, $nowTs]);
        if ($claim->rowCount() === 0) {
            $pdo->commit();
            return [
                'ok' => false,
                'status' => 'refund_processing',
                'in_progress' => true,
            ];
        }
        $pdo->commit();
    } catch (Throwable $e) {
        if ($pdo->inTransaction()) {
            $pdo->rollBack();
        }
        throw $e;
    }

    // Phase 2: External provider reconciliation (check existing refunds first to avoid duplicates!)
    try {
        $existingList = $client('list_refunds', ['payment_id' => (string)$rec['payment_id']]);
        $matchedRefund = matchExistingReconciliationRefund($existingList['items'] ?? [], $rec);

        $refundResult = $matchedRefund ?? $client('create_refund', [
            'payment_id' => (string)$rec['payment_id'],
            'order_id' => (string)$rec['order_id'],
            'amount_paise' => (int)$rec['amount_paise'],
            'refund_reference' => (string)$rec['refund_reference'],
            'reason' => (string)$rec['reason'],
        ]);

        $rfStatus = strtolower((string)($refundResult['status'] ?? 'processed'));
        if (!in_array($rfStatus, ['processed', 'pending'], true)) {
            throw new RuntimeException("Provider returned non-completable refund status: {$rfStatus}");
        }

        $providerRefundId = (string)($refundResult['id'] ?? '');
        $refundedAmount = (int)($refundResult['amount'] ?? $rec['amount_paise']);
        $rfState = $rfStatus === 'processed' ? 'refunded' : 'refund_pending';
        $doneTs = time();

        // Phase 3: Fenced write using `AND lease_token = ?` so an older stalled execution cannot overwrite a newer one
        $pdo->beginTransaction();
        $upd = $pdo->prepare(
            "UPDATE payment_reconciliations
             SET status = ?, provider_refund_id = ?, refunded_amount_paise = ?,
                 lease_token = NULL, lease_expires_at = NULL,
                 last_error = NULL, updated_at = ?, resolved_at = ?
             WHERE id = ? AND lease_token = ?"
        );
        $upd->execute([
            $rfState,
            $providerRefundId !== '' ? $providerRefundId : null,
            $refundedAmount,
            $doneTs,
            $rfState === 'refunded' ? $doneTs : null,
            (string)$rec['id'],
            $leaseToken,
        ]);
        if ($upd->rowCount() === 0) {
            $pdo->rollBack();
            return [
                'ok' => false,
                'status' => 'lease_lost',
                'lease_lost' => true,
            ];
        }
        if ($rfState === 'refunded') {
            $pdo->prepare("UPDATE orders SET status = 'refunded' WHERE order_id = ?")
                ->execute([(string)$rec['order_id']]);
        }
        $pdo->commit();

        return [
            'ok' => true,
            'already_refunded' => false,
            'status' => $rfState,
            'provider_refund_id' => $providerRefundId,
            'adopted_existing' => $matchedRefund !== null,
        ];
    } catch (Throwable $e) {
        if ($pdo->inTransaction()) {
            $pdo->rollBack();
        }
        $safeErr = mb_substr(preg_replace('/[\r\n]+/', ' ', $e->getMessage()) ?? 'Refund attempt failed', 0, 250, 'UTF-8');
        // Fence error update so an expired execution cannot clobber a newer execution's lease
        $pdo->prepare(
            "UPDATE payment_reconciliations
             SET status = 'refund_failed', lease_token = NULL, lease_expires_at = NULL,
                 last_error = ?, updated_at = ?
             WHERE id = ? AND lease_token = ?"
        )->execute([$safeErr, time(), (string)$rec['id'], $leaseToken]);
        return [
            'ok' => false,
            'status' => 'refund_failed',
            'error' => $safeErr,
        ];
    }
}

function getReservedSubscriptionUsage(PDO $pdo, string $subscriptionId, ?int $now = null): array {
    $nowTs = $now ?? time();
    try {
        // Release stale expired holds first
        $pdo->prepare(
            "UPDATE subscription_discount_reservations
             SET status = 'expired', updated_at = ?
             WHERE subscription_id = ? AND status = 'reserved' AND expires_at <= ?"
        )->execute([$nowTs, $subscriptionId, $nowTs]);

        $stmt = $pdo->prepare(
            "SELECT COUNT(*) AS cnt, COALESCE(SUM(discount_paise), 0) AS total_disc
             FROM subscription_discount_reservations
             WHERE subscription_id = ? AND status = 'reserved' AND expires_at > ?"
        );
        $stmt->execute([$subscriptionId, $nowTs]);
        $row = $stmt->fetch();
        return [
            'reserved_count' => (int)($row['cnt'] ?? 0),
            'reserved_discount_paise' => (int)($row['total_disc'] ?? 0),
        ];
    } catch (Throwable $e) {
        return ['reserved_count' => 0, 'reserved_discount_paise' => 0];
    }
}

function reserveSubscriptionDiscountForOrder(
    PDO $pdo,
    string $orderId,
    string $subscriptionId,
    string $userId,
    int $discountPaise,
    ?int $now = null,
    int $ttlSeconds = 900
): bool {
    if ($subscriptionId === '' || $discountPaise <= 0) {
        return true;
    }
    $nowTs = $now ?? time();
    $driver = $pdo->getAttribute(PDO::ATTR_DRIVER_NAME);
    $forUpdate = $driver === 'mysql' ? ' FOR UPDATE' : '';

    $ownTx = !$pdo->inTransaction();
    if ($ownTx) {
        $pdo->beginTransaction();
    }

    try {
        // Idempotent check if reservation already exists for this order_id
        $existing = $pdo->prepare("SELECT status FROM subscription_discount_reservations WHERE order_id = ? LIMIT 1{$forUpdate}");
        $existing->execute([$orderId]);
        if ($existing->fetch()) {
            if ($ownTx) {
                $pdo->commit();
            }
            return true;
        }

        $sStmt = $pdo->prepare(
            "SELECT id, redemptions_used, monthly_redemption_limit, discount_used_paise, monthly_discount_cap_paise, cycle_end, status
             FROM subscriptions WHERE id = ? AND user_id = ? LIMIT 1{$forUpdate}"
        );
        $sStmt->execute([$subscriptionId, $userId]);
        $sub = $sStmt->fetch();

        if (!$sub || (string)$sub['status'] !== 'active' || (int)$sub['cycle_end'] <= $nowTs) {
            if ($ownTx) {
                $pdo->rollBack();
            }
            return false;
        }

        $reserved = getReservedSubscriptionUsage($pdo, $subscriptionId, $nowTs);
        $availCount = (int)$sub['monthly_redemption_limit'] - (int)$sub['redemptions_used'] - $reserved['reserved_count'];
        $availCap = (int)$sub['monthly_discount_cap_paise'] - (int)$sub['discount_used_paise'] - $reserved['reserved_discount_paise'];

        if ($availCount < 1 || $availCap < $discountPaise) {
            if ($ownTx) {
                $pdo->rollBack();
            }
            return false;
        }

        $pdo->prepare(
            "INSERT INTO subscription_discount_reservations (order_id, subscription_id, user_id, discount_paise, status, expires_at, created_at, updated_at)
             VALUES (?, ?, ?, ?, 'reserved', ?, ?, ?)"
        )->execute([$orderId, $subscriptionId, $userId, $discountPaise, $nowTs + $ttlSeconds, $nowTs, $nowTs]);

        if ($ownTx) {
            $pdo->commit();
        }
        return true;
    } catch (Throwable $e) {
        if ($ownTx && $pdo->inTransaction()) {
            $pdo->rollBack();
        }
        throw $e;
    }
}

function releaseSubscriptionDiscountReservation(PDO $pdo, string $orderId, ?int $now = null): void {
    $nowTs = $now ?? time();
    try {
        $pdo->prepare(
            "UPDATE subscription_discount_reservations
             SET status = 'released', updated_at = ?
             WHERE order_id = ? AND status = 'reserved'"
        )->execute([$nowTs, $orderId]);
    } catch (Throwable $e) {
        // Ignore if reservation table does not exist in pre-migration DB
    }
}

function getActiveSubscription(PDO $pdo, string $userId, ?int $now = null): ?array {
    $nowTs = $now ?? time();
    try {
        $stmt = $pdo->prepare(
            "SELECT id, plan_code, status, discount_percent, monthly_redemption_limit, redemptions_used, monthly_discount_cap_paise, discount_used_paise, cycle_start, cycle_end
             FROM subscriptions
             WHERE user_id = ? AND status = 'active' AND cycle_end > ?
             ORDER BY cycle_end DESC
             LIMIT 1"
        );
        $stmt->execute([$userId, $nowTs]);
        $row = $stmt->fetch();
        if (!$row) {
            return null;
        }
        $plans = getSubscriptionPlans($pdo);
        $subId = (string)$row['id'];
        $reserved = getReservedSubscriptionUsage($pdo, $subId, $nowTs);
        $code = (string)$row['plan_code'];
        $limit = (int)$row['monthly_redemption_limit'];
        $used = (int)$row['redemptions_used'];
        $capPaise = (int)$row['monthly_discount_cap_paise'];
        $discUsed = (int)$row['discount_used_paise'];
        return [
            'id' => $subId,
            'plan_code' => $code,
            'name' => $plans[$code]['name'] ?? $code,
            'status' => (string)$row['status'],
            'discount_percent' => (int)$row['discount_percent'],
            'monthly_redemption_limit' => $limit,
            'redemptions_used' => $used,
            'redemptions_reserved' => $reserved['reserved_count'],
            'redemptions_remaining' => max(0, $limit - $used - $reserved['reserved_count']),
            'monthly_discount_cap_paise' => $capPaise,
            'discount_used_paise' => $discUsed,
            'discount_reserved_paise' => $reserved['reserved_discount_paise'],
            'discount_remaining_paise' => max(0, $capPaise - $discUsed - $reserved['reserved_discount_paise']),
            'cap_configured' => $capPaise > 0,
            'cycle_start' => (int)$row['cycle_start'],
            'cycle_end' => (int)$row['cycle_end'],
        ];
    } catch (Throwable $e) {
        return null;
    }
}

function cancelUserSubscription(PDO $pdo, string $userId, ?int $now = null): bool {
    $nowTs = $now ?? time();
    $stmt = $pdo->prepare(
        "UPDATE subscriptions SET status = 'cancelled', cancelled_at = ?, updated_at = ?
         WHERE user_id = ? AND status = 'active'"
    );
    $stmt->execute([$nowTs, $nowTs, $userId]);
    return $stmt->rowCount() > 0;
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

    $ownedTemplates = [];
    try {
        $teStmt = $pdo->prepare(
            "SELECT template_slug, template_key, order_id, source, granted_at
             FROM template_entitlements
             WHERE user_id = ? AND status = 'active'
             ORDER BY granted_at DESC"
        );
        $teStmt->execute([$userId]);
        $ownedTemplates = $teStmt->fetchAll();
    } catch (Throwable $e) {
        $ownedTemplates = [];
    }

    $subscription = getActiveSubscription($pdo, $userId);

    return [
        'is_pro' => $hasUnlimited || $creditsRemaining > 0 || !empty($ownedTemplates) || $subscription !== null,
        'has_unlimited' => $hasUnlimited,
        'credits_remaining' => $hasUnlimited ? -1 : $creditsRemaining,
        'active_purchases' => $rows,
        'owned_templates' => $ownedTemplates,
        'subscription' => $subscription,
    ];
}

function consumeCreditForCard(PDO $pdo, string $userId, string $cardId, ?string &$outTxId = null): string {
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

    // Insert with card_id = NULL when caller will attach card_id after INSERT INTO cards (avoids FK 1452).
    $txId = 'ctx_' . substr(bin2hex(random_bytes(5)), 0, 10);
    $useDeferredCardId = func_num_args() >= 4;
    $pdo->prepare(
        'INSERT INTO credit_transactions (id, user_id, purchase_id, order_id, card_id, delta, balance_after, reason, created_at)
         VALUES (?, ?, ?, NULL, ?, -1, ?, ?, ?)'
    )->execute([
        $txId,
        $userId,
        (string)$purchase['id'],
        $useDeferredCardId ? null : $cardId,
        $newBalance,
        'card_created',
        time(),
    ]);
    if ($useDeferredCardId) {
        $outTxId = $txId;
    }

    return (string)$purchase['id'];
}

function reconcileRefundedPayment(
    PDO $pdo,
    string $paymentId,
    ?int $refundAmountPaise = null,
    ?string $providerRefundId = null,
    ?string $refundCurrency = null
): array {
    $driver = $pdo->getAttribute(PDO::ATTR_DRIVER_NAME);
    $forUpdate = $driver === 'mysql' ? ' FOR UPDATE' : '';

    $startedTx = !$pdo->inTransaction();
    if ($startedTx) {
        $pdo->beginTransaction();
    }

    try {
        $oStmt = $pdo->prepare("SELECT * FROM orders WHERE payment_id = ? LIMIT 1{$forUpdate}");
        $oStmt->execute([$paymentId]);
        $ord = $oStmt->fetch();

        if (!$ord) {
            if ($startedTx) {
                $pdo->commit();
            }
            return ['found' => false, 'already_refunded' => false, 'partial_refund' => false];
        }

        $orderId = (string)$ord['order_id'];
        $userId = (string)($ord['user_id'] ?? '');
        $alreadyRefunded = (string)$ord['status'] === 'refunded';

        // Consistent Partial Refund Policy: partial refunds do NOT revoke permanent ownership or restore subscription redemptions/caps
        if ($refundAmountPaise !== null && $refundAmountPaise > 0 && $refundAmountPaise < (int)$ord['amount_paise']) {
            if ($startedTx) {
                $pdo->commit();
            }
            return [
                'found' => true,
                'already_refunded' => $alreadyRefunded,
                'partial_refund' => true,
                'order_id' => $orderId,
                'user_id' => $userId,
            ];
        }

        // Synchronize any matching `payment_reconciliations` row first; reject mismatched refund IDs
        try {
            $recStmt = $pdo->prepare(
                "SELECT id, amount_paise, currency, provider_refund_id, status
                 FROM payment_reconciliations
                 WHERE payment_id = ? AND order_id = ? LIMIT 1{$forUpdate}"
            );
            $recStmt->execute([$paymentId, $orderId]);
            $recRow = $recStmt->fetch();
            if ($recRow && !in_array((string)$recRow['status'], ['refunded', 'resolved'], true)) {
                $recAmount = (int)$recRow['amount_paise'];
                $currencyOk = $refundCurrency === null || strtoupper($refundCurrency) === strtoupper((string)$recRow['currency']);
                $amountOk = $refundAmountPaise === null || $refundAmountPaise >= $recAmount;
                $existingPrf = (string)($recRow['provider_refund_id'] ?? '');
                $refundIdMatches = $existingPrf === '' || $providerRefundId === null || $existingPrf === $providerRefundId;

                if (!$currencyOk || !$amountOk || !$refundIdMatches) {
                    if ($startedTx) {
                        $pdo->commit();
                    }
                    return [
                        'found' => true,
                        'already_refunded' => $alreadyRefunded,
                        'reconciliation_mismatch' => true,
                        'order_id' => $orderId,
                        'user_id' => $userId,
                    ];
                }

                $nowRf = time();
                $pdo->prepare(
                    "UPDATE payment_reconciliations
                     SET status = 'refunded',
                         provider_refund_id = COALESCE(?, provider_refund_id),
                         refunded_amount_paise = ?,
                         lease_token = NULL,
                         lease_expires_at = NULL,
                         last_error = NULL,
                         updated_at = ?,
                         resolved_at = ?
                     WHERE id = ?"
                )->execute([
                    $providerRefundId,
                    $refundAmountPaise ?? $recAmount,
                    $nowRf,
                    $nowRf,
                    (string)$recRow['id'],
                ]);
            }
        } catch (Throwable $e) {
            // Pre-migration fallback
        }

        if (!$alreadyRefunded) {
            $pdo->prepare("UPDATE orders SET status = 'refunded' WHERE order_id = ?")->execute([$orderId]);

            // Revoke ONLY matching template entitlement if this was a template order
            $revokedTpl = false;
            try {
                $teRevStmt = $pdo->prepare("UPDATE template_entitlements SET status = 'refunded' WHERE order_id = ? AND status = 'active'");
                $teRevStmt->execute([$orderId]);
                $revokedTpl = $teRevStmt->rowCount() > 0;
            } catch (Throwable $e) {
                // Table may not exist in pre-migration tests
            }

            // Reconcile subscription discount & redemption accounting AT MOST ONCE
            $subIdRef = (string)($ord['subscription_id'] ?? '');
            $subDiscRef = (int)($ord['subscription_discount_paise'] ?? 0);
            if ($revokedTpl && $subIdRef !== '' && $subDiscRef > 0) {
                $shouldRestore = true;
                try {
                    $resCheck = $pdo->prepare("SELECT status FROM subscription_discount_reservations WHERE order_id = ? LIMIT 1{$forUpdate}");
                    $resCheck->execute([$orderId]);
                    $resRow = $resCheck->fetch();
                    if ($resRow) {
                        if ((string)$resRow['status'] === 'refunded') {
                            $shouldRestore = false;
                        } else {
                            $pdo->prepare("UPDATE subscription_discount_reservations SET status = 'refunded', updated_at = ? WHERE order_id = ?")
                                ->execute([time(), $orderId]);
                        }
                    }
                } catch (Throwable $e) {
                    // Pre-migration fallback
                }

                if ($shouldRestore) {
                    try {
                        $pdo->prepare(
                            "UPDATE subscriptions
                             SET redemptions_used = CASE WHEN redemptions_used > 0 THEN redemptions_used - 1 ELSE 0 END,
                                 discount_used_paise = CASE WHEN discount_used_paise >= ? THEN discount_used_paise - ? ELSE 0 END,
                                 updated_at = ?
                             WHERE id = ?"
                        )->execute([$subDiscRef, $subDiscRef, time(), $subIdRef]);
                    } catch (Throwable $e) {
                        // Ignore if subscriptions table unavailable
                    }
                }
            }

            // Revoke ONLY matching subscription if this was a subscription order
            try {
                $pdo->prepare("UPDATE subscriptions SET status = 'refunded', updated_at = ? WHERE order_id = ? AND status = 'active'")
                    ->execute([time(), $orderId]);
            } catch (Throwable $e) {
                // Table may not exist in pre-migration tests
            }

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

            if (!$hasActive) {
                try {
                    $teCount = $pdo->prepare("SELECT COUNT(*) FROM template_entitlements WHERE user_id = ? AND status = 'active'");
                    $teCount->execute([$userId]);
                    if (((int)$teCount->fetchColumn()) > 0) {
                        $hasActive = true;
                    }
                } catch (Throwable $e) {
                    // Ignore if table not present
                }
            }
            if (!$hasActive && getActiveSubscription($pdo, $userId) !== null) {
                $hasActive = true;
            }
            $pdo->prepare('UPDATE users SET is_pro = ? WHERE id = ?')->execute([$hasActive ? 1 : 0, $userId]);
        }

        if ($startedTx) {
            $pdo->commit();
        }

        if (!$alreadyRefunded) {
            emailEngineCancelAbandonedCart($pdo, $orderId);
        emailEngineCancelAbandonedCartForUser($pdo, $userId);
            $uStmt = $pdo->prepare('SELECT name, email FROM users WHERE id = ? LIMIT 1');
            $uStmt->execute([$userId]);
            $uRow = $uStmt->fetch() ?: [];
            $rfEmail = (string)($ord['user_email'] ?: ($uRow['email'] ?? ''));
            emailEngineDispatchEvent($pdo, 'refund.completed', $orderId, [
                'user_id' => $userId,
                'email' => $rfEmail,
                'name' => (string)($uRow['name'] ?? 'Creator'),
                'order_id' => $orderId,
                'vars' => [
                    'order_id' => $orderId,
                    'order_amount' => '₹' . number_format(((int)($refundAmountPaise ?? $ord['amount_paise'] ?? 0)) / 100, 2),
                ],
            ]);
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
