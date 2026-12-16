<?php
declare(strict_types=1);

require_once __DIR__ . '/../public/api/lib/catalog.php';
require_once __DIR__ . '/../public/api/lib/card_payload.php';

$passed = 0;
$failed = 0;
function checkD3(bool $cond, string $label): void {
    global $passed, $failed;
    if ($cond) {
        $passed++;
        echo "[PASS] {$label}\n";
    } else {
        $failed++;
        echo "[FAIL] {$label}\n";
    }
}

$defaults = getCanonicalTemplateCatalogDefaults();
$rowMatch = null;
foreach ($defaults as $row) {
    if (($row['template_key'] ?? '') === 'dreamybday') {
        $rowMatch = $row;
        break;
    }
}
checkD3(is_array($rowMatch) && ($rowMatch['slug'] ?? '') === 'dreamy-3d-birthday' && ($rowMatch['price_inr'] ?? 0) === 99, 'Catalog defaults contain dreamybday (dreamy-3d-birthday) at INR 99');

$validPayload = sanitizeCardPayloadWithCallback([
    'v' => 1,
    'i' => 'd3d_test_01',
    'k' => 'dreamybday',
    'l' => 'english',
    's' => 'partner',
    'th' => 'blush',
    't' => 'Aanya',
    'f' => 'Kabir',
    'm' => 'Happy Birthday to my favourite person!',
    'dreamybday' => [
        'age' => '23',
        'theme' => 'lavender',
        'letterBody' => 'Happy Birthday to my favourite person!',
        'wishes' => ['Best smile', 'Best laugh'],
        'coupons' => ['1× Ice Cream Run'],
        'musicTrack' => 'birthday-musicbox',
    ],
], function (int $status, string $msg, string $code): void {
    throw new RuntimeException("{$status}:{$code}:{$msg}");
});

checkD3(
    $validPayload['k'] === 'dreamybday'
    && ($validPayload['dreamybday']['theme'] ?? '') === 'lavender'
    && ($validPayload['dreamybday']['age'] ?? '') === '23',
    'sanitizeCardPayloadWithCallback accepts valid dreamybday payload'
);

$rejected = false;
try {
    sanitizeCardPayloadWithCallback([
        'v' => 1,
        'i' => 'd3d_bad_01',
        'k' => 'dreamybday',
        't' => 'Aanya',
        'f' => 'Kabir',
        'dreamybday' => ['letterBody' => 'Hi'],
    ], function (int $status, string $msg, string $code): void {
        throw new RuntimeException("{$status}:{$code}:{$msg}");
    });
} catch (RuntimeException $e) {
    $rejected = str_contains($e->getMessage(), 'invalid_dreamybday_letter');
}
checkD3($rejected, 'Rejects dreamybday payload with short letter');

echo "Summary: {$passed} passed, {$failed} failed\n";
if ($failed > 0) exit(1);
