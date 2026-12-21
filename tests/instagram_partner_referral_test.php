<?php
declare(strict_types=1);

// Executable backend test suite for the Instagram Partner Referral System (isolated SQLite)
require_once dirname(__DIR__) . '/public/api/lib/referrals.php';

$passed = 0;
$failed = 0;

function assertTrue(bool $cond, string $label): void {
    global $passed, $failed;
    if ($cond) {
        $passed++;
    } else {
        $failed++;
        fwrite(STDERR, "FAIL: {$label}\n");
    }
}

function assertSame(mixed $expected, mixed $actual, string $label): void {
    assertTrue($expected === $actual, "{$label} (expected " . json_encode($expected) . ", got " . json_encode($actual) . ")");
}

function assertThrowsCode(callable $fn, string $expectedCode, string $label): void {
    global $passed, $failed;
    try {
        $fn();
        $failed++;
        fwrite(STDERR, "FAIL: {$label} (did not throw '{$expectedCode}')\n");
    } catch (ReferralException $e) {
        assertSame($expectedCode, $e->errorCode, $label);
    } catch (Throwable $e) {
        $failed++;
        fwrite(STDERR, "FAIL: {$label} (wrong exception: " . $e->getMessage() . ")\n");
    }
}

function createTestDb(): PDO {
    $pdo = new PDO('sqlite::memory:');
    $pdo->setAttribute(PDO::ATTR_ERRMODE, PDO::ERRMODE_EXCEPTION);
    $pdo->setAttribute(PDO::ATTR_DEFAULT_FETCH_MODE, PDO::FETCH_ASSOC);

    $pdo->exec('CREATE TABLE users (id TEXT PRIMARY KEY, email TEXT UNIQUE, name TEXT, role TEXT, created_at INTEGER)');
    $pdo->exec('CREATE TABLE admin_audit_logs (id TEXT PRIMARY KEY, admin_user_id TEXT, action TEXT, target_type TEXT, target_id TEXT, details_json TEXT, ip_address TEXT, created_at INTEGER)');
    $pdo->exec('CREATE TABLE templates (slug TEXT PRIMARY KEY, template_key TEXT, title TEXT, category TEXT, category_label TEXT, tagline TEXT, price_inr INTEGER, mrp_inr INTEGER, discount_pct INTEGER, is_pro INTEGER, is_active INTEGER, coming_soon INTEGER, sort_order INTEGER, updated_at INTEGER)');
    $pdo->exec("INSERT INTO templates VALUES ('midnight-birthday-bash','midnightbday','Midnight Birthday Bash','birthday','Birthday','Test',149,299,50,1,1,0,1,1700000000)");
    $pdo->exec("INSERT INTO templates VALUES ('birthday-special','bday','Birthday Special','birthday','Birthday','Free',0,0,0,0,1,0,2,1700000000)");

    // Load authoritative migration SQL and translate minimal MariaDB DDL for SQLite
    $sql = file_get_contents(dirname(__DIR__) . '/public/api/migrations/instagram-partner-referral-migration.sql');
    $sql = preg_replace('/--.*$/m', '', $sql);
    $sql = preg_replace('/ENGINE=InnoDB[^;]*/i', '', $sql);
    $sql = str_replace('UNIX_TIMESTAMP()', '1700000000', $sql);
    $sql = str_replace('INSERT IGNORE INTO', 'INSERT OR IGNORE INTO', $sql);
    $sql = preg_replace('/ENUM\([^)]+\)/i', 'TEXT', $sql);
    $sql = preg_replace('/TINYINT\(\d+\)\s+UNSIGNED/i', 'INTEGER', $sql);
    $sql = preg_replace('/TINYINT\(\d+\)/i', 'INTEGER', $sql);
    $sql = preg_replace('/INT\s+UNSIGNED/i', 'INTEGER', $sql);
    $sql = preg_replace('/\bBIGINT\b/i', 'INTEGER', $sql);
    $sql = preg_replace('/\bLONGTEXT\b/i', 'TEXT', $sql);
    $sql = preg_replace('/,\s*UNIQUE KEY\s+`[^`]+`\s*\(([^)]+)\)/i', ', UNIQUE ($1)', $sql);
    $sql = preg_replace('/,\s*KEY\s+`[^`]+`\s*\([^)]+\)/i', '', $sql);
    foreach (explode(';', $sql) as $stmt) {
        $stmt = trim($stmt);
        if ($stmt !== '') {
            $pdo->exec($stmt);
        }
    }

    $pdo->exec("INSERT INTO users VALUES ('adm_1','admin@smoochpage.store','Admin','admin',1700000000)");
    $pdo->exec("INSERT INTO users VALUES ('usr_a','partnera@example.com','Partner A','customer',1700000000)");
    $pdo->exec("INSERT INTO users VALUES ('usr_b','partnerb@example.com','Partner B','customer',1700000000)");
    $pdo->exec("INSERT INTO users VALUES ('usr_alice','alice@example.com','Alice','customer',1700000000)");
    $pdo->exec("INSERT INTO users VALUES ('usr_bob','bob@example.com','Bob','customer',1700000000)");
    $pdo->exec("INSERT INTO users VALUES ('usr_guest','guest@example.com','Guest','customer',1700000000)");
    return $pdo;
}

