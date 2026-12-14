# SmoochPage 2.0 — Module 1 Final Implementation Report

**Branch:** `feature/module-1-unified-catalog`  
**Pull Request:** https://github.com/wabacrm/smoochpage/pull/3 *(Ready for review — NOT merged or deployed)*  
**Status:** Complete, verified locally across PHP/Node/TypeScript/Vite test suites.

---

## 1. Verified 11-Template Catalog & Individual Pricing

| # | `template_key` | Canonical `slug` | Title | Status | Individual Price (INR) |
|---:|---|---|---|---|---:|
| 1 | `bday` | `birthday-special` | Birthday Special | **Free** | ₹0 |
| 2 | `sorry` | `seal-todo-sorry` | Seal & Forgive Me | **Free** | ₹0 |
| 3 | `thanks` | `thank-you-note` | Thank You Note | **Free** | ₹0 |
| 4 | `cheer` | `cheer-up-hug` | Cheer Up Hug | **Free** | ₹0 |
| 5 | `miss` | `miss-you-closer` | Miss You — Pull Us Closer | **Paid (Permanent)** | ₹25 |
| 6 | `love` | `for-my-princess` | For My Princess | **Paid (Permanent)** | ₹49 |
| 7 | `bestie` | `best-friend-box` | Best Friend Box | **Paid (Permanent)** | ₹49 |
| 8 | `diwali` | `diwali-lights` | Diwali Lights | **Paid (Permanent)** | ₹49 |
| 9 | `membook` | `memory-book` | Memory Book | **Paid (Permanent)** | ₹59 |
| 10 | `dinner` | `sweet-proposal` | Sweet Proposal | **Paid (Permanent)** | ₹69 |
| 11 | `loveos` | `loveflix` | LoveFlix | **Paid (Permanent)** | ₹149 |

- All 11 templates are synchronized across `public/api/lib/catalog.php`, `public/api/templates.php`, `project-audit/module-1-database-migration.sql`, `src/data/templates.ts`, and `src/mohit/data/catalog.ts`.

---

## 2. Independent Monetisation Mechanisms

### A. Free Templates (₹0)
- `bday`, `sorry`, `thanks`, and `cheer` are completely free to create and publish without payment or subscription.
- **No** 1-free-card-per-customer cap, **no** free monthly allowance system, and **no** downgrade to free-template features.

### B. Individual Paid Template Purchases (Permanent Ownership)
- Customers purchase any paid template at its exact server-authoritative catalog price (`templates.price_inr * 100` paise) via `POST /api/razorpay-order.php` (`purchase_type: 'template'`).
- Fulfillment inserts an active, permanent row into `template_entitlements` (`status = 'active'`, no expiry).
- Does **not** convert into credits and does **not** consume subscription allowances.
- Prevents duplicate purchase of already-owned templates (`409 already_owned`).
- Ownership survives any subscription cancellation or expiry.
- Refunds (`refund.processed`) revoke **only** the matching `template_entitlements` row without disturbing unrelated templates, subscriptions, or previously published cards.

### C. Paid Monthly Subscriptions (Database-Backed)
| `plan_code` | Plan Name | Monthly Price | Monthly Creation Allowance |
|---|---|---:|---:|
| `creator_starter` | Creator Starter | ₹99 | 5 creations |
| `creator_pro` | Creator Pro | ₹249 | 20 creations |
| `creator_premium` | Creator Premium | ₹599 | 75 creations |

- Stored in `subscription_plans` and `subscriptions` tables (no free subscription plan exists).
- Monthly billing cycle resets `creations_used = 0` on renewal with **no rollover** of unused creations.
- Atomic consumption (`consumeSubscriptionCreationAllowance()` with MySQL `FOR UPDATE`) prevents overspending under concurrency.
- Expired, cancelled, or failed-payment subscriptions cannot authorize future subscription-based creations.

### D. Permanent Published Cards
- Once a card is published (`cards.is_active = 1`), `GET /api/card.php` and `POST /api/card.php?action=unlock` never check subscription status, template ownership expiry, or credit balances. Recipient links remain accessible permanently.

