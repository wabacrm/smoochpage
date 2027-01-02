<?php
declare(strict_types=1);

require_once __DIR__ . '/config.php';
require_once __DIR__ . '/response.php';
require_once __DIR__ . '/mail_senders.php';

$vendorAutoload = dirname(__DIR__) . '/vendor/autoload.php';
if (is_file($vendorAutoload)) {
    require_once $vendorAutoload;
}

use PHPMailer\PHPMailer\PHPMailer;

function stripHeaderInjection(string $value): string {
    return str_replace(["\r", "\n", "\0"], '', trim($value));
}

function enforceEmailRateLimit(PDO $pdo, string $userId, int $maxPerHour = 10): void {
    $since = time() - 3600;
    $stmt = $pdo->prepare('SELECT COUNT(*) FROM email_logs WHERE user_id = ? AND created_at >= ?');
    $stmt->execute([$userId, $since]);
    if ((int)$stmt->fetchColumn() >= $maxPerHour) {
        jsonError(429, 'Email rate limit exceeded. Please try again later.', 'rate_limited');
    }
}

/**
 * Hands one email to one sender.
 *
 * @return array{status: string, error: ?string} sent, refused, bad_address, or unclear when the line
 *         dropped after the whole email had gone out, so it may have arrived.
 */
function mailDeliver(array $sender, array $message): array {
    $mail = new PHPMailer(true);
    try {
        $mail->isSMTP();
        $mail->Host = $sender['host'];
        $mail->SMTPAuth = true;
        $mail->Username = $sender['user'];
        $mail->Password = $sender['pass'];
        $mail->Port = $sender['port'];
        $mail->SMTPSecure = ($mail->Port === 465)
            ? PHPMailer::ENCRYPTION_SMTPS
            : PHPMailer::ENCRYPTION_STARTTLS;
        $mail->Timeout = 15;
        $mail->CharSet = 'UTF-8';

        $mail->setFrom($sender['from'], 'SmoochPage Studio');
        $mail->addAddress($message['to']);
        $replyTo = $message['reply_to'] ?: ($sender['reply_to'] ?? '');
        if ($replyTo !== '') {
            $mail->addReplyTo($replyTo);
        }
        if ($message['list_unsubscribe_url'] !== '') {
            $mail->addCustomHeader('List-Unsubscribe', '<' . $message['list_unsubscribe_url'] . '>');
            $mail->addCustomHeader('List-Unsubscribe-Post', 'List-Unsubscribe=One-Click');
        }

        $mail->isHTML(true);
        $mail->Subject = $message['subject'];
        $mail->Body = $message['html'];
        $mail->AltBody = $message['text'];
        $mail->send();
        return ['status' => 'sent', 'error' => null];
    } catch (Throwable $e) {
        $smtp = $mail->getSMTPInstance()->getError();
        $detail = trim(($smtp['smtp_code'] ?? '') . ' ' . ($smtp['smtp_code_ex'] ?? '') . ' ' . ($smtp['detail'] ?? ''));
        $error = trim($e->getMessage());
        if ($detail !== '' && !str_contains($error, trim((string)($smtp['detail'] ?? '')) ?: $detail)) {
            $error .= ' ' . $detail;
        }
        $error = sanitizeStringInput(str_replace($sender['pass'], '***', $error), 400);
        if (($smtp['error'] ?? '') === 'DATA END command failed' && empty($smtp['smtp_code'])) {
            return ['status' => 'unclear', 'error' => 'No answer after the email was handed over, so it may have arrived.'];
        }
        $badAddress = preg_match('/\b5\.1\.(1|2|3|10)\b|user unknown|no such user|does not exist/i', $error) === 1
            && str_contains($error, 'recipients failed');
        return ['status' => $badAddress ? 'bad_address' : 'refused', 'error' => $error];
    }
}

