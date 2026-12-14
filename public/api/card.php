<?php
header('Content-Type: application/json; charset=utf-8');
header('X-Content-Type-Options: nosniff');
require_once __DIR__ . '/db.php';

$storageDir = __DIR__ . '/cards';
if (!is_dir($storageDir)) {
    @mkdir($storageDir, 0755, true);
}

function respond($code, $data) {
    http_response_code($code);
    echo json_encode($data);
    exit;
}

function isValidId($id) {
    return is_string($id) && preg_match('/^[a-z0-9]{5,12}$/', $id) === 1;
}

$pdo = getDbConnection();
$method = $_SERVER['REQUEST_METHOD'] ?? 'GET';

if ($method === 'GET') {
    $id = $_GET['id'] ?? '';
    if (!isValidId($id)) {
        respond(400, ['error' => 'Invalid card ID']);
    }

    if ($pdo) {
        $stmt = $pdo->prepare('SELECT payload_json FROM cards WHERE id = ? LIMIT 1');
        $stmt->execute([$id]);
        $row = $stmt->fetch();
        if ($row && !empty($row['payload_json'])) {
            echo $row['payload_json'];
            exit;
        }
    }

    $file = $storageDir . '/' . $id . '.json';
    if (!file_exists($file)) {
        respond(404, ['error' => 'Card not found']);
    }
    $raw = file_get_contents($file);
    if ($raw === false) {
        respond(500, ['error' => 'Read failed']);
    }
    echo $raw;
    exit;
}

if ($method === 'POST') {
    $rawBody = file_get_contents('php://input');
    if (!$rawBody || strlen($rawBody) > 2 * 1024 * 1024) {
        respond(413, ['error' => 'Payload empty or too large (max 2MB)']);
    }

    $data = json_decode($rawBody, true);
    if (!is_array($data) || empty($data['k'])) {
        respond(400, ['error' => 'Invalid card payload']);
    }

    $id = $data['i'] ?? '';
    if (!isValidId($id)) {
        $id = substr(bin2hex(random_bytes(4)), 0, 7);
        $data['i'] = $id;
    }

    $encoded = json_encode($data, JSON_UNESCAPED_UNICODE);
    $saved = false;

    if ($pdo) {
        try {
            $userEmail = strtolower(trim((string)($data['ue'] ?? '')));
            $stmt = $pdo->prepare(
                'INSERT INTO cards (id, user_email, template_key, to_name, from_name, payload_json, created_at)
                 VALUES (?, ?, ?, ?, ?, ?, ?)
                 ON DUPLICATE KEY UPDATE template_key = VALUES(template_key), to_name = VALUES(to_name), from_name = VALUES(from_name), payload_json = VALUES(payload_json)'
            );
            $stmt->execute([
                $id,
                substr($userEmail, 0, 190),
                substr((string)($data['k'] ?? 'sorry'), 0, 24),
                substr((string)($data['t'] ?? ''), 0, 80),
                substr((string)($data['f'] ?? ''), 0, 80),
                $encoded,
                time(),
            ]);
            $saved = true;
        } catch (Throwable $e) {
            $saved = false;
        }
    }

    if (!$saved) {
        $file = $storageDir . '/' . $id . '.json';
        $ok = file_put_contents($file, $encoded);
        if ($ok === false) {
            respond(500, ['error' => 'Failed to save card']);
        }
    }

    respond(200, ['id' => $id, 'ok' => true]);
}

respond(405, ['error' => 'Method not allowed']);
