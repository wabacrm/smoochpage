<?php
declare(strict_types=1);

require_once __DIR__ . '/mailer.php';
require_once __DIR__ . '/audit.php';

/** Razorpay already emails the buyer a receipt. Gift links are separate emails and don't pass through here. */
const EMAIL_STOPPED_EVENTS = ['payment.succeeded'];
/** How long an email waits for a sender with room before it is given up. */
const EMAIL_MAX_WAIT_SECONDS = 3 * 86400;

/**
 * Checks whether Phase 2 email automation tables exist (cached per PDO instance).
 */
function emailEngineHasTables(PDO $pdo): bool {
    static $cache = [];
    $id = spl_object_id($pdo);
    if (array_key_exists($id, $cache)) {
        return $cache[$id];
    }
    try {
        $driver = (string)$pdo->getAttribute(PDO::ATTR_DRIVER_NAME);
        if ($driver === 'sqlite') {
            $stmt = $pdo->query("SELECT COUNT(*) FROM sqlite_master WHERE type='table' AND name IN ('email_templates','email_automation_rules','email_queue','email_preferences','email_suppressions','email_campaigns')");
            $cache[$id] = ((int)$stmt->fetchColumn()) === 6;
        } else {
            $stmt = $pdo->query("SHOW TABLES LIKE 'email_queue'");
            $cache[$id] = (bool)$stmt->fetchColumn();
        }
    } catch (Throwable $e) {
        $cache[$id] = false;
    }
    return $cache[$id];
}

/**
 * Safe variable substitution ({{key}}) with zero PHP/JS evaluation.
 * Escapes HTML entities in HTML body; strips newlines in subject.
 */
function emailEngineRenderTemplate(string $subjectTpl, string $htmlTpl, string $textTpl, array $vars): array {
    $render = static function (string $tpl, bool $escapeHtml) use ($vars): string {
        return (string)preg_replace_callback('/\{\{\s*([a-zA-Z0-9_]+)\s*\}\}/', static function (array $m) use ($vars, $escapeHtml): string {
            $key = $m[1];
            if (!array_key_exists($key, $vars) || $vars[$key] === null) {
                return '';
            }
            $val = (string)$vars[$key];
            if ($escapeHtml) {
                return htmlspecialchars($val, ENT_QUOTES, 'UTF-8');
            }
            return sanitizeStringInput($val, 1000);
        }, $tpl);
    };

    $subject = stripHeaderInjection($render($subjectTpl, false));
    $html = $render($htmlTpl, true);
    $text = $render($textTpl !== '' ? $textTpl : strip_tags($htmlTpl), false);

    return [
        'subject' => $subject !== '' ? $subject : 'SmoochPage Studio Notification',
        'html' => $html,
        'text' => $text,
    ];
}

/**
 * Ensures an `email_preferences` row exists for a user (marketing_enabled defaults to 0).
 * Returns the raw one-click unsubscribe token only when newly generated or rotated.
 */
function emailEngineEnsurePreferences(PDO $pdo, string $userId, string $email, bool $rotateToken = false): ?array {
    if (!emailEngineHasTables($pdo) || $userId === '' || !filter_var($email, FILTER_VALIDATE_EMAIL)) {
        return null;
    }
    $cleanEmail = strtolower(trim($email));
    $stmt = $pdo->prepare('SELECT * FROM email_preferences WHERE user_id = ? LIMIT 1');
    $stmt->execute([$userId]);
    $existing = $stmt->fetch();

    $now = time();
    if ($existing && !$rotateToken) {
        if (strtolower((string)$existing['email']) !== $cleanEmail) {
            $pdo->prepare('UPDATE email_preferences SET email = ?, updated_at = ? WHERE user_id = ?')
                ->execute([$cleanEmail, $now, $userId]);
        }
        return ['preference' => $existing, 'raw_token' => null];
    }

    $rawToken = bin2hex(random_bytes(24));
    $tokenHash = hash('sha256', $rawToken);

    if ($existing) {
        $pdo->prepare('UPDATE email_preferences SET email = ?, unsubscribe_token_hash = ?, updated_at = ? WHERE user_id = ?')
            ->execute([$cleanEmail, $tokenHash, $now, $userId]);
    } else {
        $pdo->prepare(
            'INSERT INTO email_preferences (user_id, email, marketing_enabled, consent_source, consent_at, unsubscribed_at, unsubscribe_token_hash, updated_at)
             VALUES (?, ?, 0, ?, NULL, NULL, ?, ?)'
        )->execute([$userId, $cleanEmail, 'none', $tokenHash, $now]);
    }

    $stmt->execute([$userId]);
    return ['preference' => $stmt->fetch(), 'raw_token' => $rawToken];
}

