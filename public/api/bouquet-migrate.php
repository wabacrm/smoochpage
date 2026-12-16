<?php
declare(strict_types=1);

require_once __DIR__ . '/lib/bootstrap.php';

requireHttpMethod(['POST']);

$cfg = loadAppConfig();
$secret = trim((string)($cfg['template_signing_secret'] ?? ''));
if ($secret === '') {
    jsonError(500, 'Deployment migration secret not configured', 'migration_secret_missing');
}

$rawBody = file_get_contents('php://input');
if (!is_string($rawBody)) {
    $rawBody = '';
}

$tsHeader = trim((string)($_SERVER['HTTP_X_DEPLOY_TIMESTAMP'] ?? ''));
$sigHeader = trim((string)($_SERVER['HTTP_X_DEPLOY_SIGNATURE'] ?? ''));

if ($tsHeader === '' || !ctype_digit($tsHeader)) {
    jsonError(403, 'Missing or invalid deploy timestamp', 'invalid_timestamp');
}
$ts = (int)$tsHeader;
if (abs(time() - $ts) > 300) {
    jsonError(403, 'Deploy signature expired', 'expired_signature');
}

$expected = hash_hmac('sha256', $tsHeader . ':' . $rawBody, $secret);
if ($sigHeader === '' || !hash_equals($expected, $sigHeader)) {
    jsonError(403, 'Invalid deploy signature', 'invalid_signature');
}

$pdo = requireDbConnection();
$dbName = (string)($cfg['db_name'] ?? 'u633762037_db');

// 1. Determine protected backup directory (prefer outside webroot)
$outsideDir = dirname(__DIR__, 2) . '/smoochpage-backups';
$fallbackDir = __DIR__ . '/storage/backups';
$backupDir = null;
$backupScope = 'outside_webroot';

if (is_dir($outsideDir) || @mkdir($outsideDir, 0750, true)) {
    if (is_writable($outsideDir)) {
        $backupDir = $outsideDir;
    }
}
if ($backupDir === null) {
    if (!is_dir($fallbackDir)) {
        @mkdir($fallbackDir, 0750, true);
    }
    if (is_dir($fallbackDir) && is_writable($fallbackDir)) {
        $backupDir = $fallbackDir;
        $backupScope = 'protected_storage';
    }
}
if ($backupDir === null) {
    jsonError(500, 'No writable protected backup directory available', 'backup_dir_unavailable');
}

// 2. Create and validate pre-migration SQL backup
$stamp = gmdate('Ymd_His');
$backupFile = $backupDir . '/backup_' . preg_replace('/[^a-zA-Z0-9_]/', '', $dbName) . '_' . $stamp . '.sql';

$tables = $pdo->query('SHOW TABLES')->fetchAll(PDO::FETCH_COLUMN);
$fh = @fopen($backupFile, 'wb');
if ($fh === false) {
    jsonError(500, 'Failed to open backup file for writing', 'backup_open_failed');
}

fwrite($fh, "-- SmoochPage pre-migration backup ({$stamp} UTC)\nSET FOREIGN_KEY_CHECKS=0;\n\n");
foreach ($tables as $tbl) {
    $tblName = (string)$tbl;
    if (preg_match('/^[A-Za-z0-9_]+$/', $tblName) !== 1) {
        continue;
    }
    $createRow = $pdo->query("SHOW CREATE TABLE `{$tblName}`")->fetch(PDO::FETCH_ASSOC);
    $createSql = (string)($createRow['Create Table'] ?? '');
    if ($createSql !== '') {
        fwrite($fh, "DROP TABLE IF EXISTS `{$tblName}`;\n{$createSql};\n\n");
    }
    $sel = $pdo->query("SELECT * FROM `{$tblName}`");
    while ($row = $sel->fetch(PDO::FETCH_ASSOC)) {
        $cols = array_map(static fn(string $c): string => '`' . $c . '`', array_keys($row));
        $vals = array_map(static function ($v) use ($pdo): string {
            if ($v === null) {
                return 'NULL';
            }
            return $pdo->quote((string)$v);
        }, array_values($row));
        fwrite($fh, "INSERT INTO `{$tblName}` (" . implode(',', $cols) . ") VALUES (" . implode(',', $vals) . ");\n");
    }
    fwrite($fh, "\n");
}
fwrite($fh, "SET FOREIGN_KEY_CHECKS=1;\n");
fclose($fh);
@chmod($backupFile, 0640);

