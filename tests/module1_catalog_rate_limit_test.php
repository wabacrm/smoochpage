<?php
declare(strict_types=1);

require_once __DIR__ . '/../public/api/lib/catalog.php';
require_once __DIR__ . '/../public/api/lib/rate_limit.php';

$passed = 0;
$failed = 0;

function assertTrue(bool $cond, string $label): void {
    global $passed, $failed;
    if ($cond) {
        $passed++;
        echo "PASS: {$label}\n";
    } else {
        $failed++;
        echo "FAIL: {$label}\n";
    }
}

$pdo = new PDO('sqlite::memory:');
$pdo->setAttribute(PDO::ATTR_ERRMODE, PDO::ERRMODE_EXCEPTION);
$pdo->setAttribute(PDO::ATTR_DEFAULT_FETCH_MODE, PDO::FETCH_ASSOC);

$pdo->exec('
CREATE TABLE templates (
  slug VARCHAR(64) PRIMARY KEY,
  template_key VARCHAR(24) NOT NULL,
  title VARCHAR(120) NOT NULL,
  category VARCHAR(64) NOT NULL DEFAULT "couple",
  category_label VARCHAR(80) NOT NULL DEFAULT "Love Template",
  tagline VARCHAR(255) NOT NULL DEFAULT "",
  price_inr INTEGER NOT NULL DEFAULT 49,
  mrp_inr INTEGER NOT NULL DEFAULT 0,
  discount_pct INTEGER NOT NULL DEFAULT 0,
  rating REAL NOT NULL DEFAULT 4.8,
  review_count INTEGER NOT NULL DEFAULT 0,
  likes_count INTEGER NOT NULL DEFAULT 0,
  badge VARCHAR(40) NULL,
  is_dark_special INTEGER NOT NULL DEFAULT 0,
  coming_soon INTEGER NOT NULL DEFAULT 0,
  gradient VARCHAR(255) NOT NULL DEFAULT "",
  accent VARCHAR(32) NOT NULL DEFAULT "#E04D6D",
  emoji VARCHAR(16) NOT NULL DEFAULT "",
  highlights_json TEXT NULL,
  best_for_json TEXT NULL,
  is_pro INTEGER NOT NULL DEFAULT 1,
  is_active INTEGER NOT NULL DEFAULT 1,
  sort_order INTEGER NOT NULL DEFAULT 0,
  created_at INTEGER NOT NULL DEFAULT 0,
  updated_at INTEGER NULL
);
CREATE TABLE card_unlock_attempts (
  attempt_key VARCHAR(96) PRIMARY KEY,
  card_id VARCHAR(32) NOT NULL,
  ip_hash VARCHAR(64) NOT NULL,
  failed_count INTEGER NOT NULL DEFAULT 0,
  first_failed_at INTEGER NOT NULL DEFAULT 0,
  last_failed_at INTEGER NOT NULL DEFAULT 0,
  locked_until INTEGER NOT NULL DEFAULT 0
);
');

// 1. Canonical 32 templates check
$defaults = getCanonicalTemplateCatalogDefaults();
assertTrue(count($defaults) === 32, 'Catalog defaults contain all 32 templates');
$keys = array_column($defaults, 'template_key');
$expectedKeys = ['sorry', 'miss', 'thanks', 'bday', 'love', 'cheer', 'loveos', 'bestie', 'membook', 'diwali', 'dinner', 'starlight', 'boardexam', 'openwhen', 'photopuzzle', 'midnightbday', 'bdaycountdown', 'missionmanana', 'bestieworld', 'dilsefm', 'littleworld', 'ourlittleworld', 'supposedtobehere', 'makeyourown', 'oursong', 'nightoflights', 'dilsebook', 'museum3d', 'christmas3d', 'dreamybday', 'album3d', 'myhero'];
sort($keys);
sort($expectedKeys);
assertTrue($keys === $expectedKeys, 'All 32 expected template keys are present');

// 2. Birthday Special (`bday`) Free alignment
$bday = resolveTemplateForCard($pdo, 'bday', 'birthday-special');
assertTrue($bday['price_inr'] === 0 && $bday['is_pro'] === false, 'bday (birthday-special) is free (is_pro=false)');

$sorry = resolveTemplateForCard($pdo, 'sorry', null);
assertTrue($sorry['price_inr'] === 0 && $sorry['is_pro'] === false, 'sorry is free (is_pro=false)');

$thanks = resolveTemplateForCard($pdo, 'thanks', null);
$cheer = resolveTemplateForCard($pdo, 'cheer', null);
assertTrue($thanks['is_pro'] === false && $cheer['is_pro'] === false, 'thanks and cheer are present and free');

$love = resolveTemplateForCard($pdo, 'love', null);
assertTrue($love['is_pro'] === true && $love['price_inr'] === 49, 'love (for-my-princess) is Pro (49 INR)');

// 3. DB override check
$pdo->prepare('INSERT INTO templates (slug, template_key, title, price_inr, is_pro, is_active, sort_order, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)')
    ->execute(['loveflix', 'loveos', 'LoveFlix', 149, 1, 0, 3, time()]);
$inactiveLoveos = resolveTemplateForCard($pdo, 'loveos', 'loveflix');
assertTrue($inactiveLoveos['is_active'] === false, 'DB is_active=0 disables template');

// 4. PIN rate limiting tests
$t0 = 1700000000;
$ip1 = getUnlockIpHash('203.0.113.10');
$ip2 = getUnlockIpHash('203.0.113.99');
$card1 = 'abcd1234';
$card2 = 'zzzz9999';

$check0 = checkCardUnlockRateLimit($pdo, $card1, $ip1, $t0);
assertTrue($check0['allowed'] === true && $check0['retry_after'] === 0, 'Initial unlock attempt is allowed');

for ($i = 1; $i <= 4; $i++) {
    $res = recordFailedCardUnlockAttempt($pdo, $card1, $ip1, $t0 + $i);
    assertTrue($res['retry_after'] === 0, "Failed attempt {$i} does not trigger 429 lockout yet");
}

// 5th failed attempt triggers 60s lockout
$res5 = recordFailedCardUnlockAttempt($pdo, $card1, $ip1, $t0 + 5);
assertTrue($res5['failed_count'] === 5 && $res5['retry_after'] === 60, '5th failed attempt triggers 60s lockout');

$checkLocked = checkCardUnlockRateLimit($pdo, $card1, $ip1, $t0 + 20);
assertTrue($checkLocked['allowed'] === false && $checkLocked['retry_after'] === 45, 'Locked out during 60s cooldown');

// Unrelated IP on same card is NOT blocked
$checkIp2 = checkCardUnlockRateLimit($pdo, $card1, $ip2, $t0 + 20);
assertTrue($checkIp2['allowed'] === true, 'Different IP is not blocked for same card');

// Unrelated card on same IP is NOT blocked
$checkCard2 = checkCardUnlockRateLimit($pdo, $card2, $ip1, $t0 + 20);
assertTrue($checkCard2['allowed'] === true, 'Different card slug is not blocked for same IP');

// Escalation: 8th failed attempt -> 300s; 12th -> 900s
recordFailedCardUnlockAttempt($pdo, $card1, $ip1, $t0 + 66); // 6
recordFailedCardUnlockAttempt($pdo, $card1, $ip1, $t0 + 67); // 7
$res8 = recordFailedCardUnlockAttempt($pdo, $card1, $ip1, $t0 + 68); // 8
assertTrue($res8['retry_after'] === 300, '8th failed attempt escalates lockout to 300s');

// Cooldown expiration & decay after >1800s
$afterDecay = $t0 + 68 + 1900;
$checkExpired = checkCardUnlockRateLimit($pdo, $card1, $ip1, $afterDecay);
assertTrue($checkExpired['allowed'] === true, 'Legitimate user can retry after cooldown expires');

$resAfterDecay = recordFailedCardUnlockAttempt($pdo, $card1, $ip1, $afterDecay);
assertTrue($resAfterDecay['failed_count'] === 1 && $resAfterDecay['retry_after'] === 0, 'Failed counter decays to 1 after inactivity window');

// Clear on success
clearCardUnlockAttempts($pdo, $card1, $ip1);
$checkCleared = checkCardUnlockRateLimit($pdo, $card1, $ip1, $afterDecay + 1);
assertTrue($checkCleared['allowed'] === true && $checkCleared['failed_count'] === 0, 'Successful unlock clears failed attempt counter');

echo "\nSummary: {$passed} passed, {$failed} failed\n";
exit($failed > 0 ? 1 : 0);
