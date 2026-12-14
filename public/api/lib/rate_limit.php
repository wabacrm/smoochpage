<?php
declare(strict_types=1);

/**
 * Persistent MySQL-backed rate limiter for recipient passcode unlocks.
 * Hostinger shared hosting safe (survives across short-lived PHP-FPM workers).
 */

function getClientIpAddress(): string {
    $remote = trim((string)($_SERVER['REMOTE_ADDR'] ?? ''));
    if ($remote !== '' && filter_var($remote, FILTER_VALIDATE_IP)) {
        return $remote;
    }
    return '0.0.0.0';
}

function getUnlockIpHash(?string $ipOverride = null): string {
    $ip = $ipOverride !== null && $ipOverride !== '' ? $ipOverride : getClientIpAddress();
    return hash('sha256', 'smoochpage_unlock_ip_v1:' . $ip);
}

function getUnlockAttemptKey(string $cardId, string $ipHash): string {
    return hash('sha256', $cardId . '|' . $ipHash);
}

function ensureUnlockAttemptsTableExists(PDO $pdo): void {
    $pdo->exec(
        'CREATE TABLE IF NOT EXISTS `card_unlock_attempts` (
            `attempt_key` VARCHAR(96) NOT NULL,
            `card_id` VARCHAR(32) NOT NULL,
            `ip_hash` VARCHAR(64) NOT NULL,
            `failed_count` INT UNSIGNED NOT NULL DEFAULT 0,
            `first_failed_at` INT UNSIGNED NOT NULL DEFAULT 0,
            `last_failed_at` INT UNSIGNED NOT NULL DEFAULT 0,
            `locked_until` INT UNSIGNED NOT NULL DEFAULT 0,
            PRIMARY KEY (`attempt_key`),
            KEY `idx_unlock_card` (`card_id`),
            KEY `idx_unlock_ip` (`ip_hash`),
            KEY `idx_unlock_locked` (`locked_until`)
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci'
    );
}

/**
 * Checks whether a card+IP (or IP global burst) is currently locked out.
 * Returns ['allowed' => bool, 'retry_after' => int, 'failed_count' => int].
 */
function checkCardUnlockRateLimit(PDO $pdo, string $cardId, string $ipHash, ?int $now = null): array {
    $nowTs = $now ?? time();
    $attemptKey = getUnlockAttemptKey($cardId, $ipHash);
    $globalKey = getUnlockAttemptKey('__global_ip__', $ipHash);

    $stmt = $pdo->prepare(
        'SELECT attempt_key, failed_count, first_failed_at, last_failed_at, locked_until
         FROM card_unlock_attempts
         WHERE attempt_key IN (?, ?)'
    );
    $stmt->execute([$attemptKey, $globalKey]);
    $rows = $stmt->fetchAll();

    $maxRetryAfter = 0;
    $cardFailedCount = 0;

    foreach ($rows as $row) {
        $lockedUntil = (int)($row['locked_until'] ?? 0);
        $lastFailedAt = (int)($row['last_failed_at'] ?? 0);

        // Cooldown decay: after 30 minutes of inactivity past lock expiry, treat as expired
        if ($lockedUntil > $nowTs) {
            $maxRetryAfter = max($maxRetryAfter, $lockedUntil - $nowTs);
        } elseif ($lastFailedAt > 0 && ($nowTs - $lastFailedAt) <= 1800) {
            if ((string)$row['attempt_key'] === $attemptKey) {
                $cardFailedCount = (int)($row['failed_count'] ?? 0);
            }
        }
    }

    return [
        'allowed' => $maxRetryAfter === 0,
        'retry_after' => $maxRetryAfter,
        'failed_count' => $cardFailedCount,
    ];
}

function computeUnlockLockSeconds(int $failedCount): int {
    if ($failedCount >= 12) {
        return 900; // 15 minutes
    }
    if ($failedCount >= 8) {
        return 300; // 5 minutes
    }
    if ($failedCount >= 5) {
        return 60; // 1 minute
    }
    return 0;
}

/**
 * Atomically records a failed passcode attempt for both (card_id, ip) and global ip burst.
 * Returns ['failed_count' => int, 'locked_until' => int, 'retry_after' => int].
 */
