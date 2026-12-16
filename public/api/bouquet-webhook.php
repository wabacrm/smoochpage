<?php
declare(strict_types=1);

require_once __DIR__ . '/lib/bootstrap.php';
require_once __DIR__ . '/lib/bouquet_payments.php';

requireHttpMethod(['POST']);

$rawBody = file_get_contents('php://input');
if (!is_string($rawBody) || $rawBody === '') {
    jsonError(400, 'Empty webhook payload', 'empty_payload');
}

$sigHeader = (string)($_SERVER['HTTP_X_RAZORPAY_SIGNATURE'] ?? '');
$eventIdHeader = sanitizeStringInput($_SERVER['HTTP_X_RAZORPAY_EVENT_ID'] ?? '', 96);

$cfg = loadAppConfig();
$webhookSecret = trim((string)($cfg['razorpay_webhook_secret'] ?? ''));

$pdo = requireDbConnection();
$result = bouquetProcessWebhookEvent($pdo, $rawBody, $sigHeader, $eventIdHeader, $webhookSecret);

if (($result['http_status'] ?? 200) >= 400) {
    jsonError((int)$result['http_status'], 'Webhook rejected', (string)($result['error'] ?? 'webhook_rejected'));
}

jsonResponse(200, $result);
