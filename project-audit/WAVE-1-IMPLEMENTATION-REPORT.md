# SmoochPage Wave 1 — Implementation Report

**Branch:** `fix/wave-1-security-data-checkout-hardening`  
**Base Commit (`origin/main`):** `e2abca71acca2c3555d769065b50d57391f83a66`  
**Reviewed Code Commit:** `d5c5db43797d1533af25d799cf1841c0018d680e`  
**Pull Request:** https://github.com/wabacrm/smoochpage/pull/5 (`OPEN`, `MERGEABLE`, `statusCheckRollup: []` — no GitHub CI configured)  
**Scope:** Wave 1 ONLY (`FE-001`, `FE-002`, `FE-003`, `FE-004`, `FE-005`, `FE-006`, `FE-014`, `FE-015`, `FE-017`)  
**Production Changes:** None (no merge, no deployment, no production DB writes, no production payments, Razorpay remains in Test Mode, subscription caps remain `NULL`, Firebase/SMTP unchanged).

> [!IMPORTANT]
> **Owner Option B Decision (2026-12-14):** The owner accepted `FE-006` (isolated MariaDB 12.3.4 coupon synchronization) and `FE-014` (real Razorpay Test Mode staging checkout receipt verification) as **post-merge, pre-production-deployment** requirements. Neither check has passed yet; Option B does **not** authorize merging or deploying. Note that `.github/workflows/deploy-hostinger.yml` auto-deploys on `push` to `main`.

---

## Final Merge Gate Classification

| ID / Gate Item | Priority | Classification | Summary |
|---|---|---|---|
| `FE-001` | P0 | `VERIFIED` | Strict `safeInternalPath()` redirect validation in `src/utils/url.ts`, `MohitAuthPage.tsx`, `CreatorPage.tsx` |
| `FE-002` | P0 | `VERIFIED` | Pure-TS analytics queue init (zero inline `<script>` interpolation), regex allowlists, retryable init via `<TrackingGate />` |
| `FE-003` | P0 | `VERIFIED` | Legacy `buildSmartShareUrl()` removed; honest error handling in `CreatorPage.tsx`; fragment-only `buildPartnerReplyUrl()` in `CoupleKeepsakeHub.tsx` |
| `FE-004` | P0 | `VERIFIED` | `public/api/lib/card_payload.php` wired into `card.php`; preserves and validates all 8 dropped fields (`ts`, `gf`, `ll`, `po`, `pp`, `rep`, `pb`, `song`) plus `cd`/`pr`/`pm` |
| `FE-005` | P0 | `VERIFIED` | All 16 missing `ProUpgradeModal` classes + Admin `.btn-soft` + `.pro-coupon-remove` added; portaled to `document.body` (`z-index: 1000`); verified in local browser at `1280px`/`430px`/`375px` |
| `FE-006` | P0 | `FIXED BUT NOT FULLY VERIFIED` *(MariaDB gate: `PENDING`)* | Code fixes complete (`coupons.php`, `admin.php`, `AdminPage.tsx`); SQLite tests pass (`56/56`), **isolated MariaDB 12.3.4 test is `PENDING`** (unavailable locally) |
| `FE-014` | P1 | `FIXED BUT NOT FULLY VERIFIED` *(Real checkout gate: `PENDING`)* | Code fixes complete (`ProUpgradeModal.tsx`, `payment.ts`, `MohitCreatePage.tsx`); mocked lifecycle tests (`3/3`) & signed-out browser check pass; **real staging Razorpay Test Mode checkout is `PENDING`** (no staging env) |
| `FE-015` | P1 | `VERIFIED` | Hardcoded `Instant Pro Pass (₹49)` and legacy ₹49 modal trigger removed; `LOVE20` hint hidden on Free templates |
| `FE-017` | P1 | `VERIFIED` *(Legacy `pc` retirement & `account.php` `ue`: `DEFERRED`)* | Private-route tracking block + DNT/GPC + hex-validated `pal` + `pc`/`ue` stripping on encode/history/write/`GET`/`unlock`. Legacy `payload['pc']` fallback intentionally retained until SELECT-only production DB audit confirms 0 active legacy rows |
| `320px` overflow | P2 | `DEFERRED` | Underlying `/mohit/templates/for-my-princess` page overflows by `24.5px` at `320px` (modal card fits at `284px`; out of Wave 1 scope) |

---

## Code Inspection Summary (PR #5 Merge Gate)

### `FE-006` — Coupon Synchronization
- `normalizeCouponCode()` uppercases before filtering `[^A-Z0-9_-]` and caps at 32 characters (`VARCHAR(32)`). Note: `payments.php:266` uses `strtoupper(trim($couponCode))` without stripping punctuation, so direct order-API callers with malformed characters fail closed (`invalid_coupon`); UI checkout passes server-normalized codes from `validate_coupon`.
- `sanitizeConfigCoupons()` deduplicates by normalized code (last write wins) and clamps `percent` (`1..95`) and `flat` (`1..5000`).
- `deactivateCouponAuthoritatively()` checks the `coupons` row, sets `is_active = 0` when present, removes from `site_settings.config.coupons`, and inserts an `is_active = 0` tombstone row if deleting a config-only/default-only coupon (`!is_array($existingRow) && $removedFromConfig`). Uses `!is_array($existingRow)` rather than `rowCount()` so MySQL/MariaDB `rowCount() === 0` on already-inactive rows never causes a duplicate-key insert.
- `syncCouponsFromSettings()` inserts new codes (`is_active = 1`), updates active codes (`WHERE code = ? AND is_active = 1`), skips inactive/deleted rows (`skipped_inactive_coupons`), and deactivates/tombstones previously configured codes omitted from an explicit `body.coupons` payload without touching unrelated DB-only rows.
- `save_settings` and `delete_coupon` both sit strictly behind `$admin = requireAdminUser($pdo);` (`admin.php:144`). Both write inside InnoDB transactions with `rollBack()` on error; uncaught exceptions flow to `bootstrap.php`'s JSON `500` handler without leaking stack traces or DB details.
- **Database verification gap:** No MariaDB instance or working local MySQL binary exists in this environment (`mariadb`/`docker`/`podman` absent; Homebrew `mysql 9.5.0_3` broken on missing `libabsl_base.2508.0.0.dylib`). Marked `PENDING`.

### `FE-014` — Checkout Receipt Lifecycle
- Automated mocked lifecycle tests (`fe014_checkout_lifecycle_test.mjs`) verified server-gated `onSuccess`, actual `payment_id`, duplicate in-flight suppression, single entitlement on duplicate `handler`, rejection of `verified: false` / `400 invalid_signature`, and cancellation via `ondismiss`.
- **Staging verification gap:** `STAGING_URL` and `TEST_DB_HOST` are unset in this environment. Real Razorpay Test Mode checkout against an isolated staging database is marked `PENDING`.

### `FE-017` — Legacy Passcode Compatibility
- Legacy `payload['pc']` fallback in `public/api/card.php` (lines 50, 115–116) is preserved intact and protected by rate limiting, dummy-hash timing mitigation, and `stripPrivateCardFields()`.
- New cards exclusively hash `pc` with `password_hash()` into `cards.passcode_hash` and never persist plaintext `pc` or `ue` in `payload_json`.
- Audit query in `WAVE-1-REMAINING-RISKS.md` is strictly `SELECT`-only and separate from migration steps.
- Owner-only `public/api/account.php:26` legacy `ue` observation is recorded as `DEFERRED`.
