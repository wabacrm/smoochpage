<?php
declare(strict_types=1);

require_once __DIR__ . '/../public/api/lib/catalog.php';
require_once __DIR__ . '/../public/api/lib/card_payload.php';

$passed = 0;
function owAssert(bool $cond, string $label): void {
    global $passed;
    if (!$cond) {
        fwrite(STDERR, "FAIL: {$label}\n");
        exit(1);
    }
    $passed++;
}

$throwErr = static function (int $status, string $msg, string $code): void {
    throw new InvalidArgumentException("{$status}:{$code}:{$msg}");
};

$defaults = getCanonicalTemplateCatalogDefaults();
$owTpl = null;
foreach ($defaults as $t) {
    if (($t['template_key'] ?? '') === 'openwhen') {
        $owTpl = $t;
    }
}
owAssert($owTpl !== null && $owTpl['slug'] === 'open-when-letters', 'Catalog includes open-when-letters');
owAssert($owTpl['price_inr'] === 99 && $owTpl['is_pro'] === true && $owTpl['is_active'] === true, 'Open When Letters is active Pro template at 99 INR');

$valid = sanitizeCardPayloadWithCallback([
    'k' => 'openwhen',
    't' => 'Aanya',
    'f' => 'Kabir',
    's' => 'b',
    'oc' => 'Romance',
    'th' => 'parchment',
    'lg' => 'english',
    'openwhen' => [
        'theme' => 'blush',
        'introNote' => '5 sealed letters for every day.',
        'closingNote' => 'Always yours.',
        'musicTrack' => 'soft-piano',
        'letters' => [
            ['id' => 'l1', 'prompt' => 'Open when you miss me', 'body' => 'Call me anytime, day or night.'],
            ['id' => 'l2', 'prompt' => 'Open when we fight', 'body' => 'I am always on your team.'],
            ['id' => 'l3', 'prompt' => 'Open on your birthday', 'body' => 'Happy Birthday my love!', 'unlockDate' => '2027-02-14'],
        ],
    ],
], $throwErr);

owAssert($valid['k'] === 'openwhen' && $valid['openwhen']['theme'] === 'blush', 'Valid openwhen payload preserved');
owAssert(count($valid['openwhen']['letters']) === 3 && $valid['openwhen']['letters'][2]['unlockDate'] === '2027-02-14', '3 letters + unlockDate preserved');

$caughtTooFew = false;
try {
    sanitizeCardPayloadWithCallback([
        'k' => 'openwhen', 't' => 'Aanya', 'f' => 'Kabir', 's' => 'b',
        'openwhen' => ['letters' => [['prompt' => 'One', 'body' => 'Only one letter']]],
    ], $throwErr);
} catch (InvalidArgumentException $e) {
    $caughtTooFew = true;
}
owAssert($caughtTooFew, 'Rejects <3 letters');

echo "Open When TPL-012 backend tests: {$passed}/{$passed} passed\n";
