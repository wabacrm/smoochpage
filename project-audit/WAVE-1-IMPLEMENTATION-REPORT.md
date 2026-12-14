# SmoochPage Wave 1 — Implementation Report

**Branch:** `fix/wave-1-security-data-checkout-hardening`  
**Base Commit (`origin/main`):** `e2abca71acca2c3555d769065b50d57391f83a66`  
**Pull Request:** https://github.com/wabacrm/smoochpage/pull/5 *(NOT merged, NOT deployed)*  
**Scope:** Wave 1 ONLY (`FE-001`, `FE-002`, `FE-003`, `FE-004`, `FE-005`, `FE-006`, `FE-014`, `FE-015`, `FE-017`)  
**Production Changes:** None (no merge, no deployment, no production DB writes, no production payments, Razorpay remains in Test Mode, Firebase/SMTP unchanged).

---

## Pre-Merge Review Status Summary

| ID | Priority | Finding | Status | Primary Files |
|---|---|---|---|---|
| `FE-001` | P0 | Auth / creator redirect validation | `FIXED AND VERIFIED` | `src/utils/url.ts`, `src/mohit/pages/MohitAuthPage.tsx`, `src/pages/CreatorPage.tsx` |
| `FE-002` | P0 | Analytics script injection & non-retryable init | `FIXED AND VERIFIED` | `src/utils/analytics.ts`, `src/App.tsx` |
| `FE-003` | P0 | Legacy `buildSmartShareUrl()` silent `#m=` bypass & PIN leak | `FIXED AND VERIFIED` | `src/utils/codec.ts`, `src/pages/CreatorPage.tsx`, `src/components/CoupleKeepsakeHub.tsx` |
| `FE-004` | P0 | `card.php` dropping 8 active `CardPayload` fields | `FIXED AND VERIFIED` | `public/api/lib/card_payload.php`, `public/api/card.php` |
| `FE-005` | P0 | Missing CSS classes in `ProUpgradeModal` & `AdminPage` `.btn-soft` + modal portal fix | `FIXED AND VERIFIED` | `src/index.css`, `src/components/ProUpgradeModal.tsx` |
| `FE-006` | P0 | Admin coupon deletion & `save_settings` reactivation/sync asymmetry | `FIXED BUT NOT FULLY VERIFIED` | `public/api/lib/coupons.php`, `public/api/admin.php`, `src/pages/AdminPage.tsx` |
| `FE-014` | P1 | Checkout modal state, receipt visibility, clearable inputs, close guard | `FIXED BUT NOT FULLY VERIFIED` | `src/components/ProUpgradeModal.tsx`, `src/utils/payment.ts`, `src/mohit/pages/MohitCreatePage.tsx`, `src/pages/CreatorPage.tsx`, `src/mohit/pages/MohitProductPage.tsx` |
| `FE-015` | P1 | Stale hardcoded checkout pricing (`Instant Pro Pass (₹49)`) | `FIXED AND VERIFIED` | `src/mohit/pages/MohitProductPage.tsx`, `src/pages/CreatorPage.tsx` |
| `FE-017` | P1 | Recipient privacy, CSS-injection palette, `pc`/`ue` leakage, private-route tracking | `FIXED AND VERIFIED` | `src/utils/analytics.ts`, `src/utils/codec.ts`, `src/pages/RecipientPage.tsx`, `src/mohit/pages/MohitCreatePage.tsx`, `public/api/lib/card_payload.php`, `public/api/card.php` |

> **Why `FE-006` and `FE-014` remain `FIXED BUT NOT FULLY VERIFIED`:** Both are now completely fixed in code and verified by automated unit/integration tests on isolated SQLite fixtures and mocked Razorpay/fetch harnesses (plus signed-out browser verification for `ProUpgradeModal`). Neither was executed against a live signed-in Admin MySQL session or live Razorpay Test Mode checkout because production writes and production payments are strictly prohibited during pre-merge review.

---

## Pre-Merge Review Findings & Fixes Applied

### 1. `FE-006` — `save_settings` Reactivation & Tombstone Fixes (Critical Defects Found & Fixed)
The pre-merge review confirmed that `public/api/admin.php`'s `save_settings` previously contained **four real defects**:
1. **Unconditional coupon reactivation:** `ON DUPLICATE KEY UPDATE ... is_active = 1` reactivated deleted/deactivated coupons whenever a stale tab or direct API request sent them in `body.coupons`, making them redeemable again in both `validate_coupon` and `resolveOrderPricing()`.
2. **Missing tombstone on default-only/config-only deletion:** Deleting default-only `LOVE20` removed it from `site_settings.config.coupons` without inserting an `is_active = 0` row in `coupons`, allowing a stale `save_settings` payload to recreate it as active.
3. **Lowercase stripping bug in `save_settings`:** `strtoupper(preg_replace('/[^A-Z0-9_-]/', '', ...))` stripped lowercase letters before uppercasing; `validate_coupon` also skipped character filtering.
4. **Omitted-coupon inconsistency:** Removing a coupon via direct `save_settings` left its `coupons` row active instead of deactivating it.

