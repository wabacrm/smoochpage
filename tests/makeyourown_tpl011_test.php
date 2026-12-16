<?php
declare(strict_types=1);

require_once __DIR__ . '/../public/api/lib/catalog.php';
require_once __DIR__ . '/../public/api/lib/card_payload.php';

$passed = 0;
$total = 0;

function checkMyo(bool $cond, string $label): void {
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
$myo = null;
foreach ($defaults as $row) {
    if (($row['template_key'] ?? '') === 'makeyourown') {
        $myo = $row;
        break;
    }
}
checkMyo(is_array($myo) && $myo['slug'] === 'make-your-own' && (int)$myo['price_inr'] === 99 && !empty($myo['is_pro']), 'make-your-own registered as ₹99 Pro template');

$validPayload = sanitizeCardPayloadWithCallback([
    'k' => 'makeyourown',
    't' => 'Aanya',
    'f' => 'Kabir',
    's' => 'b',
    'oc' => 'Custom',
    'th' => 'blush',
    'lg' => 'english',
    'makeyourown' => [
        'theme' => 'blush',
        'coverPrompt' => 'Ready?',
        'pages' => [
            ['id' => 'p_1', 'kind' => 'note', 'sticker' => '💌', 'title' => 'Page 1', 'body' => 'Hello Aanya!'],
            ['id' => 'p_2', 'kind' => 'scratch', 'sticker' => '✨', 'title' => 'Page 2', 'body' => 'Ice cream date!'],
        ],
        'musicTrack' => 'soft-piano',
    ],
], $throwErr);

checkMyo(
    $validPayload['k'] === 'makeyourown'
    && ($validPayload['makeyourown']['theme'] ?? '') === 'blush'
    && count($validPayload['makeyourown']['pages'] ?? []) === 2,
    'sanitizeCardPayloadWithCallback accepts valid makeyourown payload'
);

$rejectedPages = false;
try {
    sanitizeCardPayloadWithCallback([
        'k' => 'makeyourown',
        't' => 'Aanya',
        'f' => 'Kabir',
        's' => 'b',
        'makeyourown' => [
            'pages' => [['id' => 'p_1', 'title' => 'Only 1', 'body' => 'Short']],
        ],
    ], $throwErr);
} catch (InvalidArgumentException $e) {
    $rejectedPages = str_contains($e->getMessage(), 'invalid_makeyourown_pages');
}
checkMyo($rejectedPages, 'Rejects makeyourown payload with fewer than 2 pages');

echo "Make Your Own TPL-011 backend tests: $passed/$total passed\n";
if ($passed !== $total) {
    exit(1);
}
