<?php
header('Content-Type: application/json; charset=utf-8');
header('X-Content-Type-Options: nosniff');
require_once __DIR__ . '/db.php';

function respond($code, $data) {
    http_response_code($code);
    echo json_encode($data);
    exit;
}

$usersFile = __DIR__ . '/users.json';
$settingsFile = __DIR__ . '/site-settings.json';
$pdo = getDbConnection();

function loadUsersJson($file) {
    if (!file_exists($file)) return [];
    $raw = json_decode(file_get_contents($file), true);
    return is_array($raw) ? $raw : [];
}

function saveUsersJson($file, $users) {
    file_put_contents($file, json_encode(array_values($users), JSON_PRETTY_PRINT));
}

$action = $_GET['action'] ?? '';
$method = $_SERVER['REQUEST_METHOD'] ?? 'GET';

if ($method === 'POST' && ($action === 'register' || $action === 'login' || $action === 'oauth')) {
    $body = json_decode(file_get_contents('php://input'), true) ?: [];
    $email = filter_var(trim($body['email'] ?? ''), FILTER_VALIDATE_EMAIL);
    $name = trim($body['name'] ?? '');
    $phone = preg_replace('/[^0-9+]/', '', trim($body['phone'] ?? ''));
    $password = $body['password'] ?? '';

    if (!$email) respond(400, ['error' => 'Valid email address is required']);
    $emailLower = strtolower($email);
    $now = time();

    if ($pdo) {
        $stmt = $pdo->prepare('SELECT * FROM users WHERE email = ? LIMIT 1');
        $stmt->execute([$emailLower]);
        $existing = $stmt->fetch();

        if ($action === 'register') {
            if ($existing) respond(409, ['error' => 'Account already exists. Please sign in.']);
            if (strlen($password) < 4) respond(400, ['error' => 'Password must be at least 4 characters']);
            $id = 'usr_' . substr(bin2hex(random_bytes(5)), 0, 10);
            $hash = password_hash($password, PASSWORD_DEFAULT);
            $dispName = $name ?: explode('@', $emailLower)[0];
            $ins = $pdo->prepare('INSERT INTO users (id, name, email, phone, password_hash, is_pro, created_at, last_login) VALUES (?, ?, ?, ?, ?, 0, ?, ?)');
            $ins->execute([$id, $dispName, $emailLower, $phone, $hash, $now, $now]);
            respond(200, ['ok' => true, 'user' => ['id' => $id, 'name' => $dispName, 'email' => $emailLower, 'phone' => $phone, 'is_pro' => false]]);
        }

        if ($action === 'login') {
            if (!$existing) respond(401, ['error' => 'No account found with that email']);
            if (!password_verify($password, $existing['password_hash'] ?? '')) respond(401, ['error' => 'Incorrect password']);
            $pdo->prepare('UPDATE users SET last_login = ? WHERE id = ?')->execute([$now, $existing['id']]);
            unset($existing['password_hash']);
            $existing['is_pro'] = (bool)$existing['is_pro'];
            respond(200, ['ok' => true, 'user' => $existing]);
        }

        // oauth
        if ($existing) {
            $pdo->prepare('UPDATE users SET last_login = ? WHERE id = ?')->execute([$now, $existing['id']]);
            unset($existing['password_hash']);
            $existing['is_pro'] = (bool)$existing['is_pro'];
            respond(200, ['ok' => true, 'user' => $existing]);
        } else {
            $id = 'usr_' . substr(bin2hex(random_bytes(5)), 0, 10);
            $dispName = $name ?: explode('@', $emailLower)[0];
            $pdo->prepare('INSERT INTO users (id, name, email, phone, password_hash, is_pro, created_at, last_login) VALUES (?, ?, ?, ?, "", 0, ?, ?)')
                ->execute([$id, $dispName, $emailLower, $phone, $now, $now]);
            respond(200, ['ok' => true, 'user' => ['id' => $id, 'name' => $dispName, 'email' => $emailLower, 'phone' => $phone, 'is_pro' => false]]);
        }
    }

    // JSON Fallback
    $users = loadUsersJson($usersFile);
    $foundIdx = -1;
    foreach ($users as $idx => $u) {
        if (strtolower($u['email']) === $emailLower) {
            $foundIdx = $idx;
            break;
        }
    }

    if ($action === 'register') {
        if ($foundIdx >= 0) respond(409, ['error' => 'Account already exists. Please sign in.']);
        if (strlen($password) < 4) respond(400, ['error' => 'Password must be at least 4 characters']);
        $newUser = [
            'id' => 'usr_' . substr(bin2hex(random_bytes(5)), 0, 10),
            'name' => $name ?: explode('@', $emailLower)[0],
            'email' => $emailLower,
            'phone' => $phone,
            'password_hash' => password_hash($password, PASSWORD_DEFAULT),
            'is_pro' => false,
            'created_at' => $now,
            'last_login' => $now,
        ];
        $users[] = $newUser;
        saveUsersJson($usersFile, $users);
        unset($newUser['password_hash']);
        respond(200, ['ok' => true, 'user' => $newUser]);
    }

    if ($action === 'login') {
        if ($foundIdx < 0) respond(401, ['error' => 'No account found with that email']);
        $user = $users[$foundIdx];
        if (!password_verify($password, $user['password_hash'] ?? '')) respond(401, ['error' => 'Incorrect password']);
        $users[$foundIdx]['last_login'] = $now;
        saveUsersJson($usersFile, $users);
        unset($user['password_hash']);
        respond(200, ['ok' => true, 'user' => $user]);
    }

    if ($foundIdx >= 0) {
        $users[$foundIdx]['last_login'] = $now;
        saveUsersJson($usersFile, $users);
        $user = $users[$foundIdx];
        unset($user['password_hash']);
        respond(200, ['ok' => true, 'user' => $user]);
    } else {
        $newUser = [
            'id' => 'usr_' . substr(bin2hex(random_bytes(5)), 0, 10),
            'name' => $name ?: explode('@', $emailLower)[0],
            'email' => $emailLower,
            'phone' => $phone,
            'password_hash' => '',
            'is_pro' => false,
            'created_at' => $now,
            'last_login' => $now,
        ];
        $users[] = $newUser;
        saveUsersJson($usersFile, $users);
        unset($newUser['password_hash']);
        respond(200, ['ok' => true, 'user' => $newUser]);
    }
}

