<?php
declare(strict_types=1);

require_once dirname(__DIR__) . '/public/api/lib/catalog.php';
require_once dirname(__DIR__) . '/public/api/lib/card_payload.php';

$passed = 0;
$failed = 0;

function slAssert(bool $cond, string $label): void {
    global $passed, $failed;
    if ($cond) {
        $passed++;
    } else {
        $failed++;
        fwrite(STDERR, "FAIL: {$label}\n");
    }
}

// 1. Catalog includes Starlight Birthday Keepsake while preserving 4 free + 7 existing paid templates
$defaults = getCanonicalTemplateCatalogDefaults();
$byKey = [];
foreach ($defaults as $tpl) {
    $byKey[$tpl['template_key']] = $tpl;
}
slAssert(isset($byKey['starlight']) && $byKey['starlight']['slug'] === 'birthday-starlight-keepsake', 'catalog includes birthday-starlight-keepsake');
slAssert($byKey['starlight']['is_pro'] === true && $byKey['starlight']['price_inr'] === 99, 'starlight catalog entry is paid and admin-configurable');
foreach (['bday', 'sorry', 'thanks', 'cheer'] as $freeKey) {
    slAssert(isset($byKey[$freeKey]) && $byKey[$freeKey]['price_inr'] === 0 && $byKey[$freeKey]['is_pro'] === false, "free template {$freeKey} preserved");
}

// 2. Valid starlight payload passes sanitization
$throwErr = static function (int $status, string $msg, string $code): never {
    throw new InvalidArgumentException("{$code}: {$msg}");
};

$valid = sanitizeCardPayloadWithCallback([
    'k' => 'starlight',
    't' => 'Ananya',
    'f' => 'Aarav',
    'm' => 'Happy Birthday!',
    's' => 'b',
    'starlight' => [
        'age' => 24,
        'cake' => 'strawberry-blush',
        'balloons' => ['Wish one', 'Wish two', 'Wish three', 'Wish four', 'Wish five'],
        'photos' => [
            ['url' => '/uploads/media/0123456789abcdef/med_0123456789abcdef.webp', 'caption' => 'Sunset walk'],
        ],
        'letter' => 'Wishing you the brightest birthday filled with love and starlight forever.',
    ],
], $throwErr);
slAssert($valid['k'] === 'starlight' && $valid['starlight']['age'] === 24, 'valid starlight payload sanitized');
slAssert(count($valid['starlight']['photos']) === 1, 'valid server media photo preserved');

// 3. Rejects < 5 balloons, > 5 photos, traversal URL, and short letter
$badCases = [
    'four balloons' => ['age' => 20, 'cake' => 'vanilla-gold', 'balloons' => ['One', 'Two', 'Three', 'Four'], 'photos' => [], 'letter' => 'Long enough letter text here.'],
    'traversal url' => ['age' => 20, 'cake' => 'vanilla-gold', 'balloons' => ['One', 'Two', 'Three', 'Four', 'Five'], 'photos' => [['url' => '/uploads/../../etc/passwd', 'caption' => 'x']], 'letter' => 'Long enough letter text here.'],
    'six photos' => ['age' => 20, 'cake' => 'vanilla-gold', 'balloons' => ['One', 'Two', 'Three', 'Four', 'Five'], 'photos' => array_fill(0, 6, ['url' => '/uploads/media/0123456789abcdef/med_0123456789abcdef.webp', 'caption' => '']), 'letter' => 'Long enough letter text here.'],
    'short letter' => ['age' => 20, 'cake' => 'vanilla-gold', 'balloons' => ['One', 'Two', 'Three', 'Four', 'Five'], 'photos' => [], 'letter' => 'Hi'],
];

foreach ($badCases as $label => $slPayload) {
    $rejected = false;
    try {
        sanitizeCardPayloadWithCallback(['k' => 'starlight', 't' => 'A', 'f' => 'B', 's' => 'b', 'starlight' => $slPayload], $throwErr);
    } catch (InvalidArgumentException $e) {
        $rejected = true;
    }
    slAssert($rejected, "rejects invalid starlight payload: {$label}");
}

// 4. Media endpoint & .htaccess security checks
$mediaSrc = file_get_contents(dirname(__DIR__) . '/public/api/media.php');
$htaccessSrc = file_get_contents(dirname(__DIR__) . '/public/uploads/.htaccess');
slAssert(is_string($mediaSrc) && str_contains($mediaSrc, '$user = requireFirebaseUser($pdo);'), 'media.php requires Firebase auth');
slAssert(is_string($mediaSrc) && str_contains($mediaSrc, 'FILEINFO_MIME_TYPE'), 'media.php checks MIME via finfo');
slAssert(is_string($mediaSrc) && str_contains($mediaSrc, '5 * 1024 * 1024'), 'media.php enforces 5 MB limit');
slAssert(is_string($htaccessSrc) && str_contains($htaccessSrc, 'FilesMatch'), 'uploads/.htaccess blocks executable scripts');

echo "Starlight backend & media tests: {$passed} passed, {$failed} failed\n";
exit($failed > 0 ? 1 : 0);
