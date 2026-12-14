<?php
declare(strict_types=1);

require_once __DIR__ . '/lib/bootstrap.php';

requireHttpMethod(['GET']);

$pdo = requireDbConnection();
$pdo->query('SELECT 1')->fetchColumn();

jsonSuccess([
    'service' => 'smoochpage-api',
    'database' => 'connected',
    'timestamp' => time(),
]);
