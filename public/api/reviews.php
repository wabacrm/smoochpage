<?php
header('Content-Type: application/json; charset=utf-8');
header('X-Content-Type-Options: nosniff');
require_once __DIR__ . '/db.php';

function respond($code, $data) {
    http_response_code($code);
    echo json_encode($data);
    exit;
}

$reviewsFile = __DIR__ . '/reviews.json';
$settingsFile = __DIR__ . '/site-settings.json';
$pdo = getDbConnection();

function loadReviewsJson($file) {
    if (!file_exists($file)) return [];
    $raw = json_decode(file_get_contents($file), true);
    return is_array($raw) ? $raw : [];
}

function saveReviewsJson($file, $list) {
    file_put_contents($file, json_encode(array_values($list), JSON_PRETTY_PRINT));
}

$action = $_GET['action'] ?? '';
$method = $_SERVER['REQUEST_METHOD'] ?? 'GET';

if ($method === 'GET' && $action === 'list') {
    $slug = $_GET['slug'] ?? '';
    if ($pdo) {
        if ($slug) {
            $stmt = $pdo->prepare("SELECT * FROM reviews WHERE status = 'approved' AND slug = ? ORDER BY created_at DESC LIMIT 50");
            $stmt->execute([$slug]);
        } else {
            $stmt = $pdo->query("SELECT * FROM reviews WHERE status = 'approved' ORDER BY created_at DESC LIMIT 50");
        }
        respond(200, ['reviews' => $stmt->fetchAll()]);
    }
    $all = loadReviewsJson($reviewsFile);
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

    $id = 'rev_' . substr(bin2hex(random_bytes(4)), 0, 8);
    $safeName = htmlspecialchars($name, ENT_QUOTES, 'UTF-8');
    $safeCity = htmlspecialchars($city ?: 'India', ENT_QUOTES, 'UTF-8');
    $safeText = htmlspecialchars($text, ENT_QUOTES, 'UTF-8');
    $now = time();

    if ($pdo) {
        $stmt = $pdo->prepare('INSERT INTO reviews (id, slug, name, city, rating, text, status, created_at) VALUES (?, ?, ?, ?, ?, ?, "pending", ?)');
        $stmt->execute([$id, $slug, $safeName, $safeCity, $rating, $safeText, $now]);
        respond(200, ['ok' => true, 'review' => ['id' => $id, 'slug' => $slug, 'name' => $safeName, 'city' => $safeCity, 'rating' => $rating, 'text' => $safeText, 'status' => 'pending', 'created_at' => $now]]);
    }

    $all = loadReviewsJson($reviewsFile);
    $entry = [
        'id' => $id,
        'slug' => $slug,
        'name' => $safeName,
        'city' => $safeCity,
        'rating' => $rating,
        'text' => $safeText,
        'status' => 'pending',
        'created_at' => $now,
    ];
    array_unshift($all, $entry);
    saveReviewsJson($reviewsFile, $all);
    respond(200, ['ok' => true, 'review' => $entry]);
}

// Admin Moderation Endpoints
$adminPin = 'smooch2026';
if ($pdo) {
    $row = $pdo->query("SELECT setting_value FROM site_settings WHERE setting_key = 'config' LIMIT 1")->fetch();
    if ($row) {
        $s = json_decode($row['setting_value'], true);
        if (!empty($s['admin_pin'])) $adminPin = $s['admin_pin'];
    }
} elseif (file_exists($settingsFile)) {
    $s = json_decode(file_get_contents($settingsFile), true);
    if (!empty($s['admin_pin'])) $adminPin = $s['admin_pin'];
}

$providedPin = $_SERVER['HTTP_X_ADMIN_PIN'] ?? '';
if (!$providedPin || !hash_equals((string)$adminPin, (string)$providedPin)) {
    respond(401, ['error' => 'Unauthorized']);
}

if ($method === 'GET' && $action === 'all') {
    if ($pdo) {
        $rows = $pdo->query('SELECT * FROM reviews ORDER BY created_at DESC LIMIT 100')->fetchAll();
        respond(200, ['reviews' => $rows]);
    }
    respond(200, ['reviews' => loadReviewsJson($reviewsFile)]);
}

if ($method === 'POST' && $action === 'moderate') {
    $body = json_decode(file_get_contents('php://input'), true) ?: [];
    $id = $body['id'] ?? '';
    $status = $body['status'] ?? '';

    if ($pdo) {
        if ($status === 'delete') {
            $pdo->prepare('DELETE FROM reviews WHERE id = ?')->execute([$id]);
        } elseif (in_array($status, ['approved', 'rejected', 'pending'], true)) {
            $pdo->prepare('UPDATE reviews SET status = ? WHERE id = ?')->execute([$status, $id]);
        }
        respond(200, ['ok' => true]);
    }

    $all = loadReviewsJson($reviewsFile);
    if ($status === 'delete') {
        $all = array_filter($all, fn($r) => $r['id'] !== $id);
    } elseif (in_array($status, ['approved', 'rejected', 'pending'], true)) {
        foreach ($all as &$r) {
            if ($r['id'] === $id) $r['status'] = $status;
        }
    }
    saveReviewsJson($reviewsFile, $all);
    respond(200, ['ok' => true]);
}

respond(400, ['error' => 'Unknown action']);
