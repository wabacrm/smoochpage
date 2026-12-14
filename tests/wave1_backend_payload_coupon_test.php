<?php
declare(strict_types=1);

require_once __DIR__ . '/../public/api/lib/card_payload.php';
require_once __DIR__ . '/../public/api/lib/coupons.php';
require_once __DIR__ . '/../public/api/lib/payments.php';

$passed = 0;
$failed = 0;

function check(bool $cond, string $name): void {
    global $passed, $failed;
    if ($cond) {
        echo "PASS: {$name}\n";
        $passed++;
    } else {
        echo "FAIL: {$name}\n";
        $failed++;
    }
}

$throwError = function (int $status, string $msg, string $code): never {
    throw new RuntimeException("{$status}:{$code}:{$msg}");
};

// ---------------------------------------------------------------------------
// FE-004 + FE-017: Card payload preservation & private-field stripping
// ---------------------------------------------------------------------------
$fullInput = [
    'k' => 'loveos',
    't' => 'Aditi',
    'f' => 'Rohan',
    'm' => 'Every moment with you is magic.',
    's' => 'b',
    'th' => 'photo',
    'lg' => 'english',
    'mu' => true,
    'oc' => 'Anniversary',
    'pq' => 'Our first cafe?',
    'pc' => '1234',
    'ue' => 'rohan@example.com',
    'pal' => [
        'bg' => '#FFF8F0',
        'card' => '#FFFFFF',
        'ink' => '#2B2320',
        'mute' => '#6E5F5A',
        'wine' => '#8E2F43',
        'line' => '#E8DDD2',
    ],
    'ts' => '2024-02-14',
    'cd' => [['label' => 'Trip', 'date' => '2027-01-15'], ['label' => 'BadDate', 'date' => '2027-02-30']],
    'gf' => [['type' => 'rose', 'note' => 'For you'], ['type' => 'malware', 'note' => 'Dropped']],
    'll' => [
        'traits' => ['Kind', 'Funny'],
        'outfits' => ['Kurti'],
        'habits' => ['Morning chai'],
    ],
    'po' => "Roses are red\nStars shine bright",
    'pp' => 'What made you smile today?',
    'rep' => ['thoughts' => 'So sweet!', 'betterAnswer' => 'More walks', 'updatedAt' => 1700000000000],
    'pb' => true,
    'song' => 'https://open.spotify.com/track/4uLU6hMCjMI75M1A2tKUQC',
    'pr' => ['enabled' => true, 'message' => 'Forever?'],
    'pm' => [['text' => 'Always listen', 'targetDate' => '2027-06-01']],
];

$clean = sanitizeCardPayloadWithCallback($fullInput, $throwError);

check(($clean['ts'] ?? null) === '2024-02-14', 'FE-004: preserves ts');
check(count($clean['cd'] ?? []) === 1 && $clean['cd'][0]['label'] === 'Trip', 'FE-004: preserves valid cd and drops invalid date');
check(count($clean['gf'] ?? []) === 1 && $clean['gf'][0]['type'] === 'rose', 'FE-004: preserves valid gf and drops invalid gift enum');
check(($clean['ll']['traits'] ?? []) === ['Kind', 'Funny'], 'FE-004: preserves ll');
check(($clean['po'] ?? null) === "Roses are red\nStars shine bright", 'FE-004: preserves po');
check(($clean['pp'] ?? null) === 'What made you smile today?', 'FE-004: preserves pp');
check(($clean['rep']['thoughts'] ?? null) === 'So sweet!', 'FE-004: preserves rep');
check(($clean['pb'] ?? null) === true, 'FE-004: preserves pb');
check(($clean['song'] ?? null) === 'https://open.spotify.com/track/4uLU6hMCjMI75M1A2tKUQC', 'FE-004: preserves allowlisted song');
check(($clean['pr']['enabled'] ?? null) === true, 'FE-004: preserves pr');
check(($clean['pm'][0]['text'] ?? null) === 'Always listen', 'FE-004: preserves pm');
check(!array_key_exists('pc', $clean), 'FE-017: sanitizeCardPayload never persists plaintext pc');
check(!array_key_exists('ue', $clean), 'FE-017: sanitizeCardPayload never persists creator ue');

// Hostile palette, song, theme, oversized poem, invalid template key
$hostile = sanitizeCardPayloadWithCallback([
    'k' => 'bday',
    'th' => 'evil-theme',
    'lg' => 'klingon',
    'pal' => ['bg' => 'url(https://evil.example/a)', 'card' => '#fff', 'ink' => '#000', 'mute' => '#333', 'wine' => '#900', 'line' => '#ccc'],
    'song' => 'https://evil.example/phish.mp3',
    'po' => str_repeat('a', 1500),
], $throwError);
check($hostile['th'] === 'parchment', 'FE-004: invalid theme falls back to parchment');
check($hostile['lg'] === 'hinglish', 'FE-004: invalid language falls back to hinglish');
check(!isset($hostile['pal']), 'FE-017: CSS-injection palette dropped');
check(!isset($hostile['song']), 'FE-004: non-allowlisted song URL dropped');
check(mb_strlen($hostile['po'], 'UTF-8') === 1200, 'FE-004: oversized poem capped at 1200 chars');

