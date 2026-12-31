<?php
declare(strict_types=1);

require_once __DIR__ . '/lib/bootstrap.php';
require_once __DIR__ . '/lib/auth.php';
require_once __DIR__ . '/lib/mailer.php';
require_once __DIR__ . '/lib/audit.php';
require_once __DIR__ . '/lib/payments.php';
require_once __DIR__ . '/lib/coupons.php';
require_once __DIR__ . '/lib/catalog.php';
require_once __DIR__ . '/lib/seo.php';

$pdo = requireDbConnection();
$action = sanitizeStringInput($_GET['action'] ?? '', 32);

$defaultSettings = [
    'announcement' => '',
    'maintenance_mode' => false,
    'pro_price_inr' => 49,
    'bundle_price_inr' => 149,
    'lifetime_price_inr' => 299,
    'support_email' => 'support@smoochpage.store',
    'meta_pixel_id' => '3110704965942632',
    'ga4_id' => 'G-9557734GXX',
    'clarity_id' => 'zugk1hohu0',
    'coupons' => [
        ['code' => 'LOVE20', 'type' => 'percent', 'value' => 20],
    ],
];

function loadSiteSettings(PDO $pdo, array $defaults): array {
    $row = $pdo->query("SELECT setting_value FROM site_settings WHERE setting_key = 'config' LIMIT 1")->fetch();
    if ($row && !empty($row['setting_value'])) {
        $raw = json_decode((string)$row['setting_value'], true);
        if (is_array($raw)) {
            unset($raw['admin_pin']);
            $merged = array_merge($defaults, $raw);
            foreach (['meta_pixel_id', 'ga4_id', 'clarity_id'] as $k) {
                if (trim((string)($merged[$k] ?? '')) === '' && !empty($defaults[$k])) {
                    $merged[$k] = $defaults[$k];
                }
            }
            // An id pasted without its "G-" would switch Google Analytics off.
            if (preg_match('/^[A-Z0-9]{8,12}$/D', (string)$merged['ga4_id']) === 1) {
                $merged['ga4_id'] = 'G-' . $merged['ga4_id'];
            }
            return $merged;
        }
    }
    return $defaults;
}

function isAllowedCardUrl(string $url): bool {
    $parts = parse_url($url);
    if (!is_array($parts)) {
        return false;
    }
    $scheme = strtolower((string)($parts['scheme'] ?? ''));
    $host = strtolower((string)($parts['host'] ?? ''));
    if ($scheme === 'https' && in_array($host, ['smoochpage.store', 'www.smoochpage.store'], true)) {
        return true;
    }
    if ($scheme === 'http' && in_array($host, ['localhost', '127.0.0.1'], true)) {
        return true;
    }
    return false;
}

$settings = loadSiteSettings($pdo, $defaultSettings);

// 1. Public Read-Only Settings
if ($action === 'public_settings') {
    requireHttpMethod(['GET']);
    jsonSuccess([
        'announcement' => (string)$settings['announcement'],
        'maintenance_mode' => (bool)$settings['maintenance_mode'],
        'pro_price_inr' => (int)$settings['pro_price_inr'],
        'bundle_price_inr' => (int)$settings['bundle_price_inr'],
        'lifetime_price_inr' => (int)$settings['lifetime_price_inr'],
        'support_email' => (string)$settings['support_email'],
        'meta_pixel_id' => (string)($settings['meta_pixel_id'] ?? ''),
        'ga4_id' => (string)($settings['ga4_id'] ?? ''),
        'clarity_id' => (string)($settings['clarity_id'] ?? ''),
    ]);
}

