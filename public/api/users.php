<?php
header('Content-Type: application/json; charset=utf-8');
header('X-Content-Type-Options: nosniff');

function respond($code, $data) {
    http_response_code($code);
    echo json_encode($data);
    exit;
}

$usersFile = __DIR__ . '/users.json';
$settingsFile = __DIR__ . '/site-settings.json';

function loadUsers($file) {
    if (!file_exists($file)) return [];
    $raw = json_decode(file_get_contents($file), true);
    return is_array($raw) ? $raw : [];
}

function saveUsers($file, $users) {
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

    $users = loadUsers($usersFile);
    $foundIdx = -1;
    foreach ($users as $idx => $u) {
        if (strtolower($u['email']) === strtolower($email)) {
            $foundIdx = $idx;
            break;
        }
    }

    if ($action === 'register') {
        if ($foundIdx >= 0) respond(409, ['error' => 'Account already exists. Please sign in.']);
        if (strlen($password) < 4) respond(400, ['error' => 'Password must be at least 4 characters']);
        $newUser = [
            'id' => 'usr_' . substr(bin2hex(random_bytes(5)), 0, 10),
            'name' => $name ?: explode('@', $email)[0],
            'email' => strtolower($email),
            'phone' => $phone,
            'password_hash' => password_hash($password, PASSWORD_DEFAULT),
            'is_pro' => false,
            'created_at' => time(),
            'last_login' => time(),
        ];
        $users[] = $newUser;
        saveUsers($usersFile, $users);
        unset($newUser['password_hash']);
        respond(200, ['ok' => true, 'user' => $newUser]);
    }

    if ($action === 'login') {
        if ($foundIdx < 0) respond(401, ['error' => 'No account found with that email']);
        $user = $users[$foundIdx];
        if (!password_verify($password, $user['password_hash'] ?? '')) {
            respond(401, ['error' => 'Incorrect password']);
        }
        $users[$foundIdx]['last_login'] = time();
        saveUsers($usersFile, $users);
        unset($user['password_hash']);
        respond(200, ['ok' => true, 'user' => $user]);
    }

    // oauth / OTP quick sign-in
    if ($foundIdx >= 0) {
        $users[$foundIdx]['last_login'] = time();
        saveUsers($usersFile, $users);
        $user = $users[$foundIdx];
        unset($user['password_hash']);
        respond(200, ['ok' => true, 'user' => $user]);
    } else {
        $newUser = [
            'id' => 'usr_' . substr(bin2hex(random_bytes(5)), 0, 10),
            'name' => $name ?: explode('@', $email)[0],
            'email' => strtolower($email),
            'phone' => $phone,
            'password_hash' => '',
            'is_pro' => false,
            'created_at' => time(),
            'last_login' => time(),
        ];
        $users[] = $newUser;
        saveUsers($usersFile, $users);
        unset($newUser['password_hash']);
        respond(200, ['ok' => true, 'user' => $newUser]);
    }
}

// Protected Admin User Management
$settings = file_exists($settingsFile) ? (json_decode(file_get_contents($settingsFile), true) ?: []) : [];
$adminPin = $settings['admin_pin'] ?? 'smooch2026';
$providedPin = $_SERVER['HTTP_X_ADMIN_PIN'] ?? '';

if (!$providedPin || !hash_equals((string)$adminPin, (string)$providedPin)) {
    respond(401, ['error' => 'Unauthorized']);
}

if ($method === 'GET' && $action === 'list') {
    $users = array_map(function ($u) {
        unset($u['password_hash']);
        return $u;
    }, loadUsers($usersFile));
    usort($users, fn($a, $b) => ($b['created_at'] ?? 0) <=> ($a['created_at'] ?? 0));
    respond(200, ['users' => $users]);
}

if ($method === 'POST' && $action === 'toggle_pro') {
    $body = json_decode(file_get_contents('php://input'), true) ?: [];
    $uid = $body['id'] ?? '';
    $users = loadUsers($usersFile);
    foreach ($users as &$u) {
        if ($u['id'] === $uid) {
            $u['is_pro'] = !($u['is_pro'] ?? false);
        }
    }
    saveUsers($usersFile, $users);
    respond(200, ['ok' => true]);
}

if ($method === 'POST' && $action === 'delete') {
    $body = json_decode(file_get_contents('php://input'), true) ?: [];
    $uid = $body['id'] ?? '';
    $users = array_filter(loadUsers($usersFile), fn($u) => $u['id'] !== $uid);
    saveUsers($usersFile, $users);
    respond(200, ['ok' => true]);
}

respond(400, ['error' => 'Unknown action']);
