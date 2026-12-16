<?php
declare(strict_types=1);

require_once __DIR__ . '/../public/api/lib/catalog.php';
require_once __DIR__ . '/../public/api/lib/card_payload.php';

$passed = 0;
$total = 0;

function checkMm(bool $cond, string $label): void {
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
$mm = null;
foreach ($defaults as $row) {
    if (($row['template_key'] ?? '') === 'missionmanana') {
        $mm = $row;
        break;
    }
}
checkMm(is_array($mm) && $mm['slug'] === 'mission-manana-apology' && (int)$mm['price_inr'] === 49 && !empty($mm['is_pro']), 'mission-manana-apology registered as ₹49 Pro template');

$validPayload = sanitizeCardPayloadWithCallback([
    'k' => 'missionmanana',
    't' => 'Riya',
    'f' => 'Aarav',
    's' => 'b',
    'oc' => 'Apology',
    'th' => 'midnight',
    'lg' => 'hinglish',
    'missionmanana' => [
        'theme' => 'plum',
        'doorSign' => 'Naraz hoon',
        'mistakeLine' => 'Teen baar knock karo',
        'couponTitle' => '1x Momos Treat',
        'couponNote' => 'Valid anytime',
        'promises' => ['Vaada 1', 'Vaada 2'],
        'maafiLetter' => 'Dil se sorry Riya!',
        'musicTrack' => 'soft-guitar',
    ],
], $throwErr);

checkMm(
    $validPayload['k'] === 'missionmanana'
    && ($validPayload['missionmanana']['couponTitle'] ?? '') === '1x Momos Treat'
    && count($validPayload['missionmanana']['promises'] ?? []) === 2,
    'sanitizeCardPayloadWithCallback accepts valid missionmanana payload'
);

$rejectedPromises = false;
try {
    sanitizeCardPayloadWithCallback([
        'k' => 'missionmanana',
        't' => 'Riya',
        'f' => 'Aarav',
        's' => 'b',
        'missionmanana' => [
            'couponTitle' => 'Momos',
            'promises' => ['Only 1'],
            'maafiLetter' => 'Sorry!',
        ],
    ], $throwErr);
} catch (InvalidArgumentException $e) {
    $rejectedPromises = str_contains($e->getMessage(), 'invalid_missionmanana_promises');
}
checkMm($rejectedPromises, 'Rejects missionmanana payload with fewer than 2 promises');

echo "Mission Manana Apology TPL-016 backend tests: $passed/$total passed\n";
if ($passed !== $total) {
    exit(1);
}
