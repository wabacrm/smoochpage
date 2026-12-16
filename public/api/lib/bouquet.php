<?php
declare(strict_types=1);

const BOUQUET_PIECE_PAISE = 100;       // ₹1.00 per flower / leaf / accent
const BOUQUET_CUSTOM_URL_PAISE = 4900; // ₹49.00 optional custom URL
const BOUQUET_MAX_PIECES = 250;
const BOUQUET_AUDIO_MAX_BYTES = 20 * 1024 * 1024; // 20 MB
const BOUQUET_PIN_MAX_ATTEMPTS = 5;
const BOUQUET_PIN_LOCK_SECONDS = 900;  // 15 minutes
const BOUQUET_UNLOCK_TTL_SECONDS = 7200; // 2 hours

const BOUQUET_ALLOWED_VARIETIES = [
    'pink-lotus', 'white-lotus', 'velvet-rose', 'garden-rose',
    'dutch-tulip', 'french-tulip', 'blush-peony', 'coral-peony',
    'phalaenopsis-orchid', 'vanda-orchid', 'cafe-dahlia', 'crimson-dahlia',
    'lavender-sprig', 'chamomile-daisy',
];

const BOUQUET_ALLOWED_SHADES = ['light', 'medium', 'dark'];

const BOUQUET_ALLOWED_ADDONS = [
    'eucalyptus', 'fern', 'olive-branch', 'babys-breath',
    'pearls', 'butterflies', 'hearts', 'crystals',
];

const BOUQUET_ALLOWED_WRAPS = [
    'korean-matte', 'translucent-organza', 'silk-satin', 'linen-gauze', 'pearl-mesh',
    'frosted-vellum', 'gold-edge-tissue', 'japanese-washi', 'velvet-suede', 'chiffon-veil',
    'crinkled-parchment', 'iridescent-film', 'cotton-muslin', 'metallic-foil', 'lace-tulle',
    'botanical-newsprint', 'pleated-crepe',
];

const BOUQUET_ALLOWED_STUDIOS = [
    'soft_ivory', 'lavender_dream', 'midnight_floral', 'soft_peach', 'botanical_garden', 'luxury_neutral',
];

function bouquetIsAllowedVariety(string $id): bool {
    if (in_array($id, BOUQUET_ALLOWED_VARIETIES, true)) {
        return true;
    }
    return preg_match('/^(lotus|roses|tulips|peonies|orchids|dahlias|wildflowers)-[a-z0-9-]+-(\d+)$/', $id, $m) === 1
        && (int)$m[2] >= 1
        && (int)$m[2] <= 22;
}

class BouquetValidationException extends RuntimeException {
    public int $httpStatus;
    public string $errorCode;

    public function __construct(string $message, int $httpStatus = 400, string $errorCode = 'invalid_bouquet') {
        parent::__construct($message);
        $this->httpStatus = $httpStatus;
        $this->errorCode = $errorCode;
    }
}

function bouquetNormalizeCustomSlug(string $raw): string {
    $slug = strtolower(trim($raw));
    $slug = preg_replace('/[^a-z0-9-]+/', '-', $slug);
    $slug = trim((string)$slug, '-');
    $slug = substr($slug, 0, 48);
    if (strlen($slug) < 3) {
        return '';
    }
    if (in_array($slug, ['create', 'preview', 'checkout', 'admin', 'api', 'new', 'edit'], true)) {
        return '';
    }
    return $slug;
}

function bouquetSigningSecret(): string {
    if (function_exists('loadAppConfig')) {
        $cfg = loadAppConfig();
        foreach (['razorpay_webhook_secret', 'razorpay_key_secret', 'template_signing_secret'] as $k) {
            $secret = trim((string)($cfg[$k] ?? ''));
            if ($secret !== '') {
                return hash('sha256', 'bq_tok_v1:' . $secret);
            }
        }
    }
    return hash('sha256', 'bq_tok_fallback_' . __FILE__);
}

function bouquetIssueUnlockToken(string $bouquetId, ?int $now = null): string {
    $exp = ($now ?? time()) + BOUQUET_UNLOCK_TTL_SECONDS;
    $nonce = bin2hex(random_bytes(8));
    $payload = base64_encode(json_encode(['bid' => $bouquetId, 'exp' => $exp, 'n' => $nonce], JSON_THROW_ON_ERROR));
    $sig = hash_hmac('sha256', $payload, bouquetSigningSecret());
    return $payload . '.' . $sig;
}

