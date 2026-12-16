<?php
declare(strict_types=1);

require_once __DIR__ . '/../public/api/lib/catalog.php';
require_once __DIR__ . '/../public/api/lib/card_payload.php';

$passed = 0;
$total = 0;

function checkBw(bool $cond, string $label): void {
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
$bw = null;
foreach ($defaults as $row) {
    if (($row['template_key'] ?? '') === 'bestieworld') {
        $bw = $row;
        break;
    }
}
checkBw(is_array($bw) && $bw['slug'] === 'bestie-world-friendship' && (int)$bw['price_inr'] === 49 && !empty($bw['is_pro']), 'bestie-world-friendship registered as ₹49 Pro template');

$validPayload = sanitizeCardPayloadWithCallback([
    'k' => 'bestieworld',
    't' => 'Riya',
    'f' => 'Aanya',
    's' => 'g',
    'oc' => 'Friendship',
    'th' => 'blush',
    'lg' => 'english',
    'bestieworld' => [
        'theme' => 'lavender',
        'welcomeLine' => 'Come in!',
        'memories' => [
            ['id' => 'bm_1', 'date' => 'Day 1', 'title' => 'First meet', 'note' => 'Instant vibe'],
            ['id' => 'bm_2', 'date' => 'Today', 'title' => 'Besties', 'note' => 'Always there'],
        ],
        'quiz' => [
            ['question' => 'Fav drink?', 'options' => ['Chai', 'Coffee'], 'correctIndex' => 0],
        ],
        'jarNotes' => ['Note 1', 'Note 2'],
        'closingMessage' => 'Besties forever!',
        'musicTrack' => 'sunny-ukulele',
    ],
], $throwErr);

checkBw(
    $validPayload['k'] === 'bestieworld'
    && ($validPayload['bestieworld']['theme'] ?? '') === 'lavender'
    && count($validPayload['bestieworld']['memories'] ?? []) === 2,
    'sanitizeCardPayloadWithCallback accepts valid bestieworld payload'
);

$rejectedMem = false;
try {
    sanitizeCardPayloadWithCallback([
        'k' => 'bestieworld',
        't' => 'Riya',
        'f' => 'Aanya',
        's' => 'g',
        'bestieworld' => [
            'memories' => [['title' => 'Only 1', 'note' => 'Not enough']],
            'jarNotes' => ['N1', 'N2'],
            'closingMessage' => 'Besties!',
        ],
    ], $throwErr);
} catch (InvalidArgumentException $e) {
    $rejectedMem = str_contains($e->getMessage(), 'invalid_bestieworld_memories');
}
checkBw($rejectedMem, 'Rejects bestieworld payload with fewer than 2 memories');

echo "Bestie World TPL-017 backend tests: $passed/$total passed\n";
if ($passed !== $total) {
    exit(1);
}
