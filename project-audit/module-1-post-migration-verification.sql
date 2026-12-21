-- ============================================================================
-- SmoochPage 2.0 — Module 1 Post-Migration Verification Script (READ-ONLY)
-- Target: u633762037_db (12.3.4-MariaDB-log) via Hostinger phpMyAdmin
-- SAFETY: STRICTLY SELECT STATEMENTS ONLY. ZERO WRITE/DDL OPERATIONS.
-- ============================================================================

-- ----------------------------------------------------------------------------
-- SECTION 1: Database Version & Total Table Count (Expect: 21 tables)
-- ----------------------------------------------------------------------------
SELECT
  DATABASE() AS current_db,
  VERSION() AS server_version,
  (SELECT COUNT(*) FROM information_schema.TABLES WHERE TABLE_SCHEMA = DATABASE()) AS total_table_count;

-- ----------------------------------------------------------------------------
-- SECTION 2: All 6 Module 1 Tables — Existence, Engine & Collation
-- Expected: 6 rows, all ENGINE = 'InnoDB', TABLE_COLLATION = 'utf8mb4_unicode_ci'
-- ----------------------------------------------------------------------------
SELECT
  TABLE_NAME,
  ENGINE,
  TABLE_COLLATION,
  TABLE_ROWS
FROM information_schema.TABLES
WHERE TABLE_SCHEMA = DATABASE()
  AND TABLE_NAME IN (
    'subscription_plans',
    'subscriptions',
    'subscription_discount_reservations',
    'template_entitlements',
    'payment_reconciliations',
    'card_unlock_attempts'
  )
ORDER BY TABLE_NAME ASC;

-- ----------------------------------------------------------------------------
-- SECTION 3: Full Column Definitions for All 6 New Module 1 Tables
-- Verify exact names, types, nullability, defaults (incl. lease_token & lease_expires_at)
-- ----------------------------------------------------------------------------
SELECT
  TABLE_NAME,
  ORDINAL_POSITION,
  COLUMN_NAME,
  COLUMN_TYPE,
  IS_NULLABLE,
  COLUMN_DEFAULT,
  CHARACTER_SET_NAME,
  COLLATION_NAME
FROM information_schema.COLUMNS
WHERE TABLE_SCHEMA = DATABASE()
  AND TABLE_NAME IN (
    'subscription_plans',
    'subscriptions',
    'subscription_discount_reservations',
    'template_entitlements',
    'payment_reconciliations',
    'card_unlock_attempts'
  )
ORDER BY TABLE_NAME ASC, ORDINAL_POSITION ASC;

-- ----------------------------------------------------------------------------
-- SECTION 4: Verify All 15 Storefront Metadata Columns Added to `templates`
-- Expected: 15 rows returned (count = 15)
-- ----------------------------------------------------------------------------
SELECT
  ORDINAL_POSITION,
  COLUMN_NAME,
  COLUMN_TYPE,
  IS_NULLABLE,
  COLUMN_DEFAULT,
  COLLATION_NAME
FROM information_schema.COLUMNS
WHERE TABLE_SCHEMA = DATABASE()
  AND TABLE_NAME = 'templates'
  AND COLUMN_NAME IN (
    'category_label',
    'tagline',
    'mrp_inr',
    'discount_pct',
    'rating',
    'review_count',
    'likes_count',
    'badge',
    'is_dark_special',
    'coming_soon',
    'gradient',
    'accent',
    'emoji',
    'highlights_json',
    'best_for_json'
  )
ORDER BY ORDINAL_POSITION ASC;

-- ----------------------------------------------------------------------------
-- SECTION 5: Verify `orders` Expanded Status ENUM + 6 Module 1 Columns
-- Expected: 7 rows returned
--   status ENUM('created','paid','failed','refunded','reconciliation_required')
--   order_type DEFAULT 'legacy_plan'
--   original_amount_paise NULL
--   subscription_id NULL
--   subscription_plan_code NULL
--   subscription_discount_paise DEFAULT '0'
--   discount_source DEFAULT 'none'
-- ----------------------------------------------------------------------------
SELECT
  ORDINAL_POSITION,
  COLUMN_NAME,
  COLUMN_TYPE,
  IS_NULLABLE,
  COLUMN_DEFAULT,
  COLLATION_NAME
