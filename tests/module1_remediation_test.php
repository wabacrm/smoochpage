<?php
declare(strict_types=1);

require_once __DIR__ . '/../public/api/lib/payments.php';
require_once __DIR__ . '/../public/api/lib/catalog.php';

$passed = 0;
$failed = 0;

function rAssert(bool $cond, string $label): void {
    global $passed, $failed;
    if ($cond) {
        $passed++;
        echo "[PASS] {$label}\n";
    } else {
        $failed++;
        echo "[FAIL] {$label}\n";
    }
}

$pdo = new PDO('sqlite::memory:');
$pdo->setAttribute(PDO::ATTR_ERRMODE, PDO::ERRMODE_EXCEPTION);
$pdo->setAttribute(PDO::ATTR_DEFAULT_FETCH_MODE, PDO::FETCH_ASSOC);

$pdo->exec("
CREATE TABLE users (
  id VARCHAR(32) PRIMARY KEY,
  firebase_uid VARCHAR(128) NULL,
  auth_provider VARCHAR(32) NOT NULL DEFAULT 'email',
  name VARCHAR(120) NOT NULL,
  email VARCHAR(190) NOT NULL,
  is_pro INTEGER NOT NULL DEFAULT 0,
  role VARCHAR(20) NOT NULL DEFAULT 'customer',
  created_at INTEGER NOT NULL,
  last_login INTEGER NOT NULL
);
CREATE TABLE templates (
  slug VARCHAR(64) PRIMARY KEY,
  template_key VARCHAR(24) NOT NULL,
  title VARCHAR(120) NOT NULL,
  category VARCHAR(64) NOT NULL DEFAULT 'romance',
  price_inr INTEGER NOT NULL DEFAULT 49,
  is_pro INTEGER NOT NULL DEFAULT 1,
  is_active INTEGER NOT NULL DEFAULT 1,
  sort_order INTEGER NOT NULL DEFAULT 0,
  created_at INTEGER NOT NULL DEFAULT 0,
  updated_at INTEGER NULL
);
CREATE TABLE subscription_plans (
  plan_code VARCHAR(32) PRIMARY KEY,
  name VARCHAR(80) NOT NULL,
  price_inr INTEGER NOT NULL,
  billing_interval VARCHAR(16) NOT NULL DEFAULT 'monthly',
  discount_percent INTEGER NOT NULL,
  monthly_redemption_limit INTEGER NOT NULL,
  monthly_discount_cap_inr INTEGER NULL,
  is_active INTEGER NOT NULL DEFAULT 1,
  sort_order INTEGER NOT NULL DEFAULT 0,
  created_at INTEGER NOT NULL,
  updated_at INTEGER NULL
);
CREATE TABLE coupons (code VARCHAR(32) PRIMARY KEY, discount_type VARCHAR(16) NOT NULL, discount_value INTEGER NOT NULL, min_order_inr INTEGER NOT NULL DEFAULT 0, max_uses INTEGER NULL, used_count INTEGER NOT NULL DEFAULT 0, expires_at INTEGER NULL, is_active INTEGER NOT NULL DEFAULT 1, created_at INTEGER NOT NULL);
CREATE TABLE coupon_redemptions (id VARCHAR(32) PRIMARY KEY, coupon_code VARCHAR(32) NOT NULL, order_id VARCHAR(64) NOT NULL, user_id VARCHAR(32) NULL, discount_paise INTEGER NOT NULL DEFAULT 0, created_at INTEGER NOT NULL);
CREATE TABLE site_settings (setting_key VARCHAR(64) PRIMARY KEY, setting_value TEXT NOT NULL, updated_at INTEGER NOT NULL);
CREATE TABLE orders (
  order_id VARCHAR(64) PRIMARY KEY,
  user_id VARCHAR(32) NULL,
  user_email VARCHAR(190) NOT NULL DEFAULT '',
  payment_id VARCHAR(64) NULL,
  razorpay_signature VARCHAR(128) NULL,
  plan VARCHAR(32) NOT NULL,
  order_type VARCHAR(24) NOT NULL DEFAULT 'legacy_plan',
  template_slug VARCHAR(64) NULL,
  original_amount_paise INTEGER NULL,
  subscription_id VARCHAR(32) NULL,
  subscription_plan_code VARCHAR(32) NULL,
  subscription_discount_paise INTEGER NOT NULL DEFAULT 0,
  coupon_code VARCHAR(32) NULL,
  discount_paise INTEGER NOT NULL DEFAULT 0,
  discount_source VARCHAR(20) NOT NULL DEFAULT 'none',
  amount_paise INTEGER NOT NULL,
  currency VARCHAR(10) NOT NULL DEFAULT 'INR',
  receipt VARCHAR(64) NOT NULL DEFAULT '',
  status VARCHAR(32) NOT NULL DEFAULT 'created',
  failure_reason VARCHAR(255) NULL,
  created_at INTEGER NOT NULL,
  paid_at INTEGER NULL
);
CREATE TABLE purchases (id VARCHAR(32) PRIMARY KEY, user_id VARCHAR(32) NOT NULL, order_id VARCHAR(64) NOT NULL UNIQUE, plan VARCHAR(32) NOT NULL, template_slug VARCHAR(64) NULL, credits_total INTEGER NOT NULL DEFAULT 1, credits_remaining INTEGER NOT NULL DEFAULT 1, status VARCHAR(20) NOT NULL DEFAULT 'active', expires_at INTEGER NULL, created_at INTEGER NOT NULL);
CREATE TABLE template_entitlements (id VARCHAR(32) PRIMARY KEY, user_id VARCHAR(32) NOT NULL, template_slug VARCHAR(64) NOT NULL, template_key VARCHAR(24) NOT NULL, order_id VARCHAR(64) NULL UNIQUE, source VARCHAR(24) NOT NULL DEFAULT 'purchase', status VARCHAR(20) NOT NULL DEFAULT 'active', granted_at INTEGER NOT NULL);
CREATE TABLE subscriptions (
  id VARCHAR(32) PRIMARY KEY,
  user_id VARCHAR(32) NOT NULL,
  plan_code VARCHAR(32) NOT NULL,
  order_id VARCHAR(64) NOT NULL UNIQUE,
  payment_id VARCHAR(64) NULL,
  status VARCHAR(20) NOT NULL DEFAULT 'active',
  discount_percent INTEGER NOT NULL,
  monthly_redemption_limit INTEGER NOT NULL,
  redemptions_used INTEGER NOT NULL DEFAULT 0,
  monthly_discount_cap_paise INTEGER NOT NULL DEFAULT 0,
  discount_used_paise INTEGER NOT NULL DEFAULT 0,
  cycle_start INTEGER NOT NULL,
  cycle_end INTEGER NOT NULL,
  cancelled_at INTEGER NULL,
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
);
CREATE TABLE subscription_discount_reservations (
  order_id VARCHAR(64) PRIMARY KEY,
  subscription_id VARCHAR(32) NOT NULL,
  user_id VARCHAR(32) NOT NULL,
  discount_paise INTEGER NOT NULL,
  status VARCHAR(20) NOT NULL DEFAULT 'reserved',
  expires_at INTEGER NOT NULL,
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
);
CREATE TABLE payment_reconciliations (
  id VARCHAR(32) PRIMARY KEY,
  order_id VARCHAR(64) NOT NULL UNIQUE,
  payment_id VARCHAR(64) NOT NULL UNIQUE,
  user_id VARCHAR(32) NOT NULL,
  amount_paise INTEGER NOT NULL,
  currency VARCHAR(10) NOT NULL DEFAULT 'INR',
  reason VARCHAR(120) NOT NULL,
  status VARCHAR(32) NOT NULL DEFAULT 'reconciliation_required',
  refund_reference VARCHAR(64) NOT NULL UNIQUE,
  provider_refund_id VARCHAR(64) NULL,
  refunded_amount_paise INTEGER NULL,
  attempt_count INTEGER NOT NULL DEFAULT 0,
  lease_token VARCHAR(64) NULL,
  lease_expires_at INTEGER NULL,
  last_error VARCHAR(255) NULL,
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL,
  resolved_at INTEGER NULL
);
CREATE TABLE credit_transactions (id VARCHAR(32) PRIMARY KEY, user_id VARCHAR(32) NOT NULL, purchase_id VARCHAR(32) NULL, order_id VARCHAR(64) NULL, card_id VARCHAR(16) NULL, delta INTEGER NOT NULL, balance_after INTEGER NOT NULL DEFAULT 0, reason VARCHAR(64) NOT NULL, created_at INTEGER NOT NULL);
");

$now = time();
$pdo->prepare("INSERT INTO users (id, name, email, is_pro, role, created_at, last_login) VALUES ('usr_a', 'Alice', 'alice@example.com', 0, 'customer', ?, ?)")->execute([$now, $now]);
foreach (getCanonicalTemplateCatalogDefaults() as $tpl) {
    $pdo->prepare("INSERT INTO templates (slug, template_key, title, category, price_inr, is_pro, is_active, sort_order, created_at) VALUES (?, ?, ?, ?, ?, ?, 1, ?, ?)")
        ->execute([$tpl['slug'], $tpl['template_key'], $tpl['title'], $tpl['category'], $tpl['price_inr'], $tpl['is_pro'] ? 1 : 0, $tpl['sort_order'], $now]);
}
$pdo->exec("
INSERT INTO subscription_plans (plan_code, name, price_inr, billing_interval, discount_percent, monthly_redemption_limit, monthly_discount_cap_inr, is_active, sort_order, created_at) VALUES
('creator_starter', 'Creator Starter', 99, 'monthly', 15, 5, 100, 1, 1, {$now});
");

// =========================================================================
// TASK 1 TESTS — Captured Payment Financial Reconciliation & Refund Recovery
// =========================================================================
$pdo->prepare("INSERT INTO orders (order_id, user_id, user_email, plan, order_type, amount_paise, currency, status, created_at) VALUES ('ord_sub_a', 'usr_a', 'alice@example.com', 'creator_starter', 'subscription', 9900, 'INR', 'created', ?)")->execute([$now]);
fulfillPaidOrder($pdo, 'ord_sub_a', 'pay_sub_a', null, 9900, 'INR', 'usr_a');
$sub = getActiveSubscription($pdo, 'usr_a');

// Force quota exhausted while a late captured order arrives
$pdo->exec("UPDATE subscriptions SET redemptions_used = 5 WHERE id = '{$sub['id']}'");
$pdo->prepare("INSERT INTO orders (order_id, user_id, user_email, plan, order_type, template_slug, original_amount_paise, subscription_id, subscription_plan_code, subscription_discount_paise, discount_paise, discount_source, amount_paise, currency, status, created_at) VALUES ('ord_late_cap', 'usr_a', 'alice@example.com', 'template', 'template', 'loveflix', 14900, ?, 'creator_starter', 2235, 2235, 'subscription', 12665, 'INR', 'created', ?)")->execute([$sub['id'], $now]);
$pdo->prepare("INSERT INTO subscription_discount_reservations (order_id, subscription_id, user_id, discount_paise, status, expires_at, created_at, updated_at) VALUES ('ord_late_cap', ?, 'usr_a', 2235, 'reserved', ?, ?, ?)")->execute([$sub['id'], $now - 10, $now - 100, $now - 100]);

$caughtConflict = false;
try {
    fulfillPaidOrder($pdo, 'ord_late_cap', 'pay_late_cap', null, 12665, 'INR', 'usr_a');
} catch (PaymentException $e) {
    $caughtConflict = $e->errorCode === 'discount_reservation_invalid';
}
$ordRow = $pdo->query("SELECT status, payment_id FROM orders WHERE order_id = 'ord_late_cap'")->fetch();
$recRow = $pdo->query("SELECT * FROM payment_reconciliations WHERE order_id = 'ord_late_cap'")->fetch();
rAssert($caughtConflict && $ordRow['status'] === 'reconciliation_required' && $ordRow['payment_id'] === 'pay_late_cap', 'Captured payment on exhausted reservation moves order to reconciliation_required with payment_id preserved');
rAssert($recRow && $recRow['status'] === 'refund_pending' && (int)$recRow['amount_paise'] === 12665 && str_starts_with($recRow['refund_reference'], 'rec_rf_'), 'Durable payment_reconciliations row persisted before refund call');

// Duplicate captured webhook replay on reconciliation_required order stays idempotent
$dupWebhookRes = fulfillPaidOrder($pdo, 'ord_late_cap', 'pay_late_cap', null, 12665, 'INR', 'usr_a');
rAssert(!empty($dupWebhookRes['reconciliation_required']), 'Duplicate captured-payment webhook on reconciliation_required order is idempotent');

// 1b. Refund API timeout -> recoverable refund_failed state
$timeoutRes = executeReconciliationRefund($pdo, 'ord_late_cap', function () {
    throw new RuntimeException('cURL timeout after 12000ms');
});
$recTimeout = $pdo->query("SELECT status, attempt_count, last_error FROM payment_reconciliations WHERE order_id = 'ord_late_cap'")->fetch();
rAssert($timeoutRes['ok'] === false && $recTimeout['status'] === 'refund_failed' && (int)$recTimeout['attempt_count'] === 1 && str_contains($recTimeout['last_error'], 'timeout'), 'Refund API timeout preserves durable refund_failed state with attempt count');

// 1c. Process interruption after provider created refund -> retry adopts existing refund WITHOUT creating duplicate
$createCalled = 0;
$adoptRes = executeReconciliationRefund($pdo, 'ord_late_cap', function (string $action, array $params) use (&$createCalled, $recRow) {
    if ($action === 'list_refunds') {
        return ['items' => [['id' => 'rfnd_existing_99', 'amount' => 12665, 'status' => 'processed', 'notes' => ['refund_reference' => $recRow['refund_reference']]]]];
    }
    $createCalled++;
    return ['id' => 'rfnd_dup_should_not_happen', 'amount' => 12665, 'status' => 'processed'];
});
$ordAfterAdopt = $pdo->query("SELECT status FROM orders WHERE order_id = 'ord_late_cap'")->fetchColumn();
rAssert($adoptRes['ok'] === true && $adoptRes['adopted_existing'] === true && $createCalled === 0 && $ordAfterAdopt === 'refunded', 'Retry adopts existing provider refund after crash interruption without issuing duplicate refund');

// 1d. Repeated refund call after already refunded never hits provider
$createCalled2 = 0;
$repeatRf = executeReconciliationRefund($pdo, 'ord_late_cap', function () use (&$createCalled2) {
    $createCalled2++;
    return [];
});
rAssert(!empty($repeatRf['already_refunded']) && $createCalled2 === 0, 'Repeated refund execution is idempotent and makes zero provider calls');

// =========================================================================
// TASK 2 TESTS — Strict Fail-Closed Order Persistence (No Silent Fallback)
// =========================================================================
// Legacy DB missing Module 1 columns
$legacyPdo = new PDO('sqlite::memory:');
$legacyPdo->setAttribute(PDO::ATTR_ERRMODE, PDO::ERRMODE_EXCEPTION);
$legacyPdo->exec("CREATE TABLE orders (order_id VARCHAR(64) PRIMARY KEY, user_id VARCHAR(32), user_email VARCHAR(190), plan VARCHAR(32), template_slug VARCHAR(64), coupon_code VARCHAR(32), discount_paise INTEGER DEFAULT 0, amount_paise INTEGER, currency VARCHAR(10), receipt VARCHAR(64), status VARCHAR(20), created_at INTEGER)");

// Non-discounted full-price order succeeds cleanly via missing-column legacy fallback
$fullPricing = [
    'plan' => 'template', 'order_type' => 'template', 'original_amount_paise' => 4900,
    'subscription_id' => null, 'subscription_plan_code' => null, 'subscription_discount_paise' => 0,
    'coupon_code' => null, 'discount_paise' => 0, 'discount_source' => 'none', 'amount_paise' => 4900,
];
persistOrderWithReservation($legacyPdo, 'ord_leg_full', 'usr_a', 'alice@example.com', $fullPricing, 'for-my-princess', 'rcp_1', $now);
rAssert((int)$legacyPdo->query("SELECT COUNT(*) FROM orders WHERE order_id = 'ord_leg_full'")->fetchColumn() === 1, 'Full-price order supports legacy schema missing-column compatibility');

// Discounted order on legacy schema MUST fail closed and NEVER insert unreserved discounted order!
$discPricing = [
    'plan' => 'template', 'order_type' => 'template', 'original_amount_paise' => 14900,
    'subscription_id' => $sub['id'], 'subscription_plan_code' => 'creator_starter', 'subscription_discount_paise' => 2235,
    'coupon_code' => null, 'discount_paise' => 2235, 'discount_source' => 'subscription', 'amount_paise' => 12665,
];
$discBlockedOnLegacy = false;
try {
    persistOrderWithReservation($legacyPdo, 'ord_leg_disc', 'usr_a', 'alice@example.com', $discPricing, 'loveflix', 'rcp_2', $now);
} catch (PaymentException $e) {
    $discBlockedOnLegacy = true;
}
rAssert($discBlockedOnLegacy && (int)$legacyPdo->query("SELECT COUNT(*) FROM orders WHERE order_id = 'ord_leg_disc'")->fetchColumn() === 0, 'Discounted order fails closed on missing-column schema (zero unreserved order persisted)');

// Concurrent quota exhaustion during persistOrderWithReservation rolls back order cleanly
$quotaConflictCaught = false;
try {
    persistOrderWithReservation($pdo, 'ord_fail_conc', 'usr_a', 'alice@example.com', $discPricing, 'loveflix', 'rcp_3', $now);
} catch (PaymentException $e) {
    $quotaConflictCaught = $e->errorCode === 'discount_quota_exhausted';
}
rAssert($quotaConflictCaught && (int)$pdo->query("SELECT COUNT(*) FROM orders WHERE order_id = 'ord_fail_conc'")->fetchColumn() === 0, 'Failed reservation rolls back discounted order transaction cleanly');

// =========================================================================
// TASK 3 TESTS — Authoritative Billing Cycles & Month-End Clamping
// =========================================================================
$jan31NonLeap = strtotime('2025-01-31 14:30:00 UTC');
$cFeb28 = computeAuthoritativeBillingCycle($jan31NonLeap);
rAssert(gmdate('Y-m-d H:i:s', $cFeb28['cycle_end']) === '2025-02-28 14:30:00', '2025-01-31 clamps cleanly to 2025-02-28');

$jan31Leap = strtotime('2024-01-31 09:15:00 UTC');
$cFeb29 = computeAuthoritativeBillingCycle($jan31Leap);
rAssert(gmdate('Y-m-d H:i:s', $cFeb29['cycle_end']) === '2024-02-29 09:15:00', '2024-01-31 (leap year) clamps cleanly to 2024-02-29');

$mar31 = strtotime('2025-03-31 12:00:00 UTC');
$cApr30 = computeAuthoritativeBillingCycle($mar31);
rAssert(gmdate('Y-m-d H:i:s', $cApr30['cycle_end']) === '2025-04-30 12:00:00', '2025-03-31 clamps cleanly to 2025-04-30');

$feb29 = strtotime('2024-02-29 23:59:59 UTC');
$cMar29 = computeAuthoritativeBillingCycle($feb29);
rAssert(gmdate('Y-m-d H:i:s', $cMar29['cycle_end']) === '2024-03-29 23:59:59', '2024-02-29 advances cleanly to 2024-03-29');

// Invalid provider timestamps (end <= start) ignored safely
$cBadProv = computeAuthoritativeBillingCycle($jan31NonLeap, $jan31NonLeap, $jan31NonLeap - 10);
rAssert(gmdate('Y-m-d', $cBadProv['cycle_end']) === '2025-02-28', 'Invalid provider timestamps fall back to safe clamped calendar month');

// Out-of-order older renewal webhook does NOT overwrite newer active subscription cycle
$newerStart = $now + 50000;
$newerEnd = $now + 2600000;
$pdo->prepare("INSERT INTO orders (order_id, user_id, user_email, plan, order_type, amount_paise, currency, status, created_at) VALUES ('ord_sub_new', 'usr_a', 'alice@example.com', 'creator_starter', 'subscription', 9900, 'INR', 'created', ?)")->execute([$now]);
fulfillPaidOrder($pdo, 'ord_sub_new', 'pay_sub_new', null, 9900, 'INR', 'usr_a', $newerStart, $newerEnd);

$olderStart = $now + 1000;
$olderEnd = $now + 2000000;
$pdo->prepare("INSERT INTO orders (order_id, user_id, user_email, plan, order_type, amount_paise, currency, status, created_at) VALUES ('ord_sub_old', 'usr_a', 'alice@example.com', 'creator_starter', 'subscription', 9900, 'INR', 'created', ?)")->execute([$now]);
fulfillPaidOrder($pdo, 'ord_sub_old', 'pay_sub_old', null, 9900, 'INR', 'usr_a', $olderStart, $olderEnd);

$activeAfterOoo = $pdo->query("SELECT order_id, cycle_start FROM subscriptions WHERE user_id = 'usr_a' AND status = 'active'")->fetch();
rAssert($activeAfterOoo && $activeAfterOoo['order_id'] === 'ord_sub_new' && (int)$activeAfterOoo['cycle_start'] === $newerStart, 'Out-of-order older renewal webhook does not overwrite newer active cycle');

// =========================================================================
// TASK 4 TESTS — Refund Execution Lease, Matching & Webhook Sync
// =========================================================================
// 4a. Strict Refund Matching Tests
$recSample = [
    'payment_id' => 'pay_match_1',
    'currency' => 'INR',
    'amount_paise' => 12665,
    'refund_reference' => 'rec_rf_expected123',
];
// Failed & reversed refunds ignored
rAssert(matchExistingReconciliationRefund([
    ['id' => 'rf_fail', 'payment_id' => 'pay_match_1', 'currency' => 'INR', 'amount' => 12665, 'status' => 'failed', 'notes' => ['refund_reference' => 'rec_rf_expected123']],
    ['id' => 'rf_rev', 'payment_id' => 'pay_match_1', 'currency' => 'INR', 'amount' => 12665, 'status' => 'reversed', 'notes' => ['refund_reference' => 'rec_rf_expected123']],
], $recSample) === null, 'Failed and reversed refunds are never adopted');

// Partial untagged refund ignored
rAssert(matchExistingReconciliationRefund([
    ['id' => 'rf_part', 'payment_id' => 'pay_match_1', 'currency' => 'INR', 'amount' => 5000, 'status' => 'processed'],
], $recSample) === null, 'Smaller partial refund is never adopted for a full reconciliation');

// Wrong payment_id / wrong currency / unrelated tag ignored
rAssert(matchExistingReconciliationRefund([
    ['id' => 'rf_wrong_pay', 'payment_id' => 'pay_other', 'currency' => 'INR', 'amount' => 12665, 'status' => 'processed'],
    ['id' => 'rf_wrong_cur', 'payment_id' => 'pay_match_1', 'currency' => 'USD', 'amount' => 12665, 'status' => 'processed'],
    ['id' => 'rf_other_ref', 'payment_id' => 'pay_match_1', 'currency' => 'INR', 'amount' => 12665, 'status' => 'processed', 'receipt' => 'unrelated_ref'],
], $recSample) === null, 'Wrong payment ID, currency, or unrelated receipt refunds are never adopted');

// Untagged full-amount refund accepted cleanly
$untaggedFull = matchExistingReconciliationRefund([
    ['id' => 'rf_part', 'payment_id' => 'pay_match_1', 'currency' => 'INR', 'amount' => 5000, 'status' => 'processed'],
    ['id' => 'rf_full', 'payment_id' => 'pay_match_1', 'currency' => 'INR', 'amount' => 12665, 'status' => 'processed'],
], $recSample);
rAssert($untaggedFull !== null && $untaggedFull['id'] === 'rf_full', 'Full-amount untagged refund adopted cleanly while ignoring partial');

// Exact reference preferred over untagged match
$exactPreferred = matchExistingReconciliationRefund([
    ['id' => 'rf_full', 'payment_id' => 'pay_match_1', 'currency' => 'INR', 'amount' => 12665, 'status' => 'pending'],
    ['id' => 'rf_exact', 'payment_id' => 'pay_match_1', 'currency' => 'INR', 'amount' => 12665, 'status' => 'processed', 'notes' => ['refund_reference' => 'rec_rf_expected123']],
], $recSample);
rAssert($exactPreferred !== null && $exactPreferred['id'] === 'rf_exact', 'Exact refund_reference match preferred over untagged full match');

// 4b. Active Lease Blocks Concurrent Retry + Expired Lease Reclamation + Pending -> Webhook Sync
$pdo->prepare("INSERT INTO orders (order_id, user_id, user_email, plan, order_type, amount_paise, currency, status, payment_id, created_at) VALUES ('ord_lease_1', 'usr_a', 'alice@example.com', 'template', 'template', 14900, 'INR', 'reconciliation_required', 'pay_lease_1', ?)")->execute([$now]);
$pdo->prepare("INSERT INTO payment_reconciliations (id, order_id, payment_id, user_id, amount_paise, currency, reason, status, refund_reference, attempt_count, lease_token, lease_expires_at, created_at, updated_at) VALUES ('rec_lease_1', 'ord_lease_1', 'pay_lease_1', 'usr_a', 14900, 'INR', 'discount_reservation_invalid_quota_exceeded', 'refund_processing', 'rec_rf_lease1', 1, 'tok_active_1', ?, ?, ?)")->execute([$now + 40, $now, $now]);

// Concurrent caller while lease active -> blocked with in_progress=true, ZERO provider calls
$concurrentCalls = 0;
$concRes = executeReconciliationRefund($pdo, 'rec_lease_1', function () use (&$concurrentCalls) {
    $concurrentCalls++;
    return [];
}, $now + 5);
rAssert($concRes['ok'] === false && !empty($concRes['in_progress']) && $concurrentCalls === 0, 'Active execution lease blocks concurrent retry with zero provider calls');

// Expired lease ($now + 50 > $now + 40) reclaimed -> provider returns pending refund
$reclaimRes = executeReconciliationRefund($pdo, 'rec_lease_1', function (string $action) {
    if ($action === 'list_refunds') {
        return ['items' => []];
    }
    return ['id' => 'rfnd_pend_1', 'amount' => 14900, 'currency' => 'INR', 'status' => 'pending'];
}, $now + 50);
$recAfterPend = $pdo->query("SELECT status, provider_refund_id, lease_token FROM payment_reconciliations WHERE id = 'rec_lease_1'")->fetch();
rAssert($reclaimRes['ok'] === true && $recAfterPend['status'] === 'refund_pending' && $recAfterPend['provider_refund_id'] === 'rfnd_pend_1' && $recAfterPend['lease_token'] === null, 'Expired lease reclaimed safely and provider pending refund clears lease');

// Partial refund.processed must NOT close full-refund reconciliation
reconcileRefundedPayment($pdo, 'pay_lease_1', 5000, 'rfnd_part_x', 'INR');
$recStillPend1 = $pdo->query("SELECT status FROM payment_reconciliations WHERE id = 'rec_lease_1'")->fetchColumn();
rAssert($recStillPend1 === 'refund_pending', 'Partial refund.processed does not close full-refund reconciliation');

// Wrong provider refund ID must NOT close reconciliation
reconcileRefundedPayment($pdo, 'pay_lease_1', 14900, 'rfnd_mismatch', 'INR');
$recStillPend2 = $pdo->query("SELECT status FROM payment_reconciliations WHERE id = 'rec_lease_1'")->fetchColumn();
rAssert($recStillPend2 === 'refund_pending', 'Mismatched provider refund_id does not close reconciliation');

// Correct full refund.processed transitions refund_pending -> refunded + orders.status = refunded
reconcileRefundedPayment($pdo, 'pay_lease_1', 14900, 'rfnd_pend_1', 'INR');
reconcileRefundedPayment($pdo, 'pay_lease_1', 14900, 'rfnd_pend_1', 'INR'); // duplicate idempotent
$recFinal = $pdo->query("SELECT status, refunded_amount_paise, resolved_at FROM payment_reconciliations WHERE id = 'rec_lease_1'")->fetch();
$ordFinal = $pdo->query("SELECT status FROM orders WHERE order_id = 'ord_lease_1'")->fetchColumn();
rAssert($recFinal['status'] === 'refunded' && (int)$recFinal['refunded_amount_paise'] === 14900 && $recFinal['resolved_at'] !== null && $ordFinal === 'refunded', 'Correct refund.processed closes pending reconciliation and order idempotently');

echo "\nSummary: {$passed} passed, {$failed} failed\n";
exit($failed > 0 ? 1 : 0);
