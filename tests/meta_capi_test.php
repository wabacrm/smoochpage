<?php
declare(strict_types=1);

require_once __DIR__ . '/../public/api/lib/meta_capi.php';

$passed = 0;
$failed = 0;

function capiAssert(bool $cond, string $label): void {
    global $passed, $failed;
    if ($cond) {
        $passed++;
        echo "PASS: {$label}\n";
    } else {
        $failed++;
        echo "FAIL: {$label}\n";
    }
}

$tmpDir = sys_get_temp_dir() . '/smooch_capi_test_' . uniqid('', true);
@mkdir($tmpDir, 0755, true);

// 1. Hashing normalization (SHA-256 lowercase trimmed)
capiAssert(
    metaCapiHash('  Alice@Example.COM ') === hash('sha256', 'alice@example.com'),
    'Email hashing lowercases and trims before SHA-256'
);
capiAssert(
    metaCapiHashPhone('+91 98765-43210') === hash('sha256', '919876543210'),
    'Phone hashing strips non-digits before SHA-256'
);

// 2. Fallback to site_settings.meta_pixel_id when config meta_pixel_id is empty
$pdo = new PDO('sqlite::memory:');
$pdo->setAttribute(PDO::ATTR_ERRMODE, PDO::ERRMODE_EXCEPTION);
$pdo->exec('CREATE TABLE site_settings (setting_key VARCHAR(64) PRIMARY KEY, setting_value TEXT NOT NULL);');
$pdo->prepare('INSERT INTO site_settings (setting_key, setting_value) VALUES (?, ?)')
    ->execute(['config', json_encode(['meta_pixel_id' => '3110704965942632'])]);

$resolved = metaCapiResolveConfig($pdo, ['meta_capi_token' => 'EAAB_DUMMY_TOKEN']);
capiAssert($resolved['enabled'] === true && $resolved['pixel_id'] === '3110704965942632', 'Resolves pixel_id from site_settings when config meta_pixel_id is empty');

$disabled = metaCapiResolveConfig($pdo, ['meta_capi_token' => '']);
capiAssert($disabled['enabled'] === false, 'Remains disabled when meta_capi_token is empty');

// 3. Payload structure, event_id deduplication, and sanitized URL
$payload = metaCapiBuildPurchasePayload([
    'order_id' => 'order_Test123',
    'value' => 149.0,
    'currency' => 'INR',
    'content_name' => '3D Bouquet Studio',
    'email' => 'buyer@example.com',
    'user_id' => 'uid_42',
    'event_time' => 1760000000,
], $resolved);

$ev = $payload['data'][0];
capiAssert($ev['event_name'] === 'Purchase', 'Event name is Purchase');
capiAssert($ev['event_id'] === 'order_Test123', 'Event ID matches razorpay_order_id for Pixel/CAPI deduplication');
capiAssert($ev['event_source_url'] === 'https://smoochpage.store/purchase-confirmed', 'Event source URL never leaks private checkout URL');
capiAssert($ev['custom_data']['value'] === 149 || $ev['custom_data']['value'] === 149.0, 'Custom data value matches INR amount');
capiAssert($ev['user_data']['em'][0] === hash('sha256', 'buyer@example.com'), 'Email is SHA-256 hashed in user_data');

// 4. Deduplication + transient retry on 503 -> 200
$calls = 0;
$sentBodies = [];
$transport = static function (string $endpoint, string $body) use (&$calls, &$sentBodies): int {
    $calls++;
    $sentBodies[] = $body;
    return $calls === 1 ? 503 : 200;
};

$first = metaCapiSendPurchase($pdo, [
    'order_id' => 'order_Test123',
    'value' => 149,
    'currency' => 'INR',
    'content_name' => '3D Bouquet Studio',
    'email' => 'buyer@example.com',
    'user_id' => 'uid_42',
], ['meta_capi_token' => 'EAAB_DUMMY_TOKEN'], $transport, $tmpDir);

capiAssert(!empty($first['queued']) && !empty($first['dispatched']['sent']) && $first['dispatched']['attempts'] === 2, 'Retries transient 503 and succeeds on 200');

// Second call (e.g. webhook arriving after verify) must deduplicate
$second = metaCapiSendPurchase($pdo, [
    'order_id' => 'order_Test123',
    'value' => 149,
    'currency' => 'INR',
    'content_name' => '3D Bouquet Studio',
], ['meta_capi_token' => 'EAAB_DUMMY_TOKEN'], $transport, $tmpDir);

capiAssert($second['queued'] === false && $second['reason'] === 'already_sent', 'Duplicate order_id from webhook/verify is deduplicated');
capiAssert($calls === 2, 'No extra HTTP call made for duplicate order_id');

@array_map('unlink', glob($tmpDir . '/*') ?: []);
@rmdir($tmpDir);

echo "\nMeta CAPI Suite: {$passed} passed, {$failed} failed.\n";
exit($failed > 0 ? 1 : 0);
