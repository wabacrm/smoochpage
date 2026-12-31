<?php
declare(strict_types=1);

require_once __DIR__ . '/lib/bootstrap.php';
require_once __DIR__ . '/lib/payments.php';
require_once __DIR__ . '/lib/email_engine.php';
require_once __DIR__ . '/lib/meta_capi.php';
require_once __DIR__ . '/lib/referrals.php';

requireHttpMethod(['POST']);

$cfg = loadAppConfig();
$webhookSecret = trim((string)($cfg['razorpay_webhook_secret'] ?? ''));
if ($webhookSecret === '') {
    logApiError('razorpay_webhook_secret_missing');
    jsonError(500, 'Webhook secret is not configured', 'webhook_not_configured');
}

$rawPayload = file_get_contents('php://input');
if (!is_string($rawPayload) || $rawPayload === '') {
    jsonError(400, 'Empty webhook payload', 'empty_payload');
}

$signature = (string)($_SERVER['HTTP_X_RAZORPAY_SIGNATURE'] ?? '');
$expected = hash_hmac('sha256', $rawPayload, $webhookSecret);
$signatureValid = $signature !== '' && hash_equals($expected, $signature);

$pdo = requireDbConnection();
$event = json_decode($rawPayload, true);
$eventType = is_array($event) ? sanitizeStringInput($event['event'] ?? 'unknown', 64) : 'invalid_json';
$eventIdHeader = sanitizeStringInput($_SERVER['HTTP_X_RAZORPAY_EVENT_ID'] ?? '', 96);
$eventId = $eventIdHeader !== '' ? $eventIdHeader : null;

$paymentEntity = is_array($event) ? ($event['payload']['payment']['entity'] ?? []) : [];
$orderEntity = is_array($event) ? ($event['payload']['order']['entity'] ?? []) : [];
$refundEntity = is_array($event) ? ($event['payload']['refund']['entity'] ?? []) : [];
$disputeEntity = is_array($event) ? ($event['payload']['dispute']['entity'] ?? []) : [];
$subscriptionEntity = is_array($event) ? ($event['payload']['subscription']['entity'] ?? []) : [];

$provStart = (isset($subscriptionEntity['current_start']) && is_int($subscriptionEntity['current_start']) && $subscriptionEntity['current_start'] > 0)
    ? $subscriptionEntity['current_start']
    : null;
$provEnd = (isset($subscriptionEntity['current_end']) && is_int($subscriptionEntity['current_end']) && $subscriptionEntity['current_end'] > 0)
    ? $subscriptionEntity['current_end']
    : null;

$orderId = sanitizeStringInput($paymentEntity['order_id'] ?? $orderEntity['id'] ?? '', 64);
$paymentId = sanitizeStringInput($paymentEntity['id'] ?? $refundEntity['payment_id'] ?? '', 64);

if (!$signatureValid) {
    $logId = 'wh_' . substr(bin2hex(random_bytes(6)), 0, 12);
    try {
        $pdo->prepare(
            'INSERT INTO payment_webhook_logs (id, event_id, event_type, order_id, payment_id, signature_valid, payload_json, processed_status, created_at)
             VALUES (?, NULL, ?, ?, ?, 0, ?, ?, ?)'
        )->execute([$logId, $eventType, $orderId !== '' ? $orderId : null, $paymentId !== '' ? $paymentId : null, $rawPayload, 'rejected_signature', time()]);
    } catch (Throwable $e) {
        logApiError('webhook_invalid_sig_log_failed', $e);
    }
    jsonError(400, 'Invalid webhook signature', 'invalid_webhook_signature');
}

// Bouquet Studio orders live in bouquet_orders, not orders. Razorpay sends every event to this one
// webhook URL, so hand bouquet events to the bouquet processor (same secret, same signature check).
// Without this, a bouquet payment whose browser verification never reached the server stayed unpaid.
if ($orderId !== '') {
    try {
        $bqStmt = $pdo->prepare('SELECT 1 FROM bouquet_orders WHERE order_id = ? LIMIT 1');
        $bqStmt->execute([$orderId]);
        $isBouquetOrder = (bool)$bqStmt->fetchColumn();
    } catch (Throwable $e) {
        $isBouquetOrder = false; // bouquet tables absent: not a bouquet order
    }
    if ($isBouquetOrder) {
        require_once __DIR__ . '/lib/bouquet_payments.php';
        $bqResult = bouquetProcessWebhookEvent($pdo, $rawPayload, $signature, $eventIdHeader, $webhookSecret);
        if (($bqResult['http_status'] ?? 200) >= 400) {
            jsonError((int)$bqResult['http_status'], 'Webhook rejected', (string)($bqResult['error'] ?? 'webhook_rejected'));
        }
        jsonResponse(200, $bqResult);
    }
}

