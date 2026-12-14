# SmoochPage 2.0 — Module 1 Implementation & Architecture Review Report

**Branch:** `feature/module-1-unified-catalog`  
**Pull Request:** https://github.com/wabacrm/smoochpage/pull/3 *(Do NOT merge, deploy, or run production SQL yet)*  
**Status:** Module 1 foundation implemented; updated with confirmed 4-pillar commercial & entitlement architecture for sign-off before implementing checkout/subscription changes.

---

## 1. Confirmed Business Rules (Target Commercial Model)

### 1.1 Individual Template Purchases
- Every paid template is an **individual e-commerce product** sold at its displayed catalog price (`templates.price_inr`).
- Successful payment grants **permanent ownership/access** to that specific template (`template_slug` / `template_key`).
- **No recurring payment and no fixed expiry** apply to individual template purchases.
- **Deprecate legacy credit-based purchasing for new template transactions** (no longer buying a generic `₹49` 1-credit `pro_card` pass to unlock arbitrary ₹149 or ₹25 templates).

### 1.2 Published Cards (Permanent Recipient Access)
- Published recipient links (`/c/:id` / `/#/c/...`) must remain accessible **regardless of the owner's subscription status**.
- **Never** automatically disable or revoke an existing published card when a subscription expires.
- Card viewing/unlocking (`GET /api/card.php`, `POST /api/card.php?action=unlock`) must be independent of active subscriptions.
- Previously purchased cards and existing customer entitlements remain preserved.

### 1.3 Subscription Benefits (Separate Revenue Stream)
- Subscriptions are a separate monthly recurring stream with three proposed tiers:
  - **Creator Starter**
  - **Creator Pro**
  - **Creator Premium**
- Monthly billing initially; monthly creation allowances reset each billing cycle.
- Subscription expiry removes subscription-only benefits and prevents new subscription-based creations, while leaving previously published cards accessible.
- *Guardrail*: **Do not implement subscription checkout until tier prices, exact monthly allowances, and feature gates are explicitly approved.**

### 1.4 Additional Creation Packs
- Customers may purchase additional **creation packs** separately from subscriptions and individual templates.
- Pack purchases must not interfere with permanent individual template ownership.
- Validity and usage order rules must be defined transparently before checkout.

### 1.5 Free Customer Experience
- Every new/free customer is allowed **1 free published card** as their initial free experience (using free templates / within free-tier boundaries).

---

## 2. Current Implementation vs Confirmed Model (Architecture Audit)

Inspected files: `public/api/card.php`, `public/api/razorpay-order.php`, `public/api/lib/payments.php`, `public/api/account.php`, `public/api/lib/catalog.php`, `public/api/templates.php`, `project-audit/SMOOCHPAGE_FINAL_DATABASE.sql`, `src/mohit/data/catalog.ts`, `src/mohit/pages/MohitCreatePage.tsx`, `src/utils/payment.ts`.

### What Module 1 Currently Has on `feature/module-1-unified-catalog`
1. **Unified Catalog & Metadata**: `public/api/templates.php` + `public/api/lib/catalog.php` + `src/mohit/data/catalog.ts` now cover all 11 canonical templates (`sorry`, `miss`, `thanks`, `bday`, `love`, `cheer`, `loveos`, `bestie`, `membook`, `diwali`, `dinner`) with server-backed `price_inr` and `is_pro`.
2. **Legacy Checkout & Credits Still Active**:
   - `getPlanCatalog()` in `public/api/lib/payments.php` only supports `pro_card` (`₹49`, 1 credit), `couple_bundle` (`₹149`, 5 credits), and `lifetime_vip` (`₹299`, `-1` unlimited).
   - `fulfillPaidOrder()` inserts into `purchases` (`credits_total`, `credits_remaining`) and `credit_transactions`, and sets `users.is_pro = 1`.
   - `card.php` calls `consumeCreditForCard()` when `cardRequiresProEntitlement()` returns `true` (`bday`, `sorry`, `thanks`, `cheer` currently allow unlimited free publishes).
3. **Privacy Policy & PIN Rate Limiting**:
   - `src/pages/LegalPages.tsx` accurately documents Firebase Auth, MySQL, Razorpay, and SMTP.
   - `public/api/lib/rate_limit.php` enforces transactional per-`(card_id, ip_hash)` and global per-IP lockouts (`429` + `Retry-After`) on `POST /api/card.php?action=unlock`.

