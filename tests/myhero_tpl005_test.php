<?php
declare(strict_types=1);

require_once __DIR__ . '/../public/api/lib/catalog.php';
require_once __DIR__ . '/../public/api/lib/card_payload.php';

$passed = 0;
$failed = 0;
function checkMh(bool $cond, string $label): void {
    global $passed, $failed;
    if ($cond) {
        $passed++;
        echo "[PASS] {$label}\n";
    } else {
        $failed++;
        echo "[FAIL] {$label}\n";
    }
}

$defaults = getCanonicalTemplateCatalogDefaults();
$rowMatch = null;
foreach ($defaults as $row) {
    if (($row['template_key'] ?? '') === 'myhero') {
        $rowMatch = $row;
        break;
    }
}
checkMh(is_array($rowMatch) && ($rowMatch['slug'] ?? '') === 'my-hero-always' && ($rowMatch['price_inr'] ?? 0) === 99, 'Catalog defaults contain myhero (my-hero-always) at INR 99');

$validPayload = sanitizeCardPayloadWithCallback([
    'v' => 1,
    'i' => 'mh_test_01',
    'k' => 'myhero',
    'l' => 'english',
    's' => 'partner',
    'th' => 'midnight',
    't' => 'Arjun',
    'f' => 'Meera',
    'm' => 'Thank you for being my rock.',
    'myhero' => [
        'theme' => 'gold',
        'awardTitle' => 'My Hero, Always',
        'awardLine' => 'For steady love and quiet strength.',
        'medals' => [['id' => 'm1', 'title' => 'Calm in Chaos', 'detail' => 'Always steady.']],
        'skyMessage' => 'THANK YOU HERO',
        'letterBody' => 'Thank you for being my rock.',
        'musicTrack' => 'hero-anthem',
    ],
], function (int $status, string $msg, string $code): void {
    throw new RuntimeException("{$status}:{$code}:{$msg}");
});

checkMh(
    $validPayload['k'] === 'myhero'
    && ($validPayload['myhero']['theme'] ?? '') === 'gold'
    && count($validPayload['myhero']['medals'] ?? []) === 1,
    'sanitizeCardPayloadWithCallback accepts valid myhero payload'
);

$rejected = false;
try {
    sanitizeCardPayloadWithCallback([
        'v' => 1,
        'i' => 'mh_bad_01',
        'k' => 'myhero',
        't' => 'Arjun',
        'f' => 'Meera',
        'myhero' => ['letterBody' => 'Hi'],
    ], function (int $status, string $msg, string $code): void {
        throw new RuntimeException("{$status}:{$code}:{$msg}");
    });
} catch (RuntimeException $e) {
    $rejected = str_contains($e->getMessage(), 'invalid_myhero_letter');
}
checkMh($rejected, 'Rejects myhero payload with short letter');

echo "Summary: {$passed} passed, {$failed} failed\n";
if ($failed > 0) exit(1);
