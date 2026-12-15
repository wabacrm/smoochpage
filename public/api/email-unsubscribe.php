<?php
declare(strict_types=1);

require_once __DIR__ . '/lib/bootstrap.php';
require_once __DIR__ . '/lib/email_engine.php';

$method = strtoupper($_SERVER['REQUEST_METHOD'] ?? 'GET');
if (!in_array($method, ['GET', 'POST'], true)) {
    http_response_code(405);
    exit('Method Not Allowed');
}

$token = sanitizeStringInput($_GET['token'] ?? $_POST['token'] ?? '', 128);
$pdo = requireDbConnection();
$processed = $token !== '' ? emailEngineHandleUnsubscribeToken($pdo, $token) : false;

if ($method === 'POST' && str_contains(strtolower((string)($_SERVER['HTTP_ACCEPT'] ?? '')), 'application/json')) {
    jsonSuccess([
        'unsubscribed' => true,
        'processed' => $processed,
        'message' => 'Promotional email preferences have been updated.',
    ]);
}

if (!headers_sent()) {
    http_response_code(200);
    header('Content-Type: text/html; charset=utf-8');
    header('X-Content-Type-Options: nosniff');
    header('Cache-Control: no-store, no-cache, must-revalidate, max-age=0');
}
?>
<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>Email Preferences — SmoochPage</title>
</head>
<body style="font-family:system-ui,-apple-system,sans-serif;background:#f8fafc;color:#0f172a;padding:40px 16px;margin:0">
  <main style="max-width:460px;margin:0 auto;background:#fff;border:1px solid #e2e8f0;border-radius:14px;padding:28px;text-align:center">
    <h1 style="margin:0 0 10px;font-size:20px;color:#8E2F43">Promotional Email Preferences</h1>
    <p style="margin:0 0 18px;font-size:14px;line-height:1.5;color:#475569">
      You have been unsubscribed from SmoochPage promotional and reminder emails.
      Essential transactional receipts and security notices remain active.
    </p>
    <a href="https://smoochpage.store" style="display:inline-block;background:#8E2F43;color:#fff;text-decoration:none;padding:10px 18px;border-radius:999px;font-size:13px;font-weight:600">
      Return to SmoochPage
    </a>
  </main>
</body>
</html>
