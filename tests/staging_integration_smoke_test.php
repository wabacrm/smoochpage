<?php
declare(strict_types=1);

require_once dirname(__DIR__) . '/public/api/lib/db.php';
require_once dirname(__DIR__) . '/public/api/lib/admin2.php';
require_once dirname(__DIR__) . '/public/api/lib/email_engine.php';

$passed = 0;
$failed = 0;

function stgAssert(bool $cond, string $label): void {
    global $passed, $failed;
    if ($cond) {
        $passed++;
    } else {
        $failed++;
        fwrite(STDERR, "FAIL: {$label}\n");
    }
}

// 1. Strict Staging Database Guard: MUST refuse u633762037_db or anything != u633762037_test
$blockedProd = false;
try {
    assertStagingDatabaseGuard(['app_env' => 'staging', 'db_name' => 'u633762037_db']);
} catch (RuntimeException $e) {
    $blockedProd = true;
}
stgAssert($blockedProd, 'staging guard blocks production database u633762037_db');

$blockedOther = false;
try {
    assertStagingDatabaseGuard(['app_env' => 'staging', 'db_name' => 'some_other_db']);
} catch (RuntimeException $e) {
    $blockedOther = true;
}
stgAssert($blockedOther, 'staging guard blocks arbitrary non-staging database');

$allowedStaging = true;
try {
    assertStagingDatabaseGuard(['app_env' => 'staging', 'db_name' => 'u633762037_test']);
} catch (Throwable $e) {
    $allowedStaging = false;
}
stgAssert($allowedStaging, 'staging guard allows u633762037_test');

// 2. Dry-run SMTP safeguard + full Admin 2.0 + Email Automation smoke flow
$pdo = new PDO('sqlite::memory:');
$pdo->setAttribute(PDO::ATTR_ERRMODE, PDO::ERRMODE_EXCEPTION);
$pdo->setAttribute(PDO::ATTR_DEFAULT_FETCH_MODE, PDO::FETCH_ASSOC);

