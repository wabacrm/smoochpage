<?php
declare(strict_types=1);

require_once __DIR__ . '/config.php';
require_once __DIR__ . '/response.php';

/**
 * Strict safeguard: when running in staging mode, refuses any database other
 * than `u633762037_test` so staging operations can never touch `u633762037_db`.
 */
function assertStagingDatabaseGuard(array $cfg): void {
    $env = strtolower(trim((string)($cfg['app_env'] ?? 'production')));
    if ($env === 'staging') {
        $dbName = trim((string)($cfg['db_name'] ?? ''));
        if ($dbName !== 'u633762037_test') {
            throw new RuntimeException('Staging safeguard: refusing non-staging database');
        }
    }
}

/**
 * Strict PDO MySQL connection provider.
 * MySQL is the single source of truth; silent JSON fallback is disabled.
 */
function requireDbConnection(): PDO {
    static $pdo = null;
    if ($pdo instanceof PDO) {
        return $pdo;
    }

    $cfg = loadAppConfig();
    if (($cfg['app_env'] ?? '') === 'test' && str_starts_with((string)($cfg['db_dsn'] ?? ''), 'sqlite:')) {
        $pdo = new PDO((string)$cfg['db_dsn'], null, null, [
            PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
            PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
        ]);
        $pdo->exec('PRAGMA busy_timeout = 5000');
        return $pdo;
    }
    if ($cfg['db_name'] === '' || $cfg['db_user'] === '') {
        logApiError('db_config_missing');
        jsonError(503, 'Database service is not configured', 'db_unavailable');
    }

    try {
        assertStagingDatabaseGuard($cfg);
    } catch (RuntimeException $e) {
        logApiError('staging_db_guard_blocked', $e, ['db' => $cfg['db_name']]);
        jsonError(503, 'Staging database safeguard blocked connection', 'staging_db_guard_blocked');
    }

    $dsn = sprintf(
        'mysql:host=%s;port=%d;dbname=%s;charset=utf8mb4',
        $cfg['db_host'],
        $cfg['db_port'],
        $cfg['db_name']
    );

    try {
        $pdo = new PDO($dsn, $cfg['db_user'], $cfg['db_pass'], [
            PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
            PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
            PDO::ATTR_EMULATE_PREPARES => false,
            PDO::ATTR_TIMEOUT => 5,
        ]);
        return $pdo;
    } catch (Throwable $e) {
        logApiError('db_connect_failed', $e, ['host' => $cfg['db_host'], 'db' => $cfg['db_name']]);
        jsonError(503, 'Database service temporarily unavailable', 'db_unavailable');
    }
}
