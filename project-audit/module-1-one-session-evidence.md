# SmoochPage — Module 1 One-Session Verification Evidence Sheet

**Session Date:** `2026-12-14`  
**Environment:** `https://smoochpage.store` — **Razorpay TEST MODE ONLY**  
**Code Baseline:** `origin/main` = `e2abca71acca2c3555d769065b50d57391f83a66` (local `fix/anonymous-public-catalog` = `fe6f19a156be6029fac96d4afd711975060f2edb`, diff empty)  
**Privacy Rule:** Record **zero** API keys, secrets, Firebase tokens, emails, UIDs, signatures, payloads, or full recipient URLs.

---

## 1. Automated & Code Results Already Verified (Phases H & I — `2026-12-14 16:03 UTC`)

### 1.1 Phase I — Full Regression & Live Security Baseline

| Check | Result | Status |
|---|---|---|
| `find public/api -maxdepth 2 -name "*.php" -exec php -l {} +` | **24/24** zero syntax errors | `PASS` |
| `php tests/phase2b_auth_test.php` | **16 passed, 0 failed** | `PASS` |
| `php tests/phase2c_payment_test.php` | **24 passed, 0 failed** | `PASS` |
| `php tests/phase2d_admin_smtp_test.php` | **10 passed, 0 failed** | `PASS` |
| `php tests/module1_catalog_rate_limit_test.php` | **20 passed, 0 failed** | `PASS` |
| `php tests/module1_monetisation_test.php` | **32 passed, 0 failed** | `PASS` |
| `php tests/module1_remediation_test.php` | **25 passed, 0 failed** | `PASS` |
| `node --test tests/anonymous_catalog_loading_test.mjs` | **6 passed, 0 failed** | `PASS` |
| `node tests/module1_catalog_parity_test.mjs` | **PASS** (11/11 parity + Privacy Policy) | `PASS` |
| `npm run lint` (`oxlint`) | **0 errors, 24 pre-existing warnings** (47 files, 85ms) | `PASS` |
| `npm run build` (`tsc -b && vite build`) | **PASS** (`400ms`; `index-OVQTcb0g.js`) | `PASS` |
| Live `GET /api/health.php` | HTTP `200`, `database: "connected"` | `PASS` |
| Live `GET /api/templates.php` | HTTP `200`, `source: "mysql"`, `total: 11`, all 3 sub-plan caps `null` | `PASS` |
| Live `GET /api/config.php` | HTTP `403` | `PASS` |
| Live unauth `GET /api/account.php?action=summary` | HTTP `401` | `PASS` |
| Live unauth `GET /api/admin.php?action=stats` (browser headers) | HTTP `401` | `PASS` |
| Live `GET /api/razorpay-webhook.php` | HTTP `405` | `PASS` |
| `phase2b_frontend_api_test.mjs` / `phase2c_unlock_test.mjs` | Pre-existing `ERR_MODULE_NOT_FOUND` under bare Node v24 (no TS loader configured) | `NOT TESTED` |

### 1.2 Phase H — Reconciliation Conflict Audit (Isolated In-Memory SQLite Fixture)

Executed against the real `public/api/lib/payments.php` (`reconciliation_conflict_audit.php`, scratch artifact — **zero** production DB touches, **zero** repo source changes):

| # | Case | Observed Result | Classification |
|---|---|---|---|
| 1 | Same `payment_id` replay on paid order | `already_fulfilled: true`, `entitlements = 1`, returned original `payment_id` | `PASS` (correct idempotency) |
| 2 | **Different `payment_id` for same already-paid order** | `already_fulfilled: true`, `entitlements = 1`, **BUT `payment_reconciliations` rows = `0`** (silently returned original `payment_id`, dropping visibility of the second captured `pay_...`!) | **Hardening Gap (Non-blocking for double-entitlement; Medium financial-visibility gap)** |
| 3 | Amount mismatch | Rejected (`amount_mismatch`) | `PASS` |
| 4 | Currency mismatch | Rejected (`currency_mismatch`) | `PASS` |
| 5 | Captured payment after earlier `failed` order | Fulfilled cleanly (`status = 'paid'`) | `PASS` |
| 6 | Repeated fulfillment (simulated concurrency) | Returned `already_fulfilled: true`, `entitlements = 1` *(note: real multi-connection InnoDB `FOR UPDATE` not simulated in SQLite)* | `PASS` (single-conn) / `NOT TESTED` (multi-conn MariaDB) |
| 7 | Expired execution lease reclaim | Reclaimed expired lease cleanly and completed refund (`status = 'refunded'`) | `PASS` |
| 8 | Lease-token fencing | Active lease blocked concurrent caller (`in_progress: true`); stale `lease_token` update affected `0` rows | `PASS` |