function bouquetVerifyUnlockToken(string $token, string $bouquetId, ?int $now = null): bool {
    $parts = explode('.', trim($token), 2);
    if (count($parts) !== 2) {
        return false;
    }
    [$payload, $sig] = $parts;
    $expected = hash_hmac('sha256', $payload, bouquetSigningSecret());
    if (!hash_equals($expected, $sig)) {
        return false;
    }
    $decoded = json_decode((string)base64_decode($payload, true), true);
    if (!is_array($decoded)) {
        return false;
    }
    if ((string)($decoded['bid'] ?? '') !== $bouquetId) {
        return false;
    }
    return (int)($decoded['exp'] ?? 0) >= ($now ?? time());
}

/**
 * Validates a bouquet configuration strictly against server-known catalog IDs
 * and computes the authoritative integer-paise price.
 */
function validateAndPriceBouquet(array $config): array {
    $flowersRaw = $config['flowers'] ?? null;
    if (!is_array($flowersRaw)) {
        throw new BouquetValidationException('flowers array is required', 400, 'missing_flowers');
    }

    $validatedFlowers = [];
    $seenIds = [];
    foreach ($flowersRaw as $item) {
        if (!is_array($item)) {
            throw new BouquetValidationException('Invalid flower entry', 400, 'invalid_flower');
        }
        $vid = (string)($item['varietyId'] ?? '');
        if (!bouquetIsAllowedVariety($vid)) {
            throw new BouquetValidationException("Unknown flower variety: {$vid}", 400, 'unknown_variety');
        }
        $shade = (string)($item['shade'] ?? 'medium');
        if (!in_array($shade, BOUQUET_ALLOWED_SHADES, true)) {
            throw new BouquetValidationException("Invalid shade: {$shade}", 400, 'invalid_shade');
        }
        $instanceId = preg_replace('/[^a-zA-Z0-9_-]/', '', (string)($item['instanceId'] ?? ''));
        if ($instanceId === '' || isset($seenIds[$instanceId])) {
            throw new BouquetValidationException('Each flower requires a unique instanceId', 400, 'invalid_instance_id');
        }
        $seenIds[$instanceId] = true;
        $secret = mb_substr(trim((string)($item['secretMessage'] ?? '')), 0, 200);
        $validatedFlowers[] = [
            'instanceId' => $instanceId,
            'varietyId' => $vid,
            'shade' => $shade,
            'slotIndex' => max(0, (int)($item['slotIndex'] ?? count($validatedFlowers))),
            'secretMessage' => $secret,
        ];
    }

    $addonsRaw = $config['addons'] ?? [];
    if (!is_array($addonsRaw)) {
        throw new BouquetValidationException('addons must be an array', 400, 'invalid_addons');
    }
    $addonCount = 0;
    $validatedAddons = [];
    foreach ($addonsRaw as $a) {
        if (!is_array($a)) {
            throw new BouquetValidationException('Invalid add-on entry', 400, 'invalid_addon');
        }
        $aid = (string)($a['addonId'] ?? '');
        if (!in_array($aid, BOUQUET_ALLOWED_ADDONS, true)) {
            throw new BouquetValidationException("Unknown add-on: {$aid}", 400, 'unknown_addon');
        }
        $qty = (int)($a['quantity'] ?? 0);
        if ($qty < 0 || $qty > 24) {
            throw new BouquetValidationException('Invalid add-on quantity', 400, 'invalid_quantity');
        }
        if ($qty > 0) {
            $addonCount += $qty;
            $validatedAddons[] = ['addonId' => $aid, 'quantity' => $qty];
        }
    }

    $wrapsRaw = $config['wraps'] ?? [];
    if (!is_array($wrapsRaw) || count($wrapsRaw) > 3) {
        throw new BouquetValidationException('Up to 3 wrapping layers allowed', 400, 'invalid_wraps');
    }
    foreach ($wrapsRaw as $w) {
        $mat = (string)($w['materialId'] ?? '');
        if (!in_array($mat, BOUQUET_ALLOWED_WRAPS, true)) {
            throw new BouquetValidationException("Unknown wrap material: {$mat}", 400, 'unknown_wrap');
        }
    }

    $studio = (string)($config['studio'] ?? 'soft_ivory');
    if (!in_array($studio, BOUQUET_ALLOWED_STUDIOS, true)) {
        throw new BouquetValidationException('Unknown studio scene', 400, 'unknown_studio');
    }

    $audioUrl = trim((string)($config['audioUrl'] ?? ''));
    if (
        $audioUrl !== '' &&
        (str_starts_with(strtolower($audioUrl), 'blob:') ||
            (!str_starts_with($audioUrl, '/api/bouquet-audio.php?') && !str_starts_with($audioUrl, '/uploads/')))
    ) {
        throw new BouquetValidationException('Unverified or temporary audio URL rejected', 400, 'invalid_media_url');
    }

    $flowerCount = count($validatedFlowers);
    $totalPieces = $flowerCount + $addonCount;
    if ($totalPieces > BOUQUET_MAX_PIECES) {
        throw new BouquetValidationException('Bouquet exceeds maximum piece count', 400, 'max_pieces_exceeded');
    }

    $customUrlEnabled = !empty($config['customUrlEnabled']) && bouquetNormalizeCustomSlug((string)($config['customSlug'] ?? '')) !== '';
    $piecePaise = $totalPieces * BOUQUET_PIECE_PAISE;
    $customUrlPaise = $customUrlEnabled ? BOUQUET_CUSTOM_URL_PAISE : 0;
    $totalPaise = $piecePaise + $customUrlPaise;

    $messages = is_array($config['messages'] ?? null) ? $config['messages'] : [];
    return [
        'pricing' => [
            'flower_count' => $flowerCount,
            'addon_count' => $addonCount,
            'piece_count' => $totalPieces,
            'piece_paise' => $piecePaise,
            'custom_url_paise' => $customUrlPaise,
            'total_paise' => $totalPaise,
            'total_inr' => (int)($totalPaise / 100),
        ],
        'messages' => [
            'recipientName' => mb_substr(trim((string)($messages['recipientName'] ?? '')), 0, 80),
            'senderName' => mb_substr(trim((string)($messages['senderName'] ?? '')), 0, 80),
            'dedication' => mb_substr(trim((string)($messages['dedication'] ?? '')), 0, 400),
            'stationeryId' => (string)($messages['stationeryId'] ?? 'ivory-cotton'),
        ],
    ];
}

