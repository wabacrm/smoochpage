<?php
declare(strict_types=1);

require_once __DIR__ . '/config.php';
require_once __DIR__ . '/response.php';
require_once __DIR__ . '/db.php';

$vendorAutoload = dirname(__DIR__) . '/vendor/autoload.php';
if (is_file($vendorAutoload)) {
    require_once $vendorAutoload;
}

use Firebase\JWT\JWT;
use Firebase\JWT\Key;

const FIREBASE_JWKS_URL = 'https://www.googleapis.com/robot/v1/metadata/x509/securetoken@system.gserviceaccount.com';

class AuthVerificationException extends RuntimeException {
    public int $httpStatus;
    public string $errorCode;

    public function __construct(string $message, int $httpStatus = 401, string $errorCode = 'unauthorized') {
        parent::__construct($message);
        $this->httpStatus = $httpStatus;
        $this->errorCode = $errorCode;
    }
}

function extractBearerToken(): ?string {
    $header = '';
    if (!empty($_SERVER['HTTP_AUTHORIZATION'])) {
        $header = (string)$_SERVER['HTTP_AUTHORIZATION'];
    } elseif (!empty($_SERVER['REDIRECT_HTTP_AUTHORIZATION'])) {
        $header = (string)$_SERVER['REDIRECT_HTTP_AUTHORIZATION'];
    } elseif (function_exists('apache_request_headers')) {
        $headers = apache_request_headers();
        if (is_array($headers)) {
            foreach ($headers as $k => $v) {
                if (strcasecmp((string)$k, 'Authorization') === 0) {
                    $header = (string)$v;
                    break;
                }
            }
        }
    }

    if ($header === '' || !preg_match('/^\s*Bearer\s+([A-Za-z0-9\-_]+\.[A-Za-z0-9\-_]+\.[A-Za-z0-9\-_]+)\s*$/', $header, $m)) {
        return null;
    }
    return $m[1];
}

function fetchFirebasePublicKeys(bool $forceRefresh = false): array {
    $cacheFile = rtrim(sys_get_temp_dir(), DIRECTORY_SEPARATOR) . DIRECTORY_SEPARATOR . 'smoochpage_firebase_x509_v1.json';

    if (!$forceRefresh && is_file($cacheFile)) {
        $cached = json_decode((string)@file_get_contents($cacheFile), true);
        if (is_array($cached) && !empty($cached['expires_at']) && time() < (int)$cached['expires_at'] && !empty($cached['keys']) && is_array($cached['keys'])) {
            return $cached['keys'];
        }
    }

    $rawBody = false;
    $maxAge = 3600;

    if (function_exists('curl_init')) {
        $ch = curl_init(FIREBASE_JWKS_URL);
        curl_setopt_array($ch, [
            CURLOPT_RETURNTRANSFER => true,
            CURLOPT_TIMEOUT => 6,
            CURLOPT_CONNECTTIMEOUT => 4,
            CURLOPT_HEADER => true,
            CURLOPT_SSL_VERIFYPEER => true,
            CURLOPT_SSL_VERIFYHOST => 2,
        ]);
        $resp = curl_exec($ch);
        $httpCode = (int)curl_getinfo($ch, CURLINFO_HTTP_CODE);
        $headerSize = (int)curl_getinfo($ch, CURLINFO_HEADER_SIZE);
        curl_close($ch);

        if (is_string($resp) && $httpCode === 200 && $headerSize > 0) {
            $respHeaders = substr($resp, 0, $headerSize);
            $rawBody = substr($resp, $headerSize);
            if (preg_match('/Cache-Control:[^\r\n]*max-age=(\d+)/i', $respHeaders, $m)) {
                $maxAge = max(300, min(86400, (int)$m[1]));
            }
        }
    } else {
        $ctx = stream_context_create(['http' => ['timeout' => 6]]);
        $rawBody = @file_get_contents(FIREBASE_JWKS_URL, false, $ctx);
    }

    if (!is_string($rawBody) || $rawBody === '') {
        throw new AuthVerificationException('Unable to fetch Firebase signing keys', 503, 'auth_keys_unavailable');
    }

    $keys = json_decode($rawBody, true);
    if (!is_array($keys) || empty($keys)) {
        throw new AuthVerificationException('Invalid Firebase signing keys response', 503, 'auth_keys_invalid');
    }

    @file_put_contents($cacheFile, json_encode([
        'expires_at' => time() + $maxAge,
        'keys' => $keys,
    ]), LOCK_EX);

    return $keys;
}

