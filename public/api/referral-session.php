<?php
declare(strict_types=1);

/**
 * Lightweight session helper to reset the opaque first-party referral cookie on logout,
 * preventing attribution bleed between separate accounts on a shared browser/device.
 */
require_once __DIR__ . '/lib/bootstrap.php';
require_once __DIR__ . '/lib/referrals.php';

header('Cache-Control: private, no-store, no-cache, must-revalidate');
requireHttpMethod(['POST']);

$action = sanitizeStringInput($_GET['action'] ?? 'clear_visitor', 32);
if ($action === 'clear_visitor') {
    referralClearVisitorCookie();
    jsonSuccess(['cleared' => true]);
}

jsonError(400, 'Unknown action', 'unknown_action');
