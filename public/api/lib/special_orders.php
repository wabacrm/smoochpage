<?php
declare(strict_types=1);

require_once __DIR__ . '/card_payload.php';
require_once __DIR__ . '/special_gifts.php';
require_once __DIR__ . '/coupons.php';
require_once __DIR__ . '/bouquet_payments.php';
require_once __DIR__ . '/guest_users.php';
require_once __DIR__ . '/rate_limit.php';
require_once __DIR__ . '/mailer.php';
require_once __DIR__ . '/meta_capi.php';

/*
 * Checkout for the special gifts. One payment makes one gift live, and a live gift can't be changed.
 *
 * A saved gift waits in special_gifts, which nothing public reads. Paying copies the exact version that
 * was priced (kept on the order) into cards, which is where recipients' links look. So there is no
 * unpaid link to find, and changing a gift after its order was priced changes nothing that was bought.
 */

const SPECIAL_ROAD_TRIP_PAISE = 5000;
/** An art payment covers one set of photos and names, plus one correction. */
const SPECIAL_ART_VERSIONS = 2;
const SPECIAL_HOURLY_LIMIT = 60;
const SPECIAL_DRAFT_DAYS = 30;
const SPECIAL_SITE = 'https://smoochpage.store';

final class SpecialGiftException extends RuntimeException {
    public function __construct(string $message, public readonly int $httpStatus, public readonly string $errorCode) {
        parent::__construct($message);
    }
}

function ensureSpecialGiftTables(PDO $pdo): void {
    $mysql = $pdo->getAttribute(PDO::ATTR_DRIVER_NAME) === 'mysql';
    $end = $mysql ? ' ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci' : '';
    $long = $mysql ? 'LONGTEXT' : 'TEXT';
    $pdo->exec("CREATE TABLE IF NOT EXISTS special_gifts (
        id VARCHAR(16) PRIMARY KEY,
        token VARCHAR(48) NOT NULL,
        product VARCHAR(32) NOT NULL,
        payload_json $long NOT NULL,
        status VARCHAR(16) NOT NULL DEFAULT 'draft',
        order_id VARCHAR(64) DEFAULT NULL,
        ip_hash VARCHAR(64) NOT NULL DEFAULT '',
        created_at INTEGER NOT NULL,
        updated_at INTEGER NOT NULL" . ($mysql ? ', INDEX idx_sg_ip (ip_hash, created_at), INDEX idx_sg_status (status, updated_at)' : '') . "
    )$end");
    $pdo->exec("CREATE TABLE IF NOT EXISTS special_orders (
        order_id VARCHAR(64) PRIMARY KEY,
        gift_id VARCHAR(16) NOT NULL,
        product VARCHAR(32) NOT NULL,
        payload_json $long DEFAULT NULL,
        payload_hash VARCHAR(64) NOT NULL,
        email VARCHAR(190) NOT NULL,
        amount_paise INTEGER NOT NULL,
        status VARCHAR(32) NOT NULL DEFAULT 'created',
        payment_id VARCHAR(64) DEFAULT NULL,
        refund_id VARCHAR(64) DEFAULT NULL,
        note VARCHAR(255) DEFAULT NULL,
        ip_hash VARCHAR(64) NOT NULL DEFAULT '',
        agreed_at INTEGER NOT NULL,
        created_at INTEGER NOT NULL,
        paid_at INTEGER DEFAULT NULL,
        email_sent_at INTEGER DEFAULT NULL" . ($mysql ? ', INDEX idx_so_gift (gift_id), INDEX idx_so_payment (payment_id), INDEX idx_so_ip (ip_hash, created_at)' : '') . "
    )$end");
    // Its own table, so orders already on the live site don't need changing.
    $pdo->exec("CREATE TABLE IF NOT EXISTS special_order_coupons (
        order_id VARCHAR(64) PRIMARY KEY,
        coupon_code VARCHAR(32) NOT NULL,
        discount_paise INTEGER NOT NULL
    )$end");
}

function specialIsArt(string $product): bool {
    return !isset(SPECIAL_GIFTS[$product]['path']);
}

