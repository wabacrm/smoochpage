<?php
declare(strict_types=1);

/**
 * Template Package Platform tests: importer security, manifest validation, lifecycle, payloads, runtime refs.
 *
 *   php tests/template_package_platform_test.php [path/to/real-package.zip]
 *
 * A synthetic package is generated from tests/fixtures/template-package (the real 1.0.0 manifest, journey tests
 * and listing copy) with generated media of the declared dimensions, so the suite runs without large binaries.
 * When a real package ZIP is passed (or TPL_REAL_ZIP is set), it is imported as the acceptance fixture as well.
 */

putenv('TEMPLATE_SIGNING_SECRET=' . str_repeat('t', 40));
require_once dirname(__DIR__) . '/public/api/lib/config.php';
require_once dirname(__DIR__) . '/public/api/lib/template_packages.php';
require_once dirname(__DIR__) . '/public/api/lib/audit.php';

$passed = 0;
$failed = 0;
function check(bool $cond, string $label): void {
    global $passed, $failed;
    if ($cond) { $passed++; } else { $failed++; fwrite(STDERR, "FAIL: {$label}\n"); }
}

$work = sys_get_temp_dir() . '/tpl-test-' . bin2hex(random_bytes(4));
mkdir($work, 0700, true);
$storage = $work . '/store';
mkdir($storage, 0700, true);
register_shutdown_function(static function () use ($work) { tplRemoveTree($work); });

function testDb(): PDO {
    $pdo = new PDO('sqlite::memory:');
    $pdo->setAttribute(PDO::ATTR_ERRMODE, PDO::ERRMODE_EXCEPTION);
    $pdo->setAttribute(PDO::ATTR_DEFAULT_FETCH_MODE, PDO::FETCH_ASSOC);
    $pdo->exec('CREATE TABLE templates (
        slug TEXT PRIMARY KEY, template_key TEXT NOT NULL, title TEXT NOT NULL, category TEXT NOT NULL DEFAULT "romance",
        category_label TEXT NOT NULL DEFAULT "", tagline TEXT NOT NULL DEFAULT "", price_inr INTEGER NOT NULL DEFAULT 49,
        mrp_inr INTEGER NOT NULL DEFAULT 0, discount_pct INTEGER NOT NULL DEFAULT 0, badge TEXT NULL,
        coming_soon INTEGER NOT NULL DEFAULT 0, is_pro INTEGER NOT NULL DEFAULT 1, is_active INTEGER NOT NULL DEFAULT 1,
        sort_order INTEGER NOT NULL DEFAULT 0, created_at INTEGER NOT NULL, updated_at INTEGER NOT NULL)');
    $pdo->exec('CREATE TABLE admin_audit_logs (id TEXT PRIMARY KEY, admin_user_id TEXT, action TEXT, target_type TEXT, target_id TEXT, details_json TEXT, ip_address TEXT, created_at INTEGER)');
    $pdo->exec("INSERT INTO templates (slug, template_key, title, price_inr, mrp_inr, created_at, updated_at) VALUES ('starlight-surprise', 'starlight', 'Starlight', 99, 199, 1, 1)");
    tplEnsureTables($pdo);
    return $pdo;
}

/* ---------- read-only paths never create tables (production safety) ---------- */
(static function (): void {
    $fresh = new PDO('sqlite::memory:');
    $fresh->setAttribute(PDO::ATTR_ERRMODE, PDO::ERRMODE_EXCEPTION);
    $fresh->setAttribute(PDO::ATTR_DEFAULT_FETCH_MODE, PDO::FETCH_ASSOC);
    check(tplGetPackage($fresh, 'tpk_0000000000000000') === null, 'runtime lookup without tables returns nothing');
    check(tplResolveRuntimeRef($fresh, 'tpk_0000000000000000') === null, 'runtime ref without tables returns nothing');
    check(tplActivePackageForTemplate($fresh, 'anything') === null, 'active lookup without tables returns nothing');
    check(tplActiveListingsBySlug($fresh) === [] && tplListPackages($fresh) === [] && tplListEvents($fresh) === [], 'listings without tables are empty');
    check(tplCardFromRequest($fresh, ['k' => 'unknownkey'], 'u1') === null, 'card lookup without tables is a no-op');
    check(tplCleanupMedia($fresh, sys_get_temp_dir())['removed'] === 0, 'cleanup without tables is a no-op');
    $tables = $fresh->query("SELECT COUNT(*) FROM sqlite_master WHERE type = 'table'")->fetchColumn();
    check((int)$tables === 0, 'no table was created by read-only calls');
})();

/* ---------- synthetic package builder ---------- */

function webpOf(int $w, int $h): string {
    $img = imagecreatetruecolor($w, $h);
    imagefill($img, 0, 0, imagecolorallocate($img, 40, 20, 60));
    ob_start(); imagewebp($img, null, 30); $b = (string)ob_get_clean(); imagedestroy($img);
    return $b;
}
function pngOf(int $w, int $h): string {
    $img = imagecreatetruecolor($w, $h);
    ob_start(); imagepng($img); $b = (string)ob_get_clean(); imagedestroy($img);
    return $b;
}
function box(string $type, string $payload): string { return pack('N', 8 + strlen($payload)) . $type . $payload; }
function mp4Of(float $seconds): string {
    $mvhd = "\x00\x00\x00\x00" . pack('N', 0) . pack('N', 0) . pack('N', 1000) . pack('N', (int)round($seconds * 1000)) . str_repeat("\x00", 80);
    return box('ftyp', 'isom' . pack('N', 512) . 'isomiso2mp41') . box('moov', box('mvhd', $mvhd)) . box('mdat', str_repeat("\x00", 64));
}
function mp3Of(): string { return 'ID3' . "\x04\x00\x00\x00\x00\x00\x00" . str_repeat("\xFF\xFB\x90\x00", 32); }

