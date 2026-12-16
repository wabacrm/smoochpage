<?php
declare(strict_types=1);

require_once __DIR__ . '/../public/api/lib/catalog.php';
require_once __DIR__ . '/../public/api/lib/card_payload.php';

$passed = 0;
$total = 0;

function checkFm(bool $cond, string $label): void {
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
$fm = null;
foreach ($defaults as $row) {
    if (($row['template_key'] ?? '') === 'dilsefm') {
        $fm = $row;
        break;
    }
}
checkFm(is_array($fm) && $fm['slug'] === 'dil-se-fm-dedication' && (int)$fm['price_inr'] === 49 && !empty($fm['is_pro']), 'dil-se-fm-dedication registered as ₹49 Pro template');

$validPayload = sanitizeCardPayloadWithCallback([
    'k' => 'dilsefm',
    't' => 'Aanya',
    'f' => 'Aarav',
    's' => 'b',
    'oc' => 'Celebration',
    'th' => 'blush',
    'lg' => 'english',
    'dilsefm' => [
        'rjName' => 'RJ Aarav',
        'theme' => 'pastel',
        'stations' => [
            ['freq' => '91.1', 'label' => 'Morning', 'dedication' => 'Good morning!'],
            ['freq' => '94.3', 'label' => 'Drives', 'dedication' => 'Late drives!'],
            ['freq' => '98.3', 'label' => 'Jokes', 'dedication' => 'Terrible jokes!'],
        ],
        'secretMessage' => '143.0 FM unlocked!',
        'musicTrack' => 'lofi-radio',
    ],
], $throwErr);

checkFm(
    $validPayload['k'] === 'dilsefm'
    && ($validPayload['dilsefm']['rjName'] ?? '') === 'RJ Aarav'
    && count($validPayload['dilsefm']['stations'] ?? []) === 3,
    'sanitizeCardPayloadWithCallback accepts valid dilsefm payload'
);

$rejectedStations = false;
try {
    sanitizeCardPayloadWithCallback([
        'k' => 'dilsefm',
        't' => 'Aanya',
        'f' => 'Aarav',
        's' => 'b',
        'dilsefm' => [
            'stations' => [['freq' => '91.1', 'dedication' => 'Only 1']],
            'secretMessage' => '143.0 FM!',
        ],
    ], $throwErr);
} catch (InvalidArgumentException $e) {
    $rejectedStations = str_contains($e->getMessage(), 'invalid_dilsefm_stations');
}
checkFm($rejectedStations, 'Rejects dilsefm payload with fewer than 3 stations');

echo "Dil Se FM TPL-020 backend tests: $passed/$total passed\n";
if ($passed !== $total) {
    exit(1);
}