### Architectural Separation Required Next
To avoid coupling template ownership, subscriptions, allowances, and recipient access, entitlement resolution must be separated into **4 independent concerns**:
1. **Template Ownership (`template_entitlements`)**: Permanent per-`(user_id, template_slug)` ownership granted by one-time individual template checkout.
2. **Subscription Entitlements (`subscriptions` + monthly allowance tracking)**: Separate recurring entitlement (pending commercial approval; checkout not implemented yet).
3. **Creation Allowances (`creation_packs` + free 1-card allowance)**: Tracks remaining creations from legacy credits, free allowance (1 card), active packs, or active subscription cycle.
4. **Published-Card Access (`cards.is_active`)**: Permanently decoupled from subscription expiry and pack expiration.

---

## 3. Required Code Changes (Follow-Up PR / Module 1B Before Merge)

1. **`public/api/lib/payments.php` & `public/api/razorpay-order.php`**:
   - Add individual template checkout resolution (`purchase_type = 'template'`, `template_slug`) that looks up **server-authoritative** `templates.price_inr * 100` paise from MySQL (never trusting frontend price) and applies valid coupons.
   - Prevent duplicate purchase of an already-owned paid template (`409 already_owned`).
   - Update `fulfillPaidOrder()` so individual template orders grant a permanent row in `template_entitlements` (without deducting/issuing legacy credits), while preserving `pro_card`/`couple_bundle`/`lifetime_vip` handling for any in-flight legacy orders.
   - Update `refund.processed` in `public/api/razorpay-webhook.php` to revoke the corresponding `template_entitlements` row or `creation_packs` row on refund, without affecting unrelated templates, published cards, or active entitlements.
