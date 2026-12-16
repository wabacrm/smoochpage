<?php
declare(strict_types=1);

require_once __DIR__ . '/../public/api/lib/catalog.php';
require_once __DIR__ . '/../public/api/lib/card_payload.php';

$passed = 0;
$total = 0;

function checkBc(bool $cond, string $label): void {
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
$bc = null;
foreach ($defaults as $row) {
    if (($row['template_key'] ?? '') === 'bdaycountdown') {
        $bc = $row;
        break;
    }
}
checkBc(is_array($bc) && $bc['slug'] === 'birthday-countdown' && (int)$bc['price_inr'] === 49 && !empty($bc['is_pro']), 'birthday-countdown registered as ₹49 Pro template');

$validPayload = sanitizeCardPayloadWithCallback([
    'k' => 'bdaycountdown',
    't' => 'Riya',
    'f' => 'Aarav',
    's' => 'b',
    'oc' => 'Birthday',
    'th' => 'blush',
    'lg' => 'english',
    'bdaycountdown' => [
        'birthdayDate' => '2026-12-25',
        'theme' => 'peach',
        'introLine' => '7 days of surprises',
        'days' => [
            ['day' => 1, 'title' => 'Day 1', 'revealType' => 'gift', 'message' => 'First surprise'],
            ['day' => 2, 'title' => 'Day 2', 'revealType' => 'envelope', 'message' => 'Second surprise'],
            ['day' => 3, 'title' => 'Day 3', 'revealType' => 'balloon', 'message' => 'Third surprise'],
        ],
        'finaleTitle' => 'Happy Birthday!',
        'finaleLetter' => 'Wishing you the brightest year ahead!',
        'musicTrack' => 'warm-chime',
    ],
], $throwErr);

checkBc(
    $validPayload['k'] === 'bdaycountdown'
    && ($validPayload['bdaycountdown']['theme'] ?? '') === 'peach'
    && count($validPayload['bdaycountdown']['days'] ?? []) === 3,
    'sanitizeCardPayloadWithCallback accepts valid bdaycountdown payload'
);

$rejectedDays = false;
try {
    sanitizeCardPayloadWithCallback([
        'k' => 'bdaycountdown',
        't' => 'Riya',
        'f' => 'Aarav',
        's' => 'b',
        'bdaycountdown' => [
            'days' => [['day' => 1, 'message' => 'Only one']],
            'finaleLetter' => 'Happy Birthday!',
        ],
    ], $throwErr);
} catch (InvalidArgumentException $e) {
    $rejectedDays = str_contains($e->getMessage(), 'invalid_bdaycountdown_days');
}
checkBc($rejectedDays, 'Rejects bdaycountdown payload with fewer than 3 days');

echo "Birthday Countdown TPL-015 backend tests: $passed/$total passed\n";
if ($passed !== $total) {
    exit(1);
}