**Phase H Assessment & Narrowly Scoped Proposed Fix (NOT Implemented Silently):**
- **Verdict:** Case #2 is **safe against double-entitlement** (only 1 `template_entitlements` row can ever exist per order), **but represents a financial-visibility gap** if Razorpay ever captures two distinct `payment_id`s against the same order.
- **Proposed future fix (separate PR if approved):** Inside `fulfillPaidOrder()`, when an existing fulfillment matches `order_id` and `$order['payment_id']` is non-empty and differs from incoming `$paymentId`, do **not** silently return `already_fulfilled: true` — either throw a `PaymentException(..., 409, 'duplicate_capture_conflict')` (surfacing in webhook logs) or record the second capture in `payment_reconciliations` (note: `payment_reconciliations` currently has `UNIQUE KEY uniq_prec_order (order_id)`, so recording a second conflict alongside an existing row would require relaxing `uniq_prec_order` while keeping `UNIQUE KEY uniq_prec_payment (payment_id)`). Add targeted unit test assertions in `tests/module1_remediation_test.php`.

---

## 2. Operator Evidence to Fill In During One Session

### 2.1 Phase B — Database Snapshot (`module-1-one-session-verification.sql` Section 1 & 2)

| Field | Expected | Operator Actual | Status |
|---|---|---|---|
| Table counts (`templates` / `subscription_plans` / `orders` / `template_entitlements` / `payment_webhook_logs` / `payment_reconciliations` / `subscriptions` / `cards`) | `11` / `3` / `>=3` / `>=1` / `>=3` / `0` / `0` / `>=1` | `___` | `PENDING` |
| `subscription_plans` caps (`starter` / `pro` / `premium`) | `NULL` / `NULL` / `NULL` | `___` | `PENDING` |
| `orders.status` ENUM (`has_reconciliation_required` / `enum_def_length`) | `1` / `68` | `___` | `PENDING` |
| Legacy orders preserved (`order_UBtbNPMNMXmIoU`, `order_UBtZEgxtrPPPFG`) | `paid` / `created`, intact | `___` | `PENDING` |
| Original ₹25 `<ORDER_ID_MISS_25>`: `order_type`, `template_slug`, `amount_paise`, `status` | `template`, `miss-you-closer`, `2500`, `paid` | `___` | `PENDING` |
| Original ₹25 `entitlement_row_count` | `1` (`active`, `purchase`, `miss`) | `___` | `PENDING` |
| Original ₹25 webhook log rows & distinct `event_id`s | `signature_valid = 1`, `processed` | `___` | `PENDING` |
| Original ₹25 card (`entitlement_source`, `is_active`) | `template_purchase`, `1` | `___` | `PENDING` |
| Original ₹25 unintended rows (`purchases` / `credit_transactions` / `subscriptions` / `payment_reconciliations`) | `0` / `0` / `0` / `0` | `___` | `PENDING` |

### 2.2 Phase C — Duplicate Webhook Replay (Original ₹25 Order)

| Field | Operator Actual |
|---|---|
| Event replayed (`payment.captured` or `order.paid`) | `___` |
| Original delivery ID (`UByqbKityasSS1` or `UByqbbMC1gHAW4`) | `___` |
| Replayed delivery ID | `___` |
| Same `event_id` preserved? (`YES` = same-event duplicate / `NO` = repeat fulfillment) | `___` |
| Replay HTTP status (expect `200`) | `___` |
| `orders.status` before → after | `paid` → `___` |
| `entitlement_row_count` before → after (expect `1` → `1`) | `___` → `___` |
| `payment_webhook_logs` row count before → after | `___` → `___` |
| Dashboard replay unavailable? (if yes, mark reason) | `___` |

