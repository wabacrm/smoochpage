# SmoochPage 2.0 — Module 1 Final Implementation Report

**Branch:** `feature/module-1-unified-catalog`  
**Pull Request:** https://github.com/wabacrm/smoochpage/pull/3 *(Ready for review — NOT merged or deployed)*  
**Status:** Finalized with the **Subscription Discount Model**; verified locally across PHP, Node, lint, and production Vite builds.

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

---

## 2. Final Approved Subscription Plans (Discount Model)

| `plan_code` | Plan Name | Monthly Price | Discount | Monthly Discounted Purchases | Monthly Discount Cap |
|---|---|---:|---:|---:|---|
| `creator_starter` | Creator Starter | ₹99 | 15% | 5 | Configurable (`NULL` until configured) |
| `creator_pro` | Creator Pro | ₹249 | 20% | 20 | Configurable (`NULL` until configured) |
| `creator_premium` | Creator Premium | ₹599 | 25% | 75 | Configurable (`NULL` until configured) |

### Key Rules Enforced in Code (`public/api/lib/payments.php`)
- **Zero Free Subscriptions / Zero Creation Allowances**: Subscriptions provide % discounts on individual paid template purchases only.
- **Integer Paise Math (`PHP_ROUND_HALF_UP`)**:
  - Example on ₹299 (`29900` paise): Starter (15%) = ₹254.15 (`25415` paise); Pro (20%) = ₹239.20 (`23920` paise); Premium (25%) = ₹224.25 (`22425` paise).
- **Mandatory Monthly Discount Cap Safety**:
  - `monthly_discount_cap_inr` is `NULL` by default until approved/configured via `admin.php?action=save_subscription_plan`.
  - While unconfigured (`<= 0`), subscription checkout rejects with `400 subscription_cap_not_configured` and zero subscription discount is granted. Full-price individual template purchases remain available.
- **Non-Stacking Default**: Coupons and subscription discounts do not stack unless `allow_coupon_subscription_stacking` is explicitly enabled in `site_settings`.
- **Atomic Redemption & Refund Reconciliation**:
  - Fulfilling a discounted template order atomically increments `redemptions_used` and `discount_used_paise` (`FOR UPDATE`), and duplicate `verify`/`webhook` callbacks remain idempotent.
  - Refunding a discounted template order revokes only that template's entitlement and safely restores `redemptions_used` and `discount_used_paise` without affecting unrelated purchases or published cards.
- **Monthly Reset**: Renewals expire prior cycles and start a fresh 30-day cycle with `redemptions_used = 0` and `discount_used_paise = 0` (no rollover).

---

## 3. Permanent Published Cards & Legacy Compatibility
- **Published Cards**: `GET /api/card.php` and `POST /api/card.php?action=unlock` never check subscriptions, template entitlements, or credits. Published links stay live permanently.
- **Legacy Plans**: `pro_card`, `couple_bundle`, `lifetime_vip` (`purchases` + `credit_transactions`) remain preserved cleanly.

---

## 4. Database Migration (`project-audit/module-1-database-migration.sql`)
- Additive & reversible only:
  - `templates`: metadata columns + 11 canonical `INSERT IGNORE` rows.
  - `card_unlock_attempts`: persistent PIN rate limiting (`429` + `Retry-After`).
  - `subscription_plans`: DB-backed `discount_percent`, `monthly_redemption_limit`, `monthly_discount_cap_inr` (`NULL` default).
  - `template_entitlements`: permanent individual template ownership.
  - `subscriptions`: active/expired/cancelled/refunded cycle tracking (`redemptions_used`, `discount_used_paise`, `monthly_discount_cap_paise`).
  - `orders`: `order_type`, `original_amount_paise`, `subscription_id`, `subscription_plan_code`, `subscription_discount_paise`, `discount_source`.
  - `cards`: `entitlement_source`.

---

## 5. Verification Results (Run After Final Edit)
- **PHP syntax (`find public/api -maxdepth 2 -name "*.php" -exec php -l {} +`)**: 24/24 passed (exit 0).
- **`php tests/phase2b_auth_test.php`**: 16 passed, 0 failed (exit 0).
- **`php tests/phase2c_payment_test.php`**: 24 passed, 0 failed (exit 0).
- **`php tests/phase2d_admin_smtp_test.php`**: 10 passed, 0 failed (exit 0).
- **`php tests/module1_catalog_rate_limit_test.php`**: 20 passed, 0 failed (exit 0).
- **`php tests/module1_monetisation_test.php`**: 25 passed, 0 failed (exit 0).
- **`node tests/module1_catalog_parity_test.mjs`**: Passed (exit 0).
- **`npm run lint` (`oxlint`)**: Exited 0 (26 pre-existing warnings, 0 errors).
- **`npm run build` (`tsc -b && vite build`)**: Passed in 983ms (exit 0).

---

## 6. Pending Configuration Decision
- **Monthly Discount Cap INR Amounts**: Configure `monthly_discount_cap_inr` for `creator_starter`, `creator_pro`, and `creator_premium` via `POST /api/admin.php?action=save_subscription_plan` (or phpMyAdmin) once approved to enable subscription checkout.

---

## 7. Pre-Merge Security, Payment & Accounting Audit Summary

### Findings Discovered & Resolved
1. **Concurrent Checkout Overspending (FIXED)**: Added order-scoped `subscription_discount_reservations` table with 15-minute checkout holds, atomic `FOR UPDATE` reservation checks in `reserveSubscriptionDiscountForOrder()`, release on `payment.failed` (`releaseSubscriptionDiscountReservation()`), and strict refusal (`409 discount_reservation_invalid`) if an expired hold's quota was already consumed elsewhere.
2. **Authoritative Billing Cycle Dates (FIXED)**: Replaced hardcoded 30-day cycle end with `computeAuthoritativeBillingCycle()` supporting Razorpay `current_start`/`current_end` timestamps and UTC calendar `+1 month` fallback; active cycle limits are snapshotted per row so mid-cycle admin plan edits do not corrupt existing subscribers.
3. **Partial Refund & Double-Restore Guard (FIXED)**: Implemented explicit partial-refund policy in `reconcileRefundedPayment()` (partial refunds do not revoke permanent ownership or restore subscription quota; full refunds restore redemption/cap at most once via `subscription_discount_reservations.status = 'refunded'`, never touching unrelated purchases or published cards).

### Latest Pre-Merge Verification (Exit Code 0)
- `find public/api -maxdepth 2 -name "*.php" -exec php -l {} +`: 24/24 passed (exit 0)
- `php tests/phase2b_auth_test.php`: 16 passed, 0 failed (exit 0)
- `php tests/phase2c_payment_test.php`: 24 passed, 0 failed (exit 0)
- `php tests/phase2d_admin_smtp_test.php`: 10 passed, 0 failed (exit 0)
- `php tests/module1_catalog_rate_limit_test.php`: 20 passed, 0 failed (exit 0)
- `php tests/module1_monetisation_test.php`: 32 passed, 0 failed (exit 0)
- `node tests/module1_catalog_parity_test.mjs`: Passed (exit 0)
- `npm run lint`: Exited 0 (0 errors)
- `npm run build`: Passed in 535ms (exit 0)
