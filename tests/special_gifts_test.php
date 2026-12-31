<?php
declare(strict_types=1);
// Newer gifts share a card key with a free classic template. These checks keep the two apart.
require_once __DIR__ . '/../public/api/lib/card_payload.php';
$failed = 0;
function check(bool $ok, string $label): void { global $failed; $failed += $ok ? 0 : 1; echo ($ok ? 'PASS: ' : 'FAIL: ') . $label . "\n"; }
function photo(int $w, int $h, string $type = 'jpeg'): string {
    $im = imagecreatetruecolor($w, $h); ob_start(); ('image' . $type)($im);
    return 'data:image/' . $type . ';base64,' . base64_encode((string)ob_get_clean());
}
function clean(array $data): array {
    return sanitizeCardPayloadWithCallback($data, static function (int $s, string $m, string $code): never { throw new RuntimeException($code); });
}
function refusal(array $data): string { try { clean($data); return ''; } catch (RuntimeException $e) { return $e->getMessage(); } }

foreach (['bday' => ['birthday-island', ['kind' => 'bday']], 'sorry' => ['maan-jao-rooftop', ['kind' => 'sorry']], 'thanks' => ['thank-you-khat', ['letter' => 'Hello']], 'nystory' => ['new-year-story', ['letter' => 'Hello']]] as $k => [$slug, $gift]) {
    check(specialGiftProduct(clean(['k' => $k, 't' => 'A', 'f' => 'B', 'm' => 'Hi'])) === null, "$k: a classic card is not the paid gift");
    check(specialGiftProduct(clean(['k' => $k, 't' => 'A', 'f' => 'B', 'm' => 'Hi', $k => $gift])) === $slug, "$k: the paid gift is recognised");
}
$gift = static fn(string $p): array => ['k' => 'bday', 'bday' => ['kind' => 'bday', 'photos' => [$p]]];
check(refusal($gift(photo(720, 720))) === '' && refusal($gift(photo(300, 300, 'webp'))) === '', 'real photos are accepted');
check(refusal($gift('data:image/jpeg;base64,' . base64_encode('<script>alert(1)</script>'))) === 'invalid_gift_photo', 'a script labelled as a photo is refused');
check(refusal($gift(photo(2400, 20))) === 'invalid_gift_photo', 'oversized dimensions are refused');
check(refusal($gift('https://example.com/a.jpg')) === 'invalid_gift_photo', 'outside links are refused');
$full = str_repeat('A', 115000);
$body = json_encode(['k' => 'bday', 'bday' => ['kind' => 'bday', 'road' => true, 'photos' => array_fill(0, 8, $full), 'trip' => array_fill(0, 8, $full), 'letter' => str_repeat('ह', 600)]]);
check(strlen('{"card":' . $body . '}') < 2097152 - 100000, 'sixteen of the largest photos fit the request limit');

// The New Year story
$story = static fn(array $more): array => clean(['k' => 'nystory', 't' => 'A', 'f' => 'B', 'm' => 'Hi', 'nystory' => $more])['nystory'];
$shot = photo(600, 600);
$kept = $story(['to' => 'Meera', 'shots' => array_fill(0, 14, ['src' => $shot, 'month' => 40, 'title' => 'Cake', 'line' => 'One bite']), 'stats' => [['cups', '21<b>4']], 'quiz' => [['sleep first?', 'x']], 'extra' => 'no']);
check($kept['to'] === 'Meera' && count($kept['shots']) === 10 && $kept['shots'][0]['month'] === 11 && $kept['shots'][0]['title'] === 'Cake', 'a New Year gift keeps ten photos, each in a real month');
check(count($kept['grapes']) === 12 && count($kept['plans']) === 12 && count($kept['vows']) === 4 && !isset($kept['extra']), 'it always has every list its scenes need, and nothing else');
check(ctype_digit($kept['stats'][0][1]) && $kept['quiz'][0][1] === '0', 'its numbers and answers are plain');
check(refusal(['k' => 'nystory', 'nystory' => ['shots' => [['src' => 'https://example.com/a.jpg']]]]) === 'invalid_gift_photo', 'its photos can’t be outside links');
check(refusal(['k' => 'nystory', 'nystory' => 'x']) === 'invalid_new_year', 'it has to be a gift');
$long = static fn(int $n): string => str_repeat('ह', $n);
$body = json_encode(['k' => 'nystory', 'nystory' => ['letter' => $long(900), 'plans' => array_fill(0, 12, $long(24)), 'grapes' => array_fill(0, 12, $long(18)), 'shots' => array_fill(0, 10, ['src' => $full, 'month' => 1, 'title' => $long(40), 'line' => $long(110)])]]);
check(strlen('{"card":' . $body . '}') < 2097152 - 100000, 'ten of its largest photos fit the request limit');
preg_match('/limits=\{(.+?)\}/', (string)file_get_contents(__DIR__ . '/../src/special/newyear/model.ts'), $m);
preg_match_all('/(\w+):(\d+)/', $m[1], $m);
$max = array_map('intval', array_combine($m[1], $m[2]));
$row = static fn(string $a, string $b): array => [[$long($max[$a]), $long($max[$b])]];
$full = ['to' => $long($max['to']), 'from' => $long($max['from']), 'letter' => $long($max['letter']), 'secret' => $long($max['secret']), 'last' => $long($max['last']), 'awards' => [$long($max['award'])], 'habits' => [$long($max['habit'])], 'plans' => [$long($max['plan'])], 'coupons' => [$long($max['coupon'])], 'promises' => [$long($max['promise'])], 'grapes' => [$long($max['grape'])], 'asks' => $row('ask', 'answer'), 'questions' => $row('question', 'reply'), 'vows' => $row('vow', 'vow')];
$kept = $story($full);
$same = true;
foreach ($full as $key => $value) { $same = $same && ($kept[$key][0] ?? null) === (is_array($value) ? $value[0] : ($kept[$key][0] ?? null)) && (is_array($value) || $kept[$key] === $value); }
check($same, 'the server keeps every word the page lets you type');
exit($failed ? 1 : 0);
