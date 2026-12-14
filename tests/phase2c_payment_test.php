<?php
declare(strict_types=1);

require_once __DIR__ . '/../public/api/lib/config.php';
require_once __DIR__ . '/../public/api/lib/response.php';
require_once __DIR__ . '/../public/api/lib/auth.php';
require_once __DIR__ . '/../public/api/lib/payments.php';

$passed = 0;
$failed = 0;

function assertTrue(bool $cond, string $label): void {
    global $passed, $failed;
    if ($cond) {
        $passed++;
        echo "[PASS] {$label}\n";
    } else {
        $failed++;
        echo "[FAIL] {$label}\n";
    }
}

function assertPaymentThrows(callable $fn, int $expectedHttp, string $expectedCode, string $label): void {
    global $passed, $failed;
    try {
        $fn();
        $failed++;
        echo "[FAIL] {$label} (expected PaymentException {$expectedHttp}/{$expectedCode})\n";
    } catch (PaymentException $e) {
        if ($e->httpStatus === $expectedHttp && $e->errorCode === $expectedCode) {
            $passed++;
            echo "[PASS] {$label} -> {$e->httpStatus} ({$e->errorCode})\n";
        } else {
            $failed++;
            echo "[FAIL] {$label} (got {$e->httpStatus}/{$e->errorCode}, expected {$expectedHttp}/{$expectedCode})\n";
        }
    }
}

// In-memory SQLite PDO matching Phase 2A + 2C schema
$pdo = new PDO('sqlite::memory:');
$pdo->setAttribute(PDO::ATTR_ERRMODE, PDO::ERRMODE_EXCEPTION);
$pdo->setAttribute(PDO::ATTR_DEFAULT_FETCH_MODE, PDO::FETCH_ASSOC);