/**
 * Records explicit marketing consent or unsubscribe for a user.
 */
function emailEngineSetMarketingConsent(PDO $pdo, string $userId, string $email, bool $enabled, string $source = 'account_settings'): void {
    if (!emailEngineHasTables($pdo) || $userId === '' || !filter_var($email, FILTER_VALIDATE_EMAIL)) {
        return;
    }
    emailEngineEnsurePreferences($pdo, $userId, $email);
    $cleanEmail = strtolower(trim($email));
    $now = time();

    if ($enabled) {
        $pdo->prepare(
            'UPDATE email_preferences SET marketing_enabled = 1, consent_source = ?, consent_at = ?, unsubscribed_at = NULL, updated_at = ? WHERE user_id = ?'
        )->execute([sanitizeStringInput($source, 64), $now, $now, $userId]);
        $pdo->prepare("DELETE FROM email_suppressions WHERE email = ? AND scope = 'marketing'")->execute([$cleanEmail]);
    } else {
        $pdo->prepare(
            'UPDATE email_preferences SET marketing_enabled = 0, unsubscribed_at = ?, updated_at = ? WHERE user_id = ?'
        )->execute([$now, $now, $userId]);
        $chk = $pdo->prepare('SELECT email FROM email_suppressions WHERE email = ? LIMIT 1');
        $chk->execute([$cleanEmail]);
        if ($chk->fetchColumn()) {
            $pdo->prepare("UPDATE email_suppressions SET scope = 'marketing', reason = ?, source = ? WHERE email = ?")
                ->execute(['user_opted_out', sanitizeStringInput($source, 64), $cleanEmail]);
        } else {
            $pdo->prepare('INSERT INTO email_suppressions (email, scope, reason, source, created_at) VALUES (?, ?, ?, ?, ?)')
                ->execute([$cleanEmail, 'marketing', 'user_opted_out', sanitizeStringInput($source, 64), $now]);
        }
    }
}

/**
 * Processes an unsubscribe token safely (constant-shape response, prevents enumeration).
 */
function emailEngineHandleUnsubscribeToken(PDO $pdo, string $rawToken): bool {
    if (!emailEngineHasTables($pdo)) {
        return false;
    }
    $token = preg_replace('/[^a-f0-9]/', '', strtolower(trim($rawToken)));
    if (strlen($token) < 32) {
        return false;
    }
    $hash = hash('sha256', $token);
    $stmt = $pdo->prepare('SELECT user_id, email FROM email_preferences WHERE unsubscribe_token_hash = ? LIMIT 1');
    $stmt->execute([$hash]);
    $row = $stmt->fetch();
    if (!$row) {
        return false;
    }
    emailEngineSetMarketingConsent($pdo, (string)$row['user_id'], (string)$row['email'], false, 'one_click_unsubscribe');
    return true;
}

/**
 * Evaluates send-time eligibility separating transactional vs marketing emails.
 *
 * @return array{allowed: bool, reason: string}
 */
function emailEngineCanSend(PDO $pdo, string $email, string $category, ?string $userId = null): array {
    $cleanEmail = strtolower(trim($email));
    if (!filter_var($cleanEmail, FILTER_VALIDATE_EMAIL)) {
        return ['allowed' => false, 'reason' => 'invalid_email'];
    }

    if (!emailEngineHasTables($pdo)) {
        return ['allowed' => true, 'reason' => 'ok'];
    }

    $supStmt = $pdo->prepare('SELECT scope, reason FROM email_suppressions WHERE email = ? LIMIT 1');
    $supStmt->execute([$cleanEmail]);
    $sup = $supStmt->fetch();

    if ($category === 'transactional') {
        if ($sup && ($sup['scope'] ?? '') === 'all') {
            return ['allowed' => false, 'reason' => 'suppressed_all:' . ($sup['reason'] ?? 'blocked')];
        }
        return ['allowed' => true, 'reason' => 'ok'];
    }

    // Marketing category: must NOT be suppressed and MUST have explicit opt-in consent
    if ($sup) {
        return ['allowed' => false, 'reason' => 'suppressed_marketing'];
    }

    if ($userId !== null && $userId !== '') {
        $pStmt = $pdo->prepare('SELECT marketing_enabled, unsubscribed_at FROM email_preferences WHERE user_id = ? LIMIT 1');
        $pStmt->execute([$userId]);
    } else {
        $pStmt = $pdo->prepare('SELECT marketing_enabled, unsubscribed_at FROM email_preferences WHERE email = ? LIMIT 1');
        $pStmt->execute([$cleanEmail]);
    }
    $pref = $pStmt->fetch();
    if (!$pref || (int)($pref['marketing_enabled'] ?? 0) !== 1 || !empty($pref['unsubscribed_at'])) {
        return ['allowed' => false, 'reason' => 'no_marketing_consent'];
    }

    return ['allowed' => true, 'reason' => 'ok'];
}

