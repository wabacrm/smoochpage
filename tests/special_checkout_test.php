<?php
declare(strict_types=1);
// Paid checkout for the special gifts: pricing, what a payment buys, refunds, and the ways around paying.
// Uses throwaway databases and made-up Razorpay ids. No payment provider or mail server is contacted.
require_once __DIR__ . '/../public/api/lib/special_orders.php';
require_once __DIR__ . '/../public/api/vendor/autoload.php';
$failed = 0;
function check(bool $ok, string $label): void { global $failed; $failed += $ok ? 0 : 1; echo ($ok ? 'PASS: ' : 'FAIL: ') . $label . "\n"; }
function refused(callable $job): string { try { $job(); return ''; } catch (SpecialGiftException $e) { return $e->errorCode; } }
$dir = sys_get_temp_dir() . '/sp-checkout-' . bin2hex(random_bytes(4));
mkdir($dir);
$schema = static function (PDO $pdo): void {
    foreach (array_filter(array_map('trim', explode(";\n", (string)file_get_contents(__DIR__ . '/e2e/template-packages/schema.sql')))) as $sql) { $pdo->exec($sql); }
    ensureSpecialGiftTables($pdo);
};
file_put_contents("$dir/config.php", '<?php return ' . var_export([
    'app_env' => 'test', 'db_dsn' => "sqlite:$dir/db.sqlite", 'email_dry_run' => true, 'firebase_project_id' => 'smooch-test',
    'razorpay_key_id' => 'rzp_test_x', 'razorpay_key_secret' => 'test-secret', 'razorpay_webhook_secret' => 'test-hook',
], true) . ';');
putenv("SMOOCHPAGE_CONFIG_PATH=$dir/config.php");
$cfg = loadAppConfig();
$pdo = new PDO("sqlite:$dir/db.sqlite", null, null, [PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION, PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC]);
$schema($pdo);
$now = time();
$n = 0;
$asked = [];
$razorpay = static function (int $paise, string $receipt, array $notes) use (&$n, &$asked): string { $asked[] = $paise; return 'order_T' . (++$n); };
$gift = static fn(string $k, array $more = []): array => ['card' => ['k' => $k, 't' => 'Meera', 'f' => 'Aarav', 'm' => 'Hi', $k => $more + ($k === 'thanks' ? ['to' => 'Meera', 'from' => 'Aarav', 'letter' => 'Thank you'] : ['kind' => $k, 'to' => 'Meera', 'from' => 'Aarav', 'letter' => 'Hello'])]];
$save = static fn(array $body, string $ip = 'ip') => specialSave($pdo, $body, $ip, $now);
$order = static fn(array $saved, array $more = []) => specialCreateOrder($pdo, $more + $saved + ['email' => 'Buyer@Example.com', 'agreed' => true], $cfg, 'ip', $now, $razorpay);
$one = static function (string $sql, array $args = []) use ($pdo) { $s = $pdo->prepare($sql); $s->execute($args); return $s->fetchColumn(); };

// Prices shown and prices charged
preg_match_all("/'([a-z-]+)':(\d+)/", (string)file_get_contents(__DIR__ . '/../src/special/prices.ts'), $m);
check(array_map('intval', array_combine($m[1], $m[2])) === array_map(static fn($g) => intdiv($g['paise'], 100), SPECIAL_GIFTS), 'the page shows the prices the server charges');
preg_match('/roadTrip=(\d+)/', (string)file_get_contents(__DIR__ . '/../src/special/prices.ts'), $m);
check((int)$m[1] * 100 === SPECIAL_ROAD_TRIP_PAISE, 'the road trip add-on matches too');

