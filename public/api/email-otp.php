<?php
declare(strict_types=1);

require_once __DIR__ . '/lib/bootstrap.php';
require_once __DIR__ . '/lib/mailer.php';
require_once __DIR__ . '/lib/payments.php';

function ensureEmailOtpTable(PDO $pdo): void {
    $driver = $pdo->getAttribute(PDO::ATTR_DRIVER_NAME);
    if ($driver === 'sqlite') {
        $pdo->exec(
            'CREATE TABLE IF NOT EXISTS email_otp_codes (
                id TEXT PRIMARY KEY,
                email TEXT NOT NULL,
                code_hash TEXT NOT NULL,
                attempts INTEGER NOT NULL DEFAULT 0,
                expires_at INTEGER NOT NULL,
                consumed_at INTEGER DEFAULT NULL,
                created_at INTEGER NOT NULL
            )'
        );
        return;
    }

    $pdo->exec(
        'CREATE TABLE IF NOT EXISTS `email_otp_codes` (
            `id` VARCHAR(32) PRIMARY KEY,
            `email` VARCHAR(190) NOT NULL,
            `code_hash` VARCHAR(255) NOT NULL,
            `attempts` INT UNSIGNED NOT NULL DEFAULT 0,
            `expires_at` INT UNSIGNED NOT NULL,
            `consumed_at` INT UNSIGNED DEFAULT NULL,
            `created_at` INT UNSIGNED NOT NULL,
            INDEX `idx_otp_email_created` (`email`, `created_at`)
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci'
    );
}

function getOtpSigningKey(array $cfg): string {
    $secret = trim((string)($cfg['otp_session_secret'] ?? ''));
    if ($secret === '') {
        $secret = trim((string)($cfg['razorpay_key_secret'] ?? ''));
    }
    if ($secret === '') {
        $secret = hash('sha256', (string)($cfg['db_pass'] ?? 'smoochpage_fallback_key') . ':sp_otp_v1');
    }
    return hash('sha256', 'sp_otp_signing_key:' . $secret, true);
}

function issueOtpSessionCookie(string $email, array $cfg, int $now): void {
    $payload = base64_encode(json_encode([
        'email' => strtolower(trim($email)),
        'iat' => $now,
        'exp' => $now + 86400, // 24 hours
    ]));
    $sig = hash_hmac('sha256', $payload, getOtpSigningKey($cfg));
    $token = 'sp_otp_v1.' . $payload . '.' . $sig;
    $isHttps = (!empty($_SERVER['HTTPS']) && $_SERVER['HTTPS'] !== 'off')
        || (($_SERVER['HTTP_X_FORWARDED_PROTO'] ?? '') === 'https');

    setcookie('sp_otp_session', $token, [
        'expires' => $now + 86400,
        'path' => '/',
        'secure' => $isHttps,
        'httponly' => true,
        'samesite' => 'Lax',
    ]);
}

function readOtpSessionEmail(array $cfg, int $now): ?string {
    $raw = (string)($_COOKIE['sp_otp_session'] ?? '');
    if ($raw === '' || strpos($raw, 'sp_otp_v1.') !== 0) {
        return null;
    }
    $parts = explode('.', $raw, 3);
    if (count($parts) !== 3) {
        return null;
    }
    [, $payload, $sig] = $parts;
    $expected = hash_hmac('sha256', $payload, getOtpSigningKey($cfg));
    if (!hash_equals($expected, $sig)) {
        return null;
    }
    $decoded = json_decode((string)base64_decode($payload, true), true);
    if (!is_array($decoded) || empty($decoded['email']) || empty($decoded['exp'])) {
        return null;
    }
    if ((int)$decoded['exp'] < $now) {
        return null;
    }
    return strtolower(trim((string)$decoded['email']));
}

$pdo = requireDbConnection();
ensureEmailOtpTable($pdo);

$action = sanitizeStringInput($_GET['action'] ?? '', 32);
$cfg = loadAppConfig();
$now = time();