function recordFailedCardUnlockAttempt(PDO $pdo, string $cardId, string $ipHash, ?int $now = null): array {
    $nowTs = $now ?? time();
    $attemptKey = getUnlockAttemptKey($cardId, $ipHash);
    $globalKey = getUnlockAttemptKey('__global_ip__', $ipHash);
    $decayWindowSeconds = 1800; // 30 minutes

    $forUpdate = $pdo->getAttribute(PDO::ATTR_DRIVER_NAME) === 'mysql' ? ' FOR UPDATE' : '';

    $updateKey = static function (string $key, string $targetCardId, int $thresholdDivisor) use ($pdo, $ipHash, $nowTs, $decayWindowSeconds, $forUpdate): array {
        $sel = $pdo->prepare(
            'SELECT failed_count, first_failed_at, last_failed_at, locked_until
             FROM card_unlock_attempts
             WHERE attempt_key = ?' . $forUpdate
        );
        $sel->execute([$key]);
        $row = $sel->fetch();

        if (!$row) {
            $failedCount = 1;
            $firstFailedAt = $nowTs;
            $lockSec = computeUnlockLockSeconds((int)ceil($failedCount / $thresholdDivisor));
            $lockedUntil = $lockSec > 0 ? $nowTs + $lockSec : 0;

            $ins = $pdo->prepare(
                'INSERT INTO card_unlock_attempts
                 (attempt_key, card_id, ip_hash, failed_count, first_failed_at, last_failed_at, locked_until)
                 VALUES (?, ?, ?, ?, ?, ?, ?)'
            );
            $ins->execute([$key, $targetCardId, $ipHash, $failedCount, $firstFailedAt, $nowTs, $lockedUntil]);

            return ['failed_count' => $failedCount, 'locked_until' => $lockedUntil, 'retry_after' => $lockSec];
        }

        $prevLast = (int)$row['last_failed_at'];
        $prevLocked = (int)$row['locked_until'];

        // Reset counter safely if cooldown window has elapsed and no active lock
        if ($prevLocked <= $nowTs && ($nowTs - $prevLast) > $decayWindowSeconds) {
            $failedCount = 1;
            $firstFailedAt = $nowTs;
        } else {
            $failedCount = (int)$row['failed_count'] + 1;
            $firstFailedAt = (int)$row['first_failed_at'] > 0 ? (int)$row['first_failed_at'] : $nowTs;
        }

        $lockSec = computeUnlockLockSeconds((int)ceil($failedCount / $thresholdDivisor));
        $lockedUntil = $lockSec > 0 ? max($prevLocked, $nowTs + $lockSec) : 0;

        $upd = $pdo->prepare(
            'UPDATE card_unlock_attempts
             SET failed_count = ?, first_failed_at = ?, last_failed_at = ?, locked_until = ?
             WHERE attempt_key = ?'
        );
        $upd->execute([$failedCount, $firstFailedAt, $nowTs, $lockedUntil, $key]);

        return [
            'failed_count' => $failedCount,
            'locked_until' => $lockedUntil,
            'retry_after' => max(0, $lockedUntil - $nowTs),
        ];
    };

    $ownTx = !$pdo->inTransaction();
    if ($ownTx) {
        $pdo->beginTransaction();
    }

    try {
        // Per-card+IP locks at 5/8/12 failures; global IP across multiple cards locks at 15/24/36 failures
        $cardRes = $updateKey($attemptKey, $cardId, 1);
        $globalRes = $updateKey($globalKey, '__global_ip__', 3);

        if ($ownTx) {
            $pdo->commit();
        }

        return [
            'failed_count' => $cardRes['failed_count'],
            'locked_until' => max($cardRes['locked_until'], $globalRes['locked_until']),
            'retry_after' => max($cardRes['retry_after'], $globalRes['retry_after']),
        ];
    } catch (Throwable $e) {
        if ($ownTx && $pdo->inTransaction()) {
            $pdo->rollBack();
        }
        throw $e;
    }
}

function clearCardUnlockAttempts(PDO $pdo, string $cardId, string $ipHash): void {
    $attemptKey = getUnlockAttemptKey($cardId, $ipHash);
    $stmt = $pdo->prepare('DELETE FROM card_unlock_attempts WHERE attempt_key = ?');
    $stmt->execute([$attemptKey]);
}
