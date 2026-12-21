-- ============================================================================
-- SmoochPage — Module 1 One-Session Read-Only Verification SQL
-- Strictly READ-ONLY (SELECT statements only — zero writes, zero schema edits).
-- Database: u633762037_db (Hostinger MariaDB, phpMyAdmin -> SQL tab)
--
-- Privacy / Safety Rules:
--   - Do NOT share user_email, firebase_uid, user_id, razorpay_signature,
--     payload_json, to_name, from_name, or passcode_hash.
--   - All queries below intentionally exclude PII and secret columns.
--   - Replace placeholders ONLY in your phpMyAdmin session:
--       <ORDER_ID_MISS_25>  : Original ₹25 Miss You Closer order_... ID
--       <ORDER_ID_FAILED>   : New separate failed Test Mode order_... ID (Phase D)
--       <ORDER_ID_REFUND>   : New separate refunded Test Mode order_... ID (Phase E)
--       <ORDER_ID_PARTIAL>  : Optional 3rd order_... ID if testing partial refund
-- ============================================================================

-- ----------------------------------------------------------------------------
-- SECTION 1: Overall Table Counts & Config Baseline (No PII)
-- ----------------------------------------------------------------------------
SELECT 'templates' AS table_name, COUNT(*) AS row_count FROM templates
UNION ALL SELECT 'subscription_plans', COUNT(*) FROM subscription_plans
UNION ALL SELECT 'orders', COUNT(*) FROM orders
UNION ALL SELECT 'template_entitlements', COUNT(*) FROM template_entitlements
UNION ALL SELECT 'payment_webhook_logs', COUNT(*) FROM payment_webhook_logs
UNION ALL SELECT 'payment_reconciliations', COUNT(*) FROM payment_reconciliations
UNION ALL SELECT 'subscriptions', COUNT(*) FROM subscriptions
UNION ALL SELECT 'subscription_discount_reservations', COUNT(*) FROM subscription_discount_reservations
UNION ALL SELECT 'purchases', COUNT(*) FROM purchases
UNION ALL SELECT 'credit_transactions', COUNT(*) FROM credit_transactions
UNION ALL SELECT 'cards', COUNT(*) FROM cards
UNION ALL SELECT 'card_unlock_attempts', COUNT(*) FROM card_unlock_attempts;

-- Subscription plans & NULL monthly discount caps (all 3 must remain NULL)
SELECT plan_code, name, price_inr, discount_percent, monthly_redemption_limit,
       monthly_discount_cap_inr, is_active, sort_order
FROM subscription_plans
ORDER BY sort_order ASC;

-- Verify orders.status ENUM includes 'reconciliation_required'
SELECT COLUMN_TYPE,
       (COLUMN_TYPE LIKE '%reconciliation_required%') AS has_reconciliation_required,
       LENGTH(COLUMN_TYPE) AS enum_def_length
FROM information_schema.COLUMNS
WHERE TABLE_SCHEMA = DATABASE()
  AND TABLE_NAME = 'orders'
  AND COLUMN_NAME = 'status';

-- Order counts grouped by status & order_type
SELECT order_type, status, COUNT(*) AS row_count
FROM orders
GROUP BY order_type, status
ORDER BY order_type, status;

-- Legacy orders preservation check (must remain intact)
SELECT order_id, order_type, plan, amount_paise, currency, status,
       (payment_id IS NOT NULL) AS has_payment_id
FROM orders
WHERE order_id IN ('order_UBtbNPMNMXmIoU', 'order_UBtZEgxtrPPPFG')
ORDER BY order_id;

-- ----------------------------------------------------------------------------
-- SECTION 2: Original ₹25 Miss You Closer Order (Before & After Replay)
-- Expected: 1 paid template order, 2500 paise, slug='miss-you-closer',
--           1 active entitlement, 0 legacy purchases, 0 credit_transactions,
--           0 subscriptions, 0 reconciliations.
-- ----------------------------------------------------------------------------
SELECT order_id, order_type, plan, template_slug, amount_paise, currency,
       status, payment_id, (paid_at IS NOT NULL) AS has_paid_at, created_at, paid_at
FROM orders
WHERE order_id = '<ORDER_ID_MISS_25>';

SELECT id AS entitlement_id, order_id, template_slug, template_key,
       source, status, granted_at
FROM template_entitlements
WHERE order_id = '<ORDER_ID_MISS_25>';

SELECT COUNT(*) AS entitlement_row_count
FROM template_entitlements
WHERE order_id = '<ORDER_ID_MISS_25>';

SELECT id AS webhook_log_id, event_id, event_type, order_id, payment_id,
       signature_valid, processed_status, created_at
FROM payment_webhook_logs
WHERE order_id = '<ORDER_ID_MISS_25>'
ORDER BY created_at ASC;

SELECT event_type, signature_valid, processed_status, COUNT(*) AS log_rows,
       COUNT(DISTINCT event_id) AS distinct_event_ids
FROM payment_webhook_logs
WHERE order_id = '<ORDER_ID_MISS_25>'
GROUP BY event_type, signature_valid, processed_status;