/**
 * Sends an email through the site's senders (see mail_senders.php) and logs it in `email_logs`.
 * Never falls back to PHP mail(), and never exposes SMTP credentials or raw errors to callers: 'error' is safe
 * to show anyone, 'detail' is for the admin page only.
 *
 * dedupe_key: the same key is never sent twice.
 * queue_if_unsent: with a dedupe_key, an email nobody could take waits in email_queue instead of being lost.
 */
function sendSmtpEmail(PDO $pdo, array $opts, ?array $smtpOverride = null): array {
    $rawTo = stripHeaderInjection((string)($opts['to'] ?? ''));
    $to = filter_var($rawTo, FILTER_VALIDATE_EMAIL);
    $subject = stripHeaderInjection(sanitizeStringInput($opts['subject'] ?? '', 255));
    $html = (string)($opts['html'] ?? '');
    $text = (string)($opts['text'] ?? strip_tags($html));
    $templateType = sanitizeStringInput($opts['template_type'] ?? 'transactional', 48) ?: 'transactional';
    $userId = isset($opts['user_id']) && $opts['user_id'] !== '' ? sanitizeStringInput($opts['user_id'], 32) : null;
    $replyToRaw = stripHeaderInjection((string)($opts['reply_to'] ?? ''));
    $replyTo = $replyToRaw !== '' ? filter_var($replyToRaw, FILTER_VALIDATE_EMAIL) : false;

    if (!$to || $subject === '' || $html === '') {
        return ['ok' => false, 'error' => 'Valid recipient email, subject, and body are required'];
    }

    $now = time();
    $logId = 'eml_' . substr(bin2hex(random_bytes(6)), 0, 12);
    $log = static function (string $status, ?string $error = null) use ($pdo, $logId, $userId, $to, $subject, $templateType, $now): void {
        static $saved = false;
        if (!$saved) {
            $pdo->prepare(
                'INSERT INTO email_logs (id, user_id, recipient_email, subject, template_type, status, error_message, created_at)
                 VALUES (?, ?, ?, ?, ?, ?, ?, ?)'
            )->execute([$logId, $userId, strtolower((string)$to), $subject, $templateType, $status, $error, $now]);
            $saved = true;
            return;
        }
        $pdo->prepare('UPDATE email_logs SET status = ?, error_message = ? WHERE id = ?')->execute([$status, $error, $logId]);
    };

    $cfg = $smtpOverride ?? loadAppConfig();
    if (!empty($cfg['email_dry_run'])) {
        $log('sent', 'dry_run_mode: no SMTP dispatched');
        return ['ok' => true, 'log_id' => $logId, 'dry_run' => true];
    }

    $senders = mailSenders($cfg);
    if ($senders === []) {
        $log('failed', 'SMTP credentials not configured');
        logApiError('smtp_not_configured', null, ['log_id' => $logId, 'type' => $templateType]);
        return ['ok' => false, 'error' => 'Email delivery is temporarily unavailable', 'detail' => 'No sender is set up', 'log_id' => $logId];
    }
    $deliver = $cfg['mail_deliver'] ?? 'mailDeliver'; // Tests stand in for the senders here.
    if ($deliver === 'mailDeliver' && !class_exists(PHPMailer::class)) {
        $log('failed', 'PHPMailer dependency missing');
        logApiError('phpmailer_missing', null, ['log_id' => $logId]);
        return ['ok' => false, 'error' => 'Email delivery service unavailable', 'log_id' => $logId];
    }

    $counted = mailEnsureAttempts($pdo);
    $dedupeKey = sanitizeStringInput($opts['dedupe_key'] ?? '', 128);
    $fromQueue = !empty($opts['from_queue']);
    if ($dedupeKey !== '' && $counted) {
        $earlier = mailEarlierTry($pdo, $dedupeKey, $now);
        if ($earlier === 'sent') {
            return ['ok' => true, 'already_sent' => true];
        }
        if ($earlier === 'busy') {
            return ['ok' => false, 'deferred' => true, 'error' => 'Email is being sent', 'detail' => 'Another try is still running'];
        }
        if ($earlier === 'unclear') {
            return ['ok' => false, 'unclear' => true, 'error' => 'Email could not be confirmed', 'detail' => 'An earlier try may have arrived, so it was not sent again. Press Retry to send it anyway.'];
        }
        if (!$fromQueue && mailIsWaiting($pdo, $dedupeKey)) {
            return ['ok' => false, 'queued' => true, 'error' => 'Email is waiting to be sent'];
        }
    }

    $only = (string)($opts['only_sender'] ?? ''); // The admin page's test of one sender.
    $names = $only !== ''
        ? array_values(array_intersect([$only], array_keys($senders)))
        : mailPickSenders($pdo, $senders, $templateType, $counted, $now);

    $message = [
        'to' => (string)$to,
        'subject' => $subject,
        'html' => $html,
        'text' => $text,
        'reply_to' => $replyTo ?: '',
        'list_unsubscribe_url' => '',
    ];
    $listUnsub = stripHeaderInjection((string)($opts['list_unsubscribe_url'] ?? ''));
    if (str_starts_with($listUnsub, 'https://')) {
        $message['list_unsubscribe_url'] = $listUnsub;
    }

    $errors = [];
    foreach ($names as $name) {
        $log('queued');
        $attemptId = 'esa_' . bin2hex(random_bytes(8));
        if ($counted) {
            $pdo->prepare("INSERT INTO email_send_attempts (id, log_id, dedupe_key, sender, status, error, created_at) VALUES (?, ?, ?, ?, 'sending', NULL, ?)")
                ->execute([$attemptId, $logId, $dedupeKey ?: null, $name, time()]);
        }
        $result = $deliver($senders[$name], $message);
        if ($counted) {
            $pdo->prepare('UPDATE email_send_attempts SET status = ?, error = ? WHERE id = ?')->execute([$result['status'], $result['error'], $attemptId]);
        }
        if ($result['status'] === 'sent') {
            $log('sent');
            return ['ok' => true, 'log_id' => $logId, 'sender' => $name];
        }
        $errors[] = ucfirst($name) . ': ' . $result['error'];
        logApiError('smtp_send_failed', null, ['log_id' => $logId, 'type' => $templateType, 'sender' => $name, 'status' => $result['status']]);
        if ($result['status'] !== 'refused') {
            // Another sender would meet the same wrong address, or send a second copy.
            $log('failed', implode(' | ', $errors));
            return ['ok' => false, 'error' => 'Email could not be delivered right now', 'detail' => implode(' | ', $errors), 'log_id' => $logId, $result['status'] => true];
        }
    }

    $detail = $errors !== [] ? implode(' | ', $errors) : 'Every sender is full or resting after an error';
    $failed = ['ok' => false, 'error' => 'Email could not be delivered right now', 'detail' => $detail, 'deferred' => $errors === []];
    if (!$fromQueue && $dedupeKey !== '' && !empty($opts['queue_if_unsent']) && mailWaitInQueue($pdo, $dedupeKey, $templateType, $userId, $message)) {
        $log('queued', $detail);
        return $failed + ['log_id' => $logId, 'queued' => true];
    }
    if ($fromQueue && $errors === []) {
        return $failed; // It stays in the queue, which tries every few minutes. No need to log each look.
    }
    $log('failed', $detail);
    return $failed + ['log_id' => $logId];
}