$pdo = createTestDb();
$baseCfg = [
    'app_env' => 'production',
    'razorpay_key_id' => 'rzp_live_dummy',
    'partner_referrals_enabled' => true,
    'partner_payouts_enabled' => false,
];
$T0 = 1760000000;

// 1. Exact integer-paise arithmetic (worked example from spec!)
$ex = referralComputeNetOrderCommission(14900, 0, 352, 0, 3000);
assertSame(14548, $ex['net_eligible_base_paise'], 'Net base ₹149.00 - ₹3.52 = ₹145.48');
assertSame(4364, $ex['commission_paise'], '30% of ₹145.48 rounded HALF_UP = ₹43.64 (4364 paise)');
assertSame(0, referralComputeNetOrderCommission(14900, 14900, 352, 0, 3000)['commission_paise'], 'Full refund caps commission at 0');
assertSame(0, referralComputeNetOrderCommission(500, 0, 600, 0, 3000)['commission_paise'], 'Fee > captured caps commission at 0');

// 2. Partner creation, slug validation, reservation & no recycling
$partnerA = referralCreatePartner($pdo, 'adm_1', [
    'instagram_handle' => '@IshqStories',
    'display_name' => 'Ishq Stories',
    'slug' => 'ishqstories',
    'invite_email' => 'partnera@example.com',
    'default_destination' => '/templates/midnight-birthday-bash',
    'payout_method' => 'upi',
    'payout_detail' => 'ishqstories@okaxis',
], $T0);
assertSame('ishqstories', $partnerA['slug'], 'Partner A slug normalized');
assertSame('https://smoochpage.store/r/ishqstories', $partnerA['bio_url'], 'Partner A bio URL');
assertTrue(str_contains($partnerA['payout_label_masked'], '••••'), 'Payout detail masked');

assertThrowsCode(
    fn() => referralCreatePartner($pdo, 'adm_1', ['instagram_handle' => 'dup', 'display_name' => 'Dup', 'slug' => 'ishqstories'], $T0),
    'slug_taken',
    'Duplicate partner slug rejected'
);
assertThrowsCode(
    fn() => referralCreatePartner($pdo, 'adm_1', ['instagram_handle' => 'bad', 'display_name' => 'Bad', 'slug' => 'admin'], $T0),
    'reserved_slug',
    'Reserved partner slug rejected'
);

$partnerB = referralCreatePartner($pdo, 'adm_1', [
    'instagram_handle' => 'pyarreels',
    'display_name' => 'Pyar Reels',
    'slug' => 'pyarreels',
    'invite_email' => 'partnerb@example.com',
    'default_destination' => '/bouquet',
], $T0);

// 3. Destination allowlist validation
assertThrowsCode(fn() => referralValidateDestinationPath($pdo, 'https://evil.com'), 'invalid_destination', 'External URL rejected');
assertThrowsCode(fn() => referralValidateDestinationPath($pdo, '//evil.com/x'), 'invalid_destination', 'Protocol-relative URL rejected');
assertThrowsCode(fn() => referralValidateDestinationPath($pdo, '/r/ishqstories'), 'invalid_destination', 'Self-referencing /r/ rejected');
assertThrowsCode(fn() => referralValidateDestinationPath($pdo, '/admin'), 'invalid_destination', 'Private /admin route rejected');
assertThrowsCode(fn() => referralValidateDestinationPath($pdo, '/templates/foo?x=1'), 'invalid_destination', 'Query string tampering rejected');
assertThrowsCode(fn() => referralValidateDestinationPath($pdo, '/templates/nonexistent-xyz'), 'destination_not_allowed', 'Unlisted template rejected');

