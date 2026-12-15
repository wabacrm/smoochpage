<?php
declare(strict_types=1);

/**
 * Hostinger-compatible Email Queue Cron Worker.
 * Recommended CLI usage:
 *   php public/cron/process-email-queue.php
 */

$isCli = PHP_SAPI === 'cli';
require_once dirname(__DIR__) . '/api/lib/bootstrap.php';
require_once dirname(__DIR__) . '/api/lib/email_engine.php';

if (!$isCli) {
    $cfg = loadAppConfig();
    $expectedSecret = trim((string)($cfg['cron_secret'] ?? getenv('CRON_SECRET') ?: ''));
    $providedSecret = trim((string)($_SERVER['HTTP_X_CRON_SECRET'] ?? $_GET['secret'] ?? ''));
    if ($expectedSecret === '' || $providedSecret === '' || !hash_equals($expectedSecret, $providedSecret)) {
        jsonError(403, 'Unauthorized cron invocation', 'cron_forbidden');
    }
}

$lockFile = sys_get_temp_dir() . '/smoochpage_email_queue.lock';
$lockFp = @fopen($lockFile, 'c+');
if ($lockFp !== false && !flock($lockFp, LOCK_EX | LOCK_NB)) {
    if ($isCli) {
        fwrite(STDOUT, "Skipped: another worker holds lock\n");
        exit(0);
    }
    jsonSuccess(['skipped' => true, 'reason' => 'locked']);
}

$exitCode = 0;
try {
    $pdo = requireDbConnection();
    $subStats = emailEngineScanSubscriptionLifecycle($pdo);
    $batch = $isCli ? 25 : 15;
    $stats = emailEngineProcessQueue($pdo, $batch);

    $msg = sprintf(
        '[%s] sub_expiring=%d sub_expired=%d claimed=%d sent=%d retried=%d failed=%d suppressed=%d cancelled=%d',
        gmdate('c'),
        $subStats['expiring'],
        $subStats['expired'],
        $stats['claimed'],
        $stats['sent'],
        $stats['retried'],
        $stats['failed'],
        $stats['suppressed'],
        $stats['cancelled']
    );

    if ($isCli) {
        fwrite(STDOUT, $msg . PHP_EOL);
    } else {
        jsonSuccess(['subscription_lifecycle' => $subStats, 'processed' => $stats]);
    }
} catch (Throwable $e) {
    logApiError('cron_email_worker_failed', $e);
    $exitCode = 1;
    if ($isCli) {
        fwrite(STDERR, 'Worker failed: ' . $e->getMessage() . PHP_EOL);
    } else {
        jsonError(500, 'Email queue worker failed', 'cron_worker_failed');
    }
} finally {
    if (is_resource($lockFp)) {
        flock($lockFp, LOCK_UN);
        fclose($lockFp);
    }
}

exit($exitCode);
