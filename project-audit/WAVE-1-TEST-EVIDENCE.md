# SmoochPage Wave 1 — Test Evidence (PR #5 Final Merge Gate)

**Branch:** `fix/wave-1-security-data-checkout-hardening`  
**Base (`origin/main`):** `e2abca71acca2c3555d769065b50d57391f83a66`  
**Reviewed Code Commit:** `d5c5db43797d1533af25d799cf1841c0018d680e` (pre-decision docs commit `d0e04a3746b890879fd8e18fd7bec7151b0a7f0c` verified; fresh local rerun completed 2026-12-14)  
**Owner Option B Decision:** `FE-006` (MariaDB) and `FE-014` (real staging Razorpay Test Mode checkout) accepted as post-merge, pre-production-deployment requirements — still `PENDING` / NOT passed.  
**Pull Request:** https://github.com/wabacrm/smoochpage/pull/5 (`OPEN`, `MERGEABLE`)  
**GitHub CI Checks:** `statusCheckRollup: []` (**no automated GitHub CI workflows are configured on this repo — all counts below are LOCAL test runs, NOT GitHub CI results**).  
**Environment:** macOS, Node v24.22.2, PHP CLI (PDO drivers: `dblib`, `mysql`, `odbc`, `pgsql`, `sqlite`), Vite 8.4.2.  
**Production Touches:** Zero.

---

## 1. Automated Verification Rerun (Local)

| Command | Result | Exact Count |
|---|---|---|
| `find public/api -maxdepth 2 -name "*.php" -exec php -l {} +` | `VERIFIED` | **26/26** zero syntax errors |
| `php tests/wave1_backend_payload_coupon_test.php` | `VERIFIED` (SQLite only) | **56 passed, 0 failed** |
| `php tests/phase2b_auth_test.php` | `VERIFIED` | **16 passed, 0 failed** |
| `php tests/phase2c_payment_test.php` | `VERIFIED` | **24 passed, 0 failed** |
| `php tests/phase2d_admin_smtp_test.php` | `VERIFIED` | **10 passed, 0 failed** |
| `php tests/module1_catalog_rate_limit_test.php` | `VERIFIED` | **20 passed, 0 failed** |
| `php tests/module1_monetisation_test.php` | `VERIFIED` | **32 passed, 0 failed** |
| `php tests/module1_remediation_test.php` | `VERIFIED` | **25 passed, 0 failed** |
| `npx tsc -b --noEmit` | `VERIFIED` | 0 TypeScript errors |
| `npm run lint` (`oxlint`) | `VERIFIED` | **0 errors, 25 warnings** (50 files, 116 rules) |
| `npm run build` | `VERIFIED` | Built `dist/` in **422 ms** |
| `node --test tests/wave1_frontend_security_test.mjs tests/fe014_checkout_lifecycle_test.mjs tests/anonymous_catalog_loading_test.mjs` | `VERIFIED` | **16 passed, 0 failed** (7 + 3 + 6) |
| `node tests/module1_catalog_parity_test.mjs` | `VERIFIED` | PASS (11/11 parity + Privacy Policy) |

### Could Not Be Executed (Honest Distinction)
| Check | Classification | Reason |
|---|---|---|
| Isolated **MariaDB 12.3.4** coupon sync test (`FE-006`) | `PENDING` | `mariadb`, `mariadbd`, `docker`, and `podman` are not installed; local Homebrew `/opt/homebrew/Cellar/mysql/9.5.0_3/bin/mysqld` fails to start (`Library not loaded: /opt/homebrew/opt/abseil/lib/libabsl_base.2508.0.0.dylib`). SQLite results are NOT substituted for MariaDB verification. |
| Real **Razorpay Test Mode** checkout on isolated staging (`FE-014`) | `PENDING` | `STAGING_URL` and `TEST_DB_HOST` are unset. No isolated staging environment with Test Mode Razorpay exists here; production payments are prohibited. |
| `node tests/phase2b_frontend_api_test.mjs` | `DEFERRED` (pre-existing) | Fails with `ERR_MODULE_NOT_FOUND` on extensionless TS import under bare Node v24 ESM resolver (no `registerHooks` shim). |
| `node tests/phase2c_unlock_test.mjs` | `DEFERRED` (pre-existing) | Fails with `ERR_MODULE_NOT_FOUND` on extensionless TS import under bare Node v24 ESM resolver (no `registerHooks` shim). |

---

## 2. Diff, Scope, and Secret Review

- `git diff origin/main...HEAD --name-only`: **23 files**, strictly Wave 1 code, Wave 1 tests, and the 3 `WAVE-1-*.md` reports.
- `git diff origin/main...HEAD -- .github/ public/.htaccess public/api/.htaccess vite.config.ts package.json tsconfig.json .env* project-audit/SMOOCHPAGE_FINAL_DATABASE.sql project-audit/module-1-database-migration.sql`: **empty** (zero workflow, server, build, dependency, or SQL schema modifications).
- Full PR diff secret scan (`rzp_live_`, keys, private keys, password/secret assignments): **CLEAN** (zero matches).
- All 31 pre-existing untracked files in `project-audit/` (including `MODULE-1-FINAL-PRODUCTION-SIGNOFF.md`) remain completely untouched.
- Subscription caps (`src/utils/payment.ts`): all 3 plans remain `monthly_discount_cap_inr: null`.
- Note on `FE-005` browser verification: prior local Vite preview check (`http://127.0.0.1:4173`) confirmed portal centering (`y = 126.12px`, `width = 440`, `height = 547.77` inside `1280x800`), `Escape` close, 0 console JS errors, `LOVE20` hidden on Free `birthday-special`, zero overflow at `375px`/`430px`/`1280px`, and `24.5px` underlying page overflow at `320px` (modal card `284px` fits).