**Fixes implemented in `public/api/lib/coupons.php`, `public/api/admin.php`, and `src/pages/AdminPage.tsx`:**
- Added `normalizeCouponCode()` (uppercases first, filters `[^A-Z0-9_-]`, caps to 32 chars) and `sanitizeConfigCoupons()` (deduplicates, clamps percent `1..95` / flat `1..5000`).
- Updated `deactivateCouponAuthoritatively()` to insert a tombstoned `coupons` row (`is_active = 0`) whenever a config-only / default-only coupon (like `LOVE20`) is deleted.
- Added `syncCouponsFromSettings()` inside `save_settings`'s transaction:
  - Creates brand-new codes as `is_active = 1`.
  - Updates type/value on existing active codes (`is_active = 1`).
  - **Skips** existing inactive/deleted codes (`is_active = 0`) — never reactivates them, never overwrites them, never restores them into `site_settings.config.coupons`, and returns `skipped_inactive_coupons`.
  - When `body.coupons` is explicitly provided, deactivates/tombstones codes that were previously in `site_settings.config.coupons` but omitted from the request (`deactivated_omitted_coupons`), without touching unrelated DB-only coupons.
- Updated `AdminPage.tsx` `handleSaveConfig()` to surface `skipped_inactive_coupons` warnings and `await fetchAllAdminData()`.

### 2. `FE-014` — Checkout Receipt Lifecycle Audit
- Confirmed `src/utils/payment.ts` calls `onSuccess()` ONLY after `POST /api/razorpay-verify.php` returns `verified: true` following HMAC-SHA256 verification and `fulfillPaidOrder()`.
- Confirmed `ProUpgradeModal.tsx` displays the server-returned `Payment ID: {receipt.paymentId}`, keeps the receipt visible until explicit `Continue →` (`onContinue`), disables close controls & blocks `Escape`/backdrop while `loading === true`, and prefills `Name`/`Email` once per open so both clear cleanly.
- Added `tests/fe014_checkout_lifecycle_test.mjs` testing the real `startRazorpayCheckout()` function with mocked `window.Razorpay` and `fetch` (server-verified success, `verified: false`, `400 invalid_signature`, `ondismiss` cancel, duplicate in-flight checkout suppression, duplicate `handler` callback).

### 3. `FE-017` — Legacy `pc` Fallback Audit (Retained Safely)
- In `public/api/card.php`:
  - `GET ?id=` checks `!empty($row['passcode_hash']) || !empty($payload['pc'])` and returns only safe locked metadata (`i`, `k`, `t`, `f`, `oc`, `th`, `lg`, `pq`, `locked: true`) — never `pc`, `ue`, `m`, `p`, or `mem`.
  - `POST ?action=unlock` verifies `passcode_hash` with `password_verify()` first; falls back to `hash_equals()` on `payload['pc']` ONLY if `passcode_hash` is empty; protected by per-card + per-IP persistent rate limiting (`5` → 60s, `8` → 300s) and dummy-hash timing mitigation; strips `pc`/`ue` on unlocked response via `stripPrivateCardFields()`.
  - `POST` create and `PUT` update NEVER persist plaintext `pc` or `ue` into `payload_json`; they hash `pc` into `cards.passcode_hash` with `password_hash(..., PASSWORD_DEFAULT)`.
- **Why not retired yet:** Production read-only DB access was not performed in this review, so we cannot prove zero active legacy cards lack `passcode_hash`. Removing the fallback prematurely would expose previously locked legacy cards. Safe retirement SQL and migration plan are documented in `project-audit/WAVE-1-REMAINING-RISKS.md`.

### 4. Unchanged Wave 1 Hardening Summary
- `FE-001` (`safeInternalPath`), `FE-002` (pure-TS analytics queues + allowlists + retryable init), `FE-003` (`buildSmartShareUrl` removed + honest error handling + `buildPartnerReplyUrl`), `FE-004` (`card_payload.php` restoring all 8 dropped fields), `FE-005` (missing CSS + `createPortal` + `z-index: 1000`), `FE-015` (authoritative catalog pricing, zero `Instant Pro Pass (₹49)`, `LOVE20` hidden on Free templates), and `FE-017` (private-route tracking block + DNT/GPC + hex-validated `pal` + stripped `pc`/`ue`) remain verified.