$rejectedInvalidTemplate = false;
try {
    sanitizeCardPayloadWithCallback(['k' => 'nonexistent'], $throwError);
} catch (RuntimeException $e) {
    $rejectedInvalidTemplate = str_starts_with($e->getMessage(), '400:invalid_template:');
}
check($rejectedInvalidTemplate, 'FE-004: invalid template key rejected with 400');

$rejectedBadImage = false;
try {
    sanitizeCardPayloadWithCallback(['k' => 'bday', 'p' => 'data:image/svg+xml;base64,PHN2Zz4='], $throwError);
} catch (RuntimeException $e) {
    $rejectedBadImage = str_starts_with($e->getMessage(), '400:invalid_image:');
}
check($rejectedBadImage, 'FE-004: unsafe SVG data URL rejected with 400');

// stripPrivateCardFields on legacy stored DB rows
$legacyRow = [
    'k' => 'love',
    't' => 'A',
    'f' => 'B',
    'pc' => '9876',
    'ue' => 'secret@example.com',
    'pal' => ['bg' => 'javascript:1', 'card' => '#fff', 'ink' => '#000', 'mute' => '#111', 'wine' => '#222', 'line' => '#333'],
    'song' => 'http://open.spotify.com/track/insecure',
];
$stripped = stripPrivateCardFields($legacyRow);
check(!isset($stripped['pc']) && !isset($stripped['ue']), 'FE-017: stripPrivateCardFields removes legacy pc and ue');
check(!isset($stripped['pal']) && !isset($stripped['song']), 'FE-017: stripPrivateCardFields drops invalid legacy pal and http song');

// ---------------------------------------------------------------------------
// FE-006: Full coupon lifecycle & synchronization across DB + site_settings
// ---------------------------------------------------------------------------
$pdo = new PDO('sqlite::memory:');
$pdo->setAttribute(PDO::ATTR_ERRMODE, PDO::ERRMODE_EXCEPTION);
$pdo->setAttribute(PDO::ATTR_DEFAULT_FETCH_MODE, PDO::FETCH_ASSOC);

$pdo->exec('CREATE TABLE coupons (code TEXT PRIMARY KEY, discount_type TEXT NOT NULL, discount_value INTEGER NOT NULL, min_order_inr INTEGER NOT NULL DEFAULT 0, max_uses INTEGER, used_count INTEGER NOT NULL DEFAULT 0, expires_at INTEGER, is_active INTEGER NOT NULL DEFAULT 1, created_at INTEGER NOT NULL)');
$pdo->exec('CREATE TABLE site_settings (setting_key TEXT PRIMARY KEY, setting_value TEXT, updated_at INTEGER)');
$pdo->exec('CREATE TABLE templates (slug TEXT PRIMARY KEY, template_key TEXT, title TEXT, price_inr INTEGER, is_pro INTEGER, is_active INTEGER)');

$pdo->prepare("INSERT INTO templates VALUES ('loveflix', 'loveos', 'LoveFlix', 149, 1, 1)")->execute();
// Seed an unrelated DB-only coupon (not present in site_settings.config.coupons)
$pdo->prepare("INSERT INTO coupons VALUES ('DBONLY15', 'percent', 15, 0, NULL, 0, NULL, 1, ?)")->execute([time()]);

$defaultSettings = [
    'announcement' => '',
    'coupons' => [['code' => 'LOVE20', 'type' => 'percent', 'value' => 20]],
];

// 1. Delete default-only LOVE20 before any site_settings row exists -> must remove AND tombstone!
$r1 = deactivateCouponAuthoritatively($pdo, 'love20', $defaultSettings);
check($r1['code'] === 'LOVE20' && $r1['removed_from_config'] === true && $r1['tombstoned'] === true, 'FE-006: removes default-only LOVE20 and tombstones in coupons table');
check((int)$pdo->query("SELECT is_active FROM coupons WHERE code='LOVE20'")->fetchColumn() === 0, 'FE-006: tombstoned LOVE20 has is_active = 0');
$sRow1 = json_decode((string)$pdo->query("SELECT setting_value FROM site_settings WHERE setting_key='config'")->fetchColumn(), true);
check($sRow1['coupons'] === [], 'FE-006: site_settings.config.coupons is empty after deleting LOVE20');

