<?php
declare(strict_types=1);

require_once __DIR__ . '/config.php';
require_once __DIR__ . '/catalog.php';
require_once __DIR__ . '/audit.php';

const REFERRAL_COOKIE_NAME = 'sp_ref';
const REFERRAL_DEFAULT_WINDOW_SECONDS = 2592000; // 30 * 86400
const REFERRAL_DEFAULT_COMMISSION_BPS = 3000;    // 30.00%
const REFERRAL_DEFAULT_HOLD_DAYS = 0;            // Zero extra hold after confirmed Razorpay settlement
const REFERRAL_DEFAULT_INTERVAL_DAYS = 2;        // Continuous every-two-days payout cadence
const REFERRAL_DEFAULT_ANCHOR_IST = '2026-12-22 09:00:00'; // Anchor in Asia/Kolkata (+05:30)
const REFERRAL_DEFAULT_CUTOFF_DAY = 0;           // Unused (legacy column kept for compatibility)
const REFERRAL_DEFAULT_PAYOUT_DAY = 0;           // Unused (legacy column kept for compatibility)
const REFERRAL_DEFAULT_MIN_PAYOUT_PAISE = 0;     // No minimum payout; every positive balance (>= 1 paisa) qualifies
const REFERRAL_POLICY_SUMMARY = "You earn 30% after payment gateway fees. Once Razorpay settles a payment, we include your available earnings in our every-two-days payout run. There’s no minimum payout.";

const REFERRAL_RESERVED_SLUGS = [
    'admin', 'api', 'app', 'auth', 'account', 'analytics', 'assets',
    'b', 'bouquet', 'create', 'demo', 'help', 'legal', 'login', 'logout',
    'mohit', 'notifications', 'old', 'partner', 'partners', 'pricing',
    'privacy', 'privacy-policy', 'r', 'ref', 'referral', 'referrals',
    'refund-policy', 'settings', 'signup', 'smoochpage', 'start',
    'support', 'terms', 'templates', 'about', 'contact', 'index', 'www',
];

class ReferralException extends RuntimeException {
    public int $httpStatus;
    public string $errorCode;

    public function __construct(string $message, int $httpStatus = 400, string $errorCode = 'referral_error') {
        parent::__construct($message);
        $this->httpStatus = $httpStatus;
        $this->errorCode = $errorCode;
    }
}

/* ------------------------------------------------------------------ */
/*  Feature Flags & Low-Level Helpers                                 */
/* ------------------------------------------------------------------ */

function referralTrackingEnabled(?array $cfg = null): bool {
    $c = $cfg ?? loadAppConfig();
    return !empty($c['partner_referrals_enabled']);
}

function referralPayoutsConfigEnabled(?array $cfg = null): bool {
    $c = $cfg ?? loadAppConfig();
    return !empty($c['partner_payouts_enabled']);
}

function referralIsTestEnvironment(?array $cfg = null): bool {
    $c = $cfg ?? loadAppConfig();
    $keyId = trim((string)($c['razorpay_key_id'] ?? ''));
    $appEnv = strtolower(trim((string)($c['app_env'] ?? 'production')));
    return $appEnv === 'test' || str_starts_with($keyId, 'rzp_test_');
}

function referralTablesExist(PDO $pdo): bool {
    static $cache = [];
    $key = spl_object_id($pdo);
    if (array_key_exists($key, $cache)) {
        return $cache[$key];
    }
    try {
        $pdo->query('SELECT 1 FROM referral_policy_config LIMIT 1');
        $cache[$key] = true;
    } catch (Throwable $e) {
        $cache[$key] = false;
    }
    return $cache[$key];
}

function referralResetTableCache(): void {
    // Kept for completeness; distinct PDO instances use spl_object_id().
}

function referralId(string $prefix): string {
    return $prefix . '_' . substr(bin2hex(random_bytes(8)), 0, 14);
}

function referralForUpdate(PDO $pdo): string {
    return ((string)$pdo->getAttribute(PDO::ATTR_DRIVER_NAME) === 'mysql') ? ' FOR UPDATE' : '';
}

function referralIsDuplicateError(Throwable $e): bool {
    if (!($e instanceof PDOException)) {
        return false;
    }
    $sqlState = (string)($e->errorInfo[0] ?? $e->getCode());
    $msg = strtolower($e->getMessage());
    return $sqlState === '23000'
        || $sqlState === '23505'
        || str_contains($msg, 'unique constraint')
        || str_contains($msg, 'duplicate entry');
}

function referralHashToken(string $rawToken): string {
    return hash('sha256', 'sp_ref_v1:' . $rawToken);
}

function referralHashIpPrefix(string $ip): string {
    $trimmed = trim($ip);
    if ($trimmed === '') {
        return hash('sha256', 'empty');
    }
    if (filter_var($trimmed, FILTER_VALIDATE_IP, FILTER_FLAG_IPV4)) {
        $parts = explode('.', $trimmed);
        $prefix = $parts[0] . '.' . $parts[1] . '.' . $parts[2] . '.0/24';
    } elseif (filter_var($trimmed, FILTER_VALIDATE_IP, FILTER_FLAG_IPV6)) {
        $packed = @inet_pton($trimmed);
        $prefix = $packed !== false ? bin2hex(substr($packed, 0, 6)) . '::/48' : 'v6';
    } else {
        $prefix = 'other';
    }
    return hash('sha256', 'sp_ip_v1:' . $prefix);
}

function referralHashUa(string $ua): string {
    return hash('sha256', 'sp_ua_v1:' . substr(trim($ua), 0, 250));
}

function referralSafeMaskOrderId(string $orderId): string {
    $clean = trim($orderId);
    if (strlen($clean) <= 10) {
        return $clean;
    }
    return substr($clean, 0, 8) . '••••' . substr($clean, -4);
}

function referralMaskPayoutDetail(string $method, string $rawDetail): string {
    $val = trim($rawDetail);
    if ($val === '') {
        return '';
    }
    if ($method === 'upi' && str_contains($val, '@')) {
        [$local, $domain] = explode('@', $val, 2);
        $keep = strlen($local) >= 2 ? substr($local, 0, 2) : substr($local, 0, 1);
        return $keep . '••••@' . $domain;
    }
    $digits = preg_replace('/\s+/', '', $val) ?? $val;
    if (strlen($digits) <= 4) {
        return '••••' . $digits;
    }
    return '••••' . substr($digits, -4);
}

function referralSanitizeCsvCell(mixed $value): string {
    $str = (string)($value ?? '');
    if ($str === '') {
        return '';
    }
    // Neutralize spreadsheet formula injection (=, +, -, @, tab, CR)
    $first = $str[0];
    if ($first === '=' || $first === '+' || $first === '-' || $first === '@' || $first === "\t" || $first === "\r") {
        return "'" . $str;
    }
    return $str;
}

function referralBuildCsv(array $headers, array $rows): string {
    $fp = fopen('php://temp', 'r+');
    if ($fp === false) {
        throw new RuntimeException('Unable to open CSV buffer');
    }
    fputcsv($fp, array_map('referralSanitizeCsvCell', $headers), ',', '"', '\\');
    foreach ($rows as $row) {
        fputcsv($fp, array_map('referralSanitizeCsvCell', $row), ',', '"', '\\');
    }
    rewind($fp);
    $csv = stream_get_contents($fp);
    fclose($fp);
    return is_string($csv) ? $csv : '';
}

/* ------------------------------------------------------------------ */
/*  Exact Integer-Paise Commission Arithmetic                         */
/* ------------------------------------------------------------------ */

/**
 * Pure integer HALF_UP rounding to nearest paise:
 * floor((netEligibleBasePaise * bps + 5000) / 10000).
 *
 * Example: captured ₹149.00 (14900) - gateway fee ₹3.52 (352) = 14548 paise.
 * 14548 * 3000 = 43644000 -> intdiv(43649000, 10000) = 4364 paise (₹43.64).
 */
function referralComputeCommissionPaise(int $netEligibleBasePaise, int $bps): int {
    if ($netEligibleBasePaise <= 0 || $bps <= 0) {
        return 0;
    }
    return intdiv(($netEligibleBasePaise * $bps) + 5000, 10000);
}

/**
 * Computes net commission after deducting actual gateway fee (net of any fee credit)
 * from the remaining captured amount after confirmed refunds. Never negative.
 *
 * Note: Razorpay's `payment.fee` ALREADY includes GST (`payment.tax`).
 * Pass `$gatewayFeePaise = payment.fee` directly; NEVER add `payment.tax` again.
 */
function referralComputeNetOrderCommission(
    int $capturedPaise,
    int $refundedPaise,
    int $gatewayFeePaise,
    int $feeCreditPaise,
    int $commissionBps
): array {
    $captured = max(0, $capturedPaise);
    $refunded = max(0, min($captured, $refundedPaise));
    $remainingCaptured = $captured - $refunded;
    $effectiveFee = max(0, $gatewayFeePaise - max(0, $feeCreditPaise));

    if ($remainingCaptured === 0) {
        return [
            'remaining_captured_paise' => 0,
            'effective_fee_paise' => $effectiveFee,
            'net_eligible_base_paise' => 0,
            'commission_paise' => 0,
            'rounding' => 'HALF_UP',
        ];
    }

    $netBase = max(0, $remainingCaptured - $effectiveFee);
    $commission = referralComputeCommissionPaise($netBase, $commissionBps);
    return [
        'remaining_captured_paise' => $remainingCaptured,
        'effective_fee_paise' => $effectiveFee,
        'net_eligible_base_paise' => $netBase,
        'commission_paise' => $commission,
        'rounding' => 'HALF_UP',
    ];
}

/* ------------------------------------------------------------------ */
/*  Slug & Allowlisted Destination Validation                         */
/* ------------------------------------------------------------------ */

function referralNormalizeSlug(string $raw): string {
    $s = strtolower(trim($raw));
    $s = preg_replace('/[^a-z0-9-]+/', '-', $s) ?? '';
    $s = preg_replace('/-+/', '-', $s) ?? '';
    return trim($s, '-');
}

function referralValidatePartnerSlug(string $raw): string {
    $slug = strtolower(trim($raw));
    if (preg_match('/^[a-z0-9](?:[a-z0-9-]{1,38}[a-z0-9])$/', $slug) !== 1) {
        throw new ReferralException(
            'Partner slug must be 3-40 lowercase letters, numbers, or hyphens (no leading/trailing hyphen).',
            400,
            'invalid_slug'
        );
    }
    if (str_contains($slug, '--')) {
        throw new ReferralException('Partner slug cannot contain consecutive hyphens.', 400, 'invalid_slug');
    }
    if (in_array($slug, REFERRAL_RESERVED_SLUGS, true)) {
        throw new ReferralException('That slug is reserved and cannot be used.', 400, 'reserved_slug');
    }
    return $slug;
}

function referralValidateCampaignSlug(string $raw): string {
    $slug = strtolower(trim($raw));
    if (preg_match('/^[a-z0-9](?:[a-z0-9-]{1,58}[a-z0-9])$/', $slug) !== 1) {
        throw new ReferralException(
            'Campaign slug must be 3-60 lowercase letters, numbers, or hyphens.',
            400,
            'invalid_campaign_slug'
        );
    }
    if (str_contains($slug, '--')) {
        throw new ReferralException('Campaign slug cannot contain consecutive hyphens.', 400, 'invalid_campaign_slug');
    }
    return $slug;
}

function referralNormalizeHandle(string $raw): string {
    $h = strtolower(trim($raw));
    $h = ltrim($h, '@');
    if (preg_match('/^[a-z0-9._]{1,30}$/', $h) !== 1) {
        throw new ReferralException('Enter a valid Instagram handle (letters, numbers, dot, underscore).', 400, 'invalid_handle');
    }
    return $h;
}

/**
 * Approved internal destination catalog for partner links.
 */
function referralListApprovedDestinations(PDO $pdo): array {
    $items = [
        ['path' => '/', 'label' => 'SmoochPage Homepage', 'group' => 'Home', 'kind' => 'home'],
        ['path' => '/templates', 'label' => 'All Templates Collection', 'group' => 'Collections', 'kind' => 'collection'],
        ['path' => '/bouquet', 'label' => '3D Bouquet Studio', 'group' => 'Experiences', 'kind' => 'bouquet'],
    ];
    try {
        $catalogRes = listPublicTemplates($pdo);
        $rows = is_array($catalogRes['templates'] ?? null) ? $catalogRes['templates'] : [];
    } catch (Throwable $e) {
        $rows = [];
    }
    if (empty($rows)) {
        try {
            $rows = getCanonicalTemplateCatalogDefaults();
        } catch (Throwable $e) {
            $rows = [];
        }
    }
    foreach ($rows as $tpl) {
        $slug = trim((string)($tpl['slug'] ?? ''));
        $title = trim((string)($tpl['title'] ?? $slug));
        if ($slug === '' || preg_match('/^[a-z0-9-]+$/', $slug) !== 1) {
            continue;
        }
        $isPaid = ((int)($tpl['price_inr'] ?? 0)) > 0;
        $priceTag = $isPaid ? ' · ₹' . (int)$tpl['price_inr'] : ' · Free';
        $items[] = [
            'path' => '/templates/' . $slug,
            'label' => $title . $priceTag,
            'group' => 'Template Product Pages',
            'kind' => 'template',
            'slug' => $slug,
            'price_inr' => (int)($tpl['price_inr'] ?? 0),
        ];
        $items[] = [
            'path' => '/demo/' . $slug,
            'label' => $title . ' (Live Preview)',
            'group' => 'Direct Interactive Previews',
            'kind' => 'demo',
            'slug' => $slug,
            'price_inr' => (int)($tpl['price_inr'] ?? 0),
        ];
    }
    return $items;
}

function referralValidateDestinationPath(PDO $pdo, string $rawPath): string {
    $path = trim($rawPath);
    if ($path === '' || strlen($path) > 160) {
        throw new ReferralException('Please choose an approved SmoochPage destination.', 400, 'invalid_destination');
    }
    // Reject external URLs, protocol-relative, backslashes, control chars, fragments, or query tampering
    if ($path[0] !== '/' || str_starts_with($path, '//') || str_contains($path, '\\') || preg_match('/[\x00-\x20\x7f?#]/', $path) === 1) {
        throw new ReferralException('Only clean internal SmoochPage destination paths are allowed.', 400, 'invalid_destination');
    }
    if ($path === '/r' || str_starts_with($path, '/r/') || str_starts_with($path, '/api') || str_starts_with($path, '/admin') || str_starts_with($path, '/partner') || str_starts_with($path, '/auth') || str_starts_with($path, '/account')) {
        throw new ReferralException('Destination cannot point to a redirect or private route.', 400, 'invalid_destination');
    }
    $clean = rtrim($path, '/') ?: '/';
    $allowed = referralListApprovedDestinations($pdo);
    foreach ($allowed as $item) {
        if ($item['path'] === $clean) {
            return $clean;
        }
    }
    throw new ReferralException('Selected destination is not in the approved allowlist.', 400, 'destination_not_allowed');
}

function referralReserveSlug(PDO $pdo, string $scope, string $partnerId, string $slug, string $ownerId, int $now): void {
    $scopedPartner = $scope === 'partner' ? '' : $partnerId;
    $chk = $pdo->prepare(
        'SELECT owner_id FROM referral_slug_reservations WHERE scope = ? AND partner_id = ? AND slug = ? LIMIT 1'
    );
    $chk->execute([$scope, $scopedPartner, $slug]);
    $existing = $chk->fetch(PDO::FETCH_ASSOC);
    if ($existing) {
        if ((string)$existing['owner_id'] !== $ownerId) {
            throw new ReferralException('That link slug is already reserved or was previously used.', 409, 'slug_taken');
        }
        return;
    }
    try {
        $pdo->prepare(
            'INSERT INTO referral_slug_reservations (scope, partner_id, slug, owner_id, reserved_at) VALUES (?, ?, ?, ?, ?)'
        )->execute([$scope, $scopedPartner, $slug, $ownerId, $now]);
    } catch (Throwable $e) {
        if (referralIsDuplicateError($e)) {
            throw new ReferralException('That link slug is already reserved.', 409, 'slug_taken');
        }
        throw $e;
    }
}

/* ------------------------------------------------------------------ */
/*  Bot / Link-Preview Filtering & Cookie Security                    */
/* ------------------------------------------------------------------ */

function referralIsBotOrPreviewRequest(string $method, string $userAgent, array $headers = []): bool {
    $m = strtoupper(trim($method));
    if ($m !== 'GET') {
        return true; // HEAD, OPTIONS, POST etc. never claim customers
    }
    $ua = strtolower(trim($userAgent));
    if ($ua === '' || strlen($ua) < 12) {
        return true;
    }
    $botPatterns = [
        'bot', 'crawler', 'spider', 'slurp', 'preview', 'whatsapp', 'facebookexternalhit',
        'facebot', 'instagram', 'meta-externalagent', 'telegrambot', 'twitterbot',
        'linkedinbot', 'slackbot', 'discordbot', 'pinterest', 'embedly', 'quora link preview',
        'showyoubot', 'outbrain', 'vkshare', 'w3c_validator', 'curl/', 'wget/', 'python-requests',
        'python-urllib', 'go-http-client', 'okhttp', 'axios/', 'node-fetch', 'headlesschrome',
        'phantomjs', 'lighthouse', 'pagespeed', 'uptime', 'pingdom', 'statuscake', 'checkly',
    ];
    foreach ($botPatterns as $needle) {
        if (str_contains($ua, $needle)) {
            return true;
        }
    }
    $lowerHeaders = [];
    foreach ($headers as $k => $v) {
        $lowerHeaders[strtolower((string)$k)] = strtolower((string)$v);
    }
    foreach (['purpose', 'sec-purpose', 'x-purpose', 'x-moz'] as $h) {
        if (isset($lowerHeaders[$h]) && (str_contains($lowerHeaders[$h], 'prefetch') || str_contains($lowerHeaders[$h], 'preview'))) {
            return true;
        }
    }
    return false;
}

function referralGenerateVisitorToken(): string {
    return bin2hex(random_bytes(32)); // 256-bit opaque CSPRNG token
}

function referralExtractVisitorCookie(array $cookies): ?string {
    $raw = trim((string)($cookies[REFERRAL_COOKIE_NAME] ?? ''));
    if ($raw === '' || preg_match('/^[a-f0-9]{64}$/', $raw) !== 1) {
        return null;
    }
    return $raw;
}

function referralIsHttpsRequest(): bool {
    if (!empty($_SERVER['HTTPS']) && strtolower((string)$_SERVER['HTTPS']) !== 'off') {
        return true;
    }
    $proto = strtolower((string)($_SERVER['HTTP_X_FORWARDED_PROTO'] ?? ''));
    return $proto === 'https';
}

function referralSetVisitorCookie(string $token, int $expiresAt, ?bool $secure = null): void {
    if (headers_sent()) {
        return;
    }
    $isSecure = $secure ?? referralIsHttpsRequest();
    setcookie(REFERRAL_COOKIE_NAME, $token, [
        'expires' => $expiresAt,
        'path' => '/',
        'secure' => $isSecure,
        'httponly' => true,
        'samesite' => 'Lax',
    ]);
}

function referralClearVisitorCookie(?bool $secure = null): void {
    if (headers_sent()) {
        return;
    }
    $isSecure = $secure ?? referralIsHttpsRequest();
    setcookie(REFERRAL_COOKIE_NAME, '', [
        'expires' => time() - 3600,
        'path' => '/',
        'secure' => $isSecure,
        'httponly' => true,
        'samesite' => 'Lax',
    ]);
}

/* ------------------------------------------------------------------ */
/*  Policy Configuration & History                                    */
/* ------------------------------------------------------------------ */

function referralGetPolicy(PDO $pdo): array {
    $row = $pdo->query('SELECT * FROM referral_policy_config WHERE id = 1 LIMIT 1')->fetch(PDO::FETCH_ASSOC);
    $cfg = loadAppConfig();
    $cfgAnchor = trim((string)($cfg['partner_payout_anchor_ist'] ?? REFERRAL_DEFAULT_ANCHOR_IST));
    if ($cfgAnchor === '') {
        $cfgAnchor = REFERRAL_DEFAULT_ANCHOR_IST;
    }
    if (!$row) {
        return [
            'id' => 1,
            'policy_version' => 1,
            'commission_bps' => REFERRAL_DEFAULT_COMMISSION_BPS,
            'attribution_window_seconds' => REFERRAL_DEFAULT_WINDOW_SECONDS,
            'hold_days' => REFERRAL_DEFAULT_HOLD_DAYS,
            'payout_interval_days' => REFERRAL_DEFAULT_INTERVAL_DAYS,
            'payout_anchor_ist' => $cfgAnchor,
            'next_payout_due_at' => null,
            'payout_cutoff_day' => 0,
            'payout_day_of_month' => 0,
            'min_payout_paise' => REFERRAL_DEFAULT_MIN_PAYOUT_PAISE,
            'payouts_enabled' => false,
            'updated_by' => null,
            'updated_at' => time(),
        ];
    }
    return [
        'id' => (int)$row['id'],
        'policy_version' => (int)$row['policy_version'],
        'commission_bps' => (int)$row['commission_bps'],
        'attribution_window_seconds' => (int)$row['attribution_window_seconds'],
        'hold_days' => (int)$row['hold_days'],
        'payout_interval_days' => max(1, (int)($row['payout_interval_days'] ?? REFERRAL_DEFAULT_INTERVAL_DAYS)),
        'payout_anchor_ist' => trim((string)($row['payout_anchor_ist'] ?? '')) !== '' ? (string)$row['payout_anchor_ist'] : $cfgAnchor,
        'next_payout_due_at' => isset($row['next_payout_due_at']) && $row['next_payout_due_at'] !== null ? (int)$row['next_payout_due_at'] : null,
        'payout_cutoff_day' => (int)($row['payout_cutoff_day'] ?? 0),
        'payout_day_of_month' => (int)($row['payout_day_of_month'] ?? 0),
        'min_payout_paise' => max(0, (int)($row['min_payout_paise'] ?? 0)),
        'payouts_enabled' => (bool)$row['payouts_enabled'],
        'updated_by' => $row['updated_by'],
        'updated_at' => (int)$row['updated_at'],
    ];
}

