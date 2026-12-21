# SmoochPage 2.0 — Complete Product Audit

**Audit Date:** 2026-12-14  
**Codebase Inspected:** `src/`, `public/api/`, `.github/workflows/deploy-hostinger.yml`, `project-audit/SMOOCHPAGE_FINAL_DATABASE.sql`  
**Mode:** Strictly Audit-Only (no code, DB, or config modified)

---

## 1. Executive Summary

SmoochPage has evolved from a single-page interactive card prototype into a secure, MySQL-backed SaaS platform running on **React 19 + TypeScript + Vite 8**, **PHP 8+**, **MySQL (15 tables)**, **Firebase Authentication**, **Razorpay**, and **PHPMailer SMTP** on Hostinger shared hosting.

To become **SmoochPage 2.0**—a scalable, extraordinary interactive digital gifting marketplace where new cinematic templates can be launched without rebuilding the app—the platform must solve **four core product gaps**:
1. **Unify the Split Product Experience:** Classic Studio (`/`, `CreatorPage.tsx`) has deep couple-keepsake features (timers, Polaroids, virtual gifts, promises, poems), while the modern `/mohit` storefront (`MohitCreatePage.tsx`) has the superior conversion UI but lacks most Keepsake modules.
2. **Resolve Catalog-to-Checkout Pricing & Entitlement Mismatches:** `src/mohit/data/catalog.ts` shows per-template prices (`₹0`, `₹25`, `₹59`, `₹69`, `₹149`), while `razorpay-order.php` only sells 3 bundle tiers (`₹49`, `₹149`, `₹299`). Meanwhile, `public/api/card.php` gates `bday` as Pro even though `catalog.ts` markets `birthday-special` as Free (`₹0`).
3. **Transition from Hardcoded Mini-Games to a Data-Driven Scene & Timeline Engine:** All 11 templates are currently hardcoded JSX components (`MiniGames.tsx`, `NewWorlds.tsx`) using emojis and static steps. A JSON-driven **Scene Graph + Interaction + Motion + Audio Engine** will allow launching rich new experiences via database/template packs without duplicating React code.
4. **Upgrade Admin & Lifecycle Automation:** Admin has strong security (`requireAdminUser()` + `admin_audit_logs`) and basic CRUD/SMTP, but lacks event-driven welcome/payment/abandoned-checkout emails, consent/unsubscribe management, template publishing CRUD UI, and cohort/revenue charts.

---

## 2. What Should Be Retained, Improved, or Replaced

| Area | Retain | Improve | Replace |
| :--- | :--- | :--- | :--- |
| **Auth & Security** | Firebase Auth (`src/lib/auth.ts`), JWT verification (`lib/auth.php`), `apiRequest()` | Wire `sendWelcomeEmail` on `is_new_user`; add account deletion flow | None (already hardened in Phase 2B–2D) |
| **Payments & Credits** | Razorpay order/verify/webhook (`lib/payments.php`), `purchases` + `credit_transactions` | Align per-template pricing (`templates` table) with `razorpay-order.php` | Static 3-plan-only assumption when selling individual ₹25–₹149 templates |
| **Storefront (`/mohit`)** | `MohitHomePage`, `MohitTemplatesPage`, `MohitProductPage`, `MohitNavbar`, `MohitFooter` | Replace artificial `usePageReady(220)` skeleton delay with real data loading; add `thanks` & `cheer` to catalog; load templates from `/api/templates.php` | Hardcoded `MOHIT_PRODUCTS` as sole catalog source |
| **Editor** | `MohitCreatePage` 3-step stepper + `CreatorPage` Couple Keepsake modules | Merge Keepsake modules cleanly into `MohitCreatePage` with autosave, undo/redo, image cropper, font/theme picker, and live mobile preview | Split dual-editor maintenance (`CreatorPage` vs `MohitCreatePage`) |
| **Recipient Experience** | 4-stage flow (`WaxSealEnvelope` -> Game -> `LetterReveal` -> `CoupleKeepsakeHub`), Web Audio `sound.ts`, server passcode unlock | Persist partner replies (`CoupleKeepsakeHub`) to MySQL instead of `localStorage`; add `prefers-reduced-motion` support and richer SVG/canvas/Lottie-grade animations | Emoji-heavy static cards in `NewWorlds.tsx` |
| **Emails** | PHPMailer SMTP (`lib/mailer.php`) + `email_logs` | Add `email_events`, `email_campaigns`, `email_preferences` (consent/unsubscribe) + cron queue worker | Manual-only admin email sending for lifecycle events |

---

## 3. Strategic Priorities for SmoochPage 2.0
1. **Fix Production Pricing & Catalog Consistency (P0)** — Align `bday` free entitlement in `card.php`, sync `templates` table with `catalog.ts`, and support template-level checkout in `razorpay-order.php`.
2. **Unify Editor & Add Draft Autosave (P1)** — Bring Keepsake modules, image cropping, and MySQL draft autosave into `MohitCreatePage.tsx`.
3. **Interactive Scene Engine v2 (P2)** — Build the declarative Scene/Timeline/Hotspot/Audio renderer so new templates are JSON-configured rather than hardcoded.
4. **Event-Driven Email Automation & Admin 2.0 (P2)** — Wire transactional triggers + marketing automation with unsubscribe compliance.
