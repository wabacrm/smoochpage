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
// FE-006: Authoritative coupon deactivation across DB + site_settings
// ---------------------------------------------------------------------------
$pdo = new PDO('sqlite::memory:');
$pdo->setAttribute(PDO::ATTR_ERRMODE, PDO::ERRMODE_EXCEPTION);
$pdo->setAttribute(PDO::ATTR_DEFAULT_FETCH_MODE, PDO::FETCH_ASSOC);

$pdo->exec('CREATE TABLE coupons (code TEXT PRIMARY KEY, discount_type TEXT, discount_value INTEGER, min_order_inr INTEGER DEFAULT 0, max_uses INTEGER, used_count INTEGER DEFAULT 0, expires_at INTEGER, is_active INTEGER DEFAULT 1)');
$pdo->exec('CREATE TABLE site_settings (setting_key TEXT PRIMARY KEY, setting_value TEXT, updated_at INTEGER)');
$pdo->exec('CREATE TABLE templates (slug TEXT PRIMARY KEY, template_key TEXT, title TEXT, price_inr INTEGER, is_pro INTEGER, is_active INTEGER)');

$pdo->prepare("INSERT INTO templates VALUES ('loveflix', 'loveos', 'LoveFlix', 149, 1, 1)")->execute();
$pdo->prepare("INSERT INTO coupons VALUES ('SAVE30', 'percent', 30, 0, NULL, 0, NULL, 1)")->execute();

$defaultSettings = [
    'announcement' => '',
    'coupons' => [['code' => 'LOVE20', 'type' => 'percent', 'value' => 20]],
];

// Case 1: Delete default-only LOVE20 before any site_settings row exists
$r1 = deactivateCouponAuthoritatively($pdo, 'love20', $defaultSettings);
check($r1['code'] === 'LOVE20' && $r1['removed_from_config'] === true, 'FE-006: removes default-only LOVE20 and persists config row');
$sRow1 = json_decode((string)$pdo->query("SELECT setting_value FROM site_settings WHERE setting_key='config'")->fetchColumn(), true);
check($sRow1['coupons'] === [], 'FE-006: site_settings.config.coupons is now empty after deleting LOVE20');

// Confirm resolveOrderPricing rejects LOVE20 after deletion
$rejectedDefault = false;
try {
    resolveOrderPricing($pdo, 'template', 'LOVE20', 'loveflix');
} catch (PaymentException $e) {
    $rejectedDefault = ($e->errorCode === 'invalid_coupon');
}
check($rejectedDefault, 'FE-006: resolveOrderPricing rejects deleted default-only LOVE20');

// Case 2: Delete coupon present in BOTH coupons table AND site_settings.config.coupons
$pdo->prepare("UPDATE site_settings SET setting_value = ? WHERE setting_key = 'config'")->execute([
    json_encode([
        'coupons' => [
            ['code' => 'SAVE30', 'type' => 'percent', 'value' => 30],
            ['code' => 'KEEP10', 'type' => 'percent', 'value' => 10],
        ],
    ]),
]);
$r2 = deactivateCouponAuthoritatively($pdo, 'SAVE30', $defaultSettings);
check($r2['deactivated_rows'] === 1 && $r2['removed_from_config'] === true, 'FE-006: deactivates DB row and strips from site_settings');
check((int)$pdo->query("SELECT is_active FROM coupons WHERE code='SAVE30'")->fetchColumn() === 0, 'FE-006: coupons.is_active is 0');
$sRow2 = json_decode((string)$pdo->query("SELECT setting_value FROM site_settings WHERE setting_key='config'")->fetchColumn(), true);
check(count($sRow2['coupons']) === 1 && $sRow2['coupons'][0]['code'] === 'KEEP10', 'FE-006: keeps unrelated coupon KEEP10');

$rejectedDbCoupon = false;
try {
    resolveOrderPricing($pdo, 'template', 'SAVE30', 'loveflix');
} catch (PaymentException $e) {
    $rejectedDbCoupon = ($e->errorCode === 'invalid_coupon');
}
check($rejectedDbCoupon, 'FE-006: resolveOrderPricing rejects deactivated SAVE30');

// Verify admin.php guards delete_coupon behind requireAdminUser($pdo)
$adminSrc = (string)file_get_contents(__DIR__ . '/../public/api/admin.php');
$authPos = strpos($adminSrc, '$admin = requireAdminUser($pdo);');
$delPos = strpos($adminSrc, "if (\$action === 'delete_coupon')");
check($authPos !== false && $delPos !== false && $authPos < $delPos, 'FE-006: delete_coupon is strictly guarded by requireAdminUser($pdo)');

// Verify card.php strips private fields on GET and unlock
$cardSrc = (string)file_get_contents(__DIR__ . '/../public/api/card.php');
check(substr_count($cardSrc, 'stripPrivateCardFields($payload)') >= 2, 'FE-017: card.php calls stripPrivateCardFields on GET and unlock');

echo "\nSummary: {$passed} passed, {$failed} failed\n";
exit($failed === 0 ? 0 : 1);
