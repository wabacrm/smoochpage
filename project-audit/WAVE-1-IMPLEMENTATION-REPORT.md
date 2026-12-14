# SmoochPage Wave 1 — Implementation Report

**Branch:** `fix/wave-1-security-data-checkout-hardening`  
**Base Commit (`origin/main`):** `e2abca71acca2c3555d769065b50d57391f83a66`  
**Scope:** Wave 1 ONLY (`FE-001`, `FE-002`, `FE-003`, `FE-004`, `FE-005`, `FE-006`, `FE-014`, `FE-015`, `FE-017`)  
**Production Changes:** None (no merge, no deployment, no production DB writes, no config changes, Razorpay remains in Test Mode).  
**Pre-existing Audit Files:** All 31 pre-existing untracked files in `project-audit/` (including `MODULE-1-FINAL-PRODUCTION-SIGNOFF.md`) were left untouched.

---

## Summary Table

| ID | Priority | Finding | Status | Primary Files |
|---|---|---|---|---|
| `FE-001` | P0 | Auth / creator redirect validation | `FIXED AND VERIFIED` | `src/utils/url.ts`, `src/mohit/pages/MohitAuthPage.tsx`, `src/pages/CreatorPage.tsx` |
| `FE-002` | P0 | Analytics script injection & non-retryable init | `FIXED AND VERIFIED` | `src/utils/analytics.ts`, `src/App.tsx` |
| `FE-003` | P0 | Legacy `buildSmartShareUrl()` silent `#m=` bypass & PIN leak | `FIXED AND VERIFIED` | `src/utils/codec.ts`, `src/pages/CreatorPage.tsx`, `src/components/CoupleKeepsakeHub.tsx` |
| `FE-004` | P0 | `card.php` dropping 8 active `CardPayload` fields | `FIXED AND VERIFIED` | `public/api/lib/card_payload.php`, `public/api/card.php` |
| `FE-005` | P0 | Missing CSS classes in `ProUpgradeModal` & `AdminPage` `.btn-soft` | `FIXED AND VERIFIED` | `src/index.css`, `src/components/ProUpgradeModal.tsx` |
| `FE-006` | P0 | Admin coupon deletion not authoritative / resurrects on refresh | `FIXED BUT NOT FULLY VERIFIED` | `public/api/lib/coupons.php`, `public/api/admin.php`, `src/pages/AdminPage.tsx` |
| `FE-014` | P1 | Checkout modal state, receipt visibility, clearable inputs, close guard | `FIXED BUT NOT FULLY VERIFIED` | `src/components/ProUpgradeModal.tsx`, `src/mohit/pages/MohitCreatePage.tsx`, `src/pages/CreatorPage.tsx`, `src/mohit/pages/MohitProductPage.tsx` |
| `FE-015` | P1 | Stale hardcoded checkout pricing (`Instant Pro Pass (₹49)`) | `FIXED AND VERIFIED` | `src/mohit/pages/MohitProductPage.tsx`, `src/pages/CreatorPage.tsx` |
| `FE-017` | P1 | Recipient privacy, CSS-injection palette, `pc`/`ue` leakage, private-route tracking | `FIXED AND VERIFIED` | `src/utils/analytics.ts`, `src/utils/codec.ts`, `src/pages/RecipientPage.tsx`, `src/mohit/pages/MohitCreatePage.tsx`, `public/api/lib/card_payload.php`, `public/api/card.php` |

> **Status justification note:** `FE-006` and `FE-014` are marked `FIXED BUT NOT FULLY VERIFIED` because signed-in live Admin coupon deletion against MySQL and a live Razorpay Test Mode purchase receipt interaction were not executed during this local PR-preparation sprint (all unit tests, static checks, build checks, and signed-out browser checks passed).

---

## Detailed Changes

