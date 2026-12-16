<?php
declare(strict_types=1);

require_once __DIR__ . '/../public/api/lib/bouquet.php';
require_once __DIR__ . '/../public/api/lib/bouquet_payments.php';

$passed = 0;
function bq_assert(bool $cond, string $label): void {
    global $passed;
    if (!$cond) {
        fwrite(STDERR, "FAIL: {$label}\n");
        exit(1);
    }
    $passed++;
}

// 1. Server-side integer-paise pricing (50 flowers + 5 addons = 55 pieces = ₹55 = 5500 paise)
$flowers = [];
for ($i = 0; $i < 50; $i++) {
    $flowers[] = [
        'instanceId' => "flw_{$i}",
        'varietyId' => 'pink-lotus',
        'shade' => 'medium',
        'slotIndex' => $i,
        'secretMessage' => $i === 0 ? 'Happy Birthday!' : '',
    ];
}
$res = validateAndPriceBouquet([
    'flowers' => $flowers,
    'addons' => [['addonId' => 'eucalyptus', 'quantity' => 5]],
    'wraps' => [['layerIndex' => 0, 'materialId' => 'korean-matte', 'colorHex' => '#C697A4']],
    'studio' => 'soft_ivory',
    'customUrlEnabled' => false,
    'customSlug' => '',
]);
bq_assert($res['pricing']['piece_count'] === 55, '55 pieces counted');
bq_assert($res['pricing']['total_paise'] === 5500, '5500 paise computed');

// 2. Optional custom URL adds ₹49 (4900 paise)
$resUrl = validateAndPriceBouquet([
    'flowers' => [
        $flowers[0],
        ['instanceId' => 'flw_cultivar_1', 'varietyId' => 'roses-juliet-1', 'shade' => 'light', 'slotIndex' => 1, 'secretMessage' => 'For you'],
    ],
    'addons' => [],
    'wraps' => [['layerIndex' => 0, 'materialId' => 'pleated-crepe', 'colorHex' => '#F3D2DC']],
    'studio' => 'midnight_floral',
    'customUrlEnabled' => true,
    'customSlug' => 'for-aria',
]);
bq_assert($resUrl['pricing']['total_paise'] === 5100, '2 pieces + custom URL = 5100 paise');

// 3. Reject unknown flower variety
$caughtUnknown = false;
try {
    validateAndPriceBouquet([
        'flowers' => [['instanceId' => 'x1', 'varietyId' => 'forged-flower', 'shade' => 'medium']],
    ]);
} catch (BouquetValidationException $e) {
    $caughtUnknown = $e->errorCode === 'unknown_variety';
}
bq_assert($caughtUnknown, 'Unknown flower variety rejected');

// 4. Reject blob: audio URL
$caughtBlob = false;
try {
    validateAndPriceBouquet([
        'flowers' => [$flowers[0]],
        'audioUrl' => 'blob:https://smoochpage.store/1234',
    ]);
} catch (BouquetValidationException $e) {
    $caughtBlob = $e->errorCode === 'invalid_media_url';
}
bq_assert($caughtBlob, 'blob: audio URL rejected');

