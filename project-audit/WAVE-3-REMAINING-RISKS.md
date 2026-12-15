# SmoochPage — Wave 3 Remaining Risks & Dependencies

- **Branch:** `fix/wave-3-trust-payments-customer-journeys`
- **Auto-Deploy Warning:** GitHub Actions workflow **`449419471` (`Deploy SmoochPage to Hostinger`)** is currently **`active`**. Merging this PR into `main` will immediately trigger a production deployment to `https://smoochpage.store`. Keep unmerged until explicit owner approval.

---

## 1. Blocked / Not Tested Items (Honest Status)
- **`FE-006` — Isolated MariaDB 12.3.4 Coupon Sync (BLOCKED locally):**
  - Local environment has no `mariadb`, `docker`, or `podman`, and Homebrew `mysql 9.5.0_3` fails to load `libabsl_base.2508.0.0.dylib`.
  - Recommended execution path: run the portable verification script against an isolated secondary Hostinger MariaDB 12.3.4 test database (never production `u633762037_db`).
- **`FE-014` — Real Razorpay Test Mode Checkout Receipt E2E (NOT TESTED in Wave 3):**
  - Requires a dedicated Firebase test account and Test Mode card checkout against the PHP/MySQL backend (after Wave 3 deploys, or on staging). Do **not** switch Razorpay to Live Mode.
- **Signed-In Live E2E Flows (NOT TESTED locally):**
  - Full account summary loading, name update persistence, photo upload + card publishing, review submission + admin approval/rejection, and admin coupon deletion need a quick post-deploy smoke check against the live PHP/MySQL backend.

## 2. Production Database Hygiene (Separate Future Decision)
- **Seeded `templates.rating` / `templates.review_count` / `templates.likes_count` columns in MySQL:**
  - Wave 3 makes `public/api/templates.php` and `resolveTemplateForCard()` **ignore** those seeded columns and compute ratings exclusively from `reviews WHERE status = 'approved'`.
  - **No production SQL writes were performed.** Once convenient, you may optionally run a separately approved cleanup `UPDATE` to zero those historical seeded columns (no urgency — the public API no longer exposes them).

## 3. Deferred Roadmap / Future Scope
- **Email Automation Center:** `sendWelcomeEmail()`, `sendOrderConfirmationEmail()`, and `sendPaymentConfirmationEmail()` in `public/api/lib/mailer.php` (copy hardened in Wave 3) are not yet wired automatically into auth/payment fulfillment paths to avoid blocking webhooks on synchronous SMTP calls. Build a queued/async Email Automation Center in a dedicated future module (with strict separation and consent/unsubscribe for promotional mail).
- **Admin Panel 2.0 (`FE-007`, `FE-013`):** Full template/subscription management UI and replacing legacy `Grant Pro` toggle with explicit entitlement records.
- **Auth & Local Draft Hardening (`FE-016`):** Full `src/lib/auth.ts` concurrency audit and per-UID scoping of `mohit_notifications_v1` in `MohitNavbar.tsx` / `MohitCreatePage.tsx` (account & analytics pages are now strictly server-scoped).
- **Interactive Experience Upgrades (`FE-022`):** Full interactive mechanic rebuilds for `LoveFlix`, `Dinner`, and `Love`.
- **Tooling / CI:**
  - Upgrade GitHub Actions from deprecated Node.js 20 actions (`actions/checkout@v4`, `actions/setup-node@v4`, `SamKirkland/FTP-Deploy-Action@v4.3.5`).
  - Add a dedicated PR CI workflow running `tsc`, `oxlint`, `vite build`, Node tests, and PHP tests automatically.
  - Pre-existing `tests/phase2b_frontend_api_test.mjs` and `tests/phase2c_unlock_test.mjs` Node v24 ESM compatibility.
- **Lint Warnings:** `26` pre-existing `oxlint` warnings (`0` errors) across `52` files.
