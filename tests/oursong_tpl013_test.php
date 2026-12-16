<?php
declare(strict_types=1);

require_once __DIR__ . '/../public/api/lib/catalog.php';
require_once __DIR__ . '/../public/api/lib/card_payload.php';

$passed = 0;
$total = 0;

function checkOs(bool $cond, string $label): void {
    global $passed, $total;
    $total++;
    if ($cond) {
        $passed++;
    } else {
        fwrite(STDERR, "[FAIL] $label\n");
    }
}

$throwErr = static function (int $status, string $msg, string $code): void {
    throw new InvalidArgumentException("{$status}:{$code}:{$msg}");
};

$defaults = getCanonicalTemplateCatalogDefaults();
$os = null;
foreach ($defaults as $row) {
    if (($row['template_key'] ?? '') === 'oursong') {
        $os = $row;
        break;
    }
}
checkOs(is_array($os) && $os['slug'] === 'you-are-my-favourite-song' && (int)$os['price_inr'] === 49 && !empty($os['is_pro']), 'you-are-my-favourite-song registered as ₹49 Pro template');

$validPayload = sanitizeCardPayloadWithCallback([
    'k' => 'oursong',
    't' => 'Aanya',
    'f' => 'Aarav',
    's' => 'b',
    'oc' => 'Love',
    'th' => 'midnight',
    'lg' => 'english',
    'oursong' => [
        'songTitle' => 'Our Song',
        'theme' => 'midnight',
        'frames' => [
            ['id' => 'f_1', 'caption' => 'Frame 1', 'photoUrl' => '/uploads/media/0123456789abcdef/med_0123456789abcdef.webp'],
            ['id' => 'f_2', 'caption' => 'Frame 2', 'photoUrl' => '/uploads/media/0123456789abcdef/med_0123456789abcdef.webp'],
        ],
        'dedicationNote' => 'My favourite melody!',
        'musicTrack' => 'warm-vinyl',
    ],
], $throwErr);

checkOs(
    $validPayload['k'] === 'oursong'
    && ($validPayload['oursong']['theme'] ?? '') === 'midnight'
    && count($validPayload['oursong']['frames'] ?? []) === 2,
    'sanitizeCardPayloadWithCallback accepts valid oursong payload'
);

$rejectedFrames = false;
try {
    sanitizeCardPayloadWithCallback([
        'k' => 'oursong',
        't' => 'Aanya',
        'f' => 'Aarav',
        's' => 'b',
        'oursong' => [
            'frames' => [['id' => 'f_1', 'caption' => 'Only 1', 'photoUrl' => '']],
            'dedicationNote' => 'Valid dedication!',
        ],
    ], $throwErr);
} catch (InvalidArgumentException $e) {
    $rejectedFrames = str_contains($e->getMessage(), 'invalid_oursong_frames');
}
checkOs($rejectedFrames, 'Rejects oursong payload with fewer than 2 frames');

echo "Our Song TPL-013 backend tests: $passed/$total passed\n";
if ($passed !== $total) {
    exit(1);
}
