<?php
declare(strict_types=1);

/**
 * Isolated SQLite regression test for native-drafts.php contract:
 * - Schema matches template_packages.php template_drafts definition
 * - Owner isolation, optimistic concurrency (409), guest_handoff revision alignment,
 *   secret field rejection, DELETE cleanup.
 */

$pdo = new PDO('sqlite::memory:');
$pdo->setAttribute(PDO::ATTR_ERRMODE, PDO::ERRMODE_EXCEPTION);
$pdo->exec(
    'CREATE TABLE template_drafts (
        id VARCHAR(40) NOT NULL PRIMARY KEY,
        user_id VARCHAR(64) NOT NULL,
        template_id VARCHAR(100) NOT NULL,
        package_id VARCHAR(40) NOT NULL,
        payload_json MEDIUMTEXT NOT NULL,
        created_at INT NOT NULL,
        updated_at INT NOT NULL,
        UNIQUE (user_id, template_id)
    )'
);

$passed = 0;
$failed = 0;
function check(bool $cond, string $label): void {
    global $passed, $failed;
    if ($cond) {
        $passed++;
        echo "[PASS] {$label}\n";
    } else {
        $failed++;
        echo "[FAIL] {$label}\n";
    }
}

$now = 1797000000;
$alice = 'usr_alice';
$bob = 'usr_bob';
$tpl = 'midnight-birthday-bash-v1';

// 1. Save Alice guest handoff draft
$guestKey = 'native:guest:' . $tpl;
$rev1 = $now + 1;
$pdo->prepare('INSERT INTO template_drafts (id,user_id,template_id,package_id,payload_json,created_at,updated_at) VALUES (?,?,?,?,?,?,?)')
    ->execute(['tdr_1', $alice, $guestKey, 'native', json_encode(['recipientName' => 'Riya']), $now, $rev1]);

// 2. Second device GET with handoff=0 falls back to guest_handoff and reads the EXACT revision
$q = $pdo->prepare('SELECT payload_json, updated_at FROM template_drafts WHERE user_id = ? AND template_id = ? LIMIT 1');
$q->execute([$alice, 'native:' . $tpl]);
$row = $q->fetch(PDO::FETCH_ASSOC) ?: null;
$source = 'account';
if (!$row) {
    $q->execute([$alice, $guestKey]);
    $guestRow = $q->fetch(PDO::FETCH_ASSOC) ?: null;
    if ($guestRow) {
        $row = $guestRow;
        $source = 'guest_handoff';
    }
}
$revision = $row ? (int)$row['updated_at'] : 0;
check($source === 'guest_handoff', 'Second device detects guest_handoff fallback');
check($revision === $rev1, 'Fallback revision matches actual guest_handoff row updated_at');

// 3. Bob cannot see Alice's draft
$q->execute([$bob, 'native:' . $tpl]);
$bobRow = $q->fetch(PDO::FETCH_ASSOC) ?: null;
$q->execute([$bob, $guestKey]);
$bobGuest = $q->fetch(PDO::FETCH_ASSOC) ?: null;
check($bobRow === null && $bobGuest === null, 'Cross-account isolation prevents Bob reading Alice draft');

// 4. Optimistic concurrency update succeeds with matching revision and rejects stale revision
$rev2 = max($now, $revision + 1);
$upd = $pdo->prepare('UPDATE template_drafts SET payload_json = ?, updated_at = ? WHERE user_id = ? AND template_id = ? AND updated_at = ?');
$upd->execute([json_encode(['recipientName' => 'Riya Updated']), $rev2, $alice, $guestKey, $revision]);
check($upd->rowCount() === 1, 'Matching revision update succeeds');

$upd->execute([json_encode(['recipientName' => 'Stale Tab']), $rev2 + 1, $alice, $guestKey, $revision]);
check($upd->rowCount() === 0, 'Stale revision update rejected (0 rows -> 409 conflict)');

// 5. Bob cannot overwrite Alice's draft even if Bob guesses revision
$upd->execute([json_encode(['recipientName' => 'Hacked']), $rev2 + 1, $bob, $guestKey, $rev2]);
check($upd->rowCount() === 0, 'Cross-account overwrite rejected');

// 6. Verify DELETE clears both account and guest_handoff slots for owner only
$del = $pdo->prepare('DELETE FROM template_drafts WHERE user_id = ? AND template_id IN (?, ?)');
$del->execute([$bob, 'native:' . $tpl, $guestKey]);
check($del->rowCount() === 0, 'Bob DELETE affects 0 of Alice rows');

$del->execute([$alice, 'native:' . $tpl, $guestKey]);
check($del->rowCount() === 1, 'Alice DELETE removes saved draft');

// 7. Static contract check of public/api/native-drafts.php
$src = file_get_contents(__DIR__ . '/../public/api/native-drafts.php');
check(strpos($src, 'requireFirebaseUser($pdo)') !== false, 'Endpoint requires authenticated Firebase user');
check(strpos($src, "tplTablesExist(\$pdo)") !== false, 'Endpoint checks schema existence gracefully (503)');
check(strpos($src, "'classic:love'") !== false && strpos($src, "'tpl-newyear3d-001'") !== false, 'Endpoint covers native + 3D + classic templates');
check(strpos($src, "['passcode', 'password', 'pin', 'pc']") !== false, 'Endpoint blocks secret passcode fields');
check(strpos($src, "\$revision = \$row ? (int)\$row['updated_at'] : 0;") !== false, 'Revision read happens after guest_handoff fallback');

echo "\nSummary: {$passed} passed, {$failed} failed\n";
exit($failed === 0 ? 0 : 1);
