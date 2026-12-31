<?php
declare(strict_types=1);

function sanitizeSpecialGift(array $raw, string $kind, callable $error): array {
    $birthday = $kind === 'bday';
    $out = ['kind'=>$kind, 'classic'=>!empty($raw['classic']), 'road'=>$birthday && !empty($raw['road'])];
    foreach (['to'=>24,'from'=>30,'relation'=>32,'letter'=>600,'wish'=>40,'banner'=>32,'puzzle'=>80,'plush'=>140,'arch'=>40,'well'=>40] as $k=>$max) {
        $out[$k] = sanitizeStringInput($raw[$k] ?? '',$max);
    }
    foreach (['pair'=>3,'layers'=>4,'icing'=>10,'flavour'=>5,'reveal'=>2] as $k=>$max) {
        $out[$k] = min($max,max($k==='layers'?1:0,(int)($raw[$k]??0)));
    }
    foreach ([0,1] as $person) {
        foreach ([10,10,10,6,7,1] as $i=>$max) {
            $out['looks'][$person][] = min($max,max(0,(int)($raw['looks'][$person][$i]??0)));
        }
    }
    $out['decor'] = array_values(array_intersect(range(0,6),array_filter((array)($raw['decor']??[]),'is_int')));
    foreach (['lines'=>90,'promises'=>80,'captions'=>80] as $key=>$max) {
        for ($i=0;$i<($key==='captions'?8:3);$i++) {
            $out[$key][] = sanitizeStringInput($raw[$key][$i]??'',$max) ?: ($key==='promises'?'I’ll listen.':'');
        }
    }
    foreach (['photos'=>$birthday?8:4,'trip'=>$out['road']?8:0] as $key=>$count) {
        $out[$key]=[];
        foreach (array_slice((array)($raw[$key]??[]),0,$count) as $image) {
            if (!isSafeGiftPhoto($image, 115000)) {
                $error(400,'Invalid gift photo','invalid_gift_photo');
            }
            $out[$key][]=$image;
        }
    }
    return $out;
}

/** The New Year story. Lengths match src/special/newyear/model.ts. */
function sanitizeNewYearStory(array $raw, callable $error): array {
    $text = static fn(mixed $value, int $max): string => sanitizeStringInput(is_scalar($value) ? (string)$value : '', $max);
    $out = [];
    foreach (['to'=>24,'from'=>24,'relation'=>20,'secret'=>60,'letter'=>900,'last'=>80] as $key=>$max) {
        $out[$key] = $text($raw[$key] ?? '', $max);
    }
    foreach (['awards'=>[3,44],'habits'=>[6,18],'plans'=>[12,24],'coupons'=>[6,26],'promises'=>[3,60],'grapes'=>[12,18]] as $key=>[$count,$max]) {
        for ($i = 0; $i < $count; $i++) {
            $out[$key][] = $text($raw[$key][$i] ?? '', $max);
        }
    }
    foreach (['stats'=>[3,44,7],'quiz'=>[5,60,1],'asks'=>[4,40,60],'questions'=>[2,60,80],'vows'=>[4,34,34]] as $key=>[$count,$first,$second]) {
        for ($i = 0; $i < $count; $i++) {
            $out[$key][] = [$text($raw[$key][$i][0] ?? '', $first), $text($raw[$key][$i][1] ?? '', $second)];
        }
    }
    foreach ($out['stats'] as &$row) { $row[1] = preg_replace('/\D/', '', $row[1]) ?: '0'; }
    unset($row);
    foreach ($out['quiz'] as &$row) { $row[1] = $row[1] === '1' ? '1' : '0'; }
    unset($row);
    $out['shots'] = [];
    foreach (array_slice(array_values((array)($raw['shots'] ?? [])), 0, 10) as $shot) {
        if (!is_array($shot) || !isSafeGiftPhoto($shot['src'] ?? null, 115000)) {
            $error(400, 'Invalid gift photo', 'invalid_gift_photo');
        }
        $out['shots'][] = ['src'=>$shot['src'], 'month'=>min(11, max(0, (int)($shot['month'] ?? 0))), 'title'=>$text($shot['title'] ?? '', 40), 'line'=>$text($shot['line'] ?? '', 110)];
    }
    return $out;
}