if (!is_array($event)) {
    jsonError(400, 'Malformed webhook JSON', 'invalid_json');
}

// Idempotency check by X-Razorpay-Event-Id
if ($eventId !== null) {
    $dupStmt = $pdo->prepare('SELECT id, processed_status FROM payment_webhook_logs WHERE event_id = ? LIMIT 1');
    $dupStmt->execute([$eventId]);
    $existingLog = $dupStmt->fetch();
    if ($existingLog && (string)$existingLog['processed_status'] === 'processed') {
        jsonSuccess(['duplicate' => true, 'event_id' => $eventId]);
    }
}

// Razorpay sends a failed event again. Work on it under its first log row: every step below is safe to repeat.
$retrying = !empty($existingLog);
$logId = $retrying ? (string)$existingLog['id'] : 'wh_' . substr(bin2hex(random_bytes(6)), 0, 12);
if (!$retrying) try {
    $pdo->prepare(
        'INSERT INTO payment_webhook_logs (id, event_id, event_type, order_id, payment_id, signature_valid, payload_json, processed_status, created_at)
         VALUES (?, ?, ?, ?, ?, 1, ?, ?, ?)'
    )->execute([
        $logId,
        $eventId,
        $eventType,
        $orderId !== '' ? $orderId : null,
        $paymentId !== '' ? $paymentId : null,
        $rawPayload,
        'processing',
        time(),
    ]);
} catch (Throwable $e) {
    // Unique constraint on event_id caught a concurrent duplicate delivery. Any other failure only loses the log row, never the payment.
    if ($eventId !== null) {
        $dupStmt->execute([$eventId]);
        if ($dupStmt->fetch()) {
            jsonSuccess(['duplicate' => true, 'event_id' => $eventId]);
        }
    }
    logApiError('webhook_log_insert_failed', $e);
}

$processedStatus = 'ignored';

