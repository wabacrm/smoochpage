<?php
declare(strict_types=1);

// Comprehensive executable test suite for SmoochPage Instagram Partner Referral System (v2)
// Covers: 30d first-click attribution, integer-paise math, settlement-gated zero-hold payouts,
// continuous every-2-days IST cadence, zero minimum (1 paisa qualifies), bouquet refund fix,
// disputes, CSV formula safety, PII privacy, concurrency guard, and fail-closed flags.

// Turn warnings into exceptions just like public/api/lib/bootstrap.php in production!
set_error_handler(static function (int $severity, string $message, string $file, int $line): bool {
    if (!(error_reporting() & $severity)) {
        return false;
    }
    throw new ErrorException($message, 0, $severity, $file, $line);
});

require_once dirname(__DIR__) . '/public/api/lib/referrals.php';
require_once dirname(__DIR__) . '/public/api/lib/bouquet_payments.php';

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

    // Bouquet tables for refund regression test
    $bqSql = file_get_contents(dirname(__DIR__) . '/public/api/migrations/bouquet-studio-migration.sql');
    $bqSql = preg_replace('/--.*$/m', '', $bqSql);
    $bqSql = preg_replace('/ENGINE=InnoDB[^;]*/i', '', $bqSql);
    $bqSql = preg_replace('/ENUM\([^)]+\)/i', 'TEXT', $bqSql);
    $bqSql = preg_replace('/TINYINT\(\d+\)/i', 'INTEGER', $bqSql);
    $bqSql = preg_replace('/INT\s+UNSIGNED/i', 'INTEGER', $bqSql);
    $bqSql = preg_replace('/\bLONGTEXT\b/i', 'TEXT', $bqSql);
    $bqSql = preg_replace('/,\s*UNIQUE KEY\s+`[^`]+`\s*\(([^)]+)\)/i', ', UNIQUE ($1)', $bqSql);
    $bqSql = preg_replace('/,\s*KEY\s+`[^`]+`\s*\([^)]+\)/i', '', $bqSql);
    foreach (explode(';', $bqSql) as $stmt) {
        $stmt = trim($stmt);
        if ($stmt !== '') $pdo->exec($stmt);
    }

    // Referral tables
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
        if ($stmt !== '') $pdo->exec($stmt);
    }

    $pdo->exec("INSERT INTO users VALUES ('adm_1','admin@smoochpage.store','Admin','admin',1700000000)");
    $pdo->exec("INSERT INTO users VALUES ('usr_a','partnera@example.com','Partner A','customer',1700000000)");
    $pdo->exec("INSERT INTO users VALUES ('usr_b','partnerb@example.com','Partner B','customer',1700000000)");
    $pdo->exec("INSERT INTO users VALUES ('usr_tiny','tiny@example.com','Tiny Partner','customer',1700000000)");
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
    'partner_payout_anchor_ist' => '2026-12-22 09:00:00',
];
$payoutCfg = array_merge($baseCfg, ['partner_payouts_enabled' => true]);
$T0 = 1766000000;
$uaBrowser = 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 Mobile/15E148 Safari/604.1';

// 1. Policy defaults: ZERO hold, every 2 days IST, NO minimum payout!
$pol = referralGetPolicy($pdo);
assertSame(3000, $pol['commission_bps'], 'Default commission is 3000 bps (30%)');
assertSame(0, $pol['hold_days'], 'Default hold_days is 0 (zero extra hold after settlement)');
assertSame(2, $pol['payout_interval_days'], 'Default payout_interval_days is 2');
assertSame(0, $pol['min_payout_paise'], 'Default min_payout_paise is 0 (no minimum)');
assertSame(false, $pol['payouts_enabled'], 'Default payouts_enabled is false');

// 2. Exact integer-paise arithmetic (₹149.00 - ₹3.52 = ₹145.48 -> ₹43.64)
$ex = referralComputeNetOrderCommission(14900, 0, 352, 0, 3000);
assertSame(14548, $ex['net_eligible_base_paise'], 'Net base ₹149.00 - ₹3.52 = ₹145.48');
assertSame(4364, $ex['commission_paise'], '30% of ₹145.48 = ₹43.64 (4364 paise)');
assertSame(0, referralComputeNetOrderCommission(14900, 14900, 352, 0, 3000)['commission_paise'], 'Full refund caps commission at 0');

