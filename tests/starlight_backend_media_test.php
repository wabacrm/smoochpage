<?php
declare(strict_types=1);

require_once dirname(__DIR__) . '/public/api/lib/catalog.php';
require_once dirname(__DIR__) . '/public/api/lib/card_payload.php';

$passed = 0;
$failed = 0;

function slAssert(bool $cond, string $label): void {
    global $passed, $failed;
    if ($cond) {
        $passed++;
    } else {
        $failed++;
        fwrite(STDERR, "FAIL: {$label}\n");
    }
}

// 1. Catalog includes Starlight Birthday Keepsake while preserving 4 free + 7 existing paid templates
$defaults = getCanonicalTemplateCatalogDefaults();
$byKey = [];
foreach ($defaults as $tpl) {
    $byKey[$tpl['template_key']] = $tpl;
}
slAssert(isset($byKey['starlight']) && $byKey['starlight']['slug'] === 'birthday-starlight-keepsake', 'catalog includes birthday-starlight-keepsake');
slAssert($byKey['starlight']['is_active'] === false && $byKey['starlight']['price_inr'] === 0, 'starlight default fails closed until admin sets price and activates');
foreach (['bday', 'sorry', 'thanks', 'cheer'] as $freeKey) {
    slAssert(isset($byKey[$freeKey]) && $byKey[$freeKey]['price_inr'] === 0 && $byKey[$freeKey]['is_pro'] === false, "free template {$freeKey} preserved");
}

// 2. Valid starlight payload passes sanitization
$throwErr = static function (int $status, string $msg, string $code): never {
    throw new InvalidArgumentException("{$code}: {$msg}");
};

$valid = sanitizeCardPayloadWithCallback([
    'k' => 'starlight',
    't' => 'Ananya',
    'f' => 'Aarav',
    'm' => 'Happy Birthday!',
    's' => 'b',
    'starlight' => [
        'age' => 24,
        'cake' => 'strawberry-blush',
        'balloons' => ['Wish one', 'Wish two', 'Wish three', 'Wish four', 'Wish five'],
        'photos' => [
            ['url' => '/uploads/media/0123456789abcdef/med_0123456789abcdef.webp', 'caption' => 'Sunset walk'],
        ],
        'letter' => 'Wishing you the brightest birthday filled with love and starlight forever.',
    ],
], $throwErr);
slAssert($valid['k'] === 'starlight' && $valid['starlight']['age'] === 24, 'valid starlight payload sanitized');
slAssert(count($valid['starlight']['photos']) === 1, 'valid server media photo preserved');

// 3. Rejects < 5 balloons, > 5 photos, traversal URL, and short letter
$badCases = [
    'four balloons' => ['age' => 20, 'cake' => 'vanilla-gold', 'balloons' => ['One', 'Two', 'Three', 'Four'], 'photos' => [], 'letter' => 'Long enough letter text here.'],
    'traversal url' => ['age' => 20, 'cake' => 'vanilla-gold', 'balloons' => ['One', 'Two', 'Three', 'Four', 'Five'], 'photos' => [['url' => '/uploads/../../etc/passwd', 'caption' => 'x']], 'letter' => 'Long enough letter text here.'],
    'six photos' => ['age' => 20, 'cake' => 'vanilla-gold', 'balloons' => ['One', 'Two', 'Three', 'Four', 'Five'], 'photos' => array_fill(0, 6, ['url' => '/uploads/media/0123456789abcdef/med_0123456789abcdef.webp', 'caption' => '']), 'letter' => 'Long enough letter text here.'],
    'short letter' => ['age' => 20, 'cake' => 'vanilla-gold', 'balloons' => ['One', 'Two', 'Three', 'Four', 'Five'], 'photos' => [], 'letter' => 'Hi'],
];

foreach ($badCases as $label => $slPayload) {
    $rejected = false;
    try {
        sanitizeCardPayloadWithCallback(['k' => 'starlight', 't' => 'A', 'f' => 'B', 's' => 'b', 'starlight' => $slPayload], $throwErr);
    } catch (InvalidArgumentException $e) {
        $rejected = true;
    }
    slAssert($rejected, "rejects invalid starlight payload: {$label}");
}