/** @return array<string,string> path => bytes */
function syntheticPackage(?callable $mutateManifest = null): array {
    $fx = dirname(__DIR__) . '/tests/fixtures/template-package';
    $m = json_decode((string)file_get_contents($fx . '/manifest.json'), true);
    if ($mutateManifest) $m = $mutateManifest($m);
    $files = [];
    $files['dist/index.html'] = '<!doctype html><html><head><meta charset="utf-8"><link rel="icon" href="data:,"><script type="module" crossorigin src="./assets/index-test.js"></script><link rel="stylesheet" href="./assets/index-test.css"></head><body><div id="root"></div></body></html>';
    // Minimal stand-in for a 3.0 builder: references the host bridge messages the importer requires.
    $files['dist/assets/index-test.js'] = 'const t=["draft","draft-saved","publish-request","media-upload-request"];console.log(t);';
    $files['dist/demo/photos/sample.webp'] = webpOf(64, 64);
    $files['dist/assets/index-test.css'] = 'body{margin:0}';
    $files['dist/demo/demo-payload.json'] = (string)file_get_contents($fx . '/preview/demo-payload.json');
    $sf = $m['storefront'];
    $files[$sf['thumbnail']['path']] = webpOf((int)$sf['thumbnail']['width'], (int)$sf['thumbnail']['height']);
    foreach ($sf['gallery'] as $g) $files[$g['path']] = webpOf((int)$g['width'], (int)$g['height']);
    $files[$sf['demoVideo']['path']] = mp4Of((float)$sf['demoVideo']['durationSeconds']);
    $files[$sf['demoVideo']['poster']] = webpOf(360, 640);
    $files['listing/product-content.json'] = (string)file_get_contents($fx . '/listing/product-content.json');
    foreach (['demoPayload', 'capturePlan', 'journeyTests'] as $k) $files[$m['preview'][$k]] = (string)file_get_contents($fx . '/' . $m['preview'][$k]);
    foreach ($m['preview']['qaEvidence'] as $q) $files[$q] = tplExt($q) === 'png' ? pngOf(8, 8) : '{"ok":true}';
    foreach (array_merge($m['audio']['musicTracks'], $m['audio']['soundEffects']) as $t) $files[$t['path']] = mp3Of();
    $files['PACKAGE-REPORT.md'] = "# Test package\n";
    $files['manifest.json'] = (string)json_encode($m, JSON_PRETTY_PRINT | JSON_UNESCAPED_SLASHES);
    return $files;
}

function withChecksums(array $files): array {
    unset($files['checksums.sha256']);
    ksort($files);
    $lines = [];
    foreach ($files as $p => $b) $lines[] = hash('sha256', $b) . '  ' . $p;
    $files['checksums.sha256'] = implode("\n", $lines) . "\n";
    return $files;
}

/** @param array<string,string> $files  @param array<string,int> $unixModes path => mode */
function writeZip(string $path, array $files, array $unixModes = []): string {
    @unlink($path);
    $zip = new ZipArchive();
    $zip->open($path, ZipArchive::CREATE | ZipArchive::OVERWRITE);
    foreach ($files as $p => $b) {
        $zip->addFromString($p, $b);
        if (isset($unixModes[$p])) $zip->setExternalAttributesName($p, ZipArchive::OPSYS_UNIX, $unixModes[$p] << 16);
    }
    $zip->close();
    return $path;
}

function zipFor(string $name, array $files, array $modes = [], bool $sums = true): string {
    global $work;
    return writeZip($work . '/' . $name . '.zip', $sums ? withChecksums($files) : $files, $modes);
}

function inspectErrors(string $zip): array { return tplInspectZip($zip)['errors']; }
function hasError(array $errors, string $needle): bool {
    foreach ($errors as $e) if (stripos($e, $needle) !== false) return true;
    return false;
}

/* ---------- 1. a valid synthetic package passes every gate ---------- */
$base = syntheticPackage();
$okZip = zipFor('valid', $base);
$r = tplInspectZip($okZip);
check($r['ok'] === true, 'valid synthetic package passes: ' . implode(' | ', array_slice($r['errors'], 0, 3)));
check(count(array_filter($r['checks'], static fn($c) => $c !== 'PASS')) === 0, 'all inspection gates PASS');