// 3. Continuous every-2-days IST cadence across month & year boundaries!
$ist = new DateTimeZone('Asia/Kolkata');
$dec30 = (new DateTimeImmutable('2026-12-30 09:00:00', $ist))->getTimestamp();
$jan01 = referralComputeNextDueAfterAnchor('2026-12-30 09:00:00', 2, $dec30);
assertSame('2027-01-01 09:00:00', (new DateTimeImmutable('@' . $jan01))->setTimezone($ist)->format('Y-m-d H:i:s'), 'Crosses year boundary Dec 30 -> Jan 01');
$jan29 = (new DateTimeImmutable('2027-01-29 09:00:00', $ist))->getTimestamp();
$jan31 = referralComputeNextDueAfterAnchor('2026-12-30 09:00:00', 2, $jan29);
assertSame('2027-01-31 09:00:00', (new DateTimeImmutable('@' . $jan31))->setTimezone($ist)->format('Y-m-d H:i:s'), 'Continuous 48h grid hits Jan 29 -> Jan 31');
$feb02 = referralComputeNextDueAfterAnchor('2026-12-30 09:00:00', 2, $jan31);
assertSame('2027-02-02 09:00:00', (new DateTimeImmutable('@' . $feb02))->setTimezone($ist)->format('Y-m-d H:i:s'), 'Continuous 48h grid crosses 31-day Jan: Jan 31 -> Feb 02');
$feb26 = (new DateTimeImmutable('2027-02-26 09:00:00', $ist))->getTimestamp();
$feb28 = referralComputeNextDueAfterAnchor('2026-12-30 09:00:00', 2, $feb26);
$mar02 = referralComputeNextDueAfterAnchor('2026-12-30 09:00:00', 2, $feb28);
assertSame('2027-03-02 09:00:00', (new DateTimeImmutable('@' . $mar02))->setTimezone($ist)->format('Y-m-d H:i:s'), 'Continuous 48h grid crosses 28-day Feb: Feb 28 -> Mar 02');

// 4. Partners, slug reservation, allowlist, bots, 30d first-click attribution
$partnerA = referralCreatePartner($pdo, 'adm_1', [
    'instagram_handle' => '@IshqStories', 'display_name' => 'Ishq Stories', 'slug' => 'ishqstories',
    'invite_email' => 'partnera@example.com', 'default_destination' => '/templates/midnight-birthday-bash',
    'payout_method' => 'upi', 'payout_detail' => 'ishq@okaxis',
], $T0);
assertSame('invited', $partnerA['status'], 'Invited partner starts in invited state (not auto-active)');
assertTrue($partnerA['user_id'] === null, 'Invited partner user_id stays null until accepted');
$invA = referralIssuePartnerInvite($pdo, $partnerA['id'], $T0);
assertTrue(referralGetPartnerByUser($pdo, ['id' => 'usr_a', 'email' => 'partnera@example.com']) === null, 'Invited partner is NOT silently auto-activated on login');
assertThrowsCode(
    fn() => referralAcceptPartnerInvite($pdo, ['id' => 'usr_bob', 'email' => 'bob@example.com'], $invA['token'], $T0 + 10),
    'invite_email_mismatch',
    'Wrong email cannot accept partner invite'
);
$partnerA = referralAcceptPartnerInvite($pdo, ['id' => 'usr_a', 'email' => 'partnera@example.com'], $invA['token'], $T0 + 10);
assertSame('active', $partnerA['status'], 'Accepted partner becomes active');
assertSame('usr_a', $partnerA['user_id'], 'Accepted partner links to verified user_id');