// 4. Campaigns & slug recycling prevention
$campA1 = referralCreateCampaign($pdo, $partnerA, [
    'name' => 'Midnight Birthday Reel',
    'slug' => 'midnight-birthday-reel',
    'channel' => 'reel',
    'destination_path' => '/templates/midnight-birthday-bash',
], $T0);
$campA2 = referralCreateCampaign($pdo, $partnerA, [
    'name' => 'Bouquet Story',
    'slug' => 'bouquet-story',
    'channel' => 'story',
    'destination_path' => '/bouquet',
], $T0);
$campB1 = referralCreateCampaign($pdo, $partnerB, [
    'name' => 'Pyar Bouquet Reel',
    'slug' => 'bouquet-reel',
    'channel' => 'reel',
    'destination_path' => '/bouquet',
], $T0);

// Partner A cannot edit Partner B's campaign
assertThrowsCode(
    fn() => referralUpdateCampaign($pdo, $partnerA, $campB1['id'], ['status' => 'paused'], $T0),
    'campaign_not_found',
    'Partner A cannot mutate Partner B campaign'
);

// Archive campA2 then verify slug cannot be recycled
referralUpdateCampaign($pdo, $partnerA, $campA2['id'], ['status' => 'archived'], $T0 + 10);
assertThrowsCode(
    fn() => referralCreateCampaign($pdo, $partnerA, ['name' => 'Reused', 'slug' => 'bouquet-story', 'destination_path' => '/bouquet'], $T0 + 20),
    'slug_taken',
    'Archived campaign slug cannot be recycled'
);
// Re-create active second reel for Partner A
$campA3 = referralCreateCampaign($pdo, $partnerA, [
    'name' => 'Second Reel',
    'slug' => 'second-reel',
    'channel' => 'reel',
    'destination_path' => '/bouquet',
], $T0 + 25);

// 5. Bot & preview filtering
$uaBrowser = 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 Mobile/15E148 Safari/604.1';
$botClick = referralHandleRedirectClick($pdo, [
    'partner_slug' => 'ishqstories',
    'campaign_slug' => 'midnight-birthday-reel',
    'method' => 'GET',
    'user_agent' => 'WhatsApp/2.23.20 A',
    'ip' => '103.1.2.3',
    'cfg' => $baseCfg,
    'now' => $T0,
]);
assertSame('ineligible_bot', $botClick['outcome'], 'WhatsApp preview is excluded');
assertSame('/templates/midnight-birthday-bash', $botClick['destination'], 'Bot still gets clean destination');
assertTrue($botClick['set_cookie_token'] === null, 'Bot does not receive cookie');

$headClick = referralHandleRedirectClick($pdo, [
    'partner_slug' => 'ishqstories',
    'method' => 'HEAD',
    'user_agent' => $uaBrowser,
    'cfg' => $baseCfg,
    'now' => $T0,
]);
assertSame('ineligible_bot', $headClick['outcome'], 'HEAD request excluded');

// 6. Required 30-day first-click example: Day 1 A -> Day 6 B -> Day 8 Buy (A wins!) -> Day 32 B (B wins!)
$tokV1 = referralGenerateVisitorToken();
$d1 = referralHandleRedirectClick($pdo, [
    'partner_slug' => 'ishqstories',
    'campaign_slug' => 'midnight-birthday-reel',
    'user_agent' => $uaBrowser,
    'ip' => '49.10.20.5',
    'visitor_token' => $tokV1,
    'has_incoming_cookie' => false,
    'cfg' => $baseCfg,
    'now' => $T0,
]);
assertSame('won', $d1['outcome'], 'Day 1 click on Partner A wins');

// Same-partner second reel on Day 3 cannot steal campaign credit!
$d3SamePartner = referralHandleRedirectClick($pdo, [
    'partner_slug' => 'ishqstories',
    'campaign_slug' => 'second-reel',
    'user_agent' => $uaBrowser,
    'ip' => '49.10.20.5',
    'visitor_token' => $tokV1,
    'has_incoming_cookie' => true,
    'cfg' => $baseCfg,
    'now' => $T0 + 3 * 86400,
]);
assertSame('existing_window', $d3SamePartner['outcome'], 'Second reel same partner cannot steal credit');