/**
 * Enqueues a single email job idempotently (safe on MariaDB and SQLite).
 *
 * @return array{queued: bool, id: string|null, status: string}
 */
function emailEngineEnqueue(PDO $pdo, array $job): array {
    if (!emailEngineHasTables($pdo)) {
        return ['queued' => false, 'id' => null, 'status' => 'tables_missing'];
    }

    $idempotencyKey = sanitizeStringInput($job['idempotency_key'] ?? '', 128);
    $recipient = strtolower(stripHeaderInjection((string)($job['recipient_email'] ?? '')));
    $templateKey = sanitizeStringInput($job['template_key'] ?? '', 64);
    $category = ($job['category'] ?? 'transactional') === 'marketing' ? 'marketing' : 'transactional';
    $eventName = sanitizeStringInput($job['event_name'] ?? 'manual', 64);
    $eventId = isset($job['event_id']) ? sanitizeStringInput($job['event_id'], 64) : null;
    $userId = isset($job['user_id']) && $job['user_id'] !== '' ? sanitizeStringInput($job['user_id'], 32) : null;
    $ruleId = isset($job['rule_id']) && $job['rule_id'] !== '' ? sanitizeStringInput($job['rule_id'], 32) : null;
    $campaignId = isset($job['campaign_id']) && $job['campaign_id'] !== '' ? sanitizeStringInput($job['campaign_id'], 32) : null;
    $subject = stripHeaderInjection(sanitizeStringInput($job['subject'] ?? 'SmoochPage Notification', 255));
    $payload = is_array($job['payload'] ?? null) ? $job['payload'] : [];
    $maxAttempts = max(1, min(10, (int)($job['max_attempts'] ?? 3)));
    $now = time();
    $scheduledAt = max($now, (int)($job['scheduled_at'] ?? $now));

    if ($idempotencyKey === '' || !filter_var($recipient, FILTER_VALIDATE_EMAIL) || $templateKey === '') {
        return ['queued' => false, 'id' => null, 'status' => 'invalid_job'];
    }

    $dupStmt = $pdo->prepare('SELECT id, status FROM email_queue WHERE idempotency_key = ? LIMIT 1');
    $dupStmt->execute([$idempotencyKey]);
    $existing = $dupStmt->fetch();
    if ($existing) {
        return ['queued' => false, 'id' => (string)$existing['id'], 'status' => 'duplicate_' . $existing['status']];
    }

    $elig = emailEngineCanSend($pdo, $recipient, $category, $userId);
    $initialStatus = $elig['allowed'] ? 'pending' : 'suppressed';
    $initialError = $elig['allowed'] ? null : (string)($elig['reason'] ?? 'suppressed');

    $id = 'emlq_' . substr(bin2hex(random_bytes(6)), 0, 12);
    $payloadJson = json_encode($payload, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES) ?: '{}';

    try {
        $pdo->prepare(
            'INSERT INTO email_queue (id, idempotency_key, rule_id, campaign_id, event_name, event_id, user_id, recipient_email, template_key, category, subject, payload_json, status, attempts, max_attempts, scheduled_at, next_retry_at, last_error, created_at, updated_at)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, ?, ?, NULL, ?, ?, ?)'
        )->execute([
            $id,
            $idempotencyKey,
            $ruleId,
            $campaignId,
            $eventName,
            $eventId,
            $userId,
            $recipient,
            $templateKey,
            $category,
            $subject,
            $payloadJson,
            $initialStatus,
            $maxAttempts,
            $scheduledAt,
            $initialError,
            $now,
            $now,
        ]);
    } catch (Throwable $e) {
        // Unique constraint race on concurrent requests -> safe idempotent no-op
        return ['queued' => false, 'id' => null, 'status' => 'duplicate_race'];
    }

    return ['queued' => $initialStatus === 'pending', 'id' => $id, 'status' => $initialStatus];
}