/* ---------- 2. malicious / malformed archives ---------- */
$malicious = [
    'traversal' => [['../evil.js' => 'x'], 'traversal'],
    'traversal_nested' => [['dist/../../etc/passwd' => 'x'], 'traversal'],
    'absolute' => [['/etc/cron.d/x' => 'x'], 'absolute'],
    'backslash' => [['dist\\..\\x.js' => 'x'], 'forbidden character'],
    'hidden' => [['dist/.htaccess' => 'x'], 'hidden'],
    'php_file' => [['dist/shell.php' => '<?php echo 1;'], 'not allowed'],
    'phtml' => [['media/x.phtml' => 'x'], 'not allowed'],
    'phar' => [['dist/x.phar' => 'x'], 'not allowed'],
    'exe' => [['media/tool.exe' => 'MZ'], 'not allowed'],
    'sh' => [['dist/run.sh' => '#!/bin/sh'], 'not allowed'],
    'wasm' => [['dist/x.wasm' => "\0asm"], 'not allowed'],
    'unknown_ext' => [['dist/x.bin' => 'x'], 'not allowed'],
    'js_in_media' => [['media/audio/evil.js' => 'alert(1)'], 'only live in dist'],
    'html_in_listing' => [['listing/x.html' => '<b>'], 'only live in dist'],
    'svg_in_media' => [['media/x.svg' => '<svg/>'], 'only live in dist'],
    'top_level_file' => [['install.txt' => 'x'], 'top-level file'],
    'top_level_dir' => [['server/a.json' => '{}'], 'top-level folder'],
    'php_tag_in_js' => [['dist/assets/x.js' => 'var a="<?php system($_GET[1]); ?>"'], 'PHP open tag'],
    'php_short_tag_css' => [['dist/assets/y.css' => '<?= 1 ?>'], 'PHP open tag'],
    'fake_png' => [['media/fake.png' => '<?php phpinfo();'], 'does not match'],
    'fake_mp3' => [['media/audio/fake.mp3' => 'hello'], 'does not match'],
    'external_script' => [['dist/index.html' => '<script src="https://evil.example/x.js"></script>'], 'external host'],
    'protocol_relative' => [['dist/index.html' => '<img src="//evil.example/p.png">'], 'external host'],
    'base_tag' => [['dist/index.html' => '<base href="https://evil.example/">'], 'base'],
    'meta_refresh' => [['dist/index.html' => '<meta http-equiv="refresh" content="0;url=https://x">'], 'meta refresh'],
    'css_import' => [['dist/assets/index-test.css' => '@import url(https://evil.example/a.css);'], 'external host'],
    'non_utf8' => [['dist/assets/z.js' => "\xff\xfe\x00bad"], 'UTF-8'],
    // Regression (production incident 2026-12-16): a builder that keeps photos as local blob: previews and
    // never uploads or autosaves through the host must not pass import.
    'legacy_builder_no_host_bridge' => [['dist/assets/index-test.js' => 'parent.postMessage({type:"publish-request"},"*");URL.createObjectURL(f);'], 'Host bridge'],
];
foreach ($malicious as $label => [$extra, $needle]) {
    $files = $base;
    foreach ($extra as $p => $b) $files[$p] = $b;
    $errs = inspectErrors(zipFor('mal_' . $label, $files));
    check(hasError($errs, $needle), "rejects {$label} (expected '{$needle}', got: " . ($errs[0] ?? 'none') . ')');
}

// Symlink entry
$files = $base; $files['dist/link'] = '/etc/passwd';
check(hasError(inspectErrors(zipFor('symlink', $files, ['dist/link' => 0120777])), 'Symbolic link'), 'rejects symlink entries');
// Duplicate (case-insensitive) paths
$files = $base; $files['dist/Index.html'] = '<p>';
check(hasError(inspectErrors(zipFor('dupe', $files)), 'Duplicate'), 'rejects case-insensitive duplicate paths');
// Not a zip / empty
file_put_contents($work . '/notzip.zip', 'hello world');
check(hasError(inspectErrors($work . '/notzip.zip'), 'not a ZIP'), 'rejects non-ZIP upload');
file_put_contents($work . '/empty.zip', '');
check(hasError(inspectErrors($work . '/empty.zip'), 'empty'), 'rejects empty upload');
// Encrypted entry
$encPath = $work . '/enc.zip';
$zip = new ZipArchive(); $zip->open($encPath, ZipArchive::CREATE | ZipArchive::OVERWRITE);
foreach (withChecksums($base) as $p => $b) $zip->addFromString($p, $b);
$zip->setEncryptionName('dist/index.html', ZipArchive::EM_AES_256, 'pw'); $zip->close();
check(hasError(inspectErrors($encPath), 'Encrypted'), 'rejects encrypted entries');
// ZIP bomb (high ratio) and per-limit overrides
$files = $base; $files['media/bomb.json'] = str_repeat('0', 6 * 1024 * 1024);
check(hasError(inspectErrors(zipFor('bomb', $files)), 'compression ratio'), 'rejects high-compression-ratio entries (zip bomb)');
$tight = TPL_LIMITS; $tight['max_expanded_bytes'] = 20000;
check(hasError(tplInspectZip($okZip, $tight)['errors'], 'Expanded size'), 'enforces expanded-size limit');
$tight = TPL_LIMITS; $tight['max_files'] = 10;
check(hasError(tplInspectZip($okZip, $tight)['errors'], 'entries'), 'enforces file-count limit');
$tight = TPL_LIMITS; $tight['max_zip_bytes'] = 1000;
check(hasError(tplInspectZip($okZip, $tight)['errors'], 'upload limit'), 'enforces archive-size limit');
$tight = TPL_LIMITS; $tight['max_file_bytes'] = 1000;
check(hasError(tplInspectZip($okZip, $tight)['errors'], 'per-file'), 'enforces per-file size limit');

/* ---------- 3. checksums ---------- */
$files = withChecksums($base); $files['dist/assets/index-test.js'] = 'console.log("tampered")';
check(hasError(inspectErrors(writeZip($work . '/badsum.zip', $files)), 'Checksum mismatch'), 'rejects checksum mismatch');
$files = withChecksums($base); unset($files['checksums.sha256']);
check(hasError(inspectErrors(writeZip($work . '/nosum.zip', $files)), 'checksums.sha256 is missing'), 'rejects missing checksums');
$files = withChecksums($base); $files['dist/extra.json'] = '{}';
check(hasError(inspectErrors(writeZip($work . '/unlisted.zip', $files)), 'not listed'), 'rejects files not covered by checksums');