function referralRecordHistory(
    PDO $pdo,
    string $entityType,
    string $entityId,
    int $version,
    string $reason,
    array $snapshot,
    ?string $changedBy,
    int $now
): void {
    $pdo->prepare(
        'INSERT INTO referral_policy_history (id, entity_type, entity_id, version, change_reason, snapshot_json, changed_by, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)'
    )->execute([
        referralId('rph'),
        $entityType,
        $entityId,
        $version,
        mb_substr(trim($reason), 0, 255),
        json_encode($snapshot, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES),
        $changedBy,
        $now,
    ]);
}

function referralUpdatePolicy(PDO $pdo, string $adminUserId, array $input, ?int $now = null): array {
    $ts = $now ?? time();
    $reason = trim((string)($input['reason'] ?? ''));
    if (strlen($reason) < 3) {
        throw new ReferralException('A clear reason is required to change policy settings.', 400, 'reason_required');
    }
    $current = referralGetPolicy($pdo);
    $commissionBps = isset($input['commission_bps']) ? (int)$input['commission_bps'] : $current['commission_bps'];
    $windowDays = isset($input['attribution_window_days']) ? (int)$input['attribution_window_days'] : intdiv($current['attribution_window_seconds'], 86400);
    $holdDays = isset($input['hold_days']) ? (int)$input['hold_days'] : $current['hold_days'];
    $intervalDays = isset($input['payout_interval_days']) ? (int)$input['payout_interval_days'] : $current['payout_interval_days'];
    $anchorIst = isset($input['payout_anchor_ist']) ? trim((string)$input['payout_anchor_ist']) : $current['payout_anchor_ist'];
    $minPayoutPaise = isset($input['min_payout_paise']) ? (int)$input['min_payout_paise'] : $current['min_payout_paise'];
    $payoutsEnabled = isset($input['payouts_enabled']) ? (bool)$input['payouts_enabled'] : $current['payouts_enabled'];

    if ($commissionBps < 0 || $commissionBps > 6000) {
        throw new ReferralException('Commission rate must be between 0% and 60% (0-6000 bps).', 400, 'invalid_bps');
    }
    if ($windowDays < 1 || $windowDays > 90) {
        throw new ReferralException('Attribution window must be 1-90 days.', 400, 'invalid_window');
    }
    if ($holdDays < 0 || $holdDays > 90) {
        throw new ReferralException('Hold duration must be 0-90 days.', 400, 'invalid_hold');
    }
    if ($intervalDays < 1 || $intervalDays > 30) {
        throw new ReferralException('Payout interval must be 1-30 days.', 400, 'invalid_interval');
    }
    $parsedAnchor = referralParseIstAnchor($anchorIst);
    if ($parsedAnchor === null) {
        throw new ReferralException('Payout anchor must be a valid Asia/Kolkata timestamp (YYYY-MM-DD HH:MM:SS).', 400, 'invalid_anchor');
    }
    if ($minPayoutPaise < 0 || $minPayoutPaise > 10000000) {
        throw new ReferralException('Invalid minimum payout amount.', 400, 'invalid_min_payout');
    }

    $nextVersion = $current['policy_version'] + 1;
    $windowSeconds = $windowDays * 86400;
    $nextDue = referralComputeNextDueAfterAnchor($anchorIst, $intervalDays, $ts);

    $pdo->beginTransaction();
    try {
        $pdo->prepare(
            'UPDATE referral_policy_config
             SET policy_version = ?, commission_bps = ?, attribution_window_seconds = ?,
                 hold_days = ?, payout_interval_days = ?, payout_anchor_ist = ?, next_payout_due_at = ?,
                 payout_cutoff_day = 0, payout_day_of_month = 0,
                 min_payout_paise = ?, payouts_enabled = ?, updated_by = ?, updated_at = ?
             WHERE id = 1'
        )->execute([
            $nextVersion,
            $commissionBps,
            $windowSeconds,
            $holdDays,
            $intervalDays,
            $anchorIst,
            $nextDue,
            $minPayoutPaise,
            $payoutsEnabled ? 1 : 0,
            $adminUserId,
            $ts,
        ]);

        $updated = referralGetPolicy($pdo);
        referralRecordHistory($pdo, 'policy', 'global', $nextVersion, $reason, $updated, $adminUserId, $ts);
        recordAdminAuditLog($pdo, $adminUserId, 'referral_policy_updated', 'referral_policy', 'global', [
            'version' => $nextVersion,
            'reason' => $reason,
            'commission_bps' => $commissionBps,
            'hold_days' => $holdDays,
            'payout_interval_days' => $intervalDays,
            'payout_anchor_ist' => $anchorIst,
            'min_payout_paise' => $minPayoutPaise,
            'payouts_enabled' => $payoutsEnabled,
        ]);
        $pdo->commit();
        return $updated;
    } catch (Throwable $e) {
        if ($pdo->inTransaction()) {
            $pdo->rollBack();
        }
        throw $e;
    }
}

function referralParseIstAnchor(string $anchorIst): ?int {
    $tz = new DateTimeZone('Asia/Kolkata');
    $clean = trim($anchorIst);
    if ($clean === '') {
        return null;
    }
    $dt = DateTimeImmutable::createFromFormat('!Y-m-d H:i:s', $clean, $tz);
    if ($dt === false) {
        $dt = DateTimeImmutable::createFromFormat('!Y-m-d H:i', $clean, $tz);
    }
    if ($dt === false) {
        return null;
    }
    return $dt->getTimestamp();
}

function referralComputeNextDueAfterAnchor(string $anchorIst, int $intervalDays, int $afterTs): int {
    $step = max(1, $intervalDays) * 86400;
    $anchorTs = referralParseIstAnchor($anchorIst) ?? referralParseIstAnchor(REFERRAL_DEFAULT_ANCHOR_IST) ?? $afterTs;
    if ($anchorTs > $afterTs) {
        return $anchorTs;
    }
    $elapsed = $afterTs - $anchorTs;
    $steps = intdiv($elapsed, $step) + 1;
    return $anchorTs + ($steps * $step);
}

function referralFormatIst(int $unixTs, string $format = 'd M Y, h:i A \I\S\T'): string {
    $tz = new DateTimeZone('Asia/Kolkata');
    return (new DateTimeImmutable('@' . $unixTs))->setTimezone($tz)->format($format);
}

function referralComputeNextPayoutInfo(array $policy, ?int $now = null): array {
    $ts = $now ?? time();
    $intervalDays = max(1, (int)($policy['payout_interval_days'] ?? REFERRAL_DEFAULT_INTERVAL_DAYS));
    $anchorIst = (string)($policy['payout_anchor_ist'] ?? REFERRAL_DEFAULT_ANCHOR_IST);
    $persistedDue = isset($policy['next_payout_due_at']) && $policy['next_payout_due_at'] !== null ? (int)$policy['next_payout_due_at'] : null;
    $dueTs = ($persistedDue !== null && $persistedDue > 0)
        ? $persistedDue
        : referralComputeNextDueAfterAnchor($anchorIst, $intervalDays, $ts);
    return [
        'timestamp' => $dueTs,
        'date' => referralFormatIst($dueTs, 'Y-m-d'),
        'label_ist' => referralFormatIst($dueTs),
        'timezone' => 'Asia/Kolkata',
        'interval_days' => $intervalDays,
        'anchor_ist' => $anchorIst,
        'overdue' => $dueTs <= $ts,
    ];
}

function referralComputeNextPayoutDate(array $policy, ?int $now = null): string {
    return referralComputeNextPayoutInfo($policy, $now)['date'];
}

/* ------------------------------------------------------------------ */
/*  Ops Queue Helper                                                  */
/* ------------------------------------------------------------------ */

function referralEnqueueOpsItem(
    PDO $pdo,
    string $queueType,
    string $dedupeKey,
    string $summary,
    array $meta = [],
    ?int $now = null
): void {
    $ts = $now ?? time();
    try {
        $chk = $pdo->prepare('SELECT id FROM referral_ops_queue WHERE dedupe_key = ? LIMIT 1');
        $chk->execute([$dedupeKey]);
        if ($chk->fetch(PDO::FETCH_ASSOC)) {
            return;
        }
        $pdo->prepare(
            "INSERT INTO referral_ops_queue
             (id, queue_type, dedupe_key, order_source, order_id, payment_id, partner_id, summary, details_json, status, created_at)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'open', ?)"
        )->execute([
            referralId('roq'),
            $queueType,
            mb_substr($dedupeKey, 0, 128),
            $meta['order_source'] ?? null,
            $meta['order_id'] ?? null,
            $meta['payment_id'] ?? null,
            $meta['partner_id'] ?? null,
            mb_substr($summary, 0, 255),
            !empty($meta['details']) ? json_encode($meta['details'], JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES) : null,
            $ts,
        ]);
    } catch (Throwable $e) {
        // Ignore duplicate race or logging failure — never block checkout
    }
}

/* ------------------------------------------------------------------ */
/*  Partner & Campaign Management                                     */
/* ------------------------------------------------------------------ */

function referralGetPartnerByUser(PDO $pdo, array $user): ?array {
    $userId = (string)($user['id'] ?? '');
    if ($userId === '') {
        return null;
    }
    $stmt = $pdo->prepare("SELECT * FROM referral_partners WHERE user_id = ? AND status <> 'invited' LIMIT 1");
    $stmt->execute([$userId]);
    $row = $stmt->fetch(PDO::FETCH_ASSOC);
    return $row ?: null;
}

function referralFindPendingInvite(PDO $pdo, array $user, ?string $inviteToken = null): ?array {
    $email = strtolower(trim((string)($user['email'] ?? '')));
    $cleanToken = is_string($inviteToken) ? trim($inviteToken) : '';

    if ($cleanToken !== '' && preg_match('/^[a-f0-9]{48,64}$/', $cleanToken) === 1) {
        $hash = hash('sha256', $cleanToken);
        $stmt = $pdo->prepare("SELECT * FROM referral_partners WHERE invite_token_hash = ? AND status = 'invited' LIMIT 1");
        $stmt->execute([$hash]);
        $row = $stmt->fetch(PDO::FETCH_ASSOC);
        if ($row) {
            return $row;
        }
    }

    if ($email !== '') {
        $stmt = $pdo->prepare("SELECT * FROM referral_partners WHERE LOWER(invite_email) = ? AND status = 'invited' LIMIT 1");
        $stmt->execute([$email]);
        $row = $stmt->fetch(PDO::FETCH_ASSOC);
        if ($row) {
            return $row;
        }
    }
    return null;
}

function referralIssuePartnerInvite(PDO $pdo, string $partnerId, ?int $now = null): array {
    $ts = $now ?? time();
    $rawToken = bin2hex(random_bytes(24)); // 48 hex chars
    $tokenHash = hash('sha256', $rawToken);
    $expiresAt = $ts + 7 * 86400;

    $pdo->prepare(
        'UPDATE referral_partners
         SET invite_token_hash = ?, invite_sent_at = ?, invite_expires_at = ?, updated_at = ?
         WHERE id = ?'
    )->execute([$tokenHash, $ts, $expiresAt, $ts, $partnerId]);

    return [
        'token' => $rawToken,
        'invite_url' => 'https://smoochpage.store/partner?invite=' . $rawToken,
        'sent_at' => $ts,
        'expires_at' => $expiresAt,
    ];
}

function referralSendPartnerInviteEmail(PDO $pdo, array $partnerDto, string $inviteUrl): array {
    $to = strtolower(trim((string)($partnerDto['invite_email'] ?? '')));
    if ($to === '' || !filter_var($to, FILTER_VALIDATE_EMAIL)) {
        return ['ok' => false, 'error' => 'No valid invite email address on partner'];
    }
    require_once __DIR__ . '/mailer.php';
    $name = htmlspecialchars((string)($partnerDto['display_name'] ?? 'Partner'), ENT_QUOTES, 'UTF-8');
    $handle = htmlspecialchars((string)($partnerDto['instagram_handle'] ?? ''), ENT_QUOTES, 'UTF-8');
    $bioUrl = htmlspecialchars((string)($partnerDto['bio_url'] ?? ''), ENT_QUOTES, 'UTF-8');
    $safeLink = htmlspecialchars($inviteUrl, ENT_QUOTES, 'UTF-8');
    $pct = (string)($partnerDto['commission_percent'] ?? 30);

    $html = "<div style=\"font-family:Poppins,Arial,sans-serif;max-width:560px;margin:0 auto;padding:24px;background:#fff;border:1px solid #f0dfe4;border-radius:14px;color:#1a0a0f\">"
        . "<h2 style=\"margin:0 0 8px;color:#9f1239\">You're invited to SmoochPage Partners</h2>"
        . "<p style=\"font-size:14px;line-height:1.5\">Hi {$name} (@{$handle}),</p>"
        . "<p style=\"font-size:14px;line-height:1.5\">You have been invited as an official SmoochPage Instagram Partner. Once you accept, your permanent bio link will be:</p>"
        . "<p style=\"font-family:monospace;font-size:13px;background:#fff5f7;padding:10px 12px;border-radius:8px;color:#7a1424\">{$bioUrl}</p>"
        . "<p style=\"font-size:14px;line-height:1.5\">You earn <strong>{$pct}% after payment gateway fees</strong>. Once Razorpay settles a payment, we include your available earnings in our every-two-days payout run. There’s no minimum payout.</p>"
        . "<p style=\"margin:22px 0\"><a href=\"{$safeLink}\" style=\"display:inline-block;background:#c8385a;color:#fff;text-decoration:none;font-weight:600;padding:12px 22px;border-radius:999px;font-size:14px\">Accept Invitation &amp; Open Portal</a></p>"
        . "<p style=\"font-size:12px;color:#6b555d\">Please sign in using <strong>" . htmlspecialchars($to, ENT_QUOTES, 'UTF-8') . "</strong> to accept. This invitation link expires in 7 days.</p>"
        . "</div>";
    $text = "Hi {$partnerDto['display_name']} (@{$partnerDto['instagram_handle']}),\n\n"
        . "You are invited to SmoochPage Instagram Partners ({$partnerDto['commission_percent']}% after payment gateway fees, paid every two days after settlement, no minimum payout).\n"
        . "Accept your invitation and open your portal: {$inviteUrl}\n"
        . "Sign in with {$to}. This link expires in 7 days.\n";

    try {
        return sendSmtpEmail($pdo, [
            'to' => $to,
            'subject' => 'You are invited to SmoochPage Instagram Partners',
            'html' => $html,
            'text' => $text,
            'template_type' => 'partner_invite',
        ]);
    } catch (Throwable $e) {
        logApiError('partner_invite_email_failed', $e, ['partner_id' => $partnerDto['id'] ?? '']);
        return ['ok' => false, 'error' => 'SMTP error while sending invite email'];
    }
}

function referralAcceptPartnerInvite(PDO $pdo, array $user, ?string $inviteToken = null, ?int $now = null): array {
    $ts = $now ?? time();
    $userId = (string)($user['id'] ?? '');
    $userEmail = strtolower(trim((string)($user['email'] ?? '')));
    if ($userId === '' || $userEmail === '') {
        throw new ReferralException('Please sign in with a verified email to accept.', 401, 'auth_required');
    }

    // Check if user is already linked to another active partner
    $ownChk = $pdo->prepare("SELECT id, status FROM referral_partners WHERE user_id = ? AND status <> 'invited' LIMIT 1");
    $ownChk->execute([$userId]);
    if ($ownChk->fetch(PDO::FETCH_ASSOC)) {
        throw new ReferralException('Your account is already linked to a partner profile.', 409, 'user_already_partner');
    }

    $invite = referralFindPendingInvite($pdo, $user, $inviteToken);
    if (!$invite) {
        throw new ReferralException('No pending invitation found for this link or email address.', 404, 'invite_not_found');
    }
    $invitedEmail = strtolower(trim((string)($invite['invite_email'] ?? '')));
    if ($invitedEmail !== '' && $invitedEmail !== $userEmail) {
        throw new ReferralException(
            "This invitation is for {$invitedEmail}. You are currently signed in as {$userEmail}. Please sign out and sign in with {$invitedEmail}.",
            403,
            'invite_email_mismatch'
        );
    }
    if (!empty($invite['invite_expires_at']) && $ts > (int)$invite['invite_expires_at']) {
        throw new ReferralException('This invitation link has expired. Ask SmoochPage admin to resend your invite.', 410, 'invite_expired');
    }

    $partnerId = (string)$invite['id'];
    $nextVersion = ((int)$invite['version']) + 1;
    $pdo->beginTransaction();
    try {
        $upd = $pdo->prepare(
            "UPDATE referral_partners
             SET user_id = ?, status = 'active', invite_accepted_at = ?, invite_token_hash = NULL, version = ?, updated_at = ?
             WHERE id = ? AND status = 'invited'"
        );
        $upd->execute([$userId, $ts, $nextVersion, $ts, $partnerId]);
        if ($upd->rowCount() === 0) {
            $pdo->rollBack();
            throw new ReferralException('Invitation was already accepted or revoked.', 409, 'invite_already_used');
        }
        $re = $pdo->prepare('SELECT * FROM referral_partners WHERE id = ? LIMIT 1');
        $re->execute([$partnerId]);
        $updated = $re->fetch(PDO::FETCH_ASSOC);
        referralRecordHistory($pdo, 'partner', $partnerId, $nextVersion, 'Partner accepted invitation', referralPublicPartnerDto($updated), $userId, $ts);
        $pdo->commit();
        return referralPublicPartnerDto($updated);
    } catch (Throwable $e) {
        if ($pdo->inTransaction()) {
            $pdo->rollBack();
        }
        throw $e;
    }
}

function referralPublicPartnerDto(array $row): array {
    return [
        'id' => (string)$row['id'],
        'user_id' => $row['user_id'],
        'invite_email' => (string)($row['invite_email'] ?? ''),
        'invite_sent_at' => isset($row['invite_sent_at']) && $row['invite_sent_at'] !== null ? (int)$row['invite_sent_at'] : null,
        'invite_expires_at' => isset($row['invite_expires_at']) && $row['invite_expires_at'] !== null ? (int)$row['invite_expires_at'] : null,
        'invite_accepted_at' => isset($row['invite_accepted_at']) && $row['invite_accepted_at'] !== null ? (int)$row['invite_accepted_at'] : null,
        'instagram_handle' => (string)$row['instagram_handle'],
        'display_name' => (string)$row['display_name'],
        'slug' => (string)$row['slug'],
        'bio_url' => 'https://smoochpage.store/r/' . (string)$row['slug'],
        'status' => (string)$row['status'],
        'commission_bps' => (int)$row['commission_bps'],
        'commission_percent' => round(((int)$row['commission_bps']) / 100, 2),
        'policy_version' => (int)$row['policy_version'],
        'payout_method' => (string)$row['payout_method'],
        'payout_label_masked' => (string)($row['payout_label_masked'] ?? ''),
        'default_destination' => '/',
        'bio_campaign_id' => $row['bio_campaign_id'],
        'version' => (int)$row['version'],
        'notes' => (string)($row['notes'] ?? ''),
        'created_at' => (int)$row['created_at'],
        'updated_at' => (int)$row['updated_at'],
    ];
}

