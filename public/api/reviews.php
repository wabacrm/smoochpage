<?php
declare(strict_types=1);

require_once __DIR__ . '/lib/bootstrap.php';
require_once __DIR__ . '/lib/auth.php';
require_once __DIR__ . '/lib/audit.php';

$pdo = requireDbConnection();
$action = sanitizeStringInput($_GET['action'] ?? '', 32);

if ($action === 'list') {
    requireHttpMethod(['GET']);
    $slug = preg_replace('/[^a-z0-9-]/', '', strtolower((string)($_GET['slug'] ?? '')));
    if ($slug !== '') {
        $stmt = $pdo->prepare(
            "SELECT id, slug, name, city, rating, text, status, created_at
             FROM reviews WHERE status = 'approved' AND slug = ? ORDER BY created_at DESC LIMIT 50"
        );
        $stmt->execute([$slug]);
    } else {
        $stmt = $pdo->query(
            "SELECT id, slug, name, city, rating, text, status, created_at
             FROM reviews WHERE status = 'approved' ORDER BY created_at DESC LIMIT 50"
        );
    }
    jsonSuccess(['reviews' => $stmt->fetchAll()]);
}

if ($action === 'submit') {
    requireHttpMethod(['POST']);
    $body = readJsonBody(16384);
    $slug = preg_replace('/[^a-z0-9-]/', '', strtolower((string)($body['slug'] ?? '')));
    $name = sanitizeStringInput($body['name'] ?? '', 100);
    $city = sanitizeStringInput($body['city'] ?? 'India', 80) ?: 'India';
    $rating = max(1, min(5, (int)($body['rating'] ?? 5)));
    $text = sanitizeStringInput($body['text'] ?? '', 1000);

    if ($slug === '' || $name === '' || $text === '') {
        jsonError(400, 'Name, template, and review text are required', 'invalid_review');
    }

    require_once __DIR__ . '/lib/catalog.php';
    $catalogResult = listPublicTemplates($pdo);
    $validSlugs = [];
    foreach ($catalogResult['templates'] as $tpl) {
        if (!empty($tpl['slug'])) {
            $validSlugs[(string)$tpl['slug']] = true;
        }
    }
    if (!isset($validSlugs[$slug])) {
        jsonError(400, 'Unknown template slug', 'invalid_template');
    }

    // Simple duplicate/spam throttle per slug + name within 5 minutes
    $dupStmt = $pdo->prepare('SELECT COUNT(*) FROM reviews WHERE slug = ? AND name = ? AND created_at >= ?');
    $dupStmt->execute([$slug, $name, time() - 300]);
    if ((int)$dupStmt->fetchColumn() > 0) {
        jsonError(429, 'Please wait a few minutes before submitting another review.', 'rate_limited');
    }

    $id = 'rev_' . substr(bin2hex(random_bytes(4)), 0, 8);
    $now = time();

    $stmt = $pdo->prepare(
        'INSERT INTO reviews (id, slug, name, city, rating, text, status, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)'
    );
    $stmt->execute([$id, $slug, $name, $city, $rating, $text, 'pending', $now]);

    jsonSuccess([
        'review' => [
            'id' => $id,
            'slug' => $slug,
            'name' => $name,
            'city' => $city,
            'rating' => $rating,
            'text' => $text,
            'status' => 'pending',
            'created_at' => $now,
        ],
    ]);
}

// ============================================================================
// Admin Moderation Endpoints (Verified Firebase User with MySQL role='admin')
// ============================================================================
$admin = requireAdminUser($pdo);

if ($action === 'all') {
    requireHttpMethod(['GET']);
    $rows = $pdo->query(
        "SELECT id, slug, name, city, rating, text, status, created_at
         FROM reviews
         ORDER BY CASE WHEN status = 'pending' THEN 0 ELSE 1 END, created_at DESC
         LIMIT 200"
    )->fetchAll();
    jsonSuccess(['reviews' => $rows]);
}

if ($action === 'moderate') {
    requireHttpMethod(['POST']);
    $body = readJsonBody(8192);
    $id = sanitizeStringInput($body['id'] ?? '', 32);
    $status = sanitizeStringInput($body['status'] ?? '', 16);

    if ($id === '' || !in_array($status, ['approved', 'rejected', 'pending', 'delete'], true)) {
        jsonError(400, 'Valid review ID and status are required', 'invalid_moderation');
    }

    $existsStmt = $pdo->prepare('SELECT id FROM reviews WHERE id = ? LIMIT 1');
    $existsStmt->execute([$id]);
    if (!$existsStmt->fetch()) {
        jsonError(404, 'Review not found', 'review_not_found');
    }

    if ($status === 'delete') {
        $pdo->prepare('DELETE FROM reviews WHERE id = ?')->execute([$id]);
    } else {
        $pdo->prepare('UPDATE reviews SET status = ? WHERE id = ?')->execute([$status, $id]);
    }

    recordAdminAuditLog($pdo, $admin['id'], 'moderate_review', 'review', $id, ['status' => $status]);
    jsonSuccess(['id' => $id, 'status' => $status]);
}

jsonError(400, 'Unknown action', 'unknown_action');
