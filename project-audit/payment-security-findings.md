# SmoochPage — Payment Security & Fulfillment Findings

**Audit Date:** 2026-12-14  
**Scope:** `public/api/razorpay-*.php`, `public/api/lib/payments.php`, `public/api/card.php`, `public/api/account.php`, `src/utils/payment.ts`, `src/utils/codec.ts`, `src/components/ProUpgradeModal.tsx`, `src/mohit/pages/MohitCreatePage.tsx`, `src/mohit/pages/MohitAccountPage.tsx`.

---

## 1. Security Controls Verified (`PASS`)

| Control | Status | Details |
| :--- | :--- | :--- |
| **Server-Side Pricing & Coupon Math** | **PASS** | `razorpay-order.php` ignores client prices and computes `amount_paise` strictly via `resolveOrderPricing()` from `site_settings` / `coupons` in MySQL. |
| **Razorpay Secrets Isolation** | **PASS** | `RAZORPAY_KEY_SECRET` and `RAZORPAY_WEBHOOK_SECRET` are loaded only via `loadAppConfig()` in PHP; zero secrets exist in `dist/assets/*.js`. |
| **Fail-Closed Webhook Signature** | **PASS** | `razorpay-webhook.php` returns `500` if `razorpay_webhook_secret` is empty and `400` if `X-Razorpay-Signature` is missing or fails `hash_equals()` against HMAC-SHA256 of raw `php://input`. |
| **Order Ownership & Replay Protection** | **PASS** | `razorpay-verify.php` passes `$user['id']` to `fulfillPaidOrder()`, rejecting cross-user claims (`403 order_forbidden`) and locking the order row (`FOR UPDATE`) so duplicate calls return idempotently without double-crediting. |
| **Atomic Credit Ledger** | **PASS** | `consumeCreditForCard()` uses `FOR UPDATE` + `WHERE credits_remaining > 0`, preventing negative balances and recording every delta in `credit_transactions`. |

---

## 2. Issues & Edge Cases Identified During Audit

### Finding 1: `MohitCreatePage.tsx` Does Not Refresh Entitlements After Consuming a Credit (`FAIL` — Non-Critical UX)
- **Severity:** **Medium**
- **Affected File:** `src/mohit/pages/MohitCreatePage.tsx` (`finalizePublish`, lines 137–165)
- **Cause:** When `buildSmartShareUrl(payload)` succeeds and `card.php` atomically deducts 1 credit in MySQL, `MohitCreatePage.tsx` does not call `refreshUserEntitlements()`. If the user immediately creates a second card without refreshing, the UI still shows `entitlements.is_pro === true` until `card.php` rejects it with `402 no_credits`.
- **Proposed Fix:** Call `void refreshUserEntitlements();` right after `await buildSmartShareUrl(payload)` in `finalizePublish()`.

### Finding 2: `buildSmartShareUrl()` Silently Falls Back to `#m=` Hash on `402 no_credits` (`FAIL` — Non-Critical UX)
- **Severity:** **Medium**
- **Affected File:** `src/utils/codec.ts` (`buildSmartShareUrl`, lines 142–157)
- **Cause:** `buildSmartShareUrl()` wraps `apiRequest('/api/card.php', ...)` in a `try { ... } catch {}` that falls back to client-side `buildShareUrl()` (`#m=...`) for *all* errors — including HTTP `402 no_credits` or `401 missing_token`! If a user with 0 credits reaches `finalizePublish()` (e.g., via Finding 1), `card.php` correctly rejects saving to MySQL, but the UI silently generates an `#m=` link instead of prompting checkout.
- **Proposed Fix:** Re-throw `ApiError` when `status === 401 || status === 402` in `buildSmartShareUrl()` so `MohitCreatePage` can open `ProUpgradeModal` or prompt sign-in.

### Finding 3: `refund.processed` Webhook Does Not Recompute `users.is_pro` (`FAIL` — Low)
- **Severity:** **Low**
- **Affected File:** `public/api/razorpay-webhook.php` (lines 106–116)
- **Cause:** On `refund.processed`, `razorpay-webhook.php` updates `orders.status = 'refunded'` and `purchases.status = 'refunded'`, but leaves `users.is_pro = 1`.
- **Impact:** Low — `getUserEntitlementSummary()` and `card.php` compute access from `purchases WHERE status = 'active'`, so refunded users **cannot** spend refunded credits. Only the legacy `users.is_pro` display flag in phpMyAdmin stays `1`.
- **Proposed Fix:** After marking `purchases.status = 'refunded'`, check `SELECT COUNT(*) FROM purchases WHERE user_id = ? AND status = 'active'` and set `users.is_pro = 0` when count is `0`.
