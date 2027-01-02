<?php
declare(strict_types=1);

require_once __DIR__ . '/coupons.php';
require_once __DIR__ . '/rate_limit.php';
require_once __DIR__ . '/mailer.php';

const DSB_VOL1_PRICE_PAISE = 14900;  // ₹149 fixed forever
const DSB_VOL2_PRICE_PAISE = 17900;  // ₹179 fixed forever
const DSB_COMPARE_PRICE_PAISE = 39900; // ₹399

function dsbBasePricePaise(int $vol): int {
    return $vol === 2 ? DSB_VOL2_PRICE_PAISE : DSB_VOL1_PRICE_PAISE;
}
const DSB_ADDON_AUDIO_PAISE = 4900;   // ₹49
const DSB_ADDON_SONG_PAISE = 9900;    // ₹99
const DSB_ADDON_REVEAL_PAISE = 900;   // ₹9
const DSB_ADDON_NOTIFY_PAISE = 1900;  // ₹19
const DSB_ADDON_SLUG_PAISE = 4900;    // ₹49
const DSB_ADDON_PLUS_PAISE = 9900;    // ₹99
const DSB_PLUS_DISCOUNT_CAP_PAISE = 10000; // max ₹100 off

final class DsbException extends RuntimeException {
    public int $httpStatus;
    public string $errorCode;

    public function __construct(string $message, int $httpStatus = 400, string $errorCode = 'dsb_error') {
        parent::__construct($message);
        $this->httpStatus = $httpStatus;
        $this->errorCode = $errorCode;
    }
}

function dsbEnsureSchema(PDO $pdo): void {
    $driver = (string)$pdo->getAttribute(PDO::ATTR_DRIVER_NAME);
    // One row per Razorpay order. The book itself only remembers its latest order, so a payment on an earlier one would be lost.
    $pdo->exec('CREATE TABLE IF NOT EXISTS dil_se_book_payments (
        order_id VARCHAR(64) NOT NULL PRIMARY KEY,
        token VARCHAR(32) NOT NULL,
        vol INTEGER NOT NULL DEFAULT 1,
        email VARCHAR(190) NOT NULL DEFAULT \'\',
        amount_paise INTEGER NOT NULL,
        coupon_code VARCHAR(32) NOT NULL DEFAULT \'\',
        status VARCHAR(32) NOT NULL DEFAULT \'created\',
        payment_id VARCHAR(64) DEFAULT NULL,
        refund_id VARCHAR(64) DEFAULT NULL,
        note VARCHAR(255) DEFAULT NULL,
        created_at INTEGER NOT NULL,
        paid_at INTEGER DEFAULT NULL,
        email_sent_at INTEGER DEFAULT NULL'
        . ($driver === 'sqlite' ? ')' : ', INDEX idx_dsbp_token (token), INDEX idx_dsbp_payment (payment_id)) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci'));
    if ($driver === 'sqlite') {
        $pdo->exec(
            'CREATE TABLE IF NOT EXISTS dil_se_book_orders (
                token TEXT PRIMARY KEY,
                edit_token TEXT NOT NULL UNIQUE,
                order_id TEXT NULL,
                payment_id TEXT NULL,
                payment_signature TEXT NULL,
                payment_status TEXT NOT NULL DEFAULT \'draft\',
                vol INTEGER NOT NULL DEFAULT 1,
                slug TEXT NOT NULL DEFAULT \'dil-se-book\',
                title TEXT NOT NULL DEFAULT \'Dil Se Book\',
                book_file TEXT NOT NULL DEFAULT \'vol-1.html\',
                custom_slug TEXT NULL UNIQUE,
                to_name TEXT NOT NULL DEFAULT \'\',
                from_name TEXT NOT NULL DEFAULT \'\',
                texts_json TEXT NULL,
                pos_json TEXT NULL,
                photos_json TEXT NULL,
                song_name TEXT NOT NULL DEFAULT \'\',
                song_url TEXT NOT NULL DEFAULT \'\',
                made_song_json TEXT NULL,
                reveal_json TEXT NULL,
                lock_on INTEGER NOT NULL DEFAULT 0,
                lock_hash TEXT NULL,
                lock_hint TEXT NOT NULL DEFAULT \'\',
                notify_json TEXT NULL,
                buyer_json TEXT NULL,
                pricing_json TEXT NULL,
                amount_paise INTEGER NOT NULL DEFAULT 0,
                coupon_code TEXT NOT NULL DEFAULT \'\',
                reply_json TEXT NULL,
                created_at INTEGER NOT NULL,
                updated_at INTEGER NOT NULL
            )'
        );
        return;
    }

    $pdo->exec(
        'CREATE TABLE IF NOT EXISTS `dil_se_book_orders` (
            `token` VARCHAR(32) NOT NULL,
            `edit_token` VARCHAR(64) NOT NULL,
            `order_id` VARCHAR(64) NULL,
            `payment_id` VARCHAR(64) NULL,
            `payment_signature` VARCHAR(128) NULL,
            `payment_status` VARCHAR(24) NOT NULL DEFAULT \'draft\',
            `vol` TINYINT UNSIGNED NOT NULL DEFAULT 1,
            `slug` VARCHAR(32) NOT NULL DEFAULT \'dil-se-book\',
            `title` VARCHAR(64) NOT NULL DEFAULT \'Dil Se Book\',
            `book_file` VARCHAR(32) NOT NULL DEFAULT \'vol-1.html\',
            `custom_slug` VARCHAR(40) NULL,
            `to_name` VARCHAR(48) NOT NULL DEFAULT \'\',
            `from_name` VARCHAR(48) NOT NULL DEFAULT \'\',
            `texts_json` MEDIUMTEXT NULL,
            `pos_json` MEDIUMTEXT NULL,
            `photos_json` MEDIUMTEXT NULL,
            `song_name` VARCHAR(160) NOT NULL DEFAULT \'\',
            `song_url` VARCHAR(255) NOT NULL DEFAULT \'\',
            `made_song_json` TEXT NULL,
            `reveal_json` TEXT NULL,
            `lock_on` TINYINT(1) NOT NULL DEFAULT 0,
            `lock_hash` VARCHAR(255) NULL,
            `lock_hint` VARCHAR(160) NOT NULL DEFAULT \'\',
            `notify_json` TEXT NULL,
            `buyer_json` TEXT NULL,
            `pricing_json` TEXT NULL,
            `amount_paise` INT UNSIGNED NOT NULL DEFAULT 0,
            `coupon_code` VARCHAR(32) NOT NULL DEFAULT \'\',
            `reply_json` TEXT NULL,
            `created_at` INT UNSIGNED NOT NULL,
            `updated_at` INT UNSIGNED NOT NULL,
            PRIMARY KEY (`token`),
            UNIQUE KEY `uniq_dsb_edit_token` (`edit_token`),
            UNIQUE KEY `uniq_dsb_custom_slug` (`custom_slug`),
            KEY `idx_dsb_order_id` (`order_id`),
            KEY `idx_dsb_status` (`payment_status`)
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci'
    );
}

