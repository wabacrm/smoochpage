# SmoochPage — Wave 2 Remaining Risks & Deferred Items

- **Branch:** `fix/wave-2-customer-experience-mobile`
- **Auto-Deploy Warning:** GitHub Actions workflow **`449419471` (`Deploy SmoochPage to Hostinger`) is currently `active`**. Merging the Wave 2 PR into `main` will immediately trigger a production deployment to `https://smoochpage.store`. **Do NOT merge without explicit owner approval.**

---

## 1. Wave 2 Minor Cosmetic Notes (Non-Blocking)
- **Responsive browser verification is now COMPLETE (host-verified on `http://127.0.0.1:4174` across `320px`, `375px`, `768px`, and `1280px`).** Two minor cosmetic items remain:
  - In the inline `"Write a review"` form, the native `<select>` inner label `5 ★` appears slightly top-aligned inside its `42px` box (outer input boxes align cleanly at `centerY=536`).
  - In `ProUpgradeModal` at `1280×800` (2-column row), the placeholder `"Email for receipt (optional)"` clips its trailing `)`; mobile `375×812` displays the full string.
- **Static-preview limitation:** Local preview ran without a PHP backend, so signed-in E2E flows (`MohitCreatePage` upload/publish, `MohitProductPage` real review submission, `MohitAccountPage`, `MohitAnalyticsPage`, `AdminPage`) and live MySQL responses remain post-deploy / staging verification items.

## 2. Carried-Over Wave 1 Pre-Production / Operator Checks
- **`FE-006` (Live MariaDB 12.3.4 coupon sync):** Not yet executed against an isolated secondary Hostinger MariaDB database (local Homebrew `mysql 9.5.0_3` is broken on missing `libabsl_base.2508.0.0.dylib`; no Docker/Podman/MariaDB locally).
- **`FE-014` (Real Razorpay Test Mode receipt E2E):** Unit-tested locally (`3/3` lifecycle checks), not yet re-run through real Razorpay Test Mode checkout on staging/production after Wave 1/Wave 2 changes.
- **`FE-017` (Legacy `payload['pc']` fallback) — PASS (Owner Production Verification):** Production verification confirmed **3 active cards, 0 legacy fallback cards, and 0 manual-check cards**. (The defensive fallback remains harmless in code until separately scheduled for cleanup.)

## 3. Known Deferred Backlog (Out of Scope for Wave 2)
- **`FE-007`:** Admin Panel 2.0 tabs and subscription checkout UI (Module 2+ scope).
- **`FE-012`:** Custom profile name persistence/revert behavior across sync.
- **`FE-013`:** Legacy `Grant Pro` toggle cleanup in Admin.
- **`FE-016`:** Minor concurrency/race edge cases in `src/lib/auth.ts`.
- **`FE-018`:** Cross-account `localStorage` scoping on shared devices.
- **`FE-022`:** Full interactive mechanic rebuilds for `LoveFlix`, `Dinner`, and `Love` templates (Wave 2 delivered `MemoryBook` photo/caption rendering, `BestieBox` interactive checklist toggles, `SorryGame` button semantics, `MissGame` Pointer Events, and a11y labels across all 11 templates).
- **Backend hygiene:**
  - `public/api/account.php` legacy `ue` stripping.
  - `normalizeCouponCode()` vs `public/api/lib/payments.php` punctuation-handling alignment.
- **Tooling / CI:**
  - GitHub Actions Node 20 deprecation upgrade and adding a dedicated PR CI workflow (typecheck, lint, build, PHP/Node tests).
  - Pre-existing `tests/phase2b_frontend_api_test.mjs` and `tests/phase2c_unlock_test.mjs` Node v24 ESM compatibility.
- **Lint warnings:** `oxlint` reports `26` pre-existing warnings (`0` errors) across `51` files (e.g., `set-state-in-effect` in `usePageReady.ts`, `payment.ts`, `WaxSealEnvelope.tsx`, `catalog.ts`, and `Date` purity in `SiteFooter.tsx`).
- **Pre-existing Contact email inbox:** `ContactPage` now opens a `mailto:support@smoochpage.store` draft rather than pretending to store a server submission; confirm `support@smoochpage.store` is monitored (or build a rate-limited server contact endpoint in a later module).
