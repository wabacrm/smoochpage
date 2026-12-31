<?php
declare(strict_types=1);
// Every checkout's money reaches every admin screen, and a paid gift reaches its buyer even if their browser never comes back.
// Runs on SQLite, or on a real MariaDB with TEST_DB_DSN, TEST_DB_USER and TEST_DB_PASS set. No provider or mail server is contacted.
$dir = sys_get_temp_dir() . '/sp-sales-' . bin2hex(random_bytes(4));
mkdir($dir);
$dsn = getenv('TEST_DB_DSN') ?: '';
file_put_contents("$dir/config.php", '<?php return ' . var_export([
    'app_env' => 'test', 'db_dsn' => $dsn === '' ? "sqlite:$dir/db.sqlite" : '',
    'db_host' => getenv('TEST_DB_HOST') ?: '127.0.0.1', 'db_name' => getenv('TEST_DB_NAME') ?: '', 'db_user' => getenv('TEST_DB_USER') ?: '', 'db_pass' => getenv('TEST_DB_PASS') ?: '',
    'email_dry_run' => true, 'firebase_project_id' => 'smooch-test',
    'razorpay_key_id' => 'rzp_test_x', 'razorpay_key_secret' => 'test-secret', 'razorpay_webhook_secret' => 'test-hook',
], true) . ';');
putenv("SMOOCHPAGE_CONFIG_PATH=$dir/config.php");
require_once __DIR__ . '/../public/api/vendor/autoload.php';
require_once __DIR__ . '/../public/api/lib/admin2.php';
require_once __DIR__ . '/../public/api/lib/special_orders.php';
require_once __DIR__ . '/../public/api/lib/dil_se_book.php';
require_once __DIR__ . '/../public/api/lib/guest_claims.php';
$failed = 0;
function check(bool $ok, string $label): void { global $failed; $failed += $ok ? 0 : 1; echo ($ok ? 'PASS: ' : 'FAIL: ') . $label . "\n"; }

$mysql = $dsn !== '';
// Same options as requireDbConnection(): real prepared statements, errors thrown.
$pdo = new PDO($mysql ? $dsn : "sqlite:$dir/db.sqlite", getenv('TEST_DB_USER') ?: null, getenv('TEST_DB_PASS') ?: null, [
    PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION, PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC, PDO::ATTR_EMULATE_PREPARES => false,
]);
$bouquet = "CREATE TABLE bouquet_orders (order_id VARCHAR(64) PRIMARY KEY, bouquet_id VARCHAR(32), user_id VARCHAR(32), amount_paise INTEGER NOT NULL, currency VARCHAR(8) DEFAULT 'INR', status VARCHAR(16) NOT NULL, payment_id VARCHAR(64), razorpay_signature VARCHAR(128), failure_reason VARCHAR(255), refund_id VARCHAR(64), refunded_at INTEGER, created_at INTEGER NOT NULL, paid_at INTEGER)";
$claims = "CREATE TABLE guest_gift_claims (id VARCHAR(32) PRIMARY KEY, order_id VARCHAR(64) NOT NULL UNIQUE, guest_user_id VARCHAR(32) NOT NULL, email VARCHAR(190) NOT NULL, template_slug VARCHAR(64) NOT NULL, template_key VARCHAR(48) NOT NULL, payload_json TEXT, token_hash CHAR(64), status VARCHAR(24) NOT NULL DEFAULT 'pending_payment', expires_at INTEGER, email_sent_at INTEGER, created_at INTEGER NOT NULL, updated_at INTEGER NOT NULL)";
foreach (explode(";\n", (string)file_get_contents(__DIR__ . '/e2e/template-packages/schema.sql') . ";\n$bouquet;\n$claims") as $sql) {
    $sql = trim(trim($sql), ';');
    if (!str_starts_with($sql, 'CREATE TABLE') || preg_match('/CREATE TABLE (IF NOT EXISTS )?(guest_gift_claims|bouquet_orders)\b/', $sql) && !in_array($sql, [$bouquet, $claims], true)) {
        continue;
    }
    if ($mysql) {
        // The SQLite schema, in MariaDB's words, with the site's collation.
        $sql = str_replace(['"', 'TEXT PRIMARY KEY'], ["'", 'VARCHAR(190) PRIMARY KEY'], $sql);
        $sql = preg_replace('/TEXT( NOT NULL)? UNIQUE/', 'VARCHAR(190)$1 UNIQUE', $sql);
        $sql = preg_replace('/\b(event_id|order_id|payment_id|user_id|template_slug|template_key|slug) TEXT/', '$1 VARCHAR(190)', $sql);
        $sql .= ' ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci';
    }
    $pdo->exec($sql);
}
ensureSpecialGiftTables($pdo);
$one = static function (string $sql, array $args = []) use ($pdo) { $s = $pdo->prepare($sql); $s->execute($args); return $s->fetchColumn(); };
$now = intdiv(time(), 86400) * 86400 + 6 * 3600; // 11:30 in India, so "an hour ago" is the same day there
$cfg = loadAppConfig();

