# SmoochPage Phase 2.1 — Test Report

| Check | Result | Details |
|---|---|---|
| PHP Syntax (`php -l`) | PASS | All `public/api/*.php`, `public/api/lib/*.php`, `public/cron/*.php` |
| `tests/phase2_email_automation_test.php` | PASS | 34 passed, 0 failed (controlled transport on SQLite PDO: template XSS/CRLF, signup default opt-out, card publish, duplicate webhook idempotency, retry backoff, max attempts, GET-safe unsubscribe, RFC 8058 headers, 24h cart dedup, cross-order conversion + entitlement cancel, subscription expiring/expired + renewal/concurrent guards, campaign `sent` tracking, lease claim/recovery) |
| `tests/phase2_email_ui_test.mjs` | PASS | Verified `EmailAutomationCenter` wiring, pagination, sandboxed preview, campaign confirmation, zero SMTP secrets |
| Full Regression Suite (10 other PHP + 12 other `.mjs`) | PASS | Zero failures (`admin2_api_security_test.php` 30/30, `admin2_ui_test.mjs`, Module 1, Wave 1–3, Phase 2B–2D, domain migration) |
| `npx tsc -b --noEmit`, `npm run lint`, `npm run build` | PASS | Exit 0 |
| MariaDB 12.3.4 Live Execution | BLOCKED | Local `mariadb`/`docker` absent and Homebrew `mysqld` fails on `libabsl_base.2508.0.0.dylib`; SQL uses MariaDB `utf8mb4_unicode_ci` InnoDB types with indexed columns <= 190 chars (`<= 760` bytes) |
| Signed-in Admin Browser & Live Hostinger Cron/SMTP | BLOCKED | No live Firebase admin token, Hostinger cron shell, or production DB access in local sandbox |