function specialPrice(string $product, array $payload): int {
    return SPECIAL_GIFTS[$product]['paise'] + ($product === 'birthday-island' && !empty($payload['bday']['road']) ? SPECIAL_ROAD_TRIP_PAISE : 0);
}

/** What a coupon from the admin panel takes off this price. Percentages and limits work as they do for the other templates. */
function specialCoupon(PDO $pdo, mixed $typed, int $amount, int $now): array {
    $code = normalizeCouponCode(is_string($typed) ? $typed : '');
    $stmt = $pdo->prepare('SELECT * FROM coupons WHERE code = ? LIMIT 1');
    $stmt->execute([$code]);
    $coupon = $stmt->fetch(PDO::FETCH_ASSOC);
    $problem = match (true) {
        !$coupon || !(bool)$coupon['is_active'] => ['That coupon code isn’t valid.', 'invalid_coupon'],
        $coupon['expires_at'] !== null && (int)$coupon['expires_at'] < $now => ['That coupon code has expired.', 'expired_coupon'],
        $coupon['max_uses'] !== null && (int)$coupon['used_count'] >= (int)$coupon['max_uses'] => ['That coupon code has been used up.', 'coupon_exhausted'],
        (int)$coupon['min_order_inr'] * 100 > $amount => ['That coupon code needs an order of at least ₹' . (int)$coupon['min_order_inr'] . '.', 'coupon_min_not_met'],
        default => null,
    };
    if ($problem) {
        throw new SpecialGiftException($problem[0], 400, $problem[1]);
    }
    $value = max(0, (int)$coupon['discount_value']);
    $off = $coupon['discount_type'] === 'percent' ? (int)round($amount * min(95, $value) / 100) : $value * 100;
    // Razorpay can't take less than one rupee.
    $off = min($amount - 100, $off);
    return ['code' => (string)$coupon['code'], 'amount' => $amount - $off, 'discount' => $off];
}

/** The price after a coupon, before the gift is saved or paid for. */
function specialCheckCoupon(PDO $pdo, array $body, int $now): array {
    $product = is_string($body['product'] ?? null) ? $body['product'] : '';
    if (!isset(SPECIAL_GIFTS[$product])) {
        throw new SpecialGiftException('That gift isn’t available.', 400, 'unknown_product');
    }
    return specialCoupon($pdo, $body['code'] ?? null, specialPrice($product, []), $now);
}

function specialLimit(PDO $pdo, string $table, string $ipHash, int $now): void {
    $stmt = $pdo->prepare("SELECT COUNT(*) FROM $table WHERE ip_hash = ? AND created_at > ?");
    $stmt->execute([$ipHash, $now - 3600]);
    if ((int)$stmt->fetchColumn() >= SPECIAL_HOURLY_LIMIT) {
        throw new SpecialGiftException('That’s a lot of gifts in one hour. Please try again a little later.', 429, 'rate_limit_exceeded');
    }
}

function specialPrint(mixed $print): string {
    if (!is_string($print) || preg_match('/^[a-f0-9]{64}$/D', $print) !== 1) {
        throw new SpecialGiftException('Choose your photos again, then try once more.', 400, 'invalid_artwork');
    }
    return $print;
}

/** Turns what the browser sent into the version that is stored, priced and published. */
function specialClean(array $body): array {
    $product = is_string($body['product'] ?? null) ? $body['product'] : '';
    if ($product !== '') {
        if (!isset(SPECIAL_GIFTS[$product]) || !specialIsArt($product)) {
            throw new SpecialGiftException('That gift isn’t available.', 400, 'unknown_product');
        }
        return [$product, [
            'to' => sanitizeStringInput($body['to'] ?? '', 24),
            'from' => sanitizeStringInput($body['from'] ?? '', 24),
            'prints' => [specialPrint($body['print'] ?? null)],
        ]];
    }
    $clean = sanitizeCardPayloadWithCallback(is_array($body['card'] ?? null) ? $body['card'] : [], static function (int $status, string $message, string $code): never {
        throw new SpecialGiftException($message, $status, $code);
    });
    $product = specialGiftProduct($clean);
    if ($product === null) {
        throw new SpecialGiftException('That gift isn’t available.', 400, 'unknown_product');
    }
    if ($clean['t'] === '' || $clean['f'] === '' || ($clean[$clean['k']]['letter'] ?? '') === '') {
        throw new SpecialGiftException('Add both names and a letter first.', 400, 'gift_incomplete');
    }
    return [$product, $clean];
}

