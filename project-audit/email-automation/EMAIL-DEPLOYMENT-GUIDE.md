# SmoochPage Phase 2.1 — Deployment & Rollback Guide

## 1. Rollout Order Rationale (Migration-Before-Code)
Execute the **additive DB migration before deploying code**: `phase-2-email-automation-migration.sql` uses `CREATE TABLE IF NOT EXISTS` and `INSERT IGNORE`, so existing production code is unaffected, and the newly deployed PHP endpoints immediately find all 6 `email_*` tables ready on first request. Activate the Hostinger cron **only after** code deployment, migration verification, and an explicit `[TEST]` email pass.

## 2. Pre-Deployment Database Backup (Mandatory)
Export a full SQL backup of `u633762037_db` in Hostinger phpMyAdmin and verify the `.sql` file is non-empty before importing any migration.

## 3. Database Migration
Import `project-audit/phase-2-email-automation-migration.sql` via phpMyAdmin into `u633762037_db` (additive `CREATE TABLE IF NOT EXISTS` + `INSERT IGNORE` seeds; preserves `email_logs` and all existing data).

### Verification Queries
```sql
SHOW TABLES LIKE 'email_%';
SELECT template_key, category, is_active FROM email_templates;
SELECT rule_key, event_name, is_active, delay_seconds FROM email_automation_rules;
```

## 3. Configuration & Hostinger Cron Setup (After Deploy Only)
- Verify existing SMTP credentials (`SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`) in `config.php` / `smoochpage-config.php`.
- Optional: add `CRON_SECRET` only if triggering `/cron/process-email-queue.php` via HTTP.
- Verify PHP binary path in Hostinger hPanel (`which php`), then schedule every 5 minutes (`*/5 * * * *`):
  `php /home/<USER>/public_html/cron/process-email-queue.php >> /home/<USER>/email-cron.log 2>&1`

## 4. Post-Deploy Smoke Test
1. Sign in as admin on `/admin` → `Email & Automation` → confirm Overview metrics load and `Tables Ready`.
2. Preview a template and send a `[TEST]` email to the admin address.
3. Verify `GET /api/email-unsubscribe.php?token=test` renders confirmation form without errors.

## 5. Rollback Procedure
- **Immediate:** Disable the cron job in Hostinger hPanel; set `is_active = 0` on `email_automation_rules`. Purchases, auth, and cards remain unaffected.
- **Schema rollback (only if reverting completely):**
  `DROP TABLE IF EXISTS email_queue, email_campaigns, email_suppressions, email_preferences, email_automation_rules, email_templates;`
