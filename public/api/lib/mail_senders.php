<?php
declare(strict_types=1);

/*
 * The three mailboxes the site sends from, and which goes first for each email.
 * Each has a daily count. When one is full or refuses, the next one in line takes over.
 */

/** Paid gift links and the claim page's code. These may use a sender's whole allowance; other mail leaves a third of it. */
const MAIL_FIRST_IN_LINE = ['special_gift', 'guest_gift_claim', 'dil_se_book', 'email_otp'];
const MAIL_DELIVERY = ['special_gift', 'guest_gift_claim', 'dil_se_book', 'card_share'];
const MAIL_WELCOME = ['welcome_user', 'welcome'];
/** A sender that has just refused an email is left alone this long, unless a first-in-line email has nowhere else to go. */
const MAIL_REST_SECONDS = 600;

/** The senders that have been set up, by name. */
function mailSenders(array $cfg): array {
    $mailbox = trim((string)($cfg['smtp_user'] ?? ''));
    $from = filter_var($mailbox, FILTER_VALIDATE_EMAIL) ? $mailbox : 'support@smoochpage.store';
    $gmail = trim((string)($cfg['gmail_user'] ?? ''));
    $all = [
        'brevo' => [
            'host' => trim((string)($cfg['brevo_smtp_host'] ?? '')) ?: 'smtp-relay.brevo.com',
            'port' => (int)($cfg['brevo_smtp_port'] ?? 0) ?: 587,
            'user' => trim((string)($cfg['brevo_smtp_login'] ?? '')),
            'pass' => trim((string)($cfg['brevo_smtp_key'] ?? '')),
            'from' => $from,
            'limit' => (int)($cfg['brevo_daily_limit'] ?? 0) ?: 290,
        ],
        'gmail' => [
            'host' => trim((string)($cfg['gmail_smtp_host'] ?? '')) ?: 'smtp.gmail.com',
            'port' => (int)($cfg['gmail_smtp_port'] ?? 0) ?: 465,
            'user' => $gmail,
            // Google shows app passwords with spaces in them.
            'pass' => str_replace(' ', '', (string)($cfg['gmail_app_password'] ?? '')),
            'from' => $gmail,
            'reply_to' => $from,
            'limit' => (int)($cfg['gmail_daily_limit'] ?? 0) ?: 100,
        ],
        'hostinger' => [
            'host' => trim((string)($cfg['smtp_host'] ?? '')),
            'port' => (int)($cfg['smtp_port'] ?? 0) ?: 465,
            'user' => $mailbox,
            'pass' => (string)($cfg['smtp_pass'] ?? ''),
            'from' => $from,
            'limit' => (int)($cfg['hostinger_daily_limit'] ?? 0) ?: 90,
        ],
    ];
    return array_filter($all, static fn(array $s): bool => $s['host'] !== '' && $s['user'] !== '' && $s['pass'] !== '');
}

/** Which sender goes first for this email, and who takes over after it. */
function mailRoute(string $templateType): array {
    if (in_array($templateType, MAIL_DELIVERY, true)) {
        return ['brevo', 'hostinger', 'gmail'];
    }
    if (in_array($templateType, MAIL_WELCOME, true)) {
        return ['gmail', 'hostinger', 'brevo'];
    }
    return ['hostinger', 'brevo', 'gmail'];
}

/** One row for every time an email is handed to a sender. Returns false when it can't be kept, and mail still goes out. */
function mailEnsureAttempts(PDO $pdo): bool {
    static $ready = null;
    $ready ??= new WeakMap();
    if (isset($ready[$pdo])) {
        return true;
    }
    try {
        if ($pdo->inTransaction()) {
            $pdo->query('SELECT 1 FROM email_send_attempts LIMIT 1'); // Creating a table would commit the caller's work.
        } else {
            $sqlite = $pdo->getAttribute(PDO::ATTR_DRIVER_NAME) === 'sqlite';
            $pdo->exec('CREATE TABLE IF NOT EXISTS email_send_attempts (
                id VARCHAR(32) NOT NULL PRIMARY KEY,
                log_id VARCHAR(32) NOT NULL,
                dedupe_key VARCHAR(128) NULL,
                sender VARCHAR(16) NOT NULL,
                status VARCHAR(16) NOT NULL,
                error VARCHAR(500) NULL,
                created_at INTEGER NOT NULL' . ($sqlite ? ')' : ',
                KEY idx_esa_sender (sender, created_at),
                KEY idx_esa_dedupe (dedupe_key),
                KEY idx_esa_log (log_id)
            ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci'));
        }
        $ready[$pdo] = true;
        return true;
    } catch (Throwable $e) {
        logApiError('mail_attempts_table_failed', $e);
        return false;
    }
}

