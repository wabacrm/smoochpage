<?php
header('Content-Type: application/json; charset=utf-8');
header('X-Content-Type-Options: nosniff');

function respond($code, $data) {
    http_response_code($code);
    echo json_encode($data);
    exit;
}

$reviewsFile = __DIR__ . '/reviews.json';
$settingsFile = __DIR__ . '/site-settings.json';

function loadReviews($file) {
    if (!file_exists($file)) return [];
    $raw = json_decode(file_get_contents($file), true);
    return is_array($raw) ? $raw : [];
}

function saveReviews($file, $list) {
    file_put_contents($file, json_encode(array_values($list), JSON_PRETTY_PRINT));
}

$action = $_GET['action'] ?? '';
$method = $_SERVER['REQUEST_METHOD'] ?? 'GET';

if ($method === 'GET' && $action === 'list') {
    $slug = $_GET['slug'] ?? '';
    $all = loadReviews($reviewsFile);
    $approved = array_values(array_filter($all, function ($r) use ($slug) {
        if (($r['status'] ?? '') !== 'approved') return false;
        return !$slug || ($r['slug'] ?? '') === $slug;
    }));
    respond(200, ['reviews' => $approved]);
}

if ($method === 'POST' && $action === 'submit') {
    $body = json_decode(file_get_contents('php://input'), true) ?: [];
    $slug = preg_replace('/[^a-z0-9-]/', '', strtolower($body['slug'] ?? ''));
    $name = trim($body['name'] ?? '');
    $city = trim($body['city'] ?? 'India');
    $rating = max(1, min(5, (int)($body['rating'] ?? 5)));
    $text = trim($body['text'] ?? '');

    if (!$slug || !$name || !$text) {
        respond(400, ['error' => 'Name, template, and review text are required']);
    }

    $all = loadReviews($reviewsFile);
    $entry = [
        'id' => 'rev_' . substr(bin2hex(random_bytes(4)), 0, 8),
        'slug' => $slug,
        'name' => htmlspecialchars($name, ENT_QUOTES, 'UTF-8'),
        'city' => htmlspecialchars($city ?: 'India', ENT_QUOTES, 'UTF-8'),
        'rating' => $rating,
        'text' => htmlspecialchars($text, ENT_QUOTES, 'UTF-8'),
        'status' => 'pending', // Requires admin moderation!
        'created_at' => time(),
    ];
    array_unshift($all, $entry);
    saveReviews($reviewsFile, $all);
    respond(200, ['ok' => true, 'review' => $entry]);
}

// Admin Moderation Endpoints
$settings = file_exists($settingsFile) ? (json_decode(file_get_contents($settingsFile), true) ?: []) : [];
$adminPin = $settings['admin_pin'] ?? 'smooch2026';
$providedPin = $_SERVER['HTTP_X_ADMIN_PIN'] ?? '';

if (!$providedPin || !hash_equals((string)$adminPin, (string)$providedPin)) {
    respond(401, ['error' => 'Unauthorized']);
}

if ($method === 'GET' && $action === 'all') {
    respond(200, ['reviews' => loadReviews($reviewsFile)]);
}

if ($method === 'POST' && $action === 'moderate') {
    $body = json_decode(file_get_contents('php://input'), true) ?: [];
    $id = $body['id'] ?? '';
    $status = $body['status'] ?? '';
    $all = loadReviews($reviewsFile);
    if ($status === 'delete') {
        $all = array_filter($all, fn($r) => $r['id'] !== $id);
    } elseif (in_array($status, ['approved', 'rejected', 'pending'], true)) {
        foreach ($all as &$r) {
            if ($r['id'] === $id) $r['status'] = $status;
        }
    }
    saveReviews($reviewsFile, $all);
    respond(200, ['ok' => true]);
}

respond(400, ['error' => 'Unknown action']);
