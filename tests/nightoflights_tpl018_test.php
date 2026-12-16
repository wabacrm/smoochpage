<?php
declare(strict_types=1);

require_once __DIR__ . '/../public/api/lib/catalog.php';
require_once __DIR__ . '/../public/api/lib/card_payload.php';

$passed = 0;
$total = 0;

function checkNol(bool $cond, string $label): void {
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
$nol = null;
foreach ($defaults as $row) {
    if (($row['template_key'] ?? '') === 'nightoflights') {
        $nol = $row;
        break;
    }
}
checkNol(is_array($nol) && $nol['slug'] === 'a-night-full-of-lights' && (int)$nol['price_inr'] === 49 && !empty($nol['is_pro']), 'a-night-full-of-lights registered as ₹49 Pro template');

$validPayload = sanitizeCardPayloadWithCallback([
    'k' => 'nightoflights',
    't' => 'Ananya',
    'f' => 'Aarav',
    's' => 'b',
    'oc' => 'Festive',
    'th' => 'indian',
    'lg' => 'english',
    'nightoflights' => [
        'theme' => 'royal',
        'greetingLine' => 'Happy Diwali!',
        'favoriteMithai' => 'Kaju Katli',
        'letterBody' => 'Wishing you a joyful Diwali!',
        'musicTrack' => 'festive-sitar',
    ],
], $throwErr);

checkNol(
    $validPayload['k'] === 'nightoflights'
    && ($validPayload['nightoflights']['theme'] ?? '') === 'royal'
    && ($validPayload['nightoflights']['favoriteMithai'] ?? '') === 'Kaju Katli',
    'sanitizeCardPayloadWithCallback accepts valid nightoflights payload'
);

$rejectedLetter = false;
try {
    sanitizeCardPayloadWithCallback([
        'k' => 'nightoflights',
        't' => 'Ananya',
        'f' => 'Aarav',
        's' => 'b',
        'nightoflights' => [
            'letterBody' => 'hi',
        ],
    ], $throwErr);
} catch (InvalidArgumentException $e) {
    $rejectedLetter = str_contains($e->getMessage(), 'invalid_nightoflights_letter');
}
checkNol($rejectedLetter, 'Rejects nightoflights payload with short letter');

echo "Night Full of Lights TPL-018 backend tests: $passed/$total passed\n";
if ($passed !== $total) {
    exit(1);
}