$partnerB = referralCreatePartner($pdo, 'adm_1', [
    'instagram_handle' => 'pyarreels', 'display_name' => 'Pyar Reels', 'slug' => 'pyarreels',
    'invite_email' => 'partnerb@example.com', 'default_destination' => '/bouquet', 'status' => 'active',
], $T0);
$partnerTiny = referralCreatePartner($pdo, 'adm_1', [
    'instagram_handle' => 'tinyreels', 'display_name' => 'Tiny Reels', 'slug' => 'tinyreels',
    'invite_email' => 'tiny@example.com', 'default_destination' => '/templates/midnight-birthday-bash', 'status' => 'active',
], $T0);

assertThrowsCode(fn() => referralCreatePartner($pdo, 'adm_1', ['instagram_handle' => 'x', 'display_name' => 'X', 'slug' => 'admin'], $T0), 'reserved_slug', 'Reserved slug blocked');
assertThrowsCode(fn() => referralValidateDestinationPath($pdo, '//evil.com'), 'invalid_destination', 'Protocol-relative destination blocked');
assertThrowsCode(fn() => referralValidateDestinationPath($pdo, '/r/ishqstories'), 'invalid_destination', 'Self-referential redirect blocked');

$campA1 = referralCreateCampaign($pdo, $partnerA, ['name' => 'Midnight Reel', 'slug' => 'midnight-reel', 'destination_path' => '/templates/midnight-birthday-bash'], $T0);
$campA2 = referralCreateCampaign($pdo, $partnerA, ['name' => 'Second Reel', 'slug' => 'second-reel', 'destination_path' => '/bouquet'], $T0);
$campB1 = referralCreateCampaign($pdo, $partnerB, ['name' => 'Bouquet Reel', 'slug' => 'bouquet-reel', 'destination_path' => '/bouquet'], $T0);

assertThrowsCode(fn() => referralUpdateCampaign($pdo, $partnerA, $campB1['id'], ['status' => 'paused'], $T0), 'campaign_not_found', 'Partner A cannot modify Partner B campaign');

$botClick = referralHandleRedirectClick($pdo, ['partner_slug' => 'ishqstories', 'campaign_slug' => 'midnight-reel', 'user_agent' => 'WhatsApp/2.23', 'cfg' => $baseCfg, 'now' => $T0]);
assertSame('ineligible_bot', $botClick['outcome'], 'Bot preview filtered');

// Day 1 A -> Day 3 A reel 2 -> Day 6 B -> Guest login Alice -> Shared device Bob blocked -> Day 30 exact boundary
$tokV1 = referralGenerateVisitorToken();
assertSame('won', referralHandleRedirectClick($pdo, ['partner_slug' => 'ishqstories', 'campaign_slug' => 'midnight-reel', 'user_agent' => $uaBrowser, 'visitor_token' => $tokV1, 'cfg' => $baseCfg, 'now' => $T0])['outcome'], 'Day 1 A wins');
assertSame('existing_window', referralHandleRedirectClick($pdo, ['partner_slug' => 'ishqstories', 'campaign_slug' => 'second-reel', 'user_agent' => $uaBrowser, 'visitor_token' => $tokV1, 'has_incoming_cookie' => true, 'cfg' => $baseCfg, 'now' => $T0 + 3 * 86400])['outcome'], 'Same-partner second reel cannot steal');
assertSame('existing_window', referralHandleRedirectClick($pdo, ['partner_slug' => 'pyarreels', 'campaign_slug' => 'bouquet-reel', 'user_agent' => $uaBrowser, 'visitor_token' => $tokV1, 'has_incoming_cookie' => true, 'cfg' => $baseCfg, 'now' => $T0 + 6 * 86400])['outcome'], 'Partner B on day 6 cannot steal');
$aliceClaim = referralReconcileGuestToUser($pdo, 'usr_alice', $tokV1, $T0 + 8 * 86400);
assertSame($partnerA['id'], $aliceClaim['partner_id'], 'Alice inherits Partner A');
assertSame($campA1['id'], $aliceClaim['campaign_id'], 'Alice keeps winning campaign A1');
assertTrue(referralReconcileGuestToUser($pdo, 'usr_bob', $tokV1, $T0 + 8 * 86400 + 30) === null, 'Shared device does not leak Alice claim to Bob');
assertTrue(referralGetActiveClaimForCheckout($pdo, 'usr_alice', $tokV1, $T0 + 30 * 86400) === null, 'Exact 30d expiry instant ends window');