// Partner B on Day 6 registers qualified visit but does NOT steal!
$d6B = referralHandleRedirectClick($pdo, [
    'partner_slug' => 'pyarreels',
    'campaign_slug' => 'bouquet-reel',
    'user_agent' => $uaBrowser,
    'ip' => '49.10.20.5',
    'visitor_token' => $tokV1,
    'has_incoming_cookie' => true,
    'cfg' => $baseCfg,
    'now' => $T0 + 6 * 86400,
]);
assertSame('existing_window', $d6B['outcome'], 'Partner B on day 6 loses to active A window');
assertTrue($d6B['is_qualified'] === true, 'Partner B still records qualified visit');

// Guest signs in on Day 8 -> reconciles to Alice
$rec = referralReconcileGuestToUser($pdo, 'usr_alice', $tokV1, $T0 + 8 * 86400);
assertSame($partnerA['id'], $rec['partner_id'], 'Alice inherits Partner A claim');
assertSame($campA1['id'], $rec['campaign_id'], 'Alice keeps winning campaign A1 (not second reel)');

// Shared-device check: Bob signs in with same browser cookie -> MUST NOT leak Alice's claim!
$bobRec = referralReconcileGuestToUser($pdo, 'usr_bob', $tokV1, $T0 + 8 * 86400 + 60);
assertTrue($bobRec === null, 'Bob cannot inherit Alice visitor claim on shared device');

// Blocked cookies: safe redirect, no claim
$noCookie = referralHandleRedirectClick($pdo, [
    'partner_slug' => 'pyarreels',
    'campaign_slug' => 'bouquet-reel',
    'user_agent' => $uaBrowser,
    'ip' => '49.10.99.9',
    'cookies_allowed' => false,
    'cfg' => $baseCfg,
    'now' => $T0,
]);
assertSame('cookie_missing', $noCookie['outcome'], 'Blocked cookie click records cookie_missing without crashing');

// Exact 30-day boundary check: at T0 + 2592000 window has EXPIRED!
$atExpiry = referralGetActiveClaimForCheckout($pdo, 'usr_alice', $tokV1, $T0 + 30 * 86400);
assertTrue($atExpiry === null, 'Claim expired at exact 30×24h boundary');
$oneSecBefore = referralGetActiveClaimForCheckout($pdo, 'usr_alice', $tokV1, $T0 + 30 * 86400 - 1);
assertSame($partnerA['id'], $oneSecBefore['partner_id'], 'Claim still active 1s before expiry');

// Partner B click on Day 32 starts new window for Alice
$d32B = referralHandleRedirectClick($pdo, [
    'partner_slug' => 'pyarreels',
    'campaign_slug' => 'bouquet-reel',
    'user_agent' => $uaBrowser,
    'ip' => '49.10.20.5',
    'visitor_token' => $tokV1,
    'has_incoming_cookie' => true,
    'authenticated_user_id' => 'usr_alice',
    'cfg' => $baseCfg,
    'now' => $T0 + 32 * 86400,
]);
assertSame('won', $d32B['outcome'], 'Partner B wins new window on Day 32 after A expired');

// 7. Earlier account claim beats later guest click
$tokLater = referralGenerateVisitorToken();
referralHandleRedirectClick($pdo, [
    'partner_slug' => 'ishqstories',
    'campaign_slug' => 'midnight-birthday-reel',
    'user_agent' => $uaBrowser,
    'visitor_token' => $tokLater,
    'has_incoming_cookie' => false,
    'cfg' => $baseCfg,
    'now' => $T0 + 33 * 86400,
]);
$aliceMerged = referralReconcileGuestToUser($pdo, 'usr_alice', $tokLater, $T0 + 33 * 86400 + 10);
assertSame($partnerB['id'], $aliceMerged['partner_id'], 'Earlier account claim (B day 32) beats later guest click (A day 33)');