/**
 * Dispatches a domain lifecycle event to all matching active automation rules.
 * Never throws: email automation failures must never break purchases or auth.
 */
function emailEngineDispatchEvent(PDO $pdo, string $eventName, string $eventId, array $context): array {
    $dispatched = [];
    if (in_array($eventName, EMAIL_STOPPED_EVENTS, true)) {
        return ['ok' => true, 'reason' => 'stopped', 'queued' => 0];
    }
    try {
        if (!emailEngineHasTables($pdo)) {
            return ['ok' => false, 'reason' => 'tables_missing', 'queued' => 0];
        }
        $recipient = strtolower(stripHeaderInjection((string)($context['email'] ?? '')));
        if (!filter_var($recipient, FILTER_VALIDATE_EMAIL)) {
            return ['ok' => false, 'reason' => 'missing_recipient', 'queued' => 0];
        }

        $rulesStmt = $pdo->prepare('SELECT * FROM email_automation_rules WHERE event_name = ? AND is_active = 1');
        $rulesStmt->execute([$eventName]);
        $rules = $rulesStmt->fetchAll();

        $vars = array_merge([
            'site_url' => 'https://smoochpage.store',
            'support_email' => 'support@smoochpage.store',
            'customer_name' => (string)($context['name'] ?? 'Creator'),
            'customer_email' => $recipient,
        ], $context['vars'] ?? []);

        $now = time();
        $queuedCount = 0;
        foreach ($rules as $rule) {
            $tplStmt = $pdo->prepare('SELECT * FROM email_templates WHERE template_key = ? AND is_active = 1 LIMIT 1');
            $tplStmt->execute([$rule['template_key']]);
            $tpl = $tplStmt->fetch();
            if (!$tpl) {
                continue;
            }

            // Prevent duplicate abandoned-cart reminders for the same user + item within 24h
            if ($eventName === 'cart.abandoned' && !empty($context['user_id'])) {
                $itemKey = (string)($context['template_slug'] ?? $context['plan'] ?? '');
                $dupCartStmt = $pdo->prepare(
                    "SELECT id FROM email_queue
                     WHERE event_name = 'cart.abandoned' AND user_id = ? AND status IN ('pending', 'processing', 'sent') AND created_at >= ?
                     LIMIT 1"
                );
                $dupCartStmt->execute([$context['user_id'], $now - 86400]);
                if ($dupCartStmt->fetchColumn() && $itemKey !== '') {
                    continue;
                }
            }

            $rendered = emailEngineRenderTemplate((string)$tpl['subject'], (string)$tpl['html_body'], (string)$tpl['text_body'], $vars);
            $res = emailEngineEnqueue($pdo, [
                'idempotency_key' => $rule['rule_key'] . ':' . $eventId,
                'rule_id' => $rule['id'],
                'event_name' => $eventName,
                'event_id' => $eventId,
                'user_id' => $context['user_id'] ?? null,
                'recipient_email' => $recipient,
                'template_key' => $tpl['template_key'],
                'category' => $rule['category'],
                'subject' => $rendered['subject'],
                'payload' => [
                    'vars' => $vars,
                    'order_id' => $context['order_id'] ?? null,
                    'template_slug' => $context['template_slug'] ?? null,
                    'plan' => $context['plan'] ?? null,
                ],
                'max_attempts' => (int)$rule['max_attempts'],
                'scheduled_at' => $now + (int)$rule['delay_seconds'],
            ]);
            if ($res['queued']) {
                $queuedCount++;
                if ((int)$rule['delay_seconds'] <= 0) {
                    $hasImmediate = true;
                }
            }
            $dispatched[] = $res;
        }

        if (!empty($hasImmediate) && PHP_SAPI !== 'cli') {
            register_shutdown_function(static function () use ($pdo): void {
                if (function_exists('fastcgi_finish_request')) {
                    @fastcgi_finish_request();
                }
                $lockFile = sys_get_temp_dir() . '/smoochpage_email_queue.lock';
                $lockFp = @fopen($lockFile, 'c+');
                if ($lockFp !== false && !flock($lockFp, LOCK_EX | LOCK_NB)) {
                    fclose($lockFp);
                    return;
                }
                try {
                    emailEngineProcessQueue($pdo, 5);
                } catch (Throwable $e) {
                    // Leave pending for cron retry
                } finally {
                    if (is_resource($lockFp)) {
                        flock($lockFp, LOCK_UN);
                        fclose($lockFp);
                    }
                }
            });
        }

        return ['ok' => true, 'queued' => $queuedCount, 'results' => $dispatched];
    } catch (Throwable $e) {
        logApiError('email_dispatch_failed', $e, ['event' => $eventName, 'event_id' => $eventId]);
        return ['ok' => false, 'reason' => 'dispatch_exception', 'queued' => 0];
    }
}

