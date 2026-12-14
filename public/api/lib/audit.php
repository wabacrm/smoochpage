<?php
declare(strict_types=1);

require_once __DIR__ . '/response.php';

/**
 * Records an administrative action in MySQL `admin_audit_logs`.
 * Never stores passwords, tokens, or payment secrets.
 */
function recordAdminAuditLog(
    PDO $pdo,
    string $adminUserId,
    string $action,
    string $targetType = '',
    string $targetId = '',
    array $details = []
): void {
    try {
        $id = 'aud_' . substr(bin2hex(random_bytes(6)), 0, 12);
        $ip = sanitizeStringInput($_SERVER['REMOTE_ADDR'] ?? '', 45);
        $detailsJson = !empty($details)
            ? json_encode($details, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES)
            : null;

        $stmt = $pdo->prepare(
            'INSERT INTO admin_audit_logs (id, admin_user_id, action, target_type, target_id, details_json, ip_address, created_at)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?)'
        );
        $stmt->execute([
            $id,
            $adminUserId,
            sanitizeStringInput($action, 64),
            sanitizeStringInput($targetType, 48),
            sanitizeStringInput($targetId, 64),
            $detailsJson,
            $ip,
            time(),
        ]);
    } catch (Throwable $e) {
        logApiError('admin_audit_log_failed', $e, ['action' => $action]);
    }
}