// Saving, pricing and ordering
$island = $save($gift('bday'));
check($island['amount'] === SPECIAL_GIFTS['birthday-island']['paise'], 'an island has its own price');
preg_match('/\^c=\((.+?)\)\$/', (string)file_get_contents(__DIR__ . '/../src/utils/codec.ts'), $m);
check(preg_match('/^' . $m[1] . '$/D', $island['id']) === 1, 'the recipient’s page accepts the gift’s id');
check((int)$one('SELECT COUNT(*) FROM cards') === 0, 'saving does not publish anything');
check(refused(fn() => $order($island, ['token' => 'guess'])) === 'gift_not_found' && refused(fn() => $order($island, ['id' => 'zz'])) === 'gift_not_found', 'a saved gift needs its private token');
check(refused(fn() => $order($island, ['email' => 'nope'])) === 'invalid_email', 'an email is required');
check(refused(fn() => $order($island, ['agreed' => 'yes'])) === 'agreement_required', 'the terms are required');
$first = $order($island, ['amount' => 1, 'price' => 1]);
check($asked === [SPECIAL_GIFTS['birthday-island']['paise']], 'a price sent by the browser is ignored');
check($order($island)['order_id'] === $first['order_id'] && count($asked) === 1, 'trying again reuses the same order');

// Switching the road trip on after ordering without it
$save($gift('bday', ['road' => true, 'arch' => 'Sneaky', 'letter' => 'Edited later']) + $island);
$second = $order($island);
check($second['amount'] === $first['amount'] + SPECIAL_ROAD_TRIP_PAISE && $second['order_id'] !== $first['order_id'], 'adding the road trip needs a new, dearer order');
$paid = specialComplete($pdo, $first['order_id'], 'pay_A', $first['amount'], $now);
$card = json_decode((string)$one('SELECT payload_json FROM cards WHERE id = ?', [$island['id']]), true);
check($card['bday']['road'] === false && $card['bday']['letter'] === 'Hello', 'paying the old order publishes the old version');
check(specialUrl($paid['gift']) === 'https://smoochpage.store/special/island#c=' . $island['id'] && $paid['email_sent'], 'the maker gets the link, and an email');
check($one('SELECT recipient_email FROM email_logs') === 'buyer@example.com' && $one('SELECT entitlement_source FROM cards') === 'special_gift', 'the email goes to the address given');
$again = specialComplete($pdo, $first['order_id'], 'pay_A', $first['amount'], $now);
check(!$again['fresh'] && (int)$one('SELECT COUNT(*) FROM cards') === 1 && (int)$one('SELECT COUNT(*) FROM email_logs') === 1, 'hearing about a payment twice changes nothing');
check(refused(fn() => $save($gift('bday') + $island)) === 'gift_live', 'a live gift can’t be edited');
check(refused(fn() => $order($island)) === 'gift_live', 'or sold again');
check(refused(fn() => specialComplete($pdo, $second['order_id'], 'pay_B', $second['amount'], $now)) === 'gift_already_paid', 'a second payment for one gift is flagged');
check($one('SELECT status FROM special_orders WHERE order_id = ?', [$second['order_id']]) === 'reconciliation_required', 'and kept for review');

// Wrong amounts, refunds, other failures
$hook = static fn(string $type, string $oid, string $pid, array $pay = [], array $refund = []) => specialWebhook($pdo, ['event' => $type, 'payload' => ['payment' => ['entity' => $pay + ['id' => $pid, 'order_id' => $oid, 'currency' => 'INR']], 'refund' => ['entity' => $refund]]], $oid, $pid, $now);
$khat = $save($gift('thanks'));
$ko = $order($khat);
check($hook('payment.captured', $ko['order_id'], 'pay_C', ['amount' => 100]) === 'amount_mismatch' && !$one('SELECT 1 FROM cards WHERE id = ?', [$khat['id']]), 'a payment of the wrong amount unlocks nothing');
$roof = $save($gift('sorry'));
$ro = $order($roof);
$hook('payment.failed', $ro['order_id'], 'pay_D', ['error_description' => 'Declined']);
check($order($roof)['order_id'] === $ro['order_id'], 'a declined card can try again');
check($hook('payment.captured', $ro['order_id'], 'pay_E', ['amount' => $ro['amount']]) === 'processed' && (int)$one('SELECT is_active FROM cards WHERE id = ?', [$roof['id']]) === 1, 'the webhook alone is enough to go live');
$hook('refund.processed', $ro['order_id'], 'pay_E', [], ['id' => 'rfnd_1', 'amount' => 100]);
check((int)$one('SELECT is_active FROM cards WHERE id = ?', [$roof['id']]) === 1, 'a partial refund keeps the gift');
$hook('refund.processed', $ro['order_id'], 'pay_E', [], ['id' => 'rfnd_2', 'amount' => $ro['amount']]);
check((int)$one('SELECT is_active FROM cards WHERE id = ?', [$roof['id']]) === 0, 'a full refund takes it down');
check(refused(fn() => specialComplete($pdo, $ro['order_id'], 'pay_E', $ro['amount'], $now)) === 'refunded', 'and it can’t come back');
$hook('refund.processed', $second['order_id'], 'pay_B', [], ['id' => 'rfnd_3', 'amount' => $second['amount']]);
check((int)$one('SELECT is_active FROM cards WHERE id = ?', [$island['id']]) === 1, 'refunding a duplicate leaves the paid gift up');

