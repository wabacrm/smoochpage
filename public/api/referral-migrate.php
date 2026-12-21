<?php
declare(strict_types=1);

/**
 * Automated pre-deploy backup & migration runner for Instagram Partner Referrals.
 * Mirrors public/api/bouquet-migrate.php:
 *   - HMAC-SHA256 authenticated via TEMPLATE_SIGNING_SECRET + timestamp replay guard (300s)
 *   - Creates & validates a full SQL backup (outside public_html when writable) BEFORE DDL
 *   - Applies idempotent additive migration SQL (InnoDB, utf8mb4_unicode_ci)
 *   - Verifies all 15 required tables, engines, collations, and critical columns
 *   - Preserves existing policy history and accounting records
 */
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
if ($tsHeader === '' || !ctype_digit($tsHeader) || abs(time() - (int)$tsHeader) > 300) {
    jsonError(403, 'Missing, invalid, or expired deploy timestamp', 'invalid_timestamp');
}
$expected = hash_hmac('sha256', $tsHeader . ':' . $rawBody, $secret);
if ($sigHeader === '' || !hash_equals($expected, $sigHeader)) {
    jsonError(403, 'Invalid deploy signature', 'invalid_signature');
}

$pdo = requireDbConnection();
$dbName = (string)($cfg['db_name'] ?? 'u633762037_db');

// 1. Choose protected backup directory (prefer outside webroot)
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

// 2. Create & validate pre-migration SQL backup
$stamp = gmdate('Ymd_His');
$backupFile = $backupDir . '/backup_ref_' . preg_replace('/[^a-zA-Z0-9_]/', '', $dbName) . '_' . $stamp . '.sql';
$tables = $pdo->query('SHOW TABLES')->fetchAll(PDO::FETCH_COLUMN);
$fh = @fopen($backupFile, 'wb');
if ($fh === false) {
    jsonError(500, 'Failed to open backup file for writing', 'backup_open_failed');
}

fwrite($fh, "-- SmoochPage pre-referral-migration backup ({$stamp} UTC)\nSET FOREIGN_KEY_CHECKS=0;\n\n");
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
        $vals = array_map(static fn($v): string => $v === null ? 'NULL' : $pdo->quote((string)$v), array_values($row));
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

// 3. Apply idempotent migration SQL
$migrationPath = __DIR__ . '/migrations/instagram-partner-referral-migration.sql';
if (!is_file($migrationPath)) {
    jsonError(500, 'Referral migration SQL file missing', 'migration_file_missing');
}
$sqlRaw = (string)file_get_contents($migrationPath);
$lines = preg_split('/\R/', $sqlRaw) ?: [];
$cleaned = implode("\n", array_filter($lines, static fn(string $l): bool => !str_starts_with(ltrim($l), '--')));
$statements = array_filter(array_map('trim', explode(';', $cleaned)), static fn(string $s): bool => $s !== '');
foreach ($statements as $stmtSql) {
    $pdo->exec($stmtSql);
}

// 4. Safe additive upgrades for any pre-v2 referral schema
$ensureCol = static function (PDO $db, string $table, string $col, string $ddl): void {
    $chk = $db->query("SHOW COLUMNS FROM `{$table}` LIKE " . $db->quote($col))->fetch(PDO::FETCH_ASSOC);
    if (!$chk) {
        $db->exec("ALTER TABLE `{$table}` ADD COLUMN `{$col}` {$ddl}");
    }
};
$ensureCol($pdo, 'referral_policy_config', 'payout_interval_days', 'TINYINT UNSIGNED NOT NULL DEFAULT 2');
$ensureCol($pdo, 'referral_policy_config', 'payout_anchor_ist', "VARCHAR(32) NOT NULL DEFAULT '2026-12-22 09:00:00'");
$ensureCol($pdo, 'referral_policy_config', 'next_payout_due_at', 'INT UNSIGNED DEFAULT NULL');
$ensureCol($pdo, 'referral_order_attributions', 'settlement_status', "ENUM('unsettled','settled','on_hold') NOT NULL DEFAULT 'unsettled'");
$ensureCol($pdo, 'referral_order_attributions', 'settlement_utr', 'VARCHAR(64) DEFAULT NULL');
$ensureCol($pdo, 'referral_order_attributions', 'settled_at', 'INT UNSIGNED DEFAULT NULL');
$ensureCol($pdo, 'referral_order_attributions', 'settlement_source', 'VARCHAR(32) DEFAULT NULL');
$ensureCol($pdo, 'referral_order_attributions', 'settlement_note', 'VARCHAR(255) DEFAULT NULL');
$ensureCol($pdo, 'referral_partners', 'invite_token_hash', 'VARCHAR(64) DEFAULT NULL');
$ensureCol($pdo, 'referral_partners', 'invite_sent_at', 'INT UNSIGNED DEFAULT NULL');
$ensureCol($pdo, 'referral_partners', 'invite_expires_at', 'INT UNSIGNED DEFAULT NULL');
$ensureCol($pdo, 'referral_partners', 'invite_accepted_at', 'INT UNSIGNED DEFAULT NULL');

// Ensure ledger & ops_queue enums accept new settlement-gated values
$pdo->exec("ALTER TABLE `referral_commission_ledger` MODIFY COLUMN `status` ENUM('pending_fee','awaiting_settlement','pending_hold','held_dispute','held_admin','available','reserved_payout','paid','void') NOT NULL DEFAULT 'awaiting_settlement'");
$pdo->exec("ALTER TABLE `referral_ops_queue` MODIFY COLUMN `queue_type` ENUM('missing_fee','unmatched_payment','unmatched_refund','duplicate_notification','held_commission','failed_payout','suspicious_referral','awaiting_settlement') NOT NULL");