// ---- One sale from each checkout
$pdo->prepare("INSERT INTO users (id, name, email, created_at, last_login) VALUES ('u1', 'Asha', 'Asha@Example.com', ?, ?)")->execute([$now, $now]);
$ord = $pdo->prepare("INSERT INTO orders (order_id, user_id, user_email, payment_id, plan, order_type, template_slug, amount_paise, status, created_at, paid_at) VALUES (?, 'u1', 'asha@example.com', ?, 'template', 'template', ?, 9900, ?, ?, ?)");
$ord->execute(['order_party', null, 'new-year-2027-3d', 'created', $now - 7200, null]);
$ord->execute(['order_bash', 'pay_bash', 'midnight-birthday-bash', 'paid', $now - 7200, $now - 7000]);
$sp = $pdo->prepare("INSERT INTO special_orders (order_id, gift_id, product, payload_hash, email, amount_paise, status, payment_id, note, agreed_at, created_at, paid_at) VALUES (?, ?, ?, '', 'asha@example.com', ?, ?, ?, ?, 0, ?, ?)");
$sp->execute(['order_story', 'g1', 'new-year-story', 9900, 'paid', 'pay_story', null, $now - 3600, $now - 3500]);
$sp->execute(['order_khat', 'g2', 'thank-you-khat', 2900, 'paid', 'pay_khat', null, $now - 3600, $now - 3400]);
$sp->execute(['order_twice', 'g2', 'thank-you-khat', 2900, 'reconciliation_required', 'pay_twice', 'gift_already_paid', $now - 3600, $now - 3300]);
$pdo->prepare("INSERT INTO bouquet_orders (order_id, bouquet_id, user_id, amount_paise, status, payment_id, created_at, paid_at) VALUES ('order_bq', 'b1', 'u1', 5500, 'paid', 'pay_bq', ?, ?)")->execute([$now - 3600, $now - 3200]);
$pdo->prepare("INSERT INTO bouquet_orders (order_id, bouquet_id, user_id, amount_paise, status, payment_id, failure_reason, created_at, paid_at) VALUES ('order_bq2', 'b1', 'u1', 5500, 'created', 'pay_bq2', 'needs_review:already_paid', ?, ?)")->execute([$now - 3600, $now - 3200]);

$book = static function (int $vol) use ($pdo): array { return dsbCreateDraft($pdo, ['vol' => $vol, 'to' => 'Meera', 'from' => 'Aarav']); };
$old = $book(1);
$pdo->exec('DROP TABLE dil_se_book_payments'); // the site as it is before this change
$pdo->prepare("UPDATE dil_se_book_orders SET order_id = 'order_oldbook', payment_id = 'pay_oldbook', payment_status = 'paid', amount_paise = 14900, buyer_json = ?, updated_at = ? WHERE edit_token = ?")
    ->execute(['{"email":"asha@example.com"}', $now - 3000, $old['editToken']]);
check((int)$one('SELECT COUNT(*) FROM ' . salesSql($pdo) . " o WHERE o.order_id = 'order_oldbook'") === 1, 'a book sold before the new table is counted');

