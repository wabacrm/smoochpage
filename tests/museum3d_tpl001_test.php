<?php
declare(strict_types=1);

require_once __DIR__ . '/../public/api/lib/catalog.php';
require_once __DIR__ . '/../public/api/lib/card_payload.php';

$passed = 0;
$failed = 0;
function checkM3(bool $cond, string $label): void {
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
    if (($row['template_key'] ?? '') === 'museum3d') {
        $rowMatch = $row;
        break;
    }
}
checkM3(is_array($rowMatch) && ($rowMatch['slug'] ?? '') === '3d-museum' && ($rowMatch['price_inr'] ?? 0) === 149, 'Catalog defaults contain museum3d (3d-museum) at INR 149');

$validPayload = sanitizeCardPayloadWithCallback([
    'v' => 1,
    'i' => 'm3d_test_01',
    'k' => 'museum3d',
    'l' => 'english',
    's' => 'partner',
    'th' => 'parchment',
    't' => 'Aanya',
    'f' => 'Kabir',
    'm' => 'My favourite exhibition is you.',
    'museum3d' => [
        'theme' => 'obsidian',
        'welcomeLine' => 'Step inside our private museum.',
        'floors' => [['id' => 'L1', 'label' => 'L1 · First Spark', 'caption' => 'Coffee in the rain.']],
        'defaultDance' => 'bhangra',
        'letterBody' => 'My favourite exhibition is you.',
        'musicTrack' => 'museum-waltz',
    ],
], function (int $status, string $msg, string $code): void {
    throw new RuntimeException("{$status}:{$code}:{$msg}");
});

checkM3(
    $validPayload['k'] === 'museum3d'
    && ($validPayload['museum3d']['theme'] ?? '') === 'obsidian'
    && ($validPayload['museum3d']['defaultDance'] ?? '') === 'bhangra',
    'sanitizeCardPayloadWithCallback accepts valid museum3d payload'
);

$rejected = false;
try {
    sanitizeCardPayloadWithCallback([
        'v' => 1,
        'i' => 'm3d_bad_01',
        'k' => 'museum3d',
        't' => 'Aanya',
        'f' => 'Kabir',
        'museum3d' => ['letterBody' => 'Hi'],
    ], function (int $status, string $msg, string $code): void {
        throw new RuntimeException("{$status}:{$code}:{$msg}");
    });
} catch (RuntimeException $e) {
    $rejected = str_contains($e->getMessage(), 'invalid_museum3d_letter');
}
checkM3($rejected, 'Rejects museum3d payload with short letter');

echo "Summary: {$passed} passed, {$failed} failed\n";
if ($failed > 0) exit(1);
