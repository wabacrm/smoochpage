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
  monthly_allowance INTEGER NOT NULL,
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
  coupon_code VARCHAR(32) NULL,
  discount_paise INTEGER NOT NULL DEFAULT 0,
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
  monthly_allowance INTEGER NOT NULL,
  creations_used INTEGER NOT NULL DEFAULT 0,
  cycle_start INTEGER NOT NULL,
  cycle_end INTEGER NOT NULL,
  cancelled_at INTEGER NULL,
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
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

// Seed all 11 canonical templates into DB
foreach (getCanonicalTemplateCatalogDefaults() as $tpl) {
    $pdo->prepare("INSERT INTO templates (slug, template_key, title, category, price_inr, is_pro, is_active, sort_order, created_at) VALUES (?, ?, ?, ?, ?, ?, 1, ?, ?)")
        ->execute([$tpl['slug'], $tpl['template_key'], $tpl['title'], $tpl['category'], $tpl['price_inr'], $tpl['is_pro'] ? 1 : 0, $tpl['sort_order'], $now]);
}

// Seed exact 3 subscription plans
$pdo->exec("
INSERT INTO subscription_plans (plan_code, name, price_inr, billing_interval, monthly_allowance, is_active, sort_order, created_at) VALUES
('creator_starter', 'Creator Starter', 99, 'monthly', 5, 1, 1, {$now}),
('creator_pro', 'Creator Pro', 249, 'monthly', 20, 1, 2, {$now}),
('creator_premium', 'Creator Premium', 599, 'monthly', 75, 1, 3, {$now});
");

// 1. Verify Free Templates (bday, sorry, thanks, cheer)
foreach (['bday' => 'birthday-special', 'sorry' => 'seal-todo-sorry', 'thanks' => 'thank-you-note', 'cheer' => 'cheer-up-hug'] as $k => $slug) {
    $t = resolveTemplateForCard($pdo, $k, $slug);
    mAssert($t['price_inr'] === 0 && $t['is_pro'] === false, "Free template {$slug} ({$k}) is ₹0 and is_pro=false");
}

// 2. Verify Paid Templates Individual Prices
$expectedPaid = [
    'miss-you-closer' => 25,
    'for-my-princess' => 49,
    'best-friend-box' => 49,
    'diwali-lights' => 49,
    'memory-book' => 59,
    'sweet-proposal' => 69,
    'loveflix' => 149,
];
foreach ($expectedPaid as $slug => $expectedPrice) {
    $p = resolveOrderPricing($pdo, 'template', '', $slug, 'template', 'usr_alice');
    mAssert($p['order_type'] === 'template' && $p['amount_paise'] === $expectedPrice * 100, "Server price for {$slug} is ₹{$expectedPrice} ({$p['amount_paise']} paise)");
}

// Reject buying a free template
$freeBuyRejected = false;
try {
    resolveOrderPricing($pdo, 'template', '', 'birthday-special', 'template', 'usr_alice');
} catch (PaymentException $e) {
    $freeBuyRejected = $e->httpStatus === 400 && $e->errorCode === 'template_is_free';
}
mAssert($freeBuyRejected, 'Rejects purchasing a free template');

// 3. Individual Template Purchase Fulfillment -> Permanent Ownership (No Credits, No Expiry)
$pdo->prepare("INSERT INTO orders (order_id, user_id, user_email, plan, order_type, template_slug, amount_paise, currency, status, created_at) VALUES ('order_tpl_1', 'usr_alice', 'alice@example.com', 'template', 'template', 'loveflix', 14900, 'INR', 'created', ?)")
    ->execute([$now]);
$resTpl = fulfillPaidOrder($pdo, 'order_tpl_1', 'pay_tpl_1', null, 14900, 'INR', 'usr_alice');
mAssert($resTpl['already_fulfilled'] === false && userOwnsTemplate($pdo, 'usr_alice', 'loveos', 'loveflix'), 'Individual purchase of loveflix grants permanent template_entitlements ownership');

// Duplicate fulfillment idempotency
$resTplDup = fulfillPaidOrder($pdo, 'order_tpl_1', 'pay_tpl_1', null, 14900, 'INR', 'usr_alice');
mAssert($resTplDup['already_fulfilled'] === true, 'Duplicate fulfillment for template order is idempotent');

// Duplicate purchase blocked (409 already_owned)
$dupOwnedBlocked = false;
try {
    resolveOrderPricing($pdo, 'template', '', 'loveflix', 'template', 'usr_alice');
} catch (PaymentException $e) {
    $dupOwnedBlocked = $e->httpStatus === 409 && $e->errorCode === 'already_owned';
}
mAssert($dupOwnedBlocked, 'Prevents duplicate purchase of already-owned template (409 already_owned)');

// Ensure template purchase did NOT create credit rows
$creditCount = (int)$pdo->query("SELECT COUNT(*) FROM credit_transactions WHERE user_id = 'usr_alice'")->fetchColumn();
mAssert($creditCount === 0, 'Individual template purchase does NOT convert into credits');

// 4. Paid Monthly Subscription Plans Verification
$subPlans = getSubscriptionPlans($pdo);
mAssert(count($subPlans) === 3, 'Exactly 3 paid subscription plans exist');
mAssert($subPlans['creator_starter']['price_inr'] === 99 && $subPlans['creator_starter']['monthly_allowance'] === 5, 'Creator Starter is ₹99 with 5 creations');
mAssert($subPlans['creator_pro']['price_inr'] === 249 && $subPlans['creator_pro']['monthly_allowance'] === 20, 'Creator Pro is ₹249 with 20 creations');
mAssert($subPlans['creator_premium']['price_inr'] === 599 && $subPlans['creator_premium']['monthly_allowance'] === 75, 'Creator Premium is ₹599 with 75 creations');

// Verify no free subscription plan exists
$freeSubRejected = false;
try {
    resolveOrderPricing($pdo, 'free_tier', '', null, 'subscription', 'usr_alice');
} catch (PaymentException $e) {
    $freeSubRejected = $e->httpStatus === 400 && $e->errorCode === 'invalid_plan';
}
mAssert($freeSubRejected, 'No free subscription plan exists');

// Activate Creator Starter (₹99 / 5 creations)
$pdo->prepare("INSERT INTO orders (order_id, user_id, user_email, plan, order_type, amount_paise, currency, status, created_at) VALUES ('order_sub_1', 'usr_alice', 'alice@example.com', 'creator_starter', 'subscription', 9900, 'INR', 'created', ?)")
    ->execute([$now]);
$resSub1 = fulfillPaidOrder($pdo, 'order_sub_1', 'pay_sub_1', null, 9900, 'INR', 'usr_alice');
$activeSub = getActiveSubscription($pdo, 'usr_alice', $now + 10);
mAssert($activeSub !== null && $activeSub['monthly_allowance'] === 5 && $activeSub['creations_remaining'] === 5, 'Creator Starter activates 5 monthly creations');

// Consume 2 creations atomically (verify does NOT touch loveflix ownership)
consumeSubscriptionCreationAllowance($pdo, 'usr_alice', $now + 20);
consumeSubscriptionCreationAllowance($pdo, 'usr_alice', $now + 30);
$afterUse = getActiveSubscription($pdo, 'usr_alice', $now + 30);
mAssert($afterUse['creations_used'] === 2 && $afterUse['creations_remaining'] === 3, 'Atomic allowance consumption decrements remaining creations to 3');

// Exhaust remaining 3 creations, then 6th fails
consumeSubscriptionCreationAllowance($pdo, 'usr_alice', $now + 31);
consumeSubscriptionCreationAllowance($pdo, 'usr_alice', $now + 32);
consumeSubscriptionCreationAllowance($pdo, 'usr_alice', $now + 33);
$exhaustedBlocked = false;
try {
    consumeSubscriptionCreationAllowance($pdo, 'usr_alice', $now + 34);
} catch (PaymentException $e) {
    $exhaustedBlocked = $e->httpStatus === 402 && $e->errorCode === 'allowance_exhausted';
}
mAssert($exhaustedBlocked, '6th creation blocked when Starter 5-creation allowance is exhausted');

// Publish a card during active subscription -> then expire subscription -> published card MUST stay active=1, and loveflix ownership MUST remain!
$pdo->prepare("INSERT INTO cards (id, user_id, entitlement_source, template_key, to_name, from_name, payload_json, is_active, created_at) VALUES ('cardpub1', 'usr_alice', 'template_purchase', 'loveos', 'Bob', 'Alice', '{\"k\":\"loveos\"}', 1, ?)")
    ->execute([$now + 40]);

// Simulate subscription expiry (+31 days)
$afterExpiry = $now + (31 * 86400);
$expiredBlocked = false;
try {
    consumeSubscriptionCreationAllowance($pdo, 'usr_alice', $afterExpiry);
} catch (PaymentException $e) {
    $expiredBlocked = $e->httpStatus === 402 && $e->errorCode === 'subscription_expired';
}
mAssert($expiredBlocked, 'Expired subscription cannot authorize future subscription creations');
mAssert(userOwnsTemplate($pdo, 'usr_alice', 'loveos', 'loveflix'), 'Permanent template ownership (loveflix) survives subscription expiry');
$cardStillActive = (int)$pdo->query("SELECT is_active FROM cards WHERE id = 'cardpub1'")->fetchColumn();
mAssert($cardStillActive === 1, 'Published card remains permanently accessible (is_active=1) after subscription expiry');

// Renewal resets allowance cleanly WITHOUT rolling over unused creations
$pdo->prepare("INSERT INTO orders (order_id, user_id, user_email, plan, order_type, amount_paise, currency, status, created_at) VALUES ('order_sub_2', 'usr_alice', 'alice@example.com', 'creator_starter', 'subscription', 9900, 'INR', 'created', ?)")
    ->execute([$afterExpiry]);
fulfillPaidOrder($pdo, 'order_sub_2', 'pay_sub_2', null, 9900, 'INR', 'usr_alice');
$renewTs = time();
$renewedSub = getActiveSubscription($pdo, 'usr_alice', $renewTs + 10);
mAssert($renewedSub !== null && $renewedSub['monthly_allowance'] === 5 && $renewedSub['creations_used'] === 0, 'Renewal resets monthly allowance to 5 with no rollover');

// Cancellation stops future creations while leaving published cards & template ownership intact
cancelUserSubscription($pdo, 'usr_alice', $renewTs + 20);
mAssert(getActiveSubscription($pdo, 'usr_alice', $renewTs + 21) === null, 'Cancelled subscription removes active subscription access');
mAssert(userOwnsTemplate($pdo, 'usr_alice', 'loveos', 'loveflix'), 'Cancellation does not revoke permanent template ownership');

// Refund on subscription revokes ONLY subscription, NOT loveflix ownership or published card
reconcileRefundedPayment($pdo, 'pay_sub_2');
mAssert(userOwnsTemplate($pdo, 'usr_alice', 'loveos', 'loveflix'), 'Subscription refund does not revoke unrelated template ownership');
$cardStillActive2 = (int)$pdo->query("SELECT is_active FROM cards WHERE id = 'cardpub1'")->fetchColumn();
mAssert($cardStillActive2 === 1, 'Refund never deactivates previously published cards');

echo "\nSummary: {$passed} passed, {$failed} failed\n";
exit($failed > 0 ? 1 : 0);
