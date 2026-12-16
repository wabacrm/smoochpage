<?php
declare(strict_types=1);

require_once __DIR__ . '/../public/api/lib/catalog.php';
require_once __DIR__ . '/../public/api/lib/card_payload.php';

$passed = 0;
$total = 0;

function checkLw(bool $cond, string $label): void {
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
$lw = null;
foreach ($defaults as $row) {
    if (($row['template_key'] ?? '') === 'littleworld') {
        $lw = $row;
        break;
    }
}
checkLw(is_array($lw) && $lw['slug'] === 'little-world' && (int)$lw['price_inr'] === 99 && !empty($lw['is_pro']), 'little-world registered as ₹99 Pro template');

$validPayload = sanitizeCardPayloadWithCallback([
    'k' => 'littleworld',
    't' => 'Meera',
    'f' => 'Aarav',
    's' => 'b',
    'oc' => 'Love',
    'th' => 'blush',
    'lg' => 'english',
    'littleworld' => [
        'theme' => 'lavender',
        'tagline' => 'for-you.our-little.world',
        'memories' => [
            ['id' => 'lw_1', 'caption' => 'Fav moment', 'photoUrl' => '/uploads/media/0123456789abcdef/med_0123456789abcdef.webp'],
        ],
        'letterTitle' => 'For you',
        'letterBody' => 'You are my favorite place.',
        'songTitle' => 'Our Song',
        'songArtist' => 'Us',
        'songNote' => 'Play on repeat',
        'giftSurprise' => 'Sunset Coffee',
        'secretHint' => 'Tap heart',
        'secretMessage' => 'Love you always!',
        'musicTrack' => 'soft-piano',
    ],
], $throwErr);

checkLw(
    $validPayload['k'] === 'littleworld'
    && ($validPayload['littleworld']['theme'] ?? '') === 'lavender'
    && ($validPayload['littleworld']['songTitle'] ?? '') === 'Our Song',
    'sanitizeCardPayloadWithCallback accepts valid littleworld payload'
);

$rejectedLetter = false;
try {
    sanitizeCardPayloadWithCallback([
        'k' => 'littleworld',
        't' => 'Meera',
        'f' => 'Aarav',
        's' => 'b',
        'littleworld' => [
            'letterBody' => 'hi',
            'secretMessage' => 'Love you always!',
        ],
    ], $throwErr);
} catch (InvalidArgumentException $e) {
    $rejectedLetter = str_contains($e->getMessage(), 'invalid_littleworld_letter');
}
checkLw($rejectedLetter, 'Rejects littleworld payload with short letter');

echo "Little World TPL-006 backend tests: $passed/$total passed\n";
if ($passed !== $total) {
    exit(1);
}