/* ---------- 4. manifest ---------- */
$bad = static fn(callable $mut, string $name) => inspectErrors(zipFor($name, syntheticPackage($mut)));
check(hasError($bad(static function ($m) { unset($m['template']); return $m; }, 'm_missing'), 'Manifest schema'), 'rejects manifest missing required sections');
check(hasError($bad(static function ($m) { $m['template']['price'] = 1; return $m; }, 'm_price'), 'Manifest'), 'rejects package-defined price');
check(hasError($bad(static function ($m) { $m['storefront']['mrp_inr'] = 999; return $m; }, 'm_mrp'), 'Manifest'), 'rejects package-defined MRP');
check(hasError($bad(static function ($m) { $m['runtime']['sdkProtocol'] = '2.0'; return $m; }, 'm_proto'), 'Manifest'), 'rejects unsupported protocol');
check(hasError($bad(static function ($m) { $m['entrypoint'] = 'dist/missing.html'; return $m; }, 'm_entry'), 'Entrypoint'), 'rejects missing entrypoint');
check(hasError($bad(static function ($m) { $m['template']['id'] = 'admin'; $m['template']['slug'] = 'admin'; return $m; }, 'm_reserved'), 'reserved'), 'rejects reserved template id');
check(hasError($bad(static function ($m) { $m['template']['id'] = 'starlight'; $m['template']['slug'] = 'starlight'; return $m; }, 'm_builtin'), 'built-in'), 'rejects built-in template takeover');
$files = $base; unset($files['listing/gallery/01-opening.webp']);
check(hasError(inspectErrors(zipFor('m_asset', $files)), 'missing'), 'rejects missing referenced asset');
$files = $base; $files['listing/thumbnail.webp'] = webpOf(1400, 900);
check(hasError(inspectErrors(zipFor('m_dims', $files)), 'declares'), 'rejects wrong thumbnail dimensions');
$files = $base; $files['listing/demo.mp4'] = mp4Of(12.0);
check(hasError(inspectErrors(zipFor('m_dur', $files)), 'Demo video is'), 'rejects demo duration mismatch');
$files = $base; $files['listing/demo.mp4'] = box('ftyp', 'isom') . box('mdat', 'x');
check(hasError(inspectErrors(zipFor('m_mp4', $files)), 'readable MP4'), 'rejects MP4 without moov');
$files = $base; unset($files['media/audio/sfx/wish-chime.mp3']);
check(hasError(inspectErrors(zipFor('m_audio', $files)), 'Audio'), 'rejects missing SFX file');
check(hasError($bad(static function ($m) { $m['audio']['unlockPolicy'] = 'autoplay'; return $m; }, 'm_autoplay'), ''), 'rejects autoplay audio policy');
check(hasError($bad(static function ($m) {
    $m['journey']['builder']['screens'][0]['next'][0]['to'] = 'nowhere'; return $m;
}, 'm_graph'), 'Journey'), 'rejects journey edge to missing screen');
check(hasError($bad(static function ($m) {
    $m['journey']['builder']['screens'][0]['fieldNames'][] = 'ghostField'; return $m;
}, 'm_field'), 'unknown field'), 'rejects journey referencing unknown field');
$files = $base;
$jt = json_decode($files['preview/journey-tests.json'], true);
$jt['cases'] = [$jt['cases'][0]];
$files['preview/journey-tests.json'] = (string)json_encode($jt);
check(hasError(inspectErrors(zipFor('m_cover', $files)), 'not covered'), 'rejects incomplete journey-test coverage');
$jt = json_decode($base['preview/journey-tests.json'], true);
$jt['cases'][0]['expectedRecipientPath'] = ['gift', 'finale'];
$files = $base; $files['preview/journey-tests.json'] = (string)json_encode($jt);
check(hasError(inspectErrors(zipFor('m_path', $files)), 'differs from expected'), 'rejects journey test with wrong expected path');

/* ---------- 5. journey semantics ---------- */
$m = json_decode($base['manifest.json'], true);
$jtCases = json_decode($base['preview/journey-tests.json'], true)['cases'];
$walks = 0;
foreach ($jtCases as $case) {
    $rp = tplWalkGraph($m['journey']['recipient']['scenes'], $m['journey']['recipient']['startSceneId'], $case['payload']);
    if ($rp === $case['expectedRecipientPath']) $walks++;
}
check($walks === count($jtCases) && count($jtCases) >= 4, 'graph walker reproduces every declared recipient path');
$scenes = array_column($m['journey']['recipient']['scenes'], 'id');
check(count($scenes) === 8, 'recipient journey declares 8 scenes');
$noPhotos = tplWalkGraph($m['journey']['recipient']['scenes'], $m['journey']['recipient']['startSceneId'], ['surpriseStart' => 'gift', 'addPhotos' => 'no']);
check(!in_array('memories', $noPhotos, true) && !in_array('darkroom', $noPhotos, true), 'darkroom and memories scenes are conditionally omitted');

/* ---------- 6. import lifecycle ---------- */
$pdo = testDb();
$admin = 'admin_1';
$imp = tplImportPackageZip($pdo, $okZip, $admin, $storage);
check($imp['ok'] && $imp['status'] === 'validated', 'valid package imports into a draft (validated) state');
$pkgA = tplGetPackage($pdo, (string)$imp['package_id']);
check($pkgA !== null && is_dir($storage . '/packages/' . $pkgA['storage_key']), 'files stored in private package storage');
check(!is_dir($storage . '/staging/' . $imp['package_id']), 'staging folder removed after import');
$tpl = $pdo->query("SELECT * FROM templates WHERE slug = 'lights-on-birthday'")->fetch();
check($tpl && (int)$tpl['is_active'] === 0 && (int)$tpl['price_inr'] === 0, 'catalogue row created inactive and unpriced (never auto-enabled)');
check(tplActivePackageForTemplate($pdo, 'lights-on-birthday') === null, 'no package is active after import');

