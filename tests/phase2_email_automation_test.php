<?php
declare(strict_types=1);

require_once dirname(__DIR__) . '/public/api/lib/email_engine.php';

$passed = 0;
$failed = 0;

function assertEq(mixed $actual, mixed $expected, string $label): void {
    global $passed, $failed;
    if ($actual === $expected) {
        $passed++;
    } else {
        $failed++;
        fwrite(STDERR, "FAIL: {$label} (expected " . var_export($expected, true) . ", got " . var_export($actual, true) . ")\n");
    }
}

function assertOk(bool $cond, string $label): void {
    assertEq($cond, true, $label);
}

function createEmailTestDb(): PDO {
    $pdo = new PDO('sqlite::memory:');
    $pdo->setAttribute(PDO::ATTR_ERRMODE, PDO::ERRMODE_EXCEPTION);
    $pdo->setAttribute(PDO::ATTR_DEFAULT_FETCH_MODE, PDO::FETCH_ASSOC);

    $pdo->exec('
        CREATE TABLE users (id TEXT PRIMARY KEY, name TEXT NOT NULL, email TEXT NOT NULL, role TEXT NOT NULL DEFAULT "customer", created_at INTEGER NOT NULL);
        CREATE TABLE orders (order_id TEXT PRIMARY KEY, user_id TEXT, user_email TEXT, plan TEXT, template_slug TEXT, amount_paise INTEGER NOT NULL, status TEXT NOT NULL, created_at INTEGER NOT NULL);
        CREATE TABLE email_logs (id TEXT PRIMARY KEY, user_id TEXT, recipient_email TEXT NOT NULL, subject TEXT NOT NULL, template_type TEXT NOT NULL, status TEXT NOT NULL, error_message TEXT, created_at INTEGER NOT NULL);
        CREATE TABLE admin_audit_logs (id TEXT PRIMARY KEY, admin_user_id TEXT, action TEXT NOT NULL, target_type TEXT, target_id TEXT, details_json TEXT, ip_address TEXT, created_at INTEGER NOT NULL);
        CREATE TABLE subscriptions (id TEXT PRIMARY KEY, user_id TEXT NOT NULL, plan_code TEXT NOT NULL, order_id TEXT NOT NULL, status TEXT NOT NULL, cycle_start INTEGER NOT NULL, cycle_end INTEGER NOT NULL, created_at INTEGER NOT NULL, updated_at INTEGER NOT NULL);
        CREATE TABLE email_templates (template_key TEXT PRIMARY KEY, name TEXT NOT NULL, category TEXT NOT NULL, subject TEXT NOT NULL, html_body TEXT NOT NULL, text_body TEXT NOT NULL, variables_json TEXT, is_active INTEGER NOT NULL DEFAULT 1, version INTEGER NOT NULL DEFAULT 1, created_at INTEGER NOT NULL, updated_at INTEGER NOT NULL);
        CREATE TABLE email_automation_rules (id TEXT PRIMARY KEY, rule_key TEXT NOT NULL UNIQUE, name TEXT NOT NULL, event_name TEXT NOT NULL, template_key TEXT NOT NULL, category TEXT NOT NULL, delay_seconds INTEGER NOT NULL DEFAULT 0, max_attempts INTEGER NOT NULL DEFAULT 3, conditions_json TEXT, is_active INTEGER NOT NULL DEFAULT 1, last_executed_at INTEGER, sent_count INTEGER NOT NULL DEFAULT 0, failed_count INTEGER NOT NULL DEFAULT 0, created_at INTEGER NOT NULL, updated_at INTEGER NOT NULL);
        CREATE TABLE email_preferences (user_id TEXT PRIMARY KEY, email TEXT NOT NULL, marketing_enabled INTEGER NOT NULL DEFAULT 0, consent_source TEXT NOT NULL DEFAULT "none", consent_at INTEGER, unsubscribed_at INTEGER, unsubscribe_token_hash TEXT NOT NULL UNIQUE, updated_at INTEGER NOT NULL);
        CREATE TABLE email_suppressions (email TEXT PRIMARY KEY, scope TEXT NOT NULL DEFAULT "marketing", reason TEXT NOT NULL, source TEXT NOT NULL, created_at INTEGER NOT NULL);
        CREATE TABLE email_campaigns (id TEXT PRIMARY KEY, name TEXT NOT NULL, subject TEXT NOT NULL, template_key TEXT NOT NULL, segment TEXT NOT NULL, status TEXT NOT NULL, scheduled_at INTEGER, total_targeted INTEGER NOT NULL DEFAULT 0, sent_count INTEGER NOT NULL DEFAULT 0, failed_count INTEGER NOT NULL DEFAULT 0, suppressed_count INTEGER NOT NULL DEFAULT 0, created_by TEXT, created_at INTEGER NOT NULL, updated_at INTEGER NOT NULL);
        CREATE TABLE email_queue (id TEXT PRIMARY KEY, idempotency_key TEXT NOT NULL UNIQUE, rule_id TEXT, campaign_id TEXT, event_name TEXT NOT NULL, event_id TEXT, user_id TEXT, recipient_email TEXT NOT NULL, template_key TEXT NOT NULL, category TEXT NOT NULL, subject TEXT NOT NULL, payload_json TEXT NOT NULL, status TEXT NOT NULL DEFAULT "pending", attempts INTEGER NOT NULL DEFAULT 0, max_attempts INTEGER NOT NULL DEFAULT 3, scheduled_at INTEGER NOT NULL, next_retry_at INTEGER, last_attempt_at INTEGER, sent_at INTEGER, error_category TEXT, last_error TEXT, worker_token TEXT, lease_expires_at INTEGER, created_at INTEGER NOT NULL, updated_at INTEGER NOT NULL);
    ');

    $now = time();
    $tpls = [
        ['welcome_user', 'Welcome', 'transactional', 'Welcome {{customer_name}}', '<p>Hi {{customer_name}}</p>', 'Hi {{customer_name}}'],
        ['card_published', 'Card Published', 'transactional', 'Card {{card_title}} live', '<p>Link: {{card_url}}</p>', 'Link: {{card_url}}'],
        ['payment_succeeded', 'Payment Confirmed', 'transactional', 'Paid {{order_id}}', '<p>Paid {{order_amount}}</p>', 'Paid {{order_amount}}'],
        ['payment_failed', 'Payment Failed', 'transactional', 'Failed {{order_id}}', '<p>Failed {{order_id}}</p>', 'Failed {{order_id}}'],
        ['subscription_activated', 'Sub Active', 'transactional', 'Sub {{subscription_plan}}', '<p>Active</p>', 'Active'],
        ['subscription_expiring', 'Sub Expiring', 'transactional', 'Expiring {{subscription_plan}}', '<p>Expiring {{expiry_date}}</p>', 'Expiring'],
        ['subscription_expired', 'Sub Expired', 'transactional', 'Expired {{subscription_plan}}', '<p>Expired {{expiry_date}}</p>', 'Expired'],
        ['refund_completed', 'Refunded', 'transactional', 'Refund {{order_id}}', '<p>Refund {{order_amount}}</p>', 'Refund {{order_amount}}'],
        ['abandoned_cart_1h', 'Cart Reminder', 'marketing', 'Complete {{template_name}}', '<p>Finish {{order_id}}</p>', 'Finish {{order_id}}'],
    ];
    foreach ($tpls as $t) {
        $pdo->prepare('INSERT INTO email_templates (template_key, name, category, subject, html_body, text_body, is_active, version, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, 1, 1, ?, ?)')
            ->execute([$t[0], $t[1], $t[2], $t[3], $t[4], $t[5], $now, $now]);
    }

    $rules = [
        ['rule_welcome', 'welcome_on_signup', 'Welcome', 'user.registered', 'welcome_user', 'transactional', 0, 3],
        ['rule_card', 'card_published_notice', 'Card Pub', 'card.published', 'card_published', 'transactional', 0, 3],
        ['rule_pay_ok', 'payment_confirmed', 'Pay OK', 'payment.succeeded', 'payment_succeeded', 'transactional', 0, 3],
        ['rule_pay_fail', 'payment_failed_notice', 'Pay Fail', 'payment.failed', 'payment_failed', 'transactional', 0, 3],
        ['rule_sub', 'subscription_welcome', 'Sub', 'subscription.activated', 'subscription_activated', 'transactional', 0, 3],
        ['rule_sub_exp3d', 'subscription_expiring_3d', 'Sub Expiring', 'subscription.expiring', 'subscription_expiring', 'transactional', 0, 3],
        ['rule_sub_expd', 'subscription_expired_notice', 'Sub Expired', 'subscription.expired', 'subscription_expired', 'transactional', 0, 3],
        ['rule_refund', 'refund_confirmed', 'Refund', 'refund.completed', 'refund_completed', 'transactional', 0, 3],
        ['rule_cart', 'abandoned_cart_1h', 'Cart 1h', 'cart.abandoned', 'abandoned_cart_1h', 'marketing', 3600, 2],
    ];
    foreach ($rules as $r) {
        $pdo->prepare('INSERT INTO email_automation_rules (id, rule_key, name, event_name, template_key, category, delay_seconds, max_attempts, is_active, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 1, ?, ?)')
            ->execute([$r[0], $r[1], $r[2], $r[3], $r[4], $r[5], $r[6], $r[7], $now, $now]);
    }

    return $pdo;
}

// 1. Static security gates
$emailAdminSrc = file_get_contents(dirname(__DIR__) . '/public/api/email-admin.php');
$cronSrc = file_get_contents(dirname(__DIR__) . '/public/cron/process-email-queue.php');
assertOk(is_string($emailAdminSrc) && str_contains($emailAdminSrc, '$admin = requireAdminUser($pdo);'), 'email-admin.php enforces requireAdminUser($pdo)');
assertOk(is_string($cronSrc) && str_contains($cronSrc, 'hash_equals($expectedSecret, $providedSecret)'), 'cron worker verifies secret with hash_equals');

// 2. Safe template rendering (XSS + header injection protection)
$rendered = emailEngineRenderTemplate("Hello {{customer_name}}\r\nBcc: evil@x.com", '<p>{{customer_name}}</p>', '', [
    'customer_name' => '<script>alert(1)</script>',
]);
assertOk(!str_contains($rendered['subject'], "\r") && !str_contains($rendered['subject'], "\n"), 'subject strips CRLF header injection');
assertOk(str_contains($rendered['html'], '&lt;script&gt;alert(1)&lt;/script&gt;'), 'HTML body escapes template variables');

$pdo = createEmailTestDb();
$now = time();
$pdo->prepare('INSERT INTO users (id, name, email, role, created_at) VALUES (?, ?, ?, ?, ?)')->execute(['usr_1', 'Meera', 'meera@example.com', 'customer', $now]);

// 3. Registration defaults marketing_enabled = 0 and queues transactional welcome email
emailEngineEnsurePreferences($pdo, 'usr_1', 'meera@example.com');
$prefRow = $pdo->query("SELECT marketing_enabled FROM email_preferences WHERE user_id = 'usr_1'")->fetch();
assertEq((int)$prefRow['marketing_enabled'], 0, 'new user defaults to marketing_enabled=0');

$regRes = emailEngineDispatchEvent($pdo, 'user.registered', 'usr_1', ['user_id' => 'usr_1', 'email' => 'meera@example.com', 'name' => 'Meera']);
assertEq($regRes['queued'], 1, 'registration queues welcome email');

// 4. Card publishing queues transactional confirmation without passcode
$cardRes = emailEngineDispatchEvent($pdo, 'card.published', 'card_123', [
    'user_id' => 'usr_1',
    'email' => 'meera@example.com',
    'name' => 'Meera',
    'vars' => ['card_title' => 'For Aarav', 'card_url' => 'https://smoochpage.store/c/card_123'],
]);
assertEq($cardRes['queued'], 1, 'card.published queues confirmation');

// 5. Idempotency: duplicate payment.succeeded does NOT queue twice
$pay1 = emailEngineDispatchEvent($pdo, 'payment.succeeded', 'order_101', ['user_id' => 'usr_1', 'email' => 'meera@example.com', 'name' => 'Meera', 'vars' => ['order_id' => 'order_101', 'order_amount' => '₹149.00']]);
$pay2 = emailEngineDispatchEvent($pdo, 'payment.succeeded', 'order_101', ['user_id' => 'usr_1', 'email' => 'meera@example.com', 'name' => 'Meera', 'vars' => ['order_id' => 'order_101', 'order_amount' => '₹149.00']]);
assertEq($pay1['queued'], 1, 'first payment.succeeded queues email');
assertEq($pay2['queued'], 0, 'duplicate payment.succeeded webhook does not duplicate email');

// 6. Transactional emails still deliver even when marketing_enabled = 0; marketing emails are suppressed
$cartSuppressed = emailEngineEnqueue($pdo, [
    'idempotency_key' => 'cart_sup_1',
    'event_name' => 'cart.abandoned',
    'event_id' => 'order_unopted',
    'user_id' => 'usr_1',
    'recipient_email' => 'meera@example.com',
    'template_key' => 'abandoned_cart_1h',
    'category' => 'marketing',
    'subject' => 'Finish checkout',
]);
assertEq($cartSuppressed['status'], 'suppressed', 'marketing cart reminder suppressed when user has not opted in');

// 7. Controlled transport test: transactional jobs send cleanly, and failed SMTP retries without breaking DB
$sentEmails = [];
$okTransport = static function (PDO $p, array $opts) use (&$sentEmails): array {
    $sentEmails[] = $opts;
    return ['ok' => true, 'log_id' => 'eml_mock'];
};
$procStats = emailEngineProcessQueue($pdo, 20, $okTransport, time() + 10);
assertEq($procStats['sent'], 3, 'worker sent welcome, card.published, and payment.succeeded');

// 8. Retry + max_attempts failure handling
$failTransport = static function (PDO $p, array $opts): array {
    return ['ok' => false, 'error' => 'Simulated SMTP timeout'];
};
emailEngineDispatchEvent($pdo, 'refund.completed', 'order_rf1', ['user_id' => 'usr_1', 'email' => 'meera@example.com', 'name' => 'Meera', 'vars' => ['order_id' => 'order_rf1', 'order_amount' => '₹49.00']]);
$r1 = emailEngineProcessQueue($pdo, 10, $failTransport, time() + 10);
assertEq($r1['retried'], 1, 'first transient SMTP failure schedules retry');
$r2 = emailEngineProcessQueue($pdo, 10, $failTransport, time() + 120);
assertEq($r2['retried'], 1, 'second transient failure schedules retry');
$r3 = emailEngineProcessQueue($pdo, 10, $failTransport, time() + 500);
assertEq($r3['failed'], 1, 'third failure marks job failed at max_attempts');

// 9. Opt-in + Abandoned cart cancellation on conversion + One-click unsubscribe
emailEngineSetMarketingConsent($pdo, 'usr_1', 'meera@example.com', true, 'checkout_opt_in');
$pdo->prepare('INSERT INTO orders (order_id, user_id, user_email, plan, amount_paise, status, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)')->execute(['order_conv', 'usr_1', 'meera@example.com', 'loveflix', 14900, 'created', $now]);
$cartRes = emailEngineDispatchEvent($pdo, 'cart.abandoned', 'order_conv', ['user_id' => 'usr_1', 'email' => 'meera@example.com', 'order_id' => 'order_conv', 'vars' => ['order_id' => 'order_conv', 'template_name' => 'LoveFlix']]);
assertEq($cartRes['queued'], 1, 'opted-in user gets scheduled abandoned cart reminder');

$cancelledCount = emailEngineCancelAbandonedCart($pdo, 'order_conv');
assertEq($cancelledCount, 1, 'abandoned cart reminder cancelled upon order conversion');

// 10. One-click unsubscribe token blocks future marketing emails while leaving transactional allowed
$prefInfo = emailEngineEnsurePreferences($pdo, 'usr_1', 'meera@example.com', true);
assertOk(!empty($prefInfo['raw_token']), 'unsubscribe token generated');
$unsubOk = emailEngineHandleUnsubscribeToken($pdo, (string)$prefInfo['raw_token']);
assertOk($unsubOk, 'one-click unsubscribe token accepted');
assertEq(emailEngineCanSend($pdo, 'meera@example.com', 'marketing', 'usr_1')['allowed'], false, 'unsubscribed user blocked from marketing');
assertEq(emailEngineCanSend($pdo, 'meera@example.com', 'transactional', 'usr_1')['allowed'], true, 'unsubscribed user still receives transactional emails');

// 11. GET on email-unsubscribe.php never mutates state; mailer supports List-Unsubscribe-Post
$unsubSrc = file_get_contents(dirname(__DIR__) . '/public/api/email-unsubscribe.php');
$mailerSrc = file_get_contents(dirname(__DIR__) . '/public/api/lib/mailer.php');
assertOk(is_string($unsubSrc) && str_contains($unsubSrc, "if (\$method === 'POST')"), 'unsubscribe endpoint only mutates on POST');
assertOk(is_string($mailerSrc) && str_contains($mailerSrc, 'List-Unsubscribe-Post'), 'mailer sets RFC 8058 List-Unsubscribe-Post header');

// 12. Abandoned cart cross-order conversion + 24h dedup + stale expiry
emailEngineSetMarketingConsent($pdo, 'usr_1', 'meera@example.com', true, 'reopted');
$pdo->prepare('INSERT INTO orders (order_id, user_id, user_email, plan, template_slug, amount_paise, status, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)')
    ->execute(['order_ab_a', 'usr_1', 'meera@example.com', 'loveflix', 'loveflix', 14900, 'created', $now - 4000]);
$abA = emailEngineDispatchEvent($pdo, 'cart.abandoned', 'order_ab_a', ['user_id' => 'usr_1', 'email' => 'meera@example.com', 'order_id' => 'order_ab_a', 'template_slug' => 'loveflix', 'plan' => 'loveflix']);
assertEq($abA['queued'], 1, 'first abandoned cart queued');

// Second checkout for same user within 24h is deduplicated
$abDup = emailEngineDispatchEvent($pdo, 'cart.abandoned', 'order_ab_b', ['user_id' => 'usr_1', 'email' => 'meera@example.com', 'order_id' => 'order_ab_b', 'template_slug' => 'loveflix', 'plan' => 'loveflix']);
assertEq($abDup['queued'], 0, 'duplicate abandoned cart for same user within 24h is suppressed');

// User pays via order_B -> send-time check cancels order_ab_a reminder!
$pdo->prepare('INSERT INTO orders (order_id, user_id, user_email, plan, template_slug, amount_paise, status, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)')
    ->execute(['order_paid_b', 'usr_1', 'meera@example.com', 'loveflix', 'loveflix', 14900, 'paid', $now]);
$abCancel = emailEngineProcessQueue($pdo, 10, $okTransport, time() + 4000);
assertEq($abCancel['cancelled'], 1, 'abandoned cart cancelled at send time when user paid via another order');

// 13. Subscription expiring & expired lifecycle scan
$pdo->prepare('INSERT INTO users (id, name, email, role, created_at) VALUES (?, ?, ?, ?, ?)')->execute(['usr_exp', 'Kiran', 'kiran@example.com', 'customer', $now]);
$pdo->prepare('INSERT INTO subscriptions (id, user_id, plan_code, order_id, status, cycle_start, cycle_end, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)')
    ->execute(['sub_expiring', 'usr_1', 'creator_pro', 'order_paid_b', 'active', $now - 28 * 86400, $now + 2 * 86400, $now - 28 * 86400, $now]);
$pdo->prepare('INSERT INTO subscriptions (id, user_id, plan_code, order_id, status, cycle_start, cycle_end, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)')
    ->execute(['sub_expired', 'usr_exp', 'creator_starter', 'order_paid_b', 'active', $now - 31 * 86400, $now - 60, $now - 31 * 86400, $now]);
$subScan = emailEngineScanSubscriptionLifecycle($pdo, $now);
assertEq($subScan['expiring'], 1, 'subscription expiring within 3 days queues reminder');
assertEq($subScan['expired'], 1, 'expired subscription transitions and queues notice');
$subStatusAfter = $pdo->query("SELECT status FROM subscriptions WHERE id = 'sub_expired'")->fetchColumn();
assertEq($subStatusAfter, 'expired', 'expired subscription row updated to expired');

// 14. Campaign completion tracking & concurrent worker lease safety
$pdo->prepare('INSERT INTO email_campaigns (id, name, subject, template_key, segment, status, total_targeted, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)')
    ->execute(['cmp_1', 'Test Camp', 'Subject', 'abandoned_cart_1h', 'opted_in', 'scheduled', 1, $now, $now]);
emailEngineEnqueue($pdo, [
    'idempotency_key' => 'cmp_1:usr_1',
    'campaign_id' => 'cmp_1',
    'event_name' => 'campaign.marketing',
    'event_id' => 'cmp_1',
    'user_id' => 'usr_1',
    'recipient_email' => 'meera@example.com',
    'template_key' => 'abandoned_cart_1h',
    'category' => 'marketing',
    'subject' => 'Test Camp',
]);
emailEngineProcessQueue($pdo, 20, $okTransport, time() + 10);
$campStatus = $pdo->query("SELECT status FROM email_campaigns WHERE id = 'cmp_1'")->fetchColumn();
assertEq($campStatus, 'sent', 'campaign transitions to sent once all jobs finish');

// 15. Duplicate subscription sweep is idempotent; renewed user is not alerted
$subScan2 = emailEngineScanSubscriptionLifecycle($pdo, $now);
assertEq($subScan2['expiring'], 0, 'duplicate subscription sweep does not re-queue expiring');
assertEq($subScan2['expired'], 0, 'duplicate subscription sweep does not re-queue expired');

$pdo->prepare('INSERT INTO users (id, name, email, role, created_at) VALUES (?, ?, ?, ?, ?)')->execute(['usr_ren', 'Rohan', 'rohan@example.com', 'customer', $now]);
$pdo->prepare('INSERT INTO subscriptions (id, user_id, plan_code, order_id, status, cycle_start, cycle_end, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)')
    ->execute(['sub_old', 'usr_ren', 'creator_pro', 'order_paid_b', 'active', $now - 28 * 86400, $now + 86400, $now - 28 * 86400, $now]);
$pdo->prepare('INSERT INTO subscriptions (id, user_id, plan_code, order_id, status, cycle_start, cycle_end, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)')
    ->execute(['sub_new', 'usr_ren', 'creator_pro', 'order_paid_b', 'active', $now, $now + 30 * 86400, $now, $now]);
$subRenewScan = emailEngineScanSubscriptionLifecycle($pdo, $now);
assertEq($subRenewScan['expiring'], 0, 'renewed user with active future cycle is not sent expiring reminder');

// 16. Concurrent worker lease: active lease is skipped, expired lease is recovered
emailEngineEnqueue($pdo, [
    'idempotency_key' => 'lease_test_1',
    'event_name' => 'user.registered',
    'event_id' => 'lease_1',
    'user_id' => 'usr_ren',
    'recipient_email' => 'rohan@example.com',
    'template_key' => 'welcome_user',
    'category' => 'transactional',
    'subject' => 'Welcome',
]);
$pdo->prepare("UPDATE email_queue SET status = 'processing', worker_token = 'other_worker', lease_expires_at = ? WHERE idempotency_key = 'lease_test_1'")
    ->execute([$now + 60]);
$leaseSkip = emailEngineProcessQueue($pdo, 10, $okTransport, $now);
assertEq($leaseSkip['claimed'], 0, 'active processing lease is not claimed by second worker');

$leaseRecover = emailEngineProcessQueue($pdo, 10, $okTransport, $now + 120);
assertEq($leaseRecover['sent'], 1, 'expired processing lease is recovered and sent');

echo "Phase 2 Email Automation tests: {$passed} passed, {$failed} failed\n";
exit($failed > 0 ? 1 : 0);