// 5. Settlement-gated template journey: captured + unsettled stays awaiting_settlement EVEN AFTER 2+ DAYS!
$tplSnap = referralSnapshotOrderAttribution($pdo, [
    'order_source' => 'template', 'order_id' => 'order_TPL_149', 'user_id' => 'usr_alice',
    'order_type' => 'template', 'product_slug' => 'midnight-birthday-bash',
    'amount_paise' => 14900, 'cfg' => $baseCfg, 'now' => $T0 + 8 * 86400,
]);
assertSame($partnerA['id'], $tplSnap['partner_id'], 'Template order attributed to A');

// Capture with actual Razorpay webhook fee=352 (incl. GST 54), NOT YET SETTLED!
$cap = referralRecordOrderCaptured($pdo, [
    'order_source' => 'template', 'order_id' => 'order_TPL_149', 'payment_id' => 'pay_TPL_149',
    'captured_paise' => 14900, 'gateway_fee_paise' => 352, 'gateway_tax_paise' => 54,
    'fee_source' => 'razorpay_webhook', 'now' => $T0 + 8 * 86400 + 10,
]);
assertSame(4364, $cap['commission_paise'], 'Exact ₹43.64 calculated');
assertSame('awaiting_settlement', $cap['entry_status'], 'Captured+fee-known but unsettled MUST stay awaiting_settlement');

// Even 5 days later, still unsettled -> maintenance job MUST NOT promote it!
referralReleaseMaturedHolds($pdo, $T0 + 13 * 86400);
$stStillWait = (string)$pdo->query("SELECT status FROM referral_commission_ledger WHERE order_source='template' AND order_id='order_TPL_149'")->fetchColumn();
assertSame('awaiting_settlement', $stStillWait, 'Unsettled order stays awaiting_settlement even after 5 days');

// Confirm settlement via Razorpay recon import (`credit = amount - fee - tax` -> 14900 - 14548 = 352)
$setlImport = referralImportSettlementReportRows($pdo, [
    [
        'entity_id' => 'pay_TPL_149', 'type' => 'payment', 'amount' => 14900,
        'fee' => 298, 'tax' => 54, 'credit' => 14548, 'settled' => true,
        'settled_at' => $T0 + 10 * 86400, 'settlement_id' => 'setl_RZP_001', 'settlement_utr' => 'UTR_RZP_001',
    ],
    // Duplicate row should be skipped as duplicate
    [
        'entity_id' => 'pay_TPL_149', 'type' => 'payment', 'amount' => 14900,
        'fee' => 298, 'tax' => 54, 'credit' => 14548, 'settled' => true,
        'settled_at' => $T0 + 10 * 86400, 'settlement_id' => 'setl_RZP_001',
    ],
    // Unmatched row should be flagged in ops queue (never matched by amount alone!)
    [
        'entity_id' => 'pay_UNKNOWN_999', 'type' => 'payment', 'amount' => 14900,
        'fee' => 298, 'tax' => 54, 'credit' => 14548, 'settled' => true,
        'settled_at' => $T0 + 10 * 86400, 'settlement_id' => 'setl_RZP_001',
    ],
], 'razorpay_recon_api', 'adm_1', 'Test recon import', $T0 + 10 * 86400);
assertSame(1, $setlImport['matched'], 'Recon import matched 1 payment');
assertSame(1, $setlImport['duplicates'], 'Recon import skipped 1 duplicate');
assertSame(1, $setlImport['unmatched'], 'Recon import flagged 1 unmatched');

$stNowAvail = (string)$pdo->query("SELECT status FROM referral_commission_ledger WHERE order_source='template' AND order_id='order_TPL_149'")->fetchColumn();
assertSame('available', $stNowAvail, 'Confirming settlement makes commission IMMEDIATELY available (0 hold!)');