// 4. Media endpoint & .htaccess security checks
$mediaSrc = file_get_contents(dirname(__DIR__) . '/public/api/media.php');
$htaccessSrc = file_get_contents(dirname(__DIR__) . '/public/uploads/.htaccess');
slAssert(is_string($mediaSrc) && str_contains($mediaSrc, '$user = requireFirebaseUser($pdo);'), 'media.php requires Firebase auth');
slAssert(is_string($mediaSrc) && str_contains($mediaSrc, 'FILEINFO_MIME_TYPE'), 'media.php checks MIME via finfo');
slAssert(is_string($mediaSrc) && str_contains($mediaSrc, '5 * 1024 * 1024'), 'media.php enforces 5 MB limit');
slAssert(is_string($htaccessSrc) && str_contains($htaccessSrc, 'FilesMatch'), 'uploads/.htaccess blocks executable scripts');

// 5. Fail-closed pricing guard: cannot be purchased until admin activates with price > 0
require_once dirname(__DIR__) . '/public/api/lib/payments.php';
$pdo = new PDO('sqlite::memory:');
$pdo->setAttribute(PDO::ATTR_ERRMODE, PDO::ERRMODE_EXCEPTION);
$pdo->setAttribute(PDO::ATTR_DEFAULT_FETCH_MODE, PDO::FETCH_ASSOC);
$pdo->exec('
    CREATE TABLE templates (slug TEXT PRIMARY KEY, template_key TEXT NOT NULL, title TEXT NOT NULL, category TEXT, category_label TEXT, tagline TEXT, price_inr INTEGER NOT NULL, mrp_inr INTEGER, discount_pct INTEGER, rating REAL, review_count INTEGER, likes_count INTEGER, badge TEXT, is_dark_special INTEGER, coming_soon INTEGER, gradient TEXT, accent TEXT, emoji TEXT, highlights_json TEXT, best_for_json TEXT, is_pro INTEGER NOT NULL, is_active INTEGER NOT NULL, sort_order INTEGER, created_at INTEGER, updated_at INTEGER);
    CREATE TABLE reviews (id TEXT PRIMARY KEY, slug TEXT, status TEXT, rating INTEGER);
    CREATE TABLE coupons (code TEXT PRIMARY KEY, discount_type TEXT, discount_value INTEGER, min_order_inr INTEGER, max_uses INTEGER, used_count INTEGER, expires_at INTEGER, is_active INTEGER, created_at INTEGER);
    CREATE TABLE site_settings (setting_key TEXT PRIMARY KEY, setting_value TEXT, updated_at INTEGER);
    CREATE TABLE subscription_plans (plan_code TEXT PRIMARY KEY, name TEXT, price_inr INTEGER, billing_interval TEXT, discount_percent INTEGER, monthly_redemption_limit INTEGER, monthly_discount_cap_inr INTEGER, is_active INTEGER, sort_order INTEGER);
    CREATE TABLE subscriptions (id TEXT PRIMARY KEY, user_id TEXT, plan_code TEXT, status TEXT, discount_percent INTEGER, monthly_redemption_limit INTEGER, redemptions_used INTEGER, monthly_discount_cap_paise INTEGER, discount_used_paise INTEGER, cycle_start INTEGER, cycle_end INTEGER);
');

$blockedDefault = false;
try {
    resolveOrderPricing($pdo, 'template', '', 'birthday-starlight-keepsake', 'usr_1');
} catch (PaymentException $e) {
    $blockedDefault = ($e->errorCode === 'template_unavailable');
}
slAssert($blockedDefault, 'starlight checkout fails closed before admin configures price and activates');

$pdo->prepare('INSERT INTO templates (slug, template_key, title, price_inr, is_pro, is_active, sort_order, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)')
    ->execute(['birthday-starlight-keepsake', 'starlight', 'Starlight Birthday Keepsake', 149, 1, 1, 12, time()]);
$adminPricing = resolveOrderPricing($pdo, 'template', '', 'birthday-starlight-keepsake', 'usr_1');
slAssert($adminPricing['amount_paise'] === 14900 && $adminPricing['order_type'] === 'template', 'starlight uses exact admin-configured MySQL price (149 INR)');

echo "Starlight backend & media tests: {$passed} passed, {$failed} failed\n";
exit($failed > 0 ? 1 : 0);