$backupBytes = (int)@filesize($backupFile);
$headSample = (string)@file_get_contents($backupFile, false, null, 0, 8192);
if ($backupBytes < 60 || (count($tables) > 0 && strpos($headSample, 'CREATE TABLE') === false)) {
    @unlink($backupFile);
    jsonError(500, 'Backup validation failed; aborting migration', 'backup_validation_failed');
}

// 3. Apply idempotent Bouquet Studio migration
$migrationPath = __DIR__ . '/migrations/bouquet-studio-migration.sql';
if (!is_file($migrationPath)) {
    jsonError(500, 'Migration SQL file missing on server', 'migration_file_missing');
}
$sqlRaw = (string)file_get_contents($migrationPath);
$lines = preg_split('/\R/', $sqlRaw) ?: [];
$cleaned = implode("\n", array_filter($lines, static fn(string $l): bool => !str_starts_with(ltrim($l), '--')));
$statements = array_filter(array_map('trim', explode(';', $cleaned)), static fn(string $s): bool => $s !== '');

foreach ($statements as $stmtSql) {
    $pdo->exec($stmtSql);
}

// 4. Verify required tables, engine, collation, and columns
$requiredSchema = [
    'bouquet_creations' => [
        'id', 'user_id', 'owner_uid', 'recipient_slug', 'sender_name', 'recipient_name',
        'dedication_message', 'stationery_id', 'bouquet_json', 'audio_url', 'audio_mime',
        'audio_bytes', 'pin_enabled', 'pin_hash', 'piece_count', 'price_paise',
        'custom_url_paise', 'razorpay_order_id', 'razorpay_payment_id', 'payment_status',
        'is_published', 'published_at', 'expires_at', 'reconciliation_note', 'created_at', 'updated_at',
    ],
    'bouquet_orders' => [
        'order_id', 'bouquet_id', 'user_id', 'amount_paise', 'currency', 'status',
        'payment_id', 'razorpay_signature', 'failure_reason', 'refund_id', 'refunded_at',
        'created_at', 'paid_at',
    ],
    'bouquet_unlock_attempts' => [
        'attempt_key', 'bouquet_id', 'ip_hash', 'failed_count', 'first_failed_at', 'last_failed_at', 'locked_until',
    ],
    'bouquet_webhook_logs' => [
        'id', 'event_id', 'event_type', 'order_id', 'payment_id', 'signature_valid',
        'payload_json', 'processed_status', 'created_at',
    ],
];

$verifiedTables = [];
foreach ($requiredSchema as $tableName => $requiredCols) {
    $statusRow = $pdo->query("SHOW TABLE STATUS LIKE " . $pdo->quote($tableName))->fetch(PDO::FETCH_ASSOC);
    if (!$statusRow) {
        jsonError(500, "Required table missing after migration: {$tableName}", 'table_missing');
    }
    $engine = (string)($statusRow['Engine'] ?? '');
    $collation = (string)($statusRow['Collation'] ?? '');
    if (strcasecmp($engine, 'InnoDB') !== 0 || strcasecmp($collation, 'utf8mb4_unicode_ci') !== 0) {
        jsonError(500, "Table {$tableName} has unexpected engine/collation ({$engine}/{$collation})", 'table_engine_mismatch');
    }
    $actualCols = $pdo->query("DESCRIBE `{$tableName}`")->fetchAll(PDO::FETCH_COLUMN);
    $missingCols = array_values(array_diff($requiredCols, $actualCols));
    if (count($missingCols) > 0) {
        jsonError(500, "Table {$tableName} missing columns: " . implode(', ', $missingCols), 'columns_missing');
    }
    $verifiedTables[] = [
        'table' => $tableName,
        'engine' => $engine,
        'collation' => $collation,
        'column_count' => count($actualCols),
    ];
}

// 5. Ensure storage directory & .htaccess protection exist
$audioDir = __DIR__ . '/storage/bouquet_audio';
if (!is_dir($audioDir)) {
    @mkdir($audioDir, 0750, true);
}
$storageHtaccess = is_file(__DIR__ . '/storage/.htaccess');

jsonSuccess([
    'backup' => [
        'scope' => $backupScope,
        'file' => basename($backupFile),
        'bytes' => $backupBytes,
        'existing_tables_backed_up' => count($tables),
    ],
    'verified_tables' => $verifiedTables,
    'storage' => [
        'audio_dir_ready' => is_dir($audioDir) && is_writable($audioDir),
        'htaccess_present' => $storageHtaccess,
    ],
]);
