<?php
declare(strict_types=1);

require_once __DIR__ . '/../public/api/lib/catalog.php';
require_once __DIR__ . '/../public/api/lib/card_payload.php';

$passed = 0;
$failed = 0;
function checkX3(bool $cond, string $label): void {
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
    if (($row['template_key'] ?? '') === 'christmas3d') {
        $rowMatch = $row;
        break;
    }
}
checkX3(is_array($rowMatch) && ($rowMatch['slug'] ?? '') === 'christmas-wonderland-3d' && ($rowMatch['price_inr'] ?? 0) === 99, 'Catalog defaults contain christmas3d (christmas-wonderland-3d) at INR 99');

$validPayload = sanitizeCardPayloadWithCallback([
    'v' => 1,
    'i' => 'x3d_test_01',
    'k' => 'christmas3d',
    'l' => 'english',
    's' => 'partner',
    'th' => 'midnight',
    't' => 'Aanya',
    'f' => 'Kabir',
    'm' => 'Merry Christmas to my favourite person!',
    'christmas3d' => [
        'theme' => 'evergreen',
        'introLine' => 'Snow is falling in our town.',
        'stops' => ['North Pole Station', 'Pinewood Square'],
        'letterBody' => 'Merry Christmas to my favourite person!',
        'musicTrack' => 'jingle-bells',
    ],
], function (int $status, string $msg, string $code): void {
    throw new RuntimeException("{$status}:{$code}:{$msg}");
});

checkX3(
    $validPayload['k'] === 'christmas3d'
    && ($validPayload['christmas3d']['theme'] ?? '') === 'evergreen'
    && count($validPayload['christmas3d']['stops'] ?? []) === 2,
    'sanitizeCardPayloadWithCallback accepts valid christmas3d payload'
);

$rejected = false;
try {
    sanitizeCardPayloadWithCallback([
        'v' => 1,
        'i' => 'x3d_bad_01',
        'k' => 'christmas3d',
        't' => 'Aanya',
        'f' => 'Kabir',
        'christmas3d' => ['letterBody' => 'Hi'],
    ], function (int $status, string $msg, string $code): void {
        throw new RuntimeException("{$status}:{$code}:{$msg}");
    });
} catch (RuntimeException $e) {
    $rejected = str_contains($e->getMessage(), 'invalid_christmas3d_letter');
}
checkX3($rejected, 'Rejects christmas3d payload with short letter');

echo "Summary: {$passed} passed, {$failed} failed\n";
if ($failed > 0) exit(1);
