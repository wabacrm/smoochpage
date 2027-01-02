<?php
declare(strict_types=1);

require_once __DIR__ . '/lib/bootstrap.php';
require_once __DIR__ . '/lib/auth.php';
require_once __DIR__ . '/lib/audit.php';
require_once __DIR__ . '/lib/admin2.php';
require_once __DIR__ . '/lib/email_engine.php';

$pdo = requireDbConnection();
$admin = requireAdminUser($pdo);
$action = sanitizeStringInput($_GET['action'] ?? '', 48);

if ($action === 'overview') {
    requireHttpMethod(['GET']);
    $tablesReady = emailEngineHasTables($pdo);
    $todayStart = strtotime('today UTC') ?: (time() - 86400);

    $sentTotal = (int)$pdo->query("SELECT COUNT(*) FROM email_logs WHERE status = 'sent'")->fetchColumn();
    $sentTodayStmt = $pdo->prepare("SELECT COUNT(*) FROM email_logs WHERE status = 'sent' AND created_at >= ?");
    $sentTodayStmt->execute([$todayStart]);
    $sentToday = (int)$sentTodayStmt->fetchColumn();
    $failedLogs = (int)$pdo->query("SELECT COUNT(*) FROM email_logs WHERE status = 'failed'")->fetchColumn();

    $queueCounts = ['pending' => 0, 'processing' => 0, 'sent' => 0, 'failed' => 0, 'cancelled' => 0, 'suppressed' => 0];
    $catCounts = ['transactional' => 0, 'marketing' => 0];
    $activeRules = 0;
    $optedInCount = 0;
    $suppressedCount = 0;

    if ($tablesReady) {
        foreach ($pdo->query('SELECT status, COUNT(*) AS cnt FROM email_queue GROUP BY status')->fetchAll() as $r) {
            $queueCounts[(string)$r['status']] = (int)$r['cnt'];
        }
        foreach ($pdo->query('SELECT category, COUNT(*) AS cnt FROM email_queue GROUP BY category')->fetchAll() as $r) {
            $catCounts[(string)$r['category']] = (int)$r['cnt'];
        }
        $activeRules = (int)$pdo->query('SELECT COUNT(*) FROM email_automation_rules WHERE is_active = 1')->fetchColumn();
        $optedInCount = (int)$pdo->query('SELECT COUNT(*) FROM email_preferences WHERE marketing_enabled = 1 AND unsubscribed_at IS NULL')->fetchColumn();
        $suppressedCount = (int)$pdo->query('SELECT COUNT(*) FROM email_suppressions')->fetchColumn();
    }

    $cfg = loadAppConfig();
    jsonSuccess([
        'tables_ready' => $tablesReady,
        'metrics' => [
            'sent_total' => $sentTotal,
            'sent_today' => $sentToday,
            'failed_logs' => $failedLogs,
            'queue' => $queueCounts,
            'categories' => $catCounts,
            'active_rules' => $activeRules,
            'opted_in_subscribers' => $optedInCount,
            'suppressed_emails' => $suppressedCount,
        ],
        'senders' => mailSenderReport($pdo, $cfg),
        'smtp_status' => [
            'host_configured' => !empty($cfg['smtp_host']),
            'port' => (int)($cfg['smtp_port'] ?? 465),
            'user_configured' => !empty($cfg['smtp_user']),
            'cron_secret_configured' => !empty($cfg['cron_secret']),
        ],
    ]);
}

if (!emailEngineHasTables($pdo)) {
    jsonError(503, 'Phase 2 email automation tables are not yet migrated.', 'email_tables_missing');
}

