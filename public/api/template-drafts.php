<?php
declare(strict_types=1);

/**
 * Server-side drafts for package templates (one per customer per template).
 *   GET  ?template_id=...                     -> {draft: {payload, updated_at, package_id} | null}
 *   POST ?action=save   {template_id, payload} -> {saved_at}
 *   POST ?action=delete {template_id}          -> {deleted}
 * Draft payloads are validated leniently (types and limits, not required fields) against the active manifest.
 */

require_once __DIR__ . '/lib/bootstrap.php';
require_once __DIR__ . '/lib/auth.php';
require_once __DIR__ . '/lib/template_packages.php';

$pdo = requireDbConnection();
$user = requireFirebaseUser($pdo);
$userId = (string)$user['id'];
$method = requireHttpMethod(['GET', 'POST']);
$action = sanitizeStringInput($_GET['action'] ?? ($method === 'GET' ? 'get' : 'save'), 16);
if (!tplTablesExist($pdo)) {
    jsonError(404, 'This template is not available', 'template_unavailable');
}

$templateFrom = static function (array $src) use ($pdo, $user): array {
    $templateId = preg_replace('/[^a-z0-9-]/', '', strtolower((string)($src['template_id'] ?? '')));
    $pkg = tplActivePackageForTemplate($pdo, $templateId);
    if (!$pkg && ($user['role'] ?? '') === 'admin') {
        $stmt = $pdo->prepare("SELECT * FROM template_packages WHERE template_id = ? AND status IN ('validated','approved','retired','disabled') ORDER BY created_at DESC LIMIT 1");
        $stmt->execute([$templateId]);
        $pkg = $stmt->fetch(PDO::FETCH_ASSOC) ?: null;
    }
    if (!$pkg) {
        jsonError(404, 'This template is not available', 'template_unavailable');
    }
    return $pkg;
};

if ($action === 'get') {
    $pkg = $templateFrom($_GET);
    $stmt = $pdo->prepare('SELECT payload_json, package_id, updated_at FROM template_drafts WHERE user_id = ? AND template_id = ? LIMIT 1');
    $stmt->execute([$userId, $pkg['template_id']]);
    $row = $stmt->fetch(PDO::FETCH_ASSOC);
    jsonSuccess(['draft' => $row ? [
        'payload' => json_decode((string)$row['payload_json'], true) ?: [],
        'package_id' => $row['package_id'],
        'updated_at' => (int)$row['updated_at'],
    ] : null]);
}

if ($action === 'save') {
    $body = readJsonBody(TPL_LIMITS['max_payload_bytes'] + 4096);
    $pkg = $templateFrom($body);
    $manifest = json_decode((string)$pkg['manifest_json'], true) ?: [];
    $res = tplValidatePayload($pdo, $manifest, $body['payload'] ?? null, $userId, 'draft', $pkg);
    if (isset($res['errors']['_'])) {
        jsonError(400, $res['errors']['_'], 'invalid_template_payload');
    }
    $now = time();
    $json = json_encode($res['payload'], JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
    $upd = $pdo->prepare('UPDATE template_drafts SET payload_json = ?, package_id = ?, updated_at = ? WHERE user_id = ? AND template_id = ?');
    $upd->execute([$json, $pkg['id'], $now, $userId, $pkg['template_id']]);
    if ($upd->rowCount() === 0) {
        $pdo->prepare('INSERT INTO template_drafts (id, user_id, template_id, package_id, payload_json, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?)')
            ->execute([tplNewId('tdr'), $userId, $pkg['template_id'], $pkg['id'], $json, $now, $now]);
    }
    jsonSuccess(['saved_at' => $now, 'dropped_fields' => array_keys($res['errors'])]);
}

if ($action === 'delete') {
    $body = readJsonBody(4096);
    $templateId = preg_replace('/[^a-z0-9-]/', '', strtolower((string)($body['template_id'] ?? '')));
    $pdo->prepare('DELETE FROM template_drafts WHERE user_id = ? AND template_id = ?')->execute([$userId, $templateId]);
    jsonSuccess(['deleted' => true]);
}

jsonError(400, 'Unknown draft action', 'unknown_action');