### `FE-001` — Safe Internal Redirect Validation
- Added `src/utils/url.ts` exporting `safeInternalPath(raw, fallback = '/mohit')`.
- Rejects protocol-relative URLs (`//`), absolute URLs, schemes (`javascript:`, `data:`), path colons, backslashes, ASCII control chars (via `charCodeAt` loop to keep ESLint spotless), and encoded `%5c`/`%00`/`%0a`/`%0d`.
- Validated via `new URL(trimmed, 'https://smoochpage.local')`.
- Wired into `MohitAuthPage.tsx` (`nextUrl`, `backUrl`) and `CreatorPage.tsx` (`backPath`).

### `FE-002` — Analytics Script Injection Defense-in-Depth
- Rewrote `src/utils/analytics.ts` with pure-TypeScript queue initialization (zero inline `<script>.textContent` string interpolation).
- Added strict validators: `isValidMetaPixelId` (`/^\d{5,20}$/`), `isValidGa4Id` (`/^G-[A-Z0-9]{4,16}$/`), `isValidClarityId` (`/^[A-Za-z0-9]{6,20}$/`).
- Made `initPromise` retryable by clearing it when fetch fails or returns non-OK.
- Replaced unconditional mount init in `src/App.tsx` with `<TrackingGate />` tied to `useLocation().pathname`.

### `FE-003` — Remove Legacy `buildSmartShareUrl()` Bypass
- Completely removed `buildSmartShareUrl()` from `src/utils/codec.ts`.
- Extended `saveCardAndBuildShareUrl()` to handle `err.code === 'template_purchase_required'` alongside `no_credits` (`402`), and restricted HTTP `404` and network `#m=` fallback strictly to `localhost` / `127.0.0.1` / `[::1]`.
- Added `buildPartnerReplyUrl()` for explicit, privacy-safe URL-fragment reply links (zero `/api/card.php` calls, zero credit consumption, strips `pc` and `ue`).
- Updated `src/components/CoupleKeepsakeHub.tsx` to use `buildPartnerReplyUrl()` with clear helper text.
- Updated `src/pages/CreatorPage.tsx` to use `saveCardAndBuildShareUrl()`, never fake a share URL on `401`/`402`/`500`/network error, surface a sign-in link on `401`, open `ProUpgradeModal` with authoritative catalog template details on `402`, and strip `pc`/`ue` before writing `localStorage` history entries.

### `FE-004` — Preserve All Active `CardPayload` Fields in PHP
- Created `public/api/lib/card_payload.php` requiring `response.php` (eliminating duplicate `sanitizeStringInput` declaration bugs discovered during testing).
- Preserves and strictly validates all 8 previously dropped fields (`ts`, `gf`, `ll`, `po`, `pp`, `rep`, `pb`, `song`) plus `cd`, `pr`, `pm`, and bounded legacy keys (`dt`, `lv`, `gft`, `prm`, `hs`, `dd`).
- Enforces theme/language/gift-type allowlists, ISO calendar date checks (`checkdate`), hex color checks for `pal`, HTTPS Spotify/YouTube host allowlist for `song`, and image data URL caps (`jpeg`/`jpg`/`png`/`webp`, max 450 KB).
- Wired `public/api/card.php` to `require_once __DIR__ . '/lib/card_payload.php'` and delegate `sanitizeCardPayload()` to `sanitizeCardPayloadWithCallback($data, 'jsonError')`.

### `FE-005` — Repair Missing Modal & Admin CSS (+ Viewport Portal Fix)
- Added responsive SmoochPage-themed CSS in `src/index.css` for all 16 missing `ProUpgradeModal` classes plus `.btn-soft` (used in `AdminPage.tsx:393`) and `.pro-coupon-remove`.
- Added `@media (max-width: 480px)` layout rules for narrow mobile viewports (`320px`/`375px`/`430px`).
- **Additional real bug found during browser verification:** `.m-fade-in` applies `animation: mFadeIn ... both` ending with `transform: translateY(0)`, which trapped `position: fixed` descendants and pushed `ProUpgradeModal` offscreen (`y = 1097px`) on desktop. Fixed by rendering `ProUpgradeModal` via `createPortal(..., document.body)` and raising `.modal-backdrop` `z-index` from `50` to `1000` (above sticky bars at `z-index: 60–70`).