if ($action === 'queue') {
    requireHttpMethod(['GET']);
    $pg = admin2PaginationParams($_GET['page'] ?? 1, $_GET['limit'] ?? 20);
    $status = strtolower(trim((string)($_GET['status'] ?? 'all')));
    $category = strtolower(trim((string)($_GET['category'] ?? 'all')));
    $q = sanitizeStringInput($_GET['q'] ?? '', 80);

    $where = [];
    $args = [];
    if (in_array($status, ['pending', 'processing', 'sent', 'failed', 'cancelled', 'suppressed'], true)) {
        $where[] = 'status = ?';
        $args[] = $status;
    }
    if (in_array($category, ['transactional', 'marketing'], true)) {
        $where[] = 'category = ?';
        $args[] = $category;
    }
    if ($q !== '') {
        $like = '%' . admin2EscapeLike($q) . '%';
        $where[] = "(recipient_email LIKE ? ESCAPE '!' OR template_key LIKE ? ESCAPE '!' OR event_name LIKE ? ESCAPE '!' OR subject LIKE ? ESCAPE '!')";
        array_push($args, $like, $like, $like, $like);
    }
    $whereSql = $where ? ('WHERE ' . implode(' AND ', $where)) : '';

    $cStmt = $pdo->prepare("SELECT COUNT(*) FROM email_queue {$whereSql}");
    $cStmt->execute($args);
    $total = (int)$cStmt->fetchColumn();

    $stmt = $pdo->prepare(
        "SELECT id, event_name, event_id, user_id, recipient_email, template_key, category, subject, status, attempts, max_attempts, scheduled_at, next_retry_at, sent_at, error_category, last_error, created_at
         FROM email_queue {$whereSql}
         ORDER BY created_at DESC
         LIMIT {$pg['limit']} OFFSET {$pg['offset']}"
    );
    $stmt->execute($args);

    jsonSuccess([
        'items' => $stmt->fetchAll(),
        'pagination' => [
            'page' => $pg['page'],
            'limit' => $pg['limit'],
            'total' => $total,
            'total_pages' => max(1, (int)ceil($total / $pg['limit'])),
        ],
    ]);
}

if ($action === 'retry_queue_job') {
    requireHttpMethod(['POST']);
    $body = readJsonBody(4096);
    $id = sanitizeStringInput($body['id'] ?? '', 32);
    if ($id === '') {
        jsonError(400, 'Queue ID is required', 'invalid_queue_id');
    }
    $now = time();
    $key = $pdo->prepare("SELECT idempotency_key FROM email_queue WHERE id = ? AND status IN ('failed', 'cancelled')");
    $key->execute([$id]);
    if ($dedupeKey = $key->fetchColumn()) {
        mailAllowAgain($pdo, (string)$dedupeKey);
    }
    $stmt = $pdo->prepare("UPDATE email_queue SET status = 'pending', next_retry_at = ?, last_error = NULL, updated_at = ? WHERE id = ? AND status IN ('failed', 'cancelled')");
    $stmt->execute([$now, $now, $id]);
    recordAdminAuditLog($pdo, (string)$admin['id'], 'retry_email_job', 'email_queue', $id);
    jsonSuccess(['retried' => $stmt->rowCount() > 0]);
}

if ($action === 'cancel_queue_job') {
    requireHttpMethod(['POST']);
    $body = readJsonBody(4096);
    $id = sanitizeStringInput($body['id'] ?? '', 32);
    if ($id === '') {
        jsonError(400, 'Queue ID is required', 'invalid_queue_id');
    }
    $stmt = $pdo->prepare("UPDATE email_queue SET status = 'cancelled', updated_at = ? WHERE id = ? AND status = 'pending'");
    $stmt->execute([time(), $id]);
    recordAdminAuditLog($pdo, (string)$admin['id'], 'cancel_email_job', 'email_queue', $id);
    jsonSuccess(['cancelled' => $stmt->rowCount() > 0]);
}

if ($action === 'templates') {
    requireHttpMethod(['GET']);
    $rows = $pdo->query('SELECT * FROM email_templates ORDER BY category ASC, name ASC LIMIT 100')->fetchAll();
    foreach ($rows as &$r) {
        $r['is_active'] = (bool)$r['is_active'];
        $r['version'] = (int)$r['version'];
    }
    jsonSuccess(['templates' => $rows]);
}

if ($action === 'save_template') {
    requireHttpMethod(['POST']);
    $body = readJsonBody(65536);
    $key = preg_replace('/[^a-z0-9_]/', '', strtolower((string)($body['template_key'] ?? '')));
    $name = sanitizeStringInput($body['name'] ?? '', 120);
    $category = ($body['category'] ?? 'transactional') === 'marketing' ? 'marketing' : 'transactional';
    $subject = stripHeaderInjection(sanitizeStringInput($body['subject'] ?? '', 255));
    $htmlBody = trim((string)($body['html_body'] ?? ''));
    $textBody = trim((string)($body['text_body'] ?? ''));
    $isActive = (int)(bool)($body['is_active'] ?? true);

    if ($key === '' || $name === '' || $subject === '' || $htmlBody === '') {
        jsonError(400, 'Template key, name, subject, and HTML body are required', 'invalid_email_template');
    }
    // Strip dangerous script tags from admin-edited HTML templates
    $htmlBody = (string)preg_replace('/<script\b[^>]*>[\s\S]*?<\/script>/i', '', $htmlBody);

    $now = time();
    $chk = $pdo->prepare('SELECT version FROM email_templates WHERE template_key = ? LIMIT 1');
    $chk->execute([$key]);
    $existingVer = $chk->fetchColumn();
    if ($existingVer !== false) {
        $pdo->prepare(
            'UPDATE email_templates SET name = ?, category = ?, subject = ?, html_body = ?, text_body = ?, is_active = ?, version = version + 1, updated_at = ? WHERE template_key = ?'
        )->execute([$name, $category, $subject, $htmlBody, $textBody, $isActive, $now, $key]);
    } else {
        $pdo->prepare(
            'INSERT INTO email_templates (template_key, name, category, subject, html_body, text_body, variables_json, is_active, version, created_at, updated_at)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, 1, ?, ?)'
        )->execute([$key, $name, $category, $subject, $htmlBody, $textBody, '["customer_name","site_url"]', $isActive, $now, $now]);
    }

    recordAdminAuditLog($pdo, (string)$admin['id'], 'save_email_template', 'email_template', $key, ['category' => $category, 'is_active' => $isActive]);
    jsonSuccess(['template_key' => $key]);
}