// 8. Commerce: Order snapshot on Day 8 (A), verify missing fee, webhook supplies fee+GST (352 incl. 54 tax), duplicate webhook ignored!
$snapA = referralSnapshotOrderAttribution($pdo, [
    'order_source' => 'template',
    'order_id' => 'order_SHARED001',
    'user_id' => 'usr_alice',
    'order_type' => 'template',
    'product_slug' => 'midnight-birthday-bash',
    'amount_paise' => 14900,
    'cfg' => $baseCfg,
    'now' => $T0 + 8 * 86400, // wait: Alice currently has B day 32 in user table; use usr_guest for clean A snapshot!
]);
$tokG = referralGenerateVisitorToken();
referralHandleRedirectClick($pdo, [
    'partner_slug' => 'ishqstories',
    'campaign_slug' => 'midnight-birthday-reel',
    'user_agent' => $uaBrowser,
    'visitor_token' => $tokG,
    'authenticated_user_id' => 'usr_guest',
    'cfg' => $baseCfg,
    'now' => $T0,
]);
// Template order created on Day 8 (14900 paise)
$tSnap = referralSnapshotOrderAttribution($pdo, [
    'order_source' => 'template',
    'order_id' => 'order_COMPOUND_1',
    'user_id' => 'usr_guest',
    'order_type' => 'template',
    'product_slug' => 'midnight-birthday-bash',
    'amount_paise' => 14900,
    'cfg' => $baseCfg,
    'now' => $T0 + 8 * 86400,
]);
assertSame($partnerA['id'], $tSnap['partner_id'], 'Template order attributed to A');

// Bouquet order with SAME order_id string (compound identity check!)
$bSnap = referralSnapshotOrderAttribution($pdo, [
    'order_source' => 'bouquet',
    'order_id' => 'order_COMPOUND_1',
    'user_id' => 'usr_guest',
    'order_type' => 'bouquet',
    'product_slug' => '3d-bouquet',
    'amount_paise' => 20000,
    'cfg' => $baseCfg,
    'now' => $T0 + 9 * 86400,
]);
assertSame($partnerA['id'], $bSnap['partner_id'], 'Bouquet order with same order_id tracked independently');

// Excluded order types: subscription, legacy_plan, free
$subSnap = referralSnapshotOrderAttribution($pdo, [
    'order_source' => 'template', 'order_id' => 'order_SUB1', 'user_id' => 'usr_guest',
    'order_type' => 'subscription', 'amount_paise' => 24900, 'cfg' => $baseCfg, 'now' => $T0 + 10,
]);
assertSame(0, (int)$subSnap['is_eligible'], 'Subscription excluded from commission');
assertSame('ineligible_product', $subSnap['ineligible_reason'], 'Subscription reason recorded');

$freeSnap = referralSnapshotOrderAttribution($pdo, [
    'order_source' => 'template', 'order_id' => 'order_FREE1', 'user_id' => 'usr_guest',
    'order_type' => 'template', 'amount_paise' => 0, 'cfg' => $baseCfg, 'now' => $T0 + 10,
]);
assertSame(0, (int)$freeSnap['is_eligible'], 'Free order excluded');

// Self-referral check
$tokSelf = referralGenerateVisitorToken();
$selfClick = referralHandleRedirectClick($pdo, [
    'partner_slug' => 'ishqstories',
    'user_agent' => $uaBrowser,
    'visitor_token' => $tokSelf,
    'authenticated_user_id' => 'usr_a',
    'cfg' => $baseCfg,
    'now' => $T0,
]);
assertSame('ineligible_self', $selfClick['outcome'], 'Authenticated self-click flagged ineligible_self');
// Even if partner somehow had an old guest claim, order snapshot blocks self-referral
referralAttemptFirstClickClaim($pdo, 'user', 'usr_a', $partnerA['id'], $campA1['id'], 'rck_self_x', $T0, 2592000, 3000, 1, null);
$selfSnap = referralSnapshotOrderAttribution($pdo, [
    'order_source' => 'template', 'order_id' => 'order_SELF1', 'user_id' => 'usr_a',
    'order_type' => 'template', 'amount_paise' => 14900, 'cfg' => $baseCfg, 'now' => $T0 + 60,
]);
assertSame(0, (int)$selfSnap['is_eligible'], 'Self-referral order marked ineligible');
assertSame('self_referral', $selfSnap['ineligible_reason'], 'Self-referral reason recorded');

