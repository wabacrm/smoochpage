# SmoochPage — FE-006 Production MariaDB Verification Report

**Date:** 2026-12-14  
**Target Merge Commit (`origin/main`):** `3ee36548ce471a471b535f18c67480f2732ddf33`  
**Overall Status:** **`BLOCKED` (Phase 1 stopped — zero database writes performed)**

---

## 1. Phase 1 — Verified Baseline (Non-DB Checks)

| Check | Result |
|---|---|
| `origin/main` commit | `3ee36548ce471a471b535f18c67480f2732ddf33` (`PASS`) |
| Local checked-out branch | `fix/wave-1-security-data-checkout-hardening` (unchanged, clean tracked tree) |
| GitHub Actions workflow `449419471` (`Deploy SmoochPage to Hostinger`) | **`disabled_manually`** (`PASS`) |
| Active / queued deployment runs | `in_progress = 0`, `queued = 0` (`PASS`) |
| Live Hostinger deployed code | Still pre-Wave-1 `e2abca7` (because workflow `449419471` is disabled) |
| Production DB writes performed | **Zero** |
| Deployments triggered | **None** |
| Temporary `W1TEST_` records created | **None** |

---

## 2. Exact Blockers Preventing Execution From This Workspace

1. **No authorized production MariaDB connection or credentials available locally:**
   - `public/api/config.php`: `ABSENT`
   - `.env.local`: zero `DB_*` / `MYSQL_*` keys present
   - Shell environment `DB_HOST`, `DB_NAME`, `DB_USER`, `DB_PASS`: all `UNSET`
   - `~/.my.cnf`: `ABSENT`
   - `mariadb` CLI: not installed
   - `/opt/homebrew/bin/mysql` (`9.5.0_3`): cannot launch (`Library not loaded: /opt/homebrew/opt/abseil/lib/libabsl_base.2508.0.0.dylib`)
   - Hostinger shared-hosting MariaDB is bound to `localhost` inside Hostinger and managed through hPanel / phpMyAdmin (no direct remote connection from this Mac).
2. **Global `site_settings` safety stop (Phase 3 restriction):**
   - `deactivateCouponAuthoritatively()` and `syncCouponsFromSettings()` write to the **single global `site_settings` row (`setting_key = 'config'`)** used by live checkout/admin traffic.
   - Per authorization terms, tests that modify global `site_settings` values must **STOP and report `BLOCKED`** unless an exact backup and restoration plan has been verified and explicitly approved.
3. **Production runs pre-Wave-1 PHP code:**
   - Because deployment workflow `449419471` is intentionally disabled, `public/api/lib/coupons.php` is **not** yet deployed on Hostinger. Full PHP-level MariaDB tests require either:
     - a **disposable secondary MariaDB database** created in Hostinger hPanel (strongly recommended), OR
     - explicit SQL-level testing inside Hostinger phpMyAdmin (using `START TRANSACTION ... ROLLBACK` for zero persistent mutation).

---

## 3. MariaDB Version, SQL Mode, Schema & Before/After Baseline

- **Actual MariaDB version (from this session):** `NOT READ (BLOCKED — no DB connection)` *(historically reported as `12.3.4-MariaDB-log` in Module 1 preflight).*
- **Actual `@@sql_mode`:** `NOT READ (BLOCKED)`.
- **Existing `coupons` and `site_settings` rows / counts:** `NOT READ (BLOCKED)`.
- **Cleanup status:** No `W1TEST_` records were created; unrelated production data (orders, cards, users, purchases, entitlements, subscriptions, existing coupons, `site_settings`) is 100% untouched.

---

## 4. Test Matrix Status

| # | Test Case | Status | Reason |
|---|---|---|---|
| 1 | Create temporary `W1TEST_` coupon | `BLOCKED` | No MariaDB connection from workspace |
| 2 | Update discount value | `BLOCKED` | No MariaDB connection from workspace |
| 3 | Uppercase/lowercase normalization | `BLOCKED` | No MariaDB connection from workspace |
| 4 | Authoritative deactivation | `BLOCKED` | No MariaDB connection + touches global `site_settings` `'config'` |
| 5 | Tombstone behavior | `BLOCKED` | No MariaDB connection + touches global `site_settings` `'config'` |
| 6 | Stale settings cannot reactivate deleted coupon | `BLOCKED` | No MariaDB connection + touches global `site_settings` `'config'` |
| 7 | Default-only coupon deletion behavior | `BLOCKED` | No MariaDB connection + touches global `site_settings` `'config'` |
| 8 | `rowCount()` on matched-but-unchanged rows | `BLOCKED` | No MariaDB connection from workspace |
| 9 | Coupon validation & pricing consistency | `BLOCKED` | No MariaDB connection from workspace |
| 10 | Forced failure transaction rollback | `BLOCKED` | No MariaDB connection from workspace |

*(Local SQLite baseline on identical tree `3ee3654` passed 56/56 in `tests/wave1_backend_payload_coupon_test.php`, but is NOT substituted for MariaDB 12.3.4 verification.)*

---

## 5. Operator Runbook — Safe Read-Only Baseline SQL (Run First in Hostinger phpMyAdmin)

> Paste **only** these `SELECT` / `SHOW` statements first (zero writes, zero PII/secrets):

```sql
SELECT VERSION() AS mariadb_version, @@sql_mode AS sql_mode;

SHOW CREATE TABLE coupons;
SHOW CREATE TABLE site_settings;

SELECT
  COUNT(*) AS total_coupons,
  SUM(CASE WHEN is_active = 1 THEN 1 ELSE 0 END) AS active_coupons,
  SUM(CASE WHEN code LIKE 'W1TEST_%' THEN 1 ELSE 0 END) AS w1test_collisions
FROM coupons;

SELECT code, discount_type, discount_value, min_order_inr, max_uses, used_count, expires_at, is_active
FROM coupons
ORDER BY code ASC;

SELECT
  setting_key,
  JSON_LENGTH(JSON_EXTRACT(setting_value, '$.coupons')) AS config_coupon_count,
  updated_at
FROM site_settings
WHERE setting_key = 'config';
```

### Recommended Safest Execution Path (Zero Risk to Production `site_settings`)
1. In **Hostinger hPanel → Databases → Management**, create a **temporary isolated secondary MariaDB database** (e.g., `u633762037_w1test`).
2. Import `project-audit/SMOOCHPAGE_FINAL_DATABASE.sql` into **that secondary DB only** (never production).
3. Run the complete 10-case `FE-006` PHP test script invoking the real `public/api/lib/coupons.php` and `resolveOrderPricing()` against that secondary MariaDB 12.3.4 DB (via temporary Hostinger SSH or local CLI tunnel if enabled).
4. Delete the temporary secondary DB afterward — **zero** touch to production `coupons`, `site_settings`, orders, cards, users, purchases, entitlements, or subscriptions.

*(Alternatively, if testing `coupons` directly inside production phpMyAdmin is explicitly desired, wrap ONLY `W1TEST_` row tests inside `START TRANSACTION; ... ROLLBACK;` on InnoDB and do NOT touch `site_settings` row `setting_key = 'config'`.)*

---

## 6. Confirmation

- Zero production DB writes executed.
- Zero existing coupons or `site_settings` rows modified.
- Zero orders, payments, entitlements, cards, users, or subscriptions modified.
- Zero Git commits, pushes, or deployments performed.
- GitHub Actions workflow `449419471` remains `disabled_manually`.