// 2. Public Coupon Validation (Authoritative MySQL first, site_settings fallback)
if ($action === 'validate_coupon') {
    requireHttpMethod(['POST']);
    $body = readJsonBody(8192);
    $code = normalizeCouponCode(sanitizeStringInput($body['code'] ?? '', 32));
    $orderAmountInr = isset($body['amount_inr']) && is_numeric($body['amount_inr']) ? (int)$body['amount_inr'] : null;
    if ($code === '') {
        jsonError(400, 'Coupon code is required', 'invalid_coupon');
    }

    $cStmt = $pdo->prepare(
        'SELECT code, discount_type, discount_value, min_order_inr, max_uses, used_count, expires_at, is_active FROM coupons WHERE code = ? LIMIT 1'
    );
    $cStmt->execute([$code]);
    $cRow = $cStmt->fetch();
    if ($cRow) {
        if (!(bool)$cRow['is_active']) {
            jsonError(404, 'Coupon is inactive', 'invalid_coupon');
        }
        if ($cRow['expires_at'] !== null && (int)$cRow['expires_at'] < time()) {
            jsonError(404, 'Coupon has expired', 'expired_coupon');
        }
        if ($cRow['max_uses'] !== null && (int)$cRow['used_count'] >= (int)$cRow['max_uses']) {
            jsonError(404, 'Coupon usage limit reached', 'coupon_exhausted');
        }
        $minOrderInr = (int)($cRow['min_order_inr'] ?? 0);
        if ($orderAmountInr !== null && $orderAmountInr > 0 && $minOrderInr > $orderAmountInr) {
            jsonError(400, "Minimum order amount for {$cRow['code']} is ₹{$minOrderInr}", 'coupon_min_not_met');
        }
        jsonSuccess([
            'valid' => true,
            'coupon' => [
                'code' => $cRow['code'],
                'type' => $cRow['discount_type'],
                'value' => (int)$cRow['discount_value'],
                'min_order_inr' => $minOrderInr,
            ],
        ]);
    }

    foreach ($settings['coupons'] as $c) {
        if (normalizeCouponCode((string)($c['code'] ?? '')) === $code) {
            jsonSuccess([
                'valid' => true,
                'coupon' => [
                    'code' => $code,
                    'type' => ($c['type'] ?? '') === 'flat' ? 'flat' : 'percent',
                    'value' => (int)($c['value'] ?? 0),
                    'min_order_inr' => 0,
                ],
            ]);
        }
    }
    jsonError(404, 'Invalid coupon code', 'invalid_coupon');
}

// 3. Authenticated User Card Share Email (Protected from Public Relay Abuse)
if ($action === 'send_card_email') {
    requireHttpMethod(['POST']);
    $user = requireFirebaseUser($pdo);
    $body = readJsonBody(16384);

    $toEmail = filter_var(stripHeaderInjection((string)($body['to_email'] ?? '')), FILTER_VALIDATE_EMAIL);
    $toName = sanitizeStringInput($body['to_name'] ?? 'Someone Special', 80);
    $fromName = sanitizeStringInput($body['from_name'] ?? $user['name'], 80);
    $cardUrl = trim((string)($body['card_url'] ?? ''));

    if (!$toEmail || !isAllowedCardUrl($cardUrl)) {
        jsonError(400, 'Valid recipient email and SmoochPage card URL are required', 'invalid_email_request');
    }

    enforceEmailRateLimit($pdo, $user['id'], 10);

    $res = sendCardShareEmail($pdo, $user, (string)$toEmail, $toName, $fromName, $cardUrl);
    if (!$res['ok']) {
        jsonError(502, $res['error'] ?? 'Email could not be delivered', 'smtp_failed');
    }
    jsonSuccess(['sent' => true]);
}

// ============================================================================
// 4. Protected Admin Endpoints (Verified Firebase User with MySQL role='admin')
// ============================================================================
$admin = requireAdminUser($pdo);