// Art gifts
$print = str_repeat('a', 64);
$art = ['product' => 'love-photo', 'print' => $print, 'to' => 'Meera', 'from' => 'Aarav'];
$rose = $save($art);
$unlock = static fn(string $p, array $more = []) => specialUnlock($pdo, $more + $rose + ['product' => 'love-photo', 'print' => $p], $now);
check(refused(fn() => $unlock($print)) === 'payment_required', 'art stays locked until it is paid for');
check(refused(fn() => $save(['product' => 'birthday-island'] + $art)) === 'unknown_product', 'an island can’t be bought at an art price');
$ao = $order($rose);
$done = specialComplete($pdo, $ao['order_id'], 'pay_F', null, $now);
check(str_starts_with(specialUrl($done['gift']), 'https://smoochpage.store/special/love-photo#a=' . $rose['id'] . '.'), 'art comes back through the maker’s own link');
check(count($unlock($print)['versions']) === 1 && $unlock($print)['unlocked'], 'the paid artwork can be saved again and again');
check(count($unlock(str_repeat('b', 64))['versions']) === 2, 'one correction is allowed');
check(refused(fn() => $unlock(str_repeat('c', 64))) === 'different_artwork' && $unlock($print)['unlocked'], 'a third artwork needs its own payment');
check(refused(fn() => $unlock($print, ['product' => 'love-video'])) === 'payment_required', 'a payment doesn’t open another tool');
$hook('refund.processed', $ao['order_id'], 'pay_F', [], ['id' => 'rfnd_4', 'amount' => $ao['amount']]);
check(refused(fn() => $unlock($print)) === 'payment_required', 'a refund locks the art again');