FROM information_schema.COLUMNS
WHERE TABLE_SCHEMA = DATABASE()
  AND TABLE_NAME = 'orders'
  AND COLUMN_NAME IN (
    'status',
    'order_type',
    'original_amount_paise',
    'subscription_id',
    'subscription_plan_code',
    'subscription_discount_paise',
    'discount_source'
  )
ORDER BY ORDINAL_POSITION ASC;

-- ----------------------------------------------------------------------------
-- SECTION 6: Verify `cards.entitlement_source` Column
-- Expected: 1 row — ENUM('free_template','template_purchase','legacy_credit'), NULL
-- ----------------------------------------------------------------------------
SELECT
  ORDINAL_POSITION,
  COLUMN_NAME,
  COLUMN_TYPE,
  IS_NULLABLE,
  COLUMN_DEFAULT,
  COLLATION_NAME
FROM information_schema.COLUMNS
WHERE TABLE_SCHEMA = DATABASE()
  AND TABLE_NAME = 'cards'
  AND COLUMN_NAME = 'entitlement_source';

-- ----------------------------------------------------------------------------
-- SECTION 7: Verify Foreign Keys (Referential Integrity & Delete/Update Rules)
-- Expected: 9 FK constraints across the 4 FK-bearing new tables
-- ----------------------------------------------------------------------------
SELECT
  k.TABLE_NAME,
  k.CONSTRAINT_NAME,
  k.COLUMN_NAME,
  k.REFERENCED_TABLE_NAME,
  k.REFERENCED_COLUMN_NAME,
  rc.UPDATE_RULE,
  rc.DELETE_RULE
FROM information_schema.KEY_COLUMN_USAGE k
INNER JOIN information_schema.REFERENTIAL_CONSTRAINTS rc
  ON rc.CONSTRAINT_SCHEMA = k.TABLE_SCHEMA
  AND rc.TABLE_NAME = k.TABLE_NAME
  AND rc.CONSTRAINT_NAME = k.CONSTRAINT_NAME
WHERE k.TABLE_SCHEMA = DATABASE()
  AND k.REFERENCED_TABLE_NAME IS NOT NULL
  AND k.TABLE_NAME IN (
    'template_entitlements',
    'subscriptions',
    'subscription_discount_reservations',
    'payment_reconciliations'
  )
ORDER BY k.TABLE_NAME ASC, k.CONSTRAINT_NAME ASC;

-- ----------------------------------------------------------------------------
-- SECTION 8: Verify Indexes & Unique Constraints on Module 1 Tables + `templates`
-- ----------------------------------------------------------------------------
SELECT
  TABLE_NAME,
  INDEX_NAME,
  NON_UNIQUE,
  SEQ_IN_INDEX,
  COLUMN_NAME
FROM information_schema.STATISTICS
WHERE TABLE_SCHEMA = DATABASE()
  AND TABLE_NAME IN (
    'templates',
    'subscription_plans',
    'subscriptions',
    'subscription_discount_reservations',
    'template_entitlements',
    'payment_reconciliations',
    'card_unlock_attempts'
  )
ORDER BY TABLE_NAME ASC, INDEX_NAME ASC, SEQ_IN_INDEX ASC;

-- ----------------------------------------------------------------------------
-- SECTION 9: Verify All 11 Canonical `templates` Rows & Summary Counts
-- Expected: total = 11, free_count = 4, paid_count = 7, active_count = 11
-- ----------------------------------------------------------------------------
SELECT
  COUNT(*) AS total_templates,
  SUM(CASE WHEN `price_inr` = 0 AND `is_pro` = 0 THEN 1 ELSE 0 END) AS free_count,
  SUM(CASE WHEN `price_inr` > 0 AND `is_pro` = 1 THEN 1 ELSE 0 END) AS paid_count,
  SUM(CASE WHEN `is_active` = 1 THEN 1 ELSE 0 END) AS active_count