function bouquetSaveDraft(PDO $pdo, array $user, ?string $draftId, array $config, ?string $pinPlain = null, ?bool $pinEnabledInput = null): array {
    $validated = validateAndPriceBouquet($config);
    $now = time();
    // Strip any accidental plaintext PIN fields from persisted JSON
    unset($config['pin'], $config['pinPlain']);
    $json = json_encode($config, JSON_UNESCAPED_UNICODE);
    if ($json === false) {
        throw new BouquetValidationException('Failed to encode bouquet config', 400, 'encode_failed');
    }

    $pinSqlPart = '';
    $pinParams = [];
    if ($pinEnabledInput === false) {
        $pinSqlPart = ', pin_enabled = 0, pin_hash = NULL';
    } elseif ($pinPlain !== null && trim($pinPlain) !== '') {
        $cleanPin = trim($pinPlain);
        if (strlen($cleanPin) < 4 || strlen($cleanPin) > 12) {
            throw new BouquetValidationException('PIN must be 4 to 12 characters', 400, 'invalid_pin');
        }
        $pinSqlPart = ', pin_enabled = 1, pin_hash = ?';
        $pinParams[] = password_hash($cleanPin, PASSWORD_DEFAULT);
    }

    $id = $draftId ? preg_replace('/[^a-zA-Z0-9_-]/', '', $draftId) : '';
    if ($id !== '') {
        $check = $pdo->prepare('SELECT id, user_id, payment_status FROM bouquet_creations WHERE id = ? LIMIT 1');
        $check->execute([$id]);
        $existing = $check->fetch(PDO::FETCH_ASSOC);
        if ($existing) {
            if ((string)$existing['user_id'] !== (string)$user['id']) {
                throw new BouquetValidationException('Forbidden', 403, 'forbidden');
            }
            if ((string)$existing['payment_status'] === 'paid') {
                throw new BouquetValidationException('Published paid bouquet cannot be modified here', 409, 'already_paid');
            }
            $sql = "UPDATE bouquet_creations SET sender_name = ?, recipient_name = ?, dedication_message = ?, stationery_id = ?, bouquet_json = ?, piece_count = ?, price_paise = ?, custom_url_paise = ?, updated_at = ?{$pinSqlPart} WHERE id = ? AND user_id = ?";
            $params = array_merge([
                $validated['messages']['senderName'],
                $validated['messages']['recipientName'],
                $validated['messages']['dedication'],
                $validated['messages']['stationeryId'],
                $json,
                $validated['pricing']['piece_count'],
                $validated['pricing']['total_paise'],
                $validated['pricing']['custom_url_paise'],
                $now,
            ], $pinParams, [$id, $user['id']]);
            $pdo->prepare($sql)->execute($params);
            return ['id' => $id, 'pricing' => $validated['pricing']];
        }
    }

    $newId = 'bq_' . substr(bin2hex(random_bytes(6)), 0, 12);
    $pinEnabledVal = ($pinPlain !== null && trim($pinPlain) !== '') ? 1 : 0;
    $pinHashVal = $pinEnabledVal === 1 ? $pinParams[0] : null;
    $ins = $pdo->prepare(
        'INSERT INTO bouquet_creations (id, user_id, owner_uid, sender_name, recipient_name, dedication_message, stationery_id, bouquet_json, pin_enabled, pin_hash, piece_count, price_paise, custom_url_paise, payment_status, is_published, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, ?, ?)'
    );
    $ins->execute([
        $newId,
        $user['id'],
        $user['firebase_uid'],
        $validated['messages']['senderName'],
        $validated['messages']['recipientName'],
        $validated['messages']['dedication'],
        $validated['messages']['stationeryId'],
        $json,
        $pinEnabledVal,
        $pinHashVal,
        $validated['pricing']['piece_count'],
        $validated['pricing']['total_paise'],
        $validated['pricing']['custom_url_paise'],
        'draft',
        $now,
        $now,
    ]);
    return ['id' => $newId, 'pricing' => $validated['pricing']];
}