function referralCreatePartner(PDO $pdo, string $adminUserId, array $input, ?int $now = null): array {
    $ts = $now ?? time();
    $handle = referralNormalizeHandle((string)($input['instagram_handle'] ?? ''));
    $displayName = mb_substr(trim((string)($input['display_name'] ?? '')), 0, 120);
    if ($displayName === '') {
        throw new ReferralException('Display name is required.', 400, 'invalid_name');
    }
    $slug = referralValidatePartnerSlug((string)($input['slug'] ?? referralNormalizeSlug($handle)));
    $inviteEmail = strtolower(trim((string)($input['invite_email'] ?? '')));
    if ($inviteEmail !== '' && !filter_var($inviteEmail, FILTER_VALIDATE_EMAIL)) {
        throw new ReferralException('Invalid partner email address.', 400, 'invalid_email');
    }
    $userId = trim((string)($input['user_id'] ?? ''));
    $defaultDest = referralValidateDestinationPath($pdo, (string)($input['default_destination'] ?? '/'));
    $policy = referralGetPolicy($pdo);
    // Keep invited partners in 'invited' status until they explicitly click their email link & accept!
    $status = ($inviteEmail !== '' && empty($input['skip_invite'])) ? 'invited' : ($userId !== '' ? 'active' : 'invited');
    if (!empty($input['status']) && in_array($input['status'], ['invited', 'active', 'paused'], true)) {
        $status = (string)$input['status'];
    }
    if ($status === 'invited') {
        $userId = ''; // Link user_id only when partner accepts the invite
    }
    if ($userId !== '') {
        $chkU = $pdo->prepare('SELECT id FROM referral_partners WHERE user_id = ? LIMIT 1');
        $chkU->execute([$userId]);
        if ($chkU->fetchColumn()) {
            throw new ReferralException('That user account is already linked to a partner.', 409, 'user_already_partner');
        }
    }
    $payoutMethod = in_array($input['payout_method'] ?? 'unspecified', ['upi', 'bank_transfer', 'unspecified'], true)
        ? (string)($input['payout_method'] ?? 'unspecified')
        : 'unspecified';
    $rawPayoutDetail = trim((string)($input['payout_detail'] ?? ''));
    $masked = $rawPayoutDetail !== '' ? referralMaskPayoutDetail($payoutMethod, $rawPayoutDetail) : '';
    $notes = mb_substr(trim((string)($input['notes'] ?? '')), 0, 500);

    $partnerId = referralId('ptr');
    $bioCampaignId = referralId('rcp');

    $pdo->beginTransaction();
    try {
        referralReserveSlug($pdo, 'partner', '', $slug, $partnerId, $ts);

        $pdo->prepare(
            'INSERT INTO referral_partners (
                id, user_id, invite_email, instagram_handle, display_name, slug, status,
                commission_bps, policy_version, payout_method, payout_label_masked, payout_details_enc,
                default_destination, bio_campaign_id, version, notes, created_by, created_at, updated_at
             ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?, ?, ?, ?)'
        )->execute([
            $partnerId,
            $userId !== '' ? $userId : null,
            $inviteEmail,
            $handle,
            $displayName,
            $slug,
            $status,
            $policy['commission_bps'],
            $policy['policy_version'],
            $payoutMethod,
            $masked,
            $rawPayoutDetail !== '' ? $rawPayoutDetail : null,
            $defaultDest,
            $bioCampaignId,
            $notes,
            $adminUserId,
            $ts,
            $ts,
        ]);

        // Create permanent Bio Link campaign (slug = '')
        $pdo->prepare(
            "INSERT INTO referral_campaigns (id, partner_id, slug, is_bio_link, name, channel, destination_path, status, created_at, updated_at)
             VALUES (?, ?, '', 1, 'Instagram Bio Link', 'bio', ?, 'active', ?, ?)"
        )->execute([$bioCampaignId, $partnerId, $defaultDest, $ts, $ts]);

        $stmt = $pdo->prepare('SELECT * FROM referral_partners WHERE id = ? LIMIT 1');
        $stmt->execute([$partnerId]);
        $row = $stmt->fetch(PDO::FETCH_ASSOC);

        referralRecordHistory($pdo, 'partner', $partnerId, 1, 'Partner created', referralPublicPartnerDto($row), $adminUserId, $ts);
        recordAdminAuditLog($pdo, $adminUserId, 'referral_partner_created', 'referral_partner', $partnerId, [
            'slug' => $slug,
            'instagram_handle' => $handle,
            'status' => $status,
            'commission_bps' => $policy['commission_bps'],
        ]);
        $pdo->commit();
        return referralPublicPartnerDto($row);
    } catch (Throwable $e) {
        if ($pdo->inTransaction()) {
            $pdo->rollBack();
        }
        throw $e;
    }
}

function referralUpdatePartnerAdmin(PDO $pdo, string $adminUserId, string $partnerId, array $input, ?int $now = null): array {
    $ts = $now ?? time();
    $reason = trim((string)($input['reason'] ?? ''));
    if (strlen($reason) < 3) {
        throw new ReferralException('A clear reason is required for partner updates.', 400, 'reason_required');
    }

    $pdo->beginTransaction();
    try {
        $stmt = $pdo->prepare('SELECT * FROM referral_partners WHERE id = ? LIMIT 1' . referralForUpdate($pdo));
        $stmt->execute([$partnerId]);
        $existing = $stmt->fetch(PDO::FETCH_ASSOC);
        if (!$existing) {
            throw new ReferralException('Partner not found.', 404, 'partner_not_found');
        }

        $status = (string)$existing['status'];
        if (isset($input['status'])) {
            $cand = (string)$input['status'];
            if (!in_array($cand, ['invited', 'active', 'paused', 'suspended'], true)) {
                throw new ReferralException('Invalid partner status.', 400, 'invalid_status');
            }
            $status = $cand;
        }
        $handle = isset($input['instagram_handle']) ? referralNormalizeHandle((string)$input['instagram_handle']) : (string)$existing['instagram_handle'];
        $displayName = isset($input['display_name']) ? mb_substr(trim((string)$input['display_name']), 0, 120) : (string)$existing['display_name'];
        if ($displayName === '') {
            throw new ReferralException('Display name cannot be empty.', 400, 'invalid_name');
        }
        $defaultDest = isset($input['default_destination'])
            ? referralValidateDestinationPath($pdo, (string)$input['default_destination'])
            : (string)$existing['default_destination'];
        $notes = isset($input['notes']) ? mb_substr(trim((string)$input['notes']), 0, 500) : (string)$existing['notes'];

        $payoutMethod = (string)$existing['payout_method'];
        $masked = (string)$existing['payout_label_masked'];
        $encDetail = $existing['payout_details_enc'];
        if (isset($input['payout_method']) && in_array($input['payout_method'], ['upi', 'bank_transfer', 'unspecified'], true)) {
            $payoutMethod = (string)$input['payout_method'];
        }
        if (isset($input['payout_detail']) && trim((string)$input['payout_detail']) !== '') {
            $rawDetail = trim((string)$input['payout_detail']);
            $encDetail = $rawDetail;
            $masked = referralMaskPayoutDetail($payoutMethod, $rawDetail);
        }

        $userId = $existing['user_id'];
        if (array_key_exists('invite_email', $input)) {
            $inviteEmail = strtolower(trim((string)$input['invite_email']));
            if ($inviteEmail !== '' && !filter_var($inviteEmail, FILTER_VALIDATE_EMAIL)) {
                throw new ReferralException('Invalid email address.', 400, 'invalid_email');
            }
        } else {
            $inviteEmail = (string)$existing['invite_email'];
        }
        if (!empty($input['user_id'])) {
            $candUid = trim((string)$input['user_id']);
            $chk = $pdo->prepare('SELECT id FROM referral_partners WHERE user_id = ? AND id <> ? LIMIT 1');
            $chk->execute([$candUid, $partnerId]);
            if ($chk->fetchColumn()) {
                throw new ReferralException('That user is already linked to another partner.', 409, 'user_already_partner');
            }
            $userId = $candUid;
        }

        $nextVersion = ((int)$existing['version']) + 1;
        $pdo->prepare(
            'UPDATE referral_partners
             SET user_id = ?, invite_email = ?, instagram_handle = ?, display_name = ?,
                 status = ?, payout_method = ?, payout_label_masked = ?, payout_details_enc = ?,
                 default_destination = ?, version = ?, notes = ?, updated_at = ?
             WHERE id = ?'
        )->execute([
            $userId,
            $inviteEmail,
            $handle,
            $displayName,
            $status,
            $payoutMethod,
            $masked,
            $encDetail,
            $defaultDest,
            $nextVersion,
            $notes,
            $ts,
            $partnerId,
        ]);

        // Keep bio link campaign destination synced if default changed
        if (!empty($existing['bio_campaign_id']) && isset($input['default_destination'])) {
            $pdo->prepare('UPDATE referral_campaigns SET destination_path = ?, updated_at = ? WHERE id = ? AND partner_id = ?')
                ->execute([$defaultDest, $ts, (string)$existing['bio_campaign_id'], $partnerId]);
        }

        $re = $pdo->prepare('SELECT * FROM referral_partners WHERE id = ? LIMIT 1');
        $re->execute([$partnerId]);
        $updated = $re->fetch(PDO::FETCH_ASSOC);

        referralRecordHistory($pdo, 'partner', $partnerId, $nextVersion, $reason, referralPublicPartnerDto($updated), $adminUserId, $ts);
        recordAdminAuditLog($pdo, $adminUserId, 'referral_partner_updated', 'referral_partner', $partnerId, [
            'version' => $nextVersion,
            'status' => $status,
            'reason' => $reason,
        ]);
        $pdo->commit();
        return referralPublicPartnerDto($updated);
    } catch (Throwable $e) {
        if ($pdo->inTransaction()) {
            $pdo->rollBack();
        }
        throw $e;
    }
}

function referralCreateCampaign(PDO $pdo, array $partner, array $input, ?int $now = null): array {
    $ts = $now ?? time();
    $partnerId = (string)$partner['id'];
    $partnerSlug = (string)$partner['slug'];
    $name = mb_substr(trim((string)($input['name'] ?? '')), 0, 120);
    if (strlen($name) < 2) {
        throw new ReferralException('Campaign name is required.', 400, 'invalid_campaign_name');
    }
    $rawSlug = trim((string)($input['slug'] ?? ''));
    $slug = referralValidateCampaignSlug($rawSlug !== '' ? referralNormalizeSlug($rawSlug) : referralNormalizeSlug($name));
    $channel = in_array($input['channel'] ?? 'reel', ['reel', 'story', 'dm', 'other'], true)
        ? (string)($input['channel'] ?? 'reel')
        : 'reel';
    $destination = referralValidateDestinationPath($pdo, (string)($input['destination_path'] ?? ''));

    $campaignId = referralId('rcp');
    $pdo->beginTransaction();
    try {
        referralReserveSlug($pdo, 'campaign', $partnerId, $slug, $campaignId, $ts);
        $pdo->prepare(
            "INSERT INTO referral_campaigns (id, partner_id, slug, is_bio_link, name, channel, destination_path, status, created_at, updated_at)
             VALUES (?, ?, ?, 0, ?, ?, ?, 'active', ?, ?)"
        )->execute([$campaignId, $partnerId, $slug, $name, $channel, $destination, $ts, $ts]);
        $pdo->commit();
    } catch (Throwable $e) {
        if ($pdo->inTransaction()) {
            $pdo->rollBack();
        }
        throw $e;
    }

    return [
        'id' => $campaignId,
        'partner_id' => $partnerId,
        'slug' => $slug,
        'url' => 'https://smoochpage.store/r/' . $partnerSlug . '/' . $slug,
        'is_bio_link' => false,
        'name' => $name,
        'channel' => $channel,
        'destination_path' => $destination,
        'status' => 'active',
        'created_at' => $ts,
        'updated_at' => $ts,
        'archived_at' => null,
    ];
}

function referralUpdateCampaign(PDO $pdo, array $partner, string $campaignId, array $input, ?int $now = null): array {
    $ts = $now ?? time();
    $partnerId = (string)$partner['id'];
    $partnerSlug = (string)$partner['slug'];

    $stmt = $pdo->prepare('SELECT * FROM referral_campaigns WHERE id = ? AND partner_id = ? LIMIT 1');
    $stmt->execute([$campaignId, $partnerId]);
    $row = $stmt->fetch(PDO::FETCH_ASSOC);
    if (!$row) {
        throw new ReferralException('Campaign not found.', 404, 'campaign_not_found');
    }

    $name = isset($input['name']) ? mb_substr(trim((string)$input['name']), 0, 120) : (string)$row['name'];
    if (strlen($name) < 2) {
        throw new ReferralException('Campaign name is required.', 400, 'invalid_campaign_name');
    }
    $destination = isset($input['destination_path'])
        ? referralValidateDestinationPath($pdo, (string)$input['destination_path'])
        : (string)$row['destination_path'];
    if ((int)$row['is_bio_link'] === 1 && isset($input['destination_path']) && $destination !== '/') {
        throw new ReferralException('The permanent bio link opens the homepage.', 400, 'bio_destination_fixed');
    }
    $status = (string)$row['status'];
    $archivedAt = $row['archived_at'];
    if (isset($input['status'])) {
        $cand = (string)$input['status'];
        if (!in_array($cand, ['active', 'paused', 'archived'], true)) {
            throw new ReferralException('Invalid campaign status.', 400, 'invalid_status');
        }
        if ((int)$row['is_bio_link'] === 1 && $cand === 'archived') {
            throw new ReferralException('The permanent bio link cannot be archived (you may pause it instead).', 400, 'bio_cannot_archive');
        }
        $status = $cand;
        $archivedAt = $cand === 'archived' ? ($archivedAt ?? $ts) : null;
    }

    $pdo->prepare(
        'UPDATE referral_campaigns SET name = ?, destination_path = ?, status = ?, archived_at = ?, updated_at = ?
         WHERE id = ? AND partner_id = ?'
    )->execute([$name, $destination, $status, $archivedAt, $ts, $campaignId, $partnerId]);

    $url = (string)$row['slug'] === ''
        ? 'https://smoochpage.store/r/' . $partnerSlug
        : 'https://smoochpage.store/r/' . $partnerSlug . '/' . (string)$row['slug'];

    return [
        'id' => (string)$row['id'],
        'partner_id' => $partnerId,
        'slug' => (string)$row['slug'],
        'url' => $url,
        'is_bio_link' => (bool)$row['is_bio_link'],
        'name' => $name,
        'channel' => (string)$row['channel'],
        'destination_path' => $destination,
        'status' => $status,
        'created_at' => (int)$row['created_at'],
        'updated_at' => $ts,
        'archived_at' => $archivedAt !== null ? (int)$archivedAt : null,
    ];
}

/* ------------------------------------------------------------------ */
/*  Click Handling & Fixed 30-Day First-Click Attribution             */
/* ------------------------------------------------------------------ */

/**
 * Handles an incoming `/r/{partner}` or `/r/{partner}/{campaign}` hit.
 * Never throws outward to break a customer's shopping experience; returns destination path.
 */
function referralHandleRedirectClick(PDO $pdo, array $ctx): array {
    $now = isset($ctx['now']) ? (int)$ctx['now'] : time();
    $partnerSlug = strtolower(trim((string)($ctx['partner_slug'] ?? '')));
    $campaignSlug = strtolower(trim((string)($ctx['campaign_slug'] ?? '')));
    $method = (string)($ctx['method'] ?? 'GET');
    $userAgent = (string)($ctx['user_agent'] ?? '');
    $headers = is_array($ctx['headers'] ?? null) ? $ctx['headers'] : [];
    $ip = (string)($ctx['ip'] ?? '');
    $visitorToken = $ctx['visitor_token'] ?? null; // null if caller wants us to generate one
    $hasIncomingCookie = !empty($ctx['has_incoming_cookie']);
    $cookiesAllowed = array_key_exists('cookies_allowed', $ctx) ? (bool)$ctx['cookies_allowed'] : true;
    $authenticatedUserId = isset($ctx['authenticated_user_id']) && is_string($ctx['authenticated_user_id']) && $ctx['authenticated_user_id'] !== ''
        ? $ctx['authenticated_user_id']
        : null;
    $cfg = is_array($ctx['cfg'] ?? null) ? $ctx['cfg'] : loadAppConfig();

    $fallbackDest = '/';
    if (!referralTablesExist($pdo) || $partnerSlug === '' || preg_match('/^[a-z0-9-]+$/', $partnerSlug) !== 1) {
        return ['ok' => false, 'found' => false, 'destination' => $fallbackDest, 'set_cookie_token' => null, 'outcome' => 'not_found'];
    }

    $pStmt = $pdo->prepare('SELECT * FROM referral_partners WHERE slug = ? LIMIT 1');
    $pStmt->execute([$partnerSlug]);
    $partner = $pStmt->fetch(PDO::FETCH_ASSOC);
    if (!$partner) {
        return ['ok' => false, 'found' => false, 'destination' => $fallbackDest, 'set_cookie_token' => null, 'outcome' => 'not_found'];
    }

    $partnerId = (string)$partner['id'];
    $partnerStatus = (string)$partner['status'];
    // The permanent bio link always opens the homepage, including links created before this change.
    $defaultDest = $campaignSlug === '' ? '/' : (string)($partner['default_destination'] ?: $fallbackDest);

    $campaign = null;
    if ($campaignSlug === '') {
        $cStmt = $pdo->prepare("SELECT * FROM referral_campaigns WHERE partner_id = ? AND is_bio_link = 1 LIMIT 1");
        $cStmt->execute([$partnerId]);
        $campaign = $cStmt->fetch(PDO::FETCH_ASSOC) ?: null;
    } else {
        $cStmt = $pdo->prepare('SELECT * FROM referral_campaigns WHERE partner_id = ? AND slug = ? LIMIT 1');
        $cStmt->execute([$partnerId, $campaignSlug]);
        $campaign = $cStmt->fetch(PDO::FETCH_ASSOC) ?: null;
    }

    if (!$campaign) {
        // Still give the visitor a sensible shopping experience at the partner's default destination
        return ['ok' => true, 'found' => true, 'destination' => $defaultDest, 'set_cookie_token' => null, 'outcome' => 'campaign_not_found'];
    }

    $campaignId = (string)$campaign['id'];
    $campaignStatus = (string)$campaign['status'];
    $destination = $campaignSlug === '' ? '/' : (string)($campaign['destination_path'] ?: $defaultDest);
    // Double-check destination safety even on read
    if ($destination === '' || $destination[0] !== '/' || str_starts_with($destination, '//') || str_starts_with($destination, '/r/')) {
        $destination = '/';
    }

    $isBot = referralIsBotOrPreviewRequest($method, $userAgent, $headers);
    $trackingEnabled = referralTrackingEnabled($cfg);
    $isQualified = !$isBot;
    $isEligibleBase = $isQualified && $trackingEnabled && $partnerStatus === 'active' && $campaignStatus === 'active';
    $isSelf = $authenticatedUserId !== null && !empty($partner['user_id']) && (string)$partner['user_id'] === $authenticatedUserId;

    $setCookieToken = null;
    $effectiveToken = null;
    if (!$isBot && $cookiesAllowed) {
        if (is_string($visitorToken) && preg_match('/^[a-f0-9]{64}$/', $visitorToken) === 1) {
            $effectiveToken = $visitorToken;
        } else {
            $effectiveToken = referralGenerateVisitorToken();
            $setCookieToken = $effectiveToken;
        }
    }
    $visitorHash = $effectiveToken !== null ? referralHashToken($effectiveToken) : null;

    $outcome = 'existing_window';
    $clickId = referralId('rck');

    if ($isBot) {
        $outcome = 'ineligible_bot';
    } elseif (!$trackingEnabled) {
        $outcome = 'ineligible_flag_off';
    } elseif ($partnerStatus !== 'active' || $campaignStatus !== 'active') {
        $outcome = 'ineligible_paused';
    } elseif ($isSelf) {
        $outcome = 'ineligible_self';
    } elseif ($visitorHash === null) {
        $outcome = 'cookie_missing';
    }

    $isEligibleForAttribution = $isEligibleBase && !$isSelf && $visitorHash !== null;

    $policy = referralGetPolicy($pdo);
    $windowSeconds = max(60, (int)$policy['attribution_window_seconds']);

    // Record click row (even for bots/paused so raw vs qualified vs attributed is exact!)
    $pdo->prepare(
        'INSERT INTO referral_clicks (
            id, partner_id, campaign_id, visitor_hash, user_id, ip_prefix_hash, ua_hash,
            is_bot, is_qualified, is_eligible_for_attribution, campaign_status_at_click,
            partner_status_at_click, destination_path, attribution_outcome, created_at
         ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)'
    )->execute([
        $clickId,
        $partnerId,
        $campaignId,
        $visitorHash,
        $authenticatedUserId,
        referralHashIpPrefix($ip),
        referralHashUa($userAgent),
        $isBot ? 1 : 0,
        $isQualified ? 1 : 0,
        $isEligibleForAttribution ? 1 : 0,
        $campaignStatus,
        $partnerStatus,
        $destination,
        $outcome,
        $now,
    ]);

    if (!$isEligibleForAttribution) {
        return [
            'ok' => true,
            'found' => true,
            'click_id' => $clickId,
            'destination' => $destination,
            'set_cookie_token' => $hasIncomingCookie ? null : $setCookieToken,
            'cookie_expires_at' => $now + $windowSeconds,
            'outcome' => $outcome,
            'is_bot' => $isBot,
            'is_qualified' => $isQualified,
        ];
    }

    // Attempt atomic 30-day first-click claim!
    // If an authenticated user is clicking, claim BOTH user subject (authoritative) and visitor subject.
    $wonVisitor = referralAttemptFirstClickClaim(
        $pdo,
        'visitor',
        $visitorHash,
        $partnerId,
        $campaignId,
        $clickId,
        $now,
        $windowSeconds,
        (int)$partner['commission_bps'],
        (int)$partner['policy_version'],
        $authenticatedUserId
    );
    $won = $wonVisitor['won'];
    if ($authenticatedUserId !== null) {
        $wonUser = referralAttemptFirstClickClaim(
            $pdo,
            'user',
            $authenticatedUserId,
            $partnerId,
            $campaignId,
            $clickId,
            $now,
            $windowSeconds,
            (int)$partner['commission_bps'],
            (int)$partner['policy_version'],
            null
        );
        $won = $wonUser['won'];
    }

    $finalOutcome = $won ? 'won' : 'existing_window';
    $pdo->prepare('UPDATE referral_clicks SET attribution_outcome = ? WHERE id = ?')->execute([$finalOutcome, $clickId]);

    return [
        'ok' => true,
        'found' => true,
        'click_id' => $clickId,
        'partner_id' => $partnerId,
        'campaign_id' => $campaignId,
        'destination' => $destination,
        'set_cookie_token' => $setCookieToken,
        'cookie_expires_at' => $now + $windowSeconds,
        'outcome' => $finalOutcome,
        'won' => $won,
        'is_bot' => false,
        'is_qualified' => true,
    ];
}

