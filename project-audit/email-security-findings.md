# SmoochPage — Email Security & Transactional Wiring Findings

**Audit Date:** 2026-12-14  
**Scope:** `public/api/lib/mailer.php`, `public/api/admin.php`, `public/api/auth-sync.php`, `public/api/users.php`, `public/api/razorpay-*.php`, `src/pages/AdminPage.tsx`, `src/mohit/pages/MohitCreatePage.tsx`, `src/pages/CreatorPage.tsx`.

---

## 1. Security Controls Verified (`PASS`)

| Control | Status | Details |
| :--- | :--- | :--- |
| **Header Injection Prevention** | **PASS** | `stripHeaderInjection()` removes `\r`, `\n`, `\0` from `to`, `subject`, and `reply_to`, and `filter_var(..., FILTER_VALIDATE_EMAIL)` rejects malformed addresses (`phase2d_admin_smtp_test.php`). |
| **Phishing Relay Prevention (`send_card_email`)** | **PASS** | `admin.php` enforces `isAllowedCardUrl()` restricting `card_url` to `https://smoochpage.store` / `https://www.smoochpage.store` (plus `localhost` in dev). |
| **Admin Email Audit Trail** | **PASS** | `admin.php?action=send_email` records `send_admin_email` in `admin_audit_logs` with `log_id` and delivery status. |
| **No Public Email Relay** | **PASS** | Both `send_card_email` and `send_email` reject unauthenticated requests with `HTTP 401`. |

---

## 2. Functional / Wiring Findings (Non-Critical — No Production Code Modified)

### Finding 1: Welcome, Order, and Payment Confirmation Helpers Are Defined but Not Yet Triggered (`NOT WIRED`)
- **Severity:** **Low** (Feature completeness, not a security flaw)
- **Affected Files:** `public/api/auth-sync.php`, `public/api/razorpay-order.php`, `public/api/razorpay-verify.php`, `public/api/razorpay-webhook.php`
- **Observation:** `public/api/lib/mailer.php` implements `sendWelcomeEmail()`, `sendOrderConfirmationEmail()`, `sendPaymentConfirmationEmail()`, and `sendPasswordResetNoticeEmail()`. Currently, only `sendCardShareEmail()` (`admin.php?action=send_card_email`) and `sendAdminNotificationEmail()` (`admin.php?action=send_email`) are called by endpoints.
- **Note on Password Reset:** Firebase Auth (`sendPasswordResetEmail()` in `src/lib/auth.ts`) already sends password reset emails directly via Firebase's own mail service, so `sendPasswordResetNoticeEmail()` is optional unless custom SMTP reset links are desired later.
- **Recommendation (if desired later):** Call `sendWelcomeEmail($pdo, $user)` when `auth-sync.php` creates `$user['is_new_user'] === true`, and call `sendPaymentConfirmationEmail(...)` inside `fulfillPaidOrder()` only when `$already_fulfilled === false` (wrapped in non-fatal `try/catch` so SMTP latency never fails a payment verification).

### Finding 2: `sendAdminNotificationEmail` Has No Explicit Rate Limit (`PASS` with Note)
- **Severity:** **Low**
- **Observation:** `send_card_email` enforces `enforceEmailRateLimit($pdo, $user['id'], 10)`, whereas `send_email` relies on `requireAdminUser($pdo)` trust. Acceptable for trusted admins, though adding a higher admin cap (e.g. 100/hr) is optional defense-in-depth.

### Finding 3: Live Hostinger Outbound SMTP Port & Inbox Delivery (`NOT TESTED`)
- **Status:** **NOT TESTED** — Awaiting your explicit approval of the test recipient email address for Phase 2 controlled test.