/**
 * Cancels pending abandoned-cart reminders when an order converts or fails.
 */
function emailEngineCancelAbandonedCart(PDO $pdo, string $orderId): int {
    try {
        if (!emailEngineHasTables($pdo) || $orderId === '') {
            return 0;
        }
        $stmt = $pdo->prepare(
            "UPDATE email_queue SET status = 'cancelled', updated_at = ?
             WHERE event_name = 'cart.abandoned' AND event_id = ? AND status = 'pending'"
        );
        $stmt->execute([time(), $orderId]);
        return $stmt->rowCount();
    } catch (Throwable $e) {
        return 0;
    }
}

/**
 * Cancels all pending abandoned-cart reminders for a user when they complete a purchase.
 */
function emailEngineCancelAbandonedCartForUser(PDO $pdo, string $userId): int {
    try {
        if (!emailEngineHasTables($pdo) || $userId === '') {
            return 0;
        }
        $stmt = $pdo->prepare(
            "UPDATE email_queue SET status = 'cancelled', updated_at = ?
             WHERE event_name = 'cart.abandoned' AND user_id = ? AND status = 'pending'"
        );
        $stmt->execute([time(), $userId]);
        return $stmt->rowCount();
    } catch (Throwable $e) {
        return 0;
    }
}

/**
 * Scans subscriptions for upcoming expiry (<= 3 days) and expired cycles.
 * Preserves all existing published cards and permanent template purchases.
 */
function emailEngineScanSubscriptionLifecycle(PDO $pdo, ?int $now = null): array {
    $now = $now ?? time();
    $res = ['expiring' => 0, 'expired' => 0];
    try {
        if (!emailEngineHasTables($pdo)) {
            return $res;
        }
        $windowEnd = $now + (3 * 86400);
        $expiringStmt = $pdo->prepare(
            "SELECT s.id, s.user_id, s.plan_code, s.cycle_end, u.name, u.email
             FROM subscriptions s
             INNER JOIN users u ON u.id = s.user_id
             WHERE s.status = 'active' AND s.cycle_end > ? AND s.cycle_end <= ?
               AND NOT EXISTS (
                 SELECT 1 FROM subscriptions s2
                 WHERE s2.user_id = s.user_id AND s2.status = 'active' AND s2.cycle_end > ?
               )
             LIMIT 50"
        );
        $expiringStmt->execute([$now, $windowEnd, $windowEnd]);
        foreach ($expiringStmt->fetchAll() as $sub) {
            $d = emailEngineDispatchEvent($pdo, 'subscription.expiring', $sub['id'] . ':' . $sub['cycle_end'], [
                'user_id' => $sub['user_id'],
                'email' => $sub['email'],
                'name' => $sub['name'],
                'vars' => [
                    'subscription_plan' => (string)$sub['plan_code'],
                    'expiry_date' => gmdate('d M Y', (int)$sub['cycle_end']),
                ],
            ]);
            if ($d['queued'] > 0) {
                $res['expiring']++;
            }
        }

        $expiredStmt = $pdo->prepare(
            "SELECT s.id, s.user_id, s.plan_code, s.cycle_end, u.name, u.email
             FROM subscriptions s
             INNER JOIN users u ON u.id = s.user_id
             WHERE s.status = 'active' AND s.cycle_end <= ?
             LIMIT 50"
        );
        $expiredStmt->execute([$now]);
        foreach ($expiredStmt->fetchAll() as $sub) {
            $upd = $pdo->prepare("UPDATE subscriptions SET status = 'expired', updated_at = ? WHERE id = ? AND status = 'active' AND cycle_end <= ?");
            $upd->execute([$now, $sub['id'], $now]);
            if ($upd->rowCount() === 1) {
                $renewChk = $pdo->prepare("SELECT 1 FROM subscriptions WHERE user_id = ? AND status = 'active' AND cycle_end > ? LIMIT 1");
                $renewChk->execute([$sub['user_id'], $now]);
                if ($renewChk->fetchColumn()) {
                    continue;
                }
                $d = emailEngineDispatchEvent($pdo, 'subscription.expired', $sub['id'] . ':' . $sub['cycle_end'], [
                    'user_id' => $sub['user_id'],
                    'email' => $sub['email'],
                    'name' => $sub['name'],
                    'vars' => [
                        'subscription_plan' => (string)$sub['plan_code'],
                        'expiry_date' => gmdate('d M Y', (int)$sub['cycle_end']),
                    ],
                ]);
                if ($d['queued'] > 0) {
                    $res['expired']++;
                }
            }
        }
    } catch (Throwable $e) {
        logApiError('subscription_lifecycle_scan_failed', $e);
    }
    return $res;
}

