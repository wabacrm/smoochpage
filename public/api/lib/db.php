<?php
declare(strict_types=1);

require_once __DIR__ . '/config.php';
require_once __DIR__ . '/response.php';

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
    if ($cfg['db_name'] === '' || $cfg['db_user'] === '') {
        logApiError('db_config_missing');
        jsonError(503, 'Database service is not configured', 'db_unavailable');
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