$pdo->exec('
    CREATE TABLE users (id TEXT PRIMARY KEY, firebase_uid TEXT, auth_provider TEXT NOT NULL DEFAULT "email", name TEXT NOT NULL, email TEXT NOT NULL, phone TEXT NOT NULL DEFAULT "", password_hash TEXT NOT NULL DEFAULT "", is_pro INTEGER NOT NULL DEFAULT 0, role TEXT NOT NULL DEFAULT "customer", created_at INTEGER NOT NULL, last_login INTEGER NOT NULL);
    CREATE TABLE templates (slug TEXT PRIMARY KEY, template_key TEXT NOT NULL, title TEXT NOT NULL, category TEXT NOT NULL DEFAULT "couple", category_label TEXT NOT NULL DEFAULT "Love Template", tagline TEXT NOT NULL DEFAULT "", price_inr INTEGER NOT NULL DEFAULT 49, mrp_inr INTEGER NOT NULL DEFAULT 0, discount_pct INTEGER NOT NULL DEFAULT 0, rating REAL NOT NULL DEFAULT 4.8, review_count INTEGER NOT NULL DEFAULT 0, likes_count INTEGER NOT NULL DEFAULT 0, badge TEXT, is_dark_special INTEGER NOT NULL DEFAULT 0, coming_soon INTEGER NOT NULL DEFAULT 0, gradient TEXT NOT NULL DEFAULT "", accent TEXT NOT NULL DEFAULT "#E04D6D", emoji TEXT NOT NULL DEFAULT "💌", is_pro INTEGER NOT NULL DEFAULT 1, is_active INTEGER NOT NULL DEFAULT 1, sort_order INTEGER NOT NULL DEFAULT 0, created_at INTEGER NOT NULL, updated_at INTEGER);
    CREATE TABLE coupons (code TEXT PRIMARY KEY, discount_type TEXT NOT NULL DEFAULT "percent", discount_value INTEGER NOT NULL, min_order_inr INTEGER NOT NULL DEFAULT 0, max_uses INTEGER, used_count INTEGER NOT NULL DEFAULT 0, expires_at INTEGER, is_active INTEGER NOT NULL DEFAULT 1, created_at INTEGER NOT NULL);
    CREATE TABLE site_settings (setting_key TEXT PRIMARY KEY, setting_value TEXT NOT NULL, updated_at INTEGER NOT NULL);
    CREATE TABLE reviews (id TEXT PRIMARY KEY, slug TEXT NOT NULL, name TEXT NOT NULL, city TEXT NOT NULL DEFAULT "India", rating INTEGER NOT NULL DEFAULT 5, text TEXT NOT NULL, status TEXT NOT NULL DEFAULT "pending", created_at INTEGER NOT NULL);
    CREATE TABLE feedbacks (id TEXT PRIMARY KEY, user_email TEXT NOT NULL DEFAULT "", score INTEGER, heard_from TEXT NOT NULL DEFAULT "", created_at INTEGER NOT NULL);
    CREATE TABLE orders (order_id TEXT PRIMARY KEY, user_id TEXT, user_email TEXT NOT NULL DEFAULT "", payment_id TEXT, razorpay_signature TEXT, plan TEXT NOT NULL, order_type TEXT NOT NULL DEFAULT "template", template_slug TEXT, original_amount_paise INTEGER, subscription_id TEXT, subscription_plan_code TEXT, subscription_discount_paise INTEGER NOT NULL DEFAULT 0, coupon_code TEXT, discount_paise INTEGER NOT NULL DEFAULT 0, discount_source TEXT NOT NULL DEFAULT "none", amount_paise INTEGER NOT NULL, currency TEXT NOT NULL DEFAULT "INR", receipt TEXT NOT NULL DEFAULT "", status TEXT NOT NULL DEFAULT "created", failure_reason TEXT, created_at INTEGER NOT NULL, paid_at INTEGER);
    CREATE TABLE cards (id TEXT PRIMARY KEY, user_id TEXT, purchase_id TEXT, entitlement_source TEXT, user_email TEXT NOT NULL DEFAULT "", template_key TEXT NOT NULL, to_name TEXT NOT NULL, from_name TEXT NOT NULL, payload_json TEXT NOT NULL, passcode_hash TEXT, opens_count INTEGER NOT NULL DEFAULT 0, visits_count INTEGER NOT NULL DEFAULT 0, responses_count INTEGER NOT NULL DEFAULT 0, is_active INTEGER NOT NULL DEFAULT 1, last_opened_at INTEGER, created_at INTEGER NOT NULL, updated_at INTEGER);
    CREATE TABLE coupon_redemptions (id TEXT PRIMARY KEY, coupon_code TEXT NOT NULL, order_id TEXT NOT NULL, user_id TEXT, discount_paise INTEGER NOT NULL DEFAULT 0, created_at INTEGER NOT NULL);
    CREATE TABLE payment_webhook_logs (id TEXT PRIMARY KEY, event_id TEXT, event_type TEXT NOT NULL, order_id TEXT, payment_id TEXT, signature_valid INTEGER NOT NULL DEFAULT 0, payload_json TEXT NOT NULL, processed_status TEXT NOT NULL DEFAULT "received", created_at INTEGER NOT NULL);
    CREATE TABLE email_logs (id TEXT PRIMARY KEY, user_id TEXT, recipient_email TEXT NOT NULL, subject TEXT NOT NULL, template_type TEXT NOT NULL DEFAULT "transactional", status TEXT NOT NULL DEFAULT "queued", error_message TEXT, created_at INTEGER NOT NULL);
    CREATE TABLE admin_audit_logs (id TEXT PRIMARY KEY, admin_user_id TEXT, action TEXT NOT NULL, target_type TEXT NOT NULL DEFAULT "", target_id TEXT NOT NULL DEFAULT "", details_json TEXT, ip_address TEXT NOT NULL DEFAULT "", created_at INTEGER NOT NULL);
    CREATE TABLE subscription_plans (plan_code TEXT PRIMARY KEY, name TEXT NOT NULL, price_inr INTEGER NOT NULL, billing_interval TEXT NOT NULL DEFAULT "monthly", discount_percent INTEGER NOT NULL, monthly_redemption_limit INTEGER NOT NULL, monthly_discount_cap_inr INTEGER, is_active INTEGER NOT NULL DEFAULT 1, sort_order INTEGER NOT NULL DEFAULT 0, created_at INTEGER NOT NULL, updated_at INTEGER);
    CREATE TABLE template_entitlements (id TEXT PRIMARY KEY, user_id TEXT NOT NULL, template_slug TEXT NOT NULL, template_key TEXT NOT NULL, order_id TEXT, source TEXT NOT NULL DEFAULT "purchase", status TEXT NOT NULL DEFAULT "active", granted_at INTEGER NOT NULL);
    CREATE TABLE subscriptions (id TEXT PRIMARY KEY, user_id TEXT NOT NULL, plan_code TEXT NOT NULL, order_id TEXT NOT NULL, payment_id TEXT, status TEXT NOT NULL DEFAULT "active", discount_percent INTEGER NOT NULL DEFAULT 15, monthly_redemption_limit INTEGER NOT NULL DEFAULT 5, redemptions_used INTEGER NOT NULL DEFAULT 0, monthly_discount_cap_paise INTEGER NOT NULL DEFAULT 0, discount_used_paise INTEGER NOT NULL DEFAULT 0, cycle_start INTEGER NOT NULL, cycle_end INTEGER NOT NULL, cancelled_at INTEGER, created_at INTEGER NOT NULL, updated_at INTEGER NOT NULL);
    CREATE TABLE payment_reconciliations (id TEXT PRIMARY KEY, order_id TEXT NOT NULL, payment_id TEXT NOT NULL, user_id TEXT NOT NULL, amount_paise INTEGER NOT NULL, currency TEXT NOT NULL DEFAULT "INR", reason TEXT NOT NULL, status TEXT NOT NULL DEFAULT "reconciliation_required", refund_reference TEXT NOT NULL, provider_refund_id TEXT, refunded_amount_paise INTEGER, attempt_count INTEGER NOT NULL DEFAULT 0, lease_token TEXT, lease_expires_at INTEGER, last_error TEXT, created_at INTEGER NOT NULL, updated_at INTEGER NOT NULL, resolved_at INTEGER);
    CREATE TABLE email_templates (template_key TEXT PRIMARY KEY, name TEXT NOT NULL, category TEXT NOT NULL, subject TEXT NOT NULL, html_body TEXT NOT NULL, text_body TEXT NOT NULL, variables_json TEXT, is_active INTEGER NOT NULL DEFAULT 1, version INTEGER NOT NULL DEFAULT 1, created_at INTEGER NOT NULL, updated_at INTEGER NOT NULL);
    CREATE TABLE email_automation_rules (id TEXT PRIMARY KEY, rule_key TEXT NOT NULL UNIQUE, name TEXT NOT NULL, event_name TEXT NOT NULL, template_key TEXT NOT NULL, category TEXT NOT NULL, delay_seconds INTEGER NOT NULL DEFAULT 0, max_attempts INTEGER NOT NULL DEFAULT 3, conditions_json TEXT, is_active INTEGER NOT NULL DEFAULT 1, last_executed_at INTEGER, sent_count INTEGER NOT NULL DEFAULT 0, failed_count INTEGER NOT NULL DEFAULT 0, created_at INTEGER NOT NULL, updated_at INTEGER NOT NULL);
    CREATE TABLE email_preferences (user_id TEXT PRIMARY KEY, email TEXT NOT NULL, marketing_enabled INTEGER NOT NULL DEFAULT 0, consent_source TEXT NOT NULL DEFAULT "none", consent_at INTEGER, unsubscribed_at INTEGER, unsubscribe_token_hash TEXT NOT NULL UNIQUE, updated_at INTEGER NOT NULL);
    CREATE TABLE email_suppressions (email TEXT PRIMARY KEY, scope TEXT NOT NULL DEFAULT "marketing", reason TEXT NOT NULL, source TEXT NOT NULL, created_at INTEGER NOT NULL);
    CREATE TABLE email_campaigns (id TEXT PRIMARY KEY, name TEXT NOT NULL, subject TEXT NOT NULL, template_key TEXT NOT NULL, segment TEXT NOT NULL, status TEXT NOT NULL, scheduled_at INTEGER, total_targeted INTEGER NOT NULL DEFAULT 0, sent_count INTEGER NOT NULL DEFAULT 0, failed_count INTEGER NOT NULL DEFAULT 0, suppressed_count INTEGER NOT NULL DEFAULT 0, created_by TEXT, created_at INTEGER NOT NULL, updated_at INTEGER NOT NULL);
    CREATE TABLE email_queue (id TEXT PRIMARY KEY, idempotency_key TEXT NOT NULL UNIQUE, rule_id TEXT, campaign_id TEXT, event_name TEXT NOT NULL, event_id TEXT, user_id TEXT, recipient_email TEXT NOT NULL, template_key TEXT NOT NULL, category TEXT NOT NULL, subject TEXT NOT NULL, payload_json TEXT NOT NULL, status TEXT NOT NULL DEFAULT "pending", attempts INTEGER NOT NULL DEFAULT 0, max_attempts INTEGER NOT NULL DEFAULT 3, scheduled_at INTEGER NOT NULL, next_retry_at INTEGER, last_attempt_at INTEGER, sent_at INTEGER, error_category TEXT, last_error TEXT, worker_token TEXT, lease_expires_at INTEGER, created_at INTEGER NOT NULL, updated_at INTEGER NOT NULL);
');

$now = time();
$pdo->prepare('INSERT INTO users (id, name, email, role, created_at, last_login) VALUES (?, ?, ?, ?, ?, ?)')
    ->execute(['usr_stg_adm', 'Staging Admin', 'admin-stg@example.com', 'admin', $now - 1000, $now]);
$pdo->prepare('INSERT INTO users (id, name, email, role, created_at, last_login) VALUES (?, ?, ?, ?, ?, ?)')
    ->execute(['usr_stg_1', 'Staging User', 'user-stg@example.com', 'customer', $now - 500, $now]);
$pdo->prepare('INSERT INTO templates (slug, template_key, title, price_inr, is_pro, is_active, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)')
    ->execute(['loveflix', 'loveos', 'LoveFlix', 149, 1, 1, $now - 1000]);
$pdo->prepare('INSERT INTO subscription_plans (plan_code, name, price_inr, discount_percent, monthly_redemption_limit, monthly_discount_cap_inr, is_active, sort_order, created_at) VALUES (?, ?, ?, ?, ?, NULL, 1, 1, ?)')
    ->execute(['creator_pro', 'Creator Pro', 249, 20, 20, $now - 1000]);
$pdo->prepare('INSERT INTO orders (order_id, user_id, user_email, plan, order_type, template_slug, amount_paise, status, created_at, paid_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)')
    ->execute(['ord_stg_1', 'usr_stg_1', 'user-stg@example.com', 'loveflix', 'template', 'loveflix', 14900, 'paid', $now - 200, $now - 150]);
$pdo->prepare('INSERT INTO email_templates (template_key, name, category, subject, html_body, text_body, is_active, version, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, 1, 1, ?, ?)')
    ->execute(['welcome_user', 'Welcome', 'transactional', 'Welcome {{customer_name}}', '<p>Hello {{customer_name}}</p>', 'Hello {{customer_name}}', $now, $now]);
$pdo->prepare('INSERT INTO email_automation_rules (id, rule_key, name, event_name, template_key, category, delay_seconds, max_attempts, is_active, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, 0, 3, 1, ?, ?)')
    ->execute(['rule_welcome', 'welcome_on_signup', 'Welcome', 'user.registered', 'welcome_user', 'transactional', $now, $now]);

// Dry-run SMTP call never opens network socket
$dryRes = sendSmtpEmail($pdo, [
    'user_id' => 'usr_stg_1',
    'to' => 'user-stg@example.com',
    'subject' => 'Staging Dry Run',
    'html' => '<p>Test</p>',
    'template_type' => 'staging_smoke',
], ['email_dry_run' => true]);
stgAssert(!empty($dryRes['ok']) && !empty($dryRes['dry_run']), 'sendSmtpEmail honors email_dry_run mode');

$logMsg = $pdo->query("SELECT error_message FROM email_logs WHERE id = '{$dryRes['log_id']}'")->fetchColumn();
stgAssert($logMsg === 'dry_run_mode: no SMTP dispatched', 'dry-run logs non-SMTP marker in email_logs');

// Admin 2.0 API functions smoke check against full staging schema
$dash = admin2GetDashboard($pdo, '30d', $now);
stgAssert($dash['kpis']['total_users'] === 2 && $dash['kpis']['gross_revenue_inr'] === 149.0, 'admin2GetDashboard runs cleanly against staging schema');
$custs = admin2ListCustomers($pdo, ['q' => 'user-stg']);
stgAssert(count($custs['customers']) === 1, 'admin2ListCustomers filters cleanly');
$subs = admin2ListSubscriptions($pdo, []);
stgAssert($subs['plans'][0]['monthly_discount_cap_inr'] === null, 'admin2ListSubscriptions preserves NULL cap');
$csv = admin2BuildExportDataset($pdo, 'orders');
stgAssert(str_contains($csv['csv'], 'ord_stg_1'), 'admin2BuildExportDataset exports orders CSV');

// Email Automation smoke check using dry-run transport
$dispatch = emailEngineDispatchEvent($pdo, 'user.registered', 'usr_stg_1', [
    'user_id' => 'usr_stg_1',
    'email' => 'user-stg@example.com',
    'name' => 'Staging User',
]);
stgAssert($dispatch['queued'] === 1, 'staging smoke queues user.registered event');

$dryTransport = static fn(PDO $p, array $opts): array => sendSmtpEmail($p, $opts, ['email_dry_run' => true]);
$proc = emailEngineProcessQueue($pdo, 10, $dryTransport, $now + 5);
stgAssert($proc['sent'] === 1, 'staging queue processes job via dry-run transport');

echo "Staging integration smoke tests: {$passed} passed, {$failed} failed\n";
exit($failed > 0 ? 1 : 0);
