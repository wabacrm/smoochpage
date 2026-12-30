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
