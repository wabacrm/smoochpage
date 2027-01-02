<?php
declare(strict_types=1);

require_once __DIR__ . '/mailer.php';

/*
 * Hands a paid guest gift to its buyer: a claim link, and one email with it.
 * Called by the buyer's browser and by Razorpay's webhook, in either order, so a closed tab no longer loses a paid gift.
 */

/** The claim link's secret. Worked out from the order, so the browser and the webhook arrive at the same one. */
function guestClaimToken(array $claim, string $keySecret): string {
    return hash_hmac('sha256', 'guest_claim_v1|' . $claim['id'] . '|' . $claim['order_id'], $keySecret);
}

/** Only call this for an order that is already paid. Returns the claim link. */
function guestClaimDeliver(PDO $pdo, array $claim, string $keySecret, int $now): string {
    $token = guestClaimToken($claim, $keySecret);
    $url = 'https://smoochpage.store/claim?token=' . $token;
    $pdo->prepare("UPDATE guest_gift_claims SET token_hash = ?, status = 'paid', expires_at = ?, updated_at = ? WHERE id = ? AND status = 'pending_payment'")
        ->execute([hash('sha256', $token), $now + 30 * 86400, $now, $claim['id']]);
    // Claims paid before this change hold a random token that was emailed then. This link would not open those, so don't send it.
    $send = $pdo->prepare('UPDATE guest_gift_claims SET email_sent_at = ? WHERE id = ? AND token_hash = ? AND email_sent_at IS NULL');
    $send->execute([$now, $claim['id'], hash('sha256', $token)]);
    if ($send->rowCount() > 0) {
        register_shutdown_function(static function () use ($pdo, $claim, $url): void {
            if (function_exists('fastcgi_finish_request')) {
                @fastcgi_finish_request();
            }
            guestClaimSendEmail($pdo, $claim, $url);
        });
    }
    return $url;
}

/** For the webhook: delivers the gift behind a paid order, when that order came from the guest checkout. */
function guestClaimDeliverForOrder(PDO $pdo, string $orderId, string $keySecret, int $now): void {
    try {
        $stmt = $pdo->prepare("SELECT g.* FROM guest_gift_claims g JOIN orders o ON o.order_id = g.order_id WHERE g.order_id = ? AND o.status = 'paid' LIMIT 1");
        $stmt->execute([$orderId]);
        $claim = $stmt->fetch(PDO::FETCH_ASSOC);
    } catch (PDOException) {
        return; // Nobody has used the guest checkout yet, so the table isn't there.
    }
    // nyc_ gifts publish themselves in publishNewYearGuest().
    if ($claim && $keySecret !== '' && !str_starts_with((string)$claim['id'], 'nyc_')) {
        guestClaimDeliver($pdo, $claim, $keySecret, $now);
    }
}

/** A failed send is released, so the next check or webhook tries again. */
function guestClaimSendEmail(PDO $pdo, array $claim, string $url): bool {
    $email = (string)$claim['email'];
    $orderId = (string)$claim['order_id'];
    $templateName = ucwords(str_replace('-', ' ', (string)$claim['template_slug']));
    $safeEmail = htmlspecialchars($email, ENT_QUOTES, 'UTF-8');
    $safeOrder = htmlspecialchars($orderId, ENT_QUOTES, 'UTF-8');
    $safeName = htmlspecialchars($templateName, ENT_QUOTES, 'UTF-8');
    $safeUrl = htmlspecialchars($url, ENT_QUOTES, 'UTF-8');
    $ok = false;
    try {
    $html = <<<HTML
<div style="font-family:Inter,Arial,sans-serif;max-width:560px;margin:0 auto;padding:28px 24px;background:#ffffff;border:1px solid #f2dbe3;border-radius:18px;color:#1d1218;">
  <div style="font-size:12px;font-weight:700;letter-spacing:0.08em;text-transform:uppercase;color:#c8385a;margin-bottom:8px;">Payment Confirmed</div>
  <h1 style="font-size:24px;margin:0 0 12px;color:#1d1218;">Your {$safeName} is ready! 🎉</h1>
  <p style="font-size:14.5px;line-height:1.6;color:#4a3340;margin:0 0 18px;">
    Thank you for your order (<strong>{$safeOrder}</strong>). Click the button below to accept your gift, create or sign in to your SmoochPage account with <strong>{$safeEmail}</strong>, publish your private link, and track every view.
  </p>
  <div style="margin:24px 0;">
    <a href="{$safeUrl}" style="display:inline-block;background:#c8385a;color:#ffffff;text-decoration:none;font-weight:700;font-size:15px;padding:13px 28px;border-radius:999px;">
      Access Now &amp; Verify Email →
    </a>
  </div>
  <p style="font-size:12.5px;line-height:1.5;color:#7a606c;margin:16px 0 0;">
    Clicking <strong>Access Now</strong> verifies <strong>{$safeEmail}</strong> and opens your gift portal automatically — no password required.
  </p>
</div>
HTML;
        $result = sendSmtpEmail($pdo, [
            'to' => $email,
            'subject' => "Your {$templateName} Gift Link — Order Confirmed",
            'html' => $html,
            'text' => "Payment confirmed for {$templateName} (Order {$orderId}). Accept and claim your gift using {$email}: {$url}",
            'template_type' => 'guest_gift_claim',
            'user_id' => (string)$claim['guest_user_id'],
            'dedupe_key' => 'guest_gift_claim:' . $orderId,
            'queue_if_unsent' => true,
        ]);
        $ok = !empty($result['ok']);
    } catch (Throwable $e) {
        logApiError('guest_async_email_failed', $e, ['order_id' => $orderId]);
    }
    if (!$ok) {
        $pdo->prepare('UPDATE guest_gift_claims SET email_sent_at = NULL WHERE id = ?')->execute([$claim['id']]);
    }
    return $ok;
}
