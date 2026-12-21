# SmoochPage — Task 1 Complete Frontend Audit Final Report

**Audit Date:** `2026-12-14 16:52 UTC`  
**Mode:** Strictly **READ-ONLY** audit — zero application source code edited, zero DB writes/migrations, zero deployments/merges, zero Razorpay/Firebase setting changes, zero secrets or PII printed. Module 2 NOT started.  
**Git Baseline:** Branch `fix/anonymous-public-catalog` @ `fe6f19a156be6029fac96d4afd711975060f2edb` (`origin/main`: `e2abca71acca2c3555d769065b50d57391f83a66`, zero diff).

---

## 1. Executive Summary

SmoochPage's frontend **renders cleanly, loads fast (459ms Vite build, route-level lazy loading), passes TypeScript (`tsc -b --noEmit`), `oxlint` (0 errors), and live signed-out HTTP/browser security checks (0 console errors, 0 failed network assets across 132 route-viewport checks)** — and Module 1's live MySQL anonymous catalog (`PR #4`) is working properly.

However, a 100%-coverage line-by-line audit of all **48 `src/` files** uncovered **7 P0**, **16 P1**, **19 P2**, and **12 P3** findings (**54 total**). The frontend is **visually promising on desktop**, yet carries significant **architectural debt, split legacy/modern systems, broken checkout/admin wiring, silent failure paths, mobile clipping, and WCAG accessibility gaps** that should be addressed systematically before scaling marketing, enabling Live Mode, or building Module 2+.

**Honest Overall Frontend Health Grade:** **`C+ / Functional Beta — Needs Targeted Hardening Before Live Mode & Module 2`**

---

## 2. Verified Coverage (Actual Counts Only)

| Dimension | Count Verified | Method |
|---|---:|---|
| **Discovered `<Route>` declarations** | **30** | `src/App.tsx` (17 app/legal/admin + 11 forced recipient + 1 wildcard + 1 unreachable `*`) |
| **Page files inspected (100%)** | **13** files / **19** route screens | Full line-by-line read (incl. all 6 pages inside `LegalPages.tsx`) |
| **`src/` files inspected (100%)** | **48** code/style/asset files (`17,835` lines) | 5 parallel read-only specialist auditors + static scans |
| **Major components / utils audited** | **28** components/pages + **6** utils + **1** hook | Exact line-by-line table in `FRONTEND-COMPONENT-AUDIT.md` |
| **Templates inspected individually** | **11 / 11** | Listing, detail, creator, and recipient game mechanics |
| **Interactive controls cataloged** | **100+** controls across all routes | Exact `file:line` & status in `FRONTEND-INTERACTION-AUDIT.md` |
| **Responsive viewports live-tested** | **12 / 12** (`320` to `1920px`) × **11** routes = **132 checks** | Real headless browser on `https://smoochpage.store` (read-only) |
| **Automated tests / checks run** | `tsc -b`, `oxlint`, `vite build`, 4 Node scripts (`2` pass, `2` env fail) | Actual exit codes & warning counts recorded |

---

## 3. Most Critical Findings (P0 & Top P1)