// Redemption after deleting default-only LOVE20 must fail
$rejectedDefault = false;
try {
    resolveOrderPricing($pdo, 'template', 'LOVE20', 'loveflix');
} catch (PaymentException $e) {
    $rejectedDefault = ($e->errorCode === 'invalid_coupon');
}
check($rejectedDefault, 'FE-006: resolveOrderPricing rejects deleted default-only LOVE20');

// 2. Coupon creation (including lowercase normalization, deduplication, and value clamping)
$createSync = syncCouponsFromSettings(
    $pdo,
    [
        ['code' => 'festive25', 'type' => 'percent', 'value' => 25],
        ['code' => 'FESTIVE25', 'type' => 'percent', 'value' => 30], // duplicate -> last write wins
        ['code' => 'keep10', 'type' => 'flat', 'value' => 10],
        ['code' => 'huge999', 'type' => 'percent', 'value' => 999], // clamped to 95
    ],
    true,
    []
);
check(count($createSync['coupons']) === 3, 'FE-006: coupon creation deduplicates normalized codes');
check((int)$pdo->query("SELECT discount_value FROM coupons WHERE code='FESTIVE25'")->fetchColumn() === 30, 'FE-006: lowercase festive25 normalized and created with last-write value 30');
check((int)$pdo->query("SELECT discount_value FROM coupons WHERE code='HUGE999'")->fetchColumn() === 95, 'FE-006: percent coupon value clamped at 95');
check((int)$pdo->query("SELECT is_active FROM coupons WHERE code='DBONLY15'")->fetchColumn() === 1, 'FE-006: DB-only coupon outside config untouched');

// 3. Coupon update (active coupon updated cleanly)
$updateSync = syncCouponsFromSettings(
    $pdo,
    [
        ['code' => 'FESTIVE25', 'type' => 'flat', 'value' => 40],
        ['code' => 'KEEP10', 'type' => 'flat', 'value' => 10],
        ['code' => 'HUGE999', 'type' => 'percent', 'value' => 95],
    ],
    true,
    $createSync['coupons']
);
check((string)$pdo->query("SELECT discount_type FROM coupons WHERE code='FESTIVE25'")->fetchColumn() === 'flat', 'FE-006: active coupon type updated');
check((int)$pdo->query("SELECT discount_value FROM coupons WHERE code='FESTIVE25'")->fetchColumn() === 40, 'FE-006: active coupon value updated');
check($updateSync['skipped_inactive_coupons'] === [], 'FE-006: no skipped inactive coupons during normal update');

// Persist synced config row as admin.php does
$pdo->prepare("UPDATE site_settings SET setting_value = ? WHERE setting_key = 'config'")->execute([
    json_encode(['coupons' => $updateSync['coupons']]),
]);

// 4. Coupon deletion (present in both DB and site_settings)
$r2 = deactivateCouponAuthoritatively($pdo, 'FESTIVE25', $defaultSettings);
check($r2['deactivated_rows'] === 1 && $r2['removed_from_config'] === true && $r2['tombstoned'] === false, 'FE-006: deactivates DB row and removes from site_settings');
check((int)$pdo->query("SELECT is_active FROM coupons WHERE code='FESTIVE25'")->fetchColumn() === 0, 'FE-006: FESTIVE25 is_active = 0');

// 5. Saving settings after deletion (normal payload without deleted coupon)
$afterDelConfig = json_decode((string)$pdo->query("SELECT setting_value FROM site_settings WHERE setting_key='config'")->fetchColumn(), true);
$saveAfterDel = syncCouponsFromSettings($pdo, $afterDelConfig['coupons'], true, $afterDelConfig['coupons']);
check(count($saveAfterDel['coupons']) === 2, 'FE-006: save_settings after deletion preserves remaining 2 coupons');
check((int)$pdo->query("SELECT is_active FROM coupons WHERE code='FESTIVE25'")->fetchColumn() === 0, 'FE-006: FESTIVE25 stays inactive after save_settings');
check((int)$pdo->query("SELECT is_active FROM coupons WHERE code='LOVE20'")->fetchColumn() === 0, 'FE-006: LOVE20 stays inactive after save_settings');