try {
    // Special gifts and Dil Se Book keep their own orders. Their handlers are safe to repeat, so a redelivered event does no harm.
    require_once __DIR__ . '/lib/special_orders.php';
    require_once __DIR__ . '/lib/dil_se_book.php';
    $specialOrderId = specialOrderFor($pdo, $orderId, $paymentId);
    $bookOrderId = $specialOrderId === null ? dsbOrderFor($pdo, $orderId, $paymentId) : null;
    if ($specialOrderId !== null || $bookOrderId !== null) {
        $processedStatus = $specialOrderId !== null
            ? specialWebhook($pdo, $event, $specialOrderId, $paymentId, time())
            : dsbWebhook($pdo, $event, (string)$bookOrderId, $paymentId, time());
        $pdo->prepare('UPDATE payment_webhook_logs SET processed_status = ? WHERE id = ?')->execute([$processedStatus, $logId]);
        jsonSuccess(['processed_status' => $processedStatus]);
    }

    if ($eventType === 'payment.captured' || $eventType === 'order.paid') {
        if ($orderId !== '' && preg_match('/^order_[A-Za-z0-9]+$/', $orderId) === 1 && $paymentId !== '') {
            $paidAmount = isset($paymentEntity['amount']) ? (int)$paymentEntity['amount'] : null;
            $paidCurrency = sanitizeStringInput($paymentEntity['currency'] ?? 'INR', 10) ?: 'INR';
            try {
                fulfillPaidOrder($pdo, $orderId, $paymentId, null, $paidAmount, $paidCurrency, null, $provStart, $provEnd);
                $processedStatus = 'processed';
                // Record verified capture + actual Razorpay fee (Razorpay `fee` already includes GST `tax`).
                try {
                    $rzpFee = isset($paymentEntity['fee']) && is_int($paymentEntity['fee']) && $paymentEntity['fee'] >= 0 ? $paymentEntity['fee'] : null;
                    $rzpTax = isset($paymentEntity['tax']) && is_int($paymentEntity['tax']) && $paymentEntity['tax'] >= 0 ? $paymentEntity['tax'] : null;
                    $rzpSettlement = isset($paymentEntity['settlement_id']) ? (string)$paymentEntity['settlement_id'] : null;
                    referralRecordOrderCaptured($pdo, [
                        'order_source' => 'template',
                        'order_id' => $orderId,
                        'payment_id' => $paymentId,
                        'captured_paise' => $paidAmount ?? 0,
                        'gateway_fee_paise' => $rzpFee,
                        'gateway_tax_paise' => $rzpTax,
                        'fee_source' => $rzpFee !== null ? 'razorpay_webhook' : null,
                        'settlement_id' => $rzpSettlement,
                    ]);
                } catch (Throwable $refErr) {
                    logApiError('referral_webhook_capture_failed', $refErr, ['order_id' => $orderId]);
                }
                $ordStmt = $pdo->prepare('SELECT user_id, user_email, amount_paise, currency, template_slug, plan FROM orders WHERE order_id = ? LIMIT 1');
                $ordStmt->execute([$orderId]);
                if ($ordRow = $ordStmt->fetch()) {
                    if ($ordRow['template_slug'] === 'new-year-2027-3d') {
                        require_once __DIR__.'/lib/newyear_guest.php';
                        publishNewYearGuest($pdo, $orderId, $paymentId);
                    }
                    require_once __DIR__ . '/lib/guest_claims.php';
                    guestClaimDeliverForOrder($pdo, $orderId, trim((string)($cfg['razorpay_key_secret'] ?? '')), time());
                    metaCapiSendPurchase($pdo, [
                        'order_id' => $orderId,
                        'value' => ((int)($ordRow['amount_paise'] ?? ($paidAmount ?? 0))) / 100,
                        'currency' => (string)($ordRow['currency'] ?? $paidCurrency),
                        'content_name' => (string)(($ordRow['template_slug'] ?? '') !== '' ? $ordRow['template_slug'] : ($ordRow['plan'] ?? 'template')),
                        'email' => (string)($ordRow['user_email'] ?? ''),
                        'user_id' => (string)($ordRow['user_id'] ?? ''),
                    ], $cfg);
                }
            } catch (PaymentException $e) {
                if ($e->errorCode === 'order_not_found') {
                    // Not an order from this site. Answering with an error makes Razorpay repeat it for a day and then switch
                    // the webhook off for everyone, so keep it in the log under a name the admin panel shows.
                    $processedStatus = 'unmatched_order';
                    $pdo->prepare('UPDATE payment_webhook_logs SET processed_status = ? WHERE id = ?')->execute([$processedStatus, $logId]);
                    logApiError('webhook_unmatched_order', null, ['order_id' => $orderId]);
                    jsonSuccess(['status' => $processedStatus]);
                }
                if ($e->errorCode === 'discount_reservation_invalid') {
                    // Captured payment conflicted with expired reservation: durable reconciliation row is persisted; initiate safe refund
                    $rfRes = executeReconciliationRefund($pdo, $orderId);
                    $processedStatus = !empty($rfRes['ok']) ? 'processed' : 'reconciliation_recorded';
                    $pdo->prepare('UPDATE payment_webhook_logs SET processed_status = ? WHERE id = ?')
                        ->execute([$processedStatus, $logId]);
                    jsonSuccess([
                        'status' => $processedStatus,
                        'reconciliation_required' => true,
                        'refund_status' => $rfRes['status'] ?? 'refund_failed',
                    ]);
                }
                throw $e;
            }
        }
    } elseif ($eventType === 'payment.failed') {
        if ($orderId !== '' && preg_match('/^order_[A-Za-z0-9]+$/', $orderId) === 1) {
            $reason = sanitizeStringInput($paymentEntity['error_description'] ?? $paymentEntity['error_reason'] ?? 'payment_failed', 255);
            $pdo->prepare("UPDATE orders SET status = 'failed', failure_reason = ? WHERE order_id = ? AND status = 'created'")
                ->execute([$reason, $orderId]);
            try {
                referralRecordOrderFailed($pdo, 'template', $orderId, 'failed');
            } catch (Throwable $refErr) {
                logApiError('referral_webhook_fail_failed', $refErr, ['order_id' => $orderId]);
            }
            releaseSubscriptionDiscountReservation($pdo, $orderId);
            emailEngineCancelAbandonedCart($pdo, $orderId);
            $ordStmt = $pdo->prepare('SELECT user_id, user_email, amount_paise, template_slug, plan FROM orders WHERE order_id = ? LIMIT 1');
            $ordStmt->execute([$orderId]);
            if ($ordRow = $ordStmt->fetch()) {
                emailEngineDispatchEvent($pdo, 'payment.failed', $orderId, [
                    'user_id' => $ordRow['user_id'],
                    'email' => $ordRow['user_email'],
                    'name' => 'Creator',
                    'order_id' => $orderId,
                    'vars' => [
                        'order_id' => $orderId,
                        'order_amount' => '₹' . number_format(((int)($ordRow['amount_paise'] ?? 0)) / 100, 2),
                        'template_name' => (string)($ordRow['template_slug'] ?: $ordRow['plan']),
                    ],
                ]);
            }
            $processedStatus = 'processed';
        }
    } elseif ($eventType === 'refund.processed') {
        if ($paymentId !== '') {
            $refundAmount = isset($refundEntity['amount']) ? (int)$refundEntity['amount'] : null;
            $refundId = sanitizeStringInput($refundEntity['id'] ?? '', 64);
            $refundCurrency = sanitizeStringInput($refundEntity['currency'] ?? '', 10);
            $refundRes = reconcileRefundedPayment(
                $pdo,
                $paymentId,
                $refundAmount,
                $refundId !== '' ? $refundId : null,
                $refundCurrency !== '' ? $refundCurrency : null
            );
            // Always update partner commission ledger for BOTH partial and full refunds (idempotent).
            try {
                $rfFeeCredit = isset($refundEntity['fee_credit']) && is_int($refundEntity['fee_credit']) ? max(0, $refundEntity['fee_credit']) : 0;
                $refRf = referralRecordRefund($pdo, [
                    'order_source' => 'template',
                    'order_id' => (string)($refundRes['order_id'] ?? $orderId),
                    'payment_id' => $paymentId,
                    'refund_id' => $refundId,
                    'refund_amount_paise' => $refundAmount ?? 0,
                    'fee_credit_paise' => $rfFeeCredit,
                    'currency' => $refundCurrency !== '' ? $refundCurrency : 'INR',
                ]);
                if (!empty($refRf['tracked'])) {
                    $processedStatus = 'processed';
                }
            } catch (Throwable $refErr) {
                logApiError('referral_webhook_refund_failed', $refErr, ['payment_id' => $paymentId]);
            }
            if ($refundRes['found']) {
                $processedStatus = 'processed';
            }
        }
    } elseif (in_array($eventType, ['payment.dispute.created', 'payment.dispute.won', 'payment.dispute.lost'], true)) {
        $dispId = sanitizeStringInput($disputeEntity['id'] ?? '', 64);
        $dispPaymentId = sanitizeStringInput($disputeEntity['payment_id'] ?? $paymentId, 64);
        $dispKind = match ($eventType) {
            'payment.dispute.won' => 'won',
            'payment.dispute.lost' => 'lost',
            default => 'open',
        };
        if ($dispId !== '' && $dispPaymentId !== '') {
            try {
                $dispRes = referralRecordDisputeEvent($pdo, [
                    'kind' => $dispKind,
                    'dispute_id' => $dispId,
                    'payment_id' => $dispPaymentId,
                    'amount_paise' => isset($disputeEntity['amount']) ? (int)$disputeEntity['amount'] : 0,
                ]);
                if (!empty($dispRes['tracked'])) {
                    $processedStatus = 'processed';
                }
            } catch (Throwable $refErr) {
                logApiError('referral_webhook_dispute_failed', $refErr, ['dispute_id' => $dispId]);
            }
        }
    }

    $pdo->prepare('UPDATE payment_webhook_logs SET processed_status = ? WHERE id = ?')
        ->execute([$processedStatus, $logId]);
} catch (Throwable $e) {
    if ($pdo->inTransaction()) {
        $pdo->rollBack();
    }
    $pdo->prepare('UPDATE payment_webhook_logs SET processed_status = ? WHERE id = ?')
        ->execute(['failed', $logId]);
    logApiError('webhook_process_failed', $e, ['event_type' => $eventType, 'order_id' => $orderId]);
    jsonError(500, 'Webhook processing failed', 'webhook_process_failed');
}

jsonSuccess(['status' => $processedStatus]);
