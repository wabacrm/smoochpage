<?php
declare(strict_types=1);

require_once __DIR__ . '/lib/bootstrap.php';
require_once __DIR__ . '/lib/auth.php';
require_once __DIR__ . '/lib/template_packages.php';

$pdo = requireDbConnection();
$user = requireFirebaseUser($pdo);
$method = requireHttpMethod(['GET', 'POST', 'DELETE']);
$action = sanitizeStringInput($_GET['action'] ?? '', 16);
$owner = (string)$user['id'];

if (($_GET['owner'] ?? '') !== $owner) {
    jsonError(403, 'The signed-in account changed.', 'draft_owner_changed');
}

if (!tplTablesExist($pdo)) {
    jsonError(503, 'Draft storage is temporarily unavailable.', 'draft_storage_unavailable');
}

$template = (string)($_GET['template'] ?? '');
$nativeTemplates = [
    'a-night-full-of-lights-v1',
    'bestie-world-friendship-v1',
    'birthday-countdown-v1',
    'birthday-starlight-keepsake-v1',
    'dil-se-fm-dedication-v1',
    'girlfriend-board-exam-v1',
    'little-world-v1',
    'make-your-own-v1',
    'midnight-birthday-bash-v1',
    'mission-manana-apology-v1',
    'open-when-letters-v1',
    'our-little-world-v1',
    'photo-puzzle-v1',
    'tpl-album3d-004',
    'tpl-christmas3d-002',
    'tpl-dilsebook-019',
    'tpl-dreamybday-003',
    'tpl-museum3d-001',
    'tpl-myhero-005',
    'tpl-newyear3d-001',
    'you-are-my-favourite-song-v1',
    'you-were-supposed-to-be-here-v1',
    // Classic generic creator templates
    'classic:sorry',
    'classic:miss',
    'classic:thanks',
    'classic:bday',
    'classic:love',
    'classic:cheer',
    'classic:loveos',
    'classic:bestie',
    'classic:membook',
    'classic:diwali',
    'classic:dinner',
];

if (!in_array($template, $nativeTemplates, true)) {
    jsonError(400, 'Unknown draft identifier.', 'invalid_draft');
}

// Separate namespace prevents collisions with package template_id values.
// Guest handoffs occupy a dedicated slot so they never silently clobber an existing account draft.
$isHandoff = (($_GET['handoff'] ?? '') === '1');
$key = ($isHandoff ? 'native:guest:' : 'native:') . $template;

if ($method === 'GET') {
    $query = $pdo->prepare(
        'SELECT payload_json, updated_at FROM template_drafts WHERE user_id = ? AND template_id = ? LIMIT 1'
    );
    $query->execute([$owner, $key]);
    $row = $query->fetch(PDO::FETCH_ASSOC) ?: null;
    $source = $isHandoff ? 'guest_handoff' : 'account';

    if (!$row && !$isHandoff) {
        // First visit from another device after signing in during guest creation.
        $guestKey = 'native:guest:' . $template;
        $query->execute([$owner, $guestKey]);
        $guestRow = $query->fetch(PDO::FETCH_ASSOC) ?: null;
        if ($guestRow) {
            $row = $guestRow;
            $source = 'guest_handoff';
        }
    }

    // Read revision from the selected row (including guest_handoff fallback).
    $revision = $row ? (int)$row['updated_at'] : 0;
    $decoded = $row ? json_decode((string)$row['payload_json'], true) : null;
    jsonSuccess([
        'payload' => is_array($decoded) ? $decoded : null,
        'revision' => $revision,
        'source' => $row ? $source : 'none',
    ]);
}

if ($method === 'DELETE' || ($method === 'POST' && $action === 'delete')) {
    $del = $pdo->prepare('DELETE FROM template_drafts WHERE user_id = ? AND template_id IN (?, ?)');
    $del->execute([$owner, 'native:' . $template, 'native:guest:' . $template]);
    jsonSuccess(['deleted' => true]);
}

$body = readJsonBody(2097152);
$data = $body['payload'] ?? null;
$revision = $body['revision'] ?? null;
if (!is_array($data) || !is_int($revision) || $revision < 0) {
    jsonError(400, 'Invalid draft.', 'invalid_draft');
}

array_walk_recursive($data, static function ($v, $fieldKey) {
    if (in_array(strtolower((string)$fieldKey), ['passcode', 'password', 'pin', 'pc'], true)) {
        jsonError(400, 'Private passcodes cannot be stored in a draft.', 'invalid_draft');
    }
});

$json = json_encode($data, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES | JSON_THROW_ON_ERROR);
$now = time();
$next = max($now, $revision + 1);

if ($revision === 0) {
    try {
        $pdo->prepare(
            'INSERT INTO template_drafts (id, user_id, template_id, package_id, payload_json, created_at, updated_at)
             VALUES (?, ?, ?, ?, ?, ?, ?)'
        )->execute(['tdr_' . bin2hex(random_bytes(8)), $owner, $key, 'native', $json, $now, $next]);
    } catch (PDOException $e) {
        if ((string)$e->getCode() !== '23000') {
            throw $e;
        }
        jsonError(409, 'A newer draft exists in another tab or device.', 'draft_conflict');
    }
} else {
    $q = $pdo->prepare(
        'UPDATE template_drafts SET payload_json = ?, updated_at = ?
         WHERE user_id = ? AND template_id = ? AND updated_at = ?'
    );
    $q->execute([$json, $next, $owner, $key, $revision]);
    if ($q->rowCount() !== 1) {
        jsonError(409, 'A newer draft exists in another tab or device.', 'draft_conflict');
    }
}

jsonSuccess([
    'revision' => $next,
    'saved_at' => $now,
    'source' => $isHandoff ? 'guest_handoff' : 'account',
]);