$dup = tplImportPackageZip($pdo, $okZip, $admin, $storage);
check($dup['ok'] && !empty($dup['duplicate']) && $dup['package_id'] === $imp['package_id'], 're-upload of identical ZIP is idempotent');
$changed = $base; $changed['PACKAGE-REPORT.md'] = "# changed\n";
$conf = tplImportPackageZip($pdo, zipFor('same_version_diff', $changed), $admin, $storage);
check(!$conf['ok'] && $conf['code'] === 'version_conflict', 'same version with different contents is rejected');

$mal = tplImportPackageZip($pdo, $work . '/mal_traversal.zip', $admin, $storage);
check(!$mal['ok'] && $mal['status'] === 'rejected', 'malicious ZIP import is recorded as rejected');
check(!is_dir($storage . '/staging') || count(array_diff(scandir($storage . '/staging'), ['.', '..'])) === 0, 'rejected import leaves no staged files');

// Lifecycle gates
$threw = static function (callable $fn): bool { try { $fn(); return false; } catch (Throwable $e) { return true; } };
check($threw(static fn() => tplActivatePackage($pdo, $pkgA['id'], $admin)), 'cannot activate before approval');
tplApprovePackage($pdo, $pkgA['id'], $admin);
check($threw(static fn() => tplActivatePackage($pdo, $pkgA['id'], $admin)), 'cannot activate before admin pricing');
check($threw(static fn() => tplSetPricing($pdo, 'lights-on-birthday', 99, 50, $admin)), 'MRP below price is rejected');
check($threw(static fn() => tplSetPricing($pdo, 'starlight-surprise', 1, 2, $admin)), 'pricing tool cannot touch non-package templates');
tplSetPricing($pdo, 'lights-on-birthday', 99, 199, $admin);
tplActivatePackage($pdo, $pkgA['id'], $admin);
$tpl = $pdo->query("SELECT * FROM templates WHERE slug = 'lights-on-birthday'")->fetch();
check((int)$tpl['is_active'] === 1 && (int)$tpl['price_inr'] === 99 && (int)$tpl['mrp_inr'] === 199 && (int)$tpl['discount_pct'] === 50, 'activation publishes with admin price/MRP');
$star = $pdo->query("SELECT * FROM templates WHERE slug = 'starlight-surprise'")->fetch();
check((int)$star['price_inr'] === 99 && (int)$star['is_active'] === 1, 'existing templates untouched');

// Upgrade path: failed upgrade leaves the active version untouched
$v101bad = syntheticPackage(static function ($m) { $m['template']['version'] = '1.0.1'; $m['entrypoint'] = 'dist/missing.html'; return $m; });
$failUp = tplImportPackageZip($pdo, zipFor('up_bad', $v101bad), $admin, $storage);
$active = tplActivePackageForTemplate($pdo, 'lights-on-birthday');
check(!$failUp['ok'] && $active && $active['id'] === $pkgA['id'], 'failed upgrade leaves the published version active');
$down = syntheticPackage(static function ($m) { $m['template']['version'] = '0.9.0'; return $m; });
$downR = tplImportPackageZip($pdo, zipFor('down', $down), $admin, $storage);
check(!$downR['ok'] && $downR['code'] === 'version_not_newer', 'downgrade import is rejected');
$v101 = syntheticPackage(static function ($m) { $m['template']['version'] = '1.0.1'; return $m; });
$upR = tplImportPackageZip($pdo, zipFor('up_ok', $v101), $admin, $storage);
check($upR['ok'] && tplActivePackageForTemplate($pdo, 'lights-on-birthday')['id'] === $pkgA['id'], 'new version imports as draft without replacing the live version');
tplApprovePackage($pdo, $upR['package_id'], $admin);
tplActivatePackage($pdo, $upR['package_id'], $admin);
check(tplGetPackage($pdo, $pkgA['id'])['status'] === 'retired' && tplActivePackageForTemplate($pdo, 'lights-on-birthday')['id'] === $upR['package_id'], 'activation retires the previous version (still served for old cards)');
tplActivatePackage($pdo, $pkgA['id'], $admin); // rollback
check(tplActivePackageForTemplate($pdo, 'lights-on-birthday')['id'] === $pkgA['id'], 'rollback re-activates the earlier version');
$events = array_column(tplListEvents($pdo, 'lights-on-birthday'), 'action');
check(in_array('rolled_back', $events, true) && in_array('import_rejected', $events, true) && in_array('pricing_set', $events, true), 'audit trail records import, pricing, activation, rollback');
check((int)$pdo->query("SELECT COUNT(*) FROM admin_audit_logs WHERE action LIKE 'template_package_%'")->fetchColumn() > 5, 'admin audit log receives package actions');

// Template-ID conflict
$other = syntheticPackage(static function ($m) { $m['template']['id'] = 'other-birthday'; return $m; });
$otherR = tplImportPackageZip($pdo, zipFor('other', $other), $admin, $storage);
check(!$otherR['ok'] && $otherR['code'] === 'template_conflict', 'slug owned by another template id is rejected');

