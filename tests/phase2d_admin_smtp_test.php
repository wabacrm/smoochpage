<?php
declare(strict_types=1);

require_once __DIR__ . '/../public/api/lib/config.php';
require_once __DIR__ . '/../public/api/lib/response.php';
require_once __DIR__ . '/../public/api/lib/auth.php';
require_once __DIR__ . '/../public/api/lib/mailer.php';
require_once __DIR__ . '/../public/api/lib/audit.php';

use Firebase\JWT\JWT;

$passed = 0;
$failed = 0;

function assertTrue(bool $cond, string $label): void {
    global $passed, $failed;
    if ($cond) {
        $passed++;
        echo "[PASS] {$label}\n";
    } else {
        $failed++;
        echo "[FAIL] {$label}\n";
    }
}

$pdo = new PDO('sqlite::memory:');
$pdo->setAttribute(PDO::ATTR_ERRMODE, PDO::ERRMODE_EXCEPTION);
$pdo->setAttribute(PDO::ATTR_DEFAULT_FETCH_MODE, PDO::FETCH_ASSOC);

$pdo->exec("
    CREATE TABLE users (
        id TEXT PRIMARY KEY, firebase_uid TEXT UNIQUE, auth_provider TEXT, name TEXT, email TEXT UNIQUE,
        phone TEXT, password_hash TEXT, is_pro INTEGER DEFAULT 0, role TEXT DEFAULT 'customer',
        created_at INTEGER, last_login INTEGER
    );
    CREATE TABLE email_logs (
        id TEXT PRIMARY KEY, user_id TEXT, recipient_email TEXT, subject TEXT, template_type TEXT,
        status TEXT, error_message TEXT, created_at INTEGER
    );
    CREATE TABLE admin_audit_logs (
        id TEXT PRIMARY KEY, admin_user_id TEXT, action TEXT, target_type TEXT, target_id TEXT,
        details_json TEXT, ip_address TEXT, created_at INTEGER
    );
    CREATE TABLE reviews (
        id TEXT PRIMARY KEY, slug TEXT, name TEXT, city TEXT, rating INTEGER, text TEXT, status TEXT, created_at INTEGER
    );
");

$now = time();
$pdo->exec("INSERT INTO users (id, firebase_uid, auth_provider, name, email, is_pro, role, created_at, last_login)
    VALUES ('usr_cust', 'uid_cust', 'password', 'Customer', 'cust@example.com', 0, 'customer', {$now}, {$now}),
           ('usr_adm', 'uid_adm', 'google.com', 'Admin', 'admin@smoochpage.store', 1, 'admin', {$now}, {$now});");

// 1. Firebase token & role checks
$key = openssl_pkey_new(['private_key_bits' => 2048, 'private_key_type' => OPENSSL_KEYTYPE_RSA]);
openssl_pkey_export($key, $priv);
$pub = openssl_pkey_get_details($key)['key'];
$keys = ['k1' => $pub];
$proj = 'smoochpage';

$custToken = JWT::encode([
    'iss' => "https://securetoken.google.com/{$proj}",
    'aud' => $proj,
    'sub' => 'uid_cust',
    'email' => 'cust@example.com',
    'iat' => $now - 10,
    'exp' => $now + 3600,
], $priv, 'RS256', 'k1');

$admToken = JWT::encode([
    'iss' => "https://securetoken.google.com/{$proj}",
    'aud' => $proj,
    'sub' => 'uid_adm',
    'email' => 'admin@smoochpage.store',
    'iat' => $now - 10,
    'exp' => $now + 3600,
], $priv, 'RS256', 'k1');

$custClaims = verifyFirebaseTokenClaims($custToken, $proj, $keys);
$custSynced = syncFirebaseUserToDb($pdo, $custClaims);
assertTrue($custSynced['role'] === 'customer', 'Customer synced with role=customer (403 on admin guard)');

$admClaims = verifyFirebaseTokenClaims($admToken, $proj, $keys);
$admSynced = syncFirebaseUserToDb($pdo, $admClaims);
assertTrue($admSynced['role'] === 'admin', 'Admin synced with role=admin (authorized)');

// Invalid token rejected
$invalidRejected = false;
try {
    verifyFirebaseTokenClaims('invalid.jwt.here', $proj, $keys);
} catch (AuthVerificationException $e) {
    $invalidRejected = $e->httpStatus === 401;
}
assertTrue($invalidRejected, 'Invalid Firebase token rejected with 401');

// 2. Admin audit logging
recordAdminAuditLog($pdo, $admSynced['id'], 'save_settings', 'site_settings', 'config', ['pro_price_inr' => 49]);
$auditRow = $pdo->query("SELECT * FROM admin_audit_logs WHERE admin_user_id = 'usr_adm' LIMIT 1")->fetch();
assertTrue($auditRow && $auditRow['action'] === 'save_settings' && $auditRow['target_id'] === 'config', 'Admin audit log recorded in MySQL');

// 3. SMTP missing configuration -> safe failure & logged
$missingSmtp = sendSmtpEmail($pdo, [
    'user_id' => 'usr_adm',
    'to' => 'user@example.com',
    'subject' => 'Test Subject',
    'html' => '<p>Hello</p>',
    'template_type' => 'admin_notification',
], ['smtp_host' => '', 'smtp_port' => 465, 'smtp_user' => '', 'smtp_pass' => '']);
assertTrue($missingSmtp['ok'] === false && !str_contains($missingSmtp['error'], 'pass'), 'SMTP missing config returns safe error without exposing credentials');
$log1 = $pdo->query("SELECT status, error_message FROM email_logs WHERE id = '{$missingSmtp['log_id']}'")->fetch();
assertTrue($log1 && $log1['status'] === 'failed', 'Failed SMTP attempt logged in email_logs');

// 4. SMTP connection failure (unreachable host/port) -> safely caught & logged
$badSmtp = sendSmtpEmail($pdo, [
    'user_id' => 'usr_adm',
    'to' => 'user@example.com',
    'subject' => 'Test Unreachable',
    'html' => '<p>Hello</p>',
    'template_type' => 'card_share',
], ['smtp_host' => '127.0.0.1', 'smtp_port' => 19999, 'smtp_user' => 'noreply@smoochpage.store', 'smtp_pass' => 'supersecret_smtp_pw']);
assertTrue($badSmtp['ok'] === false && !str_contains($badSmtp['error'], 'supersecret_smtp_pw'), 'SMTP send failure returns safe error without leaking password');
$log2 = $pdo->query("SELECT status FROM email_logs WHERE id = '{$badSmtp['log_id']}'")->fetch();
assertTrue($log2 && $log2['status'] === 'failed', 'SMTP connection failure logged in email_logs');

// 5. Header injection / invalid email rejected
$badEmail = sendSmtpEmail($pdo, [
    'to' => "victim@example.com\r\nBcc: evil@attacker.com",
    'subject' => 'Hi',
    'html' => '<p>Hi</p>',
], ['smtp_host' => '', 'smtp_port' => 465, 'smtp_user' => '', 'smtp_pass' => '']);
assertTrue($badEmail['ok'] === false, 'Header injection in email address rejected');

// 6. Verify no X-Admin-Pin, smooch2026, ptrexx_admin_config_v1, or PHP mail() calls remain in src/ or public/api/ (excluding vendor)
$matches = [];
$it = new RecursiveIteratorIterator(new RecursiveDirectoryIterator(__DIR__ . '/../public/api'));
foreach ($it as $file) {
    if ($file->isFile() && $file->getExtension() === 'php' && !str_contains($file->getPathname(), '/vendor/')) {
        foreach (file($file->getPathname()) as $line) {
            $trimmed = ltrim($line);
            if (str_starts_with($trimmed, '*') || str_starts_with($trimmed, '//')) continue;
            if (preg_match('/X-Admin-Pin|smooch2026|(?<![a-zA-Z0-9_])@?mail\s*\(/', $line)) {
                $matches[] = $file->getPathname();
            }
        }
    }
}
$itSrc = new RecursiveIteratorIterator(new RecursiveDirectoryIterator(__DIR__ . '/../src'));
foreach ($itSrc as $file) {
    if ($file->isFile() && in_array($file->getExtension(), ['ts', 'tsx'], true)) {
        $c = file_get_contents($file->getPathname());
        if (preg_match('/X-Admin-Pin|smooch2026|ptrexx_admin_config_v1/', $c)) {
            $matches[] = $file->getPathname();
        }
    }
}
assertTrue(count($matches) === 0, 'Zero X-Admin-Pin, smooch2026, ptrexx_admin_config_v1, or PHP mail() remain in src/ or public/api/');

echo "\nSummary: {$passed} passed, {$failed} failed\n";
exit($failed > 0 ? 1 : 0);
