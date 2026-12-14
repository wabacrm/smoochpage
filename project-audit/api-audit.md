# SmoochPage — API Audit

---

## 1. Inventory of Existing Endpoints (`public/api/`)

| Endpoint | Method & Action | Auth Currently Used | Live Tested? |
| :--- | :--- | :--- | :--- |
| `/api/admin.php?action=public_settings` | `GET` | Public | **VERIFIED (HTTP 200)** |
| `/api/admin.php?action=validate_coupon` | `POST` | Public | Not tested (write/stateful) |
| `/api/admin.php?action=send_card_email` | `POST` | **None (Public!)** | Not tested (sends email) |
| `/api/admin.php?action=stats` | `GET` | `X-Admin-Pin` | Not tested (requires PIN) |
| `/api/admin.php?action=save_settings` | `POST` | `X-Admin-Pin` | Not tested |
| `/api/admin.php?action=delete_card` | `POST` | `X-Admin-Pin` | Not tested |
| `/api/admin.php?action=send_email` | `POST` | `X-Admin-Pin` | Not tested |
| `/api/users.php?action=register\|login\|oauth` | `POST` | **None** | Not tested |
| `/api/users.php?action=list\|toggle_pro\|delete` | `GET/POST` | `X-Admin-Pin` | Not tested |
| `/api/account.php?action=summary` | `GET` | **None (email query)** | Not tested |
| `/api/account.php?action=update_name` | `POST` | **None (email body)** | Not tested |
| `/api/account.php?action=record_visit` | `POST` | Public | Not tested |
| `/api/account.php?action=analytics` | `GET` | **None (card id)** | Not tested |
| `/api/account.php?action=feedback` | `POST` | Public | Not tested |
| `/api/card.php` | `GET` / `POST` | **None** | Not tested |
| `/api/reviews.php?action=list` | `GET` | Public | Not tested |
| `/api/reviews.php?action=submit` | `POST` | Public | Not tested |
| `/api/reviews.php?action=all\|moderate` | `GET/POST` | `X-Admin-Pin` | Not tested |
| `/api/razorpay-order.php` | `POST` | **None** | Not tested |
| `/api/razorpay-verify.php` | `POST` | HMAC signature only | Not tested |
| `/api/razorpay-webhook.php` | `POST` | **Broken signature check** | Not tested |

---

## 2. API Problems & Gaps

### Issue 1: Zero Firebase ID Token Verification Across All APIs
- **Severity**: **Critical**
- **Affected Component**: All protected endpoints (`users.php`, `account.php`, `card.php`, `razorpay-order.php`, `razorpay-verify.php`, `admin.php`)
- **Why It Is a Problem**: The backend has no mechanism to verify Firebase ID tokens. Any client can forge an email address in request bodies or query parameters.
- **Recommended Solution**: Build `public/api/lib/auth.php` with `requireFirebaseUser()` (reads `Authorization: Bearer <idToken>`, verifies RS256 signature & claims using Google JWKS, syncs/fetches MySQL `users` row) and `requireAdminUser()` (verifies `users.role === 'admin'`).
- **Dependencies / Configuration Needed**: `firebase/php-jwt` + Firebase Project ID.

### Issue 2: `razorpay-order.php` Does Not Tie Orders to Verified User IDs or Validate Plan vs. Template
- **Severity**: **High**
- **Affected Component**: `public/api/razorpay-order.php`
- **Why It Is a Problem**: `user_email` comes untrusted from the frontend body (`localStorage`), and `plan` only supports 3 static bundles (`pro_card`, `couple_bundle`, `lifetime_vip`) instead of reading dynamic template/plan pricing from MySQL.
- **Recommended Solution**: Require `requireFirebaseUser()`, bind `orders.user_id` to the verified user, look up plan/template prices from MySQL `plans`/`templates`, validate coupons against MySQL `coupons`, and record `coupon_code` and `discount_paise` on `orders`.
- **Dependencies / Configuration Needed**: `plans`/`templates` and `coupons` MySQL tables.

### Issue 3: Missing Endpoints Required for a Production Marketplace
- **Severity**: **High**
- **Affected Component**: `public/api/`
- **Why It Is a Problem**: There are currently **no endpoints** for:
  - `auth/sync` (syncing Firebase user to MySQL on sign-in/sign-up)
  - `templates` (listing active templates & fetching details from MySQL)
  - `coupons` CRUD (create/update/delete coupons in MySQL instead of a settings blob)
  - `card` delete/update by owner, or passcode verification (`POST /api/card.php?action=unlock`)
  - `email_logs` & `admin_audit_logs` viewing in Admin Dashboard
- **Recommended Solution**: Add clean REST-like PHP endpoints (or structured `api/` handlers) backed exclusively by MySQL.
- **Dependencies / Configuration Needed**: Phase 2 backend refactoring.

### Issue 4: Missing Input Validation, HTTP Method Enforcement, and Consistent Error Envelope
- **Severity**: **Medium**
- **Affected Component**: `public/api/*.php`
- **Why It Is a Problem**:
  - `account.php`, `admin.php`, `users.php`, and `reviews.php` duplicate `respond()` and settings-loading logic in every file.
  - `reviews.php` uses `htmlspecialchars()` before inserting into MySQL (causing double-encoding in JSON APIs like `&amp;` or `&#039;` in React!). React already escapes text by default; storing raw sanitized strings and letting JSON/React handle output encoding is standard practice.
  - `razorpay-order.php` exposes raw Razorpay/cURL error details directly to the client on 502.
- **Recommended Solution**: Create `public/api/lib/bootstrap.php` for unified JSON responses, strict `Content-Type` & method checks, and clean error messages (logging detailed errors server-side).
- **Dependencies / Configuration Needed**: Shared PHP helper library.