/** Whether this email is already in the queue and will go out from there. */
function mailIsWaiting(PDO $pdo, string $dedupeKey): bool {
    try {
        $stmt = $pdo->prepare("SELECT 1 FROM email_queue WHERE idempotency_key = ? AND status IN ('pending', 'processing')");
        $stmt->execute([$dedupeKey]);
        return (bool)$stmt->fetchColumn();
    } catch (PDOException) {
        return false; // The queue's tables aren't there.
    }
}

/** Keeps a finished email in email_queue until a sender has room. */
function mailWaitInQueue(PDO $pdo, string $dedupeKey, string $templateType, ?string $userId, array $message): bool {
    require_once __DIR__ . '/email_engine.php';
    return emailEngineEnqueue($pdo, [
        'idempotency_key' => $dedupeKey,
        'event_name' => 'direct.email',
        'user_id' => $userId,
        'recipient_email' => $message['to'],
        'template_key' => $templateType,
        'category' => 'transactional',
        'subject' => $message['subject'],
        'payload' => ['message' => ['html' => $message['html'], 'text' => $message['text'], 'reply_to' => $message['reply_to']]],
        'max_attempts' => 10,
        'scheduled_at' => time() + 60,
    ])['queued'];
}

function wrapBrandedEmailHtml(string $title, string $bodyHtml): string {
    return "<div style='font-family:sans-serif;max-width:560px;margin:0 auto;padding:24px;background:#F6F1E8;border-radius:16px;color:#2B2320'>"
        . "<div style='background:#FFFCF7;padding:22px;border-radius:12px;border:1px solid #E7DCCD'>"
        . "<h2 style='color:#8E2F43;margin-top:0'>{$title}</h2>"
        . $bodyHtml
        . "<hr style='border:none;border-top:1px solid #E7DCCD;margin:18px 0'/>"
        . "<p style='font-size:12px;color:#5E5650;margin:0'>SmoochPage Studio · <a href='https://smoochpage.store'>smoochpage.store</a></p>"
        . "</div></div>";
}

