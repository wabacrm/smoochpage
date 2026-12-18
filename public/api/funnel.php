<?php
declare(strict_types=1);
require_once __DIR__.'/lib/bootstrap.php';
require_once __DIR__.'/lib/auth.php';
require_once __DIR__.'/lib/funnel.php';

$method = requireHttpMethod(['GET','POST']);
$event = null;
if ($method === 'GET') {
    $db = requireDbConnection();
    requireAdminUser($db);
} else {
    if (($_SERVER['HTTP_DNT'] ?? '') === '1' || ($_SERVER['HTTP_SEC_GPC'] ?? '') === '1') jsonSuccess();
    if (($_SERVER['HTTP_SEC_FETCH_SITE'] ?? 'same-origin') !== 'same-origin' ||
        ($_SERVER['CONTENT_TYPE'] ?? '') !== 'application/json') jsonError(403, 'Invalid request');
    $body = json_decode(file_get_contents('php://input', false, null, 0, 129), true, 3);
    $event = is_array($body) ? funnelEvent($body) : null;
    if (!$event) jsonError(400, 'Unknown event');
}
$dir = __DIR__.'/logs';
if (!is_dir($dir) && !mkdir($dir, 0750, true) && !is_dir($dir)) jsonError(503, 'Counters unavailable');
$days = funnelCounts($dir.'/funnel.json', $event);
if ($method === 'POST') jsonSuccess();
$since = gmdate('Y-m-d', time() - 6 * 86400);
$counts = array_fill_keys(FUNNEL_EVENTS, 0);
foreach ($days as $day => $row) {
    if ($day >= $since) foreach ($row as $name => $total) $counts[$name] += $total;
}
// Never accept a "purchase" event from the browser.
$stmt = $db->prepare("SELECT COUNT(*) FROM orders WHERE status='paid' AND template_slug IS NOT NULL AND template_slug <> '' AND paid_at >= ?");
$stmt->execute([strtotime($since.' 00:00:00 UTC')]);
jsonSuccess(['counts' => $counts, 'paid_template_orders' => (int)$stmt->fetchColumn()]);