/* ---------- 7. runtime references ---------- */
$pub = tplResolveRuntimeRef($pdo, $pkgA['id']);
check($pub !== null, 'active package is publicly servable');
$retiredRef = tplResolveRuntimeRef($pdo, (string)$upR['package_id']);
check($retiredRef !== null, 'retired version remains servable for existing cards');
$token = tplMakePreviewToken((string)$upR['package_id']);
check(tplVerifyPreviewToken($token) === $upR['package_id'], 'preview token verifies');
$parts = explode('.', $token);
check(tplVerifyPreviewToken($parts[0] . '.' . strrev($parts[1])) === null, 'tampered preview token signature rejected');
$forged = tplB64Url((string)json_encode(['p' => $pkgA['id'], 'e' => time() + 999])) . '.' . $parts[1];
check(tplVerifyPreviewToken($forged) === null, 'forged preview token body rejected');
check(tplVerifyPreviewToken(tplB64Url((string)json_encode(['p' => 'tpk_0000000000000000', 'e' => time() - 5])) . '.x') === null, 'expired/unsigned preview token rejected');
check(tplResolveRuntimeRef($pdo, 'tpk_ffffffffffffffff') === null, 'unknown package ref rejected');
check(tplResolveRuntimeRef($pdo, '../../etc') === null, 'malformed package ref rejected');
check(tplStoredFilePath($pkgA, 'dist/index.html', $storage) !== null, 'listed package file resolves');
check(tplStoredFilePath($pkgA, '../manifest.json', $storage) === null, 'runtime path traversal rejected');
check(tplStoredFilePath($pkgA, 'dist/not-in-index.js', $storage) === null, 'unlisted file not served');
@symlink('/etc/hosts', $storage . '/packages/' . $pkgA['storage_key'] . '/dist/evil-link.js');
$pkgHack = $pkgA; $idx = json_decode($pkgA['files_json'], true); $idx['dist/evil-link.js'] = ['size' => 1, 'mime' => 'text/javascript', 'sha256' => 'x']; $pkgHack['files_json'] = json_encode($idx);
check(tplStoredFilePath($pkgHack, 'dist/evil-link.js', $storage) === null, 'symlink planted in storage is not followed');
$h = tplRuntimeHeaders($pkgA['id'], 'dist/index.html', ['mime' => 'text/html; charset=utf-8']);
check(str_contains($h['Content-Security-Policy'], 'sandbox allow-scripts') && !str_contains($h['Content-Security-Policy'], 'allow-same-origin'), 'runtime HTML is sandboxed into an opaque origin');
check(str_contains($h['Content-Security-Policy'], "connect-src http") && str_contains($h['Content-Security-Policy'], "form-action 'none'") && str_contains($h['Content-Security-Policy'], 'frame-ancestors'), 'runtime CSP restricts network, forms and framing');
check(!str_contains($h['Content-Security-Policy'], 'unsafe-eval'), 'runtime CSP forbids eval');

// Disable = kill switch
tplDisablePackage($pdo, $pkgA['id'], $admin);
check(tplResolveRuntimeRef($pdo, $pkgA['id']) === null, 'disabled version is no longer served');
check((int)$pdo->query("SELECT is_active FROM templates WHERE slug='lights-on-birthday'")->fetchColumn() === 0, 'disabling the live version hides the product');
check(tplCardRuntimeInfo($pdo, ['pid' => $pkgA['id'], 'tid' => 'lights-on-birthday'])['available'] === false, 'cards on a disabled version report unavailable');
tplActivatePackage($pdo, $pkgA['id'], $admin);
check(tplActivePackageForTemplate($pdo, 'lights-on-birthday')['id'] === $pkgA['id'], 're-enable after disable works');

/* ---------- 8. customer payloads + media ownership ---------- */
$manifest = json_decode($pkgA['manifest_json'], true);
$pdo->prepare('INSERT INTO template_media (id, user_id, template_id, url, mime, bytes, created_at) VALUES (?,?,?,?,?,?,?)')
    ->execute(['tm_aaaaaaaaaaaaaaaa', 'user_1', 'lights-on-birthday', '/uploads/tplmedia/0123456789abcdef/tm_aaaaaaaaaaaaaaaa.webp', 'image/webp', 100, time()]);
$pdo->prepare('INSERT INTO template_media (id, user_id, template_id, url, mime, bytes, created_at) VALUES (?,?,?,?,?,?,?)')
    ->execute(['tm_bbbbbbbbbbbbbbbb', 'user_2', 'lights-on-birthday', '/uploads/tplmedia/fedcba9876543210/tm_bbbbbbbbbbbbbbbb.webp', 'image/webp', 100, time()]);
