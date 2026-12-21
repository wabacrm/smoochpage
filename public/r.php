<?php
declare(strict_types=1);

/**
 * Instagram Partner Referral Redirect Endpoint
 * Handles /r/{partner} and /r/{partner}/{campaign} via Hostinger Apache rewrite.
 *
 * Security & Caching guarantees:
 * - Always emits private, non-cacheable headers + Vary: Cookie so CDNs/proxies never share cookies.
 * - Uses HTTP 302 (never 301) so browsers/ISPs never bypass attribution tracking.
 * - Validates destination against internal allowlist; never redirects externally or to itself.
 * - Bots/link previews still reach the destination page cleanly without claiming a customer.
 */
require_once __DIR__ . '/api/lib/config.php';
require_once __DIR__ . '/api/lib/db.php';
require_once __DIR__ . '/api/lib/referrals.php';

header('Cache-Control: private, no-store, no-cache, must-revalidate, max-age=0');
header('Pragma: no-cache');
header('Expires: 0');
header('Vary: Cookie, User-Agent');
header('X-Robots-Tag: noindex, nofollow');
header('Referrer-Policy: no-referrer-when-downgrade');

$partnerSlug = strtolower(trim((string)($_GET['partner'] ?? '')));
$campaignSlug = strtolower(trim((string)($_GET['campaign'] ?? '')));

// Collect relevant headers for prefetch/preview detection
$reqHeaders = [];
foreach (['HTTP_PURPOSE', 'HTTP_SEC_PURPOSE', 'HTTP_X_PURPOSE', 'HTTP_X_MOZ'] as $hk) {
    if (!empty($_SERVER[$hk])) {
        $reqHeaders[$hk] = (string)$_SERVER[$hk];
    }
}

$incomingToken = referralExtractVisitorCookie($_COOKIE);
$destination = '/templates';

try {
    $cfg = loadAppConfig();
    $pdo = null;
    if (($cfg['app_env'] ?? '') === 'test' && str_starts_with((string)($cfg['db_dsn'] ?? ''), 'sqlite:')) {
        $pdo = new PDO((string)$cfg['db_dsn'], null, null, [
            PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
            PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
        ]);
    } elseif ($cfg['db_name'] !== '' && $cfg['db_user'] !== '') {
        assertStagingDatabaseGuard($cfg);
        $dsn = sprintf('mysql:host=%s;port=%d;dbname=%s;charset=utf8mb4', $cfg['db_host'], $cfg['db_port'], $cfg['db_name']);
        $pdo = new PDO($dsn, $cfg['db_user'], $cfg['db_pass'], [
            PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
            PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
            PDO::ATTR_EMULATE_PREPARES => false,
            PDO::ATTR_TIMEOUT => 3,
        ]);
    }
    if ($pdo instanceof PDO) {
        $res = referralHandleRedirectClick($pdo, [
            'partner_slug' => $partnerSlug,
            'campaign_slug' => $campaignSlug,
            'method' => (string)($_SERVER['REQUEST_METHOD'] ?? 'GET'),
            'user_agent' => (string)($_SERVER['HTTP_USER_AGENT'] ?? ''),
            'headers' => $reqHeaders,
            'ip' => (string)($_SERVER['REMOTE_ADDR'] ?? ''),
            'visitor_token' => $incomingToken,
            'has_incoming_cookie' => $incomingToken !== null,
            'cookies_allowed' => true,
            'cfg' => $cfg,
        ]);
        $destination = (string)($res['destination'] ?? '/templates');
        if (!empty($res['set_cookie_token']) && is_string($res['set_cookie_token'])) {
            referralSetVisitorCookie($res['set_cookie_token'], (int)($res['cookie_expires_at'] ?? (time() + REFERRAL_DEFAULT_WINDOW_SECONDS)));
        }
    }
} catch (Throwable $e) {
    // Never break a visitor's shopping experience on referral/DB failure
    if (function_exists('logApiError')) {
        logApiError('referral_redirect_error', $e);
    }
    $destination = '/templates';
}

// Final defense-in-depth open-redirect guard
if ($destination === '' || $destination[0] !== '/' || str_starts_with($destination, '//') || str_starts_with($destination, '/r/') || str_contains($destination, '\\')) {
    $destination = '/templates';
}

http_response_code(302);
header('Location: ' . $destination, true, 302);
exit;
