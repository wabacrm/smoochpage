-- ============================================================================
-- SmoochPage Phase 2.1 — STAGING ONLY Rollback Script (u633762037_test)
-- WARNING: DESTRUCTIVE OPERATION — DROPS ALL 6 PHASE 2 EMAIL TABLES & DATA.
-- NEVER execute this script against production database `u633762037_db`.
-- ============================================================================

-- Safety check: inspect current database before running DROP statements manually
SELECT DATABASE() AS verify_this_is_u633762037_test;

DROP TABLE IF EXISTS `email_queue`;
DROP TABLE IF EXISTS `email_campaigns`;
DROP TABLE IF EXISTS `email_suppressions`;
DROP TABLE IF EXISTS `email_preferences`;
DROP TABLE IF EXISTS `email_automation_rules`;
DROP TABLE IF EXISTS `email_templates`;
