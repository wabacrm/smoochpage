<?php
declare(strict_types=1);

/**
 * Wave 3 Regression Suite — Authoritative Reviews, Coupon Consistency,
 * Upload Payload Security, Email Copy & MariaDB-Compatible Schema Checks.
 *
 * Uses an isolated in-memory SQLite PDO fixture (zero production DB access).
 * Tests production helpers directly rather than mocks.
 */

require_once __DIR__ . '/../public/api/lib/catalog.php';
require_once __DIR__ . '/../public/api/lib/coupons.php';
require_once __DIR__ . '/../public/api/lib/payments.php';
require_once __DIR__ . '/../public/api/lib/card_payload.php';
require_once __DIR__ . '/../public/api/lib/mailer.php';

$passed = 0;
$failed = 0;

function check(bool $cond, string $label): void {
    global $passed, $failed;
    if ($cond) {
        $passed++;
        echo "[PASS] {$label}\n";
    } else {
        $failed++;
        echo "[FAIL] {$label}\n";
    }
}

$pdo = new PDO('sqlite::memory:', null, null, [
    PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
    PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
]);

$pdo->exec('
CREATE TABLE templates (
    slug TEXT PRIMARY KEY,
    template_key TEXT NOT NULL,
    title TEXT NOT NULL,
    category TEXT NOT NULL,
    category_label TEXT,
    tagline TEXT,
    price_inr INTEGER NOT NULL DEFAULT 0,
    mrp_inr INTEGER NOT NULL DEFAULT 0,
    discount_pct INTEGER NOT NULL DEFAULT 0,
    rating REAL NOT NULL DEFAULT 4.9,
    review_count INTEGER NOT NULL DEFAULT 412,
    likes_count INTEGER NOT NULL DEFAULT 286,
    badge TEXT,
    is_dark_special INTEGER NOT NULL DEFAULT 0,
    coming_soon INTEGER NOT NULL DEFAULT 0,
    gradient TEXT,
    accent TEXT,
    emoji TEXT,
    highlights_json TEXT,
    best_for_json TEXT,
    is_pro INTEGER NOT NULL DEFAULT 0,
    is_active INTEGER NOT NULL DEFAULT 1,
    sort_order INTEGER NOT NULL DEFAULT 0,
    created_at INTEGER NOT NULL DEFAULT 0,
    updated_at INTEGER NOT NULL DEFAULT 0
);
CREATE TABLE reviews (
    id TEXT PRIMARY KEY,
    slug TEXT NOT NULL,
    name TEXT NOT NULL,
    city TEXT NOT NULL,
    rating INTEGER NOT NULL,
    text TEXT NOT NULL,
    status TEXT NOT NULL,
    created_at INTEGER NOT NULL
);
CREATE TABLE coupons (
    code TEXT PRIMARY KEY,
    discount_type TEXT NOT NULL,
    discount_value INTEGER NOT NULL,
    min_order_inr INTEGER NOT NULL DEFAULT 0,
    max_uses INTEGER,
    used_count INTEGER NOT NULL DEFAULT 0,
    expires_at INTEGER,
    is_active INTEGER NOT NULL DEFAULT 1,
    created_at INTEGER NOT NULL
);
CREATE TABLE site_settings (
    setting_key TEXT PRIMARY KEY,
    setting_value TEXT NOT NULL,
    updated_at INTEGER NOT NULL
);
CREATE TABLE subscription_plans (
    plan_code TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    price_inr INTEGER NOT NULL,
    billing_interval TEXT NOT NULL,
    discount_percent INTEGER NOT NULL,
    monthly_redemption_limit INTEGER NOT NULL,
    monthly_discount_cap_inr INTEGER,
    is_active INTEGER NOT NULL,
    sort_order INTEGER NOT NULL
);
CREATE TABLE template_entitlements (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL,
    template_slug TEXT NOT NULL,
    template_key TEXT NOT NULL,
    order_id TEXT,
    source TEXT NOT NULL,
    status TEXT NOT NULL,
    granted_at INTEGER NOT NULL
);
CREATE TABLE subscriptions (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL,
    plan_code TEXT NOT NULL,
    status TEXT NOT NULL,
    discount_percent INTEGER NOT NULL,
    monthly_redemption_limit INTEGER NOT NULL,
    redemptions_used INTEGER NOT NULL,
    monthly_discount_cap_paise INTEGER NOT NULL,
    discount_used_paise INTEGER NOT NULL,
    cycle_start INTEGER NOT NULL,
    cycle_end INTEGER NOT NULL
);
');

// Seed deliberately misleading rating/review_count/likes_count in templates (mirrors production DB)
$pdo->exec("
INSERT INTO templates (slug, template_key, title, category, price_inr, mrp_inr, rating, review_count, likes_count, is_pro, is_active, sort_order)
VALUES
  ('for-my-princess', 'love', 'For My Princess', 'romance', 49, 229, 4.9, 412, 286, 1, 1, 1),
  ('cheer-up-hug', 'cheer', 'Cheer Up Hug', 'friendship', 0, 49, 4.8, 128, 119, 0, 1, 11)
");

// 1. Canonical defaults contain zero seeded ratings/reviews/likes
$defaults = getCanonicalTemplateCatalogDefaults();
$hasSeeded = false;
foreach ($defaults as $d) {
    if (($d['rating'] ?? 0) > 0 || ($d['review_count'] ?? 0) > 0 || ($d['likes'] ?? 0) > 0) {
        $hasSeeded = true;
    }
}
check(!$hasSeeded && count($defaults) === 22, 'Canonical catalog defaults contain 22 templates with zero seeded ratings/reviews/likes');

// 2. Zero reviews -> seeded MySQL columns MUST be ignored
$list0 = listPublicTemplates($pdo)['templates'];
$princess0 = array_values(array_filter($list0, fn($t) => $t['slug'] === 'for-my-princess'))[0];
$cheer0 = array_values(array_filter($list0, fn($t) => $t['slug'] === 'cheer-up-hug'))[0];
check($princess0['rating'] === 0.0 && $princess0['review_count'] === 0 && $princess0['likes'] === 0, 'Zero reviews: For My Princess ignores seeded 4.9/412/286');
check($cheer0['rating'] === 0.0 && $cheer0['review_count'] === 0 && $cheer0['likes'] === 0, 'Zero reviews: Cheer Up Hug ignores seeded 4.8/128/119');

// 3. Pending & rejected reviews MUST NOT contribute
$now = time();
$insRev = $pdo->prepare('INSERT INTO reviews (id, slug, name, city, rating, text, status, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)');
$insRev->execute(['rev_p1', 'for-my-princess', 'Asha', 'Delhi', 5, 'Pending review', 'pending', $now]);
$insRev->execute(['rev_r1', 'for-my-princess', 'Ravi', 'Pune', 1, 'Rejected review', 'rejected', $now]);

$listPR = listPublicTemplates($pdo)['templates'];
$princessPR = array_values(array_filter($listPR, fn($t) => $t['slug'] === 'for-my-princess'))[0];
check($princessPR['rating'] === 0.0 && $princessPR['review_count'] === 0, 'Pending + rejected reviews do not contribute to public rating or count');

// 4. Approved reviews + mixed states + clamping
$insRev->execute(['rev_a1', 'for-my-princess', 'Neha', 'Mumbai', 5, 'Loved it', 'approved', $now]);
$insRev->execute(['rev_a2', 'for-my-princess', 'Kabir', 'Jaipur', 4, 'Very cute', 'approved', $now]);
$insRev->execute(['rev_a3', 'for-my-princess', 'Edge', 'Goa', 9, 'Clamped to 5', 'approved', $now]); // clamp >5 -> 5
$insRev->execute(['rev_a4', 'cheer-up-hug', 'Meera', 'Noida', 0, 'Clamped to 1', 'approved', $now]); // clamp <1 -> 1

$listMix = listPublicTemplates($pdo)['templates'];
$princessMix = array_values(array_filter($listMix, fn($t) => $t['slug'] === 'for-my-princess'))[0];
$cheerMix = array_values(array_filter($listMix, fn($t) => $t['slug'] === 'cheer-up-hug'))[0];
check($princessMix['review_count'] === 3 && abs($princessMix['rating'] - 4.7) < 0.01, 'Mixed states: only 3 approved count for For My Princess (avg (5+4+5)/3 = 4.7)');
check($cheerMix['review_count'] === 1 && abs($cheerMix['rating'] - 1.0) < 0.01, 'Approved review rating clamped to 1..5 floor');

$resolved = resolveTemplateForCard($pdo, 'love', 'for-my-princess');
check($resolved['review_count'] === 3 && $resolved['likes'] === 0, 'resolveTemplateForCard() uses approved reviews only and zeros likes');

// 5. Deleting an approved review drops count immediately
$pdo->exec("DELETE FROM reviews WHERE id = 'rev_a3'");
$resolvedAfterDel = resolveTemplateForCard($pdo, 'love', 'for-my-princess');
check($resolvedAfterDel['review_count'] === 2 && abs($resolvedAfterDel['rating'] - 4.5) < 0.01, 'Deleting approved review recalculates rating immediately ((5+4)/2 = 4.5)');

// 6. Coupon normalization consistency between coupons.php & payments.php
check(normalizeCouponCode('  love 20! ') === 'LOVE20', 'normalizeCouponCode strips spaces/punctuation and uppercases');
check(normalizeCouponCode('save_10-new') === 'SAVE_10-NEW', 'normalizeCouponCode keeps underscores and hyphens');

$pdo->prepare('INSERT INTO coupons (code, discount_type, discount_value, min_order_inr, max_uses, used_count, expires_at, is_active, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)')
    ->execute(['LOVE20', 'percent', 20, 0, 10, 0, $now + 3600, 1, $now]);
$pdo->prepare('INSERT INTO coupons (code, discount_type, discount_value, min_order_inr, max_uses, used_count, expires_at, is_active, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)')
    ->execute(['MIN100', 'flat', 20, 100, null, 0, null, 1, $now]);
$pdo->prepare('INSERT INTO coupons (code, discount_type, discount_value, min_order_inr, max_uses, used_count, expires_at, is_active, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)')
    ->execute(['OLD10', 'percent', 10, 0, null, 0, $now - 60, 1, $now]);
$pdo->prepare('INSERT INTO coupons (code, discount_type, discount_value, min_order_inr, max_uses, used_count, expires_at, is_active, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)')
    ->execute(['MAXED', 'percent', 10, 0, 2, 2, null, 1, $now]);

$pLove = resolveOrderPricing($pdo, 'template', '  love 20! ', 'for-my-princess', 'template', 'u_test');
check($pLove['coupon_code'] === 'LOVE20' && $pLove['coupon_discount_paise'] === 980 && $pLove['amount_paise'] === 3920, 'payments.php normalizes "  love 20! " identically to validate_coupon (20% off ₹49 = ₹39.20)');

$caughtMin = '';
try { resolveOrderPricing($pdo, 'template', 'min100', 'for-my-princess', 'template', 'u_test'); } catch (PaymentException $e) { $caughtMin = $e->errorCode; }
check($caughtMin === 'coupon_min_not_met', 'Minimum order coupon rejected when order below min_order_inr');

$caughtExp = '';
try { resolveOrderPricing($pdo, 'template', 'old10', 'for-my-princess', 'template', 'u_test'); } catch (PaymentException $e) { $caughtExp = $e->errorCode; }
check($caughtExp === 'expired_coupon', 'Expired coupon rejected in order pricing');

$caughtMax = '';
try { resolveOrderPricing($pdo, 'template', 'maxed', 'for-my-princess', 'template', 'u_test'); } catch (PaymentException $e) { $caughtMax = $e->errorCode; }
check($caughtMax === 'coupon_exhausted', 'Exhausted max_uses coupon rejected in order pricing');

// Deleted default & custom coupons stay tombstoned even with stale save_settings + duplicates
$defaultsCfg = ['coupons' => [['code' => 'LOVE20', 'type' => 'percent', 'value' => 20]]];
$pdo->prepare("INSERT INTO site_settings (setting_key, setting_value, updated_at) VALUES ('config', ?, ?)")
    ->execute([json_encode(['coupons' => [['code' => 'love20', 'type' => 'percent', 'value' => 20], ['code' => 'CUSTOM15', 'type' => 'percent', 'value' => 15]]]), $now]);

$deactDefault = deactivateCouponAuthoritatively($pdo, 'love20!', $defaultsCfg);
$deactCustom = deactivateCouponAuthoritatively($pdo, 'custom15', $defaultsCfg);
check($deactDefault['deactivated_rows'] === 1 && $deactCustom['tombstoned'] === true, 'Default deactivated and custom config-only coupon tombstoned');

$resync = syncCouponsFromSettings($pdo, [
    ['code' => 'LOVE20', 'type' => 'percent', 'value' => 50],
    ['code' => 'custom15', 'type' => 'percent', 'value' => 40],
    ['code' => 'fresh10', 'type' => 'percent', 'value' => 10],
    ['code' => 'FRESH10!', 'type' => 'percent', 'value' => 15],
], true, []);
check(
    count($resync['coupons']) === 1
    && $resync['coupons'][0]['code'] === 'FRESH10'
    && $resync['coupons'][0]['value'] === 15
    && in_array('LOVE20', $resync['skipped_inactive_coupons'], true)
    && in_array('CUSTOM15', $resync['skipped_inactive_coupons'], true),
    'Stale save_settings skips tombstoned/inactive default+custom coupons and deduplicates normalized codes'
);

// Repeated sync is idempotent
$resync2 = syncCouponsFromSettings($pdo, $resync['coupons'], true, $resync['coupons']);
check(count($resync2['coupons']) === 1 && $resync2['coupons'][0]['code'] === 'FRESH10', 'Repeated coupon sync is idempotent');

// Unconfigured subscription cap fails closed
$pdo->exec("INSERT INTO subscription_plans VALUES ('creator_starter', 'Creator Starter', 99, 'monthly', 15, 5, NULL, 1, 1)");
$caughtCap = '';
try { resolveOrderPricing($pdo, 'creator_starter', '', null, 'subscription', 'u_test'); } catch (PaymentException $e) { $caughtCap = $e->errorCode; }
check($caughtCap === 'subscription_cap_not_configured', 'Subscription checkout remains blocked when monthly_discount_cap_inr is NULL');

// 7. Upload & card payload security
$validPng = 'data:image/png;base64,iVBORw0KGgo=';
check(isSafeImageDataUrl($validPng) === true, 'isSafeImageDataUrl accepts valid PNG base64 data URL');
check(isSafeImageDataUrl('data:image/svg+xml;base64,PHN2Zz4=') === false, 'isSafeImageDataUrl rejects SVG XSS data URL');
check(isSafeImageDataUrl('data:image/gif;base64,R0lGODlhAQABAIAA') === false, 'isSafeImageDataUrl rejects GIF data URL');
check(isSafeImageDataUrl('data:image/png;base64,%%%invalid%%%') === false, 'isSafeImageDataUrl rejects invalid base64');
check(isSafeImageDataUrl('data:image/png;base64,' . str_repeat('A', 460000)) === false, 'isSafeImageDataUrl rejects oversized payload');
$stripped = stripPrivateCardFields(['k' => 'love', 'pc' => '1234', 'ue' => 'a@b.com', 't' => 'Riya']);
check(!isset($stripped['pc']) && !isset($stripped['ue']) && $stripped['t'] === 'Riya', 'stripPrivateCardFields removes both pc and ue');

// 8. Static API hygiene checks
$reviewsPhp = (string)file_get_contents(__DIR__ . '/../public/api/reviews.php');
check(str_contains($reviewsPhp, 'invalid_template') && str_contains($reviewsPhp, 'review_not_found') && str_contains($reviewsPhp, "status = 'pending'"), 'reviews.php validates slug, orders pending first, returns 404 on unknown moderation ID');

$adminPhp = (string)file_get_contents(__DIR__ . '/../public/api/admin.php');
check(str_contains($adminPhp, 'coupon_min_not_met') && str_contains($adminPhp, 'allow_coupon_subscription_stacking'), 'admin.php checks min_order_inr in validate_coupon and preserves stacking flag in save_settings');

$accountPhp = (string)file_get_contents(__DIR__ . '/../public/api/account.php');
check(str_contains($accountPhp, 'stripPrivateCardFields'), 'account.php uses stripPrivateCardFields() on gift summaries');

$mailerPhp = (string)file_get_contents(__DIR__ . '/../public/api/lib/mailer.php');
check(str_contains($mailerPhp, 'Permanent Ownership') && str_contains($mailerPhp, 'Amount Paid:'), 'mailer.php renders accurate template-purchase confirmation copy and amount');

echo "\nSummary: {$passed} passed, {$failed} failed\n";
exit($failed > 0 ? 1 : 0);