// Coupons made in the admin panel
$coupon = $pdo->prepare('INSERT INTO coupons (code, discount_type, discount_value, min_order_inr, max_uses, used_count, expires_at, is_active, created_at) VALUES (?, ?, ?, ?, ?, 0, ?, ?, 0)');
foreach ([['HALF', 'percent', 50, 0, 1, $now + 60, 1], ['FLAT20', 'flat', 20, 0, null, null, 1], ['HUGE', 'flat', 5000, 0, null, null, 1], ['OFF', 'percent', 50, 0, null, null, 0], ['OLD', 'percent', 50, 0, null, $now - 1, 1], ['BIG', 'percent', 50, 150, null, null, 1]] as $row) { $coupon->execute($row); }
$try = static fn(mixed $code) => specialCheckCoupon($pdo, ['product' => 'new-year-story', 'code' => $code, 'amount' => 1], $now);
check($try(' half ') === ['code' => 'HALF', 'amount' => 4950, 'discount' => 4950] && $try('FLAT20')['amount'] === 7900, 'a coupon takes its percentage or rupees off');
check(specialCheckCoupon($pdo, ['product' => 'maan-jao-rooftop', 'code' => 'flat20'], $now)['amount'] === 7900, 'a coupon works on Maan Jao');
check($try('HUGE')['amount'] === 100, 'and always leaves a rupee to pay');
foreach (['NOPE' => 'invalid_coupon', '' => 'invalid_coupon', 'OFF' => 'invalid_coupon', 'OLD' => 'expired_coupon', 'BIG' => 'coupon_min_not_met'] as $code => $why) { check(refused(fn() => $try((string)$code)) === $why, "a coupon that can't be used is refused: " . ($code ?: 'empty') . " ($why)"); }
check(refused(fn() => $try(['HALF'])) === 'invalid_coupon', 'odd coupon input is refused');
$story = $save($gift('nystory', ['letter' => 'Hello']));
check($story['amount'] === 9900 && $order($story)['amount'] === 9900, 'the New Year gift is ₹99 without a coupon');
check(refused(fn() => $order($story, ['coupon' => 'NOPE'])) === 'invalid_coupon', 'a bad coupon opens no payment');
$half = $order($story, ['coupon' => 'half', 'amount' => 1]);
check($half['amount'] === 4950 && end($asked) === 4950 && $order($story, ['coupon' => 'HALF'])['order_id'] === $half['order_id'], 'the server works out the discounted price, once per order');
check((int)$one("SELECT used_count FROM coupons WHERE code = 'HALF'") === 0, 'a coupon isn’t used until the payment');
check(refused(fn() => specialComplete($pdo, $half['order_id'], 'pay_wrong', 9900, $now)) === 'amount_mismatch', 'another amount doesn’t match the coupon order');
$story = $save($gift('nystory', ['letter' => 'Hello']));
$half = $order($story, ['coupon' => 'HALF']);
$late = $order($save($gift('nystory', ['letter' => 'Late'])), ['coupon' => 'HALF']);
$hook('payment.captured', $half['order_id'], 'pay_H', ['amount' => 4950]);
specialComplete($pdo, $half['order_id'], 'pay_H', null, $now);
check((int)$one('SELECT is_active FROM cards WHERE id = ?', [$story['id']]) === 1 && (int)$one("SELECT used_count FROM coupons WHERE code = 'HALF'") === 1, 'paying the discounted price delivers the gift and counts the coupon once');
check(refused(fn() => $try('HALF')) === 'coupon_exhausted', 'a used-up coupon stops working');
check(specialComplete($pdo, $late['order_id'], 'pay_L', 4950, $now)['fresh'], 'someone already paying with it still gets their gift');

// Limits and tidying
for ($i = 0; $i < SPECIAL_HOURLY_LIMIT; $i++) { $save($art, 'busy'); }
check(refused(fn() => $save($art, 'busy')) === 'rate_limit_exceeded', 'one address can’t save without end');
$pdo->prepare('UPDATE special_gifts SET updated_at = ? WHERE ip_hash = ?')->execute([$now - 40 * 86400, 'busy']);
$save($art, 'tidy');
check(!$one("SELECT 1 FROM special_gifts WHERE ip_hash = 'busy'") && $one('SELECT 1 FROM special_gifts WHERE id = ?', [$island['id']]), 'old unpaid drafts are cleared, paid gifts stay');

