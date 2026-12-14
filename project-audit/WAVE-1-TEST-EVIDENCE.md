# SmoochPage Wave 1 — Test Evidence (Updated After PR #5 Pre-Merge Review)

**Branch:** `fix/wave-1-security-data-checkout-hardening`  
**Pull Request:** https://github.com/wabacrm/smoochpage/pull/5  
**Date:** 2026-12-14  
**Environment:** Local machine (macOS, Node v24.22.2, PHP CLI with PDO SQLite, Vite 8.4.2). Zero production DB writes, zero production payments, zero deployment.

---

## 1. Automated PHP Syntax & Backend Tests

| Command | Result | Exact Count |
|---|---|---|
| `find public/api -maxdepth 2 -name "*.php" -exec php -l {} +` | `PASS` | **26/26** zero syntax errors |
| `php tests/wave1_backend_payload_coupon_test.php` | `PASS` | **56 passed, 0 failed** (`FE-004`, `FE-006`, `FE-017`) |
| `php tests/phase2b_auth_test.php` | `PASS` | **16 passed, 0 failed** |
| `php tests/phase2c_payment_test.php` | `PASS` | **24 passed, 0 failed** |
| `php tests/phase2d_admin_smtp_test.php` | `PASS` | **10 passed, 0 failed** |
| `php tests/module1_catalog_rate_limit_test.php` | `PASS` | **20 passed, 0 failed** |
| `php tests/module1_monetisation_test.php` | `PASS` | **32 passed, 0 failed** |
| `php tests/module1_remediation_test.php` | `PASS` | **25 passed, 0 failed** |

### `FE-006` Coupon Scenarios Verified on Isolated In-Memory SQLite
Matching `project-audit/SMOOCHPAGE_FINAL_DATABASE.sql` `coupons` and `site_settings` schema:
- Deleting default-only `LOVE20` (lowercase `'love20'`) removes from `site_settings.config.coupons`, **tombstones** `LOVE20` with `is_active = 0` in `coupons`, and causes `resolveOrderPricing()` to reject `LOVE20` (`invalid_coupon`).
- Coupon creation normalizes lowercase (`'festive25'` → `'FESTIVE25'`), deduplicates (last write wins), clamps percent values to `95`, and leaves unrelated DB-only coupon `DBONLY15` untouched.
- Coupon update changes `discount_type` and `discount_value` on active rows without skipping valid coupons.
- Coupon deletion deactivates existing DB row (`is_active = 0`) and removes from `site_settings.config.coupons`.
- Saving settings after deletion preserves remaining active coupons and keeps deleted `LOVE20`/`FESTIVE25` inactive.
- **Stale settings containing deleted coupons (`LOVE20` and lowercase `'festive25'`)** skips both (`skipped_inactive_coupons`), does NOT reactivate either row, does NOT overwrite inactive `FESTIVE25` value, and does NOT restore them to `site_settings.config.coupons`.
- Omitting a previously configured coupon (`HUGE999`) in an explicit `save_settings` payload deactivates it (`deactivated_omitted_coupons`) while leaving unrelated DB-only `DBONLY15` active.
- `resolveOrderPricing()` rejects `LOVE20`, `FESTIVE25`, and `HUGE999` (`invalid_coupon`) while allowing active `KEEP10` (`14900 - 1000 = 13900` paise).
- Non-explicit announcement-only `save_settings` omits nothing and preserves `DBONLY15`.
- Static source assertions verify `save_settings` and `delete_coupon` sit strictly behind `$admin = requireAdminUser($pdo);`, `admin.php` contains zero direct `INSERT INTO coupons` or `UPDATE coupons SET ... is_active = 1` SQL, and delegates to `syncCouponsFromSettings()`.

---

## 2. Automated Frontend, Build & Checkout Lifecycle Checks

| Command | Result | Exact Count / Details |
|---|---|---|
| `npx tsc -b --noEmit` | `PASS` | 0 TypeScript errors |
| `npm run lint` (`oxlint`) | `PASS` | 0 errors, 23 pre-existing warnings |
| `npm run build` | `PASS` | Built `dist/` cleanly in **473 ms** |
| `node --test tests/wave1_frontend_security_test.mjs tests/fe014_checkout_lifecycle_test.mjs tests/anonymous_catalog_loading_test.mjs` | `PASS` | **16 passed, 0 failed** (7 + 3 + 6) |
| `node tests/module1_catalog_parity_test.mjs` | `PASS` | 11/11 template parity + Privacy Policy alignment |

### `FE-014` Checkout Lifecycle Scenarios Verified (`tests/fe014_checkout_lifecycle_test.mjs`)
- Real `startRazorpayCheckout()` returns server-verified `payment_id: 'pay_ACTUAL123'`, updates `useEntitlements()`, fires `Purchase` analytics event with `transaction_id`, and suppresses duplicate in-flight order calls while checkout is open.
- Duplicate `handler` callback keeps single owned template record (`owned_templates.length === 1`).
- Unverified response (`verified: false`) and HTTP `400 invalid_signature` call `onError()` and NEVER call `onSuccess()`.
- Cancelled modal (`modal.ondismiss`) calls `onCancel()` and NEVER calls `onSuccess()`.
- Source assertions verify one-time Name/Email prefill (`wasOpenRef`), `Escape`/backdrop/button close guards while `loading`, `Payment ID: {receipt.paymentId}`, `onContinue`, and `MohitCreatePage` refreshing entitlements without unmounting the receipt before `Continue →`.

### Pre-Existing Legacy Test Limitations (Unchanged)
- `node tests/phase2b_frontend_api_test.mjs` and `node tests/phase2c_unlock_test.mjs` still fail under bare Node v24 ESM due to extensionless TypeScript imports (no `registerHooks` shim).

---

## 3. Security & Policy Checks

- **Diff secret scan** (`git diff origin/main...HEAD`): **CLEAN** (zero secrets, private keys, or live keys added).
- **Subscription caps** (`src/utils/payment.ts`): `monthly_discount_cap_inr: null` for all 3 plans (`creator_starter`, `creator_pro`, `creator_premium`); `module1_monetisation_test.php` confirms subscription checkout fails closed when cap is `NULL`.
- **4-free / 7-paid policy:** Verified by `wave1_frontend_security_test.mjs` and `module1_catalog_parity_test.mjs`.
- **Analytics route exclusions:** Verified by `wave1_frontend_security_test.mjs` (all 11 recipient routes, `/admin`, `/mohit/account`, `/mohit/analytics`, `/mohit/create`, unknown wildcard paths blocked; DNT/GPC honored).
- **Local browser check (prior Wave 1 pass, `http://127.0.0.1:4173`):** `ProUpgradeModal` rendered via portal in `document.body`, dead-centered (`y = 126.12px`, `width = 440`, `height = 547.77`) inside `1280x800`, 0 JS console errors, `Escape` closes cleanly, `LOVE20` hidden on Free `birthday-special`. *(Not re-run after backend-only `coupons.php`/`admin.php` and `AdminPage.tsx` toast edits; Vite production build passed.)*