if ($action === 'send_otp') {
    requireHttpMethod(['POST']);
    $body = readJsonBody(4096);
    $rawEmail = strtolower(trim((string)($body['email'] ?? '')));
    $email = filter_var($rawEmail, FILTER_VALIDATE_EMAIL);
    if (!$email) {
        jsonError(400, 'Please enter a valid email address.', 'invalid_email');
    }

    // Rate-limit: max 3 OTP codes per email per 10 minutes
    $since = $now - 600;
    $rStmt = $pdo->prepare('SELECT COUNT(*) FROM email_otp_codes WHERE email = ? AND created_at >= ?');
    $rStmt->execute([(string)$email, $since]);
    if ((int)$rStmt->fetchColumn() >= 3) {
        jsonError(429, 'Too many codes requested. Please wait a few minutes and try again.', 'rate_limited');
    }

    $otp = (string)random_int(100000, 999999);
    $codeHash = password_hash($otp, PASSWORD_DEFAULT);
    $id = 'otp_' . substr(bin2hex(random_bytes(8)), 0, 16);
    $expiresAt = $now + 600; // 10 minutes

    $pdo->prepare(
        'INSERT INTO email_otp_codes (id, email, code_hash, attempts, expires_at, created_at)
         VALUES (?, ?, ?, 0, ?, ?)'
    )->execute([$id, (string)$email, $codeHash, $expiresAt, $now]);

    $safeOtp = htmlspecialchars($otp, ENT_QUOTES, 'UTF-8');
    $html = <<<HTML
<div style="font-family:Inter,Arial,sans-serif;max-width:480px;margin:0 auto;padding:28px 24px;background:#ffffff;border:1px solid #f2dbe3;border-radius:18px;color:#1d1218;text-align:center;">
  <div style="font-size:12px;font-weight:700;letter-spacing:0.08em;text-transform:uppercase;color:#c8385a;margin-bottom:8px;">SmoochPage Verification</div>
  <h1 style="font-size:22px;margin:0 0 10px;color:#1d1218;">Your Login Code</h1>
  <p style="font-size:14px;color:#5a404c;line-height:1.5;margin:0 0 22px;">
    Enter this 6-digit code to verify your email and access your purchased SmoochPage gifts. It expires in 10 minutes.
  </p>
  <div style="display:inline-block;padding:16px 32px;border-radius:14px;background:#fff1f5;border:2px solid #f6c2d3;font-size:32px;font-weight:800;letter-spacing:0.25em;color:#c8385a;">
    {$safeOtp}
  </div>
  <p style="font-size:12px;color:#8a727d;margin:22px 0 0;">
    If you didn&apos;t request this code, you can safely ignore this email.
  </p>
</div>
HTML;

    $mailRes = sendSmtpEmail($pdo, [
        'to' => (string)$email,
        'subject' => "{$otp} is your SmoochPage verification code",
        'html' => $html,
        'text' => "Your SmoochPage verification code is {$otp}. It expires in 10 minutes.",
        'template_type' => 'email_otp',
    ]);

    if (empty($mailRes['ok'])) {
        jsonError(502, 'Could not send verification email right now. Please try again or use Google sign-in.', 'email_send_failed');
    }

    jsonSuccess([
        'sent' => true,
        'email' => (string)$email,
        'expires_in' => 600,
    ]);
}

if ($action === 'verify_otp') {
    requireHttpMethod(['POST']);
    $body = readJsonBody(4096);
    $rawEmail = strtolower(trim((string)($body['email'] ?? '')));
    $email = filter_var($rawEmail, FILTER_VALIDATE_EMAIL);
    $code = preg_replace('/\D+/', '', (string)($body['code'] ?? '')) ?: '';

    if (!$email || strlen($code) !== 6) {
        jsonError(400, 'Please enter your valid email and 6-digit verification code.', 'invalid_input');
    }

    $stmt = $pdo->prepare(
        'SELECT * FROM email_otp_codes
         WHERE email = ? AND consumed_at IS NULL AND expires_at >= ?
         ORDER BY created_at DESC LIMIT 1'
    );
    $stmt->execute([(string)$email, $now]);
    $row = $stmt->fetch();
    if (!$row) {
        jsonError(400, 'Code expired or not found. Please request a new code.', 'otp_expired');
    }
    if ((int)$row['attempts'] >= 5) {
        jsonError(429, 'Too many wrong attempts. Please request a new code.', 'otp_locked');
    }

    if (!password_verify($code, (string)$row['code_hash'])) {
        $pdo->prepare('UPDATE email_otp_codes SET attempts = attempts + 1 WHERE id = ?')
            ->execute([(string)$row['id']]);
        jsonError(400, 'Incorrect code. Please check your email and try again.', 'otp_mismatch');
    }

    $pdo->prepare('UPDATE email_otp_codes SET consumed_at = ? WHERE id = ?')
        ->execute([$now, (string)$row['id']]);

    issueOtpSessionCookie((string)$email, $cfg, $now);

    $orders = [];
    try {
        $oStmt = $pdo->prepare(
            'SELECT order_id, template_slug, amount_paise, status, created_at
             FROM orders WHERE LOWER(user_email) = ? AND status = \'paid\'
             ORDER BY created_at DESC LIMIT 20'
        );
        $oStmt->execute([(string)$email]);
        $orders = $oStmt->fetchAll() ?: [];
    } catch (Throwable $e) {
        $orders = [];
    }

    jsonSuccess([
        'verified' => true,
        'email' => (string)$email,
        'orders' => $orders,
    ]);
}

if ($action === 'check_session') {
    requireHttpMethod(['GET']);
    $email = readOtpSessionEmail($cfg, $now);
    if ($email === null) {
        jsonError(401, 'No verified email session active.', 'unauthenticated');
    }

    $orders = [];
    try {
        $oStmt = $pdo->prepare(
            'SELECT order_id, template_slug, amount_paise, status, created_at
             FROM orders WHERE LOWER(user_email) = ? AND status = \'paid\'
             ORDER BY created_at DESC LIMIT 20'
        );
        $oStmt->execute([$email]);
        $orders = $oStmt->fetchAll() ?: [];
    } catch (Throwable $e) {
        $orders = [];
    }

    jsonSuccess([
        'verified' => true,
        'email' => $email,
        'orders' => $orders,
    ]);
}

jsonError(400, 'Unsupported action', 'invalid_action');