function decodeJwtHeaderUnsafe(string $token): array {
    $parts = explode('.', $token);
    if (count($parts) !== 3 || $parts[0] === '' || $parts[1] === '' || $parts[2] === '') {
        throw new AuthVerificationException('Malformed authentication token', 401, 'invalid_token');
    }

    $b64 = strtr($parts[0], '-_', '+/');
    $pad = strlen($b64) % 4;
    if ($pad > 0) {
        $b64 .= str_repeat('=', 4 - $pad);
    }
    $headerJson = base64_decode($b64, true);
    $header = is_string($headerJson) ? json_decode($headerJson, true) : null;
    if (!is_array($header)) {
        throw new AuthVerificationException('Malformed token header', 401, 'invalid_token');
    }
    return $header;
}

function verifyFirebaseTokenClaims(string $token, string $projectId, ?array $overrideKeys = null): object {
    if ($projectId === '') {
        throw new AuthVerificationException('Authentication service is not configured', 503, 'auth_not_configured');
    }
    if (!class_exists(JWT::class)) {
        throw new AuthVerificationException('JWT verification library missing', 500, 'auth_dependency_missing');
    }

    $header = decodeJwtHeaderUnsafe($token);
    $alg = (string)($header['alg'] ?? '');
    $kid = (string)($header['kid'] ?? '');

    if ($alg !== 'RS256' || $kid === '') {
        throw new AuthVerificationException('Unsupported or invalid token algorithm/key', 401, 'invalid_token');
    }

    $keys = $overrideKeys ?? fetchFirebasePublicKeys(false);
    if (!isset($keys[$kid]) && $overrideKeys === null) {
        $keys = fetchFirebasePublicKeys(true);
    }
    if (!isset($keys[$kid]) || !is_string($keys[$kid])) {
        throw new AuthVerificationException('Unknown token signing key', 401, 'invalid_token');
    }

    $prevLeeway = JWT::$leeway;
    JWT::$leeway = 60;
    try {
        $claims = JWT::decode($token, new Key($keys[$kid], 'RS256'));
    } catch (Throwable $e) {
        throw new AuthVerificationException('Invalid or expired authentication token', 401, 'invalid_token');
    } finally {
        JWT::$leeway = $prevLeeway;
    }

    $expectedIss = 'https://securetoken.google.com/' . $projectId;
    $now = time();

    if (($claims->iss ?? '') !== $expectedIss) {
        throw new AuthVerificationException('Invalid token issuer', 401, 'invalid_token');
    }
    if (($claims->aud ?? '') !== $projectId) {
        throw new AuthVerificationException('Invalid token audience', 401, 'invalid_token');
    }
    if (empty($claims->sub) || !is_string($claims->sub) || strlen($claims->sub) > 128) {
        throw new AuthVerificationException('Invalid token subject', 401, 'invalid_token');
    }
    if (!isset($claims->iat) || !is_numeric($claims->iat) || (int)$claims->iat > $now + 300) {
        throw new AuthVerificationException('Invalid token issue time', 401, 'invalid_token');
    }
    if (isset($claims->auth_time) && (!is_numeric($claims->auth_time) || (int)$claims->auth_time > $now + 300)) {
        throw new AuthVerificationException('Invalid token auth time', 401, 'invalid_token');
    }

    return $claims;
}