/** What a sender has used in the last 24 hours, and whether it is resting after a refusal. Unclear sends count as used. */
function mailSenderUse(PDO $pdo, string $name, int $now): array {
    $stmt = $pdo->prepare("SELECT COUNT(*) FROM email_send_attempts WHERE sender = ? AND created_at > ? AND status NOT IN ('refused', 'bad_address')");
    $stmt->execute([$name, $now - 86400]);
    $used = (int)$stmt->fetchColumn();
    $last = $pdo->prepare("SELECT error, created_at FROM email_send_attempts WHERE sender = ? AND status = 'refused' ORDER BY created_at DESC LIMIT 1");
    $last->execute([$name]);
    $refused = $last->fetch(PDO::FETCH_ASSOC) ?: null;
    $resting = false;
    if ($refused && (int)$refused['created_at'] > $now - MAIL_REST_SECONDS) {
        $since = $pdo->prepare("SELECT COUNT(*) FROM email_send_attempts WHERE sender = ? AND status = 'sent' AND created_at > ?");
        $since->execute([$name, (int)$refused['created_at']]);
        $resting = (int)$since->fetchColumn() === 0;
    }
    return ['used' => $used, 'resting' => $resting, 'last_error' => $refused['error'] ?? null, 'last_error_at' => $refused ? (int)$refused['created_at'] : null];
}

/** The senders this email may use now, best first. */
function mailPickSenders(PDO $pdo, array $senders, string $templateType, bool $counted, int $now): array {
    $first = in_array($templateType, MAIL_FIRST_IN_LINE, true);
    $ready = $resting = [];
    foreach (mailRoute($templateType) as $name) {
        if (!isset($senders[$name])) {
            continue;
        }
        $use = $counted ? mailSenderUse($pdo, $name, $now) : ['used' => 0, 'resting' => false];
        $limit = $senders[$name]['limit'];
        if (!$first && $name !== 'gmail') {
            $limit -= intdiv($limit, 3);
        }
        if ($use['used'] >= $limit) {
            continue;
        }
        if ($use['resting']) {
            $resting[] = $name;
        } else {
            $ready[] = $name;
        }
    }
    return $first ? array_merge($ready, $resting) : $ready;
}

/** What became of an earlier try at the same email: sent, unclear, busy, or null when it is free to go. */
function mailEarlierTry(PDO $pdo, string $dedupeKey, int $now): ?string {
    $stmt = $pdo->prepare("SELECT status, created_at FROM email_send_attempts WHERE dedupe_key = ? AND status IN ('sent', 'unclear', 'sending')");
    $stmt->execute([$dedupeKey]);
    $found = null;
    foreach ($stmt->fetchAll(PDO::FETCH_ASSOC) as $row) {
        if ($row['status'] === 'sent') {
            return 'sent';
        }
        // A try that never finished was cut off part way, so nobody knows if it arrived.
        $found = $row['status'] === 'sending' && (int)$row['created_at'] > $now - 600 ? 'busy' : ($found ?? 'unclear');
    }
    return $found;
}

/** Admin pressed Retry on an email that may have arrived. Their choice, so stop holding it back. */
function mailAllowAgain(PDO $pdo, string $dedupeKey): void {
    if (mailEnsureAttempts($pdo)) {
        $pdo->prepare("UPDATE email_send_attempts SET status = 'unclear_retried' WHERE dedupe_key = ? AND status IN ('unclear', 'sending')")->execute([$dedupeKey]);
    }
}

/** For the admin page: every sender, what it has left today and why it last refused. */
function mailSenderReport(PDO $pdo, array $cfg, ?int $now = null): array {
    $now ??= time();
    $set = mailSenders($cfg);
    $counted = mailEnsureAttempts($pdo);
    $out = [];
    foreach (['brevo' => 'Gift links', 'gmail' => 'Welcome emails', 'hostinger' => 'Everything else'] as $name => $job) {
        $use = $counted ? mailSenderUse($pdo, $name, $now) : ['used' => 0, 'resting' => false, 'last_error' => null, 'last_error_at' => null];
        $limit = $set[$name]['limit'] ?? 0;
        $out[] = ['name' => $name, 'job' => $job, 'ready' => isset($set[$name]), 'from' => $set[$name]['from'] ?? null, 'limit' => $limit, 'left' => max(0, $limit - $use['used'])] + $use;
    }
    return $out;
}

/** Adds the sender and the senders' own errors to rows from email_logs. */
function mailAddSenders(PDO $pdo, array $logs): array {
    if ($logs === [] || !mailEnsureAttempts($pdo)) {
        return $logs;
    }
    $ids = array_column($logs, 'id');
    $stmt = $pdo->prepare('SELECT log_id, sender, status FROM email_send_attempts WHERE log_id IN (' . implode(',', array_fill(0, count($ids), '?')) . ') ORDER BY created_at');
    $stmt->execute($ids);
    $by = [];
    foreach ($stmt->fetchAll(PDO::FETCH_ASSOC) as $row) {
        // The one that sent it wins; otherwise the last one tried.
        if (($by[$row['log_id']]['status'] ?? '') !== 'sent') {
            $by[$row['log_id']] = $row;
        }
    }
    foreach ($logs as &$log) {
        $log['sender'] = $by[$log['id']]['sender'] ?? null;
    }
    return $logs;
}