// Protected Admin Endpoints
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

if ($method === 'GET' && $action === 'list') {
    if ($pdo) {
        $rows = $pdo->query('SELECT id, name, email, phone, is_pro, created_at, last_login FROM users ORDER BY created_at DESC LIMIT 200')->fetchAll();
        foreach ($rows as &$r) $r['is_pro'] = (bool)$r['is_pro'];
        respond(200, ['users' => $rows]);
    }
    $users = array_map(function ($u) {
        unset($u['password_hash']);
        return $u;
    }, loadUsersJson($usersFile));
    usort($users, fn($a, $b) => ($b['created_at'] ?? 0) <=> ($a['created_at'] ?? 0));
    respond(200, ['users' => $users]);
}

if ($method === 'POST' && $action === 'toggle_pro') {
    $body = json_decode(file_get_contents('php://input'), true) ?: [];
    $uid = $body['id'] ?? '';
    if ($pdo) {
        $pdo->prepare('UPDATE users SET is_pro = NOT is_pro WHERE id = ?')->execute([$uid]);
        respond(200, ['ok' => true]);
    }
    $users = loadUsersJson($usersFile);
    foreach ($users as &$u) {
        if ($u['id'] === $uid) $u['is_pro'] = !($u['is_pro'] ?? false);
    }
    saveUsersJson($usersFile, $users);
    respond(200, ['ok' => true]);
}

if ($method === 'POST' && $action === 'delete') {
    $body = json_decode(file_get_contents('php://input'), true) ?: [];
    $uid = $body['id'] ?? '';
    if ($pdo) {
        $pdo->prepare('DELETE FROM users WHERE id = ?')->execute([$uid]);
        respond(200, ['ok' => true]);
    }
    $users = array_filter(loadUsersJson($usersFile), fn($u) => $u['id'] !== $uid);
    saveUsersJson($usersFile, $users);
    respond(200, ['ok' => true]);
}

respond(400, ['error' => 'Unknown action']);
