<?php
function getDbConnection(): ?PDO {
    static $pdo = null;
    static $attempted = false;
    if ($attempted) return $pdo;
    $attempted = true;

    $configPath = __DIR__ . '/config.php';
    $config = file_exists($configPath) ? require $configPath : [];
    $host = $config['db_host'] ?? getenv('DB_HOST') ?: 'localhost';
    $name = $config['db_name'] ?? getenv('DB_NAME') ?: '';
    $user = $config['db_user'] ?? getenv('DB_USER') ?: '';
    $pass = $config['db_pass'] ?? getenv('DB_PASS') ?: '';

    if (!$name || !$user) {
        return null;
    }

    try {
        $dsn = "mysql:host={$host};dbname={$name};charset=utf8mb4";
        $pdo = new PDO($dsn, $user, $pass, [
            PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
            PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
        ]);
        return $pdo;
    } catch (Throwable $e) {
        return null;
    }
}
