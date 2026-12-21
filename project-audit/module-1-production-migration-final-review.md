# SmoochPage — Final Module 1 Database Migration Compatibility Review

**Target Production Database:** `u633762037_db`  
**Verified Engine:** `12.3.4-MariaDB-log` (`InnoDB`, `utf8mb4_unicode_ci`)  
**Migration File Audited:** `project-audit/module-1-database-migration.sql` (357 lines)  
**Audit Mode:** Strictly read-only inspection (no SQL executed, no files altered).

---

## 1. Compatibility Matrix

| Check Item | Migration Reference | Verified Production Fact / Source | Status |
|---|---|---|---|
| **MariaDB 12.3.4 DDL Syntax** | Lines 14–29, 144–323 | `12.3.4-MariaDB-log` supports `ADD COLUMN IF NOT EXISTS` & `CREATE TABLE IF NOT EXISTS` | **PASS** |
| **Storage Engine & Charset** | Lines 8, 156, 178, 209, 244, 268, 306 | All 15 existing tables use `InnoDB` and `utf8mb4_unicode_ci` | **PASS** |
| **`templates` Primary Key (`slug`)** | Lines 35–139 | `templates.slug` (`VARCHAR(64)`) is PK; 0 references to non-existent `templates.id` | **PASS** |
| **11 Canonical Template Seeds** | Lines 41–139 | `templates` has 0 rows; 11 distinct slugs & keys inserted safely via `INSERT IGNORE` | **PASS** |
| **`users.id` Foreign Keys** | Lines 192, 204, 216, 236, 278, 304 | `users.id` is `VARCHAR(32)` PK; all 3 FK columns use `VARCHAR(32) NOT NULL` (`utf8mb4_unicode_ci`) | **PASS** |
| **`orders.order_id` Foreign Keys** | Lines 195, 207, 218, 242, 251, 263, 276, 301 | `orders.order_id` is `VARCHAR(64)` PK; all 4 FK columns use `VARCHAR(64)` (`utf8mb4_unicode_ci`) | **PASS** |
| **Existing `orders` Preservation** | Lines 313–320 | Existing `order_UBtbNPMNMXmIoU` (`paid`, `pro_card`) and `order_UBtZEgxtrPPPFG` (`created`, `pro_card`) remain intact; `status` ENUM expands cleanly without shifting `'created'`/`'paid'`; `order_type` defaults to `'legacy_plan'` | **PASS** |
| **`cards` Additive Column** | Lines 322–323 | `cards.entitlement_source` is nullable `NULL AFTER purchase_id` (no existing cards modified) | **PASS** |
| **Subscriptions & Unconfigured Caps** | Lines 164–185 | 3 approved plans seeded (`₹99`/15%/5, `₹249`/20%/20, `₹599`/25%/75) with `monthly_discount_cap_inr = NULL` | **PASS** |
| **Backend PHP Query Alignment** | `public/api/*.php`, `public/api/lib/*.php` | Every table/column queried by `catalog.php`, `payments.php`, `card.php`, `admin.php`, `rate_limit.php`, `razorpay-order.php`, `razorpay-webhook.php` exists in the migration | **PASS** |
| **`AFTER <col>` Column Positioning** | Lines 15, 17, 315, 316, 320, 323 | Verified against `SMOOCHPAGE_FINAL_DATABASE.sql` (`category`, `price_inr`, `plan`, `template_slug`, `discount_paise`, `purchase_id`); *live `SHOW COLUMNS` on `u633762037_db` not directly executed here* | **PASS** *(conditional on `SMOOCHPAGE_FINAL_DATABASE.sql` parity)* |

---

## 2. Detailed SQL Line-by-Line Verification

### A. `templates` Extension & 11-Template Seeding (Lines 14–139)
- **Lines 14–29 (`ALTER TABLE templates`)**: Adds 15 storefront columns (`category_label`, `tagline`, `mrp_inr`, `discount_pct`, `rating`, `review_count`, `likes_count`, `badge`, `is_dark_special`, `coming_soon`, `gradient`, `accent`, `emoji`, `highlights_json`, `best_for_json`) using `ADD COLUMN IF NOT EXISTS`.
- **Lines 35–139 (`INSERT IGNORE INTO templates`)**: Inserts 11 canonical rows (`for-my-princess`, `birthday-special`, `loveflix`, `sweet-proposal`, `best-friend-box`, `memory-book`, `diwali-lights`, `seal-todo-sorry`, `miss-you-closer`, `thank-you-note`, `cheer-up-hug`). Because `templates` currently has `0` rows and all 11 `slug` and `template_key` values are unique, zero duplicate-key collisions or overwrites can occur.