function bouquetGetDraft(PDO $pdo, array $user, string $draftId): array {
    $id = preg_replace('/[^a-zA-Z0-9_-]/', '', $draftId);
    $stmt = $pdo->prepare(
        'SELECT id, user_id, recipient_slug, bouquet_json, audio_url, pin_enabled, piece_count, price_paise, custom_url_paise, payment_status, is_published, updated_at
         FROM bouquet_creations WHERE id = ? LIMIT 1'
    );
    $stmt->execute([$id]);
    $row = $stmt->fetch(PDO::FETCH_ASSOC);
    if (!$row) {
        throw new BouquetValidationException('Bouquet draft not found', 404, 'not_found');
    }
    if ((string)$row['user_id'] !== (string)$user['id']) {
        throw new BouquetValidationException('Forbidden', 403, 'forbidden');
    }
    $decoded = json_decode((string)$row['bouquet_json'], true);
    $draftAudioUrl = null;
    if (!empty($row['audio_url'])) {
        $draftAudioUrl = '/api/bouquet-audio.php?action=stream&id=' . rawurlencode((string)$row['id'])
            . '&token=' . rawurlencode(bouquetIssueUnlockToken((string)$row['id']));
    }
    return [
        'id' => $row['id'],
        'recipient_slug' => $row['recipient_slug'],
        'config' => is_array($decoded) ? $decoded : [],
        'audio_url' => $draftAudioUrl,
        'pin_enabled' => (bool)$row['pin_enabled'],
        'piece_count' => (int)$row['piece_count'],
        'price_paise' => (int)$row['price_paise'],
        'custom_url_paise' => (int)$row['custom_url_paise'],
        'payment_status' => $row['payment_status'],
        'is_published' => (bool)$row['is_published'],
        'updated_at' => (int)$row['updated_at'],
    ];
}

