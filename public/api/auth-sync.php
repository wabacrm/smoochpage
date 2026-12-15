<?php
declare(strict_types=1);

require_once __DIR__ . '/lib/bootstrap.php';
require_once __DIR__ . '/lib/auth.php';
require_once __DIR__ . '/lib/email_engine.php';

requireHttpMethod(['POST']);

$claims = verifyFirebaseToken();
$pdo = requireDbConnection();

try {
    $user = syncFirebaseUserToDb($pdo, $claims);
} catch (AuthVerificationException $e) {
    jsonError($e->httpStatus, $e->getMessage(), $e->errorCode);
} catch (Throwable $e) {
    logApiError('auth_sync_failed', $e);
    jsonError(500, 'Failed to synchronize account', 'auth_sync_failed');
}

emailEngineEnsurePreferences($pdo, (string)$user['id'], (string)$user['email']);
if (!empty($user['is_new_user'])) {
    emailEngineDispatchEvent($pdo, 'user.registered', (string)$user['id'], [
        'user_id' => $user['id'],
        'email' => $user['email'],
        'name' => $user['name'],
    ]);
}

jsonSuccess([
    'authenticated' => true,
    'user' => $user,
]);