if ($action === 'preview_template') {
    requireHttpMethod(['POST']);
    $body = readJsonBody(65536);
    $rendered = emailEngineRenderTemplate(
        (string)($body['subject'] ?? 'Preview'),
        (string)($body['html_body'] ?? ''),
        (string)($body['text_body'] ?? ''),
        [
            'customer_name' => 'Aarav Sharma',
            'customer_email' => 'preview@example.com',
            'order_id' => 'order_SAMPLE123',
            'payment_id' => 'pay_SAMPLE456',
            'order_amount' => '₹149.00',
            'template_name' => 'LoveFlix',
            'card_title' => 'For Meera',
            'card_url' => 'https://smoochpage.store/c/sample12',
            'subscription_plan' => 'Creator Pro',
            'expiry_date' => gmdate('d M Y', time() + 30 * 86400),
            'site_url' => 'https://smoochpage.store',
            'support_email' => 'support@smoochpage.store',
        ]
    );
    jsonSuccess([
        'subject' => $rendered['subject'],
        'html' => wrapBrandedEmailHtml($rendered['subject'], $rendered['html']),
        'text' => $rendered['text'],
    ]);
}

if ($action === 'send_test_template') {
    requireHttpMethod(['POST']);
    $body = readJsonBody(32768);
    $to = filter_var(stripHeaderInjection((string)($body['to'] ?? '')), FILTER_VALIDATE_EMAIL);
    $templateKey = sanitizeStringInput($body['template_key'] ?? '', 64);
    if (!$to || $templateKey === '') {
        jsonError(400, 'Valid recipient email and template_key are required', 'invalid_test_send');
    }
    $tplStmt = $pdo->prepare('SELECT * FROM email_templates WHERE template_key = ? LIMIT 1');
    $tplStmt->execute([$templateKey]);
    $tpl = $tplStmt->fetch();
    if (!$tpl) {
        jsonError(404, 'Template not found', 'template_not_found');
    }
    $rendered = emailEngineRenderTemplate((string)$tpl['subject'], (string)$tpl['html_body'], (string)$tpl['text_body'], [
        'customer_name' => 'Test Recipient',
        'order_id' => 'order_TEST001',
        'payment_id' => 'pay_TEST001',
        'order_amount' => '₹49.00',
        'template_name' => 'For My Princess',
        'card_title' => 'For Test',
        'card_url' => 'https://smoochpage.store/c/test1234',
        'subscription_plan' => 'Creator Pro',
        'expiry_date' => gmdate('d M Y', time() + 30 * 86400),
        'site_url' => 'https://smoochpage.store',
        'support_email' => 'support@smoochpage.store',
    ]);
    $res = sendSmtpEmail($pdo, [
        'user_id' => $admin['id'],
        'to' => (string)$to,
        'subject' => '[TEST] ' . $rendered['subject'],
        'html' => wrapBrandedEmailHtml('[TEST] ' . $rendered['subject'], $rendered['html']),
        'text' => $rendered['text'],
        'template_type' => 'admin_test_' . $templateKey,
    ]);
    recordAdminAuditLog($pdo, (string)$admin['id'], 'send_test_email_template', 'email_template', $templateKey, ['to' => strtolower((string)$to), 'ok' => $res['ok']]);
    if (!$res['ok']) {
        jsonError(502, $res['error'] ?? 'SMTP test send failed', 'smtp_failed');
    }
    jsonSuccess(['sent' => true, 'log_id' => $res['log_id'] ?? null]);
}