2. **`public/api/card.php`**:
   - Replace unlimited free creation with **1 free published card allowance** for non-paid/free experience (checking `COUNT(*)` of user's non-paid free cards or a dedicated `free_cards_used` guard inside a transaction to prevent race conditions).
   - Allow publishing a paid template when the user owns that template in `template_entitlements` (or holds a compatible legacy Pro/VIP entitlement or active subscription/pack allowance once approved).
   - Keep `GET /api/card.php` and `POST /api/card.php?action=unlock` completely independent of `subscriptions.status` or `packs.expires_at`.
3. **`public/api/account.php` & `src/utils/payment.ts`**:
   - Return structured entitlements: `owned_templates: string[]`, `free_card_used: boolean`, `legacy_credits_remaining: number`, `has_legacy_unlimited: boolean`, `subscription: null | {...}`, `creation_packs: [...]`.
4. **Frontend (`src/mohit/pages/MohitProductPage.tsx`, `MohitCreatePage.tsx`, `src/components/ProUpgradeModal.tsx`)**:
   - Replace generic `₹49 Pro Pass` modal for individual templates with an individual template checkout showing the template's exact server `price_inr` and "Permanent Ownership · Never Expires".
   - Surface Creation Pack options only after pricing/validity rules are approved; **defer Subscription checkout UI** until tiers/allowances are approved.

---

## 4. Database Migration Requirements (Additive & Non-Destructive)

All changes must preserve existing `users`, `orders`, `purchases`, `credit_transactions`, `cards`, and `payment_webhook_logs` rows.

1. **Extend `orders` (additive)**:
   - `order_type ENUM('legacy_plan', 'template', 'creation_pack', 'subscription') NOT NULL DEFAULT 'legacy_plan'`
2. **New Table: `template_entitlements`** (permanent individual template ownership):
   - `id`, `user_id` (FK `users.id`), `template_slug`, `template_key`, `order_id` (UNIQUE FK `orders.order_id`), `source ENUM('purchase', 'legacy_pro', 'admin_grant')`, `status ENUM('active', 'refunded', 'revoked')`, `granted_at`.
   - Unique/index on `(user_id, template_slug, status)`.
3. **New Table: `creation_packs`** (separate creation allowances):
   - `id`, `user_id` (FK `users.id`), `order_id` (UNIQUE FK `orders.order_id`), `pack_code`, `creations_total`, `creations_used`, `status ENUM('active', 'exhausted', 'expired', 'refunded')`, `expires_at` (NULL if non-expiring), `created_at`.
4. **New Table: `subscriptions`** *(schema prep only — checkout held pending pricing approval)*:
   - `id`, `user_id` (FK `users.id`), `plan_tier ENUM('creator_starter', 'creator_pro', 'creator_premium')`, `provider_subscription_id`, `status ENUM('created', 'active', 'past_due', 'cancelled', 'expired')`, `monthly_allowance`, `cycle_used`, `current_period_start`, `current_period_end`, `created_at`, `updated_at`.
5. **Extend `cards` (additive)**:
   - `entitlement_source ENUM('free_trial', 'template_purchase', 'legacy_credit', 'creation_pack', 'subscription') NULL`
   - `free_allowance_consumed TINYINT(1) NOT NULL DEFAULT 0`
   - Existing published cards remain `is_active = 1` regardless of future subscription state.

*Module 1 SQL already on branch*: `project-audit/module-1-database-migration.sql` covers `templates` metadata seeding and `card_unlock_attempts`. The Phase 1B entitlement tables above should be added as a clean additive SQL migration once commercial decisions in Section 6 are confirmed.

---

## 5. Legacy Purchase & Customer Compatibility Plan

- **Zero Data Loss**: Never delete, truncate, or recalculate historical `orders`, `purchases`, or `credit_transactions`.
- **Legacy `pro_card` / `couple_bundle` Credits**: Users with `purchases.status = 'active'` and `credits_remaining > 0` keep using their remaining credits to publish cards via legacy fallback without paying again.
- **Legacy `lifetime_vip` (`credits_total = -1`)**: Existing Lifetime VIP users retain `has_legacy_unlimited = true` across existing templates.
- **Existing Published Cards**: All existing `cards` rows remain live and accessible to recipients (`is_active = 1`) forever unless deleted by the owner or moderated by Admin.
- **Idempotency & Refunds**: Duplicate webhooks (`payment.captured`, `order.paid`, `refund.processed`) remain idempotent per `payment_webhook_logs` and order ID.

---

## 6. Outstanding Commercial Decisions Required Before Coding 1B / Subscriptions

Please confirm these exact rules before we write individual template checkout, packs, or subscription code:

1. **Free Card Scope (Rule 5 — 1 Free Published Card)**:
   - Can the 1 free card be created on *any* template with `price_inr = 0` (`bday`, `sorry`, `thanks`, `cheer`), OR on *any* template in the catalog?
   - Does deleting that free card reset the 1-free-card allowance, or is it strictly 1 lifetime free published card per user account?
   - Should passcode PIN lock / photo gallery / memories be allowed on the 1 free card or reserved for paid templates / packs / subscriptions?
2. **Individual Template Purchase Allowance**:
   - When a customer buys an individual template permanently (e.g., `loveflix` at ₹149), can they create **unlimited cards** from that template over time, or **1 published card per purchase** (with extra publishes using Creation Packs)?
3. **Legacy `₹49` / `₹149` / `₹299` UI (`ProUpgradeModal`)**:
   - Should the `₹49` / `₹149` / `₹299` plans be removed completely from customer checkout UI immediately (keeping only backend fulfillment for already-created historical orders)?
4. **Subscription Plans (`Creator Starter`, `Creator Pro`, `Creator Premium`)**:
   - Exact **monthly price (INR)** for each of the 3 tiers.
   - Exact **monthly creation allowance** for each tier (e.g., X cards/month).
   - Whether subscribers get access to **all** paid templates while subscribed, or only a subset, and whether unused monthly creations roll over or reset to 0 on renewal.
5. **Creation Packs**:
   - Exact pack SKUs, **price (INR)**, **number of creations**, **validity/expiry window** (e.g., never expires vs 90/365 days), and **consumption priority** (use subscription monthly allowance first or pack first?).

---

## 7. Tests Required (Upon Commercial Approval & Implementation)

1. **Individual Template Purchase Tests**:
   - Server-calculated Razorpay order matches `templates.price_inr * 100` (₹25 / ₹49 / ₹59 / ₹69 / ₹149); client-submitted price overrides rejected.
   - Duplicate purchase of already-owned template rejected (`409`).
   - Paid template grants permanent `template_entitlements` row with no expiry and no legacy credit deduction.
   - Publishing a paid template without ownership or valid entitlement fails with `402`/`403`.
2. **Free 1-Card Experience Tests**:
   - First free card succeeds; second free card attempt blocked (`402 free_limit_reached`) unless user has template ownership, pack, legacy credit, or active subscription.
3. **Published Card Survival & Subscription Expiry Tests**:
   - Set owner's subscription to `expired` / `cancelled`:
     - Creating a *new* subscription-based card fails (`402`/`403`).
     - Previously published `cards` remain `200 OK` on `GET /api/card.php` and `POST ?action=unlock`.
4. **Creation Pack Isolation Tests**:
   - Consuming/expiring a creation pack does not revoke permanent `template_entitlements`.
5. **Legacy Compatibility & Refund Reconciliation Tests**:
   - Existing `pro_card`, `couple_bundle`, `lifetime_vip`, and `credit_transactions` continue working identically.
   - Refunding a template order revokes only that `template_entitlements` row without revoking unrelated templates or published cards.
6. **Existing Module 1 Suite**:
   - Maintain all passing checks: PHP syntax (24/24), `phase2b_auth_test.php` (16/16), `phase2c_payment_test.php` (24/24), `phase2d_admin_smtp_test.php` (10/10), `module1_catalog_rate_limit_test.php` (20/20), `module1_catalog_parity_test.mjs`, `npm run lint`, and `npm run build`.