function verifyFirebaseToken(?string $token = null, ?array $overrideKeys = null): object {
    $rawToken = $token ?? extractBearerToken();
    if ($rawToken === null || $rawToken === '') {
        jsonError(401, 'Authentication required', 'missing_token');
    }

    $cfg = loadAppConfig();
    $projectId = trim((string)($cfg['firebase_project_id'] ?? ''));

    try {
        return verifyFirebaseTokenClaims($rawToken, $projectId, $overrideKeys);
    } catch (AuthVerificationException $e) {
        if ($e->httpStatus >= 500) {
            logApiError('firebase_auth_config_or_jwks', $e);
        }
        jsonError($e->httpStatus, $e->getMessage(), $e->errorCode);
    }
}

function ensureUsersPhotoColumn(PDO $pdo): void {
    static $checked = [];
    $key = spl_object_id($pdo);
    if (!empty($checked[$key])) {
        return;
    }
    $checked[$key] = true;
    $driver = $pdo->getAttribute(PDO::ATTR_DRIVER_NAME);
    try {
        if ($driver === 'sqlite') {
            $cols = $pdo->query('PRAGMA table_info(users)')->fetchAll(PDO::FETCH_ASSOC);
            foreach ($cols as $c) {
                if (($c['name'] ?? '') === 'photo_url') {
                    return;
                }
            }
            $pdo->exec('ALTER TABLE users ADD COLUMN photo_url VARCHAR(500) DEFAULT NULL');
            return;
        }
        $stmt = $pdo->query("SHOW COLUMNS FROM users LIKE 'photo_url'");
        if ($stmt && $stmt->fetch()) {
            return;
        }
        $pdo->exec('ALTER TABLE users ADD COLUMN photo_url VARCHAR(500) DEFAULT NULL');
    } catch (Throwable $e) {
        // Ignore if concurrent request already added the column
    }
}

