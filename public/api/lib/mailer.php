<?php
declare(strict_types=1);

require_once __DIR__ . '/config.php';
require_once __DIR__ . '/response.php';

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
 * Sends an email via authenticated SMTP (PHPMailer) and logs the attempt in `email_logs`.
 * Never falls back to PHP mail(), and never exposes SMTP credentials or raw errors to callers.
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

    $logId = 'eml_' . substr(bin2hex(random_bytes(6)), 0, 12);
    $now = time();

    $pdo->prepare(
        'INSERT INTO email_logs (id, user_id, recipient_email, subject, template_type, status, error_message, created_at)
         VALUES (?, ?, ?, ?, ?, ?, NULL, ?)'
    )->execute([$logId, $userId, strtolower((string)$to), $subject, $templateType, 'queued', $now]);

    $cfg = $smtpOverride ?? loadAppConfig();
    if (!empty($cfg['email_dry_run'])) {
        $pdo->prepare('UPDATE email_logs SET status = ?, error_message = ? WHERE id = ?')
            ->execute(['sent', 'dry_run_mode: no SMTP dispatched', $logId]);
        return ['ok' => true, 'log_id' => $logId, 'dry_run' => true];
    }

    $host = trim((string)($cfg['smtp_host'] ?? ''));
    $port = (int)($cfg['smtp_port'] ?? 465);
    $user = trim((string)($cfg['smtp_user'] ?? ''));
    $pass = (string)($cfg['smtp_pass'] ?? '');

    if ($host === '' || $user === '' || $pass === '') {
        $pdo->prepare('UPDATE email_logs SET status = ?, error_message = ? WHERE id = ?')
            ->execute(['failed', 'SMTP credentials not configured', $logId]);
        logApiError('smtp_not_configured', null, ['log_id' => $logId, 'type' => $templateType]);
        return ['ok' => false, 'error' => 'Email delivery is temporarily unavailable', 'log_id' => $logId];
    }

    if (!class_exists(PHPMailer::class)) {
        $pdo->prepare('UPDATE email_logs SET status = ?, error_message = ? WHERE id = ?')
            ->execute(['failed', 'PHPMailer dependency missing', $logId]);
        logApiError('phpmailer_missing', null, ['log_id' => $logId]);
        return ['ok' => false, 'error' => 'Email delivery service unavailable', 'log_id' => $logId];
    }

    try {
        $mail = new PHPMailer(true);
        $mail->isSMTP();
        $mail->Host = $host;
        $mail->SMTPAuth = true;
        $mail->Username = $user;
        $mail->Password = $pass;
        $mail->Port = $port > 0 ? $port : 465;
        $mail->SMTPSecure = ($mail->Port === 465)
            ? PHPMailer::ENCRYPTION_SMTPS
            : PHPMailer::ENCRYPTION_STARTTLS;
        $mail->Timeout = 10;
        $mail->CharSet = 'UTF-8';

        $fromEmail = filter_var($user, FILTER_VALIDATE_EMAIL) ? $user : 'support@smoochpage.store';
        $mail->setFrom($fromEmail, 'SmoochPage Studio');
        $mail->addAddress((string)$to);
        if ($replyTo) {
            $mail->addReplyTo((string)$replyTo);
        }
        $listUnsub = stripHeaderInjection((string)($opts['list_unsubscribe_url'] ?? ''));
        if ($listUnsub !== '' && str_starts_with($listUnsub, 'https://')) {
            $mail->addCustomHeader('List-Unsubscribe', '<' . $listUnsub . '>');
            $mail->addCustomHeader('List-Unsubscribe-Post', 'List-Unsubscribe=One-Click');
        }

        $mail->isHTML(true);
        $mail->Subject = $subject;
        $mail->Body = $html;
        $mail->AltBody = $text;

        $mail->send();

        $pdo->prepare('UPDATE email_logs SET status = ?, error_message = NULL WHERE id = ?')
            ->execute(['sent', $logId]);

        return ['ok' => true, 'log_id' => $logId];
    } catch (Throwable $e) {
        $safeErr = sanitizeStringInput($e->getMessage(), 500);
        $pdo->prepare('UPDATE email_logs SET status = ?, error_message = ? WHERE id = ?')
            ->execute(['failed', $safeErr, $logId]);
        logApiError('smtp_send_failed', $e, ['log_id' => $logId, 'type' => $templateType]);
        return ['ok' => false, 'error' => 'Email could not be delivered right now', 'log_id' => $logId];
    }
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
