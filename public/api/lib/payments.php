<?php
declare(strict_types=1);

require_once __DIR__ . '/config.php';
require_once __DIR__ . '/response.php';
require_once __DIR__ . '/catalog.php';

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
            $couponDiscountPaise = $type === 'percent'
                ? (int)round($baseAmountPaise * (min(95, max(0, $val)) / 100), 0, PHP_ROUND_HALF_UP)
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
        $updOrder = $pdo->prepare(
            'UPDATE orders SET status = ?, payment_id = ?, razorpay_signature = COALESCE(?, razorpay_signature), paid_at = ? WHERE order_id = ?'
        );
        $updOrder->execute(['paid', $paymentId, $signature, $now, $orderId]);

        $purchaseId = '';
        if ($orderType === 'template') {
            $slug = (string)($order['template_slug'] ?? '');
            $tpl = resolveTemplateForCard($pdo, $slug, $slug);
            $tplKey = (string)($tpl['template_key'] ?? $slug);
            $purchaseId = 'tpl_' . substr(bin2hex(random_bytes(5)), 0, 10);

            $pdo->prepare(
                "INSERT INTO template_entitlements (id, user_id, template_slug, template_key, order_id, source, status, granted_at)
                 VALUES (?, ?, ?, ?, ?, 'purchase', 'active', ?)"
            )->execute([$purchaseId, $userId, $slug, $tplKey, $orderId, $now]);

            // Atomically consume 1 monthly redemption & discount cap if subscription discount was applied
            $subIdUsed = (string)($order['subscription_id'] ?? '');
            $subDiscPaise = (int)($order['subscription_discount_paise'] ?? 0);
            if ($subIdUsed !== '' && $subDiscPaise > 0) {
                $sLock = $pdo->prepare(
                    "SELECT id, redemptions_used, monthly_redemption_limit, discount_used_paise, monthly_discount_cap_paise, cycle_end, status
                     FROM subscriptions WHERE id = ? AND user_id = ? LIMIT 1{$forUpdate}"
                );
                $sLock->execute([$subIdUsed, $userId]);
                $sRow = $sLock->fetch();
                if (
                    $sRow &&
                    (string)$sRow['status'] === 'active' &&
                    (int)$sRow['cycle_end'] > $now &&
                    (int)$sRow['redemptions_used'] < (int)$sRow['monthly_redemption_limit'] &&
                    (int)$sRow['monthly_discount_cap_paise'] > 0 &&
                    ((int)$sRow['discount_used_paise'] + $subDiscPaise) <= (int)$sRow['monthly_discount_cap_paise']
                ) {
                    $pdo->prepare(
                        "UPDATE subscriptions
                         SET redemptions_used = redemptions_used + 1,
                             discount_used_paise = discount_used_paise + ?,
                             updated_at = ?
                         WHERE id = ? AND redemptions_used < monthly_redemption_limit"
                    )->execute([$subDiscPaise, $now, $subIdUsed]);
                }
            }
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

            // Expire prior active subscription cycles cleanly; unused redemptions/cap never roll over
            $pdo->prepare("UPDATE subscriptions SET status = 'expired', updated_at = ? WHERE user_id = ? AND status = 'active'")
                ->execute([$now, $userId]);

            $purchaseId = 'sub_' . substr(bin2hex(random_bytes(5)), 0, 10);
            $cycleEnd = $now + (30 * 86400);
            $pdo->prepare(
                "INSERT INTO subscriptions (id, user_id, plan_code, order_id, payment_id, status, discount_percent, monthly_redemption_limit, redemptions_used, monthly_discount_cap_paise, discount_used_paise, cycle_start, cycle_end, cancelled_at, created_at, updated_at)
                 VALUES (?, ?, ?, ?, ?, 'active', ?, ?, 0, ?, 0, ?, ?, NULL, ?, ?)"
            )->execute([$purchaseId, $userId, $plan, $orderId, $paymentId, $discountPct, $redemptionLimit, $capPaise, $now, $cycleEnd, $now, $now]);
        } else {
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
        $code = (string)$row['plan_code'];
        $limit = (int)$row['monthly_redemption_limit'];
        $used = (int)$row['redemptions_used'];
        $capPaise = (int)$row['monthly_discount_cap_paise'];
        $discUsed = (int)$row['discount_used_paise'];
        return [
            'id' => (string)$row['id'],
            'plan_code' => $code,
            'name' => $plans[$code]['name'] ?? $code,
            'status' => (string)$row['status'],
            'discount_percent' => (int)$row['discount_percent'],
            'monthly_redemption_limit' => $limit,
            'redemptions_used' => $used,
            'redemptions_remaining' => max(0, $limit - $used),
            'monthly_discount_cap_paise' => $capPaise,
            'discount_used_paise' => $discUsed,
            'discount_remaining_paise' => max(0, $capPaise - $discUsed),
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
        $oStmt = $pdo->prepare("SELECT * FROM orders WHERE payment_id = ? LIMIT 1{$forUpdate}");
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

            // Revoke ONLY matching template entitlement if this was a template order
            $revokedTpl = false;
            try {
                $teRevStmt = $pdo->prepare("UPDATE template_entitlements SET status = 'refunded' WHERE order_id = ? AND status = 'active'");
                $teRevStmt->execute([$orderId]);
                $revokedTpl = $teRevStmt->rowCount() > 0;
            } catch (Throwable $e) {
                // Table may not exist in pre-migration tests
            }

            // Reconcile subscription discount & redemption accounting safely if a discounted template order was refunded
            $subIdRef = (string)($ord['subscription_id'] ?? '');
            $subDiscRef = (int)($ord['subscription_discount_paise'] ?? 0);
            if ($revokedTpl && $subIdRef !== '' && $subDiscRef > 0) {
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