if ($action === 'test_sender') {
    requireHttpMethod(['POST']);
    $body = readJsonBody(4096);
    $to = filter_var(stripHeaderInjection((string)($body['to'] ?? '')), FILTER_VALIDATE_EMAIL);
    $sender = (string)($body['sender'] ?? '');
    if (!$to || !isset(mailSenders(loadAppConfig())[$sender])) {
        jsonError(400, 'Enter an email address, and pick a sender that is set up', 'invalid_test_send');
    }
    $res = sendSmtpEmail($pdo, [
        'user_id' => $admin['id'],
        'to' => (string)$to,
        'subject' => 'SmoochPage test from ' . ucfirst($sender),
        'html' => wrapBrandedEmailHtml('It works', '<p>This test came through ' . ucfirst($sender) . '.</p>'),
        'template_type' => 'sender_test',
        'only_sender' => $sender,
    ]);
    recordAdminAuditLog($pdo, (string)$admin['id'], 'test_email_sender', 'email_sender', $sender, ['ok' => $res['ok']]);
    if (!$res['ok']) {
        jsonError(502, $res['detail'] ?? $res['error'], 'smtp_failed');
    }
    jsonSuccess(['sent' => true]);
}

if ($action === 'rules') {
    requireHttpMethod(['GET']);
    $rows = $pdo->query('SELECT * FROM email_automation_rules ORDER BY category ASC, name ASC LIMIT 100')->fetchAll();
    foreach ($rows as &$r) {
        $r['is_active'] = (bool)$r['is_active'];
        $r['delay_seconds'] = (int)$r['delay_seconds'];
        $r['max_attempts'] = (int)$r['max_attempts'];
        $r['sent_count'] = (int)$r['sent_count'];
        $r['failed_count'] = (int)$r['failed_count'];
        $r['stopped'] = in_array($r['event_name'], EMAIL_STOPPED_EVENTS, true);
    }
    jsonSuccess(['rules' => $rows]);
}

if ($action === 'save_rule') {
    requireHttpMethod(['POST']);
    $body = readJsonBody(8192);
    $id = sanitizeStringInput($body['id'] ?? '', 32);
    $isActive = (int)(bool)($body['is_active'] ?? true);
    $delaySeconds = max(0, min(604800, (int)($body['delay_seconds'] ?? 0)));
    $maxAttempts = max(1, min(10, (int)($body['max_attempts'] ?? 3)));
    if ($id === '') {
        jsonError(400, 'Rule ID is required', 'invalid_rule_id');
    }
    $pdo->prepare('UPDATE email_automation_rules SET is_active = ?, delay_seconds = ?, max_attempts = ?, updated_at = ? WHERE id = ?')
        ->execute([$isActive, $delaySeconds, $maxAttempts, time(), $id]);
    recordAdminAuditLog($pdo, (string)$admin['id'], 'update_email_rule', 'email_automation_rule', $id, ['is_active' => $isActive, 'delay_seconds' => $delaySeconds]);
    jsonSuccess(['id' => $id]);
}

if ($action === 'abandoned_carts') {
    requireHttpMethod(['GET']);
    $rows = $pdo->query(
        "SELECT o.order_id, o.user_email, o.template_slug, o.plan, o.amount_paise, o.status AS order_status, o.created_at,
                (SELECT q.status FROM email_queue q WHERE q.event_name = 'cart.abandoned' AND q.event_id = o.order_id ORDER BY q.created_at DESC LIMIT 1) AS reminder_status
         FROM orders o
         WHERE o.status = 'created' AND o.user_email != ''
         ORDER BY o.created_at DESC LIMIT 50"
    )->fetchAll();
    foreach ($rows as &$r) {
        $r['amount_inr'] = round(((int)$r['amount_paise']) / 100, 2);
    }
    jsonSuccess(['carts' => $rows]);
}

if ($action === 'campaigns') {
    requireHttpMethod(['GET']);
    $campaigns = $pdo->query('SELECT * FROM email_campaigns ORDER BY created_at DESC LIMIT 50')->fetchAll();
    $eligibleCount = (int)$pdo->query(
        "SELECT COUNT(*) FROM email_preferences p
         WHERE p.marketing_enabled = 1 AND p.unsubscribed_at IS NULL
           AND NOT EXISTS (SELECT 1 FROM email_suppressions s WHERE s.email = p.email)"
    )->fetchColumn();
    jsonSuccess(['campaigns' => $campaigns, 'eligible_opted_in_count' => $eligibleCount]);
}

