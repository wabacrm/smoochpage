<?php
declare(strict_types=1);

require_once __DIR__ . '/../public/api/lib/catalog.php';
require_once __DIR__ . '/../public/api/lib/card_payload.php';

$passed = 0;
$total = 0;

function checkSth(bool $cond, string $label): void {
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
$sth = null;
foreach ($defaults as $row) {
    if (($row['template_key'] ?? '') === 'supposedtobehere') {
        $sth = $row;
        break;
    }
}
checkSth(is_array($sth) && $sth['slug'] === 'you-were-supposed-to-be-here' && (int)$sth['price_inr'] === 99 && !empty($sth['is_pro']), 'you-were-supposed-to-be-here registered as ₹99 Pro template');

$validPayload = sanitizeCardPayloadWithCallback([
    'k' => 'supposedtobehere',
    't' => 'Aanya',
    'f' => 'Aarav',
    's' => 'b',
    'oc' => 'Miss You',
    'th' => 'midnight',
    'lg' => 'english',
    'supposedtobehere' => [
        'theme' => 'golden',
        'openingSubtitle' => 'Except you were not here.',
        'unsentDrafts' => ['Draft 1', 'Draft 2'],
        'wouldHaveTold' => ['Thought 1'],
        'ifYouWereHere' => 'Iced coffee together',
        'keepsakeNote' => 'Missing you every hour.',
        'goodnightLine' => 'Goodnight Aanya.',
        'musicTrack' => 'soft-piano',
    ],
], $throwErr);

checkSth(
    $validPayload['k'] === 'supposedtobehere'
    && ($validPayload['supposedtobehere']['theme'] ?? '') === 'golden'
    && count($validPayload['supposedtobehere']['unsentDrafts'] ?? []) === 2,
    'sanitizeCardPayloadWithCallback accepts valid supposedtobehere payload'
);

$rejectedDrafts = false;
try {
    sanitizeCardPayloadWithCallback([
        'k' => 'supposedtobehere',
        't' => 'Aanya',
        'f' => 'Aarav',
        's' => 'b',
        'supposedtobehere' => [
            'unsentDrafts' => ['Only 1'],
            'keepsakeNote' => 'Valid keepsake note!',
        ],
    ], $throwErr);
} catch (InvalidArgumentException $e) {
    $rejectedDrafts = str_contains($e->getMessage(), 'invalid_supposedtobehere_drafts');
}
checkSth($rejectedDrafts, 'Rejects supposedtobehere payload with fewer than 2 unsent drafts');

echo "You Were Supposed To Be Here TPL-008 backend tests: $passed/$total passed\n";
if ($passed !== $total) {
    exit(1);
}
