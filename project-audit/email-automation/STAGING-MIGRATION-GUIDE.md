# SmoochPage — Hostinger Staging Database Migration Guide (`u633762037_test`)

> **Target:** Staging database `u633762037_test` ONLY.  
> **NEVER** execute staging verification or rollback scripts against production `u633762037_db`.

## 1. Compatibility Assessment (`phase-2-email-automation-migration.sql`)
- **Engine & Collation:** `InnoDB`, `utf8mb4`, `utf8mb4_unicode_ci` — matches Hostinger MariaDB `12.3.4-MariaDB-log`.
- **Index Limits:** Largest indexed string column is `VARCHAR(190)` (`760` bytes under 4-byte `utf8mb4`), safely within InnoDB limits.
- **Idempotency:** Uses `CREATE TABLE IF NOT EXISTS` (6 tables: `email_templates`, `email_automation_rules`, `email_preferences`, `email_suppressions`, `email_campaigns`, `email_queue`) and `INSERT IGNORE INTO` (10 default templates, 10 default rules).
- **Timestamps:** `INT UNSIGNED` Unix timestamps (`UNIX_TIMESTAMP()`), matching `users`, `orders`, `subscriptions`, and `email_logs`.

## 2. Verified SQL Safety & Dependency Order (`u633762037_test`)
- **`project-audit/SMOOCHPAGE_FINAL_DATABASE.sql` (330 lines):** **Schema-only** (`CREATE TABLE IF NOT EXISTS` for 15 base tables). Zero `INSERT`, `UPDATE`, `DELETE`, customer records, payment rows, credentials, or tokens. Safe for staging.
- **`project-audit/module-1-database-migration.sql` (357 lines):** **Requires `SMOOCHPAGE_FINAL_DATABASE.sql` first** (`ALTER TABLE` on `templates`, `orders`, `cards`; FKs to `users` and `orders`). Uses `ADD COLUMN IF NOT EXISTS`, `CREATE TABLE IF NOT EXISTS`, and `INSERT IGNORE` (11 templates + 3 subscription plans). Non-destructive.
- **`project-audit/phase-2-email-automation-migration.sql` (185 lines):** Uses `CREATE TABLE IF NOT EXISTS` (6 `email_*` tables) and `INSERT IGNORE` (10 templates + 10 rules). Non-destructive.
- **Exact Import Order (on empty `u633762037_test`):**
  1. `project-audit/SMOOCHPAGE_FINAL_DATABASE.sql`
  2. `project-audit/module-1-database-migration.sql`
  3. `project-audit/phase-2-email-automation-migration.sql`
  4. `project-audit/email-automation/STAGING-VERIFICATION.sql` (phpMyAdmin SQL tab; uses `START TRANSACTION ... ROLLBACK` for clean test writes).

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
