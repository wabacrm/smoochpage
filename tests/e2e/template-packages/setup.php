<?php
// Creates the SQLite database, test signing keys cache, config and tokens for the local E2E run.
$E = $argv[1];
$site = $argv[2];
require $site . '/api/vendor/autoload.php';
use Firebase\JWT\JWT;
@unlink("$E/db.sqlite");
$pdo = new PDO("sqlite:$E/db.sqlite");
$pdo->setAttribute(PDO::ATTR_ERRMODE, PDO::ERRMODE_EXCEPTION);
foreach (array_filter(array_map('trim', explode(";\n", file_get_contents("$E/schema.sql")))) as $sql) $pdo->exec($sql);
$pdo->exec('ALTER TABLE users ADD COLUMN photo_url TEXT');
$now = time();
$pdo->prepare('INSERT INTO users (id, firebase_uid, auth_provider, name, email, role, created_at, last_login) VALUES (?,?,?,?,?,?,?,?)')
    ->execute(['usr_admin_e2e', 'e2e-admin-uid', 'password', 'E2E Admin', 'admin@e2e.test', 'admin', $now, $now]);
$pdo->prepare('INSERT INTO users (id, firebase_uid, auth_provider, name, email, role, created_at, last_login) VALUES (?,?,?,?,?,?,?,?)')
    ->execute(['usr_cust_e2e', 'e2e-cust-uid', 'password', 'E2E Customer', 'customer@e2e.test', 'customer', $now, $now]);
$cert = file_get_contents("$E/cert.pem");
file_put_contents("$E/tmp/smoochpage_firebase_x509_v1.json", json_encode(['expires_at' => $now + 86400, 'keys' => ['e2ekid' => $cert]]));
file_put_contents("$E/config.php", '<?php return ' . var_export([
    'app_env' => 'test',
    'db_dsn' => "sqlite:$E/db.sqlite",
    'db_name' => 'e2e', 'db_user' => 'e2e',
    'firebase_project_id' => 'smooch-e2e',
    'template_import_enabled' => getenv('E2E_IMPORT_DISABLED') === '1' ? false : true,
    'template_storage_dir' => "$E/store",
    'template_signing_secret' => str_repeat('e', 48),
    'allowed_origins' => ['http://127.0.0.1:8090'],
    'email_dry_run' => true,
], true) . ';');
$key = file_get_contents("$E/key.pem");
$tok = static function (string $uid, string $email, string $name) use ($key, $now) {
    return JWT::encode(['iss' => 'https://securetoken.google.com/smooch-e2e', 'aud' => 'smooch-e2e', 'sub' => $uid, 'iat' => $now, 'exp' => $now + 3600 * 6, 'auth_time' => $now, 'email' => $email, 'email_verified' => true, 'name' => $name, 'firebase' => ['sign_in_provider' => 'password']], $key, 'RS256', 'e2ekid');
};
file_put_contents("$E/tokens.json", json_encode(['admin' => $tok('e2e-admin-uid', 'admin@e2e.test', 'E2E Admin'), 'customer' => $tok('e2e-cust-uid', 'customer@e2e.test', 'E2E Customer'), 'other' => $tok('e2e-other-uid', 'other@e2e.test', 'Other Customer')]));
echo "setup ok\n";