### E. Legacy Credit Compatibility
- Existing `pro_card` (₹49), `couple_bundle` (₹149), and `lifetime_vip` (₹299) records in `purchases` and `credit_transactions` remain intact. Customers holding historical credits or Lifetime VIP can still use them cleanly.

---

## 3. Database Migration (`project-audit/module-1-database-migration.sql`)
Additive and reversible only (zero table drops, zero truncation, zero historical data loss):
- Extends `templates` with storefront metadata and seeds all 11 canonical rows via `INSERT IGNORE`.
- Creates `card_unlock_attempts` for persistent per-`(card_id, ip_hash)` and per-IP recipient PIN unlock rate limiting (`429` + `Retry-After`, 60s -> 300s -> 900s lockouts, 30m cooldown decay).
- Creates `subscription_plans` and seeds the 3 approved tiers (`creator_starter` ₹99/5, `creator_pro` ₹249/20, `creator_premium` ₹599/75).
- Creates `template_entitlements` (permanent ownership) and `subscriptions` (monthly cycle & allowance tracking).
- Additively adds `orders.order_type` and `cards.entitlement_source`.

---

## 4. Files Created & Modified
- **Created**:
  - `project-audit/module-1-database-migration.sql`
  - `public/api/lib/catalog.php`
  - `public/api/lib/rate_limit.php`
  - `public/api/templates.php`
  - `tests/module1_catalog_rate_limit_test.php`
  - `tests/module1_catalog_parity_test.mjs`
  - `tests/module1_monetisation_test.php`
  - `project-audit/module-1-implementation-report.md`
- **Modified**:
  - `public/api/lib/payments.php`
  - `public/api/razorpay-order.php`
  - `public/api/card.php`
  - `src/utils/payment.ts`
  - `src/components/ProUpgradeModal.tsx`
  - `src/mohit/data/catalog.ts`
  - `src/mohit/pages/MohitHomePage.tsx`
  - `src/mohit/pages/MohitTemplatesPage.tsx`
  - `src/mohit/pages/MohitProductPage.tsx`
  - `src/mohit/pages/MohitCreatePage.tsx`
  - `src/mohit/pages/MohitAccountPage.tsx`
  - `src/mohit/components/MohitNavbar.tsx`
  - `src/pages/LegalPages.tsx`

---

## 5. Verification Results (Run After Final Edit)
- **PHP Syntax (`find public/api -maxdepth 2 -name "*.php" -exec php -l {} +`)**: 24/24 files passed.
- **`php tests/phase2b_auth_test.php`**: 16 passed, 0 failed.
- **`php tests/phase2c_payment_test.php`**: 24 passed, 0 failed.
- **`php tests/phase2d_admin_smtp_test.php`**: 10 passed, 0 failed.
- **`php tests/module1_catalog_rate_limit_test.php`**: 20 passed, 0 failed.
- **`php tests/module1_monetisation_test.php`**: 32 passed, 0 failed.
- **`node tests/module1_catalog_parity_test.mjs`**: Passed (11/11 catalog parity + Privacy Policy).
- **`npm run lint` (`oxlint`)**: Exited 0 (26 pre-existing warnings in React hooks/components; 0 errors).
- **`npm run build` (`tsc -b && vite build`)**: Passed in 719ms.
- *Pre-existing test limitation*: `tests/phase2b_frontend_api_test.mjs` and `tests/phase2c_unlock_test.mjs` fail under bare Node v24 ESM resolver due to extensionless TS imports (`./firebase`, `../lib/api`), unrelated to Module 1.

---

## 6. Pending Commercial Decision
- **Subscription Allowance Access to Paid Templates**: Please confirm whether an active paid subscription's monthly creation allowance (`5` / `20` / `75`) temporarily authorizes creating **paid templates** (while subscribed, without granting permanent ownership after expiry) or strictly covers extra creations on **free + permanently owned** templates. Until confirmed, paid templates in `card.php` require permanent `template_entitlements` ownership (or legacy Pro/VIP credits).
