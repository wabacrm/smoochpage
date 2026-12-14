# SmoochPage Wave 1 — Remaining Risks & Follow-Ups

The following items are intentionally out of scope for Wave 1 or require post-merge / staging signed-in verification before full closure.

---

## 1. Pending Signed-In Verification (Why `FE-006` and `FE-014` Are `FIXED BUT NOT FULLY VERIFIED`)

1. **Live Admin Coupon Deletion (`FE-006`):**
   - Verified via SQLite unit tests (`deactivateCouponAuthoritatively()` + `resolveOrderPricing()` rejection) and static guard check (`requireAdminUser($pdo)` precedes `delete_coupon`).
   - Not yet executed against a signed-in Admin session on staging/production MySQL. After merging, verify deleting a **test** coupon deactivates it in `coupons`, removes it from `site_settings.config.coupons`, logs `deactivate_coupon` in `admin_audit_logs`, does not reappear on page reload, and is rejected by `validate_coupon`.
2. **Signed-In Checkout Receipt Flow (`FE-014`):**
   - Verified visually while signed out (styling, portal centering, clearable Name/Email inputs, `Escape` close, responsive layout down to `375px`).
   - Not yet executed through a live Razorpay Test Mode transaction to confirm end-to-end receipt persistence (`Payment ID` stays visible on `MohitCreatePage` until `Continue →` triggers `finalizePublish()`).
   - Also not yet exercised interactively with mocked `loading = true` to prove blocked backdrop/`×`/`Escape` dismissal during active payment API calls.

## 2. Out-of-Scope Issues Observed (Deferred to Wave 2 / Later Phases)

1. **`save_settings` coupon sync asymmetry (`public/api/admin.php`):**
   - `save_settings` upserts coupons present in the submitted array into `coupons`, but does not deactivate rows omitted by a direct API caller. UI deletion now always routes through `delete_coupon`, preventing resurrection through the Admin UI.
2. **Custom Loveflix showcase layout (`/mohit/templates/loveflix`):**
   - Uses a dark showcase page (`Create yours · from ₹149`) instead of the standard sticky buy card with `Buy Template (₹149)` (no stale `Instant Pro Pass (₹49)` is shown).
3. **320px horizontal page overflow on `/mohit/templates/for-my-princess`:**
   - The `ProUpgradeModal` card itself (`284px`) fits within `320px`, and `375px`/`430px`/`1280px` have zero overflow. However, the underlying product page overflows horizontally by `24.5px` at `320px` width (deferred to Wave 2 responsive polish).
4. **Legacy Node ESM test scripts:**
   - `tests/phase2b_frontend_api_test.mjs` and `tests/phase2c_unlock_test.mjs` fail under bare Node v24 ESM due to extensionless TypeScript imports (no `registerHooks` shim). New Wave 1 tests use Node v24 `registerHooks` matching `anonymous_catalog_loading_test.mjs`.
5. **Pre-existing ESLint warnings (23 warnings, 0 errors):**
   - Existing `react(set-state-in-effect)`, `react(purity)`, and `exhaustive-deps` warnings remain outside Wave 1 scope.
6. **Pre-existing legacy `pc` fallback on `unlock` (`public/api/card.php`):**
   - Retained intentionally for backward compatibility with older cards stored before `passcode_hash` migration; newly created/updated cards never persist plaintext `pc`, and both `GET` and `unlock` strip `pc` and `ue` from responses.
7. **Deferred Backlog Items:**
   - `FE-007` (Module 1 Admin tabs / Admin Panel 2.0 / subscription checkout UI), Wave 2 UI/responsive work, Module 2, and Module 3 were intentionally NOT started.
   - Subscription monthly discount caps remain `NULL` (subscription checkout stays fail-closed).