// 6. Settled with MISSING fee ALSO stays pending and explains why!
referralSnapshotOrderAttribution($pdo, [
    'order_source' => 'template', 'order_id' => 'order_MISS_FEE', 'user_id' => 'usr_alice',
    'order_type' => 'template', 'product_slug' => 'midnight-birthday-bash',
    'amount_paise' => 14900, 'cfg' => $baseCfg, 'now' => $T0 + 10 * 86400,
]);
referralRecordOrderCaptured($pdo, [
    'order_source' => 'template', 'order_id' => 'order_MISS_FEE', 'payment_id' => 'pay_MISS_FEE',
    'captured_paise' => 14900, 'gateway_fee_paise' => null, 'now' => $T0 + 10 * 86400 + 5,
]);
referralConfirmOrderSettlement($pdo, [
    'payment_id' => 'pay_MISS_FEE', 'settlement_id' => 'setl_RZP_002',
    'settled_at' => $T0 + 11 * 86400, 'source' => 'admin_settlement_report',
    'admin_user_id' => 'adm_1', 'note' => 'Settled without fee breakdown', 'now' => $T0 + 11 * 86400,
]);
$missRow = $pdo->query("SELECT * FROM referral_order_attributions WHERE order_id='order_MISS_FEE'")->fetch(PDO::FETCH_ASSOC);
assertTrue(str_contains((string)referralComputeOrderBatchBlockReason($missRow), 'awaiting actual Razorpay fee'), 'Settled-but-missing-fee explains why excluded');
// Now supply fee -> becomes available immediately!
$missFeeDone = referralReconcileOrderFee($pdo, 'template', 'order_MISS_FEE', 352, 54, 'admin_manual', 'setl_RZP_002', 'adm_1', 'Fee from Razorpay CSV', $T0 + 11 * 86400 + 10);
assertSame('available', $missFeeDone['entry_status'], 'Fee confirmation on already-settled order makes it immediately available');

// 7. Positive ONE-PAISA balance IS included; ZERO / NEGATIVE balances produce NO transfer!
$pdo->prepare(
    "INSERT INTO referral_commission_ledger (id, idempotency_key, partner_id, campaign_id, order_source, order_id, entry_type, amount_paise, is_estimate, is_test, status, reason, created_at)
     VALUES ('rcl_1p','test:1paisa',?,?,'template','order_1p','earning',1,0,0,'available','1 paisa test',?)"
)->execute([$partnerTiny['id'], $campA1['id'], $T0]);
$pdo->prepare(
    "INSERT INTO referral_commission_ledger (id, idempotency_key, partner_id, campaign_id, order_source, order_id, entry_type, amount_paise, is_estimate, is_test, status, reason, created_at)
     VALUES ('rcl_neg','test:neg',?,?,'template','order_neg','refund_adjustment',-500,0,0,'available','Negative carryforward',?)"
)->execute([$partnerB['id'], $campB1['id'], $T0]);

referralUpdatePolicy($pdo, 'adm_1', ['payouts_enabled' => true, 'payout_anchor_ist' => '2026-12-22 09:00:00', 'reason' => 'Enable for test cadence'], $T0);
$batch1p = referralPreparePayoutBatch($pdo, 'adm_1', ['batch_key' => 'qa_1p_test', 'period_start' => $T0 - 86400, 'period_end' => $T0 + 20 * 86400], $T0 + 12 * 86400, $payoutCfg);
$tinyIncluded = false;
$negIncluded = false;
foreach ($batch1p['items'] as $it) {
    if ($it['partner_id'] === $partnerTiny['id'] && $it['net_payout_paise'] === 1) $tinyIncluded = true;
    if ($it['partner_id'] === $partnerB['id']) $negIncluded = true;
}
assertTrue($tinyIncluded, 'Positive 1-paisa balance IS included in payout batch');
assertTrue(!$negIncluded, 'Negative balance produces NO transfer (carries forward)');