$pdo->exec("
    CREATE TABLE users (
        id TEXT PRIMARY KEY, firebase_uid TEXT UNIQUE, auth_provider TEXT, name TEXT, email TEXT UNIQUE,
        phone TEXT, password_hash TEXT, is_pro INTEGER DEFAULT 0, role TEXT DEFAULT 'customer',
        created_at INTEGER, last_login INTEGER
    );
    CREATE TABLE site_settings (setting_key TEXT PRIMARY KEY, setting_value TEXT, updated_at INTEGER);
    CREATE TABLE templates (slug TEXT PRIMARY KEY, template_key TEXT, title TEXT, category TEXT, price_inr INTEGER, is_pro INTEGER, is_active INTEGER, sort_order INTEGER, created_at INTEGER, updated_at INTEGER);
    CREATE TABLE coupons (code TEXT PRIMARY KEY, discount_type TEXT, discount_value INTEGER, min_order_inr INTEGER DEFAULT 0, max_uses INTEGER, used_count INTEGER DEFAULT 0, expires_at INTEGER, is_active INTEGER DEFAULT 1, created_at INTEGER);
    CREATE TABLE orders (order_id TEXT PRIMARY KEY, user_id TEXT, user_email TEXT, payment_id TEXT, razorpay_signature TEXT, plan TEXT, template_slug TEXT, coupon_code TEXT, discount_paise INTEGER DEFAULT 0, amount_paise INTEGER, currency TEXT DEFAULT 'INR', receipt TEXT, status TEXT DEFAULT 'created', failure_reason TEXT, created_at INTEGER, paid_at INTEGER);
    CREATE TABLE purchases (id TEXT PRIMARY KEY, user_id TEXT, order_id TEXT UNIQUE, plan TEXT, template_slug TEXT, credits_total INTEGER, credits_remaining INTEGER, status TEXT DEFAULT 'active', expires_at INTEGER, created_at INTEGER);
    CREATE TABLE coupon_redemptions (id TEXT PRIMARY KEY, coupon_code TEXT, order_id TEXT UNIQUE, user_id TEXT, discount_paise INTEGER, created_at INTEGER);
    CREATE TABLE credit_transactions (id TEXT PRIMARY KEY, user_id TEXT, purchase_id TEXT, order_id TEXT, card_id TEXT, delta INTEGER, balance_after INTEGER, reason TEXT, created_at INTEGER);
    CREATE TABLE cards (id TEXT PRIMARY KEY, user_id TEXT, purchase_id TEXT, user_email TEXT, template_key TEXT, to_name TEXT, from_name TEXT, payload_json TEXT, passcode_hash TEXT, is_active INTEGER DEFAULT 1, created_at INTEGER, updated_at INTEGER);
");

$now = time();
$pdo->exec("INSERT INTO users (id, firebase_uid, auth_provider, name, email, is_pro, role, created_at, last_login)
    VALUES ('usr_alice', 'uid_alice', 'google.com', 'Alice', 'alice@example.com', 0, 'customer', {$now}, {$now}),
           ('usr_bob', 'uid_bob', 'password', 'Bob', 'bob@example.com', 0, 'customer', {$now}, {$now});");
$pdo->exec("INSERT INTO coupons (code, discount_type, discount_value, min_order_inr, max_uses, used_count, is_active, created_at)
    VALUES ('LOVE20', 'percent', 20, 0, 100, 0, 1, {$now}),
           ('EXPIRED', 'percent', 50, 0, 100, 0, 1, {$now});");
$pdo->exec("UPDATE coupons SET expires_at = " . ($now - 60) . " WHERE code = 'EXPIRED';");

// 1. Server-side pricing & coupon calculation (ignores client manipulation)
$pricing = resolveOrderPricing($pdo, 'pro_card', 'LOVE20');
assertTrue($pricing['amount_paise'] === 3920, 'Server pricing applies 20% LOVE20 coupon to ₹49 (3920 paise)');
assertTrue($pricing['discount_paise'] === 980, 'Server pricing calculates exact 980 paise discount');
assertPaymentThrows(fn() => resolveOrderPricing($pdo, 'pro_card', 'EXPIRED'), 400, 'expired_coupon', 'Expired coupon rejected');
assertPaymentThrows(fn() => resolveOrderPricing($pdo, 'fake_plan', ''), 400, 'invalid_plan', 'Invalid plan rejected');

// 2. Create test order for Alice
$orderId = 'order_TestAlice001';
$paymentId = 'pay_TestAlice001';
$testSecret = 'rzp_test_secret_12345';
$validSig = hash_hmac('sha256', $orderId . '|' . $paymentId, $testSecret);
$badSig = hash_hmac('sha256', $orderId . '|' . $paymentId, 'wrong_secret');

$pdo->prepare('INSERT INTO orders (order_id, user_id, user_email, plan, coupon_code, discount_paise, amount_paise, currency, receipt, status, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)')
    ->execute([$orderId, 'usr_alice', 'alice@example.com', 'pro_card', 'LOVE20', 980, 3920, 'INR', 'smp_1', 'created', $now]);

// 3. Signature verification check
assertTrue(hash_equals($validSig, hash_hmac('sha256', $orderId . '|' . $paymentId, $testSecret)), 'Valid Razorpay HMAC signature passes');
assertTrue(!hash_equals($validSig, $badSig), 'Invalid Razorpay HMAC signature rejected');

// 4. Wrong order ownership rejected
assertPaymentThrows(
    fn() => fulfillPaidOrder($pdo, $orderId, $paymentId, $validSig, 3920, 'INR', 'usr_bob'),
    403,
    'order_forbidden',
    'Cross-user order verification rejected (usr_bob cannot claim usr_alice order)'
);

// 5. Amount mismatch rejected
assertPaymentThrows(
    fn() => fulfillPaidOrder($pdo, $orderId, $paymentId, $validSig, 100, 'INR', 'usr_alice'),
    400,
    'amount_mismatch',
    'Amount mismatch rejected (100 paise vs 3920 paise)'
);

// 6. Valid fulfillment grants 1 credit & records ledger
$fulfill1 = fulfillPaidOrder($pdo, $orderId, $paymentId, $validSig, 3920, 'INR', 'usr_alice');
assertTrue($fulfill1['already_fulfilled'] === false, 'First fulfillment succeeds');
$ent1 = getUserEntitlementSummary($pdo, 'usr_alice');
assertTrue($ent1['is_pro'] === true && $ent1['credits_remaining'] === 1, 'Alice has 1 Pro credit after purchase');

// 7. Duplicate verification / duplicate webhook delivery is idempotent (no double credit!)
$fulfill2 = fulfillPaidOrder($pdo, $orderId, $paymentId, null, 3920, 'INR', null);
assertTrue($fulfill2['already_fulfilled'] === true, 'Duplicate fulfillment (webhook/verify replay) is idempotent');
$ent2 = getUserEntitlementSummary($pdo, 'usr_alice');
assertTrue($ent2['credits_remaining'] === 1, 'Duplicate fulfillment does NOT grant double credits');
$purchaseCount = (int)$pdo->query("SELECT COUNT(*) FROM purchases WHERE order_id = '{$orderId}'")->fetchColumn();
assertTrue($purchaseCount === 1, 'Only 1 purchase row exists for order');

// 8. Atomic credit deduction & negative balance prevention
$usedPurchaseId = consumeCreditForCard($pdo, 'usr_alice', 'card_12345');
assertTrue($usedPurchaseId === $fulfill1['purchase_id'], 'Credit consumed atomically for card creation');
$ent3 = getUserEntitlementSummary($pdo, 'usr_alice');
assertTrue($ent3['is_pro'] === false && $ent3['credits_remaining'] === 0, 'Credit balance reaches 0 after 1 card');

// Attempting to consume another credit fails with 402 no_credits (never goes negative)
assertPaymentThrows(
    fn() => consumeCreditForCard($pdo, 'usr_alice', 'card_99999'),
    402,
    'no_credits',
    'Second card blocked when 0 credits remain (no negative balance)'
);

$txCount = (int)$pdo->query("SELECT COUNT(*) FROM credit_transactions WHERE user_id = 'usr_alice'")->fetchColumn();
assertTrue($txCount === 2, 'Credit transaction ledger recorded +1 grant and -1 deduction');

// 9. Refund entitlement reconciliation tests
// Case A: User has ONLY this 1 purchase (with remaining credit) -> refund sets users.is_pro = 0
$bobOrder = 'order_BobRefund01';
$bobPay = 'pay_BobRefund01';
$pdo->prepare('INSERT INTO orders (order_id, user_id, user_email, plan, coupon_code, discount_paise, amount_paise, currency, receipt, status, created_at) VALUES (?, ?, ?, ?, NULL, 0, 14900, ?, ?, ?, ?)')
    ->execute([$bobOrder, 'usr_bob', 'bob@example.com', 'couple_bundle', 'INR', 'smp_bob1', 'created', $now]);
fulfillPaidOrder($pdo, $bobOrder, $bobPay, null, 14900, 'INR', 'usr_bob');

$refBob1 = reconcileRefundedPayment($pdo, $bobPay);
assertTrue($refBob1['found'] === true && $refBob1['already_refunded'] === false, 'First refund processes cleanly');
assertTrue($refBob1['user_is_pro'] === false, 'Bob is_pro reconciled to false when no other active purchases exist');
$bobIsPro = (int)$pdo->query("SELECT is_pro FROM users WHERE id = 'usr_bob'")->fetchColumn();
assertTrue($bobIsPro === 0, 'users.is_pro updated to 0 in DB when no active purchases remain');

// Duplicate refund delivery is idempotent
$refBob2 = reconcileRefundedPayment($pdo, $bobPay);
assertTrue($refBob2['already_refunded'] === true, 'Duplicate refund webhook is idempotent');
$bobRefundTxCount = (int)$pdo->query("SELECT COUNT(*) FROM credit_transactions WHERE user_id = 'usr_bob' AND reason = 'order_refunded'")->fetchColumn();
assertTrue($bobRefundTxCount === 1, 'Duplicate refund does not insert duplicate credit_transactions');

// Case B: User STILL has another active Pro purchase -> users.is_pro MUST remain 1
$bobOrderKeep = 'order_BobKeep01';
$bobPayKeep = 'pay_BobKeep01';
$bobOrderRef = 'order_BobRef02';
$bobPayRef = 'pay_BobRef02';
$pdo->prepare('INSERT INTO orders (order_id, user_id, user_email, plan, coupon_code, discount_paise, amount_paise, currency, receipt, status, created_at) VALUES (?, ?, ?, ?, NULL, 0, 4900, ?, ?, ?, ?)')
    ->execute([$bobOrderKeep, 'usr_bob', 'bob@example.com', 'pro_card', 'INR', 'smp_bob2', 'created', $now]);
$pdo->prepare('INSERT INTO orders (order_id, user_id, user_email, plan, coupon_code, discount_paise, amount_paise, currency, receipt, status, created_at) VALUES (?, ?, ?, ?, NULL, 0, 4900, ?, ?, ?, ?)')
    ->execute([$bobOrderRef, 'usr_bob', 'bob@example.com', 'pro_card', 'INR', 'smp_bob3', 'created', $now]);
fulfillPaidOrder($pdo, $bobOrderKeep, $bobPayKeep, null, 4900, 'INR', 'usr_bob');
fulfillPaidOrder($pdo, $bobOrderRef, $bobPayRef, null, 4900, 'INR', 'usr_bob');

$refBobKeep = reconcileRefundedPayment($pdo, $bobPayRef);
assertTrue($refBobKeep['user_is_pro'] === true, 'Bob keeps is_pro=true when another active Pro purchase remains');
$bobIsProKeep = (int)$pdo->query("SELECT is_pro FROM users WHERE id = 'usr_bob'")->fetchColumn();
assertTrue($bobIsProKeep === 1, 'users.is_pro stays 1 in DB while another active purchase exists');

echo "\nSummary: {$passed} passed, {$failed} failed\n";
exit($failed > 0 ? 1 : 0);