-- Published card check for template='miss' (no PII, no payload, no names)
SELECT id AS card_id, template_key, entitlement_source, is_active,
       (passcode_hash IS NOT NULL) AS has_passcode_hash,
       opens_count, visits_count, created_at, updated_at
FROM cards
WHERE template_key = 'miss'
ORDER BY created_at DESC
LIMIT 10;

-- Confirm ZERO unintended legacy credits, subscriptions, or reconciliations
SELECT COUNT(*) AS legacy_purchase_rows FROM purchases WHERE order_id = '<ORDER_ID_MISS_25>';
SELECT COUNT(*) AS credit_tx_rows FROM credit_transactions WHERE order_id = '<ORDER_ID_MISS_25>';
SELECT COUNT(*) AS subscription_rows FROM subscriptions WHERE order_id = '<ORDER_ID_MISS_25>';
SELECT COUNT(*) AS reconciliation_rows FROM payment_reconciliations WHERE order_id = '<ORDER_ID_MISS_25>';

-- ----------------------------------------------------------------------------
-- SECTION 3: Phase D — Separate Failed Test Mode Order
-- Expected: status='failed', failure_reason populated, 0 entitlements,
--           0 purchases, 0 credit_transactions, 0 subscriptions,
--           valid payment.failed webhook (signature_valid=1, processed_status='processed').
-- ----------------------------------------------------------------------------
SELECT order_id, order_type, plan, template_slug, amount_paise, currency,
       status, payment_id, failure_reason, (paid_at IS NOT NULL) AS has_paid_at
FROM orders
WHERE order_id = '<ORDER_ID_FAILED>';

SELECT COUNT(*) AS failed_order_entitlements
FROM template_entitlements
WHERE order_id = '<ORDER_ID_FAILED>';

SELECT id AS webhook_log_id, event_id, event_type, order_id, payment_id,
       signature_valid, processed_status
FROM payment_webhook_logs
WHERE order_id = '<ORDER_ID_FAILED>'
ORDER BY created_at ASC;

SELECT COUNT(*) AS failed_order_reservations
FROM subscription_discount_reservations
WHERE order_id = '<ORDER_ID_FAILED>';

-- ----------------------------------------------------------------------------
-- SECTION 4: Phase E — Separate Full-Refund Test Mode Order
-- Expected: status='refunded', entitlement status='refunded',
--           refund.processed webhook signature_valid=1 & processed_status='processed',
--           published cards row (if any created) remains is_active=1.
-- ----------------------------------------------------------------------------
SELECT order_id, order_type, plan, template_slug, amount_paise, currency,
       status, payment_id, (paid_at IS NOT NULL) AS has_paid_at
FROM orders
WHERE order_id = '<ORDER_ID_REFUND>';

SELECT id AS entitlement_id, order_id, template_slug, template_key, source, status
FROM template_entitlements
WHERE order_id = '<ORDER_ID_REFUND>';

SELECT id AS webhook_log_id, event_id, event_type, order_id, payment_id,
       signature_valid, processed_status
FROM payment_webhook_logs
WHERE order_id = '<ORDER_ID_REFUND>'
ORDER BY created_at ASC;

SELECT id AS rec_id, order_id, payment_id, amount_paise, currency,
       reason, status, refund_reference, provider_refund_id,
       refunded_amount_paise, attempt_count,
       (lease_token IS NOT NULL) AS has_active_lease, resolved_at
FROM payment_reconciliations
WHERE order_id = '<ORDER_ID_REFUND>';

-- Optional: Check 3rd order if you separately tested a PARTIAL refund
-- Expected on partial refund: order remains 'paid', entitlement remains 'active'.
SELECT order_id, status, amount_paise, payment_id
FROM orders
WHERE order_id = '<ORDER_ID_PARTIAL>';

SELECT id AS entitlement_id, order_id, status
FROM template_entitlements
WHERE order_id = '<ORDER_ID_PARTIAL>';

-- ----------------------------------------------------------------------------
-- SECTION 5: Global Duplicate / Integrity Sanity Checks (No PII)
-- Expected: all 4 queries below return 0 rows!
-- ----------------------------------------------------------------------------
-- Duplicate active entitlements per order
SELECT order_id, COUNT(*) AS cnt
FROM template_entitlements
WHERE order_id IS NOT NULL
GROUP BY order_id
HAVING COUNT(*) > 1;

-- Duplicate non-NULL webhook event IDs
SELECT event_id, COUNT(*) AS cnt
FROM payment_webhook_logs
WHERE event_id IS NOT NULL
GROUP BY event_id
HAVING COUNT(*) > 1;

-- Duplicate reconciliation rows per order
SELECT order_id, COUNT(*) AS cnt
FROM payment_reconciliations
GROUP BY order_id
HAVING COUNT(*) > 1;

-- Unintended active subscriptions (must be 0 while discount caps remain NULL)
SELECT id AS sub_id, plan_code, order_id, status, monthly_discount_cap_paise
FROM subscriptions
WHERE status = 'active';