/**
 * Atomic first-click winner claim with exact boundary (`$now < $expiresAt`).
 * Handles concurrent first-click races deterministically using unique constraint `(subject_type, subject_key)`.
 */
function referralAttemptFirstClickClaim(
    PDO $pdo,
    string $subjectType,
    string $subjectKey,
    string $partnerId,
    string $campaignId,
    string $clickId,
    int $now,
    int $windowSeconds,
    int $commissionBps,
    int $policyVersion,
    ?string $boundUserId
): array {
    $expiresAt = $now + $windowSeconds;
    $forUpdate = referralForUpdate($pdo);

    $startedTx = !$pdo->inTransaction();
    if ($startedTx) {
        $pdo->beginTransaction();
    }
    try {
        $chk = $pdo->prepare("SELECT * FROM referral_attributions WHERE subject_type = ? AND subject_key = ? LIMIT 1{$forUpdate}");
        $chk->execute([$subjectType, $subjectKey]);
        $existing = $chk->fetch(PDO::FETCH_ASSOC);

        if (!$existing) {
            try {
                $pdo->prepare(
                    'INSERT INTO referral_attributions (
                        id, subject_type, subject_key, partner_id, campaign_id, first_click_id,
                        first_click_at, expires_at, window_seconds, commission_bps, policy_version,
                        bound_user_id, updated_at
                     ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)'
                )->execute([
                    referralId('rat'),
                    $subjectType,
                    $subjectKey,
                    $partnerId,
                    $campaignId,
                    $clickId,
                    $now,
                    $expiresAt,
                    $windowSeconds,
                    $commissionBps,
                    $policyVersion,
                    $boundUserId,
                    $now,
                ]);
                if ($startedTx) {
                    $pdo->commit();
                }
                return ['won' => true, 'partner_id' => $partnerId, 'campaign_id' => $campaignId, 'expires_at' => $expiresAt];
            } catch (Throwable $e) {
                if (!referralIsDuplicateError($e)) {
                    throw $e;
                }
                // Lost concurrent insert race — re-read winner
                $chk->execute([$subjectType, $subjectKey]);
                $existing = $chk->fetch(PDO::FETCH_ASSOC);
            }
        }

        if ($existing && $now < (int)$existing['expires_at']) {
            // Active window! Do NOT restart, extend, or steal partner OR campaign.
            // Deterministic tie-breaker if two clicks share exact same timestamp:
            if ((int)$existing['first_click_at'] === $now && strcmp($clickId, (string)$existing['first_click_id']) < 0) {
                $pdo->prepare(
                    'UPDATE referral_attributions
                     SET partner_id = ?, campaign_id = ?, first_click_id = ?, commission_bps = ?, policy_version = ?, updated_at = ?
                     WHERE id = ? AND first_click_at = ? AND first_click_id > ?'
                )->execute([$partnerId, $campaignId, $clickId, $commissionBps, $policyVersion, $now, $existing['id'], $now, $clickId]);
            }
            if ($startedTx) {
                $pdo->commit();
            }
            return [
                'won' => false,
                'partner_id' => (string)$existing['partner_id'],
                'campaign_id' => (string)$existing['campaign_id'],
                'expires_at' => (int)$existing['expires_at'],
            ];
        }

        // Window has EXPIRED ($now >= expires_at): atomically claim new window
        if ($existing) {
            $upd = $pdo->prepare(
                'UPDATE referral_attributions
                 SET partner_id = ?, campaign_id = ?, first_click_id = ?, first_click_at = ?,
                     expires_at = ?, window_seconds = ?, commission_bps = ?, policy_version = ?,
                     bound_user_id = ?, updated_at = ?
                 WHERE id = ? AND expires_at <= ?'
            );
            $upd->execute([
                $partnerId,
                $campaignId,
                $clickId,
                $now,
                $expiresAt,
                $windowSeconds,
                $commissionBps,
                $policyVersion,
                $boundUserId,
                $now,
                $existing['id'],
                $now,
            ]);
            if ($startedTx) {
                $pdo->commit();
            }
            return [
                'won' => $upd->rowCount() > 0,
                'partner_id' => $partnerId,
                'campaign_id' => $campaignId,
                'expires_at' => $expiresAt,
            ];
        }

        if ($startedTx) {
            $pdo->commit();
        }
        return ['won' => false];
    } catch (Throwable $e) {
        if ($startedTx && $pdo->inTransaction()) {
            $pdo->rollBack();
        }
        throw $e;
    }
}

/**
 * Reconciles guest visitor cookie claim and authenticated user account claim on sign-in.
 * Rule: earliest valid (non-expired) first click wins; tie-breaker = lexicographically smallest first_click_id.
 * Shared-device protection: a visitor claim already bound to a different user_id is NEVER leaked!
 */
function referralReconcileGuestToUser(PDO $pdo, string $userId, ?string $visitorToken, ?int $now = null): ?array {
    $ts = $now ?? time();
    if ($userId === '' || !referralTablesExist($pdo)) {
        return null;
    }
    $forUpdate = referralForUpdate($pdo);

    $pdo->beginTransaction();
    try {
        $uStmt = $pdo->prepare("SELECT * FROM referral_attributions WHERE subject_type = 'user' AND subject_key = ? LIMIT 1{$forUpdate}");
        $uStmt->execute([$userId]);
        $userClaim = $uStmt->fetch(PDO::FETCH_ASSOC) ?: null;
        $userValid = $userClaim !== null && $ts < (int)$userClaim['expires_at'];

        $visitorClaim = null;
        $visitorHash = null;
        if (is_string($visitorToken) && preg_match('/^[a-f0-9]{64}$/', $visitorToken) === 1) {
            $visitorHash = referralHashToken($visitorToken);
            $vStmt = $pdo->prepare("SELECT * FROM referral_attributions WHERE subject_type = 'visitor' AND subject_key = ? LIMIT 1{$forUpdate}");
            $vStmt->execute([$visitorHash]);
            $row = $vStmt->fetch(PDO::FETCH_ASSOC) ?: null;
            if ($row && $ts < (int)$row['expires_at']) {
                // Prevent cross-account leakage on shared devices!
                $bound = trim((string)($row['bound_user_id'] ?? ''));
                if ($bound === '' || $bound === $userId) {
                    $visitorClaim = $row;
                }
            }
        }

        if ($visitorClaim === null && !$userValid) {
            $pdo->commit();
            return null;
        }

        $winner = null;
        if ($userValid && $visitorClaim === null) {
            $winner = $userClaim;
        } elseif (!$userValid && $visitorClaim !== null) {
            $winner = $visitorClaim;
        } else {
            // Both valid: earliest first_click_at wins; tie-breaker = lexicographically smaller first_click_id
            $ut = (int)$userClaim['first_click_at'];
            $vt = (int)$visitorClaim['first_click_at'];
            if ($vt < $ut || ($vt === $ut && strcmp((string)$visitorClaim['first_click_id'], (string)$userClaim['first_click_id']) < 0)) {
                $winner = $visitorClaim;
            } else {
                $winner = $userClaim;
            }
        }

        // Persist winner on subject_type='user'
        if ($winner === $visitorClaim) {
            if ($userClaim) {
                $pdo->prepare(
                    'UPDATE referral_attributions
                     SET partner_id = ?, campaign_id = ?, first_click_id = ?, first_click_at = ?,
                         expires_at = ?, window_seconds = ?, commission_bps = ?, policy_version = ?,
                         merged_from_visitor_hash = ?, updated_at = ?
                     WHERE id = ?'
                )->execute([
                    $winner['partner_id'],
                    $winner['campaign_id'],
                    $winner['first_click_id'],
                    (int)$winner['first_click_at'],
                    (int)$winner['expires_at'],
                    (int)$winner['window_seconds'],
                    (int)$winner['commission_bps'],
                    (int)$winner['policy_version'],
                    $visitorHash,
                    $ts,
                    $userClaim['id'],
                ]);
            } else {
                $pdo->prepare(
                    'INSERT INTO referral_attributions (
                        id, subject_type, subject_key, partner_id, campaign_id, first_click_id,
                        first_click_at, expires_at, window_seconds, commission_bps, policy_version,
                        bound_user_id, merged_from_visitor_hash, updated_at
                     ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, NULL, ?, ?)'
                )->execute([
                    referralId('rat'),
                    'user',
                    $userId,
                    $winner['partner_id'],
                    $winner['campaign_id'],
                    $winner['first_click_id'],
                    (int)$winner['first_click_at'],
                    (int)$winner['expires_at'],
                    (int)$winner['window_seconds'],
                    (int)$winner['commission_bps'],
                    (int)$winner['policy_version'],
                    $visitorHash,
                    $ts,
                ]);
            }
        }

        // Bind visitor claim to this user so another account on the same device can NEVER inherit it!
        if ($visitorClaim !== null && empty($visitorClaim['bound_user_id'])) {
            $pdo->prepare('UPDATE referral_attributions SET bound_user_id = ?, updated_at = ? WHERE id = ? AND bound_user_id IS NULL')
                ->execute([$userId, $ts, $visitorClaim['id']]);
        }

        $pdo->commit();
        return [
            'partner_id' => (string)$winner['partner_id'],
            'campaign_id' => (string)$winner['campaign_id'],
            'first_click_at' => (int)$winner['first_click_at'],
            'expires_at' => (int)$winner['expires_at'],
        ];
    } catch (Throwable $e) {
        if ($pdo->inTransaction()) {
            $pdo->rollBack();
        }
        throw $e;
    }
}

/**
 * Returns active attribution claim for checkout order snapshot (checks user claim first, then unbound visitor claim).
 */
function referralGetActiveClaimForCheckout(PDO $pdo, string $userId, ?string $visitorToken, int $now): ?array {
    $uStmt = $pdo->prepare("SELECT * FROM referral_attributions WHERE subject_type = 'user' AND subject_key = ? LIMIT 1");
    $uStmt->execute([$userId]);
    $userClaim = $uStmt->fetch(PDO::FETCH_ASSOC) ?: null;
    $userValid = $userClaim !== null && $now < (int)$userClaim['expires_at'];

    $visitorClaim = null;
    if (is_string($visitorToken) && preg_match('/^[a-f0-9]{64}$/', $visitorToken) === 1) {
        $vHash = referralHashToken($visitorToken);
        $vStmt = $pdo->prepare("SELECT * FROM referral_attributions WHERE subject_type = 'visitor' AND subject_key = ? LIMIT 1");
        $vStmt->execute([$vHash]);
        $row = $vStmt->fetch(PDO::FETCH_ASSOC) ?: null;
        if ($row && $now < (int)$row['expires_at']) {
            $bound = trim((string)($row['bound_user_id'] ?? ''));
            if ($bound === '' || $bound === $userId) {
                $visitorClaim = $row;
            }
        }
    }

    if ($userValid && $visitorClaim !== null) {
        $ut = (int)$userClaim['first_click_at'];
        $vt = (int)$visitorClaim['first_click_at'];
        if ($vt < $ut || ($vt === $ut && strcmp((string)$visitorClaim['first_click_id'], (string)$userClaim['first_click_id']) < 0)) {
            return $visitorClaim;
        }
        return $userClaim;
    }
    return $userValid ? $userClaim : $visitorClaim;
}

/* ------------------------------------------------------------------ */
/*  Order Snapshot, Capture, Fee Reconciliation, Refunds & Disputes   */
/* ------------------------------------------------------------------ */

/**
 * Captures an immutable attribution snapshot at order creation time.
 * Safe to call inside checkout: returns null if tracking off or no active eligible window.
 */
function referralSnapshotOrderAttribution(PDO $pdo, array $params): ?array {
    $cfg = is_array($params['cfg'] ?? null) ? $params['cfg'] : loadAppConfig();
    if (!referralTablesExist($pdo) || !referralTrackingEnabled($cfg)) {
        return null;
    }
    $now = isset($params['now']) ? (int)$params['now'] : time();
    $orderSource = (string)($params['order_source'] ?? 'template');
    if (!in_array($orderSource, ['template', 'bouquet'], true)) {
        return null;
    }
    $orderId = trim((string)($params['order_id'] ?? ''));
    $userId = trim((string)($params['user_id'] ?? ''));
    $orderType = trim((string)($params['order_type'] ?? ''));
    $productSlug = isset($params['product_slug']) ? trim((string)$params['product_slug']) : null;
    $amountPaise = (int)($params['amount_paise'] ?? 0);
    $visitorToken = $params['visitor_token'] ?? null;
    $isTestOrder = array_key_exists('is_test_order', $params) ? (bool)$params['is_test_order'] : referralIsTestEnvironment($cfg);

    if ($orderId === '' || $userId === '') {
        return null;
    }

    // Check existing snapshot (idempotency — never overwrite an existing order snapshot!)
    $chk = $pdo->prepare('SELECT * FROM referral_order_attributions WHERE order_source = ? AND order_id = ? LIMIT 1');
    $chk->execute([$orderSource, $orderId]);
    $existing = $chk->fetch(PDO::FETCH_ASSOC);
    if ($existing) {
        return $existing;
    }

    $claim = referralGetActiveClaimForCheckout($pdo, $userId, is_string($visitorToken) ? $visitorToken : null, $now);
    if (!$claim) {
        return null; // Unattributed or window expired!
    }

    $partnerId = (string)$claim['partner_id'];
    $campaignId = (string)$claim['campaign_id'];
    $pStmt = $pdo->prepare('SELECT id, user_id, status FROM referral_partners WHERE id = ? LIMIT 1');
    $pStmt->execute([$partnerId]);
    $partner = $pStmt->fetch(PDO::FETCH_ASSOC);
    if (!$partner) {
        return null;
    }

    // Determine eligibility (launch policy: paid one-time template & bouquet purchases only!)
    $isEligible = true;
    $ineligibleReason = null;
    $flaggedReason = null;

    $allowedOrderType = ($orderSource === 'bouquet') || ($orderSource === 'template' && $orderType === 'template');
    if (!$allowedOrderType) {
        $isEligible = false;
        $ineligibleReason = 'ineligible_product';
    } elseif ($amountPaise <= 0) {
        $isEligible = false;
        $ineligibleReason = 'free_order';
    } elseif (!empty($partner['user_id']) && (string)$partner['user_id'] === $userId) {
        $isEligible = false;
        $ineligibleReason = 'self_referral';
        $flaggedReason = 'self_referral';
    } elseif ($isTestOrder) {
        // Test orders are tracked separately (is_test_order=1) and excluded from real payout balances
        $isEligible = true;
    }

    try {
        $pdo->prepare(
            "INSERT INTO referral_order_attributions (
                order_source, order_id, user_id, partner_id, campaign_id,
                first_click_id, first_click_at, window_expires_at, order_created_at,
                product_type, product_slug, order_type, is_test_order, is_eligible, ineligible_reason,
                commission_bps, policy_version, gross_order_paise, captured_paise, refunded_paise,
                gateway_fee_paise, gateway_tax_paise, fee_credit_paise, fee_status,
                order_status, recognized_commission_paise, flagged_reason, updated_at
             ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, 0, NULL, NULL, 0, ?, 'created', 0, ?, ?)"
        )->execute([
            $orderSource,
            $orderId,
            $userId,
            $partnerId,
            $campaignId,
            (string)$claim['first_click_id'],
            (int)$claim['first_click_at'],
            (int)$claim['expires_at'],
            $now,
            $orderSource,
            $productSlug !== '' ? $productSlug : null,
            $orderType !== '' ? $orderType : $orderSource,
            $isTestOrder ? 1 : 0,
            $isEligible ? 1 : 0,
            $ineligibleReason,
            (int)$claim['commission_bps'],
            (int)$claim['policy_version'],
            $amountPaise,
            $isEligible ? 'awaiting_reconciliation' : 'not_applicable',
            $flaggedReason,
            $now,
        ]);
    } catch (Throwable $e) {
        if (!referralIsDuplicateError($e)) {
            throw $e;
        }
    }

    if ($flaggedReason === 'self_referral') {
        referralEnqueueOpsItem(
            $pdo,
            'suspicious_referral',
            "self_ref:{$orderSource}:{$orderId}",
            "Self-referral blocked on {$orderSource} order {$orderId}",
            ['order_source' => $orderSource, 'order_id' => $orderId, 'partner_id' => $partnerId],
            $now
        );
    }

    $chk->execute([$orderSource, $orderId]);
    return $chk->fetch(PDO::FETCH_ASSOC) ?: null;
}

/**
 * Records verified payment capture for an attributed order.
 * Safe across duplicate/out-of-order verify + webhook calls.
 * IMPORTANT: Never treats missing gateway fee as 0!
 * Razorpay's `fee` ALREADY includes `tax` — pass `fee` directly as `gateway_fee_paise`.
 */
