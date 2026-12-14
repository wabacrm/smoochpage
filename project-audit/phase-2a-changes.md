# Phase 2A — Changes Summary

**Git Branch:** `phase-2a-backend-foundation` (branched from `main`; **not pushed to live Hostinger**)

---

## 1. Files Created

| File | Purpose |
| :--- | :--- |
| `public/api/lib/config.php` | Secure configuration loader (`loadAppConfig()`). Checks `SMOOCHPAGE_CONFIG_PATH`, outside-webroot `smoochpage-config.php`, `api/config.php`, and environment variables. |
| `public/api/lib/response.php` | Consistent JSON responses (`jsonSuccess()`, `jsonError()`, `jsonResponse()`), private error logger (`logApiError()` -> `public/api/logs/api-error.log`), HTTP method check (`requireHttpMethod()`), JSON body reader (`readJsonBody()`), and string sanitizer. |
| `public/api/lib/db.php` | Strict PDO MySQL connector (`requireDbConnection()`). Uses `ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION`, `ATTR_EMULATE_PREPARES => false`, `utf8mb4`, and returns `503` JSON instead of silent `null` / JSON fallback. |
| `public/api/lib/bootstrap.php` | Disables `display_errors`, registers global exception/error handlers (never leaks stack traces or DB details), sets security headers, and applies safe CORS / Origin validation + `OPTIONS` preflight handling. |
| `public/api/health.php` | Read-only health check endpoint (`GET`) that verifies `bootstrap.php` + MySQL `SELECT 1` without exposing credentials. |
| `public/api/.htaccess` | Denies direct HTTP access to `config.php`, `config.sample.php`, `db.php`, `composer.json`, `composer.lock`, `*.sql`, `*.json`, `*.log`, and internal directories (`lib/`, `logs/`, `vendor/`, `cards/`, `orders/`). |
| `public/api/lib/.htaccess` | Secondary `Require all denied` / `Deny from all` protection for `lib/`. |
| `public/api/logs/.htaccess` | Secondary `Require all denied` / `Deny from all` protection for `logs/`. |
| `project-audit/phase-2a-database-migration.sql` | Non-destructive MySQL migration script adding columns, indexes, foreign keys, data backfills, and 7 new marketplace/audit tables. |

---

## 2. Files Modified

| File | Change Made |
| :--- | :--- |
| `public/api/db.php` | Updated legacy `getDbConnection()` wrapper to load `lib/bootstrap.php` and delegate to `requireDbConnection()` so silent JSON-file fallback for database writes is disabled while keeping existing endpoints compatible. |
| `public/api/config.sample.php` | Documented additional keys (`app_env`, `db_port`, `firebase_project_id`, `smtp_host`, `smtp_port`, `smtp_user`, `smtp_pass`) and recommended outside-webroot placement. |
| `.github/workflows/deploy-hostinger.yml` | Updated `config.php` generation to use `env:` + PHP `var_export()` (prevents syntax breakage from special characters/quotes in secrets), added conditional `composer install` when `composer.json` is added in Phase 2B/2D, and excluded `api/logs/**` from FTP overwrite. |

---

## 3. Out-of-Scope Items Intentionally Untouched
- No Firebase Authentication implemented (scheduled for Phase 2B).
- No Razorpay payment workflow changes made.
- No SMTP email integration implemented (scheduled for Phase 2D).
- No Admin authentication changes made.
- No changes pushed to `main` or executed on live Hostinger production.
