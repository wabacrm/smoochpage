<?php
declare(strict_types=1);

/**
 * Scheduled maintenance job for Instagram Partner Referrals:
 * - Releases matured commission holds (`pending_hold` -> `available`).
 * - Retries missing Razorpay fee lookups when Razorpay credentials are configured.
 * - Protected by `cron_secret` and overlap-safe DB lease (`referral_job_runs`).
 */
require_once __DIR__ . '/lib/bootstrap.php';
require_once __DIR__ . '/lib/referrals.php';

$cfg = loadAppConfig();
$expectedSecret = trim((string)($cfg['cron_secret'] ?? ''));

$isCli = PHP_SAPI === 'cli';
if (!$isCli) {
    requireHttpMethod(['POST', 'GET']);
    $provided = trim((string)($_SERVER['HTTP_X_CRON_SECRET'] ?? ($_GET['secret'] ?? '')));
    if ($expectedSecret === '' || $provided === '' || !hash_equals($expectedSecret, $provided)) {
        jsonError(403, 'Unauthorized cron invocation.', 'forbidden');
    }
}

$pdo = requireDbConnection();
if (!referralTablesExist($pdo)) {
    jsonError(503, 'Referral tables not initialized.', 'referrals_not_initialized');
}

$keyId = trim((string)($cfg['razorpay_key_id'] ?? ''));
$keySecret = trim((string)($cfg['razorpay_key_secret'] ?? ''));

$feeFetcher = null;
if ($keyId !== '' && $keySecret !== '') {
    $feeFetcher = static function (string $paymentId) use ($keyId, $keySecret): ?array {
        if (preg_match('/^pay_[A-Za-z0-9]+$/', $paymentId) !== 1) {
            return null;
        }
        $ch = curl_init("https://api.razorpay.com/v1/payments/{$paymentId}");
        curl_setopt_array($ch, [
            CURLOPT_RETURNTRANSFER => true,
            CURLOPT_TIMEOUT => 10,
            CURLOPT_CONNECTTIMEOUT => 5,
            CURLOPT_USERPWD => $keyId . ':' . $keySecret,
        ]);
        $resp = curl_exec($ch);
        $code = (int)curl_getinfo($ch, CURLINFO_HTTP_CODE);
        curl_close($ch);
        if (!is_string($resp) || $code !== 200) {
            return null;
        }
        $data = json_decode($resp, true);
        if (!is_array($data) || !isset($data['fee']) || !is_int($data['fee'])) {
            return null;
        }
        return [
            'fee' => $data['fee'], // Razorpay fee is inclusive of GST (`tax`)!
            'tax' => isset($data['tax']) && is_int($data['tax']) ? $data['tax'] : null,
            'settlement_id' => isset($data['settlement_id']) ? (string)$data['settlement_id'] : null,
        ];
    };
}

$reconFetcher = null;
if ($keyId !== '' && $keySecret !== '') {
    $reconFetcher = static function (int $ts) use ($cfg): array {
        $items = [];
        $tz = new DateTimeZone('Asia/Kolkata');
        $today = (new DateTimeImmutable('@' . $ts))->setTimezone($tz);
        // Fetch yesterday and today (IST) from official Razorpay Settlements Recon API
        foreach ([1, 0] as $daysAgo) {
            $dt = $today->modify("-{$daysAgo} days");
            $res = referralFetchRazorpaySettlementRecon($cfg, (int)$dt->format('Y'), (int)$dt->format('n'), (int)$dt->format('j'));
            if (!empty($res['ok']) && !empty($res['items'])) {
                foreach ($res['items'] as $it) {
                    $items[] = $it;
                }
            }
        }
        return $items;
    };
}

$result = referralRunMaintenanceJob($pdo, 'referral_reconcile', 120, time(), $feeFetcher, $reconFetcher, $cfg);
if ($isCli) {
    echo json_encode($result, JSON_PRETTY_PRINT) . PHP_EOL;
    exit($result['ok'] ? 0 : 1);
}
jsonSuccess($result);