// Settle template order AFTER window expiry (Day 31) with MISSING fee first!
referralRecordOrderCaptured($pdo, [
    'order_source' => 'template',
    'order_id' => 'order_COMPOUND_1',
    'payment_id' => 'pay_TPL1',
    'captured_paise' => 14900,
    'gateway_fee_paise' => null,
    'now' => $T0 + 31 * 86400, // after 30d window expired!
]);
$dashWait = referralGetPartnerDashboard($pdo, $partnerA, ['from' => gmdate('Y-m-d', $T0 - 86400), 'to' => gmdate('Y-m-d', $T0 + 40 * 86400)], $T0 + 31 * 86400);
assertSame(0, $dashWait['balances']['available_paise'], 'Missing fee order NOT payable');
assertTrue($dashWait['balances']['estimated_paise'] > 0, 'Missing fee order shows estimate separately');

// Webhook now delivers ACTUAL Razorpay fee=352 (incl. tax=54) — MUST NOT subtract tax twice!
$capRes = referralRecordOrderCaptured($pdo, [
    'order_source' => 'template',
    'order_id' => 'order_COMPOUND_1',
    'payment_id' => 'pay_TPL1',
    'captured_paise' => 14900,
    'gateway_fee_paise' => 352,
    'gateway_tax_paise' => 54,
    'fee_source' => 'razorpay_webhook',
    'settlement_id' => 'setl_123',
    'now' => $T0 + 31 * 86400 + 60,
]);
assertSame(4364, $capRes['commission_paise'], 'Template commission exactly ₹43.64 (4364 paise)');

// Duplicate capture webhook MUST NOT double-credit!
referralRecordOrderCaptured($pdo, [
    'order_source' => 'template',
    'order_id' => 'order_COMPOUND_1',
    'payment_id' => 'pay_TPL1',
    'captured_paise' => 14900,
    'gateway_fee_paise' => 352,
    'gateway_tax_paise' => 54,
    'now' => $T0 + 31 * 86400 + 120,
]);
$ledCount = (int)$pdo->query("SELECT COUNT(*) FROM referral_commission_ledger WHERE order_source='template' AND order_id='order_COMPOUND_1'")->fetchColumn();
assertSame(1, $ledCount, 'Duplicate webhook creates exactly 1 earning entry');

// Settle bouquet order with coupon-discounted capture ₹100.00 (10000) fee 236 (incl. tax 36) -> net 9764 * 30% = 2929.2 -> 2929 paise
$bqCap = referralRecordOrderCaptured($pdo, [
    'order_source' => 'bouquet',
    'order_id' => 'order_COMPOUND_1',
    'payment_id' => 'pay_BQ1',
    'captured_paise' => 10000,
    'gateway_fee_paise' => 236,
    'gateway_tax_paise' => 36,
    'now' => $T0 + 9 * 86400 + 60,
]);
assertSame(2929, $bqCap['commission_paise'], 'Bouquet commission exact paise (2929)');

// 9. Partial, multiple, duplicate refunds BEFORE payout + hold release + payout lifecycle!
$rf1 = referralRecordRefund($pdo, [
    'order_source' => 'bouquet', 'order_id' => 'order_COMPOUND_1', 'payment_id' => 'pay_BQ1',
    'refund_id' => 'rfnd_BQ_1', 'refund_amount_paise' => 4000, 'fee_credit_paise' => 0, 'now' => $T0 + 10 * 86400,
]);
// Remaining = 6000, effective fee = 236, net = 5764, 30% = 1729.2 -> 1729; delta = 1729 - 2929 = -1200
assertSame(1729, $rf1['recognized_commission_paise'], 'Partial bouquet refund recalculates exact commission 1729');
assertSame(-1200, $rf1['delta_paise'], 'Partial bouquet refund adjustment delta = -1200');

// Duplicate refund event ignored
$rf1Dup = referralRecordRefund($pdo, [
    'order_source' => 'bouquet', 'order_id' => 'order_COMPOUND_1', 'payment_id' => 'pay_BQ1',
    'refund_id' => 'rfnd_BQ_1', 'refund_amount_paise' => 4000, 'now' => $T0 + 10 * 86400 + 10,
]);
assertSame(true, $rf1Dup['duplicate'], 'Duplicate refund webhook ignored');