if ($action === 'launch_campaign') {
    requireHttpMethod(['POST']);
    $body = readJsonBody(16384);
    $name = sanitizeStringInput($body['name'] ?? '', 120);
    $subject = stripHeaderInjection(sanitizeStringInput($body['subject'] ?? '', 255));
    $templateKey = sanitizeStringInput($body['template_key'] ?? '', 64);
    $confirm = !empty($body['confirm_launch']);
    if ($name === '' || $subject === '' || $templateKey === '' || !$confirm) {
        jsonError(400, 'Campaign name, subject, template_key, and explicit confirmation are required', 'invalid_campaign');
    }

    $tplStmt = $pdo->prepare('SELECT * FROM email_templates WHERE template_key = ? AND is_active = 1 LIMIT 1');
    $tplStmt->execute([$templateKey]);
    if (!$tplStmt->fetch()) {
        jsonError(400, 'Active email template not found', 'invalid_template');
    }

    $campId = 'cmp_' . substr(bin2hex(random_bytes(5)), 0, 10);
    $now = time();
    $recipients = $pdo->query(
        "SELECT p.user_id, p.email, u.name
         FROM email_preferences p
         LEFT JOIN users u ON u.id = p.user_id
         WHERE p.marketing_enabled = 1 AND p.unsubscribed_at IS NULL
           AND NOT EXISTS (SELECT 1 FROM email_suppressions s WHERE s.email = p.email)
         LIMIT 500"
    )->fetchAll();

    $pdo->prepare(
        'INSERT INTO email_campaigns (id, name, subject, template_key, segment, status, scheduled_at, total_targeted, created_by, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)'
    )->execute([$campId, $name, $subject, $templateKey, 'opted_in_subscribers', 'scheduled', $now, count($recipients), $admin['id'], $now, $now]);

    $queued = 0;
    foreach ($recipients as $rec) {
        $qRes = emailEngineEnqueue($pdo, [
            'idempotency_key' => "campaign:{$campId}:{$rec['user_id']}",
            'campaign_id' => $campId,
            'event_name' => 'campaign.marketing',
            'event_id' => $campId,
            'user_id' => $rec['user_id'],
            'recipient_email' => $rec['email'],
            'template_key' => $templateKey,
            'category' => 'marketing',
            'subject' => $subject,
            'payload' => ['vars' => ['customer_name' => (string)($rec['name'] ?: 'Creator')]],
            'scheduled_at' => $now,
        ]);
        if ($qRes['queued']) {
            $queued++;
        }
    }

    recordAdminAuditLog($pdo, (string)$admin['id'], 'launch_email_campaign', 'email_campaign', $campId, ['targeted' => count($recipients), 'queued' => $queued]);
    jsonSuccess(['campaign_id' => $campId, 'targeted' => count($recipients), 'queued' => $queued]);
}

if ($action === 'subscribers') {
    requireHttpMethod(['GET']);
    $prefs = $pdo->query(
        'SELECT p.user_id, p.email, p.marketing_enabled, p.consent_source, p.consent_at, p.unsubscribed_at, p.updated_at
         FROM email_preferences p ORDER BY p.updated_at DESC LIMIT 100'
    )->fetchAll();
    foreach ($prefs as &$p) {
        $p['marketing_enabled'] = (bool)$p['marketing_enabled'];
    }
    $suppressions = $pdo->query('SELECT email, scope, reason, source, created_at FROM email_suppressions ORDER BY created_at DESC LIMIT 100')->fetchAll();
    jsonSuccess(['preferences' => $prefs, 'suppressions' => $suppressions]);
}

if ($action === 'update_subscriber_consent') {
    requireHttpMethod(['POST']);
    $body = readJsonBody(4096);
    $userId = sanitizeStringInput($body['user_id'] ?? '', 32);
    $email = strtolower(stripHeaderInjection((string)($body['email'] ?? '')));
    $enabled = (bool)($body['marketing_enabled'] ?? false);
    if ($userId === '' || !filter_var($email, FILTER_VALIDATE_EMAIL)) {
        jsonError(400, 'Valid user_id and email are required', 'invalid_subscriber');
    }
    emailEngineSetMarketingConsent($pdo, $userId, $email, $enabled, 'admin_console');
    recordAdminAuditLog($pdo, (string)$admin['id'], 'update_subscriber_consent', 'email_preference', $userId, ['marketing_enabled' => $enabled]);
    jsonSuccess(['user_id' => $userId, 'marketing_enabled' => $enabled]);
}

jsonError(400, 'Unknown email-admin action', 'unknown_action');
