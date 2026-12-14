# Phase 2A — Testing & Verification Report

**Date:** 2026-12-14  
**Branch Tested:** `phase-2a-backend-foundation`  
**Local PHP Runtime:** `PHP 8.4.16 (cli)` with `curl`, `json`, `mbstring`, `openssl`, `pdo_mysql` enabled.

---

## 1. Executed Tests & Observed Results

| # | Test | Command / Method | Observed Result | Status |
| :--- | :--- | :--- | :--- | :--- |
| 1 | **PHP Syntax Check** | `for f in public/api/*.php public/api/lib/*.php; do php -l "$f"; done` | All 15 PHP files reported `No syntax errors detected`. | **PASSED** |
| 2 | **Missing DB Config Handling** | `php -S 127.0.0.1:8765 -t public` + `curl --noproxy '*' http://127.0.0.1:8765/api/health.php` | Returned HTTP `503` JSON: `{"ok":false,"error":"Database service is not configured","code":"db_unavailable"}`. Logged privately to `public/api/logs/api-error.log`. | **PASSED** |
| 3 | **PDO Connection Failure Handling (No Secret Leak)** | `DB_HOST=127.0.0.1 DB_NAME=smooch_dev DB_USER=root DB_PASS=supersecret_pw php -S 127.0.0.1:8766 -t public` + `curl --noproxy '*' http://127.0.0.1:8766/api/health.php` | Returned HTTP `503` JSON: `{"ok":false,"error":"Database service temporarily unavailable","code":"db_unavailable"}`. Zero passwords, SQL, or stack traces exposed in response; private log recorded `SQLSTATE[HY000] [2002] Connection refused` in `api-error.log`. | **PASSED** |
| 4 | **HTTP Method Validation** | `curl --noproxy '*' -X POST http://127.0.0.1:8765/api/health.php` | Returned HTTP `405` JSON: `{"ok":false,"error":"Method not allowed","code":"method_not_allowed"}`. | **PASSED** |
| 5 | **CORS Allowed Origin** | `curl --noproxy '*' -X OPTIONS -H "Origin: https://smoochpage.store" -i http://127.0.0.1:8765/api/health.php` | Returned `HTTP/1.1 204 No Content` with `Access-Control-Allow-Origin: https://smoochpage.store`. | **PASSED** |
| 6 | **CORS Disallowed Origin** | `curl --noproxy '*' -X OPTIONS -H "Origin: https://evil.example.com" http://127.0.0.1:8765/api/health.php` | Returned HTTP `403` JSON: `{"ok":false,"error":"Origin not allowed","code":"cors_forbidden"}`. | **PASSED** |
| 7 | **Frontend Production Build & Dist Packaging** | `npm run build` (`tsc -b && vite build`) | Built cleanly in 455ms (`dist/` includes `api/.htaccess`, `api/lib/.htaccess`, `api/lib/*.php`, `api/health.php`). | **PASSED** |

---

## 2. Tests Marked `NOT EXECUTED` / `NOT VERIFIED`

| Test | Reason & Status |
| :--- | :--- |
| **Live MySQL Connection (`health.php` -> HTTP 200)** | Local Homebrew `mysqld` (`9.5.0_3`) failed to start on this Mac due to a local Homebrew dylib mismatch (`Library not loaded: /opt/homebrew/opt/abseil/lib/libabsl_base.2508.0.0.dylib`). **NOT VERIFIED** locally. Must be verified against a working MySQL/Hostinger staging DB. |
| **Migration SQL Execution (`phase-2a-database-migration.sql`)** | Blocked by the same local `mysqld` dylib issue above. **NOT VERIFIED** against a live MySQL instance yet. |
| **Apache `.htaccess` Enforcement** | PHP built-in dev server (`php -S`) ignores `.htaccess` files. Apache `403 Forbidden` behavior for `config.php`, `*.sql`, `lib/`, `logs/` must be verified on Hostinger Apache after deployment. **NOT VERIFIED** locally. |
| **Hostinger FTP Deployment** | Did not push to `main` per Phase 2A rule ("Do not deploy to the live website"). **NOT VERIFIED** live. |