// Dispute open holds template earning; dispute won restores it
$dispOpen = referralRecordDisputeEvent($pdo, ['kind' => 'open', 'dispute_id' => 'disp_1', 'payment_id' => 'pay_TPL1', 'now' => $T0 + 32 * 86400]);
assertSame('open', $dispOpen['dispute_status'], 'Dispute opened');
$tplSt = (string)$pdo->query("SELECT status FROM referral_commission_ledger WHERE order_source='template' AND order_id='order_COMPOUND_1'")->fetchColumn();
assertSame('held_dispute', $tplSt, 'Dispute holds unpaid commission');
referralRecordDisputeEvent($pdo, ['kind' => 'won', 'dispute_id' => 'disp_1', 'payment_id' => 'pay_TPL1', 'now' => $T0 + 33 * 86400]);

// Release holds after 14d (simulate T0 + 60d)
$jobNow = $T0 + 60 * 86400;
$job1 = referralRunMaintenanceJob($pdo, 'referral_reconcile', 120, $jobNow);
assertSame('ok', $job1['status'], 'Maintenance job succeeded');

// Available balance should be 4364 (template) + 2929 (bouquet) - 1200 (partial refund) = 6093 paise
$availBefore = (int)$pdo->query("SELECT SUM(amount_paise) FROM referral_commission_ledger WHERE partner_id='{$partnerA['id']}' AND status='available'")->fetchColumn();
assertSame(6093, $availBefore, 'Available balance equals exact sum 6093 paise');

// Real payouts fail-closed until enabled
assertThrowsCode(
    fn() => referralPreparePayoutBatch($pdo, 'adm_1', ['period_start' => $T0, 'period_end' => $jobNow, 'min_payout_paise' => 0], $jobNow),
    'payouts_disabled',
    'Live payouts blocked by fail-closed config flag'
);

// Enable payouts in config/policy for payout lifecycle verification
$payoutCfg = array_merge($baseCfg, ['partner_payouts_enabled' => true]);
referralUpdatePolicy($pdo, 'adm_1', ['payouts_enabled' => true, 'commission_bps' => 2500, 'reason' => 'Test policy v2'], $jobNow);
// Policy change MUST NOT recalculate past order (4364 unchanged!)
assertSame(4364, (int)$pdo->query("SELECT recognized_commission_paise FROM referral_order_attributions WHERE order_source='template' AND order_id='order_COMPOUND_1'")->fetchColumn(), 'Policy v2 does not recalculate past orders');

$batch1 = referralPreparePayoutBatch($pdo, 'adm_1', [
    'batch_key' => 'test_batch_1',
    'period_start' => $T0,
    'period_end' => $jobNow,
    'min_payout_paise' => 0,
], $jobNow, $payoutCfg);
assertSame(6093, $batch1['total_paise'], 'Batch total equals exact 6093 paise');

// Duplicate batch key rejected
assertThrowsCode(
    fn() => referralPreparePayoutBatch($pdo, 'adm_1', ['batch_key' => 'test_batch_1', 'period_start' => $T0, 'period_end' => $jobNow, 'min_payout_paise' => 0], $jobNow, $payoutCfg),
    'duplicate_batch',
    'Duplicate batch prevented'
);

// Cancel batch releases entries cleanly back to available
referralTransitionPayoutBatch($pdo, 'adm_1', $batch1['id'], 'cancel', ['reason' => 'QA test cancel'], $jobNow + 10, $payoutCfg);
$availAfterCancel = (int)$pdo->query("SELECT SUM(amount_paise) FROM referral_commission_ledger WHERE partner_id='{$partnerA['id']}' AND status='available'")->fetchColumn();
assertSame(6093, $availAfterCancel, 'Cancelled batch releases entries back to available');

// Re-prepare, approve, fail, retry, mark paid (requires UTR!)
$batch2 = referralPreparePayoutBatch($pdo, 'adm_1', [
    'batch_key' => 'test_batch_2',
    'period_start' => $T0,
    'period_end' => $jobNow,
    'min_payout_paise' => 0,
], $jobNow + 20, $payoutCfg);
referralTransitionPayoutBatch($pdo, 'adm_1', $batch2['id'], 'approve', [], $jobNow + 30, $payoutCfg);
referralTransitionPayoutBatch($pdo, 'adm_1', $batch2['id'], 'fail', ['reason' => 'UPI timeout'], $jobNow + 40, $payoutCfg);
referralTransitionPayoutBatch($pdo, 'adm_1', $batch2['id'], 'retry', [], $jobNow + 50, $payoutCfg);
assertThrowsCode(
    fn() => referralTransitionPayoutBatch($pdo, 'adm_1', $batch2['id'], 'mark_paid', ['payout_reference' => ''], $jobNow + 60, $payoutCfg),
    'reference_required',
    'Mark paid requires real-world payment reference'
);
referralTransitionPayoutBatch($pdo, 'adm_1', $batch2['id'], 'mark_paid', ['payout_reference' => 'UTR202612210001'], $jobNow + 60, $payoutCfg);