function referralRecordOrderCaptured(PDO $pdo, array $params): array {
    if (!referralTablesExist($pdo)) {
        return ['tracked' => false];
    }
    $now = isset($params['now']) ? (int)$params['now'] : time();
    $orderSource = (string)($params['order_source'] ?? 'template');
    $orderId = trim((string)($params['order_id'] ?? ''));
    $paymentId = trim((string)($params['payment_id'] ?? ''));
    $capturedPaise = isset($params['captured_paise']) ? (int)$params['captured_paise'] : 0;
    $gatewayFeePaise = array_key_exists('gateway_fee_paise', $params) && is_int($params['gateway_fee_paise']) && $params['gateway_fee_paise'] >= 0
        ? $params['gateway_fee_paise']
        : null;
    $gatewayTaxPaise = array_key_exists('gateway_tax_paise', $params) && is_int($params['gateway_tax_paise']) && $params['gateway_tax_paise'] >= 0
        ? $params['gateway_tax_paise']
        : null;
    $feeSource = isset($params['fee_source']) && is_string($params['fee_source']) && $params['fee_source'] !== ''
        ? $params['fee_source']
        : ($gatewayFeePaise !== null ? 'razorpay_webhook' : null);
    $settlementId = isset($params['settlement_id']) && is_string($params['settlement_id']) && $params['settlement_id'] !== ''
        ? $params['settlement_id']
        : null;

    $forUpdate = referralForUpdate($pdo);
    $pdo->beginTransaction();
    try {
        $stmt = $pdo->prepare("SELECT * FROM referral_order_attributions WHERE order_source = ? AND order_id = ? LIMIT 1{$forUpdate}");
        $stmt->execute([$orderSource, $orderId]);
        $roa = $stmt->fetch(PDO::FETCH_ASSOC);

        if (!$roa) {
            $pdo->commit();
            return ['tracked' => false]; // Order was not attributed at creation (historical/direct/expired)
        }

        $effectiveCaptured = $capturedPaise > 0 ? $capturedPaise : (int)$roa['gross_order_paise'];
        $paidAt = $roa['paid_at'] !== null ? (int)$roa['paid_at'] : $now;
        $policy = referralGetPolicy($pdo);
        $holdUntil = $roa['hold_until'] !== null ? (int)$roa['hold_until'] : ($paidAt + max(0, (int)$policy['hold_days']) * 86400);

        $newOrderStatus = in_array((string)$roa['order_status'], ['partially_refunded', 'refunded', 'disputed'], true)
            ? (string)$roa['order_status']
            : 'paid';

        $pdo->prepare(
            'UPDATE referral_order_attributions
             SET captured_paise = CASE WHEN captured_paise > 0 THEN captured_paise ELSE ? END,
                 payment_id = COALESCE(NULLIF(?, \'\'), payment_id),
                 settlement_id = COALESCE(NULLIF(?, \'\'), settlement_id),
                 order_status = ?,
                 paid_at = COALESCE(paid_at, ?),
                 hold_until = COALESCE(hold_until, ?),
                 updated_at = ?
             WHERE order_source = ? AND order_id = ?'
        )->execute([$effectiveCaptured, $paymentId, $settlementId ?? '', $newOrderStatus, $paidAt, $holdUntil, $now, $orderSource, $orderId]);

        if ((int)$roa['is_eligible'] !== 1) {
            $pdo->commit();
            return ['tracked' => true, 'eligible' => false, 'reason' => (string)$roa['ineligible_reason']];
        }

        // If gateway fee is NOT yet reconciled:
        if ($gatewayFeePaise !== null && (string)$roa['fee_status'] !== 'reconciled') {
            $pdo->commit();
            return referralReconcileOrderFeeInternal(
                $pdo,
                $orderSource,
                $orderId,
                $gatewayFeePaise,
                $gatewayTaxPaise,
                $feeSource ?? 'razorpay_webhook',
                $settlementId,
                null,
                'Verified gateway fee received on payment capture',
                $now
            );
        }

        // Fee missing — NEVER assume zero fee! Store clearly labeled estimate only and queue for reconciliation.
        if ((string)$roa['fee_status'] === 'awaiting_reconciliation') {
            $estimatedPaise = referralComputeCommissionPaise($effectiveCaptured, (int)$roa['commission_bps']);
            $pdo->prepare(
                'UPDATE referral_order_attributions SET estimated_commission_paise = ?, updated_at = ?
                 WHERE order_source = ? AND order_id = ?'
            )->execute([$estimatedPaise, $now, $orderSource, $orderId]);

            referralEnqueueOpsItem(
                $pdo,
                'missing_fee',
                "missing_fee:{$orderSource}:{$orderId}",
                "Awaiting actual Razorpay fee for {$orderSource} order {$orderId}",
                ['order_source' => $orderSource, 'order_id' => $orderId, 'payment_id' => $paymentId, 'partner_id' => (string)$roa['partner_id']],
                $now
            );
        }

        $pdo->commit();
        return ['tracked' => true, 'eligible' => true, 'fee_status' => (string)$roa['fee_status']];
    } catch (Throwable $e) {
        if ($pdo->inTransaction()) {
            $pdo->rollBack();
        }
        throw $e;
    }
}

function referralRecordOrderFailed(PDO $pdo, string $orderSource, string $orderId, string $status = 'failed', ?int $now = null): void {
    if (!referralTablesExist($pdo)) {
        return;
    }
    $st = $status === 'cancelled' ? 'cancelled' : 'failed';
    $pdo->prepare(
        "UPDATE referral_order_attributions
         SET order_status = ?, updated_at = ?
         WHERE order_source = ? AND order_id = ? AND order_status = 'created'"
    )->execute([$st, $now ?? time(), $orderSource, $orderId]);
}

/**
 * Reconciles the actual gateway fee (tax-inclusive!) for an attributed order and posts the exact
 * commission earning (or delta adjustment if re-reconciled with a required admin reason).
 */
function referralReconcileOrderFee(
    PDO $pdo,
    string $orderSource,
    string $orderId,
    int $gatewayFeePaise,
    ?int $gatewayTaxPaise,
    string $feeSource,
    ?string $settlementId,
    ?string $adminUserId,
    string $reason,
    ?int $now = null
): array {
    if ($gatewayFeePaise < 0) {
        throw new ReferralException('Gateway fee cannot be negative.', 400, 'invalid_fee');
    }
    if ($gatewayTaxPaise !== null && $gatewayTaxPaise < 0) {
        throw new ReferralException('Gateway tax cannot be negative.', 400, 'invalid_tax');
    }
    if ($gatewayTaxPaise !== null && $gatewayTaxPaise > $gatewayFeePaise) {
        throw new ReferralException('Gateway tax is included inside gateway fee and cannot exceed total fee.', 400, 'tax_exceeds_fee');
    }
    if ($adminUserId !== null && strlen(trim($reason)) < 3) {
        throw new ReferralException('A clear reason is required for manual fee reconciliation.', 400, 'reason_required');
    }
    return referralReconcileOrderFeeInternal(
        $pdo,
        $orderSource,
        $orderId,
        $gatewayFeePaise,
        $gatewayTaxPaise,
        $feeSource,
        $settlementId,
        $adminUserId,
        $reason,
        $now ?? time()
    );
}

function referralReconcileOrderFeeInternal(
    PDO $pdo,
    string $orderSource,
    string $orderId,
    int $gatewayFeePaise,
    ?int $gatewayTaxPaise,
    string $feeSource,
    ?string $settlementId,
    ?string $adminUserId,
    string $reason,
    int $now
): array {
    $forUpdate = referralForUpdate($pdo);
    $pdo->beginTransaction();
    try {
        $stmt = $pdo->prepare("SELECT * FROM referral_order_attributions WHERE order_source = ? AND order_id = ? LIMIT 1{$forUpdate}");
        $stmt->execute([$orderSource, $orderId]);
        $roa = $stmt->fetch(PDO::FETCH_ASSOC);
        if (!$roa) {
            throw new ReferralException('Attributed order not found.', 404, 'order_not_found');
        }
        if ((int)$roa['is_eligible'] !== 1) {
            throw new ReferralException('Order is ineligible for commission.', 400, 'order_ineligible');
        }
        if ((int)$roa['captured_paise'] <= 0 || $roa['paid_at'] === null) {
            throw new ReferralException('Order must be captured before reconciling commission fee.', 400, 'order_not_paid');
        }

        $calc = referralComputeNetOrderCommission(
            (int)$roa['captured_paise'],
            (int)$roa['refunded_paise'],
            $gatewayFeePaise,
            (int)$roa['fee_credit_paise'],
            (int)$roa['commission_bps']
        );
        $targetPaise = (int)$calc['commission_paise'];
        $currentRecognized = (int)$roa['recognized_commission_paise'];
        $delta = $targetPaise - $currentRecognized;
        $wasAwaiting = (string)$roa['fee_status'] !== 'reconciled';
        $holdUntil = (int)($roa['hold_until'] ?? $now);
        $isDisputed = (string)$roa['dispute_status'] === 'open';
        $isTest = (int)$roa['is_test_order'] === 1;
        $policy = referralGetPolicy($pdo);

        // Determine initial status of earning / adjustment:
        // SETTLEMENT IS THE PAYOUT GATE. ZERO extra hold after confirmed settlement & fee!
        $isSettled = ((string)($roa['settlement_status'] ?? 'unsettled') === 'settled') && !empty($roa['settled_at']);
        if ($isDisputed) {
            $entryStatus = 'held_dispute';
        } elseif ($delta < 0) {
            // Negative clawback/corrections become immediately available for the next statement deduction
            $entryStatus = 'available';
        } elseif ($isSettled && ($holdUntil <= $now || (int)($policy['hold_days'] ?? 0) === 0)) {
            $entryStatus = 'available';
        } elseif ($isSettled) {
            $entryStatus = 'pending_hold';
        } else {
            $entryStatus = 'awaiting_settlement';
        }

        $pdo->prepare(
            "UPDATE referral_order_attributions
             SET gateway_fee_paise = ?,
                 gateway_tax_paise = ?,
                 fee_status = 'reconciled',
                 fee_source = ?,
                 settlement_id = COALESCE(NULLIF(?, ''), settlement_id),
                 estimated_commission_paise = NULL,
                 recognized_commission_paise = ?,
                 updated_at = ?
             WHERE order_source = ? AND order_id = ?"
        )->execute([
            $gatewayFeePaise,
            $gatewayTaxPaise,
            $feeSource,
            $settlementId ?? '',
            $targetPaise,
            $now,
            $orderSource,
            $orderId,
        ]);

        if ($wasAwaiting) {
            $idem = "earn:{$orderSource}:{$orderId}";
            $entryType = 'earning';
            $entryAmount = $targetPaise;
        } elseif ($delta !== 0) {
            $idem = "fee_adj:{$orderSource}:{$orderId}:" . hash('sha256', "{$gatewayFeePaise}|{$gatewayTaxPaise}|{$now}|{$delta}");
            $entryType = 'fee_reconciliation';
            $entryAmount = $delta;
        } else {
            $idem = null;
            $entryType = null;
            $entryAmount = 0;
        }

        if ($idem !== null && ($wasAwaiting || $entryAmount !== 0)) {
            try {
                $pdo->prepare(
                    'INSERT INTO referral_commission_ledger (
                        id, idempotency_key, partner_id, campaign_id, order_source, order_id,
                        entry_type, amount_paise, is_estimate, is_test, status, available_at,
                        reference_id, reason, calc_snapshot_json, created_by, created_at
                     ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 0, ?, ?, ?, ?, ?, ?, ?, ?)'
                )->execute([
                    referralId('rcl'),
                    $idem,
                    (string)$roa['partner_id'],
                    (string)$roa['campaign_id'],
                    $orderSource,
                    $orderId,
                    $entryType,
                    $entryAmount,
                    $isTest ? 1 : 0,
                    $entryStatus,
                    $holdUntil,
                    (string)($roa['payment_id'] ?? ''),
                    mb_substr(trim($reason) !== '' ? trim($reason) : 'Gateway fee reconciled', 0, 255),
                    json_encode([
                        'captured_paise' => (int)$roa['captured_paise'],
                        'refunded_paise' => (int)$roa['refunded_paise'],
                        'gateway_fee_paise' => $gatewayFeePaise,
                        'gateway_tax_paise_included' => $gatewayTaxPaise,
                        'fee_credit_paise' => (int)$roa['fee_credit_paise'],
                        'commission_bps' => (int)$roa['commission_bps'],
                        'policy_version' => (int)$roa['policy_version'],
                        'target_commission_paise' => $targetPaise,
                        'delta_paise' => $delta,
                        'rounding' => 'HALF_UP',
                    ], JSON_UNESCAPED_SLASHES),
                    $adminUserId,
                    $now,
                ]);
            } catch (Throwable $e) {
                if (!referralIsDuplicateError($e)) {
                    throw $e;
                }
            }
        }

        // Resolve missing_fee ops item
        $pdo->prepare(
            "UPDATE referral_ops_queue SET status = 'resolved', resolved_by = ?, resolution_note = ?, resolved_at = ?
             WHERE dedupe_key = ? AND status = 'open'"
        )->execute([$adminUserId ?? 'system', "Fee reconciled: {$gatewayFeePaise} paise ({$feeSource})", $now, "missing_fee:{$orderSource}:{$orderId}"]);

        if ($adminUserId !== null) {
            recordAdminAuditLog($pdo, $adminUserId, 'referral_fee_reconciled', 'referral_order', "{$orderSource}:{$orderId}", [
                'gateway_fee_paise' => $gatewayFeePaise,
                'gateway_tax_paise' => $gatewayTaxPaise,
                'target_commission_paise' => $targetPaise,
                'delta_paise' => $delta,
                'reason' => $reason,
            ]);
        }

        $pdo->commit();
        return [
            'ok' => true,
            'order_source' => $orderSource,
            'order_id' => $orderId,
            'gateway_fee_paise' => $gatewayFeePaise,
            'gateway_tax_paise' => $gatewayTaxPaise,
            'commission_paise' => $targetPaise,
            'delta_paise' => $delta,
            'fee_status' => 'reconciled',
            'entry_status' => $entryStatus,
        ];
    } catch (Throwable $e) {
        if ($pdo->inTransaction()) {
            $pdo->rollBack();
        }
        throw $e;
    }
}

/* ------------------------------------------------------------------ */
/*  Razorpay Settlement Gate & Reconciliation                         */
/* ------------------------------------------------------------------ */

/**
 * Confirms Razorpay settlement for an attributed order using exact payment_id / compound ID.
 * Once BOTH settlement AND actual gateway fee are confirmed (and no open dispute),
 * commission becomes `available` IMMEDIATELY with ZERO extra hold period!
 */
function referralConfirmOrderSettlement(PDO $pdo, array $params): array {
    if (!referralTablesExist($pdo)) {
        return ['ok' => false, 'status' => 'not_initialized'];
    }
    $now = isset($params['now']) ? (int)$params['now'] : time();
    $paymentId = trim((string)($params['payment_id'] ?? ''));
    $orderSource = trim((string)($params['order_source'] ?? ''));
    $orderId = trim((string)($params['order_id'] ?? ''));
    $settlementId = trim((string)($params['settlement_id'] ?? ''));
    $settlementUtr = isset($params['settlement_utr']) ? trim((string)$params['settlement_utr']) : null;
    $settledAt = isset($params['settled_at']) ? (int)$params['settled_at'] : 0;
    $source = trim((string)($params['source'] ?? 'admin_settlement_report'));
    $adminUserId = isset($params['admin_user_id']) && $params['admin_user_id'] !== '' ? (string)$params['admin_user_id'] : null;
    $note = mb_substr(trim((string)($params['note'] ?? '')), 0, 255);

    // Optional actual fee data directly from settlement report/API.
    // On Razorpay's `/v1/settlements/recon/combined`, `credit = amount - fee - tax`.
    // When `credit_paise` is supplied and valid, total gateway deduction = `amount - credit`.
    // Never subtract GST twice!
    $creditPaise = array_key_exists('credit_paise', $params) && is_int($params['credit_paise']) && $params['credit_paise'] >= 0
        ? $params['credit_paise']
        : null;
    $amountPaise = array_key_exists('amount_paise', $params) && is_int($params['amount_paise']) && $params['amount_paise'] >= 0
        ? $params['amount_paise']
        : null;
    $rawFeePaise = array_key_exists('fee_paise', $params) && is_int($params['fee_paise']) && $params['fee_paise'] >= 0
        ? $params['fee_paise']
        : null;
    $rawTaxPaise = array_key_exists('tax_paise', $params) && is_int($params['tax_paise']) && $params['tax_paise'] >= 0
        ? $params['tax_paise']
        : null;
    $feeIncludesTax = array_key_exists('fee_includes_tax', $params) ? (bool)$params['fee_includes_tax'] : true;

    if ($settlementId === '') {
        throw new ReferralException('Settlement ID or reconciliation reference is required.', 400, 'settlement_id_required');
    }
    if ($settledAt <= 0) {
        throw new ReferralException('Confirmed settlement timestamp is required. Do not infer settlement from order date.', 400, 'settled_at_required');
    }
    if ($adminUserId !== null && strlen($note) < 3) {
        throw new ReferralException('A clear reason/reference note is required for manual settlement confirmation.', 400, 'reason_required');
    }
    if ($paymentId === '' && ($orderSource === '' || $orderId === '')) {
        throw new ReferralException('Exact payment_id (or compound order_source + order_id) is required. Never match by amount alone.', 400, 'identifier_required');
    }

    $totalFeePaise = null;
    if ($creditPaise !== null && $amountPaise !== null && $creditPaise <= $amountPaise) {
        $totalFeePaise = $amountPaise - $creditPaise;
    } elseif ($rawFeePaise !== null) {
        $totalFeePaise = $feeIncludesTax ? $rawFeePaise : ($rawFeePaise + ($rawTaxPaise ?? 0));
    }

    // Resolve attributed order by exact compound ID or exact payment_id
    if ($orderSource === '' || $orderId === '') {
        $find = $pdo->prepare('SELECT order_source, order_id FROM referral_order_attributions WHERE payment_id = ? LIMIT 1');
        $find->execute([$paymentId]);
        $found = $find->fetch(PDO::FETCH_ASSOC);
        if (!$found) {
            try {
                $pdo->prepare(
                    "INSERT INTO referral_settlement_events (
                        id, order_source, order_id, payment_id, settlement_id, settlement_utr, settled_at,
                        amount_paise, credit_paise, fee_paise, tax_paise, source, match_status, note, created_by, created_at
                     ) VALUES (?, NULL, NULL, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'unmatched', ?, ?, ?)"
                )->execute([
                    referralId('rse'), $paymentId, $settlementId, $settlementUtr ?: null, $settledAt,
                    $amountPaise ?? 0, $creditPaise, $totalFeePaise ?? 0, $rawTaxPaise, $source, $note ?: 'No attributed order matched payment_id', $adminUserId, $now,
                ]);
            } catch (Throwable $e) {
                if (!referralIsDuplicateError($e)) {
                    throw $e;
                }
            }
            referralEnqueueOpsItem(
                $pdo,
                'unmatched_payment',
                "unmatched_setl:{$paymentId}:{$settlementId}",
                "Settlement {$settlementId} payment {$paymentId} did not match any attributed order",
                ['payment_id' => $paymentId, 'details' => ['settlement_id' => $settlementId, 'settled_at' => $settledAt]],
                $now
            );
            return ['ok' => true, 'matched' => false, 'status' => 'unmatched'];
        }
        $orderSource = (string)$found['order_source'];
        $orderId = (string)$found['order_id'];
    }

    $forUpdate = referralForUpdate($pdo);
    $pdo->beginTransaction();
    try {
        $stmt = $pdo->prepare("SELECT * FROM referral_order_attributions WHERE order_source = ? AND order_id = ? LIMIT 1{$forUpdate}");
        $stmt->execute([$orderSource, $orderId]);
        $roa = $stmt->fetch(PDO::FETCH_ASSOC);
        if (!$roa) {
            $pdo->rollBack();
            throw new ReferralException('Attributed order not found.', 404, 'order_not_found');
        }
        $effectivePaymentId = $paymentId !== '' ? $paymentId : (string)($roa['payment_id'] ?? '');
        if ($effectivePaymentId === '') {
            $pdo->rollBack();
            throw new ReferralException('Order has no captured payment_id to reconcile settlement against.', 400, 'missing_payment_id');
        }

        // Duplicate settlement event guard
        $isDup = false;
        try {
            $pdo->prepare(
                "INSERT INTO referral_settlement_events (
                    id, order_source, order_id, payment_id, settlement_id, settlement_utr, settled_at,
                    amount_paise, credit_paise, fee_paise, tax_paise, source, match_status, note, created_by, created_at
                 ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'matched', ?, ?, ?)"
            )->execute([
                referralId('rse'), $orderSource, $orderId, $effectivePaymentId, $settlementId, $settlementUtr ?: null, $settledAt,
                $amountPaise ?? (int)$roa['captured_paise'], $creditPaise, $totalFeePaise ?? (int)($roa['gateway_fee_paise'] ?? 0), $rawTaxPaise, $source, $note ?: null, $adminUserId, $now,
            ]);
        } catch (Throwable $e) {
            if (!referralIsDuplicateError($e)) {
                throw $e;
            }
            $isDup = true;
        }

        if ($isDup && (string)$roa['settlement_status'] === 'settled' && ($totalFeePaise === null || (string)$roa['fee_status'] === 'reconciled')) {
            $pdo->commit();
            return ['ok' => true, 'matched' => true, 'duplicate' => true, 'order_source' => $orderSource, 'order_id' => $orderId];
        }

        // Record confirmed settlement on the order
        $pdo->prepare(
            "UPDATE referral_order_attributions
             SET settlement_status = 'settled',
                 settlement_id = ?,
                 settlement_utr = COALESCE(NULLIF(?, ''), settlement_utr),
                 settled_at = ?,
                 settlement_source = ?,
                 settlement_note = COALESCE(NULLIF(?, ''), settlement_note),
                 payment_id = COALESCE(NULLIF(?, ''), payment_id),
                 updated_at = ?
             WHERE order_source = ? AND order_id = ?"
        )->execute([
            $settlementId,
            $settlementUtr ?? '',
            $settledAt,
            $source,
            $note,
            $effectivePaymentId,
            $now,
            $orderSource,
            $orderId,
        ]);

        // Resolve any awaiting_settlement ops item
        $pdo->prepare(
            "UPDATE referral_ops_queue SET status = 'resolved', resolved_by = ?, resolution_note = ?, resolved_at = ?
             WHERE dedupe_key = ? AND status = 'open'"
        )->execute([$adminUserId ?? 'system', "Settled: {$settlementId}", $now, "awaiting_setl:{$orderSource}:{$orderId}"]);

        // If fee was ALREADY reconciled and no open dispute, promote `awaiting_settlement` / `pending_hold` -> `available` IMMEDIATELY (zero extra hold!)
        $promoted = 0;
        if ((string)$roa['fee_status'] === 'reconciled' && (string)$roa['dispute_status'] !== 'open') {
            $pr = $pdo->prepare(
                "UPDATE referral_commission_ledger
                 SET status = 'available', available_at = ?
                 WHERE order_source = ? AND order_id = ?
                   AND status IN ('awaiting_settlement', 'pending_hold')
                   AND is_estimate = 0"
            );
            $pr->execute([$settledAt, $orderSource, $orderId]);
            $promoted = $pr->rowCount();
        }

        if ($adminUserId !== null) {
            recordAdminAuditLog($pdo, $adminUserId, 'referral_settlement_confirmed', 'referral_order', "{$orderSource}:{$orderId}", [
                'payment_id' => $effectivePaymentId,
                'settlement_id' => $settlementId,
                'settlement_utr' => $settlementUtr,
                'settled_at' => $settledAt,
                'source' => $source,
                'note' => $note,
            ]);
        }

        $pdo->commit();
    } catch (Throwable $e) {
        if ($pdo->inTransaction()) {
            $pdo->rollBack();
        }
        throw $e;
    }

    // If actual fee arrived with the settlement report and wasn't reconciled yet, reconcile now!
    // Because settlement_status is now 'settled', referralReconcileOrderFeeInternal marks it `available` immediately!
    if ($totalFeePaise !== null && (string)$roa['fee_status'] !== 'reconciled' && (int)$roa['is_eligible'] === 1 && (int)$roa['captured_paise'] > 0) {
        $feeRes = referralReconcileOrderFeeInternal(
            $pdo,
            $orderSource,
            $orderId,
            $totalFeePaise,
            $rawTaxPaise,
            $source,
            $settlementId,
            $adminUserId,
            $note !== '' ? $note : "Actual fee from settlement {$settlementId}",
            $now
        );
        return [
            'ok' => true,
            'matched' => true,
            'duplicate' => $isDup,
            'order_source' => $orderSource,
            'order_id' => $orderId,
            'settlement_status' => 'settled',
            'fee_status' => 'reconciled',
            'commission_paise' => $feeRes['commission_paise'],
            'entry_status' => $feeRes['entry_status'],
        ];
    }

    $fresh = $pdo->prepare('SELECT fee_status, settlement_status, recognized_commission_paise FROM referral_order_attributions WHERE order_source = ? AND order_id = ? LIMIT 1');
    $fresh->execute([$orderSource, $orderId]);
    $fr = $fresh->fetch(PDO::FETCH_ASSOC) ?: [];

    return [
        'ok' => true,
        'matched' => true,
        'duplicate' => $isDup,
        'order_source' => $orderSource,
        'order_id' => $orderId,
        'settlement_status' => (string)($fr['settlement_status'] ?? 'settled'),
        'fee_status' => (string)($fr['fee_status'] ?? 'awaiting_reconciliation'),
        'recognized_commission_paise' => (int)($fr['recognized_commission_paise'] ?? 0),
        'promoted_entries' => $promoted,
    ];
}

/**
 * Bulk imports rows from Razorpay `/v1/settlements/recon/combined` or an uploaded settlement CSV/JSON.
 * Matches strictly by exact `payment_id` (entity_id). Never infers settlement from date or amount alone.
 */
function referralImportSettlementReportRows(PDO $pdo, array $rows, string $source, ?string $adminUserId, string $note = '', ?int $now = null): array {
    $ts = $now ?? time();
    $summary = ['total' => 0, 'matched' => 0, 'unmatched' => 0, 'duplicates' => 0, 'skipped_non_payment' => 0, 'errors' => 0];
    foreach ($rows as $row) {
        if (!is_array($row)) {
            continue;
        }
        $summary['total']++;
        $type = strtolower(trim((string)($row['type'] ?? 'payment')));
        if ($type !== '' && $type !== 'payment') {
            $summary['skipped_non_payment']++;
            continue;
        }
        $paymentId = trim((string)($row['entity_id'] ?? $row['payment_id'] ?? ''));
        $settlementId = trim((string)($row['settlement_id'] ?? ''));
        $settledRaw = $row['settled_at'] ?? null;
        $settledAt = is_int($settledRaw) ? $settledRaw : (is_numeric($settledRaw) ? (int)$settledRaw : (is_string($settledRaw) && $settledRaw !== '' ? (int)strtotime($settledRaw) : 0));
        if ($paymentId === '' || $settlementId === '' || $settledAt <= 0) {
            $summary['errors']++;
            continue;
        }
        // In Razorpay's settlement recon report, `settled` must explicitly be true when present
        if (array_key_exists('settled', $row) && !$row['settled']) {
            $summary['errors']++;
            continue;
        }
        $amountPaise = isset($row['amount']) && is_numeric($row['amount']) ? (int)$row['amount'] : null;
        $creditPaise = isset($row['credit']) && is_numeric($row['credit']) ? (int)$row['credit'] : null;
        $feePaise = isset($row['fee']) && is_numeric($row['fee']) ? (int)$row['fee'] : null;
        $taxPaise = isset($row['tax']) && is_numeric($row['tax']) ? (int)$row['tax'] : null;
        $utr = isset($row['settlement_utr']) ? trim((string)$row['settlement_utr']) : null;
        try {
            $res = referralConfirmOrderSettlement($pdo, [
                'payment_id' => $paymentId,
                'settlement_id' => $settlementId,
                'settlement_utr' => $utr,
                'settled_at' => $settledAt,
                'amount_paise' => $amountPaise,
                'credit_paise' => $creditPaise,
                'fee_paise' => $feePaise,
                'tax_paise' => $taxPaise,
                'fee_includes_tax' => false, // Razorpay recon API `fee` excludes GST (`credit = amount - fee - tax`)
                'source' => $source,
                'admin_user_id' => $adminUserId,
                'note' => $note !== '' ? $note : "Imported from {$source} ({$settlementId})",
                'now' => $ts,
            ]);
            if (!empty($res['duplicate'])) {
                $summary['duplicates']++;
            } elseif (!empty($res['matched'])) {
                $summary['matched']++;
            } else {
                $summary['unmatched']++;
            }
        } catch (Throwable $e) {
            $summary['errors']++;
        }
    }
    return $summary;
}

/**
 * Calls official Razorpay Settlements Recon API (`GET /v1/settlements/recon/combined`).
 */
function referralFetchRazorpaySettlementRecon(array $cfg, int $year, int $month, ?int $day = null): array {
    $keyId = trim((string)($cfg['razorpay_key_id'] ?? ''));
    $keySecret = trim((string)($cfg['razorpay_key_secret'] ?? ''));
    if ($keyId === '' || $keySecret === '') {
        return ['ok' => false, 'error' => 'razorpay_not_configured', 'items' => []];
    }
    $qs = http_build_query(array_filter([
        'year' => $year,
        'month' => $month,
        'day' => $day,
    ], static fn($v): bool => $v !== null));
    $ch = curl_init("https://api.razorpay.com/v1/settlements/recon/combined?{$qs}");
    curl_setopt_array($ch, [
        CURLOPT_RETURNTRANSFER => true,
        CURLOPT_TIMEOUT => 15,
        CURLOPT_CONNECTTIMEOUT => 5,
        CURLOPT_USERPWD => $keyId . ':' . $keySecret,
    ]);
    $resp = curl_exec($ch);
    $code = (int)curl_getinfo($ch, CURLINFO_HTTP_CODE);
    curl_close($ch);
    if (!is_string($resp) || $code !== 200) {
        return ['ok' => false, 'http' => $code, 'error' => 'razorpay_recon_unavailable', 'items' => []];
    }
    $decoded = json_decode($resp, true);
    $items = is_array($decoded['items'] ?? null) ? $decoded['items'] : [];
    return ['ok' => true, 'http' => 200, 'items' => $items];
}

function referralComputeOrderBatchBlockReason(array $order): ?string {
    if ((int)($order['is_eligible'] ?? 0) !== 1) {
        return 'Ineligible: ' . (string)($order['ineligible_reason'] ?: 'excluded_product');
    }
    if ((int)($order['is_test_order'] ?? 0) === 1) {
        return 'Test order (excluded from live payout batches)';
    }
    if (empty($order['paid_at'])) {
        return 'Payment not captured yet';
    }
    if ((string)($order['dispute_status'] ?? 'none') === 'open') {
        return 'Open dispute exception';
    }
    if ((string)($order['order_status'] ?? '') === 'refunded') {
        return 'Fully refunded';
    }
    $missingFee = (string)($order['fee_status'] ?? 'awaiting_reconciliation') !== 'reconciled';
    $unsettled = (string)($order['settlement_status'] ?? 'unsettled') !== 'settled';
    if ($missingFee && $unsettled) {
        return 'Awaiting Razorpay settlement and actual fee reconciliation';
    }
    if ($unsettled) {
        return 'Awaiting Razorpay settlement confirmation';
    }
    if ($missingFee) {
        return 'Settled, awaiting actual Razorpay fee reconciliation';
    }
    return null; // Eligible for next payout batch!
}

/**
 * Applies a confirmed refund (partial, multiple, or full) idempotently.
 * Always keeps remaining commission >= 0.
 * Paid batches are NEVER modified — post-payout adjustments post as `available` negative ledger entries!
 */
function referralRecordRefund(PDO $pdo, array $params): array {
    if (!referralTablesExist($pdo)) {
        return ['tracked' => false];
    }
    $now = isset($params['now']) ? (int)$params['now'] : time();
    $orderSource = (string)($params['order_source'] ?? 'template');
    $orderId = trim((string)($params['order_id'] ?? ''));
    $paymentId = trim((string)($params['payment_id'] ?? ''));
    $refundId = trim((string)($params['refund_id'] ?? ''));
    $refundAmountPaise = max(0, (int)($params['refund_amount_paise'] ?? 0));
    $feeCreditPaise = max(0, (int)($params['fee_credit_paise'] ?? 0));
    $currency = strtoupper(trim((string)($params['currency'] ?? 'INR')));

    // Locate by compound ID or payment_id
    if ($orderId === '' && $paymentId !== '') {
        $find = $pdo->prepare('SELECT order_source, order_id FROM referral_order_attributions WHERE payment_id = ? LIMIT 1');
        $find->execute([$paymentId]);
        $found = $find->fetch(PDO::FETCH_ASSOC);
        if (!$found) {
            referralEnqueueOpsItem(
                $pdo,
                'unmatched_refund',
                "unmatched_refund:{$refundId}:{$paymentId}",
                "Unmatched refund {$refundId} for payment {$paymentId}",
                ['payment_id' => $paymentId, 'details' => ['refund_id' => $refundId, 'amount_paise' => $refundAmountPaise]],
                $now
            );
            return ['tracked' => false, 'unmatched' => true];
        }
        $orderSource = (string)$found['order_source'];
        $orderId = (string)$found['order_id'];
    }

    if ($refundId === '') {
        $refundId = 'rf_anon_' . substr(hash('sha256', "{$orderSource}|{$orderId}|{$refundAmountPaise}|{$now}"), 0, 16);
    }

    $forUpdate = referralForUpdate($pdo);
    $pdo->beginTransaction();
    try {
        $stmt = $pdo->prepare("SELECT * FROM referral_order_attributions WHERE order_source = ? AND order_id = ? LIMIT 1{$forUpdate}");
        $stmt->execute([$orderSource, $orderId]);
        $roa = $stmt->fetch(PDO::FETCH_ASSOC);
        if (!$roa) {
            $pdo->commit();
            return ['tracked' => false];
        }

        // Idempotency guard via referral_refund_events
        try {
            $pdo->prepare(
                "INSERT INTO referral_refund_events (id, order_source, order_id, event_kind, external_event_id, payment_id, amount_paise, fee_credit_paise, currency, created_at)
                 VALUES (?, ?, ?, 'refund', ?, ?, ?, ?, ?, ?)"
            )->execute([
                referralId('rfe'),
                $orderSource,
                $orderId,
                $refundId,
                $paymentId !== '' ? $paymentId : ($roa['payment_id'] ?? null),
                $refundAmountPaise,
                $feeCreditPaise,
                $currency,
                $now,
            ]);
        } catch (Throwable $e) {
            if (referralIsDuplicateError($e)) {
                referralEnqueueOpsItem(
                    $pdo,
                    'duplicate_notification',
                    "dup_refund:{$refundId}",
                    "Duplicate refund notification skipped for {$refundId}",
                    ['order_source' => $orderSource, 'order_id' => $orderId, 'payment_id' => $paymentId],
                    $now
                );
                $pdo->commit();
                return ['tracked' => true, 'duplicate' => true];
            }
            throw $e;
        }

        $captured = (int)$roa['captured_paise'] > 0 ? (int)$roa['captured_paise'] : (int)$roa['gross_order_paise'];
        $effectiveAmount = $refundAmountPaise > 0 ? $refundAmountPaise : max(0, $captured - (int)$roa['refunded_paise']);
        $newRefunded = min($captured, (int)$roa['refunded_paise'] + $effectiveAmount);
        $newFeeCredit = (int)$roa['fee_credit_paise'] + $feeCreditPaise;
        $newStatus = $newRefunded >= $captured ? 'refunded' : 'partially_refunded';

        $delta = 0;
        $newRecognized = (int)$roa['recognized_commission_paise'];
        $newEstimate = $roa['estimated_commission_paise'];

        if ((int)$roa['is_eligible'] === 1) {
            if ((string)$roa['fee_status'] === 'reconciled' && $roa['gateway_fee_paise'] !== null) {
                $calc = referralComputeNetOrderCommission(
                    $captured,
                    $newRefunded,
                    (int)$roa['gateway_fee_paise'],
                    $newFeeCredit,
                    (int)$roa['commission_bps']
                );
                $targetPaise = (int)$calc['commission_paise'];
                $delta = $targetPaise - $newRecognized;
                $newRecognized = $targetPaise;

                if ($delta !== 0) {
                    $isTest = (int)$roa['is_test_order'] === 1;
                    // Post negative refund adjustment as 'available' so it automatically offsets the next statement
                    // (even if original earning was already paid — never mutates paid batches!).
                    $pdo->prepare(
                        'INSERT INTO referral_commission_ledger (
                            id, idempotency_key, partner_id, campaign_id, order_source, order_id,
                            entry_type, amount_paise, is_estimate, is_test, status, available_at,
                            reference_id, reason, calc_snapshot_json, created_by, created_at
                         ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 0, ?, ?, ?, ?, ?, ?, NULL, ?)'
                    )->execute([
                        referralId('rcl'),
                        "refund:{$orderSource}:{$orderId}:{$refundId}",
                        (string)$roa['partner_id'],
                        (string)$roa['campaign_id'],
                        $orderSource,
                        $orderId,
                        'refund_adjustment',
                        $delta,
                        $isTest ? 1 : 0,
                        'available',
                        $now,
                        $refundId,
                        $newStatus === 'refunded' ? "Full refund {$refundId}" : "Partial refund {$refundId}",
                        json_encode([
                            'captured_paise' => $captured,
                            'refund_amount_paise' => $effectiveAmount,
                            'total_refunded_paise' => $newRefunded,
                            'gateway_fee_paise' => (int)$roa['gateway_fee_paise'],
                            'fee_credit_paise' => $newFeeCredit,
                            'commission_bps' => (int)$roa['commission_bps'],
                            'policy_version' => (int)$roa['policy_version'],
                            'target_commission_paise' => $targetPaise,
                            'delta_paise' => $delta,
                            'rounding' => 'HALF_UP',
                        ], JSON_UNESCAPED_SLASHES),
                        $now,
                    ]);
                }
            } else {
                // Fee still awaiting reconciliation: update estimate only
                $newEstimate = referralComputeCommissionPaise(max(0, $captured - $newRefunded), (int)$roa['commission_bps']);
            }
        }

        $pdo->prepare(
            'UPDATE referral_order_attributions
             SET refunded_paise = ?, fee_credit_paise = ?, order_status = ?,
                 recognized_commission_paise = ?, estimated_commission_paise = ?, updated_at = ?
             WHERE order_source = ? AND order_id = ?'
        )->execute([$newRefunded, $newFeeCredit, $newStatus, $newRecognized, $newEstimate, $now, $orderSource, $orderId]);

        $pdo->commit();
        return [
            'tracked' => true,
            'duplicate' => false,
            'order_status' => $newStatus,
            'refunded_paise' => $newRefunded,
            'recognized_commission_paise' => $newRecognized,
            'delta_paise' => $delta,
        ];
    } catch (Throwable $e) {
        if ($pdo->inTransaction()) {
            $pdo->rollBack();
        }
        throw $e;
    }
}