// 5. SQLite draft persistence & cross-user IDOR rejection
$pdo = new PDO('sqlite::memory:');
$pdo->setAttribute(PDO::ATTR_ERRMODE, PDO::ERRMODE_EXCEPTION);
$pdo->exec('CREATE TABLE bouquet_creations (
    id TEXT PRIMARY KEY, user_id TEXT NOT NULL, owner_uid TEXT NOT NULL,
    recipient_slug TEXT, sender_name TEXT, recipient_name TEXT, dedication_message TEXT,
    stationery_id TEXT, bouquet_json TEXT NOT NULL, audio_url TEXT,
    audio_mime TEXT, audio_bytes INTEGER NOT NULL DEFAULT 0,
    pin_enabled INTEGER NOT NULL DEFAULT 0, pin_hash TEXT,
    piece_count INTEGER NOT NULL, price_paise INTEGER NOT NULL, custom_url_paise INTEGER NOT NULL,
    razorpay_order_id TEXT, razorpay_payment_id TEXT, payment_status TEXT NOT NULL, is_published INTEGER NOT NULL,
    published_at INTEGER, expires_at INTEGER, reconciliation_note TEXT,
    created_at INTEGER NOT NULL, updated_at INTEGER NOT NULL
)');
$pdo->exec('CREATE TABLE bouquet_orders (
    order_id TEXT PRIMARY KEY, bouquet_id TEXT NOT NULL, user_id TEXT NOT NULL,
    amount_paise INTEGER NOT NULL, currency TEXT NOT NULL, status TEXT NOT NULL,
    payment_id TEXT, razorpay_signature TEXT, failure_reason TEXT,
    refund_id TEXT, refunded_at INTEGER, created_at INTEGER NOT NULL, paid_at INTEGER
)');
$pdo->exec('CREATE TABLE bouquet_unlock_attempts (
    attempt_key TEXT PRIMARY KEY, bouquet_id TEXT NOT NULL, ip_hash TEXT NOT NULL,
    failed_count INTEGER NOT NULL DEFAULT 0, first_failed_at INTEGER NOT NULL DEFAULT 0,
    last_failed_at INTEGER NOT NULL DEFAULT 0, locked_until INTEGER NOT NULL DEFAULT 0
)');
$pdo->exec('CREATE TABLE bouquet_webhook_logs (
    id TEXT PRIMARY KEY, event_id TEXT UNIQUE, event_type TEXT NOT NULL,
    order_id TEXT, payment_id TEXT, signature_valid INTEGER NOT NULL DEFAULT 0,
    payload_json TEXT NOT NULL, processed_status TEXT NOT NULL, created_at INTEGER NOT NULL
)');

$alice = ['id' => 'usr_alice', 'firebase_uid' => 'fb_alice'];
$bob = ['id' => 'usr_bob', 'firebase_uid' => 'fb_bob'];

$saved = bouquetSaveDraft($pdo, $alice, null, [
    'flowers' => [$flowers[0]],
    'addons' => [],
    'wraps' => [['layerIndex' => 0, 'materialId' => 'korean-matte', 'colorHex' => '#C697A4']],
    'studio' => 'soft_ivory',
    'messages' => ['recipientName' => 'Mia', 'senderName' => 'Alice', 'dedication' => 'With love', 'stationeryId' => 'ivory-cotton'],
]);
bq_assert(str_starts_with($saved['id'], 'bq_'), 'Draft created with bq_ ID');

$loaded = bouquetGetDraft($pdo, $alice, $saved['id']);
bq_assert($loaded['piece_count'] === 1 && $loaded['config']['flowers'][0]['secretMessage'] === 'Happy Birthday!', 'Owner retrieves draft with secret flower note intact');

$idorBlocked = false;
try {
    bouquetGetDraft($pdo, $bob, $saved['id']);
} catch (BouquetValidationException $e) {
    $idorBlocked = $e->httpStatus === 403;
}
bq_assert($idorBlocked, 'Cross-user draft access blocked with 403');

// 6. Audio magic-byte & size validation
$tmpMp3 = tempnam(sys_get_temp_dir(), 'bq_mp3_');
file_put_contents($tmpMp3, "ID3\x03\x00\x00\x00\x00\x00\x10" . str_repeat("\x00", 32));
$audioOk = bouquetValidateAudioUpload($tmpMp3, filesize($tmpMp3));
bq_assert($audioOk['ext'] === 'mp3' && $audioOk['mime'] === 'audio/mpeg', 'Valid ID3 MP3 accepted');
@unlink($tmpMp3);

$tmpFake = tempnam(sys_get_temp_dir(), 'bq_php_');
file_put_contents($tmpFake, '<?php echo "pwn"; ?>');
$fakeRejected = false;
try {
    bouquetValidateAudioUpload($tmpFake, filesize($tmpFake));
} catch (BouquetValidationException $e) {
    $fakeRejected = $e->errorCode === 'unsupported_audio_type';
}
@unlink($tmpFake);
bq_assert($fakeRejected, 'PHP payload disguised as audio rejected by finfo/magic-byte check');

$tooBigRejected = false;
try {
    bouquetValidateAudioUpload('/dev/null', BOUQUET_AUDIO_MAX_BYTES + 1);
} catch (BouquetValidationException $e) {
    $tooBigRejected = $e->errorCode === 'invalid_audio_size';
}
@unlink('/dev/null'); // no-op
bq_assert($tooBigRejected, 'Oversized audio > 20 MB rejected');