// Paid batch is immutable
assertThrowsCode(
    fn() => referralTransitionPayoutBatch($pdo, 'adm_1', $batch2['id'], 'cancel', ['reason' => 'Should fail'], $jobNow + 70, $payoutCfg),
    'batch_immutable',
    'Paid batch cannot be cancelled or modified'
);

// Full refund AFTER payout creates negative `available` adjustment (-4364) for next statement!
$postRf = referralRecordRefund($pdo, [
    'order_source' => 'template', 'order_id' => 'order_COMPOUND_1', 'payment_id' => 'pay_TPL1',
    'refund_id' => 'rfnd_TPL_FULL', 'refund_amount_paise' => 14900, 'now' => $jobNow + 100,
]);
assertSame(-4364, $postRf['delta_paise'], 'Post-payout full refund creates -4364 clawback adjustment');
$nextAvail = (int)$pdo->query("SELECT SUM(amount_paise) FROM referral_commission_ledger WHERE partner_id='{$partnerA['id']}' AND status='available'")->fetchColumn();
assertSame(-4364, $nextAvail, 'Clawback waits in available balance for next statement');

// 10. CSV formula injection sanitization & PII check
assertSame("'=SUM(A1:A2)", referralSanitizeCsvCell('=SUM(A1:A2)'), 'Formula = neutralized');
assertSame("'+cmd", referralSanitizeCsvCell('+cmd'), 'Formula + neutralized');
assertSame("'-1+1", referralSanitizeCsvCell('-1+1'), 'Formula - neutralized');
assertSame("'@evil", referralSanitizeCsvCell('@evil'), 'Formula @ neutralized');
$csv = referralExportPartnerCsv($pdo, $partnerA, ['from' => gmdate('Y-m-d', $T0 - 86400), 'to' => gmdate('Y-m-d', $jobNow + 86400)]);
assertTrue(!str_contains($csv, 'guest@example.com'), 'Partner CSV leaks no customer email');
assertTrue(!str_contains($csv, 'partnera@example.com'), 'Partner CSV leaks no email');
assertTrue(str_contains($csv, 'order_CO••••ND_1'), 'Partner CSV uses masked order reference');

// 11. Maintenance job overlap lease guard
$pdo->exec("INSERT OR REPLACE INTO referral_job_runs (job_name, lease_token, lease_expires_at, last_status) VALUES ('referral_reconcile','tok_lock'," . ($jobNow + 9999) . ",'running')");
$locked = referralRunMaintenanceJob($pdo, 'referral_reconcile', 60, $jobNow + 100);
assertSame('already_running', $locked['status'], 'Overlapping cron run prevented by DB lease');

// 12. Fail-closed tracking flag disables new clicks while keeping balances intact
$flagOff = referralHandleRedirectClick($pdo, [
    'partner_slug' => 'ishqstories',
    'user_agent' => $uaBrowser,
    'visitor_token' => referralGenerateVisitorToken(),
    'cfg' => ['partner_referrals_enabled' => false],
    'now' => $jobNow + 200,
]);
assertSame('ineligible_flag_off', $flagOff['outcome'], 'Flag off stops new attribution');
assertSame('/templates/midnight-birthday-bash', $flagOff['destination'], 'Flag off still redirects visitor cleanly');
assertSame(6093, (int)$pdo->query("SELECT SUM(amount_paise) FROM referral_commission_ledger WHERE partner_id='{$partnerA['id']}' AND status='paid'")->fetchColumn(), 'Paid balance preserved when flag turned off');

putenv('PARTNER_PAYOUTS_ENABLED');
echo "instagram_partner_referral_test: {$passed} passed, {$failed} failed\n";
exit($failed > 0 ? 1 : 0);