if ($action === 'stats') {
    requireHttpMethod(['GET']);

    $totalCards = (int)$pdo->query('SELECT COUNT(*) FROM cards WHERE is_active = 1')->fetchColumn();
    $recentCards = $pdo->query(
        'SELECT id, template_key AS k, to_name AS t, from_name AS f, created_at AS mtime
         FROM cards WHERE is_active = 1 ORDER BY created_at DESC LIMIT 25'
    )->fetchAll();

    $totalOrders = (int)$pdo->query('SELECT COUNT(*) FROM orders')->fetchColumn();
    $paidOrders = (int)$pdo->query("SELECT COUNT(*) FROM orders WHERE status = 'paid'")->fetchColumn();
    $revenuePaise = (int)$pdo->query("SELECT COALESCE(SUM(amount_paise), 0) FROM orders WHERE status = 'paid'")->fetchColumn();
    $recentOrders = $pdo->query(
        'SELECT order_id, payment_id, user_email, plan, amount_paise AS amount, status, created_at
         FROM orders ORDER BY created_at DESC LIMIT 25'
    )->fetchAll();

    $templates = $pdo->query(
        'SELECT slug, template_key, title, category, price_inr, is_pro, is_active, sort_order FROM templates ORDER BY sort_order ASC, created_at DESC LIMIT 100'
    )->fetchAll();

    $subscriptionPlans = [];
    try {
        $subscriptionPlans = $pdo->query(
            'SELECT plan_code, name, price_inr, billing_interval, discount_percent, monthly_redemption_limit, monthly_discount_cap_inr, is_active, sort_order FROM subscription_plans ORDER BY sort_order ASC'
        )->fetchAll();
    } catch (Throwable $e) {
        $subscriptionPlans = [];
    }

    $reconciliations = [];
    try {
        $reconciliations = $pdo->query(
            'SELECT id, order_id, payment_id, user_id, amount_paise, currency, reason, status, refund_reference, provider_refund_id, refunded_amount_paise, attempt_count, last_error, created_at, updated_at, resolved_at
             FROM payment_reconciliations
             ORDER BY updated_at DESC
             LIMIT 50'
        )->fetchAll();
    } catch (Throwable $e) {
        $reconciliations = [];
    }

    $coupons = $pdo->query(
        'SELECT code, discount_type, discount_value, min_order_inr, max_uses, used_count, expires_at, is_active FROM coupons ORDER BY created_at DESC LIMIT 100'
    )->fetchAll();

    $feedbacks = $pdo->query(
        'SELECT id, user_email, score, heard_from, created_at FROM feedbacks ORDER BY created_at DESC LIMIT 50'
    )->fetchAll();

    $emailLogs = $pdo->query(
        'SELECT id, recipient_email, subject, template_type, status, error_message, created_at FROM email_logs ORDER BY created_at DESC LIMIT 30'
    )->fetchAll();

    $auditLogs = $pdo->query(
        'SELECT id, admin_user_id, action, target_type, target_id, ip_address, created_at FROM admin_audit_logs ORDER BY created_at DESC LIMIT 30'
    )->fetchAll();

    jsonSuccess([
        'total_cards' => $totalCards,
        'total_orders' => $totalOrders,
        'paid_orders' => $paidOrders,
        'revenue_inr' => round($revenuePaise / 100, 2),
        'recent_cards' => $recentCards,
        'recent_orders' => $recentOrders,
        'templates' => $templates,
        'subscription_plans' => $subscriptionPlans,
        'reconciliations' => $reconciliations,
        'coupons' => $coupons,
        'feedbacks' => $feedbacks,
        'email_logs' => $emailLogs,
        'audit_logs' => $auditLogs,
        'settings' => $settings,
        'admin_user' => [
            'id' => $admin['id'],
            'name' => $admin['name'],
            'email' => $admin['email'],
        ],
        'db_connected' => true,
    ]);
}

if ($action === 'save_settings') {
    requireHttpMethod(['POST']);
    $body = readJsonBody(65536);

    $couponsExplicitlyProvided = is_array($body['coupons'] ?? null);
    $rawCouponsInput = $couponsExplicitlyProvided ? $body['coupons'] : $settings['coupons'];
    $now = time();

    $pdo->beginTransaction();
    try {
        $syncResult = syncCouponsFromSettings(
            $pdo,
            $rawCouponsInput,
            $couponsExplicitlyProvided,
            is_array($settings['coupons'] ?? null) ? $settings['coupons'] : []
        );
        $syncedCoupons = $syncResult['coupons'];

        $updated = [
            'announcement' => sanitizeStringInput($body['announcement'] ?? '', 240),
            'maintenance_mode' => (bool)($body['maintenance_mode'] ?? false),
            'pro_price_inr' => max(1, min(100000, (int)($body['pro_price_inr'] ?? 49))),
            'bundle_price_inr' => max(1, min(100000, (int)($body['bundle_price_inr'] ?? 149))),
            'lifetime_price_inr' => max(1, min(100000, (int)($body['lifetime_price_inr'] ?? 299))),
            'support_email' => filter_var(trim((string)($body['support_email'] ?? '')), FILTER_VALIDATE_EMAIL) ?: 'support@smoochpage.store',
            'meta_pixel_id' => preg_replace('/[^0-9]/', '', trim((string)($body['meta_pixel_id'] ?? ''))),
            'ga4_id' => preg_replace('/[^A-Za-z0-9-]/', '', trim((string)($body['ga4_id'] ?? ''))),
            'clarity_id' => preg_replace('/[^A-Za-z0-9]/', '', trim((string)($body['clarity_id'] ?? ''))),
            'coupons' => $syncedCoupons,
            'allow_coupon_subscription_stacking' => array_key_exists('allow_coupon_subscription_stacking', $body)
                ? (bool)$body['allow_coupon_subscription_stacking']
                : (bool)($settings['allow_coupon_subscription_stacking'] ?? false),
        ];

        $jsonPayload = json_encode($updated, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);

        $pdo->prepare(
            "INSERT INTO site_settings (setting_key, setting_value, updated_at)
             VALUES ('config', ?, ?)
             ON DUPLICATE KEY UPDATE setting_value = VALUES(setting_value), updated_at = VALUES(updated_at)"
        )->execute([$jsonPayload, $now]);

        $pdo->commit();
    } catch (Throwable $e) {
        if ($pdo->inTransaction()) {
            $pdo->rollBack();
        }
        throw $e;
    }

    recordAdminAuditLog($pdo, $admin['id'], 'save_settings', 'site_settings', 'config', [
        'maintenance_mode' => $updated['maintenance_mode'],
        'pro_price_inr' => $updated['pro_price_inr'],
        'coupons_count' => count($syncedCoupons),
        'skipped_inactive_coupons' => $syncResult['skipped_inactive_coupons'],
        'deactivated_omitted_coupons' => $syncResult['deactivated_omitted_coupons'],
    ]);

    jsonSuccess([
        'settings' => $updated,
        'skipped_inactive_coupons' => $syncResult['skipped_inactive_coupons'],
        'deactivated_omitted_coupons' => $syncResult['deactivated_omitted_coupons'],
    ]);
}