function dsbSigningSecret(array $cfg): string {
    $candidates = [
        trim((string)($cfg['template_signing_secret'] ?? '')),
        trim((string)($cfg['razorpay_key_secret'] ?? '')),
        trim((string)($cfg['razorpay_webhook_secret'] ?? '')),
    ];
    foreach ($candidates as $s) {
        if ($s !== '') {
            return $s;
        }
    }
    return hash('sha256', (string)($cfg['db_name'] ?? 'smoochpage') . ':dsb_unlock_fallback_v1');
}

function dsbIssueUnlockToken(string $token, array $cfg): string {
    $exp = time() + 6 * 3600;
    $sig = hash_hmac('sha256', $token . ':' . $exp, dsbSigningSecret($cfg));
    return $exp . '.' . $sig;
}

function dsbVerifyUnlockToken(string $token, string $unlockToken, array $cfg): bool {
    if ($unlockToken === '' || !str_contains($unlockToken, '.')) {
        return false;
    }
    [$expStr, $sig] = explode('.', $unlockToken, 2);
    if (!ctype_digit($expStr) || (int)$expStr < time()) {
        return false;
    }
    $expected = hash_hmac('sha256', $token . ':' . $expStr, dsbSigningSecret($cfg));
    return hash_equals($expected, $sig);
}

function dsbSanitizeSlug(string $raw): string {
    $s = strtolower(trim($raw));
    $s = preg_replace('/[^a-z0-9-]+/', '-', $s) ?? '';
    $s = trim($s, '-');
    return substr($s, 0, 28);
}

function dsbCleanTextMap($raw): array {
    if (!is_array($raw)) {
        return [];
    }
    $out = [];
    $count = 0;
    foreach ($raw as $k => $v) {
        if ($count >= 120) {
            break;
        }
        $key = preg_replace('/[^a-zA-Z0-9_-]/', '', (string)$k) ?? '';
        if ($key === '' || !is_scalar($v)) {
            continue;
        }
        $out[substr($key, 0, 32)] = mb_substr((string)$v, 0, 1200);
        $count++;
    }
    return $out;
}

function dsbCleanPosMap($raw): array {
    if (!is_array($raw)) {
        return [];
    }
    $out = [];
    $count = 0;
    foreach ($raw as $k => $v) {
        if ($count >= 60) {
            break;
        }
        $key = preg_replace('/[^a-zA-Z0-9_-]/', '', (string)$k) ?? '';
        $val = trim((string)$v);
        if ($key === '' || preg_match('/^\d{1,3} \d{1,3}(?: \d{3})?$/', $val) !== 1) {
            continue;
        }
        $out[substr($key, 0, 32)] = $val;
        $count++;
    }
    return $out;
}

function dsbCleanPhotoUrl(string $url): bool {
    $url = trim($url);
    if ($url === '' || strlen($url) > 255) {
        return false;
    }
    // Only allow server-hosted upload URLs (no giant base64 strings in DB).
    return preg_match('#^/uploads/dsb/[a-f0-9]{16}/[a-zA-Z0-9_-]+\.(webp|jpg|jpeg|png)$#', $url) === 1;
}

function dsbCleanPhotosMap($raw): array {
    if (!is_array($raw)) {
        return [];
    }
    $out = [];
    $count = 0;
    foreach ($raw as $k => $v) {
        if ($count >= 40) {
            break;
        }
        $key = preg_replace('/[^a-zA-Z0-9_-]/', '', (string)$k) ?? '';
        $url = trim((string)$v);
        if ($key === '' || !dsbCleanPhotoUrl($url)) {
            continue;
        }
        $out[substr($key, 0, 32)] = $url;
        $count++;
    }
    return $out;
}

function dsbCleanAudioUrl(string $url): string {
    $url = trim($url);
    if ($url === '') {
        return '';
    }
    if (preg_match('#^/uploads/dsb_audio/[a-f0-9]{16}/[a-zA-Z0-9_-]+\.(mp3|m4a|wav|ogg|webm|mp4)$#i', $url) === 1) {
        return $url;
    }
    if ($url === '/dil-se-book/assets/theme.m4a' || $url === '../assets/theme.m4a') {
        return '/dil-se-book/assets/theme.m4a';
    }
    return '';
}

function dsbJsonDecode(?string $raw, $fallback = null) {
    if (!is_string($raw) || $raw === '') {
        return $fallback;
    }
    $decoded = json_decode($raw, true);
    return $decoded === null && json_last_error() !== JSON_ERROR_NONE ? $fallback : $decoded;
}

function dsbRowByEditToken(PDO $pdo, string $editToken): ?array {
    if ($editToken === '' || strlen($editToken) < 16 || strlen($editToken) > 64) {
        return null;
    }
    $stmt = $pdo->prepare('SELECT * FROM dil_se_book_orders WHERE edit_token = ? LIMIT 1');
    $stmt->execute([$editToken]);
    $row = $stmt->fetch(PDO::FETCH_ASSOC);
    return is_array($row) ? $row : null;
}

function dsbRowByPublicToken(PDO $pdo, string $token): ?array {
    $token = trim($token);
    if ($token === '' || strlen($token) > 40) {
        return null;
    }
    $stmt = $pdo->prepare('SELECT * FROM dil_se_book_orders WHERE token = ? OR custom_slug = ? LIMIT 1');
    $stmt->execute([$token, strtolower($token)]);
    $row = $stmt->fetch(PDO::FETCH_ASSOC);
    return is_array($row) ? $row : null;
}

