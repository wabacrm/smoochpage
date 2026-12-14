<?php
declare(strict_types=1);

require_once __DIR__ . '/lib/bootstrap.php';
require_once __DIR__ . '/lib/auth.php';
require_once __DIR__ . '/lib/audit.php';

$pdo = requireDbConnection();
$action = sanitizeStringInput($_GET['action'] ?? '', 32);

if (in_array($action, ['register', 'login', 'oauth'], true)) {
    jsonError(410, 'Legacy password/oauth endpoints are disabled. Use Firebase Authentication and /api/auth-sync.php.', 'endpoint_deprecated');
}

// All user management operations require verified Firebase Admin authentication
$admin = requireAdminUser($pdo);

if ($action === 'list') {
    requireHttpMethod(['GET']);
    $rows = $pdo->query(
        'SELECT id, firebase_uid, auth_provider, name, email, phone, is_pro, role, created_at, last_login
         FROM users ORDER BY created_at DESC LIMIT 200'
    )->fetchAll();
    foreach ($rows as &$r) {
        $r['is_pro'] = (bool)$r['is_pro'];
    }
    jsonSuccess(['users' => $rows]);
}

if ($action === 'toggle_pro') {
    requireHttpMethod(['POST']);
    $body = readJsonBody(8192);
    $uid = sanitizeStringInput($body['id'] ?? '', 32);
    if ($uid === '') {
        jsonError(400, 'User ID is required', 'invalid_user_id');
    }
    $pdo->prepare('UPDATE users SET is_pro = NOT is_pro WHERE id = ?')->execute([$uid]);
    recordAdminAuditLog($pdo, $admin['id'], 'toggle_user_pro', 'user', $uid);
    jsonSuccess();
}

if ($action === 'delete') {
    requireHttpMethod(['POST']);
    $body = readJsonBody(8192);
    $uid = sanitizeStringInput($body['id'] ?? '', 32);
    if ($uid === '') {
        jsonError(400, 'User ID is required', 'invalid_user_id');
    }
    if ($uid === $admin['id']) {
        jsonError(400, 'Cannot delete your own admin account', 'cannot_delete_self');
    }
    $pdo->prepare('DELETE FROM users WHERE id = ?')->execute([$uid]);
    recordAdminAuditLog($pdo, $admin['id'], 'delete_user', 'user', $uid);
    jsonSuccess();
}

jsonError(400, 'Unknown action', 'unknown_action');
