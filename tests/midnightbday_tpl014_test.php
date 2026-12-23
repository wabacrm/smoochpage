<?php
declare(strict_types=1);

require_once __DIR__ . '/../public/api/lib/catalog.php';
require_once __DIR__ . '/../public/api/lib/card_payload.php';

$passed = 0;
$total = 0;

function checkMb(bool $cond, string $label): void {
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
$mb = null;
foreach ($defaults as $row) {
    if (($row['template_key'] ?? '') === 'midnightbday') {
        $mb = $row;
        break;
    }
}
checkMb(is_array($mb) && $mb['slug'] === 'midnight-birthday-bash' && (int)$mb['price_inr'] === 99 && !empty($mb['is_pro']), 'midnight-birthday-bash registered as ₹99 Pro template');

$validPayload = sanitizeCardPayloadWithCallback([
    'k' => 'midnightbday',
    't' => 'Riya',
    'f' => 'Aarav',
    's' => 'b',
    'oc' => 'Birthday',
    'th' => 'midnight',
    'lg' => 'english',
    'midnightbday' => [
        'age' => '22',
        'theme' => 'midnight',
        'alarmSubtitle' => 'Just 3 seconds to go!',
        'wishes' => ['Wish 1', 'Wish 2', 'Wish 3'],
        'cakeWishPrompt' => 'Make a wish',
        'letterTitle' => 'Midnight note',
        'letterBody' => 'Happy birthday Riya!',
        'memories' => [
            ['id' => 'mem_1', 'caption' => 'Coffee', 'photoUrl' => '/uploads/media/0123456789abcdef/med_0123456789abcdef.webp'],
        ],
        'prizes' => ['Dinner', 'Ice cream', 'Movie', 'Gift'],
        'finaleNote' => 'Tap the sky!',
        'musicTrack' => 'midnight-chime',
    ],
], $throwErr);

checkMb(
    $validPayload['k'] === 'midnightbday'
    && ($validPayload['midnightbday']['age'] ?? '') === '22'
    && count($validPayload['midnightbday']['wishes'] ?? []) === 3
    && count($validPayload['midnightbday']['prizes'] ?? []) === 4,
    'sanitizeCardPayloadWithCallback accepts valid midnightbday payload'
);

foreach (['blue', 'silent', 'party-sparkle', 'midnight-chime', 'https://example.org/music.mp3'] as $track) {
    $candidate = $validPayload;
    $candidate['midnightbday']['musicTrack'] = $track;
    $saved = sanitizeCardPayloadWithCallback($candidate, $throwErr);
    checkMb($saved['midnightbday']['musicTrack'] === (str_starts_with($track, 'https:') ? 'midnight-chime' : $track), 'Track allowlist: ' . $track);
}

$rejectedWishes = false;
try {
    sanitizeCardPayloadWithCallback([
        'k' => 'midnightbday',
        't' => 'Riya',
        'f' => 'Aarav',
        's' => 'b',
        'midnightbday' => [
            'wishes' => ['Only one'],
            'prizes' => ['P1', 'P2', 'P3', 'P4'],
        ],
    ], $throwErr);
} catch (InvalidArgumentException $e) {
    $rejectedWishes = str_contains($e->getMessage(), 'invalid_midnightbday_wishes');
}
checkMb($rejectedWishes, 'Rejects midnightbday payload with fewer than 3 wishes');

$rejectedPrizes = false;
try {
    sanitizeCardPayloadWithCallback([
        'k' => 'midnightbday',
        't' => 'Riya',
        'f' => 'Aarav',
        's' => 'b',
        'midnightbday' => [
            'wishes' => ['W1', 'W2', 'W3'],
            'prizes' => ['Only 1', 'Only 2'],
        ],
    ], $throwErr);
} catch (InvalidArgumentException $e) {
    $rejectedPrizes = str_contains($e->getMessage(), 'invalid_midnightbday_prizes');
}
checkMb($rejectedPrizes, 'Rejects midnightbday payload with fewer than 4 wheel prizes');

echo "Midnight Birthday Bash TPL-014 backend tests: $passed/$total passed\n";
if ($passed !== $total) {
    exit(1);
}