### B. New Module 1 Tables (Lines 144–306)
1. **`card_unlock_attempts` (Lines 144–156)**: `attempt_key VARCHAR(96)` PK + indexes on `card_id`, `ip_hash`, `locked_until`.
2. **`subscription_plans` (Lines 164–185)**: `plan_code VARCHAR(32)` PK + `INSERT IGNORE` of `creator_starter`, `creator_pro`, `creator_premium` with `monthly_discount_cap_inr = NULL`.
3. **`template_entitlements` (Lines 190–209)**: `id VARCHAR(32)` PK, `uniq_tpl_entitlement_order (order_id)`, FKs to `users(id)` (`ON DELETE CASCADE`) and `orders(order_id)` (`ON DELETE SET NULL`).
4. **`subscriptions` (Lines 214–244)**: `id VARCHAR(32)` PK, `uniq_subscriptions_order (order_id)`, FKs to `users(id)`, `subscription_plans(plan_code)`, `orders(order_id)`.
5. **`subscription_discount_reservations` (Lines 250–268)**: `order_id VARCHAR(64)` PK, FKs to `orders(order_id)` and `subscriptions(id)` (`ON DELETE CASCADE`).
6. **`payment_reconciliations` (Lines 274–306)**: `id VARCHAR(32)` PK, unique `order_id`, `payment_id`, `refund_reference`; indexes `idx_prec_status_updated`, `idx_prec_lease`, `idx_prec_user`; FKs to `orders(order_id)` and `users(id)` (`ON DELETE RESTRICT`).

### C. `orders` & `cards` Additive Extensions (Lines 313–323)
- **Lines 313–320 (`ALTER TABLE orders`)**:
  - `MODIFY COLUMN status ENUM('created', 'paid', 'failed', 'refunded', 'reconciliation_required') NOT NULL DEFAULT 'created'`: Superset preserving `'created'` and `'paid'` values on `order_UBtbNPMNMXmIoU` and `order_UBtZEgxtrPPPFG`.
  - Adds `order_type` (`DEFAULT 'legacy_plan'`), `original_amount_paise`, `subscription_id`, `subscription_plan_code`, `subscription_discount_paise` (`DEFAULT 0`), and `discount_source` (`DEFAULT 'none'`).
- **Lines 322–323 (`ALTER TABLE cards`)**: Adds nullable `entitlement_source` (`DEFAULT NULL`).

---

## 3. Findings & Required SQL Corrections

- **Critical Findings:** None (**0**).
- **High Findings:** None (**0**).
- **Medium Findings:** None (**0**).
- **Low / Informational Observations:**
  1. **Implicit DDL Commits**: Every `CREATE TABLE` and `ALTER TABLE` statement in MariaDB executes an implicit commit and cannot be rolled back automatically via `ROLLBACK;`. Full phpMyAdmin SQL export is mandatory before import.
  2. **Legacy `cards` Relationship Check**: `cards.id` is `VARCHAR(16)` (no FK in `module-1-database-migration.sql` references `cards.id`, preventing any length/type mismatch).
- **Required SQL Corrections:** **None** — `project-audit/module-1-database-migration.sql` can be imported cleanly as written on `12.3.4-MariaDB-log`.

---

## 4. Safe Execution Order & Partial-Failure Recovery

### Execution Order
1. Export a **full phpMyAdmin backup** of `u633762037_db` (SQL format, Structure + Data) and verify the downloaded `.sql` file is non-empty.
2. In phpMyAdmin -> select `u633762037_db` -> **Import** `project-audit/module-1-database-migration.sql` -> click **Go**.
3. Run the Post-Migration Verification Queries (Section 5).
4. Verify live `https://smoochpage.store/api/templates.php` now returns `"source": "mysql"` and `total: 11`.

### Partial-Failure Recovery
- Because every `CREATE TABLE`, `ALTER TABLE ... ADD COLUMN`, and `INSERT` uses `IF NOT EXISTS` / `INSERT IGNORE` (and `MODIFY COLUMN status` is idempotent), if execution stops partway due to a transient error, resolve the error and **re-run `module-1-database-migration.sql`** from the top, OR restore `u633762037_db` from the pre-migration `.sql` backup.

---

## 5. Post-Migration Verification Queries (Run After Import)

```sql
-- 1. Expect 21 tables (15 existing + 6 new)
SELECT COUNT(*) AS table_count
FROM information_schema.TABLES
WHERE TABLE_SCHEMA = 'u633762037_db';

-- 2. Expect 11 canonical templates (4 free, 7 paid)
SELECT `slug`, `template_key`, `price_inr`, `is_pro`, `is_active`, `sort_order`
FROM `templates`
ORDER BY `sort_order` ASC;

-- 3. Expect 3 subscription plans with NULL caps
SELECT `plan_code`, `price_inr`, `discount_percent`, `monthly_redemption_limit`, `monthly_discount_cap_inr`
FROM `subscription_plans`
ORDER BY `sort_order` ASC;

-- 4. Confirm both existing legacy orders are untouched and typed as 'legacy_plan'
SELECT `order_id`, `plan`, `order_type`, `status`, `amount_paise`
FROM `orders`
WHERE `order_id` IN ('order_UBtbNPMNMXmIoU', 'order_UBtZEgxtrPPPFG');
```

---

## 6. Final Recommendation

**SAFE TO IMPORT**