dsbEnsureSchema($pdo);
$sales = salesSql($pdo);
check((float)$one("SELECT SUM(o.amount_paise) FROM $sales o WHERE o.status = 'paid'") == 9900 + 9900 + 2900 + 5500 + 14900, 'every checkout adds up');

$d = admin2GetDashboard($pdo, '7d', $now);
check($d['kpis']['gross_revenue_inr'] === 431.0 && $d['kpis']['paid_orders'] === 5, 'the dashboard shows all of it');
check(array_sum(array_column($d['charts']['revenue_series'], 'revenue_inr')) === 431.0 && $d['kpis']['window_gross_revenue_inr'] === 431.0, 'the chart and the window agree');
check($d['kpis']['pending_reconciliations'] === 2, 'payments that could not be delivered raise the review banner');
$types = $d['charts']['revenue_by_type_inr'];
check($types['special_gift'] === 128.0 && $types['bouquet'] === 55.0 && $types['dil_se_book'] === 149.0 && $types['template'] === 99.0, 'money is split by checkout');
check(count($d['recent_orders']) === 8 && in_array('order_khat', array_column($d['recent_orders'], 'order_id'), true), 'recent orders include special gifts');
$top = array_column($d['charts']['top_templates'], 'revenue_inr', 'slug');
check($top['new-year-story'] == 99 && !isset($top['new-year-2027-3d']) && $top['midnight-birthday-bash'] == 99, 'New Year products are not mixed together');

$ids = static fn(array $p): array => array_column(admin2ListOrders($pdo, $p)['orders'], 'order_id');
check(admin2ListOrders($pdo, [])['pagination']['total'] === 8, 'the order list holds every order');
check($ids(['q' => 'pay_khat']) === ['order_khat'] && $ids(['order_type' => 'dil_se_book']) === ['order_oldbook'], 'and can search and filter them');
check(count($ids(['status' => 'reconciliation_required'])) === 2, 'including the ones needing a hand');
check($ids(['q' => 'pay_%']) === [] && $ids(['q' => 'order_bq2']) === ['order_bq2'], 'a typed % or _ is just a character');
check(array_column(admin2GlobalSearch($pdo, 'thank-you-khat')['orders'], 'order_id') !== [], 'the top search box finds special gifts');
$detail = admin2GetOrderDetail($pdo, 'order_story');
check($detail['order']['amount_inr'] === 99.0 && $detail['customer']['id'] === 'u1' && !isset($detail['order']['razorpay_signature']), 'a special gift opens in the inspector');
$c = admin2ListCustomers($pdo, [])['customers'][0];
check($c['paid_orders_count'] === 5 && $c['total_spent_inr'] === 431.0, 'a customer’s spending covers every checkout');
check(count(admin2GetCustomerDetail($pdo, 'u1')['orders']) === 8, 'and so does their history');
$board = array_column(admin2ListTemplatesWithStats($pdo, [])['templates'], null, 'slug');
check(array_diff(array_keys(SPECIAL_GIFTS), array_keys($board)) === [] && isset($board['3d-bouquet'], $board['dil-se-book-vol-2'], $board['new-year-2027-3d']), 'every product is on the template board, sold or not');
check($board['thank-you-khat']['revenue_inr'] === 29.0 && $board['thank-you-khat']['read_only'] && $board['new-year-2027-3d']['paid_orders_count'] === 0, 'with its own sales');
$pay = admin2ListPayments($pdo, []);
check($pay['summary']['paid_count'] === 5 && $pay['summary']['reconciliation_count'] === 2 && count($pay['reconciliations']) === 2, 'payment counters cover every checkout');
check(admin2BuildExportDataset($pdo, 'orders')['row_count'] === 8 && str_contains(admin2BuildExportDataset($pdo, 'template_sales')['csv'], 'thank-you-khat') && str_contains(admin2BuildExportDataset($pdo, 'customers')['csv'], ',5,431,'), 'exports match the screens');
$sp->execute(['order_cut', 'g8', 'new-year-story', 4950, 'paid', 'pay_cut', null, $now, $now]);
$pdo->exec("INSERT INTO special_order_coupons (order_id, coupon_code, discount_paise) VALUES ('order_cut', 'HALF', 4950)");
$cut = admin2GetOrderDetail($pdo, 'order_cut')['order'];
check($cut['coupon_code'] === 'HALF' && (int)$cut['discount_paise'] === 4950 && $cut['amount_inr'] === 49.5 && admin2GetOrderDetail($pdo, 'order_story')['order']['coupon_code'] === null, 'a coupon shows on the order that used it');
$sp->execute(['order_new', 'g9', 'something-new', 1900, 'paid', 'pay_new', null, $now, $now]);
check(array_column(admin2ListTemplatesWithStats($pdo, [])['templates'], null, 'slug')['something-new']['revenue_inr'] === 19.0, 'a product nobody listed still appears once it sells');
admin2ListAuditAndSecurity($pdo, ['q' => 'a_b']); admin2ListReviewsAndFeedback($pdo, ['q' => 'x']); admin2ListCardsMetadata($pdo, ['q' => 'x']); admin2ListSubscriptions($pdo, ['q' => 'x']); admin2ListTemplatePurchases($pdo, ['q' => 'x']); admin2GetReports($pdo);
check(true, 'the other admin searches run on this database');

