<?php
declare(strict_types=1);

require_once __DIR__ . '/../public/api/lib/config.php';
require_once __DIR__ . '/../public/api/lib/response.php';
require_once __DIR__ . '/../public/api/lib/auth.php';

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

function assertThrowsAuth(callable $fn, string $label): void {
    global $passed, $failed;
    try {
        $fn();
        $failed++;
        echo "[FAIL] {$label} (expected AuthVerificationException, none thrown)\n";
    } catch (AuthVerificationException $e) {
        $passed++;
        echo "[PASS] {$label} -> {$e->httpStatus} ({$e->getMessage()})\n";
    } catch (Throwable $e) {
        $failed++;
        echo "[FAIL] {$label} (unexpected exception: {$e->getMessage()})\n";
    }
}

// Generate two ephemeral RSA-2048 keypairs for signing & signature-mismatch testing
$key1 = openssl_pkey_new(['private_key_bits' => 2048, 'private_key_type' => OPENSSL_KEYTYPE_RSA]);
$key2 = openssl_pkey_new(['private_key_bits' => 2048, 'private_key_type' => OPENSSL_KEYTYPE_RSA]);
openssl_pkey_export($key1, $priv1);
openssl_pkey_export($key2, $priv2);
$pub1 = openssl_pkey_get_details($key1)['key'];
$overrideKeys = ['kid-test-1' => $pub1];

$projectId = 'smoochpage-test-proj';
$now = time();

$baseClaims = [
    'iss' => "https://securetoken.google.com/{$projectId}",
    'aud' => $projectId,
    'sub' => 'firebase_uid_abc123',
    'email' => 'Aditi@Example.com',
    'name' => 'Aditi',
    'role' => 'admin', // attempted role escalation claim — must be ignored!
    'iat' => $now - 10,
    'auth_time' => $now - 10,
    'exp' => $now + 3600,
    'firebase' => ['sign_in_provider' => 'google.com'],
];

// 1. Malformed token
assertThrowsAuth(fn() => verifyFirebaseTokenClaims('not.a.jwt', $projectId, $overrideKeys), 'Malformed token rejected');

// 2. Unsigned / alg=none token
$noneHdr = rtrim(strtr(base64_encode('{"alg":"none","kid":"kid-test-1"}'), '+/', '-_'), '=');
$nonePay = rtrim(strtr(base64_encode(json_encode($baseClaims)), '+/', '-_'), '=');
assertThrowsAuth(fn() => verifyFirebaseTokenClaims("{$noneHdr}.{$nonePay}.sig", $projectId, $overrideKeys), 'Unsigned alg=none token rejected');

// 3. Invalid signature (signed with key2, verified with key1)
$badSigToken = JWT::encode($baseClaims, $priv2, 'RS256', 'kid-test-1');
assertThrowsAuth(fn() => verifyFirebaseTokenClaims($badSigToken, $projectId, $overrideKeys), 'Invalid signature rejected');

// 4. Wrong audience / project
$wrongAudClaims = array_merge($baseClaims, ['aud' => 'other-project']);
$wrongAudToken = JWT::encode($wrongAudClaims, $priv1, 'RS256', 'kid-test-1');
assertThrowsAuth(fn() => verifyFirebaseTokenClaims($wrongAudToken, $projectId, $overrideKeys), 'Wrong Firebase audience rejected');

// 5. Expired token (beyond 60s leeway)
$expClaims = array_merge($baseClaims, ['exp' => $now - 180]);
$expToken = JWT::encode($expClaims, $priv1, 'RS256', 'kid-test-1');
assertThrowsAuth(fn() => verifyFirebaseTokenClaims($expToken, $projectId, $overrideKeys), 'Expired token rejected');

// 6. Missing projectId configuration
$validToken = JWT::encode($baseClaims, $priv1, 'RS256', 'kid-test-1');
assertThrowsAuth(fn() => verifyFirebaseTokenClaims($validToken, '', $overrideKeys), 'Missing projectId config rejected');

// 7. Valid token
$claims = verifyFirebaseTokenClaims($validToken, $projectId, $overrideKeys);
assertTrue($claims->sub === 'firebase_uid_abc123', 'Valid token returns verified UID');
assertTrue(($claims->firebase->sign_in_provider ?? '') === 'google.com', 'Valid token preserves sign_in_provider');

// 8-10. User sync tests using in-memory SQLite PDO matching Phase 2A `users` schema
$pdo = new PDO('sqlite::memory:');
$pdo->setAttribute(PDO::ATTR_ERRMODE, PDO::ERRMODE_EXCEPTION);
$pdo->setAttribute(PDO::ATTR_DEFAULT_FETCH_MODE, PDO::FETCH_ASSOC);
$pdo->exec("
    CREATE TABLE users (
        id TEXT PRIMARY KEY,
        firebase_uid TEXT UNIQUE,
        auth_provider TEXT NOT NULL DEFAULT 'email',
        name TEXT NOT NULL,
        email TEXT NOT NULL UNIQUE,
        phone TEXT DEFAULT '',
        password_hash TEXT DEFAULT '',
        is_pro INTEGER NOT NULL DEFAULT 0,
        role TEXT NOT NULL DEFAULT 'customer',
        created_at INTEGER NOT NULL,
        last_login INTEGER NOT NULL
    )
");

// New user sync + attempted role escalation
$synced1 = syncFirebaseUserToDb($pdo, $claims);
assertTrue($synced1['is_new_user'] === true, 'New user sync creates user');
assertTrue($synced1['email'] === 'aditi@example.com', 'Email normalized to lowercase');
assertTrue($synced1['role'] === 'customer', 'Attempted role escalation ignored (stays customer)');

// Duplicate sync (idempotent)
$synced2 = syncFirebaseUserToDb($pdo, $claims);
assertTrue($synced2['is_new_user'] === false, 'Duplicate sync marks is_new_user=false');
assertTrue($synced2['id'] === $synced1['id'], 'Duplicate sync keeps same user id');
$count = (int)$pdo->query('SELECT COUNT(*) FROM users')->fetchColumn();
assertTrue($count === 1, 'Duplicate sync does not create duplicate row');

// Existing admin role must NEVER be overwritten on sync
$pdo->exec("INSERT INTO users (id, firebase_uid, auth_provider, name, email, is_pro, role, created_at, last_login)
            VALUES ('usr_admin1', 'uid_admin_999', 'password', 'Mohit', 'admin@smoochpage.store', 1, 'admin', 1700000000, 1700000000)");
$adminClaims = (object)[
    'sub' => 'uid_admin_999',
    'email' => 'admin@smoochpage.store',
    'name' => 'Mohit Admin',
    'firebase' => (object)['sign_in_provider' => 'password'],
];
$syncedAdmin = syncFirebaseUserToDb($pdo, $adminClaims);
assertTrue($syncedAdmin['role'] === 'admin', 'Existing admin role preserved during sync');
assertTrue($syncedAdmin['is_pro'] === true, 'Existing is_pro preserved during sync');

echo "\nSummary: {$passed} passed, {$failed} failed\n";
exit($failed > 0 ? 1 : 0);