function sendWelcomeEmail(PDO $pdo, array $user): array {
    $safeName = htmlspecialchars((string)($user['name'] ?? 'Creator'), ENT_QUOTES, 'UTF-8');
    $html = wrapBrandedEmailHtml(
        "Welcome to SmoochPage, {$safeName}! 💌",
        "<p>Your account is ready. Create interactive greeting cards, memories, and surprises in seconds.</p>"
        . "<p style='margin:20px 0'><a href='https://smoochpage.store/templates' style='background:#8E2F43;color:#fff;padding:12px 22px;border-radius:999px;text-decoration:none;font-weight:bold'>Browse Templates ✨</a></p>"
    );
    return sendSmtpEmail($pdo, [
        'user_id' => $user['id'] ?? null,
        'to' => $user['email'] ?? '',
        'subject' => 'Welcome to SmoochPage Studio 💌',
        'html' => $html,
        'template_type' => 'welcome',
    ]);
}

function sendOrderConfirmationEmail(PDO $pdo, array $user, array $order): array {
    $orderId = htmlspecialchars((string)($order['order_id'] ?? ''), ENT_QUOTES, 'UTF-8');
    $amountInr = number_format(((int)($order['amount_paise'] ?? 0)) / 100, 2);
    $html = wrapBrandedEmailHtml(
        'Order Created — SmoochPage 🧾',
        "<p>We received your order <strong>{$orderId}</strong> for <strong>₹{$amountInr}</strong>.</p>"
    );
    return sendSmtpEmail($pdo, [
        'user_id' => $user['id'] ?? null,
        'to' => $user['email'] ?? '',
        'subject' => "SmoochPage Order {$orderId}",
        'html' => $html,
        'template_type' => 'order_confirmation',
    ]);
}