// A day starts at midnight in India
$edge = intdiv($now, 86400) * 86400 + 30 * 86400 - 19800; // 00:00 in India, clear of the sales above
$day = static fn(int $ts): string => gmdate('Y-m-d', $ts + 19800);
$sp->execute(['order_edge', 'g8', 'rose-for-her', 1900, 'paid', 'pay_edge', null, $edge - 600, $edge + 60]);
$series = array_column(admin2GetDashboard($pdo, '7d', $edge + 3600)['charts']['revenue_series'], 'revenue_inr', 'date');
check(($series[$day($edge)] ?? 0) == 19 && $series[$day($edge - 60)] == 0, 'a sale just after midnight counts on that day');

// Tables that hold orders must be in the list
preg_match_all('/CREATE TABLE IF NOT EXISTS `?(\w*orders|\w+_payments)\b/', implode("\n", array_map('file_get_contents', array_merge(glob(__DIR__ . '/../public/api/*.php'), glob(__DIR__ . '/../public/api/lib/*.php'), glob(__DIR__ . '/../public/api/migrations/*.sql'), [__DIR__ . '/../public/api/schema.sql']))), $m);
check(array_diff(array_unique($m[1]), array_keys(salesSources($pdo))) === [], 'no order table is left out of the list');

// ---- Dil Se Book: paid once, delivered even without the browser
$n = 0;
$open = static function (array $b, array $more = []) use ($pdo, $cfg, &$n): array {
    return dsbCreateCheckoutOrder($pdo, $cfg, $b['editToken'], $more + ['buyer' => ['name' => 'Asha', 'email' => 'Asha@Example.com', 'phone' => '9876543210']], static function () use (&$n): string { return 'order_B' . (++$n); });
};
$hook = static fn(string $type, string $oid, string $pid, int $paise, array $refund = []): string => dsbWebhook($pdo, ['event' => $type, 'payload' => ['payment' => ['entity' => ['currency' => 'INR', 'amount' => $paise]], 'refund' => ['entity' => $refund]]], $oid, $pid, time());
$b = $book(2);
$first = $open($b);
check($open($b)['order_id'] === $first['order_id'] && $n === 1, 'trying again reuses the same order');
$dearer = $open($b, ['plusOn' => true]);
check($dearer['order_id'] !== $first['order_id'], 'a different total needs a new order');
check(dsbOrderFor($pdo, $first['order_id'], '') === $first['order_id'], 'a payment on the earlier order is still recognised');
check($hook('payment.captured', $first['order_id'], 'pay_B1', $first['amount_paise']) === 'processed' && $one('SELECT payment_status FROM dil_se_book_orders WHERE edit_token = ?', [$b['editToken']]) === 'paid', 'the webhook alone publishes the book');
check(dsbSendLink($pdo, $first['order_id']) && dsbSendLink($pdo, $first['order_id']) && (int)$one("SELECT COUNT(*) FROM email_logs WHERE template_type = 'dil_se_book'") === 1, 'the buyer gets one email');
$sig = hash_hmac('sha256', $first['order_id'] . '|pay_B1', 'test-secret');
check(dsbVerifyAndFulfillPayment($pdo, $cfg, $first['order_id'], 'pay_B1', $sig)['paymentStatus'] === 'paid', 'the browser arriving later is fine');
check($hook('payment.captured', $dearer['order_id'], 'pay_B2', $dearer['amount_paise']) === 'book_already_paid' && $one('SELECT status FROM dil_se_book_payments WHERE order_id = ?', [$dearer['order_id']]) === 'reconciliation_required', 'a second payment is kept for review');
$hook('refund.processed', $dearer['order_id'], 'pay_B2', 0, ['id' => 'rf1', 'amount' => $dearer['amount_paise']]);
check($one('SELECT payment_status FROM dil_se_book_orders WHERE edit_token = ?', [$b['editToken']]) === 'paid', 'refunding it leaves the book up');
$hook('refund.processed', $first['order_id'], 'pay_B1', 0, ['id' => 'rf2', 'amount' => $first['amount_paise']]);
check($one('SELECT payment_status FROM dil_se_book_orders WHERE edit_token = ?', [$b['editToken']]) === 'refunded', 'refunding the real one takes it down');
$late = $book(1);
$pdo->prepare("UPDATE dil_se_book_orders SET order_id = 'order_before', payment_status = 'pending', amount_paise = 14900, buyer_json = ? WHERE edit_token = ?")->execute(['{"email":"asha@example.com"}', $late['editToken']]);
check(dsbOrderFor($pdo, 'order_before', '') === 'order_before' && $hook('payment.captured', 'order_before', 'pay_L', 14900) === 'processed', 'an order opened before the update can still be paid');
check((int)$one('SELECT COUNT(*) FROM ' . salesSql($pdo) . " o WHERE o.order_id = 'order_before'") === 1, 'and is counted once');

