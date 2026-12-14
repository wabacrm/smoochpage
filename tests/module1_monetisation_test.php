<?php
declare(strict_types=1);

require_once __DIR__ . '/../public/api/lib/payments.php';
require_once __DIR__ . '/../public/api/lib/catalog.php';

$passed = 0;
$failed = 0;

function mAssert(bool $cond, string $label): void {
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
CREATE TABLE coupons (
  code VARCHAR(32) PRIMARY KEY,
  discount_type VARCHAR(16) NOT NULL,
  discount_value INTEGER NOT NULL,
  min_order_inr INTEGER NOT NULL DEFAULT 0,
  max_uses INTEGER NULL,
  used_count INTEGER NOT NULL DEFAULT 0,
  expires_at INTEGER NULL,
  is_active INTEGER NOT NULL DEFAULT 1,
  created_at INTEGER NOT NULL
);
CREATE TABLE coupon_redemptions (
  id VARCHAR(32) PRIMARY KEY,
  coupon_code VARCHAR(32) NOT NULL,
  order_id VARCHAR(64) NOT NULL,
  user_id VARCHAR(32) NULL,
  discount_paise INTEGER NOT NULL DEFAULT 0,
  created_at INTEGER NOT NULL
);
CREATE TABLE site_settings (
  setting_key VARCHAR(64) PRIMARY KEY,
  setting_value TEXT NOT NULL,
  updated_at INTEGER NOT NULL
);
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
  status VARCHAR(20) NOT NULL DEFAULT 'created',
  failure_reason VARCHAR(255) NULL,
  created_at INTEGER NOT NULL,
  paid_at INTEGER NULL
);
CREATE TABLE purchases (
  id VARCHAR(32) PRIMARY KEY,
  user_id VARCHAR(32) NOT NULL,
  order_id VARCHAR(64) NOT NULL UNIQUE,
  plan VARCHAR(32) NOT NULL,
  template_slug VARCHAR(64) NULL,
  credits_total INTEGER NOT NULL DEFAULT 1,
  credits_remaining INTEGER NOT NULL DEFAULT 1,
  status VARCHAR(20) NOT NULL DEFAULT 'active',
  expires_at INTEGER NULL,
  created_at INTEGER NOT NULL
);
CREATE TABLE template_entitlements (
  id VARCHAR(32) PRIMARY KEY,
  user_id VARCHAR(32) NOT NULL,
  template_slug VARCHAR(64) NOT NULL,
  template_key VARCHAR(24) NOT NULL,
  order_id VARCHAR(64) NULL UNIQUE,
  source VARCHAR(24) NOT NULL DEFAULT 'purchase',
  status VARCHAR(20) NOT NULL DEFAULT 'active',
  granted_at INTEGER NOT NULL
);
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
CREATE TABLE cards (
  id VARCHAR(16) PRIMARY KEY,
  user_id VARCHAR(32) NULL,
  purchase_id VARCHAR(32) NULL,
  entitlement_source VARCHAR(32) NULL,
  user_email VARCHAR(190) NOT NULL DEFAULT '',
  template_key VARCHAR(24) NOT NULL,
  to_name VARCHAR(80) NOT NULL,
  from_name VARCHAR(80) NOT NULL,
  payload_json TEXT NOT NULL,
  passcode_hash VARCHAR(255) NULL,
  is_active INTEGER NOT NULL DEFAULT 1,
  created_at INTEGER NOT NULL,
  updated_at INTEGER NULL
);
CREATE TABLE credit_transactions (
  id VARCHAR(32) PRIMARY KEY,
  user_id VARCHAR(32) NOT NULL,
  purchase_id VARCHAR(32) NULL,
  order_id VARCHAR(64) NULL,
  card_id VARCHAR(16) NULL,
  delta INTEGER NOT NULL,
  balance_after INTEGER NOT NULL DEFAULT 0,
  reason VARCHAR(64) NOT NULL,
  created_at INTEGER NOT NULL
);
");

$now = time();
$pdo->prepare("INSERT INTO users (id, name, email, is_pro, role, created_at, last_login) VALUES ('usr_alice', 'Alice', 'alice@example.com', 0, 'customer', ?, ?)")->execute([$now, $now]);
$pdo->prepare("INSERT INTO users (id, name, email, is_pro, role, created_at, last_login) VALUES ('usr_bob', 'Bob', 'bob@example.com', 0, 'customer', ?, ?)")->execute([$now, $now]);

