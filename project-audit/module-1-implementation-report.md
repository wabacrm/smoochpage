# SmoochPage 2.0 — Module 1 Implementation Report

**Branch:** `feature/module-1-unified-catalog`  
**Base Commit:** `726fb60` (`origin/main`)  
**Status:** Implemented & verified locally; ready for PR review (not merged or deployed).

---

## 1. Original Problems Addressed
1. **Fragmented Template Catalog**: `src/data/templates.ts` defined 11 templates (`sorry`, `miss`, `thanks`, `bday`, `love`, `cheer`, `loveos`, `bestie`, `membook`, `diwali`, `dinner`), while `src/mohit/data/catalog.ts` exposed only 9 products (`thanks` and `cheer` were missing) and had no live MySQL catalog endpoint.
2. **Entitlement Mismatch (`bday`)**: `catalog.ts` marketed `birthday-special` (`bday`) as **Free (`₹0`)**, while `public/api/card.php` (`cardRequiresProEntitlement()`) gated `'bday'` as Pro (`402 no_credits`).
3. **Outdated Privacy Policy Copy**: `src/pages/LegalPages.tsx` (`PrivacyPolicyPage`) stated that card payloads were only encoded in `#m=` fragments and stored locally in `localStorage`, omitting Firebase Authentication, MySQL storage, Razorpay payments, and SMTP emails.
4. **Recipient PIN Brute-Force Risk**: `POST /api/card.php?action=unlock` had no persistent per-card/per-IP rate limiting or HTTP `429` throttling.

---

## 2. Files Inspected
- `project-audit/SMOOCHPAGE_FINAL_DATABASE.sql`
- `public/api/card.php`, `public/api/razorpay-order.php`, `public/api/lib/payments.php`, `public/api/lib/response.php`, `public/api/admin.php`
- `src/data/templates.ts`, `src/mohit/data/catalog.ts`
- `src/mohit/pages/MohitHomePage.tsx`, `MohitTemplatesPage.tsx`, `MohitProductPage.tsx`, `MohitCreatePage.tsx`, `src/mohit/components/MohitNavbar.tsx`
- `src/utils/payment.ts`, `src/pages/LegalPages.tsx`
- Existing suites in `tests/`

---

## 3. Files Created or Modified

### Created
- `project-audit/module-1-database-migration.sql` — Additive, reversible MySQL migration extending `templates`, seeding all 11 canonical rows via `INSERT IGNORE`, and creating `card_unlock_attempts`.
- `public/api/lib/catalog.php` — Authoritative PHP catalog registry (`getCanonicalTemplateCatalogDefaults()`, `listPublicTemplates()`, `resolveTemplateForCard()`).
- `public/api/templates.php` — Public read-only `GET /api/templates.php` (supports `?slug=` lookup and full catalog + plans metadata).
- `public/api/lib/rate_limit.php` — Persistent MySQL transactional PIN unlock rate limiter (`checkCardUnlockRateLimit()`, `recordFailedCardUnlockAttempt()`, `clearCardUnlockAttempts()`).
- `tests/module1_catalog_rate_limit_test.php` — PHP automated tests for 11-template catalog rules & PIN rate limiting.
- `tests/module1_catalog_parity_test.mjs` — Node automated parity check between `src/mohit/data/catalog.ts`, `src/data/templates.ts`, PHP backend defaults, and `PrivacyPolicyPage`.
- `project-audit/module-1-implementation-report.md` — This report.

### Modified
- `public/api/card.php` — Wired `resolveTemplateForCard()` into `cardRequiresProEntitlement()` (aligning `bday` as Free unless passcode/photo/memories/proposal are attached) and enforced persistent rate limiting + constant-work timing guard on `POST ?action=unlock`.
- `src/mohit/data/catalog.ts` — Added `thank-you-note` (`thanks`) and `cheer-up-hug` (`cheer`) to complete all 11 templates; added `useCatalog()` & `refreshCatalog()` consuming `/api/templates.php` with explicit `'live' | 'fallback'` source tracking and error reporting.
- `src/mohit/pages/MohitHomePage.tsx`, `src/mohit/pages/MohitTemplatesPage.tsx`, `src/mohit/pages/MohitProductPage.tsx`, `src/mohit/components/MohitNavbar.tsx`, `src/mohit/pages/MohitCreatePage.tsx` — Updated storefront pages and navbar to consume `useCatalog()` and align Pro gating (`requiresPro = (product.isPro ?? product.price > 0) || Boolean(passcode.trim()) || Boolean(photoDataUrl)`).
- `src/pages/LegalPages.tsx` — Updated `PrivacyPolicyPage` to accurately describe Firebase Authentication, MySQL storage, server-hashed passcodes, Razorpay, SMTP, analytics, and data deletion.

---

## 4. Database Migration Details & Application Instructions
Migration file: `project-audit/module-1-database-migration.sql`

### Safely Applying in Hostinger phpMyAdmin
1. **Back up** the existing database first (`Export -> Quick -> SQL`).
2. Open phpMyAdmin -> select the SmoochPage database -> **Import** `project-audit/module-1-database-migration.sql`.
3. Verify:
   - `SHOW COLUMNS FROM templates;` shows the new metadata columns (`category_label`, `tagline`, `mrp_inr`, etc.).
   - `SELECT slug, template_key, price_inr, is_pro, is_active FROM templates ORDER BY sort_order;` returns all 11 rows without altering pre-existing rows.
   - `SHOW TABLES LIKE 'card_unlock_attempts';` confirms the rate-limit table exists.