// ---- Guest checkout: the webhook delivers too
$pdo->prepare("INSERT INTO guest_gift_claims (id, order_id, guest_user_id, email, template_slug, template_key, created_at, updated_at) VALUES ('clm_1', 'order_bash', 'u1', 'asha@example.com', 'midnight-birthday-bash', 'midnightbday', ?, ?)")->execute([$now, $now]);
guestClaimDeliverForOrder($pdo, 'order_bash', 'test-secret', $now);
$claim = $pdo->query("SELECT * FROM guest_gift_claims WHERE id = 'clm_1'")->fetch();
$url = guestClaimDeliver($pdo, $claim, 'test-secret', $now);
check($claim['status'] === 'paid' && $claim['email_sent_at'] !== null && hash('sha256', explode('token=', $url)[1]) === $claim['token_hash'], 'webhook and browser hand over the same working link');
check(guestClaimSendEmail($pdo, $claim, $url) && $one("SELECT recipient_email FROM email_logs WHERE template_type = 'guest_gift_claim'") === 'asha@example.com', 'the link is emailed');
$pdo->prepare("INSERT INTO guest_gift_claims (id, order_id, guest_user_id, email, template_slug, template_key, created_at, updated_at) VALUES ('clm_2', 'order_party', 'u1', 'asha@example.com', 'new-year-2027-3d', 'newyear3d', ?, ?)")->execute([$now, $now]);
guestClaimDeliverForOrder($pdo, 'order_party', 'test-secret', $now);
check($one("SELECT status FROM guest_gift_claims WHERE id = 'clm_2'") === 'pending_payment', 'an unpaid order delivers nothing');