/** The gift behind an id and its private token. A wrong token and a missing gift look the same. */
function specialGift(PDO $pdo, mixed $id, mixed $token): array {
    $stmt = $pdo->prepare('SELECT * FROM special_gifts WHERE id = ? LIMIT 1');
    $stmt->execute([is_string($id) ? $id : '']);
    $gift = $stmt->fetch(PDO::FETCH_ASSOC);
    if (!$gift || !is_string($token) || !hash_equals((string)$gift['token'], $token)) {
        throw new SpecialGiftException('We couldn’t find that saved gift. Please save it again.', 404, 'gift_not_found');
    }
    return $gift;
}

/** Stores a gift, unpaid and out of reach, or replaces an unpaid one its maker is still editing. */
function specialSave(PDO $pdo, array $body, string $ipHash, int $now): array {
    [$product, $payload] = specialClean($body);
    $json = json_encode($payload, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES | JSON_THROW_ON_ERROR);
    if (!empty($body['id'])) {
        $gift = specialGift($pdo, $body['id'], $body['token'] ?? null);
        if ($gift['product'] !== $product) {
            throw new SpecialGiftException('That saved gift is a different kind.', 409, 'gift_mismatch');
        }
        // The status check is in the UPDATE itself, so a payment landing right now wins.
        $stmt = $pdo->prepare("UPDATE special_gifts SET payload_json = ?, updated_at = ? WHERE id = ? AND status = 'draft'");
        $stmt->execute([$json, $now, $gift['id']]);
        if ($stmt->rowCount() === 0 && $gift['status'] !== 'draft') {
            throw new SpecialGiftException('This gift is already live, so it can’t be changed.', 409, 'gift_live');
        }
        return ['id' => $gift['id'], 'token' => $gift['token'], 'amount' => specialPrice($product, $payload)];
    }
    specialLimit($pdo, 'special_gifts', $ipHash, $now);
    // Photos nobody paid to share shouldn't stay with us.
    $old = $now - SPECIAL_DRAFT_DAYS * 86400;
    $pdo->prepare("UPDATE special_orders SET payload_json = NULL WHERE status IN ('created', 'failed') AND created_at < ?")->execute([$old]);
    $pdo->prepare("DELETE FROM special_gifts WHERE status = 'draft' AND updated_at < ?")->execute([$old]);
    // Twelve characters is the longest id the site's gift links accept. Random enough that nobody guesses one.
    $id = '';
    while (strlen($id) < 12) {
        $id .= 'abcdefghijklmnopqrstuvwxyz0123456789'[random_int(0, 35)];
    }
    $token = bin2hex(random_bytes(20));
    $pdo->prepare('INSERT INTO special_gifts (id, token, product, payload_json, ip_hash, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?)')
        ->execute([$id, $token, $product, $json, $ipHash, $now, $now]);
    return ['id' => $id, 'token' => $token, 'amount' => specialPrice($product, $payload)];
}