// Over HTTP, through the real endpoints
$key = openssl_pkey_new(['private_key_bits' => 2048]);
openssl_x509_export(openssl_csr_sign(openssl_csr_new(['commonName' => 'test'], $key), null, $key, 2), $cert);
file_put_contents("$dir/smoochpage_firebase_x509_v1.json", json_encode(['expires_at' => $now + 9999, 'keys' => ['k' => $cert]]));
$pdo->exec('ALTER TABLE users ADD COLUMN photo_url TEXT');
$jwt = Firebase\JWT\JWT::encode(['iss' => 'https://securetoken.google.com/smooch-test', 'aud' => 'smooch-test', 'sub' => 'buyer-uid', 'iat' => $now, 'exp' => $now + 3600, 'auth_time' => $now, 'email' => 'buyer@example.com', 'name' => 'Buyer', 'firebase' => ['sign_in_provider' => 'password']], $key, 'RS256', 'k');
$port = random_int(20000, 40000);
$server = proc_open([PHP_BINARY, '-d', "sys_temp_dir=$dir", '-S', "127.0.0.1:$port", '-t', __DIR__ . '/../public'], [1 => ['file', "$dir/log", 'a'], 2 => ['file', "$dir/log", 'a']], $pipes, null, ['SMOOCHPAGE_CONFIG_PATH' => "$dir/config.php", 'TMPDIR' => $dir, 'PATH' => (string)getenv('PATH')]);
for ($i = 0; $i < 50 && !@fsockopen('127.0.0.1', $port); $i++) { usleep(100000); }
$post = static function (string $path, array|string $body, array $headers = []) use ($port): array {
    $c = curl_init("http://127.0.0.1:$port/api/$path");
    curl_setopt_array($c, [CURLOPT_RETURNTRANSFER => true, CURLOPT_POSTFIELDS => is_string($body) ? $body : json_encode($body), CURLOPT_HTTPHEADER => ['Content-Type: application/json', ...$headers]]);
    $out = json_decode((string)curl_exec($c), true) ?: [];
    return ['http' => curl_getinfo($c, CURLINFO_RESPONSE_CODE)] + $out;
};
$get = static fn(string $id) => (int)substr((get_headers("http://127.0.0.1:$port/api/card.php?id=$id") ?: ['HTTP/1.1 000'])[0], 9, 3);
/** Posts to the return page as the buyer's browser would, and answers where it is sent next. */
$back = static function (string $page, array $form, string $method = 'POST') use ($port): string {
    $c = curl_init("http://127.0.0.1:$port/api/special-return.php?page=" . rawurlencode($page));
    curl_setopt_array($c, [CURLOPT_RETURNTRANSFER => true, CURLOPT_HEADER => true] + ($method === 'POST' ? [CURLOPT_POSTFIELDS => http_build_query($form)] : []));
    $answer = (string)curl_exec($c);
    return curl_getinfo($c, CURLINFO_HTTP_CODE) === 303 && preg_match('/^Location: (.*)\r$/mi', $answer, $m) ? $m[1] : '';
};
try {
    $me = ['Authorization: Bearer ' . $jwt];
    foreach (['bday', 'sorry', 'thanks'] as $k) {
        $r = $post('card.php', $gift($k)['card'], $me);
        check($r['http'] === 402 && $r['code'] === 'special_gift_checkout', "$k: the free card API refuses the paid gift");
    }
    $classic = $post('card.php', ['k' => 'bday', 't' => 'A', 'f' => 'B', 'm' => 'Hi'], $me);
    check($classic['http'] === 201, 'classic cards are still free');
    $r = $post('card.php?action=update', ['i' => $classic['id'] ?? ''] + $gift('bday')['card'], $me);
    check($r['http'] === 402, 'a free card can’t be edited into a paid gift');
    $r = $post('card.php?action=update', ['i' => $island['id'], 'k' => 'bday', 't' => 'New', 'f' => 'Name', 'm' => 'Hi'], $me);
    check($r['http'] === 403 && ($r['code'] ?? '') === 'special_gift_locked', 'a paid gift can’t be rewritten for someone else');
    $s = $post('special-checkout.php?action=save', $gift('thanks'));
    check($s['http'] === 200 && $get($s['id']) === 404, 'an unpaid gift has no working link');
    specialCreateOrder($pdo, $s + ['email' => 'web@example.com', 'agreed' => true], $cfg, 'web', $now, static fn() => 'order_WEB');
    $pay = ['razorpay_order_id' => 'order_WEB', 'razorpay_payment_id' => 'pay_WEB'];
    check($post('special-checkout.php?action=verify', $pay + ['razorpay_signature' => 'forged'])['http'] === 400 && $get($s['id']) === 404, 'a forged payment is refused');
    $r = $post('special-checkout.php?action=verify', $pay + ['razorpay_signature' => hash_hmac('sha256', 'order_WEB|pay_WEB', 'test-secret')]);
    check($r['http'] === 200 && str_ends_with($r['url'], '/special/thank-you#c=' . $s['id']) && $r['email_sent'] && $get($s['id']) === 200, 'a real one opens the link');
    $r = $post('special-checkout.php?action=status', ['id' => $s['id'], 'token' => $s['token']]);
    check($r['status'] === 'paid' && !isset($r['order_id']), 'the maker can pick up where they left off');
    $event = json_encode(['event' => 'refund.processed', 'payload' => ['payment' => ['entity' => ['id' => 'pay_WEB', 'order_id' => 'order_WEB', 'currency' => 'INR', 'amount_refunded' => 2900]], 'refund' => ['entity' => ['id' => 'rfnd_W', 'payment_id' => 'pay_WEB', 'amount' => 2900]]]]);
    check($post('razorpay-webhook.php', $event, ['X-Razorpay-Signature: nope'])['http'] === 400 && $get($s['id']) === 200, 'an unsigned webhook is refused');
    $r = $post('razorpay-webhook.php', $event, ['X-Razorpay-Signature: ' . hash_hmac('sha256', $event, 'test-hook')]);
    check($r['http'] === 200 && $get($s['id']) === 404, 'a signed refund takes the gift down');
    $r = $post('special-checkout.php?action=coupon', ['product' => 'new-year-story', 'code' => 'flat20']);
    check($r['http'] === 200 && $r['amount'] === 7900 && $post('special-checkout.php?action=coupon', ['product' => 'new-year-story', 'code' => 'x'])['http'] === 400, 'the coupon box gets its answer over the web');
    // Coming back from Razorpay's full page
    $s = $post('special-checkout.php?action=save', $gift('thanks'));
    $r = $post('special-checkout.php?action=status', ['id' => $s['id'], 'token' => $s['token']]);
    check($r['to'] === 'Meera' && $r['product'] === 'thank-you-khat', 'another browser can show whose gift it is paying for');
    specialCreateOrder($pdo, $s + ['email' => 'page@example.com', 'agreed' => true], $cfg, 'page', $now, static fn() => 'order_PAGE');
    $pay = ['razorpay_order_id' => 'order_PAGE', 'razorpay_payment_id' => 'pay_PAGE'];
    $from = '/special/create/thank-you';
    check($back($from, ['error' => ['code' => 'BAD_REQUEST_ERROR', 'description' => 'x']]) === "$from?payment=failed" && $get($s['id']) === 404, 'a failed payment goes back to the same page');
    check($back($from, $pay + ['razorpay_signature' => 'forged']) === "$from?payment=unsure" && $back($from, ['razorpay_order_id' => ['x']]) === "$from?payment=unsure" && $back($from, [], 'GET') === "$from?payment=unsure" && $get($s['id']) === 404, 'a forged or empty return opens nothing');
    $signed = $pay + ['razorpay_signature' => hash_hmac('sha256', 'order_PAGE|pay_PAGE', 'test-secret')];
    check($back($from, $signed) === "$from?payment=done" && $get($s['id']) === 200, 'a real one makes the gift live');
    check($back($from, $signed) === "$from?payment=done", 'arriving twice is harmless');
    foreach (['https://evil.example', '//evil.example', '/special/../admin', "/special/pay\r\nX: y", '/account', ''] as $elsewhere) {
        check($back($elsewhere, []) === '/special?payment=unsure', 'it only returns to our own pages: ' . json_encode($elsewhere));
    }
    check($post('special-checkout.php?action=create_order', ['id' => 'x', 'token' => ['a']])['http'] === 404, 'odd input gets a plain answer');
} finally {
    proc_terminate($server);
    proc_close($server);
    if ($failed) { echo file_get_contents("$dir/log"); }
    array_map('unlink', glob("$dir/*") ?: []);
    @rmdir($dir);
}
exit($failed ? 1 : 0);