function dsbCreateDraft(PDO $pdo, array $input): array {
    dsbEnsureSchema($pdo);
    $vol = ((int)($input['vol'] ?? 1)) === 2 ? 2 : 1;
    $slug = $vol === 2 ? 'dil-se-book-2' : 'dil-se-book';
    $title = $vol === 2 ? 'Dil Se Book Vol. 2' : 'Dil Se Book';
    $bookFile = $vol === 2 ? 'vol-2.html' : 'vol-1.html';

    $token = bin2hex(random_bytes(8));      // 16 hex chars
    $editToken = bin2hex(random_bytes(16)); // 32 hex chars
    $now = time();

    $stmt = $pdo->prepare(
        'INSERT INTO dil_se_book_orders
         (token, edit_token, payment_status, vol, slug, title, book_file, to_name, from_name, texts_json, pos_json, photos_json, created_at, updated_at)
         VALUES (?, ?, \'draft\', ?, ?, ?, ?, ?, ?, \'{}\', \'{}\', \'{}\', ?, ?)'
    );
    $stmt->execute([
        $token,
        $editToken,
        $vol,
        $slug,
        $title,
        $bookFile,
        mb_substr(trim((string)($input['to'] ?? '')), 0, 24),
        mb_substr(trim((string)($input['from'] ?? '')), 0, 24),
        $now,
        $now,
    ]);

    return dsbFormatOwnerRecord(dsbRowByEditToken($pdo, $editToken));
}

function dsbCheckSlug(PDO $pdo, string $rawSlug, string $editToken = ''): array {
    dsbEnsureSchema($pdo);
    $slug = dsbSanitizeSlug($rawSlug);
    if ($slug === '' || strlen($slug) < 3) {
        return ['slug' => $slug, 'available' => false, 'reason' => 'Use at least 3 letters or numbers'];
    }
    $reserved = ['admin', 'api', 'app', 'www', 'mail', 'support', 'smoochpage', 'bouquet', 'magazine', 'demo', 'gifts', 'templates'];
    if (in_array($slug, $reserved, true)) {
        return ['slug' => $slug, 'available' => false, 'reason' => 'That name is reserved'];
    }
    $stmt = $pdo->prepare('SELECT edit_token FROM dil_se_book_orders WHERE custom_slug = ? LIMIT 1');
    $stmt->execute([$slug]);
    $row = $stmt->fetch(PDO::FETCH_ASSOC);
    if ($row && (string)$row['edit_token'] !== $editToken) {
        return ['slug' => $slug, 'available' => false, 'reason' => 'Already taken — try another'];
    }
    return ['slug' => $slug, 'available' => true, 'reason' => 'Available'];
}

function dsbSaveDraft(PDO $pdo, string $editToken, array $input): array {
    dsbEnsureSchema($pdo);
    $row = dsbRowByEditToken($pdo, $editToken);
    if (!$row) {
        throw new DsbException('Draft not found', 404, 'not_found');
    }

    $toName = array_key_exists('to', $input) ? mb_substr(trim((string)$input['to']), 0, 24) : (string)$row['to_name'];
    $fromName = array_key_exists('from', $input) ? mb_substr(trim((string)$input['from']), 0, 24) : (string)$row['from_name'];
    $texts = array_key_exists('texts', $input) ? dsbCleanTextMap($input['texts']) : dsbJsonDecode($row['texts_json'], []);
    $pos = array_key_exists('pos', $input) ? dsbCleanPosMap($input['pos']) : dsbJsonDecode($row['pos_json'], []);
    $photos = array_key_exists('photos', $input) ? dsbCleanPhotosMap($input['photos']) : dsbJsonDecode($row['photos_json'], []);

    $songName = array_key_exists('songName', $input) ? mb_substr(trim((string)$input['songName']), 0, 120) : (string)$row['song_name'];
    $songUrl = array_key_exists('songUrl', $input) ? dsbCleanAudioUrl((string)$input['songUrl']) : (string)$row['song_url'];
    if ($songUrl === '') {
        $songName = '';
    }

    $madeSongJson = $row['made_song_json'];
    if (array_key_exists('madeSong', $input)) {
        if (is_array($input['madeSong'])) {
            $ms = $input['madeSong'];
            $madeSongJson = json_encode([
                'to' => mb_substr(trim((string)($ms['to'] ?? '')), 0, 24),
                'from' => mb_substr(trim((string)($ms['from'] ?? '')), 0, 24),
                'mood' => mb_substr(trim((string)($ms['mood'] ?? 'Romantic')), 0, 32),
                'lang' => mb_substr(trim((string)($ms['lang'] ?? 'hinglish')), 0, 24),
                'voice' => mb_substr(trim((string)($ms['voice'] ?? 'Male voice')), 0, 32),
                'lyrics' => mb_substr((string)($ms['lyrics'] ?? ''), 0, 2000),
            ], JSON_UNESCAPED_UNICODE);
        } else {
            $madeSongJson = null;
        }
    }

    $revealJson = $row['reveal_json'];
    if (array_key_exists('reveal', $input) && is_array($input['reveal'])) {
        $rv = $input['reveal'];
        $on = !empty($rv['on']);
        $date = preg_match('/^\d{4}-\d{2}-\d{2}$/', (string)($rv['date'] ?? '')) ? (string)$rv['date'] : '';
        $time = preg_match('/^\d{2}:\d{2}$/', (string)($rv['time'] ?? '')) ? (string)$rv['time'] : '00:00';
        $revealJson = json_encode(['on' => $on && $date !== '', 'date' => $date, 'time' => $time]);
    }

    $lockOn = (int)$row['lock_on'];
    $lockHash = $row['lock_hash'];
    $lockHint = (string)$row['lock_hint'];
    if (array_key_exists('lock', $input) && is_array($input['lock'])) {
        $lk = $input['lock'];
        $wantOn = !empty($lk['on']);
        $plain = trim((string)($lk['code'] ?? ''));
        $lockHint = mb_substr(trim((string)($lk['hint'] ?? '')), 0, 120);
        if (!$wantOn) {
            $lockOn = 0;
            $lockHash = null;
        } elseif ($plain !== '') {
            $lockOn = 1;
            $lockHash = password_hash(strtolower($plain), PASSWORD_DEFAULT);
        } elseif (!empty($row['lock_hash'])) {
            $lockOn = 1;
        }
    }

    $notifyJson = $row['notify_json'];
    if (array_key_exists('notify', $input) && is_array($input['notify'])) {
        $nt = $input['notify'];
        $notifyJson = json_encode([
            'on' => !empty($nt['on']),
            'phone' => mb_substr(trim((string)($nt['phone'] ?? '')), 0, 20),
            'email' => mb_substr(trim((string)($nt['email'] ?? '')), 0, 120),
            'when' => ($nt['when'] ?? '') === 'scheduled' ? 'scheduled' : 'now',
        ]);
    }

    $customSlug = $row['custom_slug'];
    if (array_key_exists('customSlug', $input)) {
        $cs = dsbSanitizeSlug((string)$input['customSlug']);
        if ($cs === '') {
            $customSlug = null;
        } else {
            $chk = dsbCheckSlug($pdo, $cs, $editToken);
            if (!$chk['available']) {
                throw new DsbException((string)$chk['reason'], 409, 'slug_unavailable');
            }
            $customSlug = $cs;
        }
    }

    $stmt = $pdo->prepare(
        'UPDATE dil_se_book_orders
         SET to_name = ?, from_name = ?, texts_json = ?, pos_json = ?, photos_json = ?,
             song_name = ?, song_url = ?, made_song_json = ?, reveal_json = ?,
             lock_on = ?, lock_hash = ?, lock_hint = ?, notify_json = ?, custom_slug = ?, updated_at = ?
         WHERE edit_token = ?'
    );
    $stmt->execute([
        $toName,
        $fromName,
        json_encode($texts, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES),
        json_encode($pos, JSON_UNESCAPED_SLASHES),
        json_encode($photos, JSON_UNESCAPED_SLASHES),
        $songName,
        $songUrl,
        $madeSongJson,
        $revealJson,
        $lockOn,
        $lockHash,
        $lockHint,
        $notifyJson,
        $customSlug,
        time(),
        $editToken,
    ]);

    return dsbFormatOwnerRecord(dsbRowByEditToken($pdo, $editToken));
}

function dsbLookupCoupon(PDO $pdo, string $rawCode, int $giftSubtotalPaise): array {
    $code = normalizeCouponCode($rawCode);
    if ($code === '') {
        return ['code' => '', 'valid' => false, 'discount_paise' => 0, 'message' => ''];
    }

    $matched = null;
    try {
        $stmt = $pdo->prepare('SELECT code, discount_type, discount_value, min_order_inr, max_uses, used_count, expires_at, is_active FROM coupons WHERE code = ? LIMIT 1');
        $stmt->execute([$code]);
        $row = $stmt->fetch(PDO::FETCH_ASSOC);
        if ($row) {
            if (empty($row['is_active'])) {
                return ['code' => $code, 'valid' => false, 'discount_paise' => 0, 'message' => 'This coupon is no longer active.'];
            }
            if (!empty($row['expires_at']) && (int)$row['expires_at'] < time()) {
                return ['code' => $code, 'valid' => false, 'discount_paise' => 0, 'message' => 'This coupon has expired.'];
            }
            if ((int)($row['max_uses'] ?? 0) > 0 && (int)($row['used_count'] ?? 0) >= (int)$row['max_uses']) {
                return ['code' => $code, 'valid' => false, 'discount_paise' => 0, 'message' => 'This coupon has reached its usage limit.'];
            }
            if ((int)($row['min_order_inr'] ?? 0) > 0 && $giftSubtotalPaise < ((int)$row['min_order_inr'] * 100)) {
                return ['code' => $code, 'valid' => false, 'discount_paise' => 0, 'message' => 'Minimum order ₹' . (int)$row['min_order_inr'] . ' required.'];
            }
            $matched = [
                'type' => (string)$row['discount_type'] === 'flat' ? 'flat' : 'percent',
                'value' => (int)$row['discount_value'],
            ];
        }
    } catch (Throwable $e) {
        // Table may not exist in minimal SQLite fixture
    }

    if ($matched === null) {
        return ['code' => $code, 'valid' => false, 'discount_paise' => 0, 'message' => 'Invalid coupon code.'];
    }

    $disc = $matched['type'] === 'flat'
        ? $matched['value'] * 100
        : (int)round($giftSubtotalPaise * ($matched['value'] / 100));
    $disc = max(0, min($giftSubtotalPaise, $disc));

    return [
        'code' => $code,
        'valid' => true,
        'discount_paise' => $disc,
        'message' => 'Coupon ' . $code . ' applied — ₹' . round($disc / 100) . ' off!',
    ];
}

function dsbComputePricing(PDO $pdo, array $row, array $opts): array {
    $songUrl = (string)($row['song_url'] ?? '');
    $songAdded = $songUrl !== '' && $songUrl !== '/dil-se-book/assets/theme.m4a';
    $madeSong = !empty(dsbJsonDecode($row['made_song_json'] ?? null, null));
    $revealOn = !empty($opts['revealOn']);
    $notifyOn = !empty($opts['notifyOn']);
    $slugOn = !empty($opts['slugOn']);
    $plusOn = !empty($opts['plusOn']);

    $basePaise = dsbBasePricePaise((int)($row['vol'] ?? 1));
    $giftPaise = $basePaise
        + ($songAdded ? DSB_ADDON_AUDIO_PAISE : 0)
        + ($madeSong ? DSB_ADDON_SONG_PAISE : 0)
        + ($revealOn ? DSB_ADDON_REVEAL_PAISE : 0)
        + ($notifyOn ? DSB_ADDON_NOTIFY_PAISE : 0)
        + ($slugOn ? DSB_ADDON_SLUG_PAISE : 0);

    $plusDiscPaise = $plusOn ? min(DSB_PLUS_DISCOUNT_CAP_PAISE, (int)round($giftPaise * 0.5)) : 0;
    $afterPlus = max(0, $giftPaise - $plusDiscPaise);

    $couponInfo = dsbLookupCoupon($pdo, (string)($opts['couponCode'] ?? ''), $afterPlus);
    $couponDiscPaise = $couponInfo['valid'] ? (int)$couponInfo['discount_paise'] : 0;

    $giftFinalPaise = max(0, $afterPlus - $couponDiscPaise);
    $grandPaise = $giftFinalPaise + ($plusOn ? DSB_ADDON_PLUS_PAISE : 0);

    return [
        'base_paise' => $basePaise,
        'compare_paise' => DSB_COMPARE_PRICE_PAISE,
        'song_added' => $songAdded,
        'made_song' => $madeSong,
        'reveal_on' => $revealOn,
        'notify_on' => $notifyOn,
        'slug_on' => $slugOn,
        'plus_on' => $plusOn,
        'gift' => (int)round($giftPaise / 100),
        'plusDisc' => (int)round($plusDiscPaise / 100),
        'couponCode' => $couponInfo['valid'] ? $couponInfo['code'] : '',
        'couponValid' => $couponInfo['valid'],
        'couponMessage' => $couponInfo['message'],
        'couponDisc' => (int)round($couponDiscPaise / 100),
        'giftFinal' => (int)round($giftFinalPaise / 100),
        'grand' => (int)round($grandPaise / 100),
        'grand_paise' => $grandPaise,
    ];
}

function dsbCallRazorpayOrderApi(string $keyId, string $keySecret, int $amountPaise, string $receipt, array $notes): string {
    $ch = curl_init('https://api.razorpay.com/v1/orders');
    curl_setopt_array($ch, [
        CURLOPT_RETURNTRANSFER => true,
        CURLOPT_POST => true,
        CURLOPT_TIMEOUT => 12,
        CURLOPT_CONNECTTIMEOUT => 5,
        CURLOPT_USERPWD => $keyId . ':' . $keySecret,
        CURLOPT_HTTPHEADER => ['Content-Type: application/json'],
        CURLOPT_POSTFIELDS => json_encode([
            'amount' => $amountPaise,
            'currency' => 'INR',
            'receipt' => $receipt,
            'notes' => $notes,
        ]),
    ]);
    $response = curl_exec($ch);
    $httpCode = (int)curl_getinfo($ch, CURLINFO_HTTP_CODE);
    curl_close($ch);
    if (!is_string($response) || $httpCode >= 400 || $httpCode === 0) {
        throw new DsbException('Failed to initiate Razorpay payment order', 502, 'razorpay_order_failed');
    }
    $order = json_decode($response, true);
    $orderId = is_array($order) ? (string)($order['id'] ?? '') : '';
    if (preg_match('/^order_[A-Za-z0-9]+$/', $orderId) !== 1) {
        throw new DsbException('Invalid Razorpay order response', 502, 'razorpay_order_invalid');
    }
    return $orderId;
}

function dsbVerifyRazorpaySignature(string $orderId, string $paymentId, string $signature, string $keySecret): bool {
    if (preg_match('/^order_[A-Za-z0-9]+$/', $orderId) !== 1) return false;
    if (preg_match('/^pay_[A-Za-z0-9]+$/', $paymentId) !== 1) return false;
    if ($signature === '' || $keySecret === '') return false;
    return hash_equals(hash_hmac('sha256', $orderId . '|' . $paymentId, $keySecret), $signature);
}

function dsbCreateCheckoutOrder(PDO $pdo, array $cfg, string $editToken, array $input, ?callable $orderCreator = null): array {
    dsbEnsureSchema($pdo);
    $row = dsbRowByEditToken($pdo, $editToken);
    if (!$row) {
        throw new DsbException('Draft not found', 404, 'not_found');
    }
    if ((string)$row['payment_status'] === 'paid') {
        return [
            'already_paid' => true,
            'token' => (string)$row['token'],
            'edit_token' => (string)$row['edit_token'],
        ];
    }

    // Persist latest editor fields + add-on options before pricing
    dsbSaveDraft($pdo, $editToken, $input);
    $row = dsbRowByEditToken($pdo, $editToken);

    if (trim((string)$row['to_name']) === '' || trim((string)$row['from_name']) === '') {
        throw new DsbException('Please enter both names before checkout.', 400, 'missing_names');
    }

    $buyer = is_array($input['buyer'] ?? null) ? $input['buyer'] : [];
    $buyerName = mb_substr(trim((string)($buyer['name'] ?? '')), 0, 80);
    $buyerEmail = mb_substr(trim((string)($buyer['email'] ?? '')), 0, 120);
    $buyerPhone = preg_replace('/\D+/', '', (string)($buyer['phone'] ?? '')) ?? '';
    if ($buyerName === '') throw new DsbException('Please enter your full name.', 400, 'invalid_buyer_name');
    if (!filter_var($buyerEmail, FILTER_VALIDATE_EMAIL)) throw new DsbException('Please enter a valid email address.', 400, 'invalid_buyer_email');
    if (strlen($buyerPhone) < 10) throw new DsbException('Please enter a valid 10-digit WhatsApp number.', 400, 'invalid_buyer_phone');

    $reveal = dsbJsonDecode($row['reveal_json'], ['on' => false]);
    $notify = dsbJsonDecode($row['notify_json'], ['on' => false]);
    $slugOn = !empty($input['slugOn']) && !empty($row['custom_slug']);
    $pricing = dsbComputePricing($pdo, $row, [
        'revealOn' => !empty($reveal['on']),
        'notifyOn' => !empty($notify['on']),
        'slugOn' => $slugOn,
        'plusOn' => !empty($input['plusOn']),
        'couponCode' => (string)($input['couponCode'] ?? ''),
    ]);

    $amountPaise = (int)$pricing['grand_paise'];
    if ($amountPaise < 100) {
        throw new DsbException('Order total must be at least ₹1 for online payment.', 400, 'invalid_amount');
    }

    $keyId = trim((string)($cfg['razorpay_key_id'] ?? ''));
    $keySecret = trim((string)($cfg['razorpay_key_secret'] ?? ''));
    if ($keyId === '' || $keySecret === '') {
        throw new DsbException('Payment gateway is not configured on the server.', 503, 'razorpay_unconfigured');
    }

    // Closing the payment window and trying again reuses the same order, so one book can't be paid for twice.
    $open = $pdo->prepare("SELECT order_id FROM dil_se_book_payments WHERE token = ? AND amount_paise = ? AND coupon_code = ? AND email = ? AND status IN ('created', 'failed') AND created_at > ? ORDER BY created_at DESC LIMIT 1");
    $open->execute([(string)$row['token'], $amountPaise, (string)$pricing['couponCode'], strtolower($buyerEmail), time() - 86400]);
    $orderId = (string)($open->fetchColumn() ?: '');
    if ($orderId === '') {
        $receipt = 'dsb_' . substr((string)$row['token'], 0, 12) . '_' . time();
        $notes = ['product' => 'dil_se_book', 'vol' => (string)$row['vol'], 'token' => (string)$row['token']];
        $orderId = $orderCreator
            ? $orderCreator($amountPaise, substr($receipt, 0, 40), $notes)
            : dsbCallRazorpayOrderApi($keyId, $keySecret, $amountPaise, substr($receipt, 0, 40), $notes);
        $pdo->prepare('INSERT INTO dil_se_book_payments (order_id, token, vol, email, amount_paise, coupon_code, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)')
            ->execute([$orderId, (string)$row['token'], (int)$row['vol'], strtolower($buyerEmail), $amountPaise, (string)$pricing['couponCode'], time()]);
    }

    $stmt = $pdo->prepare(
        'UPDATE dil_se_book_orders
         SET order_id = ?, payment_status = \'pending\', buyer_json = ?, pricing_json = ?, amount_paise = ?, coupon_code = ?, updated_at = ?
         WHERE edit_token = ?'
    );
    $stmt->execute([
        $orderId,
        json_encode(['name' => $buyerName, 'email' => $buyerEmail, 'phone' => substr($buyerPhone, 0, 15)]),
        json_encode($pricing),
        $amountPaise,
        (string)$pricing['couponCode'],
        time(),
        $editToken,
    ]);

    return [
        'already_paid' => false,
        'order_id' => $orderId,
        'amount_paise' => $amountPaise,
        'currency' => 'INR',
        'key_id' => $keyId,
        'token' => (string)$row['token'],
        'edit_token' => (string)$row['edit_token'],
        'buyer' => ['name' => $buyerName, 'email' => $buyerEmail, 'contact' => substr($buyerPhone, 0, 15)],
        'pricing' => $pricing,
    ];
}

function dsbVerifyAndFulfillPayment(PDO $pdo, array $cfg, string $orderId, string $paymentId, string $signature): array {
    dsbEnsureSchema($pdo);
    $keySecret = trim((string)($cfg['razorpay_key_secret'] ?? ''));
    if (!dsbVerifyRazorpaySignature($orderId, $paymentId, $signature, $keySecret)) {
        throw new DsbException('Invalid payment signature', 400, 'invalid_signature');
    }
    $done = dsbFulfil($pdo, $orderId, $paymentId, null, time());
    if ($done['fresh']) {
        dsbSendLinkLater($pdo, $orderId);
    }
    return dsbFormatOwnerRecord($done['book']);
}

/**
 * Marks a book paid. Safe to call twice: the buyer's browser and Razorpay's webhook both do.
 * Only call this once a Razorpay signature has been checked.
 */
function dsbFulfil(PDO $pdo, string $orderId, string $paymentId, ?int $paidPaise, int $now): array {
    $lock = $pdo->getAttribute(PDO::ATTR_DRIVER_NAME) === 'mysql' ? ' FOR UPDATE' : '';
    $pdo->beginTransaction();
    try {
        $find = $pdo->prepare("SELECT * FROM dil_se_book_payments WHERE order_id = ? LIMIT 1$lock");
        $find->execute([$orderId]);
        $payment = $find->fetch(PDO::FETCH_ASSOC);
        if (!$payment) {
            // An order opened before this table existed. Only the book row knows about it.
            $old = $pdo->prepare("SELECT * FROM dil_se_book_orders WHERE order_id = ? LIMIT 1$lock");
            $old->execute([$orderId]);
            $book = $old->fetch(PDO::FETCH_ASSOC);
            if (!$book) {
                throw new DsbException('Order not found', 404, 'order_not_found');
            }
            $known = in_array($book['payment_status'], ['paid', 'refunded'], true);
            $buyer = dsbJsonDecode($book['buyer_json'], []);
            $pdo->prepare('INSERT INTO dil_se_book_payments (order_id, token, vol, email, amount_paise, coupon_code, status, payment_id, created_at, paid_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)')
                ->execute([$orderId, $book['token'], (int)$book['vol'], strtolower((string)($buyer['email'] ?? '')), (int)$book['amount_paise'], (string)$book['coupon_code'],
                    $known ? $book['payment_status'] : 'created', $known ? $book['payment_id'] : null, (int)$book['created_at'], $known ? (int)$book['updated_at'] : null]);
            $find->execute([$orderId]);
            $payment = $find->fetch(PDO::FETCH_ASSOC);
        }
        $read = $pdo->prepare("SELECT * FROM dil_se_book_orders WHERE token = ? LIMIT 1$lock");
        $read->execute([$payment['token']]);
        $book = $read->fetch(PDO::FETCH_ASSOC);
        if ($payment['status'] === 'paid') {
            $pdo->commit();
            return ['book' => $book, 'fresh' => false];
        }
        $problem = match (true) {
            $payment['status'] === 'refunded' => 'refunded',
            $payment['status'] === 'reconciliation_required' => 'needs_review',
            $paidPaise !== null && $paidPaise !== (int)$payment['amount_paise'] => 'amount_mismatch',
            !$book => 'book_missing',
            $book['payment_status'] === 'paid' => 'book_already_paid',
            default => '',
        };
        if ($problem !== '') {
            if ($payment['status'] !== 'refunded') {
                $pdo->prepare("UPDATE dil_se_book_payments SET status = 'reconciliation_required', payment_id = ?, note = COALESCE(note, ?), paid_at = COALESCE(paid_at, ?) WHERE order_id = ?")
                    ->execute([$paymentId, $problem, $now, $orderId]);
            }
            $pdo->commit();
            throw new DsbException('Your payment reached us but this book needs a hand. Write to support@smoochpage.store with order ' . $orderId . '. Please don’t pay again.', 409, $problem);
        }
        $pdo->prepare("UPDATE dil_se_book_payments SET status = 'paid', payment_id = ?, note = NULL, paid_at = ? WHERE order_id = ?")->execute([$paymentId, $now, $orderId]);
        $pdo->prepare("UPDATE dil_se_book_orders SET payment_status = 'paid', order_id = ?, payment_id = ?, amount_paise = ?, updated_at = ? WHERE token = ?")
            ->execute([$orderId, $paymentId, (int)$payment['amount_paise'], $now, $payment['token']]);
        if ($payment['coupon_code'] !== '') {
            $pdo->prepare('UPDATE coupons SET used_count = used_count + 1 WHERE code = ?')->execute([$payment['coupon_code']]);
        }
        $pdo->commit();
        $read->execute([$payment['token']]);
        return ['book' => $read->fetch(PDO::FETCH_ASSOC), 'fresh' => true];
    } catch (Throwable $e) {
        if ($pdo->inTransaction()) {
            $pdo->rollBack();
        }
        throw $e;
    }
}

/** Emails the buyer their book's link, once. A failed send is released so the next webhook tries again. */
function dsbSendLink(PDO $pdo, string $orderId): bool {
    $stmt = $pdo->prepare("SELECT p.email, b.edit_token, b.title FROM dil_se_book_payments p JOIN dil_se_book_orders b ON b.token = p.token WHERE p.order_id = ? AND p.status = 'paid' LIMIT 1");
    $stmt->execute([$orderId]);
    $row = $stmt->fetch(PDO::FETCH_ASSOC);
    if (!$row || $row['email'] === '') {
        return false;
    }
    $claim = $pdo->prepare('UPDATE dil_se_book_payments SET email_sent_at = ? WHERE order_id = ? AND email_sent_at IS NULL');
    $claim->execute([time(), $orderId]);
    if ($claim->rowCount() === 0) {
        return true;
    }
    $ok = false;
    try {
        $url = 'https://smoochpage.store/dil-se-book/gifts/success/?editToken=' . rawurlencode((string)$row['edit_token']);
        $title = htmlspecialchars((string)$row['title'], ENT_QUOTES, 'UTF-8');
        $result = sendSmtpEmail($pdo, [
            'to' => $row['email'],
            'subject' => "Your {$row['title']} is ready",
            'html' => wrapBrandedEmailHtml('Your book is ready ♡', "<p>Your payment came through. Open your page to copy the link for the one you made it for.</p><p style='margin:20px 0'><a href='$url' style='background:#8E2F43;color:#fff;padding:12px 22px;border-radius:999px;text-decoration:none;font-weight:bold'>Open my book</a></p><p>This page is yours, so keep this email to yourself.</p><p style='font-size:13px;color:#5E5650'>$title · Order " . htmlspecialchars($orderId, ENT_QUOTES, 'UTF-8') . '</p>'),
            'text' => "Your payment came through. Open your page to copy the link for the one you made it for:\n\n$url\n\nThis page is yours, so keep this email to yourself.\n\n{$row['title']}, order $orderId",
            'template_type' => 'dil_se_book',
            'dedupe_key' => 'dil_se_book:' . $orderId,
            'queue_if_unsent' => true,
        ]);
        $ok = !empty($result['ok']);
    } catch (Throwable $e) {
        logApiError('dsb_email_failed', $e, ['order_id' => $orderId]);
    }
    if (!$ok) {
        $pdo->prepare('UPDATE dil_se_book_payments SET email_sent_at = NULL WHERE order_id = ?')->execute([$orderId]);
    }
    return $ok;
}

/** Sends after the answer has gone out, so a slow mail server never holds up the buyer or Razorpay. */
function dsbSendLinkLater(PDO $pdo, string $orderId): void {
    register_shutdown_function(static function () use ($pdo, $orderId): void {
        if (function_exists('fastcgi_finish_request')) {
            @fastcgi_finish_request();
        }
        dsbSendLink($pdo, $orderId);
    });
}

/** Whether a Razorpay event is about a book. Refund events may only carry the payment id. */
function dsbOrderFor(PDO $pdo, string $orderId, string $paymentId): ?string {
    foreach (['dil_se_book_payments', 'dil_se_book_orders'] as $table) {
        try {
            $stmt = $pdo->prepare("SELECT order_id FROM $table WHERE (order_id = ? AND order_id <> '') OR (payment_id = ? AND payment_id <> '') LIMIT 1");
            $stmt->execute([$orderId, $paymentId]);
            if ($found = $stmt->fetchColumn()) {
                return (string)$found;
            }
        } catch (PDOException) {
            // Nobody has started a book since this table was added, so it isn't there yet.
        }
    }
    return null;
}

/** Handles one event from the site's Razorpay webhook. The caller has already checked its signature. */
function dsbWebhook(PDO $pdo, array $event, string $orderId, string $paymentId, int $now): string {
    dsbEnsureSchema($pdo);
    $type = (string)($event['event'] ?? '');
    $payment = $event['payload']['payment']['entity'] ?? [];
    $refund = $event['payload']['refund']['entity'] ?? [];
    if ($type === 'payment.captured' || $type === 'order.paid') {
        if (strtoupper((string)($payment['currency'] ?? '')) !== 'INR' || !isset($payment['amount']) || $paymentId === '') {
            return 'ignored';
        }
        try {
            dsbFulfil($pdo, $orderId, $paymentId, (int)$payment['amount'], $now);
        } catch (DsbException $e) {
            return $e->errorCode;
        }
        dsbSendLinkLater($pdo, $orderId);
        return 'processed';
    }
    if ($type === 'payment.failed') {
        $pdo->prepare("UPDATE dil_se_book_payments SET status = 'failed', note = ? WHERE order_id = ? AND status = 'created'")
            ->execute([mb_substr((string)($payment['error_description'] ?? 'payment_failed'), 0, 200), $orderId]);
        return 'processed';
    }
    if ($type === 'refund.processed') {
        $stmt = $pdo->prepare('SELECT amount_paise FROM dil_se_book_payments WHERE order_id = ? LIMIT 1');
        $stmt->execute([$orderId]);
        $amount = $stmt->fetchColumn();
        if ($amount === false) {
            $stmt = $pdo->prepare('SELECT amount_paise FROM dil_se_book_orders WHERE order_id = ? LIMIT 1');
            $stmt->execute([$orderId]);
            $amount = $stmt->fetchColumn();
        }
        // Same policy as the rest of the site: a partial refund keeps the gift, a full one takes it down.
        if (max((int)($payment['amount_refunded'] ?? 0), (int)($refund['amount'] ?? 0)) < (int)$amount) {
            return 'processed';
        }
        $pdo->prepare("UPDATE dil_se_book_payments SET status = 'refunded', refund_id = ?, payment_id = COALESCE(payment_id, ?) WHERE order_id = ?")
            ->execute([mb_substr((string)($refund['id'] ?? ''), 0, 64), $paymentId, $orderId]);
        // Only the order that paid for the book takes it down. A refunded duplicate leaves it up.
        $pdo->prepare("UPDATE dil_se_book_orders SET payment_status = 'refunded', updated_at = ? WHERE order_id = ? AND payment_id = ?")->execute([$now, $orderId, $paymentId]);
        return 'processed';
    }
    return 'ignored';
}

function dsbFormatOwnerRecord(array $row): array {
    $reveal = dsbJsonDecode($row['reveal_json'] ?? null, ['on' => false, 'date' => '', 'time' => '00:00']);
    $notify = dsbJsonDecode($row['notify_json'] ?? null, ['on' => false, 'phone' => '', 'email' => '', 'when' => 'now']);
    $photos = dsbJsonDecode($row['photos_json'] ?? null, []);
    $texts = dsbJsonDecode($row['texts_json'] ?? null, []);
    $pos = dsbJsonDecode($row['pos_json'] ?? null, []);
    $madeSong = dsbJsonDecode($row['made_song_json'] ?? null, null);
    $pricing = dsbJsonDecode($row['pricing_json'] ?? null, null);
    $reply = dsbJsonDecode($row['reply_json'] ?? null, null);
    $buyer = dsbJsonDecode($row['buyer_json'] ?? null, null);

    return [
        'token' => (string)$row['token'],
        'editToken' => (string)$row['edit_token'],
        'orderId' => (string)($row['order_id'] ?? ''),
        'paymentStatus' => (string)$row['payment_status'],
        'vol' => (int)$row['vol'],
        'slug' => (string)$row['slug'],
        'title' => (string)$row['title'],
        'bookFile' => (string)$row['book_file'],
        'customSlug' => (string)($row['custom_slug'] ?? ''),
        'to' => (string)$row['to_name'],
        'from' => (string)$row['from_name'],
        'texts' => is_array($texts) ? $texts : new stdClass(),
        'pos' => is_array($pos) ? $pos : new stdClass(),
        'photos' => is_array($photos) ? $photos : new stdClass(),
        'songName' => (string)$row['song_name'],
        'songUrl' => (string)$row['song_url'],
        'madeSong' => $madeSong,
        'reveal' => $reveal,
        'lock' => ['on' => !empty($row['lock_on']), 'hint' => (string)$row['lock_hint']],
        'notify' => $notify,
        'buyer' => $buyer,
        'pricing' => $pricing,
        'reply' => $reply,
        'createdAt' => gmdate('c', (int)$row['created_at']),
        'updatedAt' => gmdate('c', (int)$row['updated_at']),
    ];
}

function dsbGetPublicOrder(PDO $pdo, array $cfg, string $token, string $unlockToken = ''): array {
    dsbEnsureSchema($pdo);
    $row = dsbRowByPublicToken($pdo, $token);
    if (!$row) {
        throw new DsbException('Gift not found', 404, 'not_found');
    }
    if ((string)$row['payment_status'] !== 'paid') {
        throw new DsbException('This gift is not published yet.', 403, 'unpaid');
    }

    $reveal = dsbJsonDecode($row['reveal_json'] ?? null, ['on' => false, 'date' => '', 'time' => '00:00']);
    $revealLocked = false;
    $revealTargetIso = null;
    if (!empty($reveal['on']) && !empty($reveal['date'])) {
        $dtStr = $reveal['date'] . ' ' . (!empty($reveal['time']) ? $reveal['time'] : '00:00') . ':00';
        $targetTs = strtotime($dtStr);
        if ($targetTs !== false && $targetTs > time()) {
            $revealLocked = true;
            $revealTargetIso = gmdate('c', $targetTs);
        }
    }

    $isLocked = !empty($row['lock_on']) && !empty($row['lock_hash']);
    $unlocked = !$isLocked || dsbVerifyUnlockToken((string)$row['token'], $unlockToken, $cfg);

    $base = [
        'token' => (string)$row['token'],
        'vol' => (int)$row['vol'],
        'title' => (string)$row['title'],
        'bookFile' => (string)$row['book_file'],
        'to' => (string)$row['to_name'],
        'from' => (string)$row['from_name'],
        'reveal' => [
            'on' => $revealLocked,
            'date' => (string)($reveal['date'] ?? ''),
            'time' => (string)($reveal['time'] ?? '00:00'),
            'targetIso' => $revealTargetIso,
        ],
        'lock' => [
            'on' => $isLocked && !$unlocked,
            'hint' => (string)$row['lock_hint'],
        ],
        'locked' => $revealLocked || ($isLocked && !$unlocked),
    ];

    if ($base['locked']) {
        return $base;
    }

    // Only expose content once reveal time passed AND passcode verified
    $texts = dsbJsonDecode($row['texts_json'] ?? null, []);
    $pos = dsbJsonDecode($row['pos_json'] ?? null, []);
    $photos = dsbJsonDecode($row['photos_json'] ?? null, []);
    $base['texts'] = is_array($texts) ? $texts : new stdClass();
    $base['pos'] = is_array($pos) ? $pos : new stdClass();
    $base['photos'] = is_array($photos) ? $photos : new stdClass();
    $base['songUrl'] = (string)($row['song_url'] !== '' ? $row['song_url'] : '/dil-se-book/assets/theme.m4a');
    $base['songName'] = (string)$row['song_name'];
    return $base;
}

function dsbUnlockOrder(PDO $pdo, array $cfg, string $token, string $passcode, string $ipHash): array {
    dsbEnsureSchema($pdo);
    $row = dsbRowByPublicToken($pdo, $token);
    if (!$row || (string)$row['payment_status'] !== 'paid') {
        throw new DsbException('Gift not found', 404, 'not_found');
    }
    $rateKey = 'dsb_' . (string)$row['token'];
    try {
        ensureUnlockAttemptsTableExists($pdo);
        $limit = checkCardUnlockRateLimit($pdo, $rateKey, $ipHash);
        if (empty($limit['allowed'])) {
            throw new DsbException('Too many attempts. Please wait ' . (int)$limit['retry_after'] . 's and try again.', 429, 'rate_limited');
        }
    } catch (DsbException $e) {
        throw $e;
    } catch (Throwable $e) {
        // Proceed if rate limit table unavailable in SQLite test
    }

    $hash = (string)($row['lock_hash'] ?? '');
    if ($hash === '' || !password_verify(strtolower(trim($passcode)), $hash)) {
        try {
            recordCardUnlockFailure($pdo, $rateKey, $ipHash);
        } catch (Throwable $e) {}
        throw new DsbException('Incorrect secret code — try again.', 403, 'wrong_code');
    }

    try {
        clearCardUnlockFailures($pdo, $rateKey, $ipHash);
    } catch (Throwable $e) {}

    $unlockToken = dsbIssueUnlockToken((string)$row['token'], $cfg);
    return [
        'unlock_token' => $unlockToken,
        'order' => dsbGetPublicOrder($pdo, $cfg, (string)$row['token'], $unlockToken),
    ];
}

function dsbRecordReply(PDO $pdo, string $token, string $kind, string $text): array {
    dsbEnsureSchema($pdo);
    $row = dsbRowByPublicToken($pdo, $token);
    if (!$row || (string)$row['payment_status'] !== 'paid') {
        throw new DsbException('Gift not found', 404, 'not_found');
    }
    $reply = [
        'kind' => mb_substr(trim($kind), 0, 24) ?: 'hug',
        'text' => mb_substr(trim($text), 0, 400) ?: 'Loved the book. Sending a hug back.',
        'at' => gmdate('c'),
    ];
    $stmt = $pdo->prepare('UPDATE dil_se_book_orders SET reply_json = ?, updated_at = ? WHERE token = ?');
    $stmt->execute([json_encode($reply, JSON_UNESCAPED_UNICODE), time(), (string)$row['token']]);
    return ['reply' => $reply];
}