// ---- The real webhook address, over HTTP, for every checkout
$ord->execute(['order_H1', null, 'midnight-birthday-bash', 'created', $now, null]);
$pdo->prepare("INSERT INTO guest_gift_claims (id, order_id, guest_user_id, email, template_slug, template_key, created_at, updated_at) VALUES ('clm_3', 'order_H1', 'u1', 'asha@example.com', 'midnight-birthday-bash', 'midnightbday', ?, ?)")->execute([$now, $now]);
$pdo->prepare("INSERT INTO special_gifts (id, product, token, payload_json, created_at, updated_at) VALUES ('gH', 'thank-you-khat', 'tokH', '{}', ?, ?)")->execute([$now, $now]);
$sp->execute(['order_H2', 'gH', 'thank-you-khat', 2900, 'created', null, null, $now, null]);
$pdo->exec("UPDATE special_orders SET payload_json = '{\"k\":\"khat\",\"t\":\"Meera\",\"f\":\"Aarav\"}' WHERE order_id = 'order_H2'");
$h3 = $open($book(1))['order_id'];
$pdo->prepare("UPDATE dil_se_book_payments SET order_id = 'order_H3' WHERE order_id = ?")->execute([$h3]);
$port = random_int(20000, 40000);
$server = proc_open([PHP_BINARY, '-S', "127.0.0.1:$port", '-t', __DIR__ . '/../public/api'], [1 => ['file', "$dir/server.log", 'a'], 2 => ['file', "$dir/server.log", 'a']], $pipes);
for ($i = 0; $i < 50 && !@fsockopen('127.0.0.1', $port); $i++) { usleep(100000); }
$post = static function (string $event, string $order, string $pay, int $paise) use ($port): array {
    $body = json_encode(['event' => 'payment.captured', 'payload' => ['payment' => ['entity' => ['id' => $pay, 'order_id' => $order, 'amount' => $paise, 'currency' => 'INR', 'status' => 'captured']]]]);
    $out = file_get_contents("http://127.0.0.1:$port/razorpay-webhook.php", false, stream_context_create(['http' => ['method' => 'POST', 'ignore_errors' => true, 'content' => $body,
        'header' => "Content-Type: application/json\r\nX-Razorpay-Event-Id: $event\r\nX-Razorpay-Signature: " . hash_hmac('sha256', $body, 'test-hook')]]));
    return [(int)explode(' ', $http_response_header[0])[1], (string)$out];
};
$sent = ['template' => $post('ev1', 'order_H1', 'pay_H1', 9900), 'gift' => $post('ev2', 'order_H2', 'pay_H2', 2900), 'book' => $post('ev3', 'order_H3', 'pay_H3', 14900), 'other' => $post('ev4', 'order_Elsewhere', 'pay_H4', 500)];
check(array_column($sent, 0) === [200, 200, 200, 200], 'the webhook answers every checkout: ' . json_encode($sent));
check((int)$one('SELECT COUNT(*) FROM ' . salesSql($pdo) . " o WHERE o.status = 'paid' AND o.payment_id IN ('pay_H1', 'pay_H2', 'pay_H3')") === 3, 'and all three sales are counted');
check($one("SELECT status FROM guest_gift_claims WHERE id = 'clm_3'") === 'paid', 'and the guest gift is delivered');
check($one("SELECT processed_status FROM payment_webhook_logs WHERE event_id = 'ev4'") === 'unmatched_order', 'a payment for something else is kept in the log');
$sp->execute(['order_H5', 'gH5', 'thank-you-khat', 2900, 'created', null, null, $now, null]);
$pdo->exec("INSERT INTO special_gifts (id, product, token, payload_json, created_at, updated_at) VALUES ('gH5', 'thank-you-khat', 'tokH5', '{}', $now, $now)");
$pdo->exec("UPDATE special_orders SET payload_json = 'broken' WHERE order_id = 'order_H5'");
$broken = $post('ev5', 'order_H5', 'pay_H5', 2900)[0];
$pdo->exec("UPDATE special_orders SET payload_json = '{\"k\":\"khat\",\"t\":\"Meera\",\"f\":\"Aarav\"}' WHERE order_id = 'order_H5'");
check($broken === 500 && $post('ev5', 'order_H5', 'pay_H5', 2900)[0] === 200 && $one("SELECT status FROM special_orders WHERE order_id = 'order_H5'") === 'paid' && (int)$one("SELECT COUNT(*) FROM payment_webhook_logs WHERE event_id = 'ev5'") === 1, 'an event that failed is worked on when it is sent again');
proc_terminate($server);

echo $failed ? "\n$failed failed\n" : "\nAll passed\n";
exit($failed ? 1 : 0);