### P0 — Critical (7)
1. **`FE-001` Open redirect / unsafe link targets:** Unvalidated `next`/`back` query params in [`MohitAuthPage.tsx`](file:///Users/rexmedia/Downloads/smoochpage/src/mohit/pages/MohitAuthPage.tsx#L11-L12) (`CreatorPage.tsx:62,356`).
2. **`FE-002` Defense-in-depth script injection:** Unescaped `meta_pixel_id`, `ga4_id`, `clarity_id` interpolation into inline `<script>.textContent` in [`analytics.ts`](file:///Users/rexmedia/Downloads/smoochpage/src/utils/analytics.ts#L23-L57) (currently mitigated server-side on write).
3. **`FE-003` Silent paywall bypass + plaintext PIN leak:** `buildSmartShareUrl()` in [`codec.ts`](file:///Users/rexmedia/Downloads/smoochpage/src/utils/codec.ts#L214-L223) catches `401/402/500` and emits `#m=` hash links with plaintext `pc` (used by `CreatorPage` & `CoupleKeepsakeHub`).
4. **`FE-004` Server drops 8 active `CardPayload` keys:** [`public/api/card.php:78`](file:///Users/rexmedia/Downloads/smoochpage/public/api/card.php#L78) strips `ts`, `gf`, `ll`, `po`, `pp`, `rep`, `pb`, `song` on server save/update.
5. **`FE-005` Unstyled `ProUpgradeModal`:** **16 missing/orphaned CSS classes** (and `btn-soft` on `AdminPage.tsx:393`).
6. **`FE-006` Broken admin coupon deletion:** `×` in `AdminPage.tsx:731-738` never calls `delete_coupon`; removed coupons stay active in MySQL.
7. **`FE-007` Missing Module 1 Admin & Subscription UIs:** Zero UI for `templates`, `subscription_plans` (including `monthly_discount_cap_inr`), `payment_reconciliations`, authoritative MySQL `coupons`, or user subscription checkout.

### Highest-Impact P1 Highlights (16 total — see `FRONTEND-PRIORITIZED-BUG-BACKLOG.md`)
- Fake `ContactPage` form (`LegalPages.tsx:248-252`, zero backend call).
- Review submission falsely reports green `"Review saved"` on error and omits 1–2★ (`MohitProductPage.tsx:139-166`).
- Legacy `Instant Pro Pass (₹49)` + `LOVE20` shown on Free/owned/₹149 templates (`MohitProductPage.tsx:647`).
- Hardcoded fake social-proof toast, static `88/9/2/1/0%` histogram, and fake reviews appended to live templates.
- Profile name edit silently reverts on next sync (`MohitAccountPage.tsx:82` vs `auth.php:233`).
- Admin `Grant Pro` flips unused `users.is_pro` instead of real entitlements.
- Checkout modal stale receipt, immediately unmounted receipt in `MohitCreatePage`, and un-clearable inputs.
- Auth signup `displayName` race, logout resurrection race, error-path session clobber.
- Unsanitized `pal` CSS injection, creator email `ue` leaked in `#m=`, unconditional tracking on private cards, cross-account `localStorage` leaks, analytics `list[0]` wrong-card fallback.
- Live mobile clipping (`/` `+100px` @ `320px` through `+6px` @ `414px`; Mohit `Sign in` `+25px` @ `320px` & `+34px` @ `768px`, wraps @ `375/768px`).
- `LetterReveal` typewriter rewind, `MissGame` touch/leak/320px overlap, `SorryGame` chai keyboard block, `DiwaliGame` 320px clip, `CoupleStudioPanel` silent `slice(0,N)` eviction & missing `loveList` delete.
- Copy-vs-mechanic gap on 5 flagship paid templates (`loveos` ₹149, `dinner` ₹69, `membook` ₹59, `bestie` ₹49, `love` ₹49).
- Global `user-scalable=no`, 0 `prefers-reduced-motion`, 0 active `:focus-visible`, 52/54 unlabeled inputs, incomplete `robots.txt`.

---

## 4. Test & Build Results (Task 1 Execution)

| Command | Result |
|---|---|
| `npx tsc -b --noEmit` | **PASS** (`TSC_OK`, 0 errors) |
| `npm run lint` (`oxlint`) | **0 errors, 24 warnings** (`11` `set-state-in-effect`, `9` `exhaustive-deps` at `MohitCreatePage:106`, `3` `purity`, `1` `only-export-components`) |
| `npm run build` (`vite build`) | **PASS** (`459ms`; main chunk `index-OVQTcb0g.js` `393.49 kB` / `122.08 kB` gzip) |
| `node --test tests/anonymous_catalog_loading_test.mjs` | **6 passed, 0 failed** |
| `node tests/module1_catalog_parity_test.mjs` | **PASS** (11/11 templates + Privacy Policy) |
| `node --test tests/phase2b_frontend_api_test.mjs` | **FAIL (env)** — pre-existing `ERR_MODULE_NOT_FOUND` on extensionless `./firebase` in bare Node v24 |
| `node --test tests/phase2c_unlock_test.mjs` | **FAIL (env)** — pre-existing `ERR_MODULE_NOT_FOUND` on extensionless `../lib/api` in bare Node v24 |
| Unit/component/E2E test runner (`vitest`/`jest`/`playwright`/`cypress`) | **NOT RUN** — none installed in `package.json` |
| Authenticated browser mutations / payments / emails / deletes | **NOT RUN** — prohibited by read-only audit rules |

---

## 5. Generated Audit Deliverables (All 10 in `project-audit/`)

1. [`FRONTEND-ROUTE-INVENTORY.md`](file:///Users/rexmedia/Downloads/smoochpage/project-audit/FRONTEND-ROUTE-INVENTORY.md)
2. [`FRONTEND-COMPONENT-AUDIT.md`](file:///Users/rexmedia/Downloads/smoochpage/project-audit/FRONTEND-COMPONENT-AUDIT.md)
3. [`FRONTEND-INTERACTION-AUDIT.md`](file:///Users/rexmedia/Downloads/smoochpage/project-audit/FRONTEND-INTERACTION-AUDIT.md)
4. [`FRONTEND-USER-FLOW-AUDIT.md`](file:///Users/rexmedia/Downloads/smoochpage/project-audit/FRONTEND-USER-FLOW-AUDIT.md)
5. [`FRONTEND-TEMPLATE-INTEGRATION-AUDIT.md`](file:///Users/rexmedia/Downloads/smoochpage/project-audit/FRONTEND-TEMPLATE-INTEGRATION-AUDIT.md)
6. [`FRONTEND-AUTH-ACCOUNT-ADMIN-AUDIT.md`](file:///Users/rexmedia/Downloads/smoochpage/project-audit/FRONTEND-AUTH-ACCOUNT-ADMIN-AUDIT.md)
7. [`FRONTEND-RESPONSIVENESS-AUDIT.md`](file:///Users/rexmedia/Downloads/smoochpage/project-audit/FRONTEND-RESPONSIVENESS-AUDIT.md)
8. [`FRONTEND-PERFORMANCE-ACCESSIBILITY-AUDIT.md`](file:///Users/rexmedia/Downloads/smoochpage/project-audit/FRONTEND-PERFORMANCE-ACCESSIBILITY-AUDIT.md)
9. [`FRONTEND-PRIORITIZED-BUG-BACKLOG.md`](file:///Users/rexmedia/Downloads/smoochpage/project-audit/FRONTEND-PRIORITIZED-BUG-BACKLOG.md)
10. [`TASK-1-FRONTEND-AUDIT-FINAL-REPORT.md`](file:///Users/rexmedia/Downloads/smoochpage/project-audit/TASK-1-FRONTEND-AUDIT-FINAL-REPORT.md) *(this report)*

---

## 6. Recommended Next Step (Before Module 2 / Live Mode)

Before starting feature expansion or switching Razorpay to Live Mode, execute a focused **Hardening & Stabilization Sprint** in priority order:

1. **Wave 1 — Security & Checkout Correctness (1–2 PRs):** Fix `FE-001` (`next`/`back` validation), `FE-002` (`analytics.ts` client validation), `FE-003` (`CreatorPage` `buildSmartShareUrl` bypass), `FE-004` (`card.php:78` keepsake keys), `FE-005` + `FE-014` + `FE-015` (`ProUpgradeModal` CSS, stale receipt, un-clearable inputs, live prices), `FE-006` (admin `delete_coupon`), and `FE-017` (`pal` hex validation, strip `ue`, skip tracking on private cards).
2. **Wave 2 — Core UX, Mobile & Account Bugs (1–2 PRs):** Fix `FE-008` (Contact form), `FE-009` (Review submit error handling), `FE-010` (remove legacy `Instant Pro Pass ₹49` on `MohitProductPage`), `FE-011` (remove fake proofs/histogram/reviews), `FE-012` (name edit revert), `FE-016` (auth races), `FE-018` (`localStorage` leaks & `list[0]`), `FE-019` (404 page, URL category sync, photo upload leak, dup toast, feedback auth), `FE-020` (header overflow @ `320/768px` & `/` clipping), and `FE-021` (`LetterReveal`, `MissGame`, `SorryGame`, `DiwaliGame`, `CoupleStudioPanel`).
3. **Wave 3 — Module 1 Admin Panel Completion + A11y Baseline:** Build `FE-007` (`templates`, `subscription_plans`, `payment_reconciliations`, MySQL `coupons`) & fix `FE-013` (`Grant Pro`), plus `FE-023` (`user-scalable=no`, `prefers-reduced-motion`, `:focus-visible`, ARIA, `robots.txt`).
4. **Wave 4 — Product Alignment (Module 2+):** Deliver the promised interactive experiences on `loveos` (LoveFlix), `membook` (real photos), `dinner`, `bestie`, and `love` (`FE-022`), unify `/` with `/mohit`, and add automated `vitest` + `playwright` coverage.

**Stopped here awaiting explicit approval before making any code changes.**