function bouquetCheckPinRateLimit(PDO $pdo, string $bouquetId, string $ipHash, ?int $now = null): array {
    $nowTs = $now ?? time();
    $attemptKey = hash('sha256', $bouquetId . '|' . $ipHash);
    $stmt = $pdo->prepare('SELECT failed_count, last_failed_at, locked_until FROM bouquet_unlock_attempts WHERE attempt_key = ? LIMIT 1');
    $stmt->execute([$attemptKey]);
    $row = $stmt->fetch(PDO::FETCH_ASSOC);
    if (!$row) {
        return ['allowed' => true, 'retry_after' => 0];
    }
    $lockedUntil = (int)$row['locked_until'];
    if ($lockedUntil > $nowTs) {
        return ['allowed' => false, 'retry_after' => $lockedUntil - $nowTs];
    }
    return ['allowed' => true, 'retry_after' => 0];
}

function bouquetRecordPinFailure(PDO $pdo, string $bouquetId, string $ipHash, ?int $now = null): array {
    $nowTs = $now ?? time();
    $attemptKey = hash('sha256', $bouquetId . '|' . $ipHash);
    $stmt = $pdo->prepare('SELECT failed_count, first_failed_at FROM bouquet_unlock_attempts WHERE attempt_key = ? LIMIT 1');
    $stmt->execute([$attemptKey]);
    $row = $stmt->fetch(PDO::FETCH_ASSOC);
    $count = $row ? ((int)$row['failed_count'] + 1) : 1;
    $firstAt = $row && (int)$row['first_failed_at'] > 0 ? (int)$row['first_failed_at'] : $nowTs;
    $lockedUntil = $count >= BOUQUET_PIN_MAX_ATTEMPTS ? ($nowTs + BOUQUET_PIN_LOCK_SECONDS) : 0;

    if ($row) {
        $pdo->prepare('UPDATE bouquet_unlock_attempts SET failed_count = ?, last_failed_at = ?, locked_until = ? WHERE attempt_key = ?')
            ->execute([$count, $nowTs, $lockedUntil, $attemptKey]);
    } else {
        $pdo->prepare('INSERT INTO bouquet_unlock_attempts (attempt_key, bouquet_id, ip_hash, failed_count, first_failed_at, last_failed_at, locked_until) VALUES (?, ?, ?, ?, ?, ?, ?)')
            ->execute([$attemptKey, $bouquetId, $ipHash, $count, $firstAt, $nowTs, $lockedUntil]);
    }
    return ['locked' => $lockedUntil > $nowTs, 'attempts_remaining' => max(0, BOUQUET_PIN_MAX_ATTEMPTS - $count)];
}

function bouquetClearPinFailures(PDO $pdo, string $bouquetId, string $ipHash): void {
    $attemptKey = hash('sha256', $bouquetId . '|' . $ipHash);
    $pdo->prepare('DELETE FROM bouquet_unlock_attempts WHERE attempt_key = ?')->execute([$attemptKey]);
}

function bouquetVerifyPinAndIssueToken(PDO $pdo, string $slug, string $pin, string $ipHash, ?int $now = null): array {
    $cleanSlug = preg_replace('/[^a-z0-9-]/', '', strtolower(trim($slug)));
    $stmt = $pdo->prepare(
        'SELECT id, pin_enabled, pin_hash, is_published, payment_status FROM bouquet_creations WHERE recipient_slug = ? LIMIT 1'
    );
    $stmt->execute([$cleanSlug]);
    $row = $stmt->fetch(PDO::FETCH_ASSOC);
    if (!$row || !(bool)$row['is_published'] || (string)$row['payment_status'] !== 'paid') {
        throw new BouquetValidationException('Bouquet not found', 404, 'not_found');
    }
    $rl = bouquetCheckPinRateLimit($pdo, (string)$row['id'], $ipHash, $now);
    if (!$rl['allowed']) {
        throw new BouquetValidationException("Too many attempts. Try again in {$rl['retry_after']}s.", 429, 'rate_limited');
    }
    if (!(bool)$row['pin_enabled'] || empty($row['pin_hash'])) {
        return ['unlocked' => true, 'token' => bouquetIssueUnlockToken((string)$row['id'], $now)];
    }
    if (!password_verify(trim($pin), (string)$row['pin_hash'])) {
        $fail = bouquetRecordPinFailure($pdo, (string)$row['id'], $ipHash, $now);
        if ($fail['locked']) {
            throw new BouquetValidationException('Too many incorrect PIN attempts. Temporarily locked.', 429, 'rate_limited');
        }
        throw new BouquetValidationException('Incorrect PIN', 403, 'invalid_pin');
    }
    bouquetClearPinFailures($pdo, (string)$row['id'], $ipHash);
    return ['unlocked' => true, 'token' => bouquetIssueUnlockToken((string)$row['id'], $now)];
}

