# SmoochPage — Payment Verification Report

**Audit Date:** 2026-12-14  
**Environment:** Live Production (`https://smoochpage.store`) in **Razorpay Test Mode** + Local Test Suite (`tests/phase2c_payment_test.php`)  
**Rule Compliance:** Strictly read-only checks; no live DB mutations, no new test payments, no code deployments.

---

## 1. Verification Matrix (`PASS` / `FAIL` / `NOT TESTED`)

| # | Test / Verification Item | Status | Evidence & Notes |
| :--- | :--- | :--- | :--- |
| 1 | **Inspect latest test payment in Hostinger MySQL (`orders`)** | **NOT TESTED** | No direct phpMyAdmin/MySQL/SSH access from this environment. Run the read-only `SELECT` queries in Section 3 in Hostinger phpMyAdmin to verify your test order row. |
| 2 | **Verify order `status` and `payment_id` in MySQL** | **NOT TESTED** | Blocked by lack of direct Hostinger phpMyAdmin access (see Section 3). |
| 3 | **Verify corresponding `purchases` record in MySQL** | **NOT TESTED** | Blocked by lack of direct Hostinger phpMyAdmin access (see Section 3). |
| 4 | **Verify `credit_transactions` ledger in MySQL** | **NOT TESTED** *(Live)* / **PASS** *(Local Suite)* | Live MySQL row not inspected directly. Local `tests/phase2c_payment_test.php` verified `+1` grant (`purchase_fulfilled`) and `-1` deduction (`card_created`) entries. |
| 5 | **Verify `payment_webhook_logs` and webhook processing status** | **NOT TESTED** *(Live)* / **PASS** *(Code + Guard)* | Live `GET https://smoochpage.store/api/razorpay-webhook.php` returned `HTTP 405` (`method_not_allowed`). Webhook delivery & `processed_status` in live MySQL require phpMyAdmin inspection (Section 3). |
| 6 | **Account entitlements loaded from backend (not `localStorage`)** | **PASS** | Verified in `src/utils/payment.ts` (`purgeLegacyPaymentStorage()` removes `ptrexx_pro_license_v1` & `ptrexx_payment_history_v1`, `refreshUserEntitlements()` calls `/api/account.php?action=summary` with `auth: true`) and `src/mohit/pages/MohitAccountPage.tsx`. Live unauthenticated `GET /api/account.php?action=summary` returned `HTTP 401` (`missing_token`). |
| 7 | **Refreshing account preserves purchased entitlements** | **NOT TESTED** *(Live Browser)* / **PASS** *(Architecture)* | `MohitAccountPage.tsx` & `payment.ts` (`subscribeAuth`) re-fetch `/api/account.php?action=summary` on Firebase auth hydration. Live authenticated browser refresh was not executed (no user session in this environment). |
| 8 | **Failed-payment handling** | **PASS** *(Code)* | `razorpay-webhook.php` handles `payment.failed` -> updates `orders.status = 'failed'` & `failure_reason` where `status = 'created'`. `ProUpgradeModal.tsx` & `payment.ts` handle `modal.ondismiss` (cancellation) and verification errors without granting access. |
| 9 | **Duplicate webhook handling & idempotency** | **PASS** *(Local Suite + Code)* | `razorpay-webhook.php` checks `X-Razorpay-Event-Id` against `payment_webhook_logs` (`UNIQUE KEY uniq_webhook_event_id`). `fulfillPaidOrder()` uses `SELECT ... FOR UPDATE` + checks `purchases` by `order_id` (`UNIQUE KEY uniq_purchases_order`). Local test confirmed 2nd fulfillment returns `already_fulfilled: true` and keeps `purchases` count = `1`. |
| 10 | **Payment signature verification & invalid-signature rejection** | **PASS** *(Local Suite + Live Guard)* | `razorpay-verify.php` enforces `hash_hmac('sha256', $orderId . '|' . $paymentId, $keySecret)` via `hash_equals()`. Local test passed valid HMAC and rejected invalid HMAC. Live unauthenticated `POST /api/razorpay-verify.php` returned `HTTP 401`. |
| 11 | **Customer ownership checks & IDOR protection** | **PASS** *(Local Suite + Live Guard)* | `fulfillPaidOrder()` rejects cross-user order claims (`403 order_forbidden`), `account.php` scopes `summary`/`analytics` to `requireFirebaseUser($pdo)`, `card.php` checks `cards.user_id === $user['id']` (`403`). |

---

## 2. Live Read-Only Production Checks Executed
- `GET https://smoochpage.store/api/account.php?action=summary` -> **`HTTP 401`** `{"ok":false,"error":"Authentication required","code":"missing_token"}`
- `POST https://smoochpage.store/api/razorpay-order.php` (no token) -> **`HTTP 401`** `{"ok":false,"error":"Authentication required","code":"missing_token"}`
- `POST https://smoochpage.store/api/razorpay-verify.php` (no token) -> **`HTTP 401`** `{"ok":false,"error":"Authentication required","code":"missing_token"}`
- `GET https://smoochpage.store/api/razorpay-order.php` -> **`HTTP 405`**
- `GET https://smoochpage.store/api/razorpay-verify.php` -> **`HTTP 405`**
- `GET https://smoochpage.store/api/razorpay-webhook.php` -> **`HTTP 405`**

---

## 3. Read-Only SQL Queries to Verify Your Test Payment in Hostinger phpMyAdmin
Run these read-only `SELECT` queries in **Hostinger phpMyAdmin -> SQL tab** to complete items 1–5:

```sql
-- 1 & 2. Latest orders
SELECT order_id, user_id, user_email, payment_id, plan, amount_paise, status, created_at, paid_at
FROM orders
ORDER BY created_at DESC
LIMIT 10;

-- 3. Purchases / entitlements created
SELECT id, user_id, order_id, plan, credits_total, credits_remaining, status, created_at
FROM purchases
ORDER BY created_at DESC
LIMIT 10;

-- 4. Credit transaction ledger
SELECT id, user_id, purchase_id, order_id, card_id, delta, balance_after, reason, created_at
FROM credit_transactions
ORDER BY created_at DESC
LIMIT 15;

-- 5. Razorpay webhook deliveries
SELECT id, event_id, event_type, order_id, payment_id, signature_valid, processed_status, created_at
FROM payment_webhook_logs
ORDER BY created_at DESC
LIMIT 15;
```

---

## 4. Remaining Tasks Before Switching to Razorpay Live Mode
1. **Verify Items 1–5 in phpMyAdmin** using the SQL queries above (confirm `orders.status = 'paid'`, `purchases.status = 'active'`, `credit_transactions` `+1` row, and `payment_webhook_logs.processed_status = 'processed'`).
2. **Test Account Refresh (Item 7)** in your browser: sign in on `https://smoochpage.store/mohit/account`, hard-refresh (`Cmd+Shift+R`), and verify your purchased credits/order still appear.
3. **Fix the 2 non-critical client UX bugs** documented in `payment-security-findings.md` (`MohitCreatePage.tsx` calling `refreshUserEntitlements()` after card creation and surfacing `402 no_credits` instead of falling back to `#m=`).
4. **Verify Razorpay Live Webhook URL & Secret:** Update Razorpay Dashboard -> Live Mode Webhooks to `https://smoochpage.store/api/razorpay-webhook.php` (`payment.captured`, `order.paid`, `payment.failed`, `refund.processed`) and update `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, and `RAZORPAY_WEBHOOK_SECRET` in GitHub Secrets only when ready to go live.