---

## 5. Final Catalog Architecture
- **Single Source of Truth**: MySQL `templates` table + `public/api/lib/catalog.php` defaults.
- **Public Read-Only API**: `GET /api/templates.php` returns active templates (plus optional `?slug=...`) without exposing internal admin/database credentials.
- **Resilient Frontend**: `useCatalog()` fetches `/api/templates.php`, distinguishes `source: 'live'` vs `source: 'fallback'`, displays a non-blocking retry link when offline/fallback is active, and never treats a failed fetch as an empty catalog.

---

## 6. Final Pricing & Entitlement Rules (Preserving Backward Compatibility)
- **Existing Razorpay Plans Unchanged**: `pro_card` (`₹49`, 1 credit), `couple_bundle` (`₹149`, 5 credits), and `lifetime_vip` (`₹299`, `-1` unlimited) in `public/api/lib/payments.php` remain intact.
- **Server-Authoritative Entitlement Check (`card.php`)**:
  - Cards with passcode, uploaded photo, memory gallery, or proposal (`hasPasscode`, `p`, `mem`, `pr`) always require Pro entitlement (1 credit or active VIP/Pro).
  - Otherwise, `resolveTemplateForCard()` checks `templates.is_pro` (and `is_active`) in MySQL:
    - **Free (`is_pro = 0`, `price_inr = 0`)**: `bday` (`birthday-special`), `sorry` (`seal-todo-sorry`), `thanks` (`thank-you-note`), `cheer` (`cheer-up-hug`).
    - **Pro-Gated (`is_pro = 1`, `price_inr > 0`)**: `love` (`₹49`), `bestie` (`₹49`), `diwali` (`₹49`), `miss` (`₹25`), `membook` (`₹59`), `dinner` (`₹69`), `loveos` (`₹149`).

---

## 7. PIN Rate-Limiting Design
- Implemented in `public/api/lib/rate_limit.php` backed by `card_unlock_attempts`:
  - Scoped by **both** `(card_id, sha256(ip))` and a global per-IP burst bucket (`__global_ip__`).
  - **Progressive Lockouts**:
    - 1–4 failed attempts: allowed (`401 invalid_passcode`).
    - 5–7 failed attempts: **60s** lockout (`429 rate_limit_exceeded` + `Retry-After`).
    - 8–11 failed attempts: **300s** lockout.
    - 12+ failed attempts: **900s** lockout.
  - **Cooldown & Reset**: Counter decays cleanly after 30 minutes of inactivity past lock expiry, and resets immediately on a valid PIN unlock.
  - **Race & Timing Safety**: MySQL `FOR UPDATE` row locking inside transactions; constant-work dummy `password_verify()` when a card is missing or unlocked without hash.

---

## 8. Test Results (Executed After Final Edit)
- **PHP Syntax (`find public/api -maxdepth 2 -name "*.php" -exec php -l {} +`)**: All 24 PHP files passed with zero syntax errors.
- **`php tests/phase2b_auth_test.php`**: **16 passed, 0 failed**.
- **`php tests/phase2c_payment_test.php`**: **24 passed, 0 failed**.
- **`php tests/phase2d_admin_smtp_test.php`**: **10 passed, 0 failed**.
- **`php tests/module1_catalog_rate_limit_test.php`**: **20 passed, 0 failed**.
- **`node tests/module1_catalog_parity_test.mjs`**: **Passed** (11/11 frontend-backend catalog parity + Privacy Policy assertions).
- **`npm run lint` (`oxlint`)**: Exited 0 (pre-existing warnings only in untouched files; zero errors).
- **`npm run build` (`tsc -b && vite build`)**: **Passed** (built in 649ms).
- *Note on `tests/phase2b_frontend_api_test.mjs` and `tests/phase2c_unlock_test.mjs`*: Under bare Node v24 ESM loader, extensionless TS imports (`./firebase`, `../lib/api`) throw `ERR_MODULE_NOT_FOUND` (existing pre-Module-1 Node ESM resolver limitation); full TypeScript compilation and Vite bundling (`npm run build`) verified all frontend modules cleanly.

---

## 9. Unresolved Commercial Decisions for Product Owner
1. **Per-Template Checkout vs Uniform Pro Pass**: Storefront cards display `₹25` (`miss`), `₹49` (`love`/`bestie`/`diwali`), `₹59` (`membook`), `₹69` (`dinner`), and `₹149` (`loveos`), while Razorpay currently sells 3 credit/access plans (`pro_card` ₹49 / 1 credit, `couple_bundle` ₹149 / 5 credits, `lifetime_vip` ₹299 / unlimited). Confirm whether paid templates should remain unified under the ₹49 1-credit Pro Pass or transition to per-template Razorpay order pricing in a future phase.
2. **`miss-you-closer` & `best-friend-box` Tiering**: Confirm whether `miss` (`₹25`) and `bestie` (`₹49`) should remain Pro-gated (`is_pro = 1`, matching their storefront prices) or be offered free.