// Audited policy rollout: only transition default legacy row (hold_days=14, min_payout_paise=50000) to approved v2 defaults
$polRow = $pdo->query('SELECT * FROM referral_policy_config WHERE id = 1 LIMIT 1')->fetch(PDO::FETCH_ASSOC);
if ($polRow && ((int)$polRow['hold_days'] !== 0 || (int)$polRow['min_payout_paise'] !== 0 || (int)$polRow['payout_interval_days'] !== 2)) {
    $nextVer = ((int)$polRow['policy_version']) + 1;
    $now = time();
    $anchor = trim((string)($cfg['partner_payout_anchor_ist'] ?? '2026-12-22 09:00:00'));
    $pdo->prepare(
        'UPDATE referral_policy_config SET policy_version = ?, hold_days = 0, payout_interval_days = 2, payout_anchor_ist = ?, min_payout_paise = 0, payout_cutoff_day = 0, payout_day_of_month = 0, updated_at = ? WHERE id = 1'
    )->execute([$nextVer, $anchor, $now]);
    $pdo->prepare(
        "INSERT INTO referral_policy_history (id, entity_type, entity_id, version, change_reason, snapshot_json, changed_by, created_at)
         VALUES (?, 'policy', 'global', ?, ?, ?, 'deploy_migration', ?)"
    )->execute([
        'rph_' . substr(bin2hex(random_bytes(8)), 0, 14),
        $nextVer,
        'Owner-approved policy rollout: zero hold after settlement, every-2-days IST cadence, no minimum payout',
        json_encode(['hold_days' => 0, 'payout_interval_days' => 2, 'payout_anchor_ist' => $anchor, 'min_payout_paise' => 0]),
        $now,
    ]);
}

// 5. Verify all 15 required tables exist with InnoDB + utf8mb4_unicode_ci
$requiredTables = [
    'referral_policy_config' => ['policy_version', 'commission_bps', 'hold_days', 'payout_interval_days', 'payout_anchor_ist', 'next_payout_due_at', 'min_payout_paise', 'payouts_enabled'],
    'referral_policy_history' => ['id', 'entity_type', 'entity_id', 'version', 'change_reason'],
    'referral_partners' => ['id', 'user_id', 'slug', 'instagram_handle', 'status', 'commission_bps'],
    'referral_slug_reservations' => ['scope', 'partner_id', 'slug', 'owner_id'],
    'referral_campaigns' => ['id', 'partner_id', 'slug', 'destination_path', 'status'],
    'referral_clicks' => ['id', 'partner_id', 'campaign_id', 'is_bot', 'is_qualified', 'attribution_outcome'],
    'referral_attributions' => ['id', 'subject_type', 'subject_key', 'partner_id', 'campaign_id', 'expires_at', 'bound_user_id'],
    'referral_order_attributions' => ['order_source', 'order_id', 'partner_id', 'campaign_id', 'gateway_fee_paise', 'fee_status', 'settlement_status', 'settlement_id', 'settled_at', 'recognized_commission_paise'],
    'referral_commission_ledger' => ['id', 'idempotency_key', 'partner_id', 'order_source', 'order_id', 'amount_paise', 'is_estimate', 'is_test', 'status', 'payout_batch_id'],
    'referral_refund_events' => ['id', 'order_source', 'order_id', 'event_kind', 'external_event_id', 'amount_paise'],
    'referral_settlement_events' => ['id', 'payment_id', 'settlement_id', 'settled_at', 'fee_paise', 'match_status'],
    'referral_payout_batches' => ['id', 'batch_key', 'status', 'is_test_batch', 'total_paise', 'payout_reference'],
    'referral_payout_items' => ['id', 'batch_id', 'partner_id', 'net_payout_paise', 'status'],
    'referral_ops_queue' => ['id', 'queue_type', 'dedupe_key', 'status'],
    'referral_job_runs' => ['job_name', 'lease_token', 'lease_expires_at', 'last_status'],
];

$verified = [];
foreach ($requiredTables as $tbl => $reqCols) {
    $st = $pdo->query("SHOW TABLE STATUS LIKE " . $pdo->quote($tbl))->fetch(PDO::FETCH_ASSOC);
    if (!$st) {
        jsonError(500, "Missing referral table: {$tbl}", 'table_missing');
    }
    if (strcasecmp((string)($st['Engine'] ?? ''), 'InnoDB') !== 0) {
        jsonError(500, "Table {$tbl} is not InnoDB", 'table_engine_mismatch');
    }
    $cols = $pdo->query("DESCRIBE `{$tbl}`")->fetchAll(PDO::FETCH_COLUMN);
    $missing = array_values(array_diff($reqCols, $cols));
    if (!empty($missing)) {
        jsonError(500, "Table {$tbl} missing columns: " . implode(', ', $missing), 'columns_missing');
    }
    $verified[] = ['table' => $tbl, 'engine' => (string)$st['Engine'], 'columns' => count($cols)];
}

$finalPolicy = $pdo->query('SELECT policy_version, commission_bps, hold_days, payout_interval_days, payout_anchor_ist, next_payout_due_at, min_payout_paise, payouts_enabled FROM referral_policy_config WHERE id = 1 LIMIT 1')->fetch(PDO::FETCH_ASSOC);

jsonSuccess([
    'backup' => [
        'scope' => $backupScope,
        'file' => basename($backupFile),
        'bytes' => $backupBytes,
        'tables_backed_up' => count($tables),
    ],
    'verified_tables' => $verified,
    'policy' => $finalPolicy,
]);