/**
 * Handles dispute lifecycle (`open`, `won`, `lost`). Idempotent via referral_refund_events.
 */
function referralRecordDisputeEvent(PDO $pdo, array $params): array {
    if (!referralTablesExist($pdo)) {
        return ['tracked' => false];
    }
    $now = isset($params['now']) ? (int)$params['now'] : time();
    $kind = (string)($params['kind'] ?? 'open'); // open | won | lost
    $eventKind = match ($kind) {
        'won' => 'dispute_won',
        'lost' => 'dispute_lost',
        default => 'dispute_open',
    };
    $disputeId = trim((string)($params['dispute_id'] ?? ''));
    $paymentId = trim((string)($params['payment_id'] ?? ''));
    $orderSource = (string)($params['order_source'] ?? '');
    $orderId = trim((string)($params['order_id'] ?? ''));
    if ($disputeId === '') {
        return ['tracked' => false];
    }

    if ($orderId === '' && $paymentId !== '') {
        $find = $pdo->prepare('SELECT order_source, order_id FROM referral_order_attributions WHERE payment_id = ? LIMIT 1');
        $find->execute([$paymentId]);
        $found = $find->fetch(PDO::FETCH_ASSOC);
        if (!$found) {
            return ['tracked' => false];
        }
        $orderSource = (string)$found['order_source'];
        $orderId = (string)$found['order_id'];
    }

    $forUpdate = referralForUpdate($pdo);
    $pdo->beginTransaction();
    try {
        $stmt = $pdo->prepare("SELECT * FROM referral_order_attributions WHERE order_source = ? AND order_id = ? LIMIT 1{$forUpdate}");
        $stmt->execute([$orderSource, $orderId]);
        $roa = $stmt->fetch(PDO::FETCH_ASSOC);
        if (!$roa) {
            $pdo->commit();
            return ['tracked' => false];
        }

        try {
            $pdo->prepare(
                'INSERT INTO referral_refund_events (id, order_source, order_id, event_kind, external_event_id, payment_id, amount_paise, fee_credit_paise, currency, created_at)
                 VALUES (?, ?, ?, ?, ?, ?, ?, 0, ?, ?)'
            )->execute([referralId('rfe'), $orderSource, $orderId, $eventKind, $disputeId, $paymentId ?: null, (int)($params['amount_paise'] ?? 0), 'INR', $now]);
        } catch (Throwable $e) {
            if (referralIsDuplicateError($e)) {
                $pdo->commit();
                return ['tracked' => true, 'duplicate' => true];
            }
            throw $e;
        }

        if ($kind === 'open') {
            $pdo->prepare("UPDATE referral_order_attributions SET dispute_status = 'open', order_status = 'disputed', updated_at = ? WHERE order_source = ? AND order_id = ?")
                ->execute([$now, $orderSource, $orderId]);
            // Hold unpaid ledger entries immediately so disputed funds cannot be paid out!
            $pdo->prepare(
                "UPDATE referral_commission_ledger SET status = 'held_dispute'
                 WHERE order_source = ? AND order_id = ? AND status IN ('awaiting_settlement','pending_hold','available')"
            )->execute([$orderSource, $orderId]);
            referralEnqueueOpsItem(
                $pdo,
                'held_commission',
                "dispute:{$disputeId}",
                "Open dispute {$disputeId} holding commission on {$orderSource}:{$orderId}",
                ['order_source' => $orderSource, 'order_id' => $orderId, 'payment_id' => $paymentId, 'partner_id' => (string)$roa['partner_id']],
                $now
            );
        } elseif ($kind === 'won') {
            $isSettledAndReconciled = ((string)($roa['settlement_status'] ?? 'unsettled') === 'settled')
                && ((string)($roa['fee_status'] ?? 'awaiting_reconciliation') === 'reconciled');
            $restoreStatus = $isSettledAndReconciled ? 'available' : 'awaiting_settlement';
            $pdo->prepare("UPDATE referral_order_attributions SET dispute_status = 'won', order_status = CASE WHEN refunded_paise >= captured_paise AND captured_paise > 0 THEN 'refunded' WHEN refunded_paise > 0 THEN 'partially_refunded' ELSE 'paid' END, updated_at = ? WHERE order_source = ? AND order_id = ?")
                ->execute([$now, $orderSource, $orderId]);
            $pdo->prepare(
                "UPDATE referral_commission_ledger SET status = ?
                 WHERE order_source = ? AND order_id = ? AND status = 'held_dispute'"
            )->execute([$restoreStatus, $orderSource, $orderId]);
        } elseif ($kind === 'lost') {
            $pdo->prepare("UPDATE referral_order_attributions SET dispute_status = 'lost', order_status = 'refunded', updated_at = ? WHERE order_source = ? AND order_id = ?")
                ->execute([$now, $orderSource, $orderId]);
            $currentRecognized = (int)$roa['recognized_commission_paise'];
            if ($currentRecognized > 0) {
                $pdo->prepare(
                    'INSERT INTO referral_commission_ledger (
                        id, idempotency_key, partner_id, campaign_id, order_source, order_id,
                        entry_type, amount_paise, is_estimate, is_test, status, available_at,
                        reference_id, reason, created_at
                     ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 0, ?, ?, ?, ?, ?, ?)'
                )->execute([
                    referralId('rcl'),
                    "dispute_lost:{$orderSource}:{$orderId}:{$disputeId}",
                    (string)$roa['partner_id'],
                    (string)$roa['campaign_id'],
                    $orderSource,
                    $orderId,
                    'dispute_reversal',
                    -$currentRecognized,
                    (int)$roa['is_test_order'],
                    'available',
                    $now,
                    $disputeId,
                    "Dispute lost reversal {$disputeId}",
                    $now,
                ]);
                $pdo->prepare('UPDATE referral_order_attributions SET recognized_commission_paise = 0, updated_at = ? WHERE order_source = ? AND order_id = ?')
                    ->execute([$now, $orderSource, $orderId]);
            }
            $pdo->prepare(
                "UPDATE referral_commission_ledger SET status = 'available'
                 WHERE order_source = ? AND order_id = ? AND status = 'held_dispute'"
            )->execute([$orderSource, $orderId]);
        }

        $pdo->commit();
        return ['tracked' => true, 'dispute_status' => $kind];
    } catch (Throwable $e) {
        if ($pdo->inTransaction()) {
            $pdo->rollBack();
        }
        throw $e;
    }
}

/* ------------------------------------------------------------------ */
/*  Scheduled Maintenance Job (Idempotent & Overlap-Safe)             */
/* ------------------------------------------------------------------ */

function referralReleaseMaturedHolds(PDO $pdo, ?int $now = null): int {
    $ts = $now ?? time();
    // Settlement is the payout gate: promote ONLY orders with confirmed settlement + fee + no open dispute!
    // ZERO extra hold after confirmed settlement.
    $rows = $pdo->query(
        "SELECT roa.order_source, roa.order_id, roa.settled_at
         FROM referral_order_attributions roa
         WHERE roa.is_eligible = 1
           AND roa.settlement_status = 'settled'
           AND roa.fee_status = 'reconciled'
           AND roa.dispute_status <> 'open'"
    )->fetchAll(PDO::FETCH_ASSOC);
    $promoted = 0;
    $upd = $pdo->prepare(
        "UPDATE referral_commission_ledger
         SET status = 'available', available_at = COALESCE(?, ?)
         WHERE order_source = ? AND order_id = ?
           AND status IN ('awaiting_settlement', 'pending_hold')
           AND is_estimate = 0"
    );
    foreach ($rows as $r) {
        $upd->execute([$r['settled_at'] !== null ? (int)$r['settled_at'] : $ts, $ts, (string)$r['order_source'], (string)$r['order_id']]);
        $promoted += $upd->rowCount();
    }
    return $promoted;
}

/**
 * Durable every-two-days catch-up payout batch preparation anchored in Asia/Kolkata.
 * Never duplicates a batch across repeated/overlapping cron invocations.
 * Never marks any batch paid (admin transfers manually and records UTR/reference).
 */
