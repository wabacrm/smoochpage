-- ============================================================================
-- SmoochPage — STAGING ONLY Starlight Rollback (u633762037_test)
-- WARNING: Staging rollback only. Do NOT run against production `u633762037_db`.
-- ============================================================================

SELECT DATABASE() AS verify_this_is_u633762037_test;

DELETE FROM `templates` WHERE `slug` = 'birthday-starlight-keepsake';