/** Prices the saved version and opens a Razorpay order for it. The browser never names an amount. */
function specialCreateOrder(PDO $pdo, array $body, array $cfg, string $ipHash, int $now, ?callable $orderCreator = null): array {
    $gift = specialGift($pdo, $body['id'] ?? null, $body['token'] ?? null);
    if ($gift['status'] !== 'draft') {
        throw new SpecialGiftException('This gift is already paid for.', 409, 'gift_live');
    }
    $email = strtolower(trim(is_string($body['email'] ?? null) ? $body['email'] : ''));
    if (strlen($email) > 190 || !filter_var($email, FILTER_VALIDATE_EMAIL)) {
        throw new SpecialGiftException('Check your email address. We send the gift there.', 400, 'invalid_email');
    }
    if (($body['agreed'] ?? null) !== true) {
        throw new SpecialGiftException('Please agree to the terms and check your gift first.', 400, 'agreement_required');
    }
    $keyId = trim((string)($cfg['razorpay_key_id'] ?? ''));
    $keySecret = trim((string)($cfg['razorpay_key_secret'] ?? ''));
    if ($keyId === '' || $keySecret === '') {
        throw new SpecialGiftException('Payments aren’t available right now. Please try again later.', 503, 'gateway_not_configured');
    }
    $product = (string)$gift['product'];
    $payload = json_decode((string)$gift['payload_json'], true, 512, JSON_THROW_ON_ERROR);
    $amount = specialPrice($product, $payload);
    // The browser only names a code. What it is worth is worked out again here.
    $coupon = ($body['coupon'] ?? '') === '' ? null : specialCoupon($pdo, $body['coupon'], $amount, $now);
    $amount = $coupon['amount'] ?? $amount;
    $hash = hash('sha256', (string)$gift['payload_json']);
    $answer = ['amount' => $amount, 'currency' => 'INR', 'key_id' => $keyId, 'label' => SPECIAL_GIFTS[$product]['name'], 'email' => $email];

    // Closing the payment window and trying again reuses the same order, so it can't be paid twice.
    $stmt = $pdo->prepare("SELECT o.order_id FROM special_orders o LEFT JOIN special_order_coupons c ON c.order_id = o.order_id WHERE o.gift_id = ? AND o.payload_hash = ? AND o.email = ? AND o.amount_paise = ? AND COALESCE(c.coupon_code, '') = ? AND o.status IN ('created', 'failed') AND o.created_at > ? ORDER BY o.created_at DESC LIMIT 1");
    $stmt->execute([$gift['id'], $hash, $email, $amount, $coupon['code'] ?? '', $now - 86400]);
    $open = $stmt->fetchColumn();
    if ($open) {
        return ['order_id' => (string)$open] + $answer;
    }
    specialLimit($pdo, 'special_orders', $ipHash, $now);
    $receipt = 'sg_' . $gift['id'];
    $notes = ['type' => 'special_gift', 'gift_id' => (string)$gift['id'], 'product' => $product];
    try {
        $orderId = $orderCreator ? $orderCreator($amount, $receipt, $notes) : bouquetCallRazorpayOrderApi($keyId, $keySecret, $amount, $receipt, $notes);
    } catch (BouquetValidationException $e) {
        throw new SpecialGiftException('We couldn’t start the payment. Please try again.', 502, $e->errorCode);
    }
    if ($coupon) {
        $pdo->prepare('INSERT INTO special_order_coupons (order_id, coupon_code, discount_paise) VALUES (?, ?, ?)')->execute([$orderId, $coupon['code'], $coupon['discount']]);
    }
    $pdo->prepare('INSERT INTO special_orders (order_id, gift_id, product, payload_json, payload_hash, email, amount_paise, ip_hash, agreed_at, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)')
        ->execute([$orderId, $gift['id'], $product, $gift['payload_json'], $hash, $email, $amount, $ipHash, $now, $now]);
    return ['order_id' => $orderId] + $answer;
}

/** Where a paid gift is found: the recipient's link, or for art the maker's own unlocked page. */
function specialUrl(array $gift): string {
    $product = (string)$gift['product'];
    return SPECIAL_SITE . (specialIsArt($product) ? '/special/' . $product . '#a=' . $gift['id'] . '.' . $gift['token'] : SPECIAL_GIFTS[$product]['path'] . '#c=' . $gift['id']);
}

/**
 * Makes the paid version live. Safe to call twice: the browser and Razorpay's webhook both do.
 * Only call this once a Razorpay signature has been checked.
 */
