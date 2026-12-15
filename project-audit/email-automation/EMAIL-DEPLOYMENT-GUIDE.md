# SmoochPage Phase 2 — Deployment & Hostinger Cron Guide

## 1. Database Migration (Manual Pre-Deploy / Deploy Step)
Import `project-audit/phase-2-email-automation-migration.sql` via Hostinger phpMyAdmin into `u633762037_db` (additive `CREATE TABLE IF NOT EXISTS` + `INSERT IGNORE` seeds; safe to re-run, preserves `email_logs`).

## 2. Configuration
- Existing SMTP secrets (`SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`) in `config.php` / `smoochpage-config.php` continue to power `sendSmtpEmail()`.
- Optional: set `CRON_SECRET` in server config only if triggering `/cron/process-email-queue.php` over HTTP. CLI execution does not require an HTTP secret.

## 3. Recommended Hostinger Cron Job (Do NOT schedule automatically during dev)
- **Frequency:** Every 2–5 minutes (`*/5 * * * *`)
- **Command:** Verify PHP binary path in Hostinger hPanel (`which php` or `/usr/bin/php`), then run:
  `php /home/<USER>/public_html/cron/process-email-queue.php >> /home/<USER>/email-cron.log 2>&1`
- **Rollback:** Disable the cron job in hPanel; existing purchases, auth, and cards remain unaffected.
