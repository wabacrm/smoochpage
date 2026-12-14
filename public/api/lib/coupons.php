<?php
declare(strict_types=1);

/**
 * Authoritatively deactivates a coupon across both the `coupons` table and
 * the `site_settings` (`setting_key = 'config'`) JSON fallback list inside a
 * single transaction so refreshing Admin or falling back in checkout never
 * resurrects a deleted coupon.
 *
 * Uses portable SELECT + UPDATE/INSERT statements so the exact production
 * helper can be exercised on both MySQL/MariaDB and SQLite test fixtures.
 */
function deactivateCouponAuthoritatively(PDO $pdo, string $rawCode, array $defaultSettings = []): array {
    $code = preg_replace('/[^A-Z0-9_-]/', '', strtoupper($rawCode)) ?? '';
    if ($code === '') {
        throw new InvalidArgumentException('Coupon code is required');
    }

    $startedTx = !$pdo->inTransaction();
    if ($startedTx) {
        $pdo->beginTransaction();
    }

    try {
        $deactStmt = $pdo->prepare('UPDATE coupons SET is_active = 0 WHERE code = ?');
        $deactStmt->execute([$code]);
        $deactivatedRows = $deactStmt->rowCount();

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
        foreach ($existingCoupons as $c) {
            if (!is_array($c)) {
                continue;
            }
            $cCode = preg_replace('/[^A-Z0-9_-]/', '', strtoupper((string)($c['code'] ?? ''))) ?? '';
            if ($cCode === $code) {
                $removedFromConfig = true;
                continue;
            }
            $remainingCoupons[] = $c;
        }
        $config['coupons'] = $remainingCoupons;

        if ($hadRow || $removedFromConfig) {
            $jsonPayload = json_encode($config, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
            $now = time();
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
