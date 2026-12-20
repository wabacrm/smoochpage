<?php
declare(strict_types=1);

require_once __DIR__ . '/../public/api/lib/dil_se_book.php';

$pass = 0;
$fail = 0;
function dAssert(bool $cond, string $label): void {
    global $pass, $fail;
    if ($cond) { $pass++; echo "PASS: {$label}\n"; }
    else { $fail++; fwrite(STDERR, "FAIL: {$label}\n"); }
}

$pdo = new PDO('sqlite::memory:', null, null, [
    PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
    PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
]);
$pdo->exec('CREATE TABLE coupons (code TEXT PRIMARY KEY, discount_type TEXT, discount_value INTEGER, min_order_inr INTEGER DEFAULT 0, max_uses INTEGER DEFAULT 0, used_count INTEGER DEFAULT 0, expires_at INTEGER NULL, is_active INTEGER DEFAULT 1)');
$pdo->exec("INSERT INTO coupons VALUES ('LOVE50', 'flat', 50, 0, 10, 0, NULL, 1)");
$cfg = ['razorpay_key_id' => 'rzp_test_abc', 'razorpay_key_secret' => 'test_secret_xyz', 'template_signing_secret' => 'sign_secret_123'];

// 1. Create draft
$draft = dsbCreateDraft($pdo, ['vol' => 1, 'to' => 'Aanya', 'from' => 'Kabir']);
dAssert(strlen($draft['token']) === 16, 'Draft token generated');
dAssert(strlen($draft['editToken']) === 32 && $draft['editToken'] !== $draft['token'], 'Separate editToken generated');
dAssert($draft['paymentStatus'] === 'draft', 'Initial status is draft');

// 2. Save draft with server photo URL + reject base64 + hash passcode
$photoUrl = '/uploads/dsb/0123456789abcdef/p_abcdef12.webp';
$saved = dsbSaveDraft($pdo, $draft['editToken'], [
    'to' => 'Aanya',
    'from' => 'Kabir',
    'texts' => ['nw_head' => 'Happy Birthday'],
    'photos' => ['cv_photo' => $photoUrl, 'bad_slot' => 'data:image/png;base64,AAAA'],
    'lock' => ['on' => true, 'code' => 'Secret14', 'hint' => 'Date'],
    'customSlug' => 'aanya-book',
]);
dAssert($saved['photos']['cv_photo'] === $photoUrl, 'Server photo URL saved');
dAssert(!isset($saved['photos']['bad_slot']), 'Base64 photo rejected from DB');
dAssert($saved['lock']['on'] === true && !isset($saved['lock']['code']), 'Passcode never echoed back');

$rawRow = dsbRowByEditToken($pdo, $draft['editToken']);
dAssert(password_verify('secret14', (string)$rawRow['lock_hash']), 'Passcode hashed via bcrypt/password_hash');

// 3. Slug uniqueness
$d2 = dsbCreateDraft($pdo, ['vol' => 2]);
dAssert(dsbCheckSlug($pdo, 'aanya-book', $d2['editToken'])['available'] === false, 'Taken slug blocked for other drafts');
dAssert(dsbCheckSlug($pdo, 'aanya-book', $draft['editToken'])['available'] === true, 'Owner retains own slug');

// 4. Authoritative server pricing + rejects fake FREEGIFT (Vol. 1 = ₹149, Vol. 2 = ₹179)
$pBase = dsbComputePricing($pdo, $rawRow, ['couponCode' => 'FREEGIFT']);
dAssert($pBase['grand'] === 149 && $pBase['couponValid'] === false, 'FREEGIFT rejected; Vol. 1 base ₹149 enforced');
$pCoupon = dsbComputePricing($pdo, $rawRow, ['revealOn' => true, 'couponCode' => 'LOVE50']);
dAssert($pCoupon['grand'] === 108 && $pCoupon['couponDisc'] === 50, 'Vol. 1 LOVE50 + reveal computes ₹108 server-side');
$rawV2 = dsbRowByEditToken($pdo, $d2['editToken']);
$pV2 = dsbComputePricing($pdo, $rawV2, []);
dAssert($pV2['grand'] === 179 && $pV2['base_paise'] === 17900, 'Vol. 2 base ₹179 enforced');

// 5. Public recipient blocks unpaid draft
$blockedUnpaid = false;
try { dsbGetPublicOrder($pdo, $cfg, $draft['token']); } catch (DsbException $e) { $blockedUnpaid = $e->httpStatus === 403; }
dAssert($blockedUnpaid, 'Unpaid draft blocked from public recipient view');

// 6. Payment verification rejects bad sig and fulfills valid HMAC sig
$orderId = 'order_Test12345';
$paymentId = 'pay_Test67890';
$pdo->prepare("UPDATE dil_se_book_orders SET order_id = ?, payment_status = 'pending', amount_paise = 10800, coupon_code = 'LOVE50' WHERE token = ?")
    ->execute([$orderId, $draft['token']]);
$badSigBlocked = false;
try { dsbVerifyAndFulfillPayment($pdo, $cfg, $orderId, $paymentId, 'forged_sig'); } catch (DsbException $e) { $badSigBlocked = $e->httpStatus === 400; }
dAssert($badSigBlocked, 'Forged Razorpay signature rejected');

$goodSig = hash_hmac('sha256', $orderId . '|' . $paymentId, $cfg['razorpay_key_secret']);
$paid = dsbVerifyAndFulfillPayment($pdo, $cfg, $orderId, $paymentId, $goodSig);
dAssert($paid['paymentStatus'] === 'paid', 'Valid HMAC fulfills order as paid');

// 7. Public recipient enforces lock, omits private fields, unlocks cleanly
$lockedView = dsbGetPublicOrder($pdo, $cfg, $draft['token']);
dAssert($lockedView['locked'] === true && !isset($lockedView['photos']) && !isset($lockedView['editToken']), 'Locked gift hides photos and editToken');

$wrongCodeBlocked = false;
try { dsbUnlockOrder($pdo, $cfg, $draft['token'], 'wrong', 'iphash1'); } catch (DsbException $e) { $wrongCodeBlocked = $e->httpStatus === 403; }
dAssert($wrongCodeBlocked, 'Wrong passcode rejected');

$unlocked = dsbUnlockOrder($pdo, $cfg, $draft['token'], 'secret14', 'iphash1');
dAssert(!empty($unlocked['unlock_token']) && $unlocked['order']['locked'] === false && $unlocked['order']['photos']['cv_photo'] === $photoUrl, 'Correct passcode unlocks real photos from DB');

// 8. Recipient hug reply persists in DB for sender
$rep = dsbRecordReply($pdo, $draft['token'], 'hug', 'Sending the biggest hug!');
$ownerReload = dsbFormatOwnerRecord(dsbRowByEditToken($pdo, $draft['editToken']));
dAssert(($ownerReload['reply']['text'] ?? '') === 'Sending the biggest hug!', 'Hug reply persisted in DB for sender');

echo "\nSummary: {$pass} passed, {$fail} failed\n";
exit($fail > 0 ? 1 : 0);
