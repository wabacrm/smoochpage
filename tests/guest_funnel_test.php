<?php
declare(strict_types=1);
require_once __DIR__.'/../public/api/lib/funnel.php';
$tests = 0;
function checkFunnel(bool $ok): void {
    global $tests;
    if (!$ok) throw new RuntimeException('Counter regression at check '.($tests+1));
    $tests++;
}
foreach ([[], ['event'=>'purchase'], ['event'=>'published','name'=>'x'], ['event'=>[]], ['event'=>'#c=123']] as $bad) {
    checkFunnel(funnelEvent($bad) === null);
}
$file = tempnam(sys_get_temp_dir(), 'sp-conversions');
try {
    file_put_contents($file, '{"2000-01-01":{"create_started":10}}');
    foreach (FUNNEL_EVENTS as $event) {
        checkFunnel(funnelEvent(['event'=>$event]) === $event);
        funnelCounts($file, $event);
    }
    funnelCounts($file, 'create_started');
    $report = funnelCounts($file);
    checkFunnel(!isset($report['2000-01-01']));
    checkFunnel($report[gmdate('Y-m-d')]['create_started'] === 2);
    checkFunnel($report[gmdate('Y-m-d')]['published'] === 1);
    checkFunnel(!isset($report[gmdate('Y-m-d')]['purchase']));
} finally {
    unlink($file);
    unlink($file.'.lock');
}
echo "$tests checks passed\n";
