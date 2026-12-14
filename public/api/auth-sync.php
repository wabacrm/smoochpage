<?php
declare(strict_types=1);

require_once __DIR__ . '/lib/bootstrap.php';
require_once __DIR__ . '/lib/auth.php';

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

jsonSuccess([
    'authenticated' => true,
    'user' => $user,
]);