if ($action === 'save_template') {
    requireHttpMethod(['POST']);
    $body = readJsonBody(16384);
    $slug = preg_replace('/[^a-z0-9-]/', '', strtolower((string)($body['slug'] ?? '')));
    $rawTplKey = (string)($body['template_key'] ?? '');
    $tplKey = normalizeTemplateKey($rawTplKey);
    $title = sanitizeStringInput($body['title'] ?? '', 120);
    $category = sanitizeStringInput($body['category'] ?? 'couple', 64);
    $priceInr = max(0, min(100000, (int)($body['price_inr'] ?? 49)));
    $isPro = (int)(bool)($body['is_pro'] ?? ($priceInr > 0));
    $isActive = (int)(bool)($body['is_active'] ?? true);
    $sortOrder = (int)($body['sort_order'] ?? 0);

    if ($slug === '' || $tplKey === '' || $title === '') {
        jsonError(400, 'Template slug, key, and title are required', 'invalid_template');
    }
    if (isReservedTemplateKey($rawTplKey) || isReservedTemplateKey($tplKey)) {
        jsonError(400, 'This template key is reserved for a site page. Choose a different key.', 'reserved_template_key');
    }

    $now = time();
    $pdo->prepare(
        'INSERT INTO templates (slug, template_key, title, category, price_inr, is_pro, is_active, sort_order, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
         ON DUPLICATE KEY UPDATE template_key = VALUES(template_key), title = VALUES(title), category = VALUES(category), price_inr = VALUES(price_inr), is_pro = VALUES(is_pro), is_active = VALUES(is_active), sort_order = VALUES(sort_order), updated_at = VALUES(updated_at)'
    )->execute([$slug, $tplKey, $title, $category, $priceInr, $isPro, $isActive, $sortOrder, $now, $now]);

    if (!$isActive) {
        seoPurgeSnapshotWithdrawal($slug);
    }
    recordAdminAuditLog($pdo, $admin['id'], 'save_template', 'template', $slug, ['price_inr' => $priceInr, 'is_active' => $isActive]);
    seoInvalidateCatalogCache(SEO_SITE_ORIGIN . '/templates/' . rawurlencode($slug), getConfig());
    jsonSuccess(['slug' => $slug]);
}