/**
 * Processes due email_queue jobs using atomic worker leases and exponential backoff.
 * Never holds a DB transaction open during SMTP delivery.
 */
function emailEngineProcessQueue(PDO $pdo, int $batchLimit = 20, ?callable $transport = null, ?int $now = null): array {
    $now = $now ?? time();
    $stats = ['claimed' => 0, 'sent' => 0, 'failed' => 0, 'retried' => 0, 'suppressed' => 0, 'cancelled' => 0];
    if (!emailEngineHasTables($pdo)) {
        return $stats;
    }

    $batchLimit = max(1, min(100, $batchLimit));
    $workerToken = 'wrk_' . bin2hex(random_bytes(8));
    $leaseSeconds = 120;

    // Recover abandoned processing jobs whose lease expired
    $pdo->prepare(
        "UPDATE email_queue SET status = 'pending', worker_token = NULL, lease_expires_at = NULL, updated_at = ?
         WHERE status = 'processing' AND lease_expires_at IS NOT NULL AND lease_expires_at < ?"
    )->execute([$now, $now]);

    // Find due jobs (priority: transactional before marketing)
    $dueStmt = $pdo->prepare(
        "SELECT id FROM email_queue
         WHERE status = 'pending' AND scheduled_at <= ? AND (next_retry_at IS NULL OR next_retry_at <= ?)
         ORDER BY CASE WHEN template_key IN ('" . implode("', '", MAIL_FIRST_IN_LINE) . "') THEN 0 WHEN category = 'transactional' THEN 1 ELSE 2 END, scheduled_at ASC
         LIMIT {$batchLimit}"
    );
    $dueStmt->execute([$now, $now]);
    $candidateIds = $dueStmt->fetchAll(PDO::FETCH_COLUMN);
    $startedAt = time();

    foreach ($candidateIds as $jobId) {
        // Atomic lease claim per job
        $claim = $pdo->prepare(
            "UPDATE email_queue
             SET status = 'processing', worker_token = ?, lease_expires_at = ?, last_attempt_at = ?, updated_at = ?
             WHERE id = ? AND status = 'pending'"
        );
        $claim->execute([$workerToken, $now + (time() - $startedAt) + $leaseSeconds, $now, $now, $jobId]);
        if ($claim->rowCount() !== 1) {
            continue;
        }
        $stats['claimed']++;

        $jobStmt = $pdo->prepare('SELECT * FROM email_queue WHERE id = ? AND worker_token = ? LIMIT 1');
        $jobStmt->execute([$jobId, $workerToken]);
        $job = $jobStmt->fetch();
        if (!$job) {
            continue;
        }

        if (in_array($job['event_name'], EMAIL_STOPPED_EVENTS, true)) {
            $pdo->prepare("UPDATE email_queue SET status = 'cancelled', worker_token = NULL, lease_expires_at = NULL, updated_at = ? WHERE id = ?")
                ->execute([$now, $jobId]);
            $stats['cancelled']++;
            continue;
        }

        // Send-time abandoned cart conversion, cross-order, and expiry check
        $payload = json_decode((string)$job['payload_json'], true) ?: [];
        if ($job['event_name'] === 'cart.abandoned' && !empty($payload['order_id'])) {
            $ordStmt = $pdo->prepare('SELECT status, created_at, user_id, template_slug, plan FROM orders WHERE order_id = ? LIMIT 1');
            $ordStmt->execute([$payload['order_id']]);
            $ordInfo = $ordStmt->fetch();
            $ordStatus = (string)($ordInfo['status'] ?? '');
            $ordCreatedAt = (int)($ordInfo['created_at'] ?? 0);
            $isStale = $ordCreatedAt > 0 && ($now - $ordCreatedAt) > (7 * 86400);

            $convertedElsewhere = false;
            if (!$isStale && $ordStatus === 'created' && !empty($ordInfo['user_id'])) {
                $paidElsewhere = $pdo->prepare(
                    "SELECT COUNT(*) FROM orders
                     WHERE user_id = ? AND status = 'paid' AND created_at >= ?
                       AND (template_slug = ? OR plan = ?)"
                );
                $paidElsewhere->execute([
                    $ordInfo['user_id'],
                    $ordCreatedAt,
                    (string)($ordInfo['template_slug'] ?? ''),
                    (string)($ordInfo['plan'] ?? ''),
                ]);
                $convertedElsewhere = ((int)$paidElsewhere->fetchColumn()) > 0;
                if (!$convertedElsewhere && !empty($ordInfo['template_slug'])) {
                    try {
                        $entStmt = $pdo->prepare("SELECT COUNT(*) FROM template_entitlements WHERE user_id = ? AND template_slug = ? AND status = 'active'");
                        $entStmt->execute([$ordInfo['user_id'], $ordInfo['template_slug']]);
                        $convertedElsewhere = ((int)$entStmt->fetchColumn()) > 0;
                    } catch (Throwable $e) {
                        // Ignore if template_entitlements table is absent in minimal fixtures
                    }
                }
            }

            if ($ordStatus !== 'created' || $isStale || $convertedElsewhere) {
                $pdo->prepare("UPDATE email_queue SET status = 'cancelled', worker_token = NULL, lease_expires_at = NULL, updated_at = ? WHERE id = ?")
                    ->execute([$now, $jobId]);
                $stats['cancelled']++;
                continue;
            }
        }

        // Send-time consent & suppression check
        $elig = emailEngineCanSend($pdo, (string)$job['recipient_email'], (string)$job['category'], $job['user_id'] ?: null);
        if (!$elig['allowed']) {
            $pdo->prepare("UPDATE email_queue SET status = 'suppressed', last_error = ?, worker_token = NULL, lease_expires_at = NULL, updated_at = ? WHERE id = ?")
                ->execute([$elig['reason'], $now, $jobId]);
            $stats['suppressed']++;
            continue;
        }

        // Gift links wait here as finished emails. Everything else is written from its template now.
        $finished = is_array($payload['message'] ?? null) ? $payload['message'] : null;
        $tplStmt = $pdo->prepare('SELECT * FROM email_templates WHERE template_key = ? LIMIT 1');
        $tplStmt->execute([$job['template_key']]);
        $tpl = $finished === null ? $tplStmt->fetch() : null;
        if (!$tpl && $finished === null) {
            $pdo->prepare("UPDATE email_queue SET status = 'failed', error_category = 'missing_template', last_error = 'Template not found', worker_token = NULL, lease_expires_at = NULL, updated_at = ? WHERE id = ?")
                ->execute([$now, $jobId]);
            $stats['failed']++;
            continue;
        }

        $vars = is_array($payload['vars'] ?? null) ? $payload['vars'] : [];
        if ($finished !== null) {
            $rendered = ['subject' => (string)$job['subject'], 'text' => (string)($finished['text'] ?? '')];
            $html = (string)($finished['html'] ?? '');
        } else {
            $rendered = emailEngineRenderTemplate((string)$tpl['subject'], (string)$tpl['html_body'], (string)$tpl['text_body'], $vars);
            $html = wrapBrandedEmailHtml($rendered['subject'], $rendered['html']);
        }

        // Append one-click unsubscribe footer + RFC 8058 header for marketing emails
        $listUnsubUrl = '';
        if ($job['category'] === 'marketing' && !empty($job['user_id'])) {
            $prefInfo = emailEngineEnsurePreferences($pdo, (string)$job['user_id'], (string)$job['recipient_email'], true);
            if (!empty($prefInfo['raw_token'])) {
                $listUnsubUrl = 'https://smoochpage.store/api/email-unsubscribe.php?token=' . urlencode($prefInfo['raw_token']);
                $html .= "<p style='text-align:center;font-size:11px;color:#64748b;margin-top:14px'><a href='" . htmlspecialchars($listUnsubUrl, ENT_QUOTES, 'UTF-8') . "'>Unsubscribe from promotional emails</a></p>";
                $rendered['text'] .= "\n\nUnsubscribe: {$listUnsubUrl}";
            }
        }

        // Perform SMTP transport outside any DB transaction
        $sendOpts = [
            'user_id' => $job['user_id'] ?: null,
            'to' => $job['recipient_email'],
            'subject' => $rendered['subject'],
            'html' => $html,
            'text' => $rendered['text'],
            'template_type' => $job['template_key'],
            'list_unsubscribe_url' => $listUnsubUrl,
            'reply_to' => (string)($finished['reply_to'] ?? ''),
            'dedupe_key' => $job['idempotency_key'],
            'from_queue' => true,
        ];
        $res = $transport !== null ? $transport($pdo, $sendOpts) : sendSmtpEmail($pdo, $sendOpts);

        $attempts = ((int)$job['attempts']) + 1;
        $maxAttempts = max(1, (int)$job['max_attempts']);

        if (!empty($res['ok'])) {
            $pdo->prepare("UPDATE email_queue SET status = 'sent', attempts = ?, sent_at = ?, last_error = NULL, error_category = NULL, worker_token = NULL, lease_expires_at = NULL, updated_at = ? WHERE id = ?")
                ->execute([$attempts, $now, $now, $jobId]);
            if (!empty($job['rule_id'])) {
                $pdo->prepare('UPDATE email_automation_rules SET sent_count = sent_count + 1, last_executed_at = ?, updated_at = ? WHERE id = ?')
                    ->execute([$now, $now, $job['rule_id']]);
            }
            if (!empty($job['campaign_id'])) {
                $pdo->prepare('UPDATE email_campaigns SET sent_count = sent_count + 1, updated_at = ? WHERE id = ?')
                    ->execute([$now, $job['campaign_id']]);
            }
            $stats['sent']++;
        } elseif (!empty($res['deferred']) && $now - (int)$job['created_at'] < EMAIL_MAX_WAIT_SECONDS) {
            // No sender had room, so nothing was tried and this doesn't use up an attempt.
            $pdo->prepare("UPDATE email_queue SET status = 'pending', next_retry_at = ?, error_category = 'waiting_for_sender', last_error = ?, worker_token = NULL, lease_expires_at = NULL, updated_at = ? WHERE id = ?")
                ->execute([$now + 600, sanitizeStringInput($res['detail'] ?? 'Waiting for a sender', 500), $now, $jobId]);
            $stats['retried']++;
        } else {
            $errMsg = sanitizeStringInput($res['detail'] ?? $res['error'] ?? 'SMTP error', 500);
            $final = !empty($res['unclear']) || !empty($res['bad_address']) || !empty($res['deferred']);
            if ($attempts < $maxAttempts && !$final) {
                $backoff = [60, 300, 900, 1800][$attempts - 1] ?? 1800;
                $pdo->prepare("UPDATE email_queue SET status = 'pending', attempts = ?, next_retry_at = ?, error_category = 'smtp_transient', last_error = ?, worker_token = NULL, lease_expires_at = NULL, updated_at = ? WHERE id = ?")
                    ->execute([$attempts, $now + $backoff, $errMsg, $now, $jobId]);
                $stats['retried']++;
            } else {
                $pdo->prepare("UPDATE email_queue SET status = 'failed', attempts = ?, error_category = ?, last_error = ?, worker_token = NULL, lease_expires_at = NULL, updated_at = ? WHERE id = ?")
                    ->execute([$attempts, $final ? 'not_retried' : 'max_attempts_reached', $errMsg, $now, $jobId]);
                if (!empty($job['rule_id'])) {
                    $pdo->prepare('UPDATE email_automation_rules SET failed_count = failed_count + 1, last_executed_at = ?, updated_at = ? WHERE id = ?')
                        ->execute([$now, $now, $job['rule_id']]);
                }
                if (!empty($job['campaign_id'])) {
                    $pdo->prepare('UPDATE email_campaigns SET failed_count = failed_count + 1, updated_at = ? WHERE id = ?')
                        ->execute([$now, $job['campaign_id']]);
                }
                $stats['failed']++;
            }
        }

        if (!empty($job['campaign_id'])) {
            $remStmt = $pdo->prepare("SELECT COUNT(*) FROM email_queue WHERE campaign_id = ? AND status IN ('pending', 'processing')");
            $remStmt->execute([$job['campaign_id']]);
            if ((int)$remStmt->fetchColumn() === 0) {
                $pdo->prepare("UPDATE email_campaigns SET status = 'sent', updated_at = ? WHERE id = ? AND status IN ('scheduled', 'processing')")
                    ->execute([$now, $job['campaign_id']]);
            }
        }
    }

    return $stats;
}
