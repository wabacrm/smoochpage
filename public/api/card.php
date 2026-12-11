<?php
header('Content-Type: application/json; charset=utf-8');
header('X-Content-Type-Options: nosniff');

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

$method = $_SERVER['REQUEST_METHOD'] ?? 'GET';

if ($method === 'GET') {
    $id = $_GET['id'] ?? '';
    if (!isValidId($id)) {
        respond(400, ['error' => 'Invalid card ID']);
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

    // Generate or validate short ID
    $id = $data['i'] ?? '';
    if (!isValidId($id)) {
        $id = substr(bin2hex(random_bytes(4)), 0, 7);
        $data['i'] = $id;
    }

    $file = $storageDir . '/' . $id . '.json';
    $ok = file_put_contents($file, json_encode($data, JSON_UNESCAPED_UNICODE));
    if ($ok === false) {
        respond(500, ['error' => 'Failed to save card']);
    }

    respond(200, ['id' => $id, 'ok' => true]);
}

respond(405, ['error' => 'Method not allowed']);
