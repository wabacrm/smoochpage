# SmoochPage Wave 1 — Remaining Risks & Deferred Issues

---

## 1. `PENDING` Pre-Deployment Gates (Owner Accepted Option B as Post-Merge, Pre-Production-Deployment)

> [!WARNING]
> **Auto-deploy warning:** `.github/workflows/deploy-hostinger.yml` triggers `Deploy SmoochPage to Hostinger` automatically on `push` to `main`. Merging PR #5 into `main` will immediately deploy to Hostinger unless the workflow is temporarily disabled or these two checks are run on staging/an isolated branch before merge.
> **Option B status:** The owner explicitly accepted `FE-006` and `FE-014` below as post-merge, pre-production-deployment requirements. Neither check has passed, and Option B does **not** authorize merging or deploying.

1. **`FE-006` — Isolated MariaDB 12.3.4 Coupon Synchronization Verification (`PENDING`):**
   - SQLite tests (`56/56`) verify logic on PDO SQLite, **not** MariaDB 12.3.4 InnoDB behavior (`rowCount()` semantics, `ENUM`, `UNSIGNED`, rollback behavior).
   - Environment blocker: `mariadb`, `mariadbd`, `docker`, and `podman` are not installed locally, and Homebrew `mysql 9.5.0_3` cannot launch due to a missing `abseil` dylib (`libabsl_base.2508.0.0.dylib`).
   - Required before full closure: run all 10 coupon cases (create, update, delete, default-only tombstone, stale reactivation block, lowercase/malformed normalization, omission deactivation, unrelated DB-only coupon preservation, admin auth guard, transaction rollback) against an **isolated MariaDB 12.3.4 database** loaded with `project-audit/SMOOCHPAGE_FINAL_DATABASE.sql` (never production).
2. **`FE-014` — Real Razorpay Test Mode Checkout Receipt Verification (`PENDING`):**
   - Automated harness tests (`3/3`) and signed-out UI checks pass, **not** a live Razorpay Test Mode browser checkout.
   - Environment blocker: `STAGING_URL` and `TEST_DB_HOST` are unset (no isolated staging environment configured).
   - Required before full closure: on an isolated staging environment with Test Mode keys and a dedicated test account, complete one paid template purchase, verify server-side HMAC verification, verify actual `Payment ID` stays visible until `Continue →`, verify `Continue →` publishes cleanly, verify cancel/failure never shows success, and confirm zero duplicate cards/entitlements.
3. **No GitHub CI Configured (`PENDING` / Operational Gap):**
   - PR #5 reports `statusCheckRollup: []`. All verification counts come from local test runs.

---

## 2. `FE-017` — Legacy `payload['pc']` Fallback (Preserved Intentionally)

- **Status:** Fallback retained in `public/api/card.php` (lines 50, 115–116) — do NOT remove until a read-only production DB audit proves count = `0`.
- **Step 1 — Read-only audit query (SELECT-only, safe in phpMyAdmin):**
  ```sql
  SELECT COUNT(*) AS legacy_plaintext_pc_cards
  FROM cards
  WHERE is_active = 1
    AND (passcode_hash IS NULL OR passcode_hash = '')
    AND payload_json LIKE '%"pc"%';
  ```
- **Step 2 — Separate migration plan (only if count > `0`, requires separate owner approval and DB backup):**
  1. Take a full table/database backup of `cards`.
  2. Run a one-time PHP CLI script that hashes each legacy `payload['pc']` via `password_hash($pc, PASSWORD_DEFAULT)` into `cards.passcode_hash`, unsets `$payload['pc']`, sets `$payload['has_pc'] = true`, and updates the row.
  3. Re-run the SELECT-only audit query above until `legacy_plaintext_pc_cards = 0`.
  4. Only then remove the `elseif (!empty($payload['pc']))` branch in a dedicated follow-up PR, while retaining `stripPrivateCardFields()`.

---

## 3. `DEFERRED` Issues (Outside Wave 1 Scope)

1. **`public/api/account.php:26` legacy `ue` stripping (`DEFERRED`):** Currently unsets `pc` on owner-scoped `GET ?action=summary` (`WHERE user_id = ?`); does not unset legacy `ue`. No cross-user exposure exists because results are strictly scoped to the authenticated owner. Consider calling `stripPrivateCardFields()` in Wave 2.
2. **`320px` horizontal overflow on `/mohit/templates/for-my-princess` (`DEFERRED`):** Underlying page overflows horizontally by `24.5px` at `320px` width (modal card itself at `284px` fits; `375px`/`430px`/`1280px` have zero overflow). Scheduled for next responsive-fix wave.
3. **`normalizeCouponCode()` vs `resolveOrderPricing()` punctuation mismatch (`DEFERRED`):** `validate_coupon` strips punctuation/spaces before matching, while `payments.php:266` trims and uppercases only (fail-closed if called directly with malformed punctuation). UI checkout passes normalized codes returned by `validate_coupon`.
4. **Dedicated `reactivate_coupon` Admin action (`DEFERRED`):** `save_settings` intentionally refuses to reactivate `is_active = 0` coupons; intentional reactivation can be added in Admin Panel 2.0 with audit logging.
5. **Custom Loveflix showcase layout (`/mohit/templates/loveflix`) (`DEFERRED`):** Uses dark showcase CTA (`Create yours · from ₹149`) instead of the standard sticky buy card.
6. **Legacy Node ESM tests & Oxlint warnings (`DEFERRED`):** `phase2b_frontend_api_test.mjs` and `phase2c_unlock_test.mjs` fail under bare Node v24 ESM (missing `registerHooks`); `oxlint` reports 0 errors and 25 warnings across 50 files.
7. **Untouched boundaries:** `FE-007`, Wave 2, Module 2, and Module 3 not started; subscription discount caps remain `NULL`; subscription checkout remains fail-closed; Razorpay remains in Test Mode.
