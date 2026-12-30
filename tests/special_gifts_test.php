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

foreach (['bday' => ['birthday-island', ['kind' => 'bday']], 'sorry' => ['maan-jao-rooftop', ['kind' => 'sorry']], 'thanks' => ['thank-you-khat', ['letter' => 'Hello']]] as $k => [$slug, $gift]) {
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
exit($failed ? 1 : 0);
