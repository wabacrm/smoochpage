<?php
declare(strict_types=1);

require_once __DIR__ . '/../public/api/lib/catalog.php';
require_once __DIR__ . '/../public/api/lib/card_payload.php';
require_once __DIR__ . '/../public/api/lib/payments.php';

$passed = 0;
function beAssert(bool $cond, string $label): void {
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

// 1. Catalog defaults include girlfriend-board-exam (boardexam)
$defaults = getCanonicalTemplateCatalogDefaults();
$beTpl = null;
foreach ($defaults as $t) {
    if (($t['template_key'] ?? '') === 'boardexam') {
        $beTpl = $t;
    }
}
beAssert($beTpl !== null && $beTpl['slug'] === 'girlfriend-board-exam', 'Catalog includes girlfriend-board-exam');
beAssert($beTpl['price_inr'] === 49 && $beTpl['is_pro'] === true && $beTpl['is_active'] === true, 'Board Exam is active Pro template at 49 INR');

// 2. Valid boardexam payload sanitizes cleanly
$valid = sanitizeCardPayloadWithCallback([
    'k' => 'boardexam',
    't' => 'Aanya',
    'f' => 'Kabir',
    's' => 'b',
    'oc' => 'Romance',
    'th' => 'blush',
    'lg' => 'english',
    'boardexam' => [
        'examTitle' => 'Girlfriend Board Exam',
        'examYear' => '2026',
        'introNote' => 'Prove how well you know me!',
        'musicTrack' => 'romantic-piano',
        'stickers' => ['teddy-couple', 'strawberry-cake', 'invalid-sticker'],
        'questions' => [
            ['id' => 'q1', 'prompt' => 'Question 1?', 'options' => ['A', 'B', 'C', 'D'], 'correctIndex' => 1, 'dare' => 'Send a voice note', 'sweetNote' => 'Yay!'],
            ['id' => 'q2', 'prompt' => 'Question 2?', 'options' => ['A', 'B'], 'correctIndex' => 0, 'dare' => 'Buy me chai', 'sweetNote' => 'Nice!'],
            ['id' => 'q3', 'prompt' => 'Question 3?', 'options' => ['X', 'Y', 'Z'], 'correctIndex' => 2, 'dare' => 'Selfie time', 'sweetNote' => 'Cute!'],
        ],
        'certificateTitle' => 'Certificate of Love',
        'passMessage' => 'Passed with flying colours!',
        'hugTokenReward' => '1 Hug Token = 1 warm hug',
    ],
], $throwErr);

beAssert($valid['k'] === 'boardexam' && count($valid['boardexam']['questions']) === 3, 'Valid boardexam payload preserved 3 questions');
beAssert(count($valid['boardexam']['stickers']) === 2 && !in_array('invalid-sticker', $valid['boardexam']['stickers'], true), 'Unknown sticker stripped safely');

// 3. Rejects <3 questions or missing dare
$badCases = [
    'too_few_questions' => ['questions' => [['prompt' => 'Q1?', 'options' => ['A', 'B'], 'dare' => 'Dare 1']]],
    'missing_dare' => ['questions' => [
        ['prompt' => 'Q1?', 'options' => ['A', 'B'], 'dare' => ''],
        ['prompt' => 'Q2?', 'options' => ['A', 'B'], 'dare' => 'Dare 2'],
        ['prompt' => 'Q3?', 'options' => ['A', 'B'], 'dare' => 'Dare 3'],
    ]],
];
foreach ($badCases as $label => $bePayload) {
    $caught = false;
    try {
        sanitizeCardPayloadWithCallback(['k' => 'boardexam', 't' => 'Aanya', 'f' => 'Kabir', 's' => 'b', 'boardexam' => $bePayload], $throwErr);
    } catch (InvalidArgumentException $e) {
        $caught = true;
    }
    beAssert($caught, "Rejects invalid boardexam payload: {$label}");
}

echo "Board Exam TPL-009 backend tests: {$passed}/{$passed} passed\n";
