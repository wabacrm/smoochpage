<?php
declare(strict_types=1);

/**
 * Retention cleanup for package-template customer photos.
 * Removes photos that were never attached to a published card (and are not in a recently saved draft)
 * after the retention window, plus files of photos the customer deleted.
 *   CLI: php public/cron/cleanup-template-media.php
 *   HTTP: requires the X-Cron-Secret header (cron_secret in config).
 */

$isCli = PHP_SAPI === 'cli';
require_once dirname(__DIR__) . '/api/lib/bootstrap.php';
require_once dirname(__DIR__) . '/api/lib/template_packages.php';

if (!$isCli) {
    $cfg = loadAppConfig();
    $expected = trim((string)($cfg['cron_secret'] ?? ''));
    $provided = trim((string)($_SERVER['HTTP_X_CRON_SECRET'] ?? ''));
    if ($expected === '' || $provided === '' || !hash_equals($expected, $provided)) {
        jsonError(403, 'Unauthorized cron invocation', 'cron_forbidden');
    }
}

$result = tplCleanupMedia(requireDbConnection(), dirname(__DIR__) . '/uploads');
if ($isCli) {
    fwrite(STDOUT, 'Removed ' . $result['removed'] . " template media item(s)\n");
    exit(0);
}
jsonSuccess($result);
