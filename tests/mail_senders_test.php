<?php
declare(strict_types=1);
// Which sender takes each email, what happens when one is full or refuses, and that nobody gets a second copy.
require_once dirname(__DIR__) . '/public/api/lib/email_engine.php';

$bad = 0;
function ok(bool $good, string $what): void {
    global $bad;
    echo ($good ? 'PASS: ' : 'FAIL: ') . $what . "\n";
    $bad += $good ? 0 : 1;
}

/** SQLite by default. With TEST_DB_DSN, the live site's own tables on a throwaway database. */
function db(): PDO {
    if ($dsn = getenv('TEST_DB_DSN')) {
        $name = (string)getenv('TEST_DB_NAME');
        if (!str_contains($name, 'test') || !str_contains($dsn, 'dbname=' . $name)) {
            fwrite(STDERR, "Refusing to clear a database that isn't named as a test\n");
            exit(1);
        }
        $pdo = new PDO($dsn, (string)getenv('TEST_DB_USER'), (string)getenv('TEST_DB_PASS'), [PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION, PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC]);
        $pdo->exec('DROP TABLE IF EXISTS email_send_attempts, email_queue, email_logs, email_templates, email_automation_rules, email_preferences, email_suppressions, email_campaigns');
        $root = dirname(__DIR__) . '/project-audit/';
        preg_match('/CREATE TABLE IF NOT EXISTS `email_logs`.*?KEY `idx_email_logs_status_created`[^\n]*\)/s', (string)file_get_contents($root . 'SMOOCHPAGE_FINAL_DATABASE.sql'), $logs);
        $pdo->exec($logs[0] . ') ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci');
        $all = $pdo->query((string)file_get_contents($root . 'phase-2-email-automation-migration.sql'));
        while ($all->nextRowset()) {
            // Runs every statement in the file, and stops on the first that fails.
        }
        $pdo->exec('DELETE FROM email_templates');
        $pdo->setAttribute(PDO::ATTR_EMULATE_PREPARES, false);
        return $pdo;
    }
    $pdo = new PDO('sqlite::memory:');
    $pdo->setAttribute(PDO::ATTR_ERRMODE, PDO::ERRMODE_EXCEPTION);
    $pdo->setAttribute(PDO::ATTR_DEFAULT_FETCH_MODE, PDO::FETCH_ASSOC);
    $pdo->exec('CREATE TABLE email_logs (id TEXT PRIMARY KEY, user_id TEXT, recipient_email TEXT, subject TEXT, template_type TEXT, status TEXT, error_message TEXT, created_at INTEGER);
        CREATE TABLE email_queue (id TEXT PRIMARY KEY, idempotency_key TEXT NOT NULL UNIQUE, rule_id TEXT, campaign_id TEXT, event_name TEXT, event_id TEXT, user_id TEXT, recipient_email TEXT, template_key TEXT, category TEXT, subject TEXT, payload_json TEXT, status TEXT, attempts INTEGER DEFAULT 0, max_attempts INTEGER, scheduled_at INTEGER, next_retry_at INTEGER, last_attempt_at INTEGER, sent_at INTEGER, error_category TEXT, last_error TEXT, worker_token TEXT, lease_expires_at INTEGER, created_at INTEGER, updated_at INTEGER);
        CREATE TABLE email_templates (template_key TEXT PRIMARY KEY, name TEXT, category TEXT, subject TEXT, html_body TEXT, text_body TEXT, is_active INTEGER, version INTEGER, created_at INTEGER, updated_at INTEGER);
        CREATE TABLE email_automation_rules (id TEXT PRIMARY KEY, sent_count INTEGER DEFAULT 0, failed_count INTEGER DEFAULT 0, last_executed_at INTEGER, updated_at INTEGER);
        CREATE TABLE email_preferences (user_id TEXT); CREATE TABLE email_suppressions (email TEXT, scope TEXT, reason TEXT); CREATE TABLE email_campaigns (id TEXT)');
    return $pdo;
}

$sent = [];
$answers = []; // sender => what it says; anything else is "sent"
$cfg = [
    'smtp_host' => 'h', 'smtp_user' => 'support@smoochpage.store', 'smtp_pass' => 'p',
    'brevo_smtp_login' => 'b', 'brevo_smtp_key' => 'p', 'gmail_user' => 'old@gmail.com', 'gmail_app_password' => 'ab cd',
    'mail_deliver' => static function (array $sender, array $message) use (&$sent, &$answers): array {
        $name = match ($sender['host']) { 'h' => 'hostinger', 'smtp.gmail.com' => 'gmail', default => 'brevo' };
        $status = $answers[$name] ?? 'sent';
        if ($status === 'sent') {
            $sent[] = [$name, $message['to'], $message['html']];
        }
        return ['status' => $status, 'error' => $status === 'sent' ? null : "$name said no"];
    },
];
$mail = static fn(PDO $pdo, string $type, array $more = []): array => sendSmtpEmail($pdo, $more + ['to' => 'a@example.com', 'subject' => 'S', 'html' => '<p>x</p>', 'template_type' => $type], $more['cfg'] ?? $cfg);

$pdo = db();
ok($mail($pdo, 'special_gift')['sender'] === 'brevo', 'a gift link goes through Brevo');
ok($mail($pdo, 'guest_gift_claim')['sender'] === 'brevo', 'a guest gift link goes through Brevo');
ok($mail($pdo, 'welcome_user')['sender'] === 'gmail', 'a welcome email goes through Gmail');
ok($mail($pdo, 'card_published')['sender'] === 'hostinger', 'a card published email goes through Hostinger');
ok($mail($pdo, 'email_otp')['sender'] === 'hostinger', 'the claim page code stays on Hostinger');
ok(mailSenders($cfg)['gmail']['pass'] === 'abcd', 'spaces in Google’s app password are dropped');

$answers = ['brevo' => 'refused'];
$r = $mail($pdo, 'special_gift');
ok($r['ok'] && $r['sender'] === 'hostinger', 'Hostinger takes over when Brevo refuses');
ok($mail($pdo, 'card_share')['sender'] === 'hostinger' && (int)$pdo->query("SELECT COUNT(*) FROM email_send_attempts WHERE sender = 'brevo' AND status = 'refused'")->fetchColumn() === 1, 'a sender that just refused is left alone for a while');
$report = array_column(mailSenderReport($pdo, $cfg), null, 'name');
ok($report['brevo']['resting'] && $report['brevo']['last_error'] === 'brevo said no' && $report['brevo']['left'] === 288, 'the report shows the real error and what is left, without counting refusals');

// Daily counts
$pdo = db();
$answers = [];
$small = ['brevo_daily_limit' => 3, 'hostinger_daily_limit' => 3, 'gmail_daily_limit' => 1] + $cfg;
$who = [];
for ($i = 0; $i < 7; $i++) {
    $who[] = $mail($pdo, 'special_gift', ['cfg' => $small])['sender'] ?? 'none';
}
ok($who === ['brevo', 'brevo', 'brevo', 'hostinger', 'hostinger', 'hostinger', 'gmail'], 'gift links fill each sender in turn');
$r = $mail($pdo, 'special_gift', ['cfg' => $small]);
ok(!$r['ok'] && $r['deferred'] && str_contains($r['detail'], 'full'), 'nothing is sent once all are full');
$pdo->exec('UPDATE email_send_attempts SET created_at = created_at - 86401');
ok($mail($pdo, 'special_gift', ['cfg' => $small])['sender'] === 'brevo', 'the room comes back after 24 hours');

$pdo = db();
$who = [];
for ($i = 0; $i < 6; $i++) {
    $who[] = $mail($pdo, 'card_published', ['cfg' => $small])['sender'] ?? 'none';
}
ok($who === ['hostinger', 'hostinger', 'brevo', 'brevo', 'gmail', 'none'], 'ordinary emails leave room for gift links');
ok($mail($pdo, 'special_gift', ['cfg' => $small])['sender'] === 'brevo', 'a gift link still gets that room');

// Waiting, and no second copies
$pdo = db();
$sent = [];
$answers = ['brevo' => 'refused', 'hostinger' => 'refused', 'gmail' => 'refused'];
$gift = ['dedupe_key' => 'special_gift:o1', 'queue_if_unsent' => true, 'html' => '<p>link</p>'];
$r = $mail($pdo, 'special_gift', $gift);
ok(!$r['ok'] && !empty($r['queued']), 'a gift link nobody can take waits in the queue');
ok(!empty($mail($pdo, 'special_gift', $gift)['queued']) && (int)$pdo->query('SELECT COUNT(*) FROM email_queue')->fetchColumn() === 1, 'asking again does not queue a second one');
$viaCfg = static fn(PDO $p, array $o): array => sendSmtpEmail($p, $o, $cfg);
$answers = [];
$stats = emailEngineProcessQueue($pdo, 5, $viaCfg, time() + 120);
ok($stats['sent'] === 1 && $sent === [['brevo', 'a@example.com', '<p>link</p>']], 'the queue sends that same email when a sender is back');
$r = $mail($pdo, 'special_gift', $gift);
ok($r['ok'] && count($sent) === 1, 'after that, asking again says sent and sends nothing');

$pdo = db();
$sent = [];
$answers = ['brevo' => 'unclear'];
$r = $mail($pdo, 'special_gift', $gift);
ok(!$r['ok'] && $sent === [], 'an email that may have arrived is not handed to another sender');
$answers = [];
ok(!empty($mail($pdo, 'special_gift', $gift)['unclear']) && $sent === [], 'nor sent again later');
mailAllowAgain($pdo, 'special_gift:o1');
ok($mail($pdo, 'special_gift', $gift)['ok'] && count($sent) === 1, 'until the admin asks for it');

$pdo = db();
$answers = ['brevo' => 'bad_address'];
$sent = [];
ok(!$mail($pdo, 'special_gift', $gift)['ok'] && $sent === [], 'an address that does not exist is not tried through the others');

// The queue waits for room without using up its attempts, and gift links leave it first.
$pdo = db();
$answers = [];
$none = ['brevo_daily_limit' => 1, 'hostinger_daily_limit' => 1, 'gmail_daily_limit' => 1] + $cfg;
foreach (['x', 'y', 'z'] as $k) {
    $mail($pdo, 'special_gift', ['cfg' => $none]);
}
$pdo->exec("INSERT INTO email_templates (template_key, name, category, subject, html_body, text_body, is_active, version, created_at, updated_at) VALUES ('card_published', 'Live', 'transactional', 'Live', '<p>Live</p>', 'Live', 1, 1, 1, 1)");
emailEngineEnqueue($pdo, ['idempotency_key' => 'c1', 'event_name' => 'card.published', 'recipient_email' => 'c@example.com', 'template_key' => 'card_published', 'subject' => 'Live']);
$mail($pdo, 'special_gift', ['cfg' => $none] + $gift);
emailEngineProcessQueue($pdo, 5, static fn(PDO $p, array $o): array => sendSmtpEmail($p, $o, $none), time() + 120);
$rows = $pdo->query('SELECT status, attempts, last_error FROM email_queue')->fetchAll();
ok(count($rows) === 2 && array_unique(array_column($rows, 'status')) === ['pending'] && array_sum(array_column($rows, 'attempts')) === 0, 'emails wait for room without using up their attempts');
$sent = [];
emailEngineProcessQueue($pdo, 1, $viaCfg, time() + 1000);
ok(($sent[0][1] ?? '') === 'a@example.com', 'the gift link leaves the queue first');
$pdo->exec("UPDATE email_queue SET created_at = created_at - 4 * 86400");
emailEngineProcessQueue($pdo, 5, static fn(PDO $p, array $o): array => sendSmtpEmail($p, $o, $none), time() + 2000);
ok($pdo->query("SELECT status FROM email_queue WHERE idempotency_key = 'c1'")->fetchColumn() === 'failed', 'an email that found no room for three days is given up');

// A payment receipt already waiting when this goes live is dropped.
$pdo->exec("INSERT INTO email_templates (template_key, name, category, subject, html_body, text_body, is_active, version, created_at, updated_at) VALUES ('payment_succeeded', 'Paid', 'transactional', 'Paid', 'Paid', 'Paid', 1, 1, 1, 1)");
emailEngineEnqueue($pdo, ['idempotency_key' => 'p1', 'event_name' => 'payment.succeeded', 'recipient_email' => 'p@example.com', 'template_key' => 'payment_succeeded', 'subject' => 'Paid']);
ok(emailEngineProcessQueue($pdo, 5, $viaCfg, time() + 10)['cancelled'] === 1, 'a waiting payment confirmation is cancelled');

// Every key named in the workflow reaches the config, and the page that hands errors to buyers never shows the real one.
$workflow = file_get_contents(dirname(__DIR__) . '/.github/workflows/deploy-hostinger.yml');
foreach (['BREVO_SMTP_LOGIN', 'BREVO_SMTP_KEY', 'GMAIL_USER', 'GMAIL_APP_PASSWORD'] as $key) {
    ok(str_contains($workflow, "secrets.$key") && str_contains($workflow, '"' . strtolower($key) . "\" => getenv(\"$key\")"), "$key goes from GitHub to the server");
}
$answers = ['brevo' => 'refused', 'hostinger' => 'refused', 'gmail' => 'refused'];
ok(!str_contains($mail(db(), 'special_gift')['error'], 'said no'), 'the error a buyer could see stays general');

exit($bad ? 1 : 0);
