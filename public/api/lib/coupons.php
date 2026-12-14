<?php
declare(strict_types=1);

/**
 * Normalizes a coupon code safely by uppercasing BEFORE filtering allowed
 * characters and bounding to the `coupons.code` VARCHAR(32) column limit.
 */
function normalizeCouponCode(string $raw): string {
    $clean = preg_replace('/[^A-Z0-9_-]/', '', strtoupper(trim($raw))) ?? '';
    return substr($clean, 0, 32);
}

/**
 * Sanitizes and deduplicates a list of config coupon entries.
 * Last entry wins when duplicate normalized codes appear.
 *
 * @return array<int, array{code: string, type: 'percent'|'flat', value: int}>
 */
function sanitizeConfigCoupons(array $rawCoupons, int $maxCount = 50): array {
    $byCode = [];
    foreach (array_slice($rawCoupons, 0, $maxCount) as $c) {
        if (!is_array($c)) {
            continue;
        }
        $code = normalizeCouponCode((string)($c['code'] ?? ''));
        if ($code === '') {
            continue;
        }
        $type = ($c['type'] ?? '') === 'flat' ? 'flat' : 'percent';
        $val = max(1, min($type === 'percent' ? 95 : 5000, (int)($c['value'] ?? 10)));
        $byCode[$code] = [
            'code' => $code,
            'type' => $type,
            'value' => $val,
        ];
    }
    return array_values($byCode);
}

/**
 * Authoritatively deactivates a coupon across both the `coupons` table and
 * the `site_settings` (`setting_key = 'config'`) JSON fallback list inside a
 * single transaction.
 *
 * If the coupon existed only in `site_settings.config.coupons` or defaults
 * (such as default-only `LOVE20` on a fresh install), inserts a tombstoned
 * `is_active = 0` row in `coupons` so a stale `save_settings` payload cannot
 * recreate or resurrect it.
 *
 * Uses portable SELECT + UPDATE/INSERT statements so the exact production
 * helper can be exercised on both MySQL/MariaDB and SQLite test fixtures.
 */