// Cancel batch -> releases entries back; verify scheduled 2-day catch-up & no duplicate batches
referralTransitionPayoutBatch($pdo, 'adm_1', $batch1p['id'], 'cancel', ['reason' => 'Reset for cron test'], $T0 + 12 * 86400 + 5, $payoutCfg);
$duePast = $T0 + 12 * 86400; // simulate missed run!
$pdo->prepare('UPDATE referral_policy_config SET next_payout_due_at = ? WHERE id = 1')->execute([$duePast]);
$cron1 = referralRunScheduledPayoutPrep($pdo, $duePast + 3 * 86400, $payoutCfg);
assertSame('batch_prepared', $cron1['status'], 'Missed cron run catches up and prepares batch');
$cron2 = referralRunScheduledPayoutPrep($pdo, $duePast + 3 * 86400 + 60, $payoutCfg);
assertSame('not_due', $cron2['status'], 'Repeated cron invocation does NOT duplicate batch');
assertTrue($cron2['next_due_at'] > $duePast + 3 * 86400, 'Schedule pointer advanced strictly into future on fixed 2-day IST grid');

// 8. Bouquet refund defect regression test (`bouquetProcessWebhookRefund` under strict error_handler!)
$pdo->exec("INSERT INTO bouquet_creations (id, user_id, owner_uid, recipient_slug, sender_name, recipient_name, dedication_message, stationery_id, bouquet_json, piece_count, price_paise, custom_url_paise, razorpay_order_id, razorpay_payment_id, payment_status, is_published, created_at, updated_at)
VALUES ('bq_reg_1','usr_alice','uid_alice','alice-bq','A','B','hi','ivory','{}',1,10000,0,'order_BQ_REG','pay_BQ_REG','paid',1,{$T0},{$T0})");
$pdo->exec("INSERT INTO bouquet_orders (order_id, bouquet_id, user_id, amount_paise, currency, status, payment_id, created_at, paid_at)
VALUES ('order_BQ_REG','bq_reg_1','usr_alice',10000,'INR','paid','pay_BQ_REG',{$T0},{$T0})");
referralSnapshotOrderAttribution($pdo, [
    'order_source' => 'bouquet', 'order_id' => 'order_BQ_REG', 'user_id' => 'usr_alice',
    'order_type' => 'bouquet', 'product_slug' => '3d-bouquet', 'amount_paise' => 10000, 'cfg' => $baseCfg, 'now' => $T0 + 5,
]);
referralRecordOrderCaptured($pdo, [
    'order_source' => 'bouquet', 'order_id' => 'order_BQ_REG', 'payment_id' => 'pay_BQ_REG',
    'captured_paise' => 10000, 'gateway_fee_paise' => 236, 'gateway_tax_paise' => 36, 'now' => $T0 + 10,
]);
referralConfirmOrderSettlement($pdo, [
    'payment_id' => 'pay_BQ_REG', 'settlement_id' => 'setl_BQ_1', 'settled_at' => $T0 + 20,
    'source' => 'admin_settlement_report', 'admin_user_id' => 'adm_1', 'note' => 'Settled bouquet', 'now' => $T0 + 20,
]);
// Partial refund 1 (4000) + Partial refund 2 (6000) totaling full 10000!
$bqRf1 = referralRecordRefund($pdo, ['order_source' => 'bouquet', 'order_id' => 'order_BQ_REG', 'payment_id' => 'pay_BQ_REG', 'refund_id' => 'rf_bq_p1', 'refund_amount_paise' => 4000, 'now' => $T0 + 30]);
assertSame(1729, $bqRf1['recognized_commission_paise'], 'Bouquet partial refund 1 -> 1729 paise');
$bqRf2 = referralRecordRefund($pdo, ['order_source' => 'bouquet', 'order_id' => 'order_BQ_REG', 'payment_id' => 'pay_BQ_REG', 'refund_id' => 'rf_bq_p2', 'refund_amount_paise' => 6000, 'now' => $T0 + 40]);
assertSame(0, $bqRf2['recognized_commission_paise'], 'Two partial refunds totaling full purchase -> 0 paise');
// Full refund webhook MUST succeed with ZERO PHP warnings/ErrorException (regression for undefined $orderId)!
$bqWhRes = bouquetProcessWebhookRefund($pdo, 'pay_BQ_REG', 'rf_bq_p2', $T0 + 40);
assertSame(true, $bqWhRes['ok'], 'bouquetProcessWebhookRefund succeeds cleanly under strict warning handler');
assertSame('order_BQ_REG', $bqWhRes['order_id'], 'bouquetProcessWebhookRefund returns order_id');
// Duplicate refund event ignored
assertSame(true, referralRecordRefund($pdo, ['order_source' => 'bouquet', 'order_id' => 'order_BQ_REG', 'payment_id' => 'pay_BQ_REG', 'refund_id' => 'rf_bq_p2', 'refund_amount_paise' => 6000, 'now' => $T0 + 45])['duplicate'], 'Duplicate bouquet refund ignored');

// 9. Mark paid requires UTR, paid batch immutable, post-payout refund creates negative adjustment
$bAutoId = (string)$cron1['batch']['id'];
referralTransitionPayoutBatch($pdo, 'adm_1', $bAutoId, 'approve', [], $duePast + 3 * 86400 + 100, $payoutCfg);
assertThrowsCode(fn() => referralTransitionPayoutBatch($pdo, 'adm_1', $bAutoId, 'mark_paid', ['payout_reference' => ''], $duePast + 3 * 86400 + 110, $payoutCfg), 'reference_required', 'Mark paid requires transfer reference');
referralTransitionPayoutBatch($pdo, 'adm_1', $bAutoId, 'mark_paid', ['payout_reference' => 'UTR_REAL_2026'], $duePast + 3 * 86400 + 120, $payoutCfg);
assertThrowsCode(fn() => referralTransitionPayoutBatch($pdo, 'adm_1', $bAutoId, 'cancel', ['reason' => 'no'], $duePast + 3 * 86400 + 130, $payoutCfg), 'batch_immutable', 'Paid batch is immutable');

// Late full refund AFTER payout on order_TPL_149 creates -4364 available clawback
$lateRf = referralRecordRefund($pdo, ['order_source' => 'template', 'order_id' => 'order_TPL_149', 'payment_id' => 'pay_TPL_149', 'refund_id' => 'rf_late_1', 'refund_amount_paise' => 14900, 'now' => $duePast + 4 * 86400]);
assertSame(-4364, $lateRf['delta_paise'], 'Post-payout full refund posts -4364 adjustment');

// 10. CSV formula injection & PII privacy & partner-facing policy summary
assertSame("'=SUM(A1:A2)", referralSanitizeCsvCell('=SUM(A1:A2)'), 'CSV = neutralized');
$dashA = referralGetPartnerDashboard($pdo, $partnerA, [], $duePast + 4 * 86400);
assertSame("You earn 30% after payment gateway fees. Once Razorpay settles a payment, we include your available earnings in our every-two-days payout run. There’s no minimum payout.", $dashA['policy']['summary'], 'Exact owner-approved policy summary returned');
assertSame('Asia/Kolkata', $dashA['next_payout']['timezone'], 'Next payout timezone is Asia/Kolkata');
$csvA = referralExportPartnerCsv($pdo, $partnerA);
assertTrue(!str_contains($csvA, 'alice@example.com'), 'CSV contains no customer email');

// 11. Partner tracking fail-closed flag preserves balances
$flagOff = referralHandleRedirectClick($pdo, ['partner_slug' => 'ishqstories', 'user_agent' => $uaBrowser, 'cfg' => ['partner_referrals_enabled' => false], 'now' => $T0]);
assertSame('ineligible_flag_off', $flagOff['outcome'], 'Flag off stops new attribution');
assertSame('/', $flagOff['destination'], 'Permanent partner link opens homepage even when tracking is paused');
assertSame('/', referralHandleRedirectClick($pdo, ['partner_slug' => 'ishqstories', 'user_agent' => $uaBrowser, 'cfg' => ['partner_referrals_enabled' => true], 'now' => $T0 + 40 * 86400])['destination'], 'Active permanent partner link opens homepage');
assertSame('/', referralValidateDestinationPath($pdo, '/'), 'Homepage is an approved campaign destination');
assertThrowsCode(fn() => referralUpdateCampaign($pdo, $partnerA, (string)$partnerA['bio_campaign_id'], ['destination_path' => '/templates']), 'bio_destination_fixed', 'Bio destination cannot be changed to a product or collection');

echo "instagram_partner_referral_test: {$passed} passed, {$failed} failed\n";
exit($failed > 0 ? 1 : 0);