### 2.3 Phase D — Failed Payment (Separate Order `<ORDER_ID_FAILED>`)

| Field | Expected | Operator Actual |
|---|---|---|
| Template slug & price (not `miss-you-closer` if owned) | e.g. `best-friend-box`, `4900` | `___` |
| `<ORDER_ID_FAILED>` & failure method (official Test Mode) | e.g. `failure@razorpay` | `___` |
| `payment.failed` webhook HTTP status & `signature_valid` | `200`, `1` | `___` |
| `orders.status` & `failure_reason` non-empty | `failed`, yes | `___` |
| `failed_order_entitlements` | `0` | `___` |
| Card published from failed order? | `NO` | `___` |
| `failed_order_reservations` | `0` (or released) | `___` |
| Retry checkout modal opens cleanly? | `YES` | `___` |

### 2.4 Phase E — Full Refund (Separate Order `<ORDER_ID_REFUND>`) & Optional Partial (`<ORDER_ID_PARTIAL>`)

| Field | Expected | Operator Actual |
|---|---|---|
| `<ORDER_ID_REFUND>` & `<PAYMENT_ID_REFUND>` *(NOT ₹25 order!)* | paid Test Mode order | `___` |
| `rfnd_...` ID | Test Mode full refund | `___` |
| `refund.processed` webhook HTTP status & `signature_valid` | `200`, `1` | `___` |
| Duplicate `refund.processed` replay (if available) | `200`, no error | `___` |
| `orders.status` after full refund | `refunded` | `___` |
| `template_entitlements.status` after full refund | `refunded` | `___` |
| Published card `is_active` & incognito link after refund | `1`, still opens | `___` |
| Optional partial `<ORDER_ID_PARTIAL>` (`orders.status` / `entitlement.status`) | `paid` / `active` (or `NOT TESTED`) | `___` |

### 2.5 Phase F — Cross-User Ownership & Recipient Link

| Check | Expected | Operator Actual | Status |
|---|---|---|---|
| Account A sees original ₹25 order & card in `/mohit/account` | `YES` | `___` | `PENDING` |
| Account B sees zero Account A orders/entitlements/cards | `YES` | `___` | `PENDING` |
| Account B accessing `/mohit/analytics/<CARD_ID_MISS_25>` | `403` denied, no data | `___` | `PENDING` |
| Account B on `/mohit/create/miss-you-closer` prompted to pay ₹25 | `YES` | `___` | `PENDING` |
| Incognito signed-out recipient opens ₹25 card link *(do not paste URL)* | Opens cleanly | `___` | `PENDING` |

### 2.6 Phase G — Subscription Fail-Closed Check

| Check | Expected | Operator Actual | Status |
|---|---|---|---|
| `POST /api/razorpay-order.php` (`creator_starter`, signed-in Account A) | HTTP `400`, `code: 'subscription_cap_not_configured'` | `___` | `PENDING` |
| Active rows in `subscriptions` table (`Section 5`) | `0` rows | `___` | `PENDING` |
| Duplicate integrity queries (`Section 5`: dup entitlements / dup event_ids / dup recs) | All `0` rows | `___` | `PENDING` |

---

## 3. Target Final Decision Matrix (To Be Finalized in `MODULE-1-FINAL-PRODUCTION-SIGNOFF.md`)

- **Core Module 1 Implementation Readiness:** `READY`
- **Individual Paid-Template Monetisation Readiness (Test Mode):** `PENDING OPERATOR EVIDENCE`
- **Razorpay Live Mode Readiness:** `NOT READY` *(requires separate explicit approval after Module 1 `PASS`)*
- **Subscription Checkout Readiness:** `BLOCKED (INTENTIONAL — NULL caps)`
