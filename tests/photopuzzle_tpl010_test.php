<?php
declare(strict_types=1);

require_once __DIR__ . '/../public/api/lib/catalog.php';
require_once __DIR__ . '/../public/api/lib/card_payload.php';

$passed = 0;
function ppAssert(bool $cond, string $label): void {
    global $passed;
    if (!$cond) {
        fwrite(STDERR, "FAIL: {$label}\n");
        exit(1);
    }
    $passed++;
}

$throwErr = static function (int $status, string $msg, string $code): void {
    throw new InvalidArgumentException("{$status}:{$code}:{$msg}");
};

$defaults = getCanonicalTemplateCatalogDefaults();
$ppTpl = null;
foreach ($defaults as $t) {
    if (($t['template_key'] ?? '') === 'photopuzzle') {
        $ppTpl = $t;
    }
}
ppAssert($ppTpl !== null && $ppTpl['slug'] === 'photo-puzzle', 'Catalog includes photo-puzzle');
ppAssert($ppTpl['price_inr'] === 49 && $ppTpl['is_pro'] === true && $ppTpl['is_active'] === true, 'Photo Puzzle is active Pro template at 49 INR');

$valid = sanitizeCardPayloadWithCallback([
    'k' => 'photopuzzle',
    't' => 'Aarav',
    'f' => 'Meera',
    's' => 'g',
    'oc' => 'Celebration',
    'th' => 'midnight',
    'lg' => 'english',
    'photopuzzle' => [
        'theme' => 'rose',
        'gridSize' => 16,
        'photoUrl' => '/uploads/media/0123456789abcdef/med_0123456789abcdef.webp',
        'placeDate' => 'Goa · Sunset',
        'introLine' => 'Piece this together',
        'storyNote' => 'Our best evening on the beach.',
        'question' => 'Go back next winter?',
        'yesLabel' => 'Yes!',
        'noLabel' => 'Maybe',
        'finalReply' => 'Booked in my heart!',
        'musicTrack' => 'warm-piano',
    ],
], $throwErr);

ppAssert($valid['k'] === 'photopuzzle' && $valid['photopuzzle']['gridSize'] === 16, 'Valid photopuzzle payload preserved');
ppAssert($valid['photopuzzle']['theme'] === 'rose', 'Theme preserved');

$caughtBadPhoto = false;
try {
    sanitizeCardPayloadWithCallback([
        'k' => 'photopuzzle', 't' => 'Aarav', 'f' => 'Meera', 's' => 'g',
        'photopuzzle' => ['photoUrl' => 'https://evil.example/x.png', 'storyNote' => 'Valid story note'],
    ], $throwErr);
} catch (InvalidArgumentException $e) {
    $caughtBadPhoto = true;
}
ppAssert($caughtBadPhoto, 'Rejects external untrusted photoUrl');

echo "Photo Puzzle TPL-010 backend tests: {$passed}/{$passed} passed\n";
