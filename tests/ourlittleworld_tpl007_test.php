<?php
declare(strict_types=1);

require_once __DIR__ . '/../public/api/lib/catalog.php';
require_once __DIR__ . '/../public/api/lib/card_payload.php';

$passed = 0;
$total = 0;

function checkOlw(bool $cond, string $label): void {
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
$olw = null;
foreach ($defaults as $row) {
    if (($row['template_key'] ?? '') === 'ourlittleworld') {
        $olw = $row;
        break;
    }
}
checkOlw(is_array($olw) && $olw['slug'] === 'our-little-world' && (int)$olw['price_inr'] === 99 && !empty($olw['is_pro']), 'our-little-world registered as ₹99 Pro template');

$validPayload = sanitizeCardPayloadWithCallback([
    'k' => 'ourlittleworld',
    't' => 'Meera',
    'f' => 'Aarav',
    's' => 'b',
    'oc' => 'Love',
    'th' => 'blush',
    'lg' => 'english',
    'ourlittleworld' => [
        'theme' => 'ocean',
        'openingLine' => 'Come in?',
        'moments' => [
            ['id' => 'om_1', 'date' => '09 nov', 'caption' => 'Us', 'photoUrl' => '/uploads/media/0123456789abcdef/med_0123456789abcdef.webp'],
        ],
        'chats' => [
            ['who' => 'you', 'text' => 'Home safe?'],
            ['who' => 'me', 'text' => 'Yes!'],
        ],
        'cassetteTitle' => 'Side A',
        'cassetteNote' => 'Play close',
        'secretNote' => 'Only for you!',
        'afterHoursNote' => '2 AM thoughts!',
        'musicTrack' => 'warm-lofi',
    ],
], $throwErr);

checkOlw(
    $validPayload['k'] === 'ourlittleworld'
    && ($validPayload['ourlittleworld']['theme'] ?? '') === 'ocean'
    && count($validPayload['ourlittleworld']['chats'] ?? []) === 2,
    'sanitizeCardPayloadWithCallback accepts valid ourlittleworld payload'
);

$rejectedChats = false;
try {
    sanitizeCardPayloadWithCallback([
        'k' => 'ourlittleworld',
        't' => 'Meera',
        'f' => 'Aarav',
        's' => 'b',
        'ourlittleworld' => [
            'chats' => [['who' => 'you', 'text' => 'Only 1']],
            'secretNote' => 'Valid secret',
            'afterHoursNote' => 'Valid after hours',
        ],
    ], $throwErr);
} catch (InvalidArgumentException $e) {
    $rejectedChats = str_contains($e->getMessage(), 'invalid_olw_chats');
}
checkOlw($rejectedChats, 'Rejects ourlittleworld payload with fewer than 2 chat lines');

echo "Our Little World TPL-007 backend tests: $passed/$total passed\n";
if ($passed !== $total) {
    exit(1);
}
