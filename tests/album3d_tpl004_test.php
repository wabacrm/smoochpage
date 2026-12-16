<?php
declare(strict_types=1);

require_once __DIR__ . '/../public/api/lib/catalog.php';
require_once __DIR__ . '/../public/api/lib/card_payload.php';

$passed = 0;
$failed = 0;
function checkA3(bool $cond, string $label): void {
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
    if (($row['template_key'] ?? '') === 'album3d') {
        $rowMatch = $row;
        break;
    }
}
checkA3(is_array($rowMatch) && ($rowMatch['slug'] ?? '') === '3d-photo-album' && ($rowMatch['price_inr'] ?? 0) === 99, 'Catalog defaults contain album3d (3d-photo-album) at INR 99');

$validPayload = sanitizeCardPayloadWithCallback([
    'v' => 1,
    'i' => 'a3d_test_01',
    'k' => 'album3d',
    'l' => 'english',
    's' => 'partner',
    'th' => 'parchment',
    't' => 'Aanya',
    'f' => 'Kabir',
    'm' => 'Every chapter with you is a keepsake.',
    'album3d' => [
        'theme' => 'velvet',
        'albumTitle' => 'Our Story in Pages',
        'chapters' => [['id' => 'c1', 'title' => 'First Day', 'dateLabel' => 'Chapter 01', 'note' => 'Unforgettable.']],
        'letterBody' => 'Every chapter with you is a keepsake.',
        'musicTrack' => 'slow-bloom',
    ],
], function (int $status, string $msg, string $code): void {
    throw new RuntimeException("{$status}:{$code}:{$msg}");
});

checkA3(
    $validPayload['k'] === 'album3d'
    && ($validPayload['album3d']['theme'] ?? '') === 'velvet'
    && count($validPayload['album3d']['chapters'] ?? []) === 1,
    'sanitizeCardPayloadWithCallback accepts valid album3d payload'
);

$rejected = false;
try {
    sanitizeCardPayloadWithCallback([
        'v' => 1,
        'i' => 'a3d_bad_01',
        'k' => 'album3d',
        't' => 'Aanya',
        'f' => 'Kabir',
        'album3d' => ['letterBody' => 'Hi'],
    ], function (int $status, string $msg, string $code): void {
        throw new RuntimeException("{$status}:{$code}:{$msg}");
    });
} catch (RuntimeException $e) {
    $rejected = str_contains($e->getMessage(), 'invalid_album3d_letter');
}
checkA3($rejected, 'Rejects album3d payload with short letter');

echo "Summary: {$passed} passed, {$failed} failed\n";
if ($failed > 0) exit(1);