### `FE-006` — Authoritative Admin Coupon Deletion
- Created `public/api/lib/coupons.php` with `deactivateCouponAuthoritatively(PDO $pdo, string $rawCode, array $defaultSettings)` using portable transactional `SELECT` + `UPDATE`/`INSERT`.
- Deactivates rows in `coupons` (`is_active = 0`) AND strips matching codes from `site_settings` (`setting_key = 'config'`) JSON — including persisting `config` when deleting the default-only `LOVE20` before the first `save_settings` call.
- **Additional real bug found during PHP testing:** `strtoupper(preg_replace('/[^A-Z0-9_-]/', '', $rawCode))` stripped lowercase letters before uppercasing (turning `'love20'` into `'20'`). Fixed to `preg_replace('/[^A-Z0-9_-]/', '', strtoupper($rawCode))`.
- Wired `public/api/admin.php` `delete_coupon` (strictly behind `requireAdminUser($pdo)`) to `deactivateCouponAuthoritatively()` + `recordAdminAuditLog()`.
- Wired `src/pages/AdminPage.tsx` `handleDeleteCoupon()` with `window.confirm`, duplicate-click guard (`deletingCouponCode`), authoritative `fetchAllAdminData()` refresh on success, and visible `couponError` without mutating UI on failure.

### `FE-014` — Checkout Modal State, Receipt Visibility & Input UX
- Reset modal state cleanly once per `open` transition using `wasOpenRef`, prefilling `name`/`email` once per open so users can clear both fields completely without snapping back.
- Blocked closing via backdrop, `×` button, and `Escape` key while `loading === true`; added `Escape` close when idle; added `role="dialog"`, `aria-modal="true"`, `aria-labelledby`, `aria-busy`.
- Converted promo row to `<form>` supporting Enter-key submit, busy state, clear error messages from backend responses, and a `Remove` button (`×`).
- Added `onContinue` callback so `MohitCreatePage.tsx` refreshes entitlements immediately in `onUnlocked` while keeping the verified Payment ID receipt visible until the user clicks `Continue →`.

### `FE-015` — Remove Stale Hardcoded Checkout Pricing
- Removed `Instant Pro Pass (₹49)` from `src/mohit/pages/MohitProductPage.tsx`; now shows `Buy Template (₹${product.price})` only when `product.price > 0 && !ownsProduct`, shows `Owned on your account ✓` when owned, and hides the `LOVE20` coupon hint on Free templates (caught during browser verification).
- Updated `src/pages/CreatorPage.tsx` top-bar pill and `<ProUpgradeModal />` to use authoritative catalog pricing from `useCatalog()` instead of opening a legacy ₹49 modal.
- Preserved the 4 free / 7 paid permanent ownership model unchanged; did not add subscription checkout UI.

### `FE-017` — Recipient Privacy & Payload Safety
- Blocked unconditional tracking on all 11 recipient routes, `/admin`, `/mohit/account`, `/mohit/analytics`, `/mohit/create`, and unknown wildcard routes (`isPrivateOrRecipientPath`).
- Honored `navigator.doNotTrack === '1'` and `navigator.globalPrivacyControl === true` (`shouldAllowTracking`).
- Removed `ue: user.email` from `MohitCreatePage.tsx` `buildPayload()`.
- Stripped `pc` and `ue` in `encodePayload()` (frontend), `localStorage` history entries, `sanitizeCardPayloadWithCallback()` (write path), and `stripPrivateCardFields()` on both `GET` and `POST ?action=unlock` in `public/api/card.php`.
- Validated hex colors in `sanitizePalette()` across `codec.ts`, `RecipientPage.tsx`, and `card_payload.php` to block CSS-injection payloads (`url(...)`, `expression(...)`).