function syncFirebaseUserToDb(PDO $pdo, object $claims): array {
    $uid = (string)$claims->sub;
    $email = strtolower(sanitizeStringInput($claims->email ?? '', 190));
    $name = sanitizeStringInput($claims->name ?? '', 120);
    $claimsPicture = sanitizeStringInput($claims->picture ?? '', 500);
    $providerRaw = $claims->firebase->sign_in_provider ?? 'password';
    $provider = sanitizeStringInput($providerRaw, 32) ?: 'password';
    $now = time();

    if ($email === '' || !filter_var($email, FILTER_VALIDATE_EMAIL)) {
        throw new AuthVerificationException('Verified email is required on account', 401, 'email_required');
    }

    ensureUsersPhotoColumn($pdo);

    $dispName = $name !== '' ? $name : explode('@', $email)[0];
    $driver = $pdo->getAttribute(PDO::ATTR_DRIVER_NAME);
    $forUpdate = $driver === 'mysql' ? ' FOR UPDATE' : '';

    $startedTx = !$pdo->inTransaction();
    if ($startedTx) {
        $pdo->beginTransaction();
    }

    try {
        $stmt = $pdo->prepare(
            "SELECT id, firebase_uid, auth_provider, name, email, phone, photo_url, is_pro, role FROM users WHERE firebase_uid = ? LIMIT 1{$forUpdate}"
        );
        $stmt->execute([$uid]);
        $user = $stmt->fetch();

        if ($user) {
            $newName = $name !== '' ? $name : (string)$user['name'];
            $existingPhoto = trim((string)($user['photo_url'] ?? ''));
            $effectivePhoto = $existingPhoto !== '' ? $existingPhoto : $claimsPicture;
            $upd = $pdo->prepare(
                'UPDATE users SET email = ?, name = ?, auth_provider = ?, photo_url = ?, last_login = ? WHERE id = ?'
            );
            $upd->execute([$email, $newName, $provider, $effectivePhoto !== '' ? $effectivePhoto : null, $now, $user['id']]);

            if ($startedTx) {
                $pdo->commit();
            }

            return [
                'id' => (string)$user['id'],
                'firebase_uid' => $uid,
                'name' => $newName,
                'email' => $email,
                'phone' => (string)($user['phone'] ?? ''),
                'auth_provider' => $provider,
                'photo_url' => $effectivePhoto !== '' ? $effectivePhoto : null,
                'role' => (string)$user['role'],
                'is_pro' => (bool)$user['is_pro'],
                'is_new_user' => false,
            ];
        }

        // Link legacy pre-Firebase user only if firebase_uid is currently empty
        $emailStmt = $pdo->prepare(
            "SELECT id, firebase_uid, auth_provider, name, email, phone, photo_url, is_pro, role FROM users WHERE email = ? LIMIT 1{$forUpdate}"
        );
        $emailStmt->execute([$email]);
        $legacy = $emailStmt->fetch();

        if ($legacy) {
            if (!empty($legacy['firebase_uid']) && (string)$legacy['firebase_uid'] !== $uid) {
                throw new AuthVerificationException('Email is already linked to another account', 409, 'account_conflict');
            }
            $newName = $name !== '' ? $name : (string)$legacy['name'];
            $existingPhoto = trim((string)($legacy['photo_url'] ?? ''));
            $effectivePhoto = $existingPhoto !== '' ? $existingPhoto : $claimsPicture;
            $upd = $pdo->prepare(
                'UPDATE users SET firebase_uid = ?, auth_provider = ?, name = ?, photo_url = ?, last_login = ? WHERE id = ?'
            );
            $upd->execute([$uid, $provider, $newName, $effectivePhoto !== '' ? $effectivePhoto : null, $now, $legacy['id']]);

            if ($startedTx) {
                $pdo->commit();
            }

            return [
                'id' => (string)$legacy['id'],
                'firebase_uid' => $uid,
                'name' => $newName,
                'email' => $email,
                'phone' => (string)($legacy['phone'] ?? ''),
                'auth_provider' => $provider,
                'photo_url' => $effectivePhoto !== '' ? $effectivePhoto : null,
                'role' => (string)$legacy['role'],
                'is_pro' => (bool)$legacy['is_pro'],
                'is_new_user' => false,
            ];
        }

        $newId = 'usr_' . substr(bin2hex(random_bytes(5)), 0, 10);
        $ins = $pdo->prepare(
            'INSERT INTO users (id, firebase_uid, auth_provider, name, email, photo_url, phone, password_hash, is_pro, role, created_at, last_login)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, 0, ?, ?, ?)'
        );
        $ins->execute([$newId, $uid, $provider, $dispName, $email, $claimsPicture !== '' ? $claimsPicture : null, '', '', 'customer', $now, $now]);

        if ($startedTx) {
            $pdo->commit();
        }

        return [
            'id' => $newId,
            'firebase_uid' => $uid,
            'name' => $dispName,
            'email' => $email,
            'phone' => '',
            'auth_provider' => $provider,
            'photo_url' => $claimsPicture !== '' ? $claimsPicture : null,
            'role' => 'customer',
            'is_pro' => false,
            'is_new_user' => true,
        ];
    } catch (Throwable $e) {
        if ($startedTx && $pdo->inTransaction()) {
            $pdo->rollBack();
        }
        throw $e;
    }
}

function requireFirebaseUser(?PDO $pdo = null): array {
    $claims = verifyFirebaseToken();
    $db = $pdo ?? requireDbConnection();

    try {
        return syncFirebaseUserToDb($db, $claims);
    } catch (AuthVerificationException $e) {
        jsonError($e->httpStatus, $e->getMessage(), $e->errorCode);
    } catch (Throwable $e) {
        logApiError('firebase_user_sync_failed', $e);
        jsonError(500, 'Unable to verify user profile', 'user_sync_failed');
    }
}

function requireAdminUser(?PDO $pdo = null): array {
    $user = requireFirebaseUser($pdo);
    if (($user['role'] ?? 'customer') !== 'admin') {
        jsonError(403, 'Administrator access required', 'forbidden');
    }
    return $user;
}