function bouquetGetPublicRecipient(PDO $pdo, string $slug, string $unlockToken = '', ?int $now = null): array {
    $cleanSlug = preg_replace('/[^a-z0-9-]/', '', strtolower(trim($slug)));
    if ($cleanSlug === '') {
        throw new BouquetValidationException('Bouquet not found', 404, 'not_found');
    }
    $stmt = $pdo->prepare(
        'SELECT id, recipient_slug, sender_name, recipient_name, dedication_message, stationery_id, bouquet_json, audio_url, pin_enabled, is_published, payment_status, published_at
         FROM bouquet_creations WHERE recipient_slug = ? LIMIT 1'
    );
    $stmt->execute([$cleanSlug]);
    $row = $stmt->fetch(PDO::FETCH_ASSOC);
    if (!$row || !(bool)$row['is_published'] || (string)$row['payment_status'] !== 'paid') {
        throw new BouquetValidationException('Bouquet not found', 404, 'not_found');
    }

    if ((bool)$row['pin_enabled']) {
        if ($unlockToken === '' || !bouquetVerifyUnlockToken($unlockToken, (string)$row['id'], $now)) {
            return [
                'locked' => true,
                'slug' => $row['recipient_slug'],
            ];
        }
    }

    $decoded = json_decode((string)$row['bouquet_json'], true);
    $audioPublicUrl = null;
    if (!empty($row['audio_url'])) {
        $audioPublicUrl = '/api/bouquet-audio.php?action=stream&slug=' . rawurlencode((string)$row['recipient_slug'])
            . ($unlockToken !== '' ? '&token=' . rawurlencode($unlockToken) : '');
    }

    return [
        'locked' => false,
        'id' => $row['id'],
        'slug' => $row['recipient_slug'],
        'sender_name' => $row['sender_name'],
        'recipient_name' => $row['recipient_name'],
        'dedication_message' => $row['dedication_message'],
        'stationery_id' => $row['stationery_id'],
        'config' => is_array($decoded) ? $decoded : [],
        'audio_url' => $audioPublicUrl,
        'published_at' => (int)$row['published_at'],
    ];
}

function bouquetValidateAudioUpload(string $tmpPath, int $size): array {
    if ($size <= 0 || $size > BOUQUET_AUDIO_MAX_BYTES) {
        throw new BouquetValidationException('Audio file must be between 1 byte and 20 MB', 400, 'invalid_audio_size');
    }
    if ($tmpPath === '' || !is_file($tmpPath)) {
        throw new BouquetValidationException('Invalid audio upload', 400, 'invalid_upload');
    }
    $finfo = new finfo(FILEINFO_MIME_TYPE);
    $mime = (string)$finfo->file($tmpPath);
    $head = (string)@file_get_contents($tmpPath, false, null, 0, 16);

    $isMp3Magic = str_starts_with($head, 'ID3') || (strlen($head) >= 2 && ord($head[0]) === 0xFF && (ord($head[1]) & 0xE0) === 0xE0);
    $isWavMagic = strlen($head) >= 12 && str_starts_with($head, 'RIFF') && substr($head, 8, 4) === 'WAVE';
    $isOggMagic = str_starts_with($head, 'OggS');

    if ($isMp3Magic && in_array($mime, ['audio/mpeg', 'audio/mp3', 'application/octet-stream'], true)) {
        return ['ext' => 'mp3', 'mime' => 'audio/mpeg'];
    }
    if ($isWavMagic && in_array($mime, ['audio/wav', 'audio/x-wav', 'audio/wave', 'audio/vnd.wave'], true)) {
        return ['ext' => 'wav', 'mime' => 'audio/wav'];
    }
    if ($isOggMagic && in_array($mime, ['audio/ogg', 'application/ogg'], true)) {
        return ['ext' => 'ogg', 'mime' => 'audio/ogg'];
    }
    throw new BouquetValidationException('Only valid MP3, WAV, or OGG audio files are supported', 400, 'unsupported_audio_type');
}
