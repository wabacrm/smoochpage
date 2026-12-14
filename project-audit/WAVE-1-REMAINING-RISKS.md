# SmoochPage Wave 1 — Remaining Risks & Follow-Ups

---

## 1. Items Remaining `FIXED BUT NOT FULLY VERIFIED` (Post-Merge Staging/Live Checks)

1. **`FE-006` — Live Signed-In Admin Coupon Deletion & Sync Verification:**
   - All `save_settings` reactivation, tombstone, lowercase normalization, and omission-sync bugs identified in PR #5 review are **fixed in code** and verified against isolated SQLite (`56/56` passing in `wave1_backend_payload_coupon_test.php`).
   - Remaining manual check (post-merge / staging): sign in as Admin, create a temporary test coupon, delete it via `×`, refresh `/admin`, verify it does not reappear, confirm `coupons.is_active = 0` and `admin_audit_logs` entry exists, confirm `validate_coupon` returns `404 invalid_coupon`, and test saving settings from a second stale tab to confirm the deleted coupon is skipped and remains `is_active = 0`.
2. **`FE-014` — Live Razorpay Test Mode Checkout Receipt Check:**
   - Full `startRazorpayCheckout()` verification, cancel, unverified, and duplicate-callback flows passed automated Node tests (`3/3` in `fe014_checkout_lifecycle_test.mjs`), and modal layout/portal centering/Escape/clearable inputs passed signed-out browser verification.
   - Remaining manual check (post-merge / Test Mode ONLY): complete one signed-in Razorpay Test Mode purchase from `MohitCreatePage`, confirm the verified Payment ID receipt remains visible until clicking `Continue →`, confirm `Continue →` publishes the card cleanly, and confirm cancelling the Razorpay sheet shows cancellation error with no receipt.

## 2. `FE-017` Legacy `pc` Fallback — Evidence & Safe Retirement Plan

- **Current state:** Retained safely in `public/api/card.php` (lines 50 and 115–116) using `hash_equals()` behind persistent per-card + per-IP rate limiting and `stripPrivateCardFields()` on both `GET` and `POST ?action=unlock`. New cards exclusively store `password_hash()` in `cards.passcode_hash` and never persist plaintext `pc`.
- **Why not removed in PR #5:** No read-only production DB count was executed in this review session; removing the fallback blindly could unlock previously protected legacy cards if any exist without `passcode_hash`.
- **Read-only audit query (operator to run in phpMyAdmin):**
  ```sql
  SELECT COUNT(*) AS legacy_plaintext_pc_cards
  FROM cards
  WHERE is_active = 1
    AND (passcode_hash IS NULL OR passcode_hash = '')
    AND payload_json LIKE '%"pc"%';
  ```
- **Safe retirement plan:**
  1. If count = `0`, retire the `payload['pc']` branch in a small follow-up PR and keep `stripPrivateCardFields()`.
  2. If count > `0`, run a one-time backup + PHP CLI migration script that reads each matching row, sets `passcode_hash = password_hash($payload['pc'], PASSWORD_DEFAULT)`, unsets `$payload['pc']` (and sets `$payload['has_pc'] = true`), updates `cards`, re-runs the audit query until count = `0`, and only then removes the legacy branch.

## 3. Minor Observations / Out-of-Scope Items (Deferred)

1. **`public/api/account.php:26`:** Strips `pc` from owner-scoped `summary` card payloads, though does not call `stripPrivateCardFields()` to also unset legacy `ue` (scoped strictly to authenticated owner `WHERE user_id = ?`). Non-blocking; can reuse `stripPrivateCardFields()` in Wave 2.
2. **Intentional reactivation of a deleted coupon:** `save_settings` intentionally refuses to reactivate `is_active = 0` coupons so stale tabs cannot resurrect deleted discounts. If admins later need to re-enable retired coupons, add an explicit dedicated `reactivate_coupon` action in Admin Panel 2.0 (with audit log).
3. **320px horizontal page overflow on `/mohit/templates/for-my-princess`:** Underlying product page overflows by `24.5px` at `320px` (modal card itself at `284px` fits; `375px`/`430px`/`1280px` have zero overflow).
4. **Custom Loveflix showcase layout (`/mohit/templates/loveflix`):** Uses dark showcase CTA (`Create yours · from ₹149`) instead of the standard sticky buy card.
5. **Pre-existing ESLint warnings (23 warnings, 0 errors)** and **legacy Node ESM test scripts** (`phase2b_frontend_api_test.mjs`, `phase2c_unlock_test.mjs`).
6. **Note on `git` / `github`:** PR #5 has **no automated CI checks configured** (`statusCheckRollup: []`).
7. **Unchanged boundaries:** `FE-007`, Wave 2, Module 2, and Module 3 not started; subscription discount caps remain `NULL`; subscription checkout remains fail-closed; Razorpay remains in Test Mode.