function specialFulfil(PDO $pdo, string $orderId, string $paymentId, ?int $paidPaise, int $now): array {
    $lock = $pdo->getAttribute(PDO::ATTR_DRIVER_NAME) === 'mysql' ? ' FOR UPDATE' : '';
    $pdo->beginTransaction();
    try {
        $stmt = $pdo->prepare("SELECT * FROM special_orders WHERE order_id = ? LIMIT 1$lock");
        $stmt->execute([$orderId]);
        $order = $stmt->fetch(PDO::FETCH_ASSOC);
        if (!$order) {
            throw new SpecialGiftException('We couldn’t find that order.', 404, 'order_not_found');
        }
        $stmt = $pdo->prepare("SELECT * FROM special_gifts WHERE id = ? LIMIT 1$lock");
        $stmt->execute([$order['gift_id']]);
        $gift = $stmt->fetch(PDO::FETCH_ASSOC) ?: null;
        if ($order['status'] === 'paid') {
            $pdo->commit();
            return ['order' => $order, 'gift' => $gift, 'fresh' => false];
        }
        $problem = match (true) {
            $order['status'] === 'refunded' => 'refunded',
            $order['status'] === 'reconciliation_required' => 'needs_review',
            $paidPaise !== null && $paidPaise !== (int)$order['amount_paise'] => 'amount_mismatch',
            $gift === null || $order['payload_json'] === null => 'gift_missing',
            $gift['status'] !== 'draft' => 'gift_already_paid',
            default => '',
        };
        if ($problem !== '') {
            // Money may have arrived for something we can't deliver. Keep it visible instead of guessing.
            if ($order['status'] !== 'refunded') {
                $pdo->prepare("UPDATE special_orders SET status = 'reconciliation_required', payment_id = ?, note = COALESCE(note, ?), paid_at = COALESCE(paid_at, ?) WHERE order_id = ?")
                    ->execute([$paymentId, $problem, $now, $orderId]);
            }
            $pdo->commit();
            logApiError('special_gift_reconciliation', null, ['order_id' => $orderId, 'reason' => $problem]);
            throw new SpecialGiftException('Your payment reached us but this gift needs a hand. Write to support@smoochpage.store with order ' . $orderId . '. Please don’t pay again.', 409, $problem);
        }

        $payload = json_decode((string)$order['payload_json'], true, 512, JSON_THROW_ON_ERROR);
        if (!specialIsArt((string)$order['product'])) {
            $payload['i'] = $gift['id'];
            $userId = findOrCreateGuestUser($pdo, (string)$order['email'], '', $now);
            $pdo->prepare("INSERT INTO cards (id, user_id, purchase_id, entitlement_source, user_email, template_key, to_name, from_name, payload_json, passcode_hash, is_active, created_at, updated_at)
                           VALUES (?, ?, NULL, 'special_gift', ?, ?, ?, ?, ?, NULL, 1, ?, ?)")
                ->execute([$gift['id'], $userId, $order['email'], $payload['k'], $payload['t'], $payload['f'], json_encode($payload, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES | JSON_THROW_ON_ERROR), $now, $now]);
        }
        // The card now holds the gift, so the photos are kept once rather than three times.
        $kept = specialIsArt((string)$order['product']) ? (string)$order['payload_json'] : '{}';
        $pdo->prepare("UPDATE special_gifts SET status = 'paid', order_id = ?, payload_json = ?, updated_at = ? WHERE id = ?")->execute([$orderId, $kept, $now, $gift['id']]);
        $pdo->prepare("UPDATE special_orders SET status = 'paid', payment_id = ?, paid_at = ?, payload_json = NULL WHERE order_id = ?")->execute([$paymentId, $now, $orderId]);
        $pdo->commit();
        $order = ['status' => 'paid', 'payment_id' => $paymentId, 'paid_at' => $now, 'to' => $payload['t'] ?? $payload['to'] ?? ''] + $order;
        return ['order' => $order, 'gift' => ['status' => 'paid'] + $gift, 'fresh' => true];
    } catch (Throwable $e) {
        if ($pdo->inTransaction()) {
            $pdo->rollBack();
        }
        throw $e;
    }
}

/** Fulfils, then does the things that must never undo a payment: counting the coupon, the email and the ad-conversion record. */
function specialComplete(PDO $pdo, string $orderId, string $paymentId, ?int $paidPaise, int $now): array {
    $done = specialFulfil($pdo, $orderId, $paymentId, $paidPaise, $now);
    if ($done['fresh']) {
        try {
            $stmt = $pdo->prepare('SELECT coupon_code FROM special_order_coupons WHERE order_id = ?');
            $stmt->execute([$orderId]);
            $pdo->prepare('UPDATE coupons SET used_count = used_count + 1 WHERE code = ?')->execute([(string)$stmt->fetchColumn()]);
        } catch (Throwable $e) {
            logApiError('special_gift_coupon_count_failed', $e, ['order_id' => $orderId]);
        }
    }
    $sent = specialSendEmail($pdo, $orderId, $now);
    if ($done['fresh']) {
        try {
            metaCapiSendPurchase($pdo, [
                'order_id' => $orderId,
                'value' => (int)$done['order']['amount_paise'] / 100,
                'currency' => 'INR',
                'content_name' => SPECIAL_GIFTS[$done['order']['product']]['name'],
                'email' => $done['order']['email'],
            ]);
        } catch (Throwable $e) {
            logApiError('special_gift_capi_failed', $e, ['order_id' => $orderId]);
        }
    }
    return $done + ['email_sent' => $sent];
}

/** Sends the gift's link once. A failed send is released so the next check, or the webhook, tries again. */
function specialSendEmail(PDO $pdo, string $orderId, int $now): bool {
    $stmt = $pdo->prepare('SELECT o.*, g.token FROM special_orders o JOIN special_gifts g ON g.id = o.gift_id WHERE o.order_id = ? LIMIT 1');
    $stmt->execute([$orderId]);
    $order = $stmt->fetch(PDO::FETCH_ASSOC);
    if (!$order || $order['status'] !== 'paid') {
        return false;
    }
    if ($order['email_sent_at'] !== null) {
        return true;
    }
    $claim = $pdo->prepare('UPDATE special_orders SET email_sent_at = ? WHERE order_id = ? AND email_sent_at IS NULL');
    $claim->execute([$now, $orderId]);
    if ($claim->rowCount() === 0) {
        return true;
    }
    $ok = false;
    try {
        $art = specialIsArt((string)$order['product']);
        $name = SPECIAL_GIFTS[$order['product']]['name'];
        $url = specialUrl(['id' => $order['gift_id'], 'token' => $order['token'], 'product' => $order['product']]);
        $safe = htmlspecialchars($url, ENT_QUOTES, 'UTF-8');
        $words = $art
            ? ['Your artwork is unlocked ♡', 'Your payment came through. Save the video and the picture as often as you like, in every shape. If you open this link on another device, choose the same photos and names again.', 'Open my artwork', 'This link is yours, so keep it to yourself.']
            : ['Your gift is live ♡', 'Your payment came through and your gift has a page of its own. Send this link to the one you made it for.', 'Open the gift', 'Only people with this link can open it.'];
        $result = sendSmtpEmail($pdo, [
            'to' => $order['email'],
            'subject' => $art ? "Your $name is ready to save" : "Your $name is live. Here’s the link",
            'html' => wrapBrandedEmailHtml($words[0], "<p>{$words[1]}</p><p style='margin:20px 0'><a href='$safe' style='background:#8E2F43;color:#fff;padding:12px 22px;border-radius:999px;text-decoration:none;font-weight:bold'>{$words[2]}</a></p><p style='word-break:break-all'><a href='$safe'>$safe</a></p><p>{$words[3]}</p><p style='font-size:13px;color:#5E5650'>$name · ₹" . number_format((int)$order['amount_paise'] / 100, (int)$order['amount_paise'] % 100 ? 2 : 0) . ' · Order ' . htmlspecialchars($orderId, ENT_QUOTES, 'UTF-8') . '</p>'),
            'text' => "{$words[0]}\n\n{$words[1]}\n\n$url\n\n{$words[3]}\n\n$name, order $orderId",
            'template_type' => 'special_gift',
            'dedupe_key' => 'special_gift:' . $orderId,
            'queue_if_unsent' => true,
        ]);
        $ok = !empty($result['ok']);
    } catch (Throwable $e) {
        logApiError('special_gift_email_failed', $e, ['order_id' => $orderId]);
    }
    if (!$ok) {
        $pdo->prepare('UPDATE special_orders SET email_sent_at = NULL WHERE order_id = ?')->execute([$orderId]);
    }
    return $ok;
}

/** The page a maker paid from. Anything else goes to the gift shelf, so this can't send people to another site. */
function specialReturnPage(mixed $page): string {
    return is_string($page) && preg_match('~^/special(/[a-z-]{1,40}){1,2}$~D', $page) === 1 ? $page : '/special';
}

/**
 * Reads what Razorpay's full payment page posted back, and makes the gift live if it was paid.
 * Answers with a word for the maker's page: done, failed, review or unsure.
 */
function specialReturn(callable $db, array $post, array $cfg, int $now): string {
    if (isset($post['error'])) {
        return 'failed'; // The reason reaches the order through the webhook, which is signed. This isn't.
    }
    $text = static fn(string $key): string => is_string($post[$key] ?? null) ? $post[$key] : '';
    $orderId = $text('razorpay_order_id');
    $paymentId = $text('razorpay_payment_id');
    if (!bouquetVerifyRazorpaySignature($orderId, $paymentId, $text('razorpay_signature'), trim((string)($cfg['razorpay_key_secret'] ?? '')))) {
        return 'unsure';
    }
    try {
        specialComplete($db(), $orderId, $paymentId, null, $now);
        return 'done';
    } catch (SpecialGiftException $e) {
        logApiError('special_gift_return_review', $e, ['order_id' => $orderId]);
        return 'review';
    } catch (Throwable $e) {
        // The payment is real. The webhook makes the gift live if this could not.
        logApiError('special_gift_return_failed', $e, ['order_id' => $orderId]);
        return 'done';
    }
}

/** What the maker's page needs to know after a reload, or when the payment window closed early. */
function specialStatus(PDO $pdo, mixed $id, mixed $token): array {
    $gift = specialGift($pdo, $id, $token);
    $payload = json_decode((string)$gift['payload_json'], true) ?: [];
    $out = ['status' => $gift['status'], 'product' => $gift['product'], 'amount' => $gift['status'] === 'draft' ? specialPrice((string)$gift['product'], $payload) : null];
    if ($gift['status'] === 'draft') {
        $out += ['to' => $payload['t'] ?? $payload['to'] ?? '', 'from' => $payload['f'] ?? $payload['from'] ?? ''];
    }
    if ($gift['status'] === 'paid') {
        $stmt = $pdo->prepare('SELECT email, email_sent_at FROM special_orders WHERE order_id = ? LIMIT 1');
        $stmt->execute([$gift['order_id']]);
        $order = $stmt->fetch(PDO::FETCH_ASSOC) ?: [];
        $out += ['order_id' => $gift['order_id'], 'url' => specialUrl($gift), 'email' => $order['email'] ?? '', 'email_sent' => !empty($order['email_sent_at']), 'to' => $payload['to'] ?? '', 'from' => $payload['from'] ?? '', 'versions' => $payload['prints'] ?? []];
    }
    return $out;
}

/** Art is drawn on the maker's device, so each clean save is allowed here first, for the artwork that was paid for. */
function specialUnlock(PDO $pdo, array $body, int $now): array {
    $gift = specialGift($pdo, $body['id'] ?? null, $body['token'] ?? null);
    $print = specialPrint($body['print'] ?? null);
    if ($gift['status'] !== 'paid' || !specialIsArt((string)$gift['product']) || $gift['product'] !== ($body['product'] ?? '')) {
        throw new SpecialGiftException('This artwork hasn’t been paid for yet.', 402, 'payment_required');
    }
    $payload = json_decode((string)$gift['payload_json'], true) ?: [];
    if (!in_array($print, $payload['prints'], true)) {
        if (count($payload['prints']) >= SPECIAL_ART_VERSIONS) {
            throw new SpecialGiftException('Your payment covers the photos and names you chose before. A new artwork needs its own payment.', 402, 'different_artwork');
        }
        $payload['prints'][] = $print;
        // Compare-and-set, so two saves at once can't both use the last correction.
        $stmt = $pdo->prepare('UPDATE special_gifts SET payload_json = ?, updated_at = ? WHERE id = ? AND payload_json = ?');
        $stmt->execute([json_encode($payload, JSON_UNESCAPED_UNICODE | JSON_THROW_ON_ERROR), $now, $gift['id'], $gift['payload_json']]);
        if ($stmt->rowCount() === 0) {
            throw new SpecialGiftException('Please try that once more.', 409, 'try_again');
        }
    }
    return ['unlocked' => true, 'versions' => $payload['prints']];
}

/** Whether a Razorpay event is about one of these orders. Refund events may only carry the payment id. */
function specialOrderFor(PDO $pdo, string $orderId, string $paymentId): ?string {
    try {
        $stmt = $pdo->prepare("SELECT order_id FROM special_orders WHERE order_id = ? OR (payment_id = ? AND payment_id <> '') LIMIT 1");
        $stmt->execute([$orderId, $paymentId]);
        return $stmt->fetchColumn() ?: null;
    } catch (PDOException) {
        return null; // Nobody has saved a special gift yet, so the table isn't there.
    }
}

/** Handles one event from the site's Razorpay webhook. The caller has already checked its signature. */
function specialWebhook(PDO $pdo, array $event, string $orderId, string $paymentId, int $now): string {
    $type = (string)($event['event'] ?? '');
    $payment = $event['payload']['payment']['entity'] ?? [];
    $refund = $event['payload']['refund']['entity'] ?? [];
    if ($type === 'payment.captured' || $type === 'order.paid') {
        if (strtoupper((string)($payment['currency'] ?? '')) !== 'INR' || !isset($payment['amount']) || $paymentId === '') {
            return 'ignored';
        }
        try {
            specialComplete($pdo, $orderId, $paymentId, (int)$payment['amount'], $now);
            return 'processed';
        } catch (SpecialGiftException $e) {
            return $e->errorCode;
        }
    }
    if ($type === 'payment.failed') {
        $pdo->prepare("UPDATE special_orders SET status = 'failed', note = ? WHERE order_id = ? AND status = 'created'")
            ->execute([sanitizeStringInput($payment['error_description'] ?? 'payment_failed', 200), $orderId]);
        return 'processed';
    }
    if ($type === 'refund.processed') {
        $stmt = $pdo->prepare('SELECT * FROM special_orders WHERE order_id = ? LIMIT 1');
        $stmt->execute([$orderId]);
        $order = $stmt->fetch(PDO::FETCH_ASSOC);
        // Same policy as the rest of the site: a partial refund keeps the gift, a full one takes it down.
        $total = max((int)($payment['amount_refunded'] ?? 0), (int)($refund['amount'] ?? 0));
        if ($order['status'] === 'refunded' || $total < (int)$order['amount_paise']) {
            return 'processed';
        }
        $pdo->beginTransaction();
        try {
            $pdo->prepare("UPDATE special_orders SET status = 'refunded', refund_id = ?, payment_id = COALESCE(payment_id, ?) WHERE order_id = ?")
                ->execute([sanitizeStringInput($refund['id'] ?? '', 64), $paymentId, $orderId]);
            // A refunded duplicate must not take down the gift that another order paid for.
            $stmt = $pdo->prepare("UPDATE special_gifts SET status = 'refunded', updated_at = ? WHERE id = ? AND order_id = ?");
            $stmt->execute([$now, $order['gift_id'], $orderId]);
            if ($stmt->rowCount() > 0) {
                $pdo->prepare("UPDATE cards SET is_active = 0, updated_at = ? WHERE id = ? AND entitlement_source = 'special_gift'")->execute([$now, $order['gift_id']]);
            }
            $pdo->commit();
        } catch (Throwable $e) {
            $pdo->rollBack();
            throw $e;
        }
        return 'processed';
    }
    return 'ignored';
}