foreach (getCanonicalTemplateCatalogDefaults() as $tpl) {
    $pdo->prepare("INSERT INTO templates (slug, template_key, title, category, price_inr, is_pro, is_active, sort_order, created_at) VALUES (?, ?, ?, ?, ?, ?, 1, ?, ?)")
        ->execute([$tpl['slug'], $tpl['template_key'], $tpl['title'], $tpl['category'], $tpl['price_inr'], $tpl['is_pro'] ? 1 : 0, $tpl['sort_order'], $now]);
}
// Extra ₹299 boundary test template
$pdo->prepare("INSERT INTO templates (slug, template_key, title, category, price_inr, is_pro, is_active, sort_order, created_at) VALUES ('luxury-299', 'lux299', 'Luxury 299', 'romance', 299, 1, 1, 99, ?)")->execute([$now]);

// Seed unconfigured caps (NULL) as default migration state
$pdo->exec("
INSERT INTO subscription_plans (plan_code, name, price_inr, billing_interval, discount_percent, monthly_redemption_limit, monthly_discount_cap_inr, is_active, sort_order, created_at) VALUES
('creator_starter', 'Creator Starter', 99, 'monthly', 15, 5, NULL, 1, 1, {$now}),
('creator_pro', 'Creator Pro', 249, 'monthly', 20, 20, NULL, 1, 2, {$now}),
('creator_premium', 'Creator Premium', 599, 'monthly', 25, 75, NULL, 1, 3, {$now});
");

// 1. Subscription Configuration & Missing Cap Safety
$plans = getSubscriptionPlans($pdo);
mAssert(count($plans) === 3, '3 paid subscription plans exist');
mAssert($plans['creator_starter']['price_inr'] === 99 && $plans['creator_starter']['discount_percent'] === 15 && $plans['creator_starter']['monthly_redemption_limit'] === 5, 'Creator Starter: ₹99, 15%, 5 redemptions');
mAssert($plans['creator_pro']['price_inr'] === 249 && $plans['creator_pro']['discount_percent'] === 20 && $plans['creator_pro']['monthly_redemption_limit'] === 20, 'Creator Pro: ₹249, 20%, 20 redemptions');
mAssert($plans['creator_premium']['price_inr'] === 599 && $plans['creator_premium']['discount_percent'] === 25 && $plans['creator_premium']['monthly_redemption_limit'] === 75, 'Creator Premium: ₹599, 25%, 75 redemptions');
mAssert($plans['creator_starter']['cap_configured'] === false, 'Uncapped default reports cap_configured=false');

$missingCapBlocked = false;
try {
    resolveOrderPricing($pdo, 'creator_starter', '', null, 'subscription', 'usr_alice');
} catch (PaymentException $e) {
    $missingCapBlocked = $e->errorCode === 'subscription_cap_not_configured';
}
mAssert($missingCapBlocked, 'Subscription checkout fails safely when monthly discount cap is not configured');

// Full-price individual template purchase still works while caps are unconfigured
$fullPriceLove = resolveOrderPricing($pdo, 'template', '', 'for-my-princess', 'template', 'usr_alice');
mAssert($fullPriceLove['amount_paise'] === 4900 && $fullPriceLove['subscription_discount_paise'] === 0, 'Full-price template purchase (₹49) works when cap unconfigured');

// Configure test caps in DB to test discount calculations & enforcement
$pdo->exec("UPDATE subscription_plans SET monthly_discount_cap_inr = 100 WHERE plan_code = 'creator_starter'");
$pdo->exec("UPDATE subscription_plans SET monthly_discount_cap_inr = 500 WHERE plan_code = 'creator_pro'");
$pdo->exec("UPDATE subscription_plans SET monthly_discount_cap_inr = 2000 WHERE plan_code = 'creator_premium'");

// 2. Test Exact Discount Calculations in Paise (₹25, ₹49, ₹59, ₹69, ₹149, ₹299)
// Helper to test Starter (15%), Pro (20%), Premium (25%)
$pdo->prepare("INSERT INTO orders (order_id, user_id, user_email, plan, order_type, amount_paise, currency, status, created_at) VALUES ('ord_s', 'usr_alice', 'alice@example.com', 'creator_starter', 'subscription', 9900, 'INR', 'created', ?)")->execute([$now]);
fulfillPaidOrder($pdo, 'ord_s', 'pay_s', null, 9900, 'INR', 'usr_alice');
$p299Starter = resolveOrderPricing($pdo, 'template', '', 'luxury-299', 'template', 'usr_alice');
mAssert($p299Starter['amount_paise'] === 25415 && $p299Starter['subscription_discount_paise'] === 4485, 'Starter 15% on ₹299 = ₹254.15 (25415 paise)');
$p149Starter = resolveOrderPricing($pdo, 'template', '', 'loveflix', 'template', 'usr_alice');
mAssert($p149Starter['amount_paise'] === 12665 && $p149Starter['subscription_discount_paise'] === 2235, 'Starter 15% on ₹149 = ₹126.65 (12665 paise)');
$p25Starter = resolveOrderPricing($pdo, 'template', '', 'miss-you-closer', 'template', 'usr_alice');
mAssert($p25Starter['amount_paise'] === 2125 && $p25Starter['subscription_discount_paise'] === 375, 'Starter 15% on ₹25 = ₹21.25 (2125 paise)');

// Upgrade Alice to Pro (20%) and test ₹299, ₹69, ₹59, ₹49
$pdo->prepare("INSERT INTO orders (order_id, user_id, user_email, plan, order_type, amount_paise, currency, status, created_at) VALUES ('ord_p', 'usr_alice', 'alice@example.com', 'creator_pro', 'subscription', 24900, 'INR', 'created', ?)")->execute([$now]);
fulfillPaidOrder($pdo, 'ord_p', 'pay_p', null, 24900, 'INR', 'usr_alice');
$p299Pro = resolveOrderPricing($pdo, 'template', '', 'luxury-299', 'template', 'usr_alice');
mAssert($p299Pro['amount_paise'] === 23920 && $p299Pro['subscription_discount_paise'] === 5980, 'Pro 20% on ₹299 = ₹239.20 (23920 paise)');
$p69Pro = resolveOrderPricing($pdo, 'template', '', 'sweet-proposal', 'template', 'usr_alice');
mAssert($p69Pro['amount_paise'] === 5520 && $p69Pro['subscription_discount_paise'] === 1380, 'Pro 20% on ₹69 = ₹55.20 (5520 paise)');
$p59Pro = resolveOrderPricing($pdo, 'template', '', 'memory-book', 'template', 'usr_alice');
mAssert($p59Pro['amount_paise'] === 4720 && $p59Pro['subscription_discount_paise'] === 1180, 'Pro 20% on ₹59 = ₹47.20 (4720 paise)');
$p49Pro = resolveOrderPricing($pdo, 'template', '', 'for-my-princess', 'template', 'usr_alice');
mAssert($p49Pro['amount_paise'] === 3920 && $p49Pro['subscription_discount_paise'] === 980, 'Pro 20% on ₹49 = ₹39.20 (3920 paise)');

// Premium 25% on ₹299
$pdo->prepare("INSERT INTO orders (order_id, user_id, user_email, plan, order_type, amount_paise, currency, status, created_at) VALUES ('ord_pr', 'usr_alice', 'alice@example.com', 'creator_premium', 'subscription', 59900, 'INR', 'created', ?)")->execute([$now]);
fulfillPaidOrder($pdo, 'ord_pr', 'pay_pr', null, 59900, 'INR', 'usr_alice');
$p299Prem = resolveOrderPricing($pdo, 'template', '', 'luxury-299', 'template', 'usr_alice');
mAssert($p299Prem['amount_paise'] === 22425 && $p299Prem['subscription_discount_paise'] === 7475, 'Premium 25% on ₹299 = ₹224.25 (22425 paise)');

// 3. Test Non-Stacking Coupon Default
$pdo->prepare("INSERT INTO coupons (code, discount_type, discount_value, min_order_inr, is_active, created_at) VALUES ('LOVE10', 'percent', 10, 0, 1, ?)")->execute([$now]);
$withCoupon = resolveOrderPricing($pdo, 'template', 'LOVE10', 'luxury-299', 'template', 'usr_alice');
mAssert($withCoupon['discount_source'] === 'coupon' && $withCoupon['subscription_discount_paise'] === 0 && $withCoupon['discount_paise'] === 2990, 'Coupon does not stack with subscription discount by default');

// 4. Test Redemption & Discount-Cap Accounting + Idempotency + Refund
$subAlice = getActiveSubscription($pdo, 'usr_alice');
$pdo->prepare("INSERT INTO orders (order_id, user_id, user_email, plan, order_type, template_slug, original_amount_paise, subscription_id, subscription_plan_code, subscription_discount_paise, discount_paise, discount_source, amount_paise, currency, status, created_at) VALUES ('ord_t1', 'usr_alice', 'alice@example.com', 'template', 'template', 'loveflix', 14900, ?, 'creator_premium', 3725, 3725, 'subscription', 11175, 'INR', 'created', ?)")
    ->execute([$subAlice['id'], $now]);
fulfillPaidOrder($pdo, 'ord_t1', 'pay_t1', null, 11175, 'INR', 'usr_alice');
// Replay webhook idempotency check
fulfillPaidOrder($pdo, 'ord_t1', 'pay_t1', null, 11175, 'INR', 'usr_alice');
$subAfter1 = getActiveSubscription($pdo, 'usr_alice');
mAssert($subAfter1['redemptions_used'] === 1 && $subAfter1['discount_used_paise'] === 3725, 'Fulfillment + duplicate callback consumes exactly 1 redemption & 3725 paise discount');
mAssert(userOwnsTemplate($pdo, 'usr_alice', 'loveos', 'loveflix'), 'Discounted template purchase grants permanent ownership');

// Partial monthly cap test on Bob (Starter with ₹100 cap, already ₹90 used -> max ₹10 discount left)
$pdo->prepare("INSERT INTO orders (order_id, user_id, user_email, plan, order_type, amount_paise, currency, status, created_at) VALUES ('ord_b1', 'usr_bob', 'bob@example.com', 'creator_starter', 'subscription', 9900, 'INR', 'created', ?)")->execute([$now]);
fulfillPaidOrder($pdo, 'ord_b1', 'pay_b1', null, 9900, 'INR', 'usr_bob');
$pdo->exec("UPDATE subscriptions SET discount_used_paise = 9000 WHERE user_id = 'usr_bob'");
$bobCapped = resolveOrderPricing($pdo, 'template', '', 'loveflix', 'template', 'usr_bob');
mAssert($bobCapped['subscription_discount_paise'] === 1000 && $bobCapped['amount_paise'] === 13900, 'Remaining ₹10 cap limits ₹149 template discount from ₹22.35 to ₹10 (pays ₹139)');

// Exhausted redemptions -> falls back to full price
$pdo->exec("UPDATE subscriptions SET redemptions_used = monthly_redemption_limit WHERE user_id = 'usr_bob'");
$bobExhausted = resolveOrderPricing($pdo, 'template', '', 'loveflix', 'template', 'usr_bob');
mAssert($bobExhausted['subscription_discount_paise'] === 0 && $bobExhausted['amount_paise'] === 14900, 'After redemptions exhausted, paid templates remain purchasable at full price');

// Published card + permanent ownership survive subscription cancellation & expiry
$pdo->prepare("INSERT INTO cards (id, user_id, entitlement_source, template_key, to_name, from_name, payload_json, is_active, created_at) VALUES ('card001', 'usr_alice', 'template_purchase', 'loveos', 'Bob', 'Alice', '{\"k\":\"loveos\"}', 1, ?)")->execute([$now]);
cancelUserSubscription($pdo, 'usr_alice');
mAssert(getActiveSubscription($pdo, 'usr_alice') === null, 'Cancelled subscription no longer grants future discounts');
mAssert(userOwnsTemplate($pdo, 'usr_alice', 'loveos', 'loveflix'), 'Cancelled subscription preserves permanent template ownership');
mAssert((int)$pdo->query("SELECT is_active FROM cards WHERE id = 'card001'")->fetchColumn() === 1, 'Published card remains permanently accessible after subscription cancellation');

// Refund reconciles Alice's subscription redemption & discount accounting cleanly
// First test Partial Refund Policy: ₹10 partial refund on ₹111.75 order must NOT restore redemption or revoke ownership
$partialRes = reconcileRefundedPayment($pdo, 'pay_t1', 1000);
mAssert($partialRes['partial_refund'] === true && userOwnsTemplate($pdo, 'usr_alice', 'loveos', 'loveflix'), 'Partial refund does not revoke ownership or restore discount redemption');

// Full refund reconciles redemption & cap AT MOST ONCE (repeated refund is idempotent)
reconcileRefundedPayment($pdo, 'pay_t1', 11175);
reconcileRefundedPayment($pdo, 'pay_t1', 11175); // duplicate refund webhook
$subReconciled = $pdo->query("SELECT redemptions_used, discount_used_paise FROM subscriptions WHERE id = '{$subAlice['id']}'")->fetch();
mAssert((int)$subReconciled['redemptions_used'] === 0 && (int)$subReconciled['discount_used_paise'] === 0, 'Full refund + duplicate webhook restores redemption count & discount_used_paise exactly once');
mAssert((int)$pdo->query("SELECT is_active FROM cards WHERE id = 'card001'")->fetchColumn() === 1, 'Refund never deactivates published cards');

// 5. Concurrent Checkout Reservations & Stale Expiration Audit
$pdo->exec("UPDATE subscriptions SET redemptions_used = 4, discount_used_paise = 0, monthly_discount_cap_paise = 10000 WHERE user_id = 'usr_bob'");
$bobSub = getActiveSubscription($pdo, 'usr_bob');
$r1 = reserveSubscriptionDiscountForOrder($pdo, 'ord_conc_1', $bobSub['id'], 'usr_bob', 2235, $now, 900);
$r2 = reserveSubscriptionDiscountForOrder($pdo, 'ord_conc_2', $bobSub['id'], 'usr_bob', 2235, $now, 900);
mAssert($r1 === true && $r2 === false, 'Concurrent checkout #2 cannot reserve discount when only 1 redemption remains');

// Second concurrent resolveOrderPricing sees 0 remaining redemptions and falls back to full price
$bobConcPricing = resolveOrderPricing($pdo, 'template', '', 'diwali-lights', 'template', 'usr_bob');
mAssert($bobConcPricing['subscription_discount_paise'] === 0 && $bobConcPricing['amount_paise'] === 4900, 'Concurrent second checkout session receives full price instead of double discount');

// Release failed reservation -> slot immediately available again
releaseSubscriptionDiscountReservation($pdo, 'ord_conc_1', $now + 5);
$bobAfterRelease = getActiveSubscription($pdo, 'usr_bob', $now + 6);
mAssert($bobAfterRelease['redemptions_remaining'] === 1, 'Releasing failed order reservation restores remaining redemption cleanly');

// Exceptional case: expired reservation whose quota was taken elsewhere must NOT fulfill discounted order
reserveSubscriptionDiscountForOrder($pdo, 'ord_late_1', $bobSub['id'], 'usr_bob', 2235, $now, 60);
$pdo->prepare("INSERT INTO orders (order_id, user_id, user_email, plan, order_type, template_slug, original_amount_paise, subscription_id, subscription_plan_code, subscription_discount_paise, discount_paise, discount_source, amount_paise, currency, status, created_at) VALUES ('ord_late_1', 'usr_bob', 'bob@example.com', 'template', 'template', 'loveflix', 14900, ?, 'creator_starter', 2235, 2235, 'subscription', 12665, 'INR', 'created', ?)")
    ->execute([$bobSub['id'], $now]);
$pdo->exec("UPDATE subscriptions SET redemptions_used = 5 WHERE user_id = 'usr_bob'");
$lateBlocked = false;
try {
    fulfillPaidOrder($pdo, 'ord_late_1', 'pay_late_1', null, 12665, 'INR', 'usr_bob');
} catch (PaymentException $e) {
    $lateBlocked = $e->errorCode === 'discount_reservation_invalid';
}
mAssert($lateBlocked && !userOwnsTemplate($pdo, 'usr_bob', 'loveos', 'loveflix'), 'Expired reservation with exhausted quota refuses discounted fulfillment safely');

// Authoritative billing cycle helper check
$provCycle = computeAuthoritativeBillingCycle($now, $now + 100, $now + 2600000);
mAssert($provCycle['cycle_start'] === $now + 100 && $provCycle['cycle_end'] === $now + 2600000, 'Uses authoritative Razorpay subscription cycle timestamps when provided');

// Admin plan update mid-cycle does NOT corrupt existing active subscription snapshot
$pdo->exec("UPDATE subscription_plans SET discount_percent = 10, monthly_discount_cap_inr = 50 WHERE plan_code = 'creator_starter'");
$bobSnap = getActiveSubscription($pdo, 'usr_bob');
mAssert($bobSnap['discount_percent'] === 15 && $bobSnap['monthly_discount_cap_paise'] === 10000, 'Admin plan edits do not corrupt active billing-cycle snapshot');

echo "\nSummary: {$passed} passed, {$failed} failed\n";
exit($failed > 0 ? 1 : 0);
