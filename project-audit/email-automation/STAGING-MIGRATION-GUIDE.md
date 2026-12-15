# SmoochPage — Hostinger Staging Database Migration Guide (`u633762037_test`)

> **Target:** Staging database `u633762037_test` ONLY.  
> **NEVER** execute staging verification or rollback scripts against production `u633762037_db`.

## 1. Compatibility Assessment (`phase-2-email-automation-migration.sql`)
- **Engine & Collation:** `InnoDB`, `utf8mb4`, `utf8mb4_unicode_ci` — matches Hostinger MariaDB `12.3.4-MariaDB-log`.
- **Index Limits:** Largest indexed string column is `VARCHAR(190)` (`760` bytes under 4-byte `utf8mb4`), safely within InnoDB limits.
- **Idempotency:** Uses `CREATE TABLE IF NOT EXISTS` (6 tables: `email_templates`, `email_automation_rules`, `email_preferences`, `email_suppressions`, `email_campaigns`, `email_queue`) and `INSERT IGNORE INTO` (10 default templates, 10 default rules).
- **Timestamps:** `INT UNSIGNED` Unix timestamps (`UNIX_TIMESTAMP()`), matching `users`, `orders`, `subscriptions`, and `email_logs`.

## 2. Prerequisites for `u633762037_test`
1. Inspect `u633762037_test` first (`SHOW TABLES;`).
2. `phase-2-email-automation-migration.sql` creates standalone tables with no DDL foreign keys, so it can run on an empty DB. **However**, `STAGING-VERIFICATION.sql` and runtime PHP queries (`email_engine.php`, `email-admin.php`) join against `users`, `orders`, `subscriptions`, `template_entitlements`, `email_logs`, and `admin_audit_logs`.
3. If `u633762037_test` is empty, import `project-audit/SMOOCHPAGE_FINAL_DATABASE.sql` and `project-audit/module-1-database-migration.sql` into `u633762037_test` first (never from/onto `u633762037_db` writes).

## 3. Option A — phpMyAdmin Staging Procedure (Recommended)
1. Open Hostinger **phpMyAdmin** and select **`u633762037_test`** in the left sidebar (confirm header shows `Database: u633762037_test`).
2. Run `SHOW TABLES;` to confirm prerequisites.
3. Click **Import** → choose `project-audit/phase-2-email-automation-migration.sql` → **Go**. Confirm zero SQL errors.
4. Open the **SQL** tab on `u633762037_test` and execute `project-audit/email-automation/STAGING-VERIFICATION.sql`.
5. Confirm all checks return expected counts and zero errors (transactional test writes inside `STAGING-VERIFICATION.sql` roll back cleanly).

## 4. Option B — Optional Local CLI via Environment Variables
Local `mysql` CLI (`Ver 9.5.0`) is installed, but Hostinger blocks remote MySQL unless your IP is allowlisted in **Hostinger hPanel → Databases → Remote MySQL**. Never commit credentials to the repository:
```bash
export STAGING_DB_HOST="<hostinger-mysql-host>"
export STAGING_DB_NAME="u633762037_test"
export STAGING_DB_USER="<staging-user>"
read -s -p "Staging DB Password: " STAGING_DB_PASS && echo
mysql -h "$STAGING_DB_HOST" -u "$STAGING_DB_USER" -p"$STAGING_DB_PASS" "$STAGING_DB_NAME" < project-audit/phase-2-email-automation-migration.sql
mysql -h "$STAGING_DB_HOST" -u "$STAGING_DB_USER" -p"$STAGING_DB_PASS" "$STAGING_DB_NAME" < project-audit/email-automation/STAGING-VERIFICATION.sql
unset STAGING_DB_PASS
```