// 6. Stale settings containing deleted coupons (both deleted DB coupon AND deleted default-only LOVE20)
$staleSync = syncCouponsFromSettings(
    $pdo,
    [
        ['code' => 'LOVE20', 'type' => 'percent', 'value' => 20],
        ['code' => 'festive25', 'type' => 'percent', 'value' => 50],
        ['code' => 'KEEP10', 'type' => 'flat', 'value' => 10],
        ['code' => 'HUGE999', 'type' => 'percent', 'value' => 95],
    ],
    true,
    $afterDelConfig['coupons']
);
check(in_array('LOVE20', $staleSync['skipped_inactive_coupons'], true) && in_array('FESTIVE25', $staleSync['skipped_inactive_coupons'], true), 'FE-006: stale settings skips both LOVE20 and FESTIVE25');
check(count($staleSync['coupons']) === 2, 'FE-006: stale settings does NOT restore deleted coupons to config');
check((int)$pdo->query("SELECT is_active FROM coupons WHERE code='LOVE20'")->fetchColumn() === 0, 'FE-006: stale settings does NOT reactivate tombstoned LOVE20');
check((int)$pdo->query("SELECT is_active FROM coupons WHERE code='FESTIVE25'")->fetchColumn() === 0, 'FE-006: stale settings does NOT reactivate deleted FESTIVE25');
check((int)$pdo->query("SELECT discount_value FROM coupons WHERE code='FESTIVE25'")->fetchColumn() === 40, 'FE-006: stale settings does NOT overwrite inactive coupon value');

// 7. Omitting a previously configured coupon via explicit save_settings deactivates it
$omitSync = syncCouponsFromSettings(
    $pdo,
    [['code' => 'KEEP10', 'type' => 'flat', 'value' => 10]],
    true,
    $staleSync['coupons']
);
check($omitSync['deactivated_omitted_coupons'] === ['HUGE999'], 'FE-006: omitted configured coupon HUGE999 deactivated');
check((int)$pdo->query("SELECT is_active FROM coupons WHERE code='HUGE999'")->fetchColumn() === 0, 'FE-006: HUGE999 is_active = 0 after omission');
check((int)$pdo->query("SELECT is_active FROM coupons WHERE code='DBONLY15'")->fetchColumn() === 1, 'FE-006: DB-only coupon remains active when config coupon omitted');

// 8. Redemption checks after deletion & stale save_settings attempts
foreach (['LOVE20', 'FESTIVE25', 'HUGE999'] as $deadCode) {
    $rejected = false;
    try {
        resolveOrderPricing($pdo, 'template', $deadCode, 'loveflix');
    } catch (PaymentException $e) {
        $rejected = ($e->errorCode === 'invalid_coupon');
    }
    check($rejected, "FE-006: resolveOrderPricing rejects {$deadCode} after deletion/stale save");
}
// Unrelated active coupon KEEP10 still redeemable (₹149 - ₹10 = ₹139 = 13900 paise)
$keepPricing = resolveOrderPricing($pdo, 'template', 'KEEP10', 'loveflix');
check($keepPricing['amount_paise'] === 13900 && $keepPricing['coupon_code'] === 'KEEP10', 'FE-006: unrelated active coupon KEEP10 remains redeemable');

// 9. Non-explicit coupons update (e.g. updating announcement only) does NOT deactivate config coupons
$noCouponsSync = syncCouponsFromSettings(
    $pdo,
    [['code' => 'KEEP10', 'type' => 'flat', 'value' => 10]],
    false,
    [['code' => 'KEEP10', 'type' => 'flat', 'value' => 10], ['code' => 'DBONLY15', 'type' => 'percent', 'value' => 15]]
);
check($noCouponsSync['deactivated_omitted_coupons'] === [], 'FE-006: announcement-only save_settings omits nothing');
check((int)$pdo->query("SELECT is_active FROM coupons WHERE code='DBONLY15'")->fetchColumn() === 1, 'FE-006: DBONLY15 stays active on non-coupon save_settings');

// Verify admin.php guards delete_coupon and save_settings strictly behind requireAdminUser($pdo)
$adminSrc = (string)file_get_contents(__DIR__ . '/../public/api/admin.php');
$authPos = strpos($adminSrc, '$admin = requireAdminUser($pdo);');
$savePos = strpos($adminSrc, "if (\$action === 'save_settings')");
$delPos = strpos($adminSrc, "if (\$action === 'delete_coupon')");
check($authPos !== false && $savePos !== false && $delPos !== false && $authPos < $savePos && $authPos < $delPos, 'FE-006: save_settings and delete_coupon are strictly guarded by requireAdminUser($pdo)');
check(!str_contains($adminSrc, 'INSERT INTO coupons') && preg_match('/UPDATE\s+coupons\s+SET[^;]*is_active\s*=\s*1/i', $adminSrc) !== 1, 'FE-006: admin.php contains zero direct coupon reactivation SQL');
check(str_contains($adminSrc, 'syncCouponsFromSettings('), 'FE-006: admin.php delegates save_settings coupon sync to syncCouponsFromSettings()');

// Verify card.php strips private fields on GET and unlock
$cardSrc = (string)file_get_contents(__DIR__ . '/../public/api/card.php');
check(substr_count($cardSrc, 'stripPrivateCardFields($payload)') >= 2, 'FE-017: card.php calls stripPrivateCardFields on GET and unlock');

echo "\nSummary: {$passed} passed, {$failed} failed\n";
exit($failed === 0 ? 0 : 1);
