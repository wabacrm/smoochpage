-- ============================================================================
-- SmoochPage Phase 2.1 — Staging Verification Script (u633762037_test ONLY)
-- Run AFTER importing phase-2-email-automation-migration.sql on u633762037_test.
-- Uses ROLLBACK for synthetic test rows so staging stays clean.
-- ============================================================================

-- 1. Verify MariaDB version & active database (must be u633762037_test)
SELECT VERSION() AS mariadb_version, DATABASE() AS active_database;

-- 2. Verify all 6 Phase 2 tables exist with InnoDB & utf8mb4_unicode_ci
SELECT TABLE_NAME, ENGINE, TABLE_COLLATION
FROM INFORMATION_SCHEMA.TABLES
WHERE TABLE_SCHEMA = DATABASE()
  AND TABLE_NAME IN (
    'email_templates',
    'email_automation_rules',
    'email_preferences',
    'email_suppressions',
    'email_campaigns',
    'email_queue'
  )
ORDER BY TABLE_NAME;

-- 3. Verify key columns & types
SELECT TABLE_NAME, COLUMN_NAME, COLUMN_TYPE, IS_NULLABLE, COLUMN_DEFAULT
FROM INFORMATION_SCHEMA.COLUMNS
WHERE TABLE_SCHEMA = DATABASE()
  AND TABLE_NAME IN ('email_queue', 'email_preferences', 'email_automation_rules', 'email_templates')
  AND COLUMN_NAME IN (
    'idempotency_key', 'status', 'lease_expires_at', 'worker_token',
    'marketing_enabled', 'unsubscribe_token_hash', 'delay_seconds', 'category'
  )
ORDER BY TABLE_NAME, COLUMN_NAME;

-- 4. Verify required indexes & unique constraints
SELECT TABLE_NAME, INDEX_NAME, NON_UNIQUE, GROUP_CONCAT(COLUMN_NAME ORDER BY SEQ_IN_INDEX) AS cols
FROM INFORMATION_SCHEMA.STATISTICS
WHERE TABLE_SCHEMA = DATABASE()
  AND TABLE_NAME IN ('email_queue', 'email_preferences', 'email_automation_rules', 'email_suppressions', 'email_campaigns', 'email_templates')
GROUP BY TABLE_NAME, INDEX_NAME, NON_UNIQUE
ORDER BY TABLE_NAME, INDEX_NAME;

-- 5. Verify seeded templates & rules counts (expect >= 10 templates, >= 10 rules)
SELECT COUNT(*) AS seeded_templates_count FROM email_templates;
SELECT COUNT(*) AS seeded_rules_count FROM email_automation_rules;

-- 6. Verify subscription lifecycle & abandoned-cart SELECT queries execute cleanly
SELECT COUNT(*) AS active_expiring_candidates
FROM subscriptions s
INNER JOIN users u ON u.id = s.user_id
WHERE s.status = 'active'
  AND s.cycle_end > UNIX_TIMESTAMP()
  AND s.cycle_end <= UNIX_TIMESTAMP() + 259200;

SELECT COUNT(*) AS open_abandoned_cart_candidates
FROM orders o
WHERE o.status = 'created' AND o.user_email != '';

-- 7. Transactional write/claim/consent/suppression smoke test (rolled back cleanly)
START TRANSACTION;

INSERT INTO email_preferences (
  user_id, email, marketing_enabled, consent_source, consent_at, unsubscribed_at, unsubscribe_token_hash, updated_at
) VALUES (
  'usr_stg_test1', 'stg-test@example.com', 0, 'none', NULL, NULL, SHA2('stg-token-sample', 256), UNIX_TIMESTAMP()
);

INSERT INTO email_suppressions (email, scope, reason, source, created_at)
VALUES ('stg-test@example.com', 'marketing', 'staging_check', 'test_script', UNIX_TIMESTAMP());

INSERT INTO email_queue (
  id, idempotency_key, event_name, event_id, user_id, recipient_email, template_key,
  category, subject, payload_json, status, attempts, max_attempts, scheduled_at, created_at, updated_at
) VALUES (
  'emlq_stgtest1', 'stg_rule:stg_evt_1', 'user.registered', 'stg_evt_1', 'usr_stg_test1',
  'stg-test@example.com', 'welcome_user', 'transactional', 'Staging Test', '{}',
  'pending', 0, 3, UNIX_TIMESTAMP(), UNIX_TIMESTAMP(), UNIX_TIMESTAMP()
);

UPDATE email_queue
SET status = 'processing', worker_token = 'wrk_stg', lease_expires_at = UNIX_TIMESTAMP() + 120, updated_at = UNIX_TIMESTAMP()
WHERE id = 'emlq_stgtest1' AND status = 'pending';

SELECT id, status, worker_token FROM email_queue WHERE id = 'emlq_stgtest1';

ROLLBACK;
