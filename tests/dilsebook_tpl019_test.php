<?php
declare(strict_types=1);

require_once __DIR__ . '/../public/api/lib/catalog.php';
require_once __DIR__ . '/../public/api/lib/card_payload.php';

$passed = 0;
$failed = 0;
function checkDsb(bool $cond, string $label): void {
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
$dsbRow = null;
foreach ($defaults as $row) {
    if (($row['template_key'] ?? '') === 'dilsebook') {
        $dsbRow = $row;
        break;
    }
}
checkDsb(is_array($dsbRow) && ($dsbRow['slug'] ?? '') === 'dil-se-book-vol-1' && ($dsbRow['price_inr'] ?? 0) === 99, 'Catalog defaults contain dilsebook (dil-se-book-vol-1) at INR 99');

$validPayload = sanitizeCardPayloadWithCallback([
    'v' => 1,
    'i' => 'dsb_test_01',
    'k' => 'dilsebook',
    'l' => 'english',
    's' => 'partner',
    'th' => 'classic',
    't' => 'Aanya',
    'f' => 'Kabir',
    'm' => 'Every chapter with you is my favourite.',
    'dilsebook' => [
        'theme' => 'royal',
        'originCity' => 'Mumbai',
        'headline' => 'Two Hearts, One Monsoon',
        'songs' => ['Tum Se Hi', 'Raabta'],
        'chats' => ['02:14 AM: Still up?'],
        'dedicationNote' => 'Every chapter with you is my favourite.',
        'musicTrack' => 'vintage-vinyl',
    ],
], function (int $status, string $msg, string $code): void {
    throw new RuntimeException("{$status}:{$code}:{$msg}");
});

checkDsb(
    $validPayload['k'] === 'dilsebook'
    && ($validPayload['dilsebook']['theme'] ?? '') === 'royal'
    && ($validPayload['dilsebook']['originCity'] ?? '') === 'Mumbai',
    'sanitizeCardPayloadWithCallback accepts valid dilsebook payload'
);

$rejected = false;
try {
    sanitizeCardPayloadWithCallback([
        'v' => 1,
        'i' => 'dsb_bad_01',
        'k' => 'dilsebook',
        't' => 'Aanya',
        'f' => 'Kabir',
        'dilsebook' => [
            'dedicationNote' => 'Hi',
        ],
    ], function (int $status, string $msg, string $code): void {
        throw new RuntimeException("{$status}:{$code}:{$msg}");
    });
} catch (RuntimeException $e) {
    $rejected = str_contains($e->getMessage(), 'invalid_dilsebook_dedication');
}
checkDsb($rejected, 'Rejects dilsebook payload with short dedication');

$photo = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jRZkAAAAASUVORK5CYII=';
$withPhotos = $validPayload;
$withPhotos['dilsebook']['photos'] = [$photo];
$throwError = static function (int $status, string $msg, string $code): void { throw new RuntimeException($code); };
$result = sanitizeCardPayloadWithCallback($withPhotos, $throwError);
checkDsb($result['dilsebook']['photos'] === [$photo], 'Book photo survives card sanitization');
foreach ([['https://example.com/photo.jpg'], array_fill(0, 5, $photo)] as $invalid) {
    $withPhotos['dilsebook']['photos'] = $invalid;
    try {
        sanitizeCardPayloadWithCallback($withPhotos, $throwError);
        checkDsb(false, 'Invalid book photos rejected');
    } catch (RuntimeException $e) {
        checkDsb(str_starts_with($e->getMessage(), 'invalid_dilsebook_photo'), 'Invalid book photos rejected');
    }
}
echo "Summary: {$passed} passed, {$failed} failed\n";
if ($failed > 0) exit(1);