if ($action === 'save_subscription_plan') {
    requireHttpMethod(['POST']);
    $body = readJsonBody(16384);
    $planCode = preg_replace('/[^a-z0-9_]/', '', strtolower((string)($body['plan_code'] ?? '')));
    $name = sanitizeStringInput($body['name'] ?? '', 80);
    $priceInr = max(1, min(100000, (int)($body['price_inr'] ?? 0)));
    $discountPercent = max(1, min(90, (int)($body['discount_percent'] ?? 0)));
    $redemptionLimit = max(1, min(1000, (int)($body['monthly_redemption_limit'] ?? 0)));
    $capRaw = $body['monthly_discount_cap_inr'] ?? null;
    $capInr = ($capRaw === null || $capRaw === '') ? null : max(1, min(500000, (int)$capRaw));
    $isActive = (int)(bool)($body['is_active'] ?? true);
    $sortOrder = (int)($body['sort_order'] ?? 0);

    if ($planCode === '' || $name === '') {
        jsonError(400, 'Plan code and name are required', 'invalid_subscription_plan');
    }

    $now = time();
    $pdo->prepare(
        'INSERT INTO subscription_plans (plan_code, name, price_inr, billing_interval, discount_percent, monthly_redemption_limit, monthly_discount_cap_inr, is_active, sort_order, created_at, updated_at)
         VALUES (?, ?, ?, \'monthly\', ?, ?, ?, ?, ?, ?, ?)
         ON DUPLICATE KEY UPDATE
            name = VALUES(name),
            price_inr = VALUES(price_inr),
            discount_percent = VALUES(discount_percent),
            monthly_redemption_limit = VALUES(monthly_redemption_limit),
            monthly_discount_cap_inr = VALUES(monthly_discount_cap_inr),
            is_active = VALUES(is_active),
            sort_order = VALUES(sort_order),
            updated_at = VALUES(updated_at)'
    )->execute([$planCode, $name, $priceInr, $discountPercent, $redemptionLimit, $capInr, $isActive, $sortOrder, $now, $now]);

    recordAdminAuditLog($pdo, $admin['id'], 'save_subscription_plan', 'subscription_plan', $planCode, [
        'price_inr' => $priceInr,
        'discount_percent' => $discountPercent,
        'monthly_redemption_limit' => $redemptionLimit,
        'monthly_discount_cap_inr' => $capInr,
        'is_active' => $isActive,
    ]);
    jsonSuccess(['plan_code' => $planCode]);
}

if ($action === 'retry_reconciliation') {
    requireHttpMethod(['POST']);
    $body = readJsonBody(8192);
    $recId = sanitizeStringInput($body['id'] ?? $body['order_id'] ?? '', 64);
    if ($recId === '') {
        jsonError(400, 'Reconciliation ID or order ID is required', 'invalid_reconciliation_id');
    }
    $result = executeReconciliationRefund($pdo, $recId);
    recordAdminAuditLog($pdo, $admin['id'], 'retry_reconciliation', 'payment_reconciliation', $recId, [
        'status' => $result['status'] ?? 'unknown',
    ]);
    jsonSuccess($result);
}

if ($action === 'delete_coupon') {
    requireHttpMethod(['POST']);
    $body = readJsonBody(8192);
    $rawCode = (string)($body['code'] ?? '');
    try {
        $result = deactivateCouponAuthoritatively($pdo, $rawCode, $defaultSettings);
    } catch (InvalidArgumentException $e) {
        jsonError(400, $e->getMessage(), 'invalid_coupon');
    }
    recordAdminAuditLog($pdo, $admin['id'], 'deactivate_coupon', 'coupon', $result['code'], [
        'deactivated_rows' => $result['deactivated_rows'],
        'removed_from_config' => $result['removed_from_config'],
    ]);
    jsonSuccess($result);
}

if ($action === 'delete_card') {
    requireHttpMethod(['POST']);
    $body = readJsonBody(8192);
    $id = preg_replace('/[^a-z0-9]/', '', strtolower((string)($body['id'] ?? '')));
    if (preg_match('/^[a-z0-9]{5,16}$/', $id) !== 1) {
        jsonError(400, 'Invalid card ID', 'invalid_card_id');
    }

    $pdo->prepare('UPDATE cards SET is_active = 0, updated_at = ? WHERE id = ?')->execute([time(), $id]);
    recordAdminAuditLog($pdo, $admin['id'], 'deactivate_card', 'card', $id);
    jsonSuccess();
}

if ($action === 'send_email') {
    requireHttpMethod(['POST']);
    $body = readJsonBody(32768);
    $to = filter_var(stripHeaderInjection((string)($body['to'] ?? '')), FILTER_VALIDATE_EMAIL);
    $subject = stripHeaderInjection(sanitizeStringInput($body['subject'] ?? '', 255));
    $message = sanitizeStringInput($body['message'] ?? '', 5000);

    if (!$to || $subject === '' || $message === '') {
        jsonError(400, 'Recipient email, subject, and message are required', 'invalid_email_request');
    }

    $res = sendAdminNotificationEmail($pdo, $admin['id'], (string)$to, $subject, $message);
    recordAdminAuditLog($pdo, $admin['id'], 'send_admin_email', 'email', strtolower((string)$to), [
        'status' => $res['ok'] ? 'sent' : 'failed',
        'log_id' => $res['log_id'] ?? '',
    ]);

    if (!$res['ok']) {
        jsonError(502, $res['error'] ?? 'SMTP delivery failed', 'smtp_failed');
    }
    jsonSuccess(['sent' => true, 'log_id' => $res['log_id'] ?? '']);
}

jsonError(400, 'Unknown admin action', 'unknown_action');
