# Test Evidence

Run locally on 2026-12-14, macOS, Node v24.22.2, PHP CLI, on `feat/root-domain-migration`.

| Check | Command | Result |
|---|---|---|
| TypeScript | `npx tsc -b --noEmit` | 0 errors |
| Lint | `npx oxlint` | 0 errors, 27 warnings (baseline 26; +1 documented in IMPLEMENTATION-REPORT) |
| Build | `npm run build` | success (main bundle 397.83 kB, gzip 123.52 kB) |
| PHP syntax | `php -l` on all 26 files in `public/api` and `public/api/lib` | 26/26 OK |

## Node suites (`node --test`)
| Suite | Pass | Fail |
|---|---|---|
| anonymous_catalog_loading_test | 6 | 0 |
| **domain_migration_routes_test** (new) | 10 | 0 |
| fe014_checkout_lifecycle_test | 3 | 0 |
| module1_catalog_parity_test | 1 | 0 |
| **notifications_and_privacy_test** (new) | 6 | 0 |
| phase2b_frontend_api_test (repaired) | 4 | 0 |
| phase2c_unlock_test (repaired) | 6 | 0 |
| wave1_frontend_security_test | 7 | 0 |
| wave2_ux_reliability_test | 5 | 0 |
| wave3_ux_trust_test | 5 | 0 |

phase2b and phase2c failed before this work (ERR_MODULE_NOT_FOUND on the Wave 3 base, because Node's native TypeScript loader does not resolve extensionless imports). Fixed with a shared resolve hook `tests/support/ts-resolve.mjs`; no assertions changed.

## PHP suites (in-memory SQLite, no production DB)
| Suite | Pass | Fail |
|---|---|---|
| **domain_migration_backend_test** (new) | 68 | 0 |
| module1_catalog_rate_limit_test | 20 | 0 |
| module1_monetisation_test | 32 | 0 |
| module1_remediation_test | 25 | 0 |
| phase2b_auth_test | 16 | 0 |
| phase2c_payment_test | 24 | 0 |
| phase2d_admin_smtp_test | 10 | 0 |
| wave1_backend_payload_coupon_test | 56 | 0 |
| wave3_reviews_coupon_upload_test | 28 | 0 |

Totals: Node 53/53, PHP 279/279.

## Updated expectations (intentional, because URLs moved)
- wave1: private paths now root paths; `/old/` accepted by `safeInternalPath`; default fallback `/`; legacy `/mohit/*` normalises.
- wave2: robots expectations use root private paths.
- fe014: create page path `/create/for-my-princess`.

## Negative control
The new routes suite was run against the pre-migration code (Wave 3 base worktree): 8 of 10 tests fail, so the suite really detects the migration.

## Not covered by automated tests
- Real Razorpay Test Mode checkout (FE-014), MariaDB schema (FE-006), live Hostinger/hcdn behaviour of the new `.htaccess` rules, signed-in browser flows.