$good = [
    'recipientName' => 'Aarav', 'senderName' => 'Riya', 'birthdayDate' => '2026-09-28', 'showAge' => true, 'age' => 25,
    'surpriseStart' => 'lights', 'palette' => 'blush', 'addPhotos' => 'yes',
    'photos' => [['src' => '/uploads/tplmedia/0123456789abcdef/tm_aaaaaaaaaaaaaaaa.webp', 'caption' => 'beach']],
    'letter' => 'Happy birthday, you wonderful human!', 'signoff' => 'with love,', 'wishLine' => '', 'finaleLine' => '', 'price' => 1, '__proto__' => 'x',
];
$v = tplValidatePayload($pdo, $manifest, $good, 'user_1', 'publish');
check($v['errors'] === [], 'valid payload accepted: ' . json_encode($v['errors']));
check(!isset($v['payload']['price']) && !isset($v['payload']['__proto__']), 'unknown keys (including price) are dropped');
check($v['media_urls'] === ['/uploads/tplmedia/0123456789abcdef/tm_aaaaaaaaaaaaaaaa.webp'], 'media URLs collected for ownership');
$stolen = $good; $stolen['photos'][0]['src'] = '/uploads/tplmedia/fedcba9876543210/tm_bbbbbbbbbbbbbbbb.webp';
check(tplValidatePayload($pdo, $manifest, $stolen, 'user_1', 'publish')['errors'] !== [], "another customer's photo is rejected");
$ext = $good; $ext['photos'][0]['src'] = 'https://evil.example/p.webp';
check(tplValidatePayload($pdo, $manifest, $ext, 'user_1', 'publish')['errors'] !== [], 'external image URL rejected');
$blob = $good; $blob['photos'][0]['src'] = 'blob:https://x/1';
check(tplValidatePayload($pdo, $manifest, $blob, 'user_1', 'draft')['errors'] !== [], 'blob URL rejected even in drafts');
$tooMany = $good; $tooMany['photos'] = array_fill(0, 7, $good['photos'][0]);
check(tplValidatePayload($pdo, $manifest, $tooMany, 'user_1', 'publish')['errors'] !== [], 'more than 6 photos rejected');
$bad = $good; $bad['palette'] = 'neon-hack';
check(isset(tplValidatePayload($pdo, $manifest, $bad, 'user_1', 'publish')['errors']['palette']), 'unknown option rejected');
$bad = $good; $bad['birthdayDate'] = '2026-02-31';
check(isset(tplValidatePayload($pdo, $manifest, $bad, 'user_1', 'publish')['errors']['birthdayDate']), 'invalid date rejected');
$bad = $good; $bad['recipientName'] = '';
check(isset(tplValidatePayload($pdo, $manifest, $bad, 'user_1', 'publish')['errors']['recipientName']), 'missing required field rejected at publish');
check(tplValidatePayload($pdo, $manifest, $bad, 'user_1', 'draft')['errors'] === [], 'drafts may be incomplete');
$noPh = $good; $noPh['addPhotos'] = 'no';
$vv = tplValidatePayload($pdo, $manifest, $noPh, 'user_1', 'publish');
check($vv['errors'] === [] && !isset($vv['payload']['photos']), 'hidden photo group is dropped when photos are switched off');
// Package-owned images (verified files of this exact package version) vs. everything else.
$pkgImg = $good; $pkgImg['photos'][0]['src'] = 'demo/photos/sample.webp';
$pv = tplValidatePayload($pdo, $manifest, $pkgImg, 'user_1', 'publish', $pkgA);
check($pv['errors'] === [] && $pv['payload']['photos'][0]['src'] === 'demo/photos/sample.webp' && $pv['media_urls'] === [], 'package-owned image accepted (no ownership row, not collected as customer media)');
check(tplValidatePayload($pdo, $manifest, $pkgImg, 'user_1', 'draft', $pkgA)['errors'] === [], 'package-owned image accepted in drafts');
check(tplValidatePayload($pdo, $manifest, $pkgImg, 'user_1', 'publish')['errors'] !== [], 'package image reference without package context is rejected (fail closed)');
foreach ([
    'missing package file' => 'demo/photos/nope.webp',
    'traversal' => 'demo/../../listing/thumbnail.webp',
    'dot segment' => './demo/photos/sample.webp',
    'absolute runtime path' => '/api/template-files.php/' . $pkgA['id'] . '/dist/demo/photos/sample.webp',
    'non-image package file' => 'demo/demo-payload.json',
    'outside entry folder' => '../listing/thumbnail.webp',
    'script disguised' => 'assets/index-test.js',
    'scheme' => 'data:image/webp;base64,AAAA',
    'external URL' => 'https://evil.example/demo/photos/sample.webp',
    'backslash' => 'demo\\photos\\sample.webp',
] as $why => $src) {
    $forged = $good; $forged['photos'][0]['src'] = $src;
    check(tplValidatePayload($pdo, $manifest, $forged, 'user_1', 'publish', $pkgA)['errors'] !== [], "forged package asset rejected ({$why})");
}
$otherPkg = $pkgA; $otherPkg['template_id'] = 'another-template';
check(tplValidatePayload($pdo, $manifest, $pkgImg, 'user_1', 'publish', $otherPkg)['errors'] !== [], "another template's package cannot vouch for an asset");
$missing = $good; $missing['photos'][0]['src'] = '';
check(tplValidatePayload($pdo, $manifest, $missing, 'user_1', 'publish', $pkgA)['errors'] !== [], 'photo with a missing image is rejected at publish');
check(tplValidatePayload($pdo, $manifest, $stolen, 'user_1', 'publish', $pkgA)['errors'] !== [], "another customer's photo still rejected with package context");
check(tplValidatePayload($pdo, $manifest, $ext, 'user_1', 'publish', $pkgA)['errors'] !== [], 'external URL still rejected with package context');
$mixed = $good; $mixed['photos'][] = ['src' => 'demo/photos/sample.webp', 'caption' => 'sample'];
$mv = tplValidatePayload($pdo, $manifest, $mixed, 'user_1', 'publish', $pkgA);
check($mv['errors'] === [] && $mv['media_urls'] === ['/uploads/tplmedia/0123456789abcdef/tm_aaaaaaaaaaaaaaaa.webp'], 'uploaded + package images together: only the upload is ownership-tracked');

$big = $good; $big['letter'] = str_repeat('a', 70000);
check(isset(tplValidatePayload($pdo, $manifest, $big, 'user_1', 'publish')['errors']['_']), 'oversized payload rejected');
check(isset(tplValidatePayload($pdo, $manifest, 'string', 'user_1', 'publish')['errors']['_']), 'non-object payload rejected');

