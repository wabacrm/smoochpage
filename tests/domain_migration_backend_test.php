<?php
declare(strict_types=1);

/**
 * Domain migration backend suite: notification feed (ownership, real timestamps, deep links,
 * pagination, unavailable resources), reserved template keys and email CTA links.
 * Isolated in-memory SQLite fixture; no production database access.
 */

require_once __DIR__ . '/../public/api/lib/catalog.php';
require_once __DIR__ . '/../public/api/lib/notifications.php';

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
$pdo->exec("
    CREATE TABLE orders (order_id TEXT PRIMARY KEY, user_id TEXT, user_email TEXT, payment_id TEXT, plan TEXT, template_slug TEXT,
        coupon_code TEXT, discount_paise INTEGER DEFAULT 0, amount_paise INTEGER, currency TEXT DEFAULT 'INR', status TEXT,
        failure_reason TEXT, created_at INTEGER, paid_at INTEGER);
    CREATE TABLE cards (id TEXT PRIMARY KEY, user_id TEXT, template_key TEXT, to_name TEXT, from_name TEXT, payload_json TEXT,
        is_active INTEGER DEFAULT 1, created_at INTEGER);
    CREATE TABLE gift_sessions (id TEXT PRIMARY KEY, card_id TEXT, event_type TEXT, created_at INTEGER);
    CREATE TABLE subscriptions (id TEXT PRIMARY KEY, user_id TEXT, plan_code TEXT, order_id TEXT, status TEXT, created_at INTEGER,
        cycle_end INTEGER, cancelled_at INTEGER, updated_at INTEGER);
");

$now = 1_800_000_000;
$day = 86400;
$ins = fn(string $sql, array $p) => $pdo->prepare($sql)->execute($p);

// User A
$ins('INSERT INTO orders VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?)', ['order_A1', 'usr_a', 'a@x', 'pay_1', 'template', 'loveflix', null, 0, 4900, 'INR', 'paid', null, $now - 45 * $day - 30, $now - 45 * $day]);
$ins('INSERT INTO orders VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?)', ['order_A2', 'usr_a', 'a@x', null, 'creator_pro', null, null, 0, 24900, 'INR', 'failed', 'x', $now - 10 * $day, null]);
$ins('INSERT INTO orders VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?)', ['order_A3', 'usr_a', 'a@x', 'pay_3', 'template', 'memory-book', null, 0, 9900, 'INR', 'refunded', null, $now - 3 * $day - 10, $now - 3 * $day]);
$ins('INSERT INTO orders VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?)', ['order_A4', 'usr_a', 'a@x', null, 'template', 'loveflix', null, 0, 4900, 'INR', 'created', null, $now - 60, null]);
$ins('INSERT INTO cards VALUES (?,?,?,?,?,?,?,?)', ['carda1', 'usr_a', 'love', 'Riya', 'Aman', '{}', 1, $now - 2 * $day]);
$ins('INSERT INTO cards VALUES (?,?,?,?,?,?,?,?)', ['carda2', 'usr_a', 'bday', 'Old', 'Aman', '{}', 0, $now - 20 * $day]); // deleted card
$ins('INSERT INTO gift_sessions VALUES (?,?,?,?)', ['ses_open1', 'carda1', 'open', $now - 120]);
$ins('INSERT INTO gift_sessions VALUES (?,?,?,?)', ['ses_visit1', 'carda1', 'visit', $now - 100]);
$ins('INSERT INTO gift_sessions VALUES (?,?,?,?)', ['ses_resp1', 'carda1', 'response', $now - 60]);
$ins('INSERT INTO gift_sessions VALUES (?,?,?,?)', ['ses_del1', 'carda2', 'open', $now - 30]); // on deleted card
$ins('INSERT INTO subscriptions VALUES (?,?,?,?,?,?,?,?,?)', ['sub_a1', 'usr_a', 'creator_starter', 'order_A1', 'expired', $now - 40 * $day, $now - 10 * $day + 5, null, $now - 10 * $day]);
// User B (must never leak into A's feed)
$ins('INSERT INTO orders VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?)', ['order_B1', 'usr_b', 'b@x', 'pay_b', 'template', 'loveflix', null, 0, 4900, 'INR', 'paid', null, $now - 5, $now - 1]);
$ins('INSERT INTO cards VALUES (?,?,?,?,?,?,?,?)', ['cardb1', 'usr_b', 'love', 'SecretName', 'B', '{}', 1, $now - 2]);
$ins('INSERT INTO gift_sessions VALUES (?,?,?,?)', ['ses_b1', 'cardb1', 'open', $now - 1]);

$feed = buildUserNotifications($pdo, 'usr_a', null, 50);
$items = $feed['items'];
$ids = array_column($items, 'id');
$byId = array_combine($ids, $items);

// Ownership
check(!in_array('order:order_B1:paid', $ids, true), 'other user order is not visible');
check(!in_array('card:cardb1:published', $ids, true), 'other user card is not visible');
check(!in_array('session:ses_b1', $ids, true), 'other user recipient activity is not visible');
check(strpos(json_encode($items), 'SecretName') === false, 'no private data from another account');
check(buildUserNotifications($pdo, 'usr_nobody')['items'] === [], 'user without data gets an empty feed');

// Event coverage and real timestamps
check(isset($byId['order:order_A1:paid']) && $byId['order:order_A1:paid']['ts'] === $now - 45 * $day, 'payment uses paid_at (45 days ago)');
check(isset($byId['order:order_A2:failed']) && $byId['order:order_A2:failed']['ts'] === $now - 10 * $day, 'failed payment uses created_at');
check(isset($byId['order:order_A3:refunded']) && $byId['order:order_A3:refunded']['type'] === 'refund', 'refund event present');
check(!in_array('order:order_A4:created', $ids, true) && !in_array('order:order_A4:paid', $ids, true), 'pending (created) orders are not notified');
check(isset($byId['card:carda1:published']) && $byId['card:carda1:published']['ts'] === $now - 2 * $day, 'card published at its real creation time');
check(!isset($byId['card:carda2:published']) && !isset($byId['session:ses_del1']), 'deleted cards and their activity are excluded');
check(isset($byId['session:ses_open1']) && $byId['session:ses_open1']['type'] === 'card_opened', 'card opened event');
check(isset($byId['session:ses_resp1']) && $byId['session:ses_resp1']['type'] === 'card_response', 'card response event');
check(!isset($byId['session:ses_visit1']), 'plain visits are not notified');
check(isset($byId['subscription:sub_a1:started']), 'subscription started event');
check(isset($byId['subscription:sub_a1:expired']) && $byId['subscription:sub_a1:expired']['ts'] === $now - 10 * $day + 5, 'subscription expiry at cycle_end');
check(strpos($byId['subscription:sub_a1:expired']['body'], 'stay yours') !== false, 'expiry copy confirms purchases and cards are kept');

// Deep links
check($byId['order:order_A1:paid']['link'] === '/account?tab=payments&order=order_A1', 'payment opens the order in account payments');
check($byId['order:order_A3:refunded']['link'] === '/account?tab=payments&order=order_A3', 'refund opens the order');
check($byId['card:carda1:published']['link'] === '/analytics/carda1', 'card opens its analytics');
check($byId['session:ses_resp1']['link'] === '/analytics/carda1', 'recipient activity opens card analytics');
$allRoot = true;
foreach ($items as $it) {
    if (strpos($it['link'], '/mohit') !== false || $it['link'][0] !== '/') {
        $allRoot = false;
    }
}
check($allRoot, 'every link is an internal root path');

// Ordering (newest first) and pagination without gaps or duplicates
$sorted = true;
for ($i = 1; $i < count($items); $i++) {
    if ($items[$i]['ts'] > $items[$i - 1]['ts']) {
        $sorted = false;
    }
}
check($sorted, 'feed is newest first');
$collected = [];
$cursor = null;
$pages = 0;
do {
    $page = buildUserNotifications($pdo, 'usr_a', $cursor, 3);
    foreach ($page['items'] as $it) {
        $collected[] = $it['id'];
    }
    $cursor = $page['next_cursor'];
    $pages++;
} while ($cursor !== null && $pages < 20);
check($collected === $ids, 'paginated pages (limit 3) reproduce the full feed exactly');
check($pages === (int)ceil(count($ids) / 3), 'page count matches');
check(buildUserNotifications($pdo, 'usr_a', 'garbage', 50)['items'] === $items, 'malformed cursor is ignored safely');
check(count(buildUserNotifications($pdo, 'usr_a', null, 10_000)['items']) <= NOTIFICATIONS_MAX_LIMIT, 'limit is capped');
check(parseNotificationCursor("1:a' OR 1=1") === null, 'cursor rejects injection characters');

// Reserved template keys (server-side guard used by admin save_template)
foreach (['templates', 'TEMPLATES', ' account ', 'old', 'mohit', 'admin', 'api', 'assets', 'about', 'pricing', 'privacy-policy', 'privacypolicy', 'refund-policy', 'terms', 'contact', 'demo', 'create', 'auth', 'start', 'analytics', 'notifications'] as $k) {
    check(isReservedTemplateKey($k), "reserved key rejected: '{$k}'");
}
foreach (['love', 'bday', 'sorry', 'thanks', 'cheer', 'loveos', 'bestie', 'membook', 'diwali', 'dinner', 'miss', 'newyear', ''] as $k) {
    check(!isReservedTemplateKey($k), "valid key allowed: '{$k}'");
}
check(normalizeTemplateKey(' Love-OS ') === 'loveos', 'normalisation matches stored form');
$adminSrc = (string)file_get_contents(__DIR__ . '/../public/api/admin.php');
check(strpos($adminSrc, "jsonError(400, 'This template key is reserved for a site page. Choose a different key.', 'reserved_template_key')") !== false, 'admin save_template rejects reserved keys with 400');
check(substr_count($adminSrc, 'INSERT INTO templates') === 1, 'save_template is the only template write path');

// Email CTA links
$mailer = (string)file_get_contents(__DIR__ . '/../public/api/lib/mailer.php');
check(strpos($mailer, 'smoochpage.store/mohit') === false, 'no /mohit links in emails');
check(strpos($mailer, "https://smoochpage.store/templates'") !== false, 'welcome email links to /templates');
check(strpos($mailer, "'https://smoochpage.store/account?tab=payments'") !== false, 'payment email links to the order in /account');

echo "\nDomain migration backend: {$passed} passed, {$failed} failed\n";
exit($failed > 0 ? 1 : 0);
