<?php
declare(strict_types=1);

// Razorpay's full payment page sends the buyer's browser here with the result. Nothing in it is trusted until
// its signature has been checked. The buyer always goes back to the page they were making their gift on.
require_once __DIR__ . '/lib/bootstrap.php';
require_once __DIR__ . '/lib/special_orders.php';

header('Cache-Control: no-store');
$page = specialReturnPage($_GET['page'] ?? null);
$outcome = 'unsure';
if (($_SERVER['REQUEST_METHOD'] ?? 'GET') === 'POST') {
    try {
        $outcome = specialReturn(static fn(): PDO => requireDbConnection(), $_POST, loadAppConfig(), time());
    } catch (Throwable $e) {
        logApiError('special_gift_return_failed', $e);
    }
}
header('Location: ' . $page . '?payment=' . $outcome, true, 303);