// Card building through the active package
$card = tplCardFromRequest($pdo, ['k' => 'lightsonbirthday', 'd' => $good], 'user_1');
check($card !== null && $card['clean']['pkg']['pid'] === $pkgA['id'] && $card['clean']['t'] === 'Aarav' && $card['clean']['f'] === 'Riya', 'card payload built from the active package');
check(tplCardFromRequest($pdo, ['k' => 'love', 't' => 'x'], 'user_1') === null, 'built-in templates keep the legacy path');
check($threw(static fn() => tplCardFromRequest($pdo, ['k' => 'ghosttemplate', 'd' => []], 'user_1')), 'unknown package template rejected');
tplAttachMediaToCard($pdo, $card['media_urls'], 'abcd1234', 'user_1');
check($pdo->query("SELECT card_id FROM template_media WHERE id='tm_aaaaaaaaaaaaaaaa'")->fetchColumn() === 'abcd1234', 'photos attached to the published card');

// Retention cleanup
$uploads = $work . '/uploads';
mkdir($uploads . '/tplmedia/1111111111111111', 0700, true);
$oldUrl = '/uploads/tplmedia/1111111111111111/tm_cccccccccccccccc.webp';
file_put_contents($uploads . '/tplmedia/1111111111111111/tm_cccccccccccccccc.webp', 'x');
$pdo->prepare('INSERT INTO template_media (id, user_id, template_id, url, mime, bytes, created_at) VALUES (?,?,?,?,?,?,?)')
    ->execute(['tm_cccccccccccccccc', 'user_3', 'lights-on-birthday', $oldUrl, 'image/webp', 1, time() - 40 * 86400]);
$pdo->exec("UPDATE template_media SET created_at = " . (time() - 40 * 86400) . " WHERE id = 'tm_aaaaaaaaaaaaaaaa'");
$clean = tplCleanupMedia($pdo, $uploads);
check($clean['removed'] === 1 && !is_file($uploads . '/tplmedia/1111111111111111/tm_cccccccccccccccc.webp'), 'stale unattached media cleaned up');
check((int)$pdo->query("SELECT COUNT(*) FROM template_media WHERE id='tm_aaaaaaaaaaaaaaaa'")->fetchColumn() === 1, 'media attached to a card is retained');

// Public listing block
$listing = tplPublicListing(tplActivePackageForTemplate($pdo, 'lights-on-birthday'));
check(count($listing['gallery']) === 9 && abs($listing['demo_video']['duration_seconds'] - 38.5) < 0.01, 'listing exposes 9 gallery images and the 38.5 s demo');
check(str_starts_with($listing['thumbnail']['url'], '/api/template-files.php/tpk_') && $listing['audio']['sound_effects'] === 8 && $listing['audio']['music_tracks'] >= 1, 'listing asset URLs go through the runtime server; audio inventory present');
check(!array_key_exists('price', $listing) && !array_key_exists('rating', $listing) && !array_key_exists('reviews', $listing), 'listing never carries price, ratings or reviews');

/* ---------- 9. feature flag defaults to off ---------- */
putenv('TEMPLATE_IMPORT_ENABLED');
check(tplConfig()['import_enabled'] === false, 'importer is disabled by default (fail-closed)');

/* ---------- 10. acceptance: real package ZIP ---------- */
$real = $argv[1] ?? (getenv('TPL_REAL_ZIP') ?: '');
if ($real !== '' && is_file($real)) {
    $rr = tplInspectZip($real);
    check($rr['ok'], 'real package passes all gates: ' . implode(' | ', array_slice($rr['errors'], 0, 3)));
    $pdo2 = testDb();
    $ri = tplImportPackageZip($pdo2, $real, 'admin_1', $storage . '-real');
    check($ri['ok'] && $ri['status'] === 'validated', 'real package imports as a draft');
    $rp = tplGetPackage($pdo2, (string)$ri['package_id']);
    $rm = json_decode((string)$rp['manifest_json'], true);
    check(count($rm['storefront']['gallery']) === 9 && (float)$rm['storefront']['demoVideo']['durationSeconds'] === 38.5, 'real package: 9 screenshots + 38.5 s demo');
    $sfx = 0;
    foreach ($rm['audio']['soundEffects'] as $t) if (tplStoredFilePath($rp, $t['path'], $storage . '-real')) $sfx++;
    $music = 0;
    foreach ($rm['audio']['musicTracks'] as $t) if (tplStoredFilePath($rp, $t['path'], $storage . '-real')) $music++;
    check($sfx === 8 && $music === count($rm['audio']['musicTracks']), "real package: music ({$music}) and all 8 SFX resolve from storage");
    $mp4 = tplStoredFilePath($rp, 'listing/demo.mp4', $storage . '-real');
    check($mp4 && abs((float)tplMp4Duration((string)file_get_contents($mp4['path'])) - 38.5) < 0.6, 'real package: stored MP4 duration verified');
    tplRemoveTree($storage . '-real');
    echo "Real package acceptance: included\n";
}
$legacy = getenv('TPL_LEGACY_ZIP') ?: '';
if ($legacy !== '' && is_file($legacy)) {
    // The exact 1.0.0 ZIP that was activated in production: photos stay local blob: previews, so it must be refused.
    $lr = tplInspectZip($legacy);
    check(!$lr['ok'] && ($lr['checks']['host_bridge'] ?? '') === 'FAIL', 'legacy 1.0.0 package (no host upload/autosave) is rejected by the host_bridge gate');
    echo "Legacy package regression: included\n";
} else {
    echo "Real package acceptance: skipped (pass the ZIP path to include it)\n";
}

echo "Template package platform tests: {$passed} passed, {$failed} failed\n";
exit($failed === 0 ? 0 : 1);