function sendPaymentConfirmationEmail(PDO $pdo, array $user, array $order): array {
    $paymentId = htmlspecialchars((string)($order['payment_id'] ?? ''), ENT_QUOTES, 'UTF-8');
    $orderId = htmlspecialchars((string)($order['order_id'] ?? ''), ENT_QUOTES, 'UTF-8');
    $rawPlan = (string)($order['plan'] ?? '');
    $label = (string)($order['label'] ?? '');
    if ($label === '') {
        $label = $rawPlan === 'template'
            ? (!empty($order['template_slug']) ? (string)$order['template_slug'] . ' (Permanent Ownership)' : 'Template Purchase')
            : ($rawPlan !== '' ? $rawPlan : 'SmoochPage Purchase');
    }
    $safeLabel = htmlspecialchars($label, ENT_QUOTES, 'UTF-8');
    $amountHtml = isset($order['amount_paise']) && (int)$order['amount_paise'] > 0
        ? '<p>Amount Paid: <strong>₹' . number_format(((int)$order['amount_paise']) / 100, 2) . '</strong></p>'
        : '';
    $rawOrderId = (string)($order['order_id'] ?? '');
    $accountUrl = 'https://smoochpage.store/account?tab=payments'
        . ($rawOrderId !== '' ? '&order=' . rawurlencode($rawOrderId) : '');
    $safeAccountUrl = htmlspecialchars($accountUrl, ENT_QUOTES, 'UTF-8');
    $orderHtml = $orderId !== '' ? "<p>Order ID: <code>{$orderId}</code></p>" : '';
    $html = wrapBrandedEmailHtml(
        'Payment Confirmed — SmoochPage',
        "<p>Thank you for your purchase: <strong>{$safeLabel}</strong>.</p>"
        . $amountHtml
        . $orderHtml
        . "<p>Payment Reference: <code>{$paymentId}</code></p>"
        . "<p style='margin:20px 0'><a href='{$safeAccountUrl}' style='background:#8E2F43;color:#fff;padding:12px 22px;border-radius:999px;text-decoration:none;font-weight:bold'>View My Account ✨</a></p>"
    );
    return sendSmtpEmail($pdo, [
        'user_id' => $user['id'] ?? null,
        'to' => $user['email'] ?? '',
        'subject' => 'Payment Confirmed — SmoochPage',
        'html' => $html,
        'template_type' => 'payment_confirmation',
    ]);
}

function sendPasswordResetNoticeEmail(PDO $pdo, string $email, string $resetUrl): array {
    $safeUrl = htmlspecialchars($resetUrl, ENT_QUOTES, 'UTF-8');
    $html = wrapBrandedEmailHtml(
        'Password Reset Instructions 🔐',
        "<p>Use the link below to reset your SmoochPage password:</p>"
        . "<p><a href='{$safeUrl}'>Reset Password</a></p>"
    );
    return sendSmtpEmail($pdo, [
        'to' => $email,
        'subject' => 'SmoochPage Password Reset Instructions',
        'html' => $html,
        'template_type' => 'password_reset',
    ]);
}

function sendCardShareEmail(
    PDO $pdo,
    array $senderUser,
    string $toEmail,
    string $toName,
    string $fromName,
    string $cardUrl
): array {
    $safeTo = htmlspecialchars(sanitizeStringInput($toName, 80) ?: 'Someone Special', ENT_QUOTES, 'UTF-8');
    $safeFrom = htmlspecialchars(sanitizeStringInput($fromName, 80) ?: 'Your Secret Admirer', ENT_QUOTES, 'UTF-8');
    $safeUrl = htmlspecialchars($cardUrl, ENT_QUOTES, 'UTF-8');

    $html = wrapBrandedEmailHtml(
        "Hey {$safeTo}! 💌",
        "<p><strong>{$safeFrom}</strong> made an interactive mini-game card just for you on SmoochPage.</p>"
        . "<p style='margin:24px 0'><a href='{$safeUrl}' style='background:#8E2F43;color:#fff;padding:12px 24px;border-radius:999px;text-decoration:none;font-weight:bold'>Open Your Surprise ✨</a></p>"
    );

    return sendSmtpEmail($pdo, [
        'user_id' => $senderUser['id'] ?? null,
        'to' => $toEmail,
        'subject' => "💌 {$safeFrom} sent you a SmoochPage surprise!",
        'html' => $html,
        'template_type' => 'card_share',
        'reply_to' => $senderUser['email'] ?? '',
    ]);
}

function sendAdminNotificationEmail(
    PDO $pdo,
    string $adminUserId,
    string $toEmail,
    string $subject,
    string $message
): array {
    $safeBody = nl2br(htmlspecialchars($message, ENT_QUOTES, 'UTF-8'));
    $html = wrapBrandedEmailHtml('SmoochPage Studio 💌', "<p style='line-height:1.6'>{$safeBody}</p>");
    return sendSmtpEmail($pdo, [
        'user_id' => $adminUserId,
        'to' => $toEmail,
        'subject' => $subject,
        'html' => $html,
        'template_type' => 'admin_notification',
    ]);
}