// 7. PIN hashing, rate-limit lockout, scoped unlock token & unpublished 404
$pinDraft = bouquetSaveDraft($pdo, $alice, null, [
    'flowers' => [$flowers[0]],
    'addons' => [],
    'wraps' => [['layerIndex' => 0, 'materialId' => 'korean-matte', 'colorHex' => '#C697A4']],
    'studio' => 'soft_ivory',
    'customUrlEnabled' => true,
    'customSlug' => 'alice-secret-garden',
    'messages' => ['recipientName' => 'Mia', 'senderName' => 'Alice', 'dedication' => 'Secret note', 'stationeryId' => 'ivory-cotton'],
], '4829', true);

// Unpublished bouquet must fail closed with 404
$unpub404 = false;
try {
    bouquetGetPublicRecipient($pdo, 'alice-secret-garden');
} catch (BouquetValidationException $e) {
    $unpub404 = $e->httpStatus === 404;
}
bq_assert($unpub404, 'Unpublished bouquet returns 404 fail-closed');

// 8. Checkout order creation, Razorpay signature verification, and fulfillment
$rzpCfg = ['razorpay_key_id' => 'rzp_test_123', 'razorpay_key_secret' => 'sec_test_123'];
$orderRes = bouquetCreateCheckoutOrder(
    $pdo,
    $alice,
    $pinDraft['id'],
    $rzpCfg,
    static fn(int $amountPaise): string => 'order_BqTest001'
);
bq_assert($orderRes['order_id'] === 'order_BqTest001' && $orderRes['amount_paise'] === 5000, 'Checkout order created with server-verified 5000 paise (1 flower + ₹49 custom URL)');

$goodSig = hash_hmac('sha256', 'order_BqTest001|pay_BqTest001', 'sec_test_123');
bq_assert(bouquetVerifyRazorpaySignature('order_BqTest001', 'pay_BqTest001', $goodSig, 'sec_test_123') === true, 'Valid Razorpay HMAC signature accepted');
bq_assert(bouquetVerifyRazorpaySignature('order_BqTest001', 'pay_BqTest001', 'bad_sig', 'sec_test_123') === false, 'Tampered Razorpay HMAC signature rejected');

$fulfilled = bouquetFulfillPaidOrder($pdo, 'order_BqTest001', 'pay_BqTest001', $goodSig, 5000);
bq_assert($fulfilled['ok'] === true && $fulfilled['recipient_slug'] === 'alice-secret-garden', 'Order fulfilled and published with custom slug');

// Locked recipient response before PIN
$lockedView = bouquetGetPublicRecipient($pdo, 'alice-secret-garden');
bq_assert($lockedView['locked'] === true && !isset($lockedView['bouquet']), 'PIN-protected bouquet hides config until unlocked');

// Rate limit after 5 failed PIN attempts
$ipHash = hash('sha256', '127.0.0.1');
for ($a = 0; $a < 4; $a++) {
    $badPin = false;
    try {
        bouquetVerifyPinAndIssueToken($pdo, 'alice-secret-garden', '0000', $ipHash, 1000000 + $a);
    } catch (BouquetValidationException $e) {
        $badPin = $e->httpStatus === 403;
    }
    bq_assert($badPin, "Wrong PIN attempt #" . ($a + 1) . " rejected");
}
$rateLimitedOnFifth = false;
try {
    bouquetVerifyPinAndIssueToken($pdo, 'alice-secret-garden', '0000', $ipHash, 1000005);
} catch (BouquetValidationException $e) {
    $rateLimitedOnFifth = $e->httpStatus === 429;
}
bq_assert($rateLimitedOnFifth, '5th wrong PIN attempt triggers 429 lockout');

$rateLimited = false;
try {
    bouquetVerifyPinAndIssueToken($pdo, 'alice-secret-garden', '4829', $ipHash, 1000010);
} catch (BouquetValidationException $e) {
    $rateLimited = $e->httpStatus === 429;
}
bq_assert($rateLimited, '6th PIN attempt within lockout window blocked with 429');

// After lockout expires, correct PIN issues scoped token
$unlocked = bouquetVerifyPinAndIssueToken($pdo, 'alice-secret-garden', '4829', $ipHash, 1000000 + BOUQUET_PIN_LOCK_SECONDS + 20);
bq_assert(bouquetVerifyUnlockToken($unlocked['token'], $pinDraft['id'], 1000000 + BOUQUET_PIN_LOCK_SECONDS + 25) === true, 'Valid unlock token accepted for target bouquet');
bq_assert(bouquetVerifyUnlockToken($unlocked['token'], 'bq_other_bouquet', 1000000 + BOUQUET_PIN_LOCK_SECONDS + 25) === false, 'Unlock token rejected for different bouquet ID');