function deactivateCouponAuthoritatively(PDO $pdo, string $rawCode, array $defaultSettings = []): array {
    $code = normalizeCouponCode($rawCode);
    if ($code === '') {
        throw new InvalidArgumentException('Coupon code is required');
    }

    $startedTx = !$pdo->inTransaction();
    if ($startedTx) {
        $pdo->beginTransaction();
    }

    try {
        $existingStmt = $pdo->prepare('SELECT code, discount_type, discount_value, is_active FROM coupons WHERE code = ? LIMIT 1');
        $existingStmt->execute([$code]);
        $existingRow = $existingStmt->fetch();

        $deactivatedRows = 0;
        if (is_array($existingRow)) {
            $deactStmt = $pdo->prepare('UPDATE coupons SET is_active = 0 WHERE code = ?');
            $deactStmt->execute([$code]);
            $deactivatedRows = $deactStmt->rowCount();
        }

        $sStmt = $pdo->prepare("SELECT setting_value FROM site_settings WHERE setting_key = 'config' LIMIT 1");
        $sStmt->execute();
        $row = $sStmt->fetch();

        $hadRow = is_array($row) && array_key_exists('setting_value', $row);
        $decoded = ($hadRow && !empty($row['setting_value']))
            ? json_decode((string)$row['setting_value'], true)
            : null;
        $config = is_array($decoded) ? array_merge($defaultSettings, $decoded) : $defaultSettings;
        unset($config['admin_pin']);

        $existingCoupons = is_array($config['coupons'] ?? null) ? $config['coupons'] : [];
        $remainingCoupons = [];
        $removedFromConfig = false;
        $removedEntry = null;
        foreach ($existingCoupons as $c) {
            if (!is_array($c)) {
                continue;
            }
            $cCode = normalizeCouponCode((string)($c['code'] ?? ''));
            if ($cCode === $code) {
                $removedFromConfig = true;
                $removedEntry = $c;
                continue;
            }
            $remainingCoupons[] = $c;
        }
        $config['coupons'] = $remainingCoupons;

        $now = time();

        // Tombstone config-only / default-only coupons so stale save_settings cannot resurrect them
        $tombstoned = false;
        if (!is_array($existingRow) && $removedFromConfig) {
            $tType = ($removedEntry['type'] ?? '') === 'flat' ? 'flat' : 'percent';
            $tVal = max(1, min($tType === 'percent' ? 95 : 5000, (int)($removedEntry['value'] ?? 10)));
            $pdo->prepare(
                'INSERT INTO coupons (code, discount_type, discount_value, min_order_inr, is_active, created_at)
                 VALUES (?, ?, ?, 0, 0, ?)'
            )->execute([$code, $tType, $tVal, $now]);
            $tombstoned = true;
        }

        if ($hadRow || $removedFromConfig) {
            $jsonPayload = json_encode($config, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
            if ($hadRow) {
                $pdo->prepare("UPDATE site_settings SET setting_value = ?, updated_at = ? WHERE setting_key = 'config'")
                    ->execute([$jsonPayload, $now]);
            } else {
                $pdo->prepare("INSERT INTO site_settings (setting_key, setting_value, updated_at) VALUES ('config', ?, ?)")
                    ->execute([$jsonPayload, $now]);
            }
        }

        if ($startedTx) {
            $pdo->commit();
        }

        return [
            'code' => $code,
            'deactivated_rows' => $deactivatedRows,
            'tombstoned' => $tombstoned,
            'removed_from_config' => $removedFromConfig,
            'remaining_config_coupons' => $remainingCoupons,
        ];
    } catch (Throwable $e) {
        if ($startedTx && $pdo->inTransaction()) {
            $pdo->rollBack();
        }
        throw $e;
    }
}

/**
 * Synchronizes `site_settings.config.coupons` with the authoritative `coupons`
 * table without ever reactivating deactivated/deleted coupons.
 *
 * - Brand-new codes (absent from `coupons`) are inserted as active (`is_active = 1`).
 * - Existing active codes (`is_active = 1`) have type/value updated.
 * - Existing inactive/deleted codes (`is_active = 0`) are SKIPPED — never reactivated
 *   and never re-added to `site_settings.config.coupons`.
 * - When `$couponsExplicitlyProvided` is true, codes that were previously present in
 *   `$previousConfigCoupons` but omitted from `$rawSubmittedCoupons` are deactivated
 *   in `coupons` (`is_active = 0`). DB-only coupons outside `site_settings.config.coupons`
 *   are left untouched.
 *
 * @return array{
 *   coupons: array<int, array{code: string, type: 'percent'|'flat', value: int}>,
 *   skipped_inactive_coupons: array<int, string>,
 *   deactivated_omitted_coupons: array<int, string>
 * }
 */
function syncCouponsFromSettings(
    PDO $pdo,
    array $rawSubmittedCoupons,
    bool $couponsExplicitlyProvided,
    array $previousConfigCoupons
): array {
    $sanitized = sanitizeConfigCoupons($rawSubmittedCoupons);
    $submittedCodes = [];
    $activeCoupons = [];
    $skippedInactive = [];
    $deactivatedOmitted = [];
    $now = time();

    $selectStmt = $pdo->prepare('SELECT code, is_active FROM coupons WHERE code = ? LIMIT 1');
    $insertStmt = $pdo->prepare(
        'INSERT INTO coupons (code, discount_type, discount_value, min_order_inr, is_active, created_at)
         VALUES (?, ?, ?, 0, 1, ?)'
    );
    $updateStmt = $pdo->prepare(
        'UPDATE coupons SET discount_type = ?, discount_value = ? WHERE code = ? AND is_active = 1'
    );
    $deactivateStmt = $pdo->prepare('UPDATE coupons SET is_active = 0 WHERE code = ?');
    $tombstoneStmt = $pdo->prepare(
        'INSERT INTO coupons (code, discount_type, discount_value, min_order_inr, is_active, created_at)
         VALUES (?, ?, ?, 0, 0, ?)'
    );

    foreach ($sanitized as $sc) {
        $code = $sc['code'];
        $submittedCodes[$code] = true;

        $selectStmt->execute([$code]);
        $existing = $selectStmt->fetch();

        if (is_array($existing)) {
            if (!(bool)$existing['is_active']) {
                // Never reactivate or restore a deactivated/deleted coupon via save_settings
                $skippedInactive[] = $code;
                continue;
            }
            $updateStmt->execute([$sc['type'], $sc['value'], $code]);
            $activeCoupons[] = $sc;
        } else {
            $insertStmt->execute([$code, $sc['type'], $sc['value'], $now]);
            $activeCoupons[] = $sc;
        }
    }

    if ($couponsExplicitlyProvided) {
        foreach (sanitizeConfigCoupons($previousConfigCoupons) as $prev) {
            $prevCode = $prev['code'];
            if (isset($submittedCodes[$prevCode])) {
                continue;
            }
            $selectStmt->execute([$prevCode]);
            $existing = $selectStmt->fetch();
            if (is_array($existing)) {
                if ((bool)$existing['is_active']) {
                    $deactivateStmt->execute([$prevCode]);
                    $deactivatedOmitted[] = $prevCode;
                }
            } else {
                // Tombstone previously configured/default coupon removed via save_settings
                $tombstoneStmt->execute([$prevCode, $prev['type'], $prev['value'], $now]);
                $deactivatedOmitted[] = $prevCode;
            }
        }
    }

    return [
        'coupons' => $activeCoupons,
        'skipped_inactive_coupons' => $skippedInactive,
        'deactivated_omitted_coupons' => $deactivatedOmitted,
    ];
}