FROM `templates`;

SELECT
  `slug`,
  `template_key`,
  `title`,
  `category`,
  `price_inr`,
  `mrp_inr`,
  `is_pro`,
  `is_active`,
  `sort_order`,
  `badge`
FROM `templates`
ORDER BY `sort_order` ASC;

-- ----------------------------------------------------------------------------
-- SECTION 10: Verify 3 Paid Subscription Plans & Unconfigured NULL Discount Caps
-- Expected: 3 rows — Starter (99/15/5/NULL), Pro (249/20/20/NULL), Premium (599/25/75/NULL)
-- ----------------------------------------------------------------------------
SELECT
  COUNT(*) AS total_plans,
  SUM(CASE WHEN `price_inr` > 0 THEN 1 ELSE 0 END) AS paid_plans,
  SUM(CASE WHEN `monthly_discount_cap_inr` IS NULL THEN 1 ELSE 0 END) AS unconfigured_cap_count
FROM `subscription_plans`;

SELECT
  `plan_code`,
  `name`,
  `price_inr`,
  `billing_interval`,
  `discount_percent`,
  `monthly_redemption_limit`,
  `monthly_discount_cap_inr`,
  `is_active`,
  `sort_order`
FROM `subscription_plans`
ORDER BY `sort_order` ASC;

-- ----------------------------------------------------------------------------
-- SECTION 11: Verify Existing Legacy Orders Remain Intact
-- Expected:
--   order_UBtbNPMNMXmIoU -> plan='pro_card', status='paid',    order_type='legacy_plan'
--   order_UBtZEgxtrPPPFG -> plan='pro_card', status='created', order_type='legacy_plan'
-- ----------------------------------------------------------------------------
SELECT
  `order_id`,
  `user_id`,
  `plan`,
  `order_type`,
  `status`,
  `amount_paise`,
  `discount_paise`,
  `discount_source`,
  `subscription_id`,
  `subscription_discount_paise`,
  `original_amount_paise`,
  `payment_id`,
  `created_at`,
  `paid_at`
FROM `orders`
WHERE `order_id` IN ('order_UBtbNPMNMXmIoU', 'order_UBtZEgxtrPPPFG')
ORDER BY `order_id` ASC;

SELECT `status`, `order_type`, `plan`, COUNT(*) AS order_count
FROM `orders`
GROUP BY `status`, `order_type`, `plan`
ORDER BY `status` ASC;

-- ----------------------------------------------------------------------------
-- SECTION 12: Table Row-Count Snapshot (Core + New Module 1 Tables)
-- ----------------------------------------------------------------------------
SELECT 'users' AS table_name, COUNT(*) AS row_count FROM `users`
UNION ALL SELECT 'orders', COUNT(*) FROM `orders`
UNION ALL SELECT 'purchases', COUNT(*) FROM `purchases`
UNION ALL SELECT 'cards', COUNT(*) FROM `cards`
UNION ALL SELECT 'credit_transactions', COUNT(*) FROM `credit_transactions`
UNION ALL SELECT 'templates', COUNT(*) FROM `templates`
UNION ALL SELECT 'subscription_plans', COUNT(*) FROM `subscription_plans`
UNION ALL SELECT 'subscriptions', COUNT(*) FROM `subscriptions`
UNION ALL SELECT 'subscription_discount_reservations', COUNT(*) FROM `subscription_discount_reservations`
UNION ALL SELECT 'template_entitlements', COUNT(*) FROM `template_entitlements`
UNION ALL SELECT 'payment_reconciliations', COUNT(*) FROM `payment_reconciliations`
UNION ALL SELECT 'card_unlock_attempts', COUNT(*) FROM `card_unlock_attempts`;