function referralRunScheduledPayoutPrep(PDO $pdo, ?int $now = null, ?array $cfg = null): array {
    $ts = $now ?? time();
    $policy = referralGetPolicy($pdo);
    $intervalDays = max(1, (int)$policy['payout_interval_days']);
    $anchorIst = (string)$policy['payout_anchor_ist'];
    $persistedDue = $policy['next_payout_due_at'];

    if ($persistedDue === null || $persistedDue <= 0) {
        $firstDue = referralComputeNextDueAfterAnchor($anchorIst, $intervalDays, $ts);
        $pdo->prepare('UPDATE referral_policy_config SET next_payout_due_at = ?, updated_at = ? WHERE id = 1')
            ->execute([$firstDue, $ts]);
        return ['ran' => false, 'status' => 'initialized_schedule', 'next_due_at' => $firstDue, 'next_due_ist' => referralFormatIst($firstDue)];
    }

    if ($persistedDue > $ts) {
        return ['ran' => false, 'status' => 'not_due', 'next_due_at' => $persistedDue, 'next_due_ist' => referralFormatIst($persistedDue)];
    }

    $nextDue = referralComputeNextDueAfterAnchor($anchorIst, $intervalDays, $ts);
    if (!referralPayoutsConfigEnabled($cfg) || !$policy['payouts_enabled']) {
        // Advance schedule pointer cleanly even while real payouts remain gated
        $pdo->prepare('UPDATE referral_policy_config SET next_payout_due_at = ?, updated_at = ? WHERE id = 1 AND next_payout_due_at = ?')
            ->execute([$nextDue, $ts, $persistedDue]);
        return ['ran' => false, 'status' => 'payouts_gated', 'next_due_at' => $nextDue, 'next_due_ist' => referralFormatIst($nextDue)];
    }

    $batchKey = 'auto_2d_' . gmdate('Ymd_His', $persistedDue);
    $batch = null;
    try {
        $batch = referralPreparePayoutBatch($pdo, 'system_cron', [
            'batch_key' => $batchKey,
            'period_start' => $persistedDue - ($intervalDays * 86400),
            'period_end' => $ts,
            'min_payout_paise' => 0,
            'is_test_batch' => false,
            'notes' => 'Scheduled every-2-days IST payout run (manual transfer required)',
        ], $ts, $cfg);
    } catch (ReferralException $e) {
        if ($e->errorCode !== 'no_eligible_entries' && $e->errorCode !== 'duplicate_batch') {
            throw $e;
        }
    }

    $pdo->prepare('UPDATE referral_policy_config SET next_payout_due_at = ?, updated_at = ? WHERE id = 1 AND next_payout_due_at = ?')
        ->execute([$nextDue, $ts, $persistedDue]);

    return [
        'ran' => true,
        'status' => $batch !== null ? 'batch_prepared' : 'no_eligible_balances',
        'batch' => $batch,
        'due_processed_at' => $persistedDue,
        'next_due_at' => $nextDue,
        'next_due_ist' => referralFormatIst($nextDue),
    ];
}

function referralRunMaintenanceJob(
    PDO $pdo,
    string $jobName = 'referral_reconcile',
    int $leaseSeconds = 120,
    ?int $now = null,
    ?callable $feeFetcher = null,
    ?callable $reconFetcher = null,
    ?array $cfg = null
): array {
    $ts = $now ?? time();
    $token = bin2hex(random_bytes(16));
    $leaseUntil = $ts + max(30, $leaseSeconds);

    $pdo->beginTransaction();
    try {
        $chk = $pdo->prepare('SELECT * FROM referral_job_runs WHERE job_name = ? LIMIT 1' . referralForUpdate($pdo));
        $chk->execute([$jobName]);
        $row = $chk->fetch(PDO::FETCH_ASSOC);
        if (!$row) {
            try {
                $pdo->prepare(
                    "INSERT INTO referral_job_runs (job_name, lease_token, lease_expires_at, last_started_at, last_status)
                     VALUES (?, ?, ?, ?, 'running')"
                )->execute([$jobName, $token, $leaseUntil, $ts]);
            } catch (Throwable $e) {
                if (referralIsDuplicateError($e)) {
                    $pdo->rollBack();
                    return ['ok' => false, 'status' => 'already_running'];
                }
                throw $e;
            }
        } elseif ((int)$row['lease_expires_at'] > $ts) {
            $pdo->commit();
            return ['ok' => false, 'status' => 'already_running', 'lease_expires_at' => (int)$row['lease_expires_at']];
        } else {
            $upd = $pdo->prepare(
                "UPDATE referral_job_runs
                 SET lease_token = ?, lease_expires_at = ?, last_started_at = ?, last_status = 'running'
                 WHERE job_name = ? AND lease_expires_at <= ?"
            );
            $upd->execute([$token, $leaseUntil, $ts, $jobName, $ts]);
            if ($upd->rowCount() === 0) {
                $pdo->commit();
                return ['ok' => false, 'status' => 'already_running'];
            }
        }
        $pdo->commit();
    } catch (Throwable $e) {
        if ($pdo->inTransaction()) {
            $pdo->rollBack();
        }
        throw $e;
    }

    $summary = ['released_holds' => 0, 'fees_reconciled' => 0, 'fee_lookup_errors' => 0, 'settlements_matched' => 0, 'settlements_unmatched' => 0, 'scheduled_payout' => null];
    try {
        if ($reconFetcher !== null) {
            try {
                $reconItems = $reconFetcher($ts);
                if (is_array($reconItems) && !empty($reconItems)) {
                    $rSum = referralImportSettlementReportRows($pdo, $reconItems, 'razorpay_recon_api', null, 'Automated Razorpay settlement sync', $ts);
                    $summary['settlements_matched'] = $rSum['matched'];
                    $summary['settlements_unmatched'] = $rSum['unmatched'];
                }
            } catch (Throwable $e) {
                $summary['fee_lookup_errors']++;
            }
        }

        $summary['released_holds'] = referralReleaseMaturedHolds($pdo, $ts);

        if ($feeFetcher !== null) {
            $pendingStmt = $pdo->query(
                "SELECT order_source, order_id, payment_id FROM referral_order_attributions
                 WHERE is_eligible = 1 AND fee_status = 'awaiting_reconciliation'
                   AND payment_id IS NOT NULL AND payment_id <> ''
                   AND order_status IN ('paid','partially_refunded','refunded','disputed')
                 ORDER BY paid_at ASC LIMIT 50"
            );
            foreach ($pendingStmt->fetchAll(PDO::FETCH_ASSOC) as $pRow) {
                try {
                    $info = $feeFetcher((string)$pRow['payment_id']);
                    if (is_array($info) && array_key_exists('fee', $info) && is_int($info['fee']) && $info['fee'] >= 0) {
                        $tax = isset($info['tax']) && is_int($info['tax']) && $info['tax'] >= 0 ? $info['tax'] : null;
                        $settlement = isset($info['settlement_id']) ? (string)$info['settlement_id'] : null;
                        referralReconcileOrderFee(
                            $pdo,
                            (string)$pRow['order_source'],
                            (string)$pRow['order_id'],
                            $info['fee'],
                            $tax,
                            'razorpay_api',
                            $settlement,
                            null,
                            'Automated Razorpay API fee reconciliation',
                            $ts
                        );
                        $summary['fees_reconciled']++;
                    }
                } catch (Throwable $e) {
                    $summary['fee_lookup_errors']++;
                }
            }
        }

        $summary['scheduled_payout'] = referralRunScheduledPayoutPrep($pdo, $ts, $cfg);

        $pdo->prepare(
            "UPDATE referral_job_runs
             SET lease_token = NULL, lease_expires_at = 0, last_finished_at = ?, last_status = 'ok', last_summary_json = ?
             WHERE job_name = ? AND lease_token = ?"
        )->execute([time(), json_encode($summary, JSON_UNESCAPED_SLASHES), $jobName, $token]);

        return ['ok' => true, 'status' => 'ok', 'summary' => $summary];
    } catch (Throwable $e) {
        $pdo->prepare(
            "UPDATE referral_job_runs
             SET lease_token = NULL, lease_expires_at = 0, last_finished_at = ?, last_status = 'failed', last_summary_json = ?
             WHERE job_name = ? AND lease_token = ?"
        )->execute([time(), json_encode(['error' => mb_substr($e->getMessage(), 0, 200)]), $jobName, $token]);
        throw $e;
    }
}

/* ------------------------------------------------------------------ */
/*  Monthly Manual Payout Batches (Atomic Reservation & Immutability) */
/* ------------------------------------------------------------------ */

function referralPreparePayoutBatch(PDO $pdo, string $adminUserId, array $input, ?int $now = null, ?array $cfg = null): array {
    $ts = $now ?? time();
    $policy = referralGetPolicy($pdo);
    $isTestBatch = !empty($input['is_test_batch']);
    if (!$isTestBatch && !referralPayoutsConfigEnabled($cfg)) {
        throw new ReferralException(
            'Real payouts are currently disabled by server configuration (partner_payouts_enabled = false). Prepare a test batch for QA or enable after owner approval.',
            403,
            'payouts_disabled'
        );
    }
    if (!$isTestBatch && !$policy['payouts_enabled']) {
        throw new ReferralException(
            'Real payouts are disabled in policy settings until confirmed by the store owner.',
            403,
            'payouts_disabled_policy'
        );
    }

    $periodStart = isset($input['period_start']) ? (int)$input['period_start'] : ($ts - 30 * 86400);
    $periodEnd = isset($input['period_end']) ? (int)$input['period_end'] : $ts;
    if ($periodEnd <= $periodStart) {
        throw new ReferralException('Invalid payout period.', 400, 'invalid_period');
    }
    $minPayoutPaise = array_key_exists('min_payout_paise', $input)
        ? max(0, (int)$input['min_payout_paise'])
        : (int)$policy['min_payout_paise'];
    $batchKey = trim((string)($input['batch_key'] ?? ''));
    if ($batchKey === '') {
        $batchKey = ($isTestBatch ? 'test_' : 'live_') . gmdate('Y-m', $periodEnd) . '_' . $periodStart . '_' . $periodEnd;
    }
    $notes = mb_substr(trim((string)($input['notes'] ?? '')), 0, 500);
    $batchId = referralId('rpb');
    $forUpdate = referralForUpdate($pdo);

    $pdo->beginTransaction();
    try {
        // Prevent duplicate batch generation for the exact same batch_key
        $dup = $pdo->prepare('SELECT id, status FROM referral_payout_batches WHERE batch_key = ? LIMIT 1');
        $dup->execute([$batchKey]);
        if ($existingBatch = $dup->fetch(PDO::FETCH_ASSOC)) {
            throw new ReferralException(
                'A payout batch with this key already exists (' . $existingBatch['id'] . ', status: ' . $existingBatch['status'] . ').',
                409,
                'duplicate_batch'
            );
        }

        // Promote any already-settled + fee-reconciled entries immediately (zero extra hold!)
        referralReleaseMaturedHolds($pdo, $ts);

        // Select ONLY eligible, non-estimated, non-disputed, available entries matching test/live flag
        $eStmt = $pdo->prepare(
            "SELECT * FROM referral_commission_ledger
             WHERE status = 'available'
               AND is_estimate = 0
               AND is_test = ?
               AND payout_batch_id IS NULL
               AND created_at <= ?
             ORDER BY partner_id ASC, created_at ASC{$forUpdate}"
        );
        $eStmt->execute([$isTestBatch ? 1 : 0, $periodEnd]);
        $entries = $eStmt->fetchAll(PDO::FETCH_ASSOC);

        $byPartner = [];
        foreach ($entries as $entry) {
            $pid = (string)$entry['partner_id'];
            $byPartner[$pid][] = $entry;
        }

        $itemsCreated = [];
        $totalBatchPaise = 0;
        $totalEntriesCount = 0;

        foreach ($byPartner as $pid => $pEntries) {
            $grossEarn = 0;
            $adjustments = 0;
            foreach ($pEntries as $e) {
                $amt = (int)$e['amount_paise'];
                if ($amt >= 0 && (string)$e['entry_type'] === 'earning') {
                    $grossEarn += $amt;
                } else {
                    $adjustments += $amt;
                }
            }
            $net = $grossEarn + $adjustments;
            if ($net <= 0 || $net < $minPayoutPaise) {
                continue; // Below minimum threshold or net negative balance carries forward
            }

            $pInfoStmt = $pdo->prepare('SELECT payout_label_masked FROM referral_partners WHERE id = ? LIMIT 1');
            $pInfoStmt->execute([$pid]);
            $masked = (string)($pInfoStmt->fetchColumn() ?: '');

            $itemId = referralId('rpi');
            $entryIds = array_map(static fn(array $r): string => (string)$r['id'], $pEntries);

            // Atomically reserve entries first; check rowCount matches to prevent double reservation!
            $reservedCount = 0;
            $resUpd = $pdo->prepare(
                "UPDATE referral_commission_ledger
                 SET status = 'reserved_payout', payout_batch_id = ?, payout_item_id = ?
                 WHERE id = ? AND status = 'available' AND payout_batch_id IS NULL"
            );
            foreach ($entryIds as $eid) {
                $resUpd->execute([$batchId, $itemId, $eid]);
                $reservedCount += $resUpd->rowCount();
            }
            if ($reservedCount !== count($entryIds)) {
                $pdo->rollBack();
                throw new ReferralException('Ledger entries changed concurrently while preparing payout batch. Please retry.', 409, 'concurrent_reservation');
            }

            $pdo->prepare(
                "INSERT INTO referral_payout_items (
                    id, batch_id, partner_id, period_start, period_end,
                    gross_earnings_paise, adjustments_paise, net_payout_paise, entries_count,
                    payout_method_masked, status, created_at
                 ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'prepared', ?)"
            )->execute([$itemId, $batchId, $pid, $periodStart, $periodEnd, $grossEarn, $adjustments, $net, count($entryIds), $masked, $ts]);

            $itemsCreated[] = ['item_id' => $itemId, 'partner_id' => $pid, 'net_payout_paise' => $net, 'entries_count' => count($entryIds)];
            $totalBatchPaise += $net;
            $totalEntriesCount += count($entryIds);
        }

        if (empty($itemsCreated)) {
            $pdo->rollBack();
            throw new ReferralException('No eligible partner balances meet the payout threshold for this period.', 400, 'no_eligible_entries');
        }

        $pdo->prepare(
            "INSERT INTO referral_payout_batches (
                id, batch_key, period_start, period_end, status, is_test_batch,
                total_paise, partners_count, entries_count, notes, prepared_by, created_at, updated_at
             ) VALUES (?, ?, ?, ?, 'prepared', ?, ?, ?, ?, ?, ?, ?, ?)"
        )->execute([
            $batchId,
            $batchKey,
            $periodStart,
            $periodEnd,
            $isTestBatch ? 1 : 0,
            $totalBatchPaise,
            count($itemsCreated),
            $totalEntriesCount,
            $notes,
            $adminUserId,
            $ts,
            $ts,
        ]);

        recordAdminAuditLog($pdo, $adminUserId, 'referral_payout_prepared', 'referral_payout_batch', $batchId, [
            'batch_key' => $batchKey,
            'is_test_batch' => $isTestBatch,
            'total_paise' => $totalBatchPaise,
            'partners_count' => count($itemsCreated),
        ]);
        $pdo->commit();
        return [
            'id' => $batchId,
            'batch_key' => $batchKey,
            'status' => 'prepared',
            'is_test_batch' => $isTestBatch,
            'total_paise' => $totalBatchPaise,
            'partners_count' => count($itemsCreated),
            'entries_count' => $totalEntriesCount,
            'items' => $itemsCreated,
        ];
    } catch (Throwable $e) {
        if ($pdo->inTransaction()) {
            $pdo->rollBack();
        }
        throw $e;
    }
}

function referralTransitionPayoutBatch(PDO $pdo, string $adminUserId, string $batchId, string $action, array $input = [], ?int $now = null, ?array $cfg = null): array {
    $ts = $now ?? time();
    $reason = trim((string)($input['reason'] ?? ''));
    $payoutRef = trim((string)($input['payout_reference'] ?? ''));
    $forUpdate = referralForUpdate($pdo);

    $pdo->beginTransaction();
    try {
        $stmt = $pdo->prepare("SELECT * FROM referral_payout_batches WHERE id = ? LIMIT 1{$forUpdate}");
        $stmt->execute([$batchId]);
        $batch = $stmt->fetch(PDO::FETCH_ASSOC);
        if (!$batch) {
            throw new ReferralException('Payout batch not found.', 404, 'batch_not_found');
        }
        $cur = (string)$batch['status'];

        if ($cur === 'paid') {
            throw new ReferralException('Paid batches are immutable. Record corrections as a new adjustment.', 409, 'batch_immutable');
        }

        if ($action === 'approve') {
            $upd = $pdo->prepare("UPDATE referral_payout_batches SET status = 'approved', approved_by = ?, approved_at = ?, updated_at = ? WHERE id = ? AND status = 'prepared'");
            $upd->execute([$adminUserId, $ts, $ts, $batchId]);
            if ($upd->rowCount() === 0) {
                throw new ReferralException("Cannot approve batch in status '{$cur}'.", 409, 'invalid_transition');
            }
            $pdo->prepare("UPDATE referral_payout_items SET status = 'approved' WHERE batch_id = ?")->execute([$batchId]);
            $next = 'approved';
        } elseif ($action === 'mark_paid') {
            if (strlen($payoutRef) < 4) {
                throw new ReferralException('A real-world payout reference (UTR / UPI ref) is required to mark paid.', 400, 'reference_required');
            }
            if ((int)$batch['is_test_batch'] !== 1 && !referralPayoutsConfigEnabled($cfg)) {
                throw new ReferralException('Real payouts are disabled in server config.', 403, 'payouts_disabled');
            }
            $upd = $pdo->prepare("UPDATE referral_payout_batches SET status = 'paid', payout_reference = ?, paid_by = ?, paid_at = ?, updated_at = ? WHERE id = ? AND status = 'approved'");
            $upd->execute([mb_substr($payoutRef, 0, 120), $adminUserId, $ts, $ts, $batchId]);
            if ($upd->rowCount() === 0) {
                throw new ReferralException("Batch must be 'approved' before marking paid (current: '{$cur}').", 409, 'invalid_transition');
            }
            $pdo->prepare("UPDATE referral_payout_items SET status = 'paid', payout_reference = ?, paid_at = ? WHERE batch_id = ?")
                ->execute([mb_substr($payoutRef, 0, 120), $ts, $batchId]);
            $pdo->prepare("UPDATE referral_commission_ledger SET status = 'paid' WHERE payout_batch_id = ? AND status = 'reserved_payout'")
                ->execute([$batchId]);
            $next = 'paid';
        } elseif ($action === 'cancel') {
            if (strlen($reason) < 3) {
                throw new ReferralException('A reason is required to cancel a payout batch.', 400, 'reason_required');
            }
            $upd = $pdo->prepare("UPDATE referral_payout_batches SET status = 'cancelled', failure_reason = ?, cancelled_by = ?, cancelled_at = ?, updated_at = ? WHERE id = ? AND status IN ('prepared','approved','failed')");
            $upd->execute([mb_substr($reason, 0, 255), $adminUserId, $ts, $ts, $batchId]);
            if ($upd->rowCount() === 0) {
                throw new ReferralException("Cannot cancel batch in status '{$cur}'.", 409, 'invalid_transition');
            }
            $pdo->prepare("UPDATE referral_payout_items SET status = 'cancelled' WHERE batch_id = ?")->execute([$batchId]);
            // Release reserved entries cleanly back to 'available'
            $pdo->prepare("UPDATE referral_commission_ledger SET status = 'available', payout_batch_id = NULL, payout_item_id = NULL WHERE payout_batch_id = ? AND status = 'reserved_payout'")
                ->execute([$batchId]);
            $next = 'cancelled';
        } elseif ($action === 'fail') {
            if (strlen($reason) < 3) {
                throw new ReferralException('A failure reason is required.', 400, 'reason_required');
            }
            $upd = $pdo->prepare("UPDATE referral_payout_batches SET status = 'failed', failure_reason = ?, updated_at = ? WHERE id = ? AND status IN ('approved','prepared')");
            $upd->execute([mb_substr($reason, 0, 255), $ts, $batchId]);
            if ($upd->rowCount() === 0) {
                throw new ReferralException("Cannot mark batch failed from status '{$cur}'.", 409, 'invalid_transition');
            }
            $pdo->prepare("UPDATE referral_payout_items SET status = 'failed' WHERE batch_id = ?")->execute([$batchId]);
            referralEnqueueOpsItem(
                $pdo,
                'failed_payout',
                "failed_payout:{$batchId}",
                "Payout batch {$batchId} failed: {$reason}",
                ['details' => ['batch_id' => $batchId, 'reason' => $reason]],
                $ts
            );
            $next = 'failed';
        } elseif ($action === 'retry') {
            $upd = $pdo->prepare("UPDATE referral_payout_batches SET status = 'approved', failure_reason = NULL, updated_at = ? WHERE id = ? AND status = 'failed'");
            $upd->execute([$ts, $batchId]);
            if ($upd->rowCount() === 0) {
                throw new ReferralException("Only failed batches can be retried (current: '{$cur}').", 409, 'invalid_transition');
            }
            $pdo->prepare("UPDATE referral_payout_items SET status = 'approved' WHERE batch_id = ?")->execute([$batchId]);
            $next = 'approved';
        } else {
            throw new ReferralException('Unknown payout action.', 400, 'unknown_action');
        }

        recordAdminAuditLog($pdo, $adminUserId, 'referral_payout_' . $action, 'referral_payout_batch', $batchId, [
            'previous_status' => $cur,
            'next_status' => $next,
            'payout_reference' => $payoutRef !== '' ? $payoutRef : null,
            'reason' => $reason !== '' ? $reason : null,
        ]);
        $pdo->commit();
        return ['ok' => true, 'id' => $batchId, 'status' => $next];
    } catch (Throwable $e) {
        if ($pdo->inTransaction()) {
            $pdo->rollBack();
        }
        throw $e;
    }
}

