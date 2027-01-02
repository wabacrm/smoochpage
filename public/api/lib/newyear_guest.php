<?php
declare(strict_types=1);
require_once __DIR__.'/card_payload.php';

// Only builder orders receive a server-generated nyc_ claim ID. Legacy preview orders stay claim-only.
function newYearGuestDraft(array $raw): string {
    $card = sanitizeCardPayloadWithCallback([
        'k'=>'newyear3d', 'th'=>'midnight', 'lg'=>'english', 'oc'=>'Festive',
        't'=>$raw['t'] ?? '', 'f'=>$raw['f'] ?? '', 'newyear3d'=>$raw['newyear3d'] ?? [],
    ], 'jsonError');
    $pin = trim((string)($raw['pc'] ?? ''));
    if (strlen($pin)>72) jsonError(400, 'Please shorten your passcode.', 'invalid_passcode');
    if ($pin !== '') $card['has_pc'] = true;
    return json_encode(['card'=>$card, 'lock'=>$pin === '' ? null : password_hash($pin, PASSWORD_DEFAULT)], JSON_THROW_ON_ERROR);
}

// Browser verification and the capture webhook may arrive in either order.
function publishNewYearGuest(PDO $pdo, string $orderId, string $paymentId, ?callable $deliver = null): ?string {
    $pdo->beginTransaction();
    try {
        $lock = $pdo->getAttribute(PDO::ATTR_DRIVER_NAME)==='sqlite' ? '' : ' FOR UPDATE';
        $stmt = $pdo->prepare("SELECT g.* FROM guest_gift_claims g
            JOIN orders o ON o.order_id=g.order_id AND o.user_id=g.guest_user_id AND o.template_slug=g.template_slug
            JOIN template_entitlements e ON e.order_id=o.order_id AND e.user_id=o.user_id AND e.template_slug=o.template_slug
            WHERE g.order_id=? AND o.payment_id=? AND o.status='paid' AND e.status='active'
            AND g.template_slug='new-year-2027-3d' AND g.template_key='newyear3d' LIMIT 1".$lock);
        $stmt->execute([$orderId,$paymentId]);
        $row = $stmt->fetch(PDO::FETCH_ASSOC);
        if (!$row || !str_starts_with($row['id'],'nyc_')) {
            $pdo->rollBack();
            return null;
        }
        $draft = json_decode($row['payload_json'],true,512,JSON_THROW_ON_ERROR);
        if (isset($draft['card_id'])) {
            $pdo->commit();
            return $draft['card_id'];
        }
        $card = $draft['card'];
        if ($row['status'] !== 'pending_payment' || $card['k'] !== 'newyear3d') {
            throw new RuntimeException('Invalid guest draft');
        }
        $now = time();
        $id = $card['i'] = bin2hex(random_bytes(4));
        $pdo->prepare("INSERT INTO cards
            (id,user_id,user_email,entitlement_source,template_key,to_name,from_name,payload_json,passcode_hash,is_active,created_at,updated_at)
            VALUES (?,?,?,'template_purchase','newyear3d',?,?,?,?,1,?,?)")
            ->execute([$id,$row['guest_user_id'],$row['email'],$card['t'],$card['f'],json_encode($card,JSON_THROW_ON_ERROR),$draft['lock'],$now,$now]);
        $pdo->prepare("UPDATE guest_gift_claims SET status='paid',payload_json=?,updated_at=? WHERE id=?")
            ->execute([json_encode(['card_id'=>$id]),$now,$row['id']]);
        $pdo->commit();
    } catch (Throwable $e) {
        if ($pdo->inTransaction()) $pdo->rollBack();
        throw $e;
    }

    ($deliver ?? 'sendNewYearGuestLink')($pdo,$row,$id);
    return $id;
}

function sendNewYearGuestLink(PDO $pdo, array $row, string $id): void {
    register_shutdown_function(static function() use ($pdo,$row,$id): void {
        if (function_exists('fastcgi_finish_request')) @fastcgi_finish_request();
        try {
            require_once __DIR__.'/mailer.php';
            $url = 'https://smoochpage.store/newyear3d/#c='.$id;
            $sent = sendSmtpEmail($pdo, [
                'to'=>$row['email'], 'user_id'=>$row['guest_user_id'], 'template_type'=>'guest_gift_claim',
                'dedupe_key'=>'guest_gift_claim:'.$row['order_id'], 'queue_if_unsent'=>true,
                'subject'=>'Your New Year surprise is ready 🎆',
                'html'=>'<p>Payment confirmed! Your surprise is saved under this email.</p><p><a href="'.$url.'">Open your New Year surprise</a></p><p>Share this link with your person. If you set a passcode, send it separately.</p>',
                'text'=>"Payment confirmed! Your New Year surprise is ready. Share this link: $url",
            ]);
            if (!empty($sent['ok'])) {
                $pdo->prepare('UPDATE guest_gift_claims SET email_sent_at=? WHERE id=?')->execute([time(),$row['id']]);
            }
        } catch (Throwable $e) {
            logApiError('newyear_delivery_failed',$e,['order_id'=>$row['order_id']]);
        }
    });
}

// A valid Checkout signature identifies the payment. Only a captured payment can publish.
function newYearCapturedAmount(array $payment, string $orderId, string $paymentId): ?int {
    if (($payment['id'] ?? '') !== $paymentId || ($payment['order_id'] ?? '') !== $orderId
        || ($payment['status'] ?? '') !== 'captured' || ($payment['currency'] ?? '') !== 'INR'
        || !is_int($payment['amount'] ?? null) || $payment['amount'] <= 0
        || ($payment['amount_refunded'] ?? 0) > 0) {
        return null;
    }
    return $payment['amount'];
}

function newYearCaptureAmount(PDO $pdo, array $cfg, string $orderId, string $paymentId): int {
    $stmt = $pdo->prepare('SELECT status,payment_id,amount_paise FROM orders WHERE order_id=?');
    $stmt->execute([$orderId]);
    $order = $stmt->fetch(PDO::FETCH_ASSOC);
    if (!$order) throw new PaymentException('Order not found',404,'order_not_found');
    // A signed webhook may already have fulfilled this order.
    if ($order['status'] === 'paid' && $order['payment_id'] === $paymentId) return (int)$order['amount_paise'];
    $ch = curl_init('https://api.razorpay.com/v1/payments/'.rawurlencode($paymentId));
    curl_setopt_array($ch, [
        CURLOPT_USERPWD => $cfg['razorpay_key_id'].':'.$cfg['razorpay_key_secret'],
        CURLOPT_CONNECTTIMEOUT => 3, CURLOPT_TIMEOUT => 7, CURLOPT_RETURNTRANSFER => true,
    ]);
    $body = curl_exec($ch);
    $status = curl_getinfo($ch, CURLINFO_HTTP_CODE);
    curl_close($ch);
    $payment = $status === 200 && is_string($body) ? json_decode($body,true) : null;
    $amount = is_array($payment) ? newYearCapturedAmount($payment,$orderId,$paymentId) : null;
    if ($amount === null) throw new PaymentException('Waiting for payment confirmation.',409,'capture_pending');
    return $amount;
}