// 9. Webhook invalid signature, failed payment non-publication, and idempotent replay
$failDraft = bouquetSaveDraft($pdo, $bob, null, [
    'flowers' => [$flowers[0]],
    'addons' => [],
    'wraps' => [['layerIndex' => 0, 'materialId' => 'korean-matte', 'colorHex' => '#C697A4']],
    'studio' => 'soft_ivory',
    'messages' => ['recipientName' => 'Sam', 'senderName' => 'Bob', 'dedication' => 'Hi', 'stationeryId' => 'ivory-cotton'],
]);
bouquetCreateCheckoutOrder($pdo, $bob, $failDraft['id'], $rzpCfg, static fn(): string => 'order_BqFail001');

$failPayload = json_encode([
    'event' => 'payment.failed',
    'payload' => ['payment' => ['entity' => ['id' => 'pay_Fail1', 'order_id' => 'order_BqFail001', 'error_description' => 'card_declined']]],
]);
$whSecret = 'whsec_test_123';
$badWh = bouquetProcessWebhookEvent($pdo, $failPayload, 'wrong_sig', 'evt_bad_1', $whSecret);
bq_assert($badWh['http_status'] === 400, 'Invalid webhook signature rejected with 400');

$failSig = hash_hmac('sha256', $failPayload, $whSecret);
$failRes = bouquetProcessWebhookEvent($pdo, $failPayload, $failSig, 'evt_fail_1', $whSecret);
bq_assert($failRes['http_status'] === 200 && $failRes['processed_status'] === 'processed', 'payment.failed webhook processed');
$failRow = bouquetGetDraft($pdo, $bob, $failDraft['id']);
bq_assert($failRow['payment_status'] === 'failed' && $failRow['is_published'] === false, 'Failed payment never publishes bouquet');

$dupRes = bouquetProcessWebhookEvent($pdo, $failPayload, $failSig, 'evt_fail_1', $whSecret);
bq_assert(!empty($dupRes['duplicate']), 'Duplicate webhook event_id is idempotent');

// Refund webhook unpublishes paid bouquet
$refundPayload = json_encode([
    'event' => 'refund.processed',
    'payload' => ['refund' => ['entity' => ['id' => 'rfnd_1', 'payment_id' => 'pay_BqTest001']]],
]);
$refundSig = hash_hmac('sha256', $refundPayload, $whSecret);
$refundRes = bouquetProcessWebhookEvent($pdo, $refundPayload, $refundSig, 'evt_ref_1', $whSecret);
bq_assert($refundRes['http_status'] === 200 && $refundRes['processed_status'] === 'processed', 'refund.processed webhook processed');
$aliceAfterRefund = bouquetGetDraft($pdo, $alice, $pinDraft['id']);
bq_assert($aliceAfterRefund['payment_status'] === 'refunded' && $aliceAfterRefund['is_published'] === false, 'Refunded bouquet is unpublished');

// 10. Duplicate order on an already-paid bouquet does not overwrite original order/payment IDs
$dupPaidDraft = bouquetSaveDraft($pdo, $alice, null, [
    'flowers' => [$flowers[0]],
    'addons' => [],
    'wraps' => [['layerIndex' => 0, 'materialId' => 'korean-matte', 'colorHex' => '#C697A4']],
    'studio' => 'soft_ivory',
    'messages' => ['recipientName' => 'Zoe', 'senderName' => 'Alice', 'dedication' => 'Love', 'stationeryId' => 'ivory-cotton'],
]);
bouquetCreateCheckoutOrder($pdo, $alice, $dupPaidDraft['id'], $rzpCfg, static fn(): string => 'order_First1');
bouquetCreateCheckoutOrder($pdo, $alice, $dupPaidDraft['id'], $rzpCfg, static fn(): string => 'order_Second2');
$firstFulfill = bouquetFulfillPaidOrder($pdo, 'order_First1', 'pay_First1', null, 100);
$secondFulfill = bouquetFulfillPaidOrder($pdo, 'order_Second2', 'pay_Second2', null, 100);
bq_assert($firstFulfill['ok'] === true && $secondFulfill['ok'] === false && $secondFulfill['status'] === 'bouquet_already_paid', 'Second paid order on already-paid bouquet flagged for reconciliation');

echo "Bouquet Studio backend tests: {$passed}/{$passed} passed\n";