/* ------------------------------------------------------------------ */
/*  Reporting & Dashboard Queries (Strictly Scoped for Partners)      */
/* ------------------------------------------------------------------ */

function referralParseRange(?string $rawFrom, ?string $rawTo, ?int $now = null): array {
    $ts = $now ?? time();
    $utc = new DateTimeZone('UTC');
    $endTs = $ts;
    $startTs = $ts - 30 * 86400;
    if (is_string($rawFrom) && preg_match('/^\d{4}-\d{2}-\d{2}$/', $rawFrom) === 1) {
        $d = DateTimeImmutable::createFromFormat('!Y-m-d', $rawFrom, $utc);
        if ($d) {
            $startTs = $d->getTimestamp();
        }
    }
    if (is_string($rawTo) && preg_match('/^\d{4}-\d{2}-\d{2}$/', $rawTo) === 1) {
        $d = DateTimeImmutable::createFromFormat('!Y-m-d', $rawTo, $utc);
        if ($d) {
            $endTs = $d->getTimestamp() + 86399;
        }
    }
    if ($endTs < $startTs) {
        [$startTs, $endTs] = [$endTs, $startTs];
    }
    return [
        'start_ts' => $startTs,
        'end_ts' => $endTs,
        'from' => gmdate('Y-m-d', $startTs),
        'to' => gmdate('Y-m-d', $endTs),
        'timezone' => 'UTC',
    ];
}

function referralGetPartnerDashboard(PDO $pdo, array $partner, array $query = [], ?int $now = null): array {
    $ts = $now ?? time();
    $partnerId = (string)$partner['id'];
    $partnerSlug = (string)$partner['slug'];
    $range = referralParseRange($query['from'] ?? null, $query['to'] ?? null, $ts);
    $startTs = $range['start_ts'];
    $endTs = $range['end_ts'];
    $policy = referralGetPolicy($pdo);
    $includeTest = !empty($query['include_test']);

    // Traffic totals for selected date range
    $tStmt = $pdo->prepare(
        'SELECT
            COUNT(*) AS raw_requests,
            SUM(CASE WHEN is_qualified = 1 THEN 1 ELSE 0 END) AS qualified_visits,
            COUNT(DISTINCT CASE WHEN is_qualified = 1 AND visitor_hash IS NOT NULL THEN visitor_hash ELSE NULL END) AS estimated_unique_visitors
         FROM referral_clicks
         WHERE partner_id = ? AND created_at >= ? AND created_at <= ?'
    );
    $tStmt->execute([$partnerId, $startTs, $endTs]);
    $traffic = $tStmt->fetch(PDO::FETCH_ASSOC) ?: [];

    $rawRequests = (int)($traffic['raw_requests'] ?? 0);
    $qualifiedVisits = (int)($traffic['qualified_visits'] ?? 0);
    $estUniqueVisitors = (int)($traffic['estimated_unique_visitors'] ?? 0);

    // Paid orders attributed in window (non-test unless requested)
    $testClause = $includeTest ? '' : ' AND is_test_order = 0';
    $oStmt = $pdo->prepare(
        "SELECT
            COUNT(*) AS paid_orders,
            COUNT(DISTINCT user_id) AS attributed_buyers,
            COALESCE(SUM(captured_paise - refunded_paise), 0) AS net_sales_paise,
            COALESCE(SUM(CASE WHEN fee_status = 'awaiting_reconciliation' THEN COALESCE(estimated_commission_paise, 0) ELSE 0 END), 0) AS estimated_paise
         FROM referral_order_attributions
         WHERE partner_id = ? AND is_eligible = 1 AND paid_at IS NOT NULL
           AND paid_at >= ? AND paid_at <= ?
           AND order_status IN ('paid','partially_refunded','disputed'){$testClause}"
    );
    $oStmt->execute([$partnerId, $startTs, $endTs]);
    $ordersAgg = $oStmt->fetch(PDO::FETCH_ASSOC) ?: [];

    $paidOrders = (int)($ordersAgg['paid_orders'] ?? 0);
    $buyers = (int)($ordersAgg['attributed_buyers'] ?? 0);
    $conversionPct = $qualifiedVisits > 0 ? round(($paidOrders / $qualifiedVisits) * 100, 2) : 0.0;

    // All-time commission balances by status (separate estimated, pending, available, reserved, paid!)
    $ledTest = $includeTest ? '' : ' AND is_test = 0';
    $bStmt = $pdo->prepare(
        "SELECT status, COALESCE(SUM(amount_paise), 0) AS total_paise
         FROM referral_commission_ledger
         WHERE partner_id = ? AND is_estimate = 0{$ledTest}
         GROUP BY status"
    );
    $bStmt->execute([$partnerId]);
    $balances = [
        'awaiting_settlement_paise' => 0,
        'pending_hold_paise' => 0,
        'held_dispute_paise' => 0,
        'held_admin_paise' => 0,
        'available_paise' => 0,
        'reserved_payout_paise' => 0,
        'paid_paise' => 0,
    ];
    foreach ($bStmt->fetchAll(PDO::FETCH_ASSOC) as $bRow) {
        $st = (string)$bRow['status'];
        if ($st === 'awaiting_settlement') $balances['awaiting_settlement_paise'] = (int)$bRow['total_paise'];
        elseif ($st === 'pending_hold') $balances['pending_hold_paise'] = (int)$bRow['total_paise'];
        elseif ($st === 'held_dispute') $balances['held_dispute_paise'] = (int)$bRow['total_paise'];
        elseif ($st === 'held_admin') $balances['held_admin_paise'] = (int)$bRow['total_paise'];
        elseif ($st === 'available') $balances['available_paise'] = (int)$bRow['total_paise'];
        elseif ($st === 'reserved_payout') $balances['reserved_payout_paise'] = (int)$bRow['total_paise'];
        elseif ($st === 'paid') $balances['paid_paise'] = (int)$bRow['total_paise'];
    }

    $estAllStmt = $pdo->prepare(
        "SELECT COALESCE(SUM(COALESCE(estimated_commission_paise, 0)), 0)
         FROM referral_order_attributions
         WHERE partner_id = ? AND is_eligible = 1 AND fee_status = 'awaiting_reconciliation'
           AND paid_at IS NOT NULL AND order_status IN ('paid','partially_refunded','disputed'){$testClause}"
    );
    $estAllStmt->execute([$partnerId]);
    $estimatedAllPaise = (int)$estAllStmt->fetchColumn();

    // Per-campaign metrics
    $campStmt = $pdo->prepare('SELECT * FROM referral_campaigns WHERE partner_id = ? ORDER BY is_bio_link DESC, created_at DESC');
    $campStmt->execute([$partnerId]);
    $campaigns = [];
    foreach ($campStmt->fetchAll(PDO::FETCH_ASSOC) as $c) {
        $cid = (string)$c['id'];
        $cs = $pdo->prepare(
            'SELECT
                COUNT(*) AS raw_requests,
                SUM(CASE WHEN is_qualified = 1 THEN 1 ELSE 0 END) AS qualified_visits,
                COUNT(DISTINCT CASE WHEN is_qualified = 1 AND visitor_hash IS NOT NULL THEN visitor_hash ELSE NULL END) AS estimated_people
             FROM referral_clicks WHERE campaign_id = ? AND created_at >= ? AND created_at <= ?'
        );
        $cs->execute([$cid, $startTs, $endTs]);
        $cr = $cs->fetch(PDO::FETCH_ASSOC) ?: [];

        $co = $pdo->prepare(
            "SELECT
                COUNT(*) AS paid_orders,
                COUNT(DISTINCT user_id) AS buyers,
                COALESCE(SUM(recognized_commission_paise), 0) AS net_commission_paise,
                COALESCE(SUM(CASE WHEN fee_status = 'awaiting_reconciliation' THEN COALESCE(estimated_commission_paise, 0) ELSE 0 END), 0) AS est_paise
             FROM referral_order_attributions
             WHERE campaign_id = ? AND is_eligible = 1 AND paid_at IS NOT NULL
               AND paid_at >= ? AND paid_at <= ?{$testClause}"
        );
        $co->execute([$cid, $startTs, $endTs]);
        $cor = $co->fetch(PDO::FETCH_ASSOC) ?: [];

        $qVisits = (int)($cr['qualified_visits'] ?? 0);
        $cOrders = (int)($cor['paid_orders'] ?? 0);
        $slug = (string)$c['slug'];
        $stillMaturing = ((int)$c['created_at']) > ($ts - (int)$policy['attribution_window_seconds']);

        $campaigns[] = [
            'id' => $cid,
            'slug' => $slug,
            'url' => $slug === '' ? "https://smoochpage.store/r/{$partnerSlug}" : "https://smoochpage.store/r/{$partnerSlug}/{$slug}",
            'is_bio_link' => (bool)$c['is_bio_link'],
            'name' => (string)$c['name'],
            'channel' => (string)$c['channel'],
            'destination_path' => (int)$c['is_bio_link'] === 1 ? '/' : (string)$c['destination_path'],
            'status' => (string)$c['status'],
            'created_at' => (int)$c['created_at'],
            'archived_at' => $c['archived_at'] !== null ? (int)$c['archived_at'] : null,
            'raw_requests' => (int)($cr['raw_requests'] ?? 0),
            'qualified_visits' => $qVisits,
            'estimated_people' => (int)($cr['estimated_people'] ?? 0),
            'buyers' => (int)($cor['buyers'] ?? 0),
            'paid_orders' => $cOrders,
            'conversion_pct' => $qVisits > 0 ? round(($cOrders / $qVisits) * 100, 2) : 0.0,
            'net_commission_paise' => (int)($cor['net_commission_paise'] ?? 0),
            'estimated_commission_paise' => (int)($cor['est_paise'] ?? 0),
            'window_still_open' => $stillMaturing,
        ];
    }

    // Recent earnings rows (NO customer names, emails, phones, recipient links, messages, or photos!)
    $earnStmt = $pdo->prepare(
        "SELECT roa.order_source, roa.order_id, roa.product_type, roa.product_slug, roa.campaign_id,
                roa.captured_paise, roa.refunded_paise, roa.gateway_fee_paise, roa.gateway_tax_paise,
                roa.fee_status, roa.settlement_status, roa.settlement_id, roa.settled_at,
                roa.order_status, roa.dispute_status, roa.is_test_order, roa.is_eligible,
                roa.ineligible_reason, roa.recognized_commission_paise, roa.estimated_commission_paise,
                roa.commission_bps, roa.policy_version, roa.paid_at,
                rc.name AS campaign_name,
                (SELECT rcl.status FROM referral_commission_ledger rcl WHERE rcl.order_source = roa.order_source AND rcl.order_id = roa.order_id AND rcl.entry_type = 'earning' LIMIT 1) AS ledger_status
         FROM referral_order_attributions roa
         LEFT JOIN referral_campaigns rc ON rc.id = roa.campaign_id
         WHERE roa.partner_id = ? AND roa.paid_at IS NOT NULL{$testClause}
         ORDER BY roa.paid_at DESC LIMIT 100"
    );
    $earnStmt->execute([$partnerId]);
    $earnings = [];
    foreach ($earnStmt->fetchAll(PDO::FETCH_ASSOC) as $e) {
        $ledgerStatus = (string)($e['ledger_status'] ?? '');
        $payoutState = 'awaiting_settlement_or_fee';
        if ((string)$e['dispute_status'] === 'open') {
            $payoutState = 'held_dispute';
        } elseif ($ledgerStatus === 'paid') {
            $payoutState = 'paid';
        } elseif ($ledgerStatus === 'reserved_payout') {
            $payoutState = 'in_payout_batch';
        } elseif ($ledgerStatus === 'available') {
            $payoutState = 'available';
        }
        $earnings[] = [
            'order_ref' => referralSafeMaskOrderId((string)$e['order_id']),
            'order_source' => (string)$e['order_source'],
            'product_label' => (string)$e['order_source'] === 'bouquet' ? '3D Bouquet Studio' : ((string)($e['product_slug'] ?: 'Template')),
            'campaign_name' => (string)($e['campaign_name'] ?: 'Campaign'),
            'captured_paise' => (int)$e['captured_paise'],
            'refunded_paise' => (int)$e['refunded_paise'],
            'gateway_fee_paise' => $e['gateway_fee_paise'] !== null ? (int)$e['gateway_fee_paise'] : null,
            'gateway_tax_included_paise' => $e['gateway_tax_paise'] !== null ? (int)$e['gateway_tax_paise'] : null,
            'fee_status' => (string)$e['fee_status'],
            'settlement_status' => (string)($e['settlement_status'] ?? 'unsettled'),
            'settled_at' => $e['settled_at'] !== null ? (int)$e['settled_at'] : null,
            'payout_state' => $payoutState,
            'block_reason' => referralComputeOrderBatchBlockReason($e),
            'order_status' => (string)$e['order_status'],
            'dispute_status' => (string)$e['dispute_status'],
            'is_test_order' => (bool)$e['is_test_order'],
            'is_eligible' => (bool)$e['is_eligible'],
            'ineligible_reason' => $e['ineligible_reason'],
            'commission_paise' => (int)$e['recognized_commission_paise'],
            'estimated_commission_paise' => $e['estimated_commission_paise'] !== null ? (int)$e['estimated_commission_paise'] : null,
            'commission_bps' => (int)$e['commission_bps'],
            'policy_version' => (int)$e['policy_version'],
            'paid_at' => (int)$e['paid_at'],
        ];
    }

    // Statements scoped to this partner
    $stStmt = $pdo->prepare(
        'SELECT rpi.*, rpb.is_test_batch, rpb.status AS batch_status, rpb.payout_reference AS batch_reference, rpb.paid_at AS batch_paid_at
         FROM referral_payout_items rpi
         JOIN referral_payout_batches rpb ON rpb.id = rpi.batch_id
         WHERE rpi.partner_id = ?
         ORDER BY rpi.created_at DESC LIMIT 36'
    );
    $stStmt->execute([$partnerId]);
    $statements = array_map(static fn(array $s): array => [
        'id' => (string)$s['id'],
        'batch_id' => (string)$s['batch_id'],
        'period_start' => (int)$s['period_start'],
        'period_end' => (int)$s['period_end'],
        'gross_earnings_paise' => (int)$s['gross_earnings_paise'],
        'adjustments_paise' => (int)$s['adjustments_paise'],
        'net_payout_paise' => (int)$s['net_payout_paise'],
        'entries_count' => (int)$s['entries_count'],
        'payout_method_masked' => (string)$s['payout_method_masked'],
        'payout_reference' => $s['payout_reference'] ?? $s['batch_reference'],
        'status' => (string)$s['status'],
        'is_test_batch' => (bool)$s['is_test_batch'],
        'paid_at' => $s['paid_at'] !== null ? (int)$s['paid_at'] : ($s['batch_paid_at'] !== null ? (int)$s['batch_paid_at'] : null),
        'created_at' => (int)$s['created_at'],
    ], $stStmt->fetchAll(PDO::FETCH_ASSOC));

    // Next payout condition (no minimum payout; every positive balance >= 1 paisa qualifies!)
    $payoutBlockingReason = null;
    if (!referralPayoutsConfigEnabled() || !$policy['payouts_enabled']) {
        $payoutBlockingReason = 'Real payout preparation is paused until SmoochPage reconciles its first Razorpay settlement report.';
    } elseif ($balances['available_paise'] < 0) {
        $payoutBlockingReason = 'Your negative adjustment balance carries forward to future settled sales (no transfer created).';
    } elseif ($balances['available_paise'] === 0) {
        $payoutBlockingReason = 'No settled commission is available yet. Earnings appear here immediately once Razorpay settles and fee is confirmed.';
    } elseif ($policy['min_payout_paise'] > 0 && $balances['available_paise'] < $policy['min_payout_paise']) {
        $payoutBlockingReason = 'Available balance is below the configured minimum payout threshold.';
    } elseif (trim((string)($partner['payout_label_masked'] ?? '')) === '') {
        $payoutBlockingReason = 'Add your payout method details with SmoochPage admin before payout.';
    }
    $nextPayoutInfo = referralComputeNextPayoutInfo($policy, $ts);

    return [
        'partner' => referralPublicPartnerDto($partner),
        'range' => $range,
        'policy' => [
            'commission_bps' => $policy['commission_bps'],
            'attribution_window_days' => intdiv($policy['attribution_window_seconds'], 86400),
            'hold_days' => $policy['hold_days'],
            'payout_interval_days' => $policy['payout_interval_days'],
            'payout_anchor_ist' => $policy['payout_anchor_ist'],
            'min_payout_paise' => $policy['min_payout_paise'],
            'payouts_enabled' => $policy['payouts_enabled'] && referralPayoutsConfigEnabled(),
            'summary' => REFERRAL_POLICY_SUMMARY,
        ],
        'metrics' => [
            'raw_requests' => $rawRequests,
            'qualified_visits' => $qualifiedVisits,
            'estimated_unique_visitors' => $estUniqueVisitors,
            'attributed_buyers' => $buyers,
            'paid_orders' => $paidOrders,
            'conversion_pct' => $conversionPct,
            'net_sales_paise' => (int)($ordersAgg['net_sales_paise'] ?? 0),
        ],
        'balances' => array_merge($balances, [
            'estimated_paise' => $estimatedAllPaise,
            'awaiting_settlement_or_fee_paise' => $balances['awaiting_settlement_paise'] + $balances['pending_hold_paise'] + $estimatedAllPaise,
            'pending_total_paise' => $balances['awaiting_settlement_paise'] + $balances['pending_hold_paise'] + $balances['held_dispute_paise'] + $balances['held_admin_paise'],
        ]),
        'next_payout' => array_merge($nextPayoutInfo, [
            'blocking_reason' => $payoutBlockingReason,
        ]),
        'campaigns' => $campaigns,
        'earnings' => $earnings,
        'statements' => $statements,
        'tracking_enabled' => referralTrackingEnabled(),
    ];
}

function referralExportPartnerCsv(PDO $pdo, array $partner, array $query = []): string {
    $dash = referralGetPartnerDashboard($pdo, $partner, $query);
    $headers = [
        'Paid Date (UTC)',
        'Order Reference',
        'Product',
        'Campaign',
        'Order Status',
        'Fee Status',
        'Captured (INR)',
        'Refunded (INR)',
        'Gateway Deduction (INR)',
        'Commission (INR)',
        'Estimate Only (INR)',
        'Test Order',
    ];
    $rows = [];
    foreach ($dash['earnings'] as $e) {
        $rows[] = [
            gmdate('Y-m-d H:i:s', (int)$e['paid_at']),
            $e['order_ref'],
            $e['product_label'],
            $e['campaign_name'],
            $e['order_status'],
            $e['fee_status'],
            number_format(((int)$e['captured_paise']) / 100, 2, '.', ''),
            number_format(((int)$e['refunded_paise']) / 100, 2, '.', ''),
            $e['gateway_fee_paise'] !== null ? number_format(((int)$e['gateway_fee_paise']) / 100, 2, '.', '') : 'Awaiting',
            number_format(((int)$e['commission_paise']) / 100, 2, '.', ''),
            $e['estimated_commission_paise'] !== null ? number_format(((int)$e['estimated_commission_paise']) / 100, 2, '.', '') : '',
            $e['is_test_order'] ? 'yes' : 'no',
        ];
    }
    return referralBuildCsv($headers, $rows);
}

/**
 * Expense summary for Admin Dashboard (NEVER alters underlying store gross/net revenue!).
 */
function referralGetAdminExpenseSummary(PDO $pdo, ?int $startTs = null): array {
    if (!referralTablesExist($pdo)) {
        return [
            'commission_expense_paise' => 0,
            'commission_pending_paise' => 0,
            'commission_paid_paise' => 0,
            'missing_fee_count' => 0,
        ];
    }
    $params = [];
    $dateSql = '';
    if ($startTs !== null && $startTs > 0) {
        $dateSql = ' AND created_at >= ?';
        $params[] = $startTs;
    }
    $stmt = $pdo->prepare(
        "SELECT
            COALESCE(SUM(CASE WHEN is_estimate = 0 AND is_test = 0 AND status <> 'void' THEN amount_paise ELSE 0 END), 0) AS expense_paise,
            COALESCE(SUM(CASE WHEN is_estimate = 0 AND is_test = 0 AND status IN ('awaiting_settlement','pending_hold','held_dispute','held_admin','available','reserved_payout') THEN amount_paise ELSE 0 END), 0) AS pending_paise,
            COALESCE(SUM(CASE WHEN is_estimate = 0 AND is_test = 0 AND status = 'paid' THEN amount_paise ELSE 0 END), 0) AS paid_paise
         FROM referral_commission_ledger
         WHERE 1=1{$dateSql}"
    );
    $stmt->execute($params);
    $row = $stmt->fetch(PDO::FETCH_ASSOC) ?: [];
    $missingFees = (int)$pdo->query(
        "SELECT COUNT(*) FROM referral_order_attributions
         WHERE is_eligible = 1 AND is_test_order = 0 AND fee_status = 'awaiting_reconciliation' AND paid_at IS NOT NULL"
    )->fetchColumn();

    return [
        'commission_expense_paise' => (int)($row['expense_paise'] ?? 0),
        'commission_pending_paise' => (int)($row['pending_paise'] ?? 0),
        'commission_paid_paise' => (int)($row['paid_paise'] ?? 0),
        'missing_fee_count' => $missingFees,
    ];
}
