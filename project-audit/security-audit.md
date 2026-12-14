# SmoochPage — Security Audit

> **Note:** Per audit rules, no actual secret values are exposed in this report.

---

## 1. Authentication Bypass via Unverified `oauth` Endpoint
- **Severity**: **Critical**
- **Affected File**: `public/api/users.php` (lines 29–78, 119–140)
- **Issue Description**: `POST /api/users.php?action=oauth` accepts `{ email, name, phone }` in the JSON body and immediately logs in or registers that email **without verifying any Google or Firebase token**.
- **Why It Is a Problem**: Any attacker can send `{"email": "victim@example.com"}` to `/api/users.php?action=oauth` and impersonate any customer account.
- **Recommended Solution**: Remove `action=oauth` / `action=login` / `action=register` password endpoints; require a valid **Firebase ID Token** in `Authorization: Bearer <token>`, verify its RS256 signature, issuer (`iss`), audience (`aud`), and expiration (`exp`) in PHP against Google's public JWKS keys, and extract the trusted `uid` and `email` exclusively from the verified token claims.
- **Dependencies / Configuration Needed**: `firebase/php-jwt` + Google public key cache in PHP; Firebase Web SDK on frontend.

---

## 2. Insecure Direct Object Reference (IDOR) on User Accounts, Orders, and Name Updates
- **Severity**: **Critical**
- **Affected File**: `public/api/account.php` (lines 16–86)
- **Issue Description**:
  - `GET /api/account.php?action=summary&email=someone@example.com` returns that user's created cards (including secret passcodes inside `payload_json`!) and Razorpay order history to **any unauthenticated caller**.
  - `POST /api/account.php?action=update_name` updates any user's name in MySQL using only `body.email` with zero authentication.
- **Why It Is a Problem**: Anyone can enumerate customer emails to steal private greeting cards, card PINs (`pc`), partner replies, and order records, or deface user names.
- **Recommended Solution**: Remove `email` query/body trust; require a verified Firebase ID Token and scope all `account.php` queries strictly to the authenticated user's `user_id` / verified `email`.
- **Dependencies / Configuration Needed**: Shared `requireFirebaseAuth()` PHP middleware.

---

## 3. Unauthenticated Card Overwrite (IDOR / Data Tampering)
- **Severity**: **High**
- **Affected File**: `public/api/card.php` (lines 63–90)
- **Issue Description**: `POST /api/card.php` accepts `data['i']` (the card ID) from the client and runs `INSERT ... ON DUPLICATE KEY UPDATE ...` without checking who owns that card ID.
- **Why It Is a Problem**: Anyone who knows or guesses a 5–12 character card ID (e.g. from a shared link) can overwrite the card's message, photos, or template in MySQL.
- **Recommended Solution**: Generate card IDs server-side on creation (`POST`), store `user_id` on the `cards` row, and only allow updates (`PUT`/`PATCH`) if the authenticated Firebase `uid` matches `cards.user_id`.
- **Dependencies / Configuration Needed**: `cards.user_id` column + Firebase auth check on card creation/editing.

---

## 4. Hardcoded Default Admin PIN & Client-Side PIN Storage
- **Severity**: **Critical**
- **Affected Files**: `public/api/admin.php` (line 17), `public/api/users.php` (line 144), `public/api/reviews.php` (line 89), `src/pages/AdminPage.tsx` (lines 85, 101, 187, 226)
- **Issue Description**:
  - A static default admin PIN is hardcoded in both PHP and the public JavaScript bundle (`AdminPage.tsx`, which Vite compiles into public `dist/assets/*.js`).
  - `AdminPage.tsx` saves the admin PIN into `localStorage` (`ptrexx_admin_config_v1`) and allows an offline fallback login (`if (entered === config.pin)`) if the server request fails.
  - Because `X-Admin-Pin` is a single shared secret without rate limiting, it is vulnerable to brute-force attacks and source-code inspection.
- **Why It Is a Problem**: Anyone inspecting the compiled frontend JS bundle can discover the default admin PIN, and if the admin hasn't changed it (or if `site_settings` hasn't been saved), attackers get full admin access (read all user emails/phones, orders, delete cards, send emails, change Razorpay prices).
- **Recommended Solution**:
  - Remove all hardcoded PINs and offline admin fallbacks from frontend code.
  - Authenticate admins via **Firebase Authentication** + a server-side `users.role = 'admin'` (or Firebase custom claim `admin: true` verified in MySQL) check in PHP.
  - Optionally add a second-factor TOTP/PIN verified strictly server-side with rate limiting.
- **Dependencies / Configuration Needed**: `users.role` (`ENUM('customer','admin')`) in MySQL, `requireAdminAuth()` PHP helper.

---

## 5. Unauthenticated Email Relay Abuse (`send_card_email`)
- **Severity**: **High**
- **Affected File**: `public/api/admin.php` (lines 81–102)
- **Issue Description**: `POST /api/admin.php?action=send_card_email` is a **public endpoint** (above the admin auth check) with no authentication, no CSRF protection, no rate limiting, and no validation that `card_url` actually belongs to `smoochpage.store`.
- **Why It Is a Problem**: Spammers or bots can abuse `smoochpage.store` to send phishing links (`card_url` pointing to any `https://...` domain) from your domain's reputation, getting your Hostinger domain/SMTP blacklisted.
- **Recommended Solution**: Require verified Firebase authentication (or a server-issued card ownership check), restrict `card_url` strictly to `https://smoochpage.store/...` (or build the URL server-side from `card_id`), and add per-user/per-IP rate limiting.
- **Dependencies / Configuration Needed**: Firebase auth middleware + `rate_limits` table or IP throttling in MySQL.

---

## 6. Razorpay Webhook Signature Bypass When Header or Secret Is Empty
- **Severity**: **Critical**
- **Affected File**: `public/api/razorpay-webhook.php` (lines 12–19)
- **Issue Description**:
  ```php
  if ($webhookSecret && $signature) { ... }
  ```
  Notice the `&&`! If `RAZORPAY_WEBHOOK_SECRET` is empty **OR** the attacker simply omits the `X-Razorpay-Signature` HTTP header, the signature check is completely skipped and the webhook marks the order `paid`!
- **Why It Is a Problem**: An attacker can send a forged `POST /api/razorpay-webhook.php` without the `X-Razorpay-Signature` header and mark any `order_id` as `paid` for free.
- **Recommended Solution**: Fail closed: if `!$webhookSecret`, return `500`; if `!$signature` or `!hash_equals(...)`, immediately return `400` and exit.
- **Dependencies / Configuration Needed**: Ensure `RAZORPAY_WEBHOOK_SECRET` is set in GitHub Secrets / `config.php`.

---

## 7. Client-Trusted Payment `pro_token` & Unvalidated Coupon Values
- **Severity**: **High**
- **Affected Files**: `src/utils/payment.ts` (lines 196–204), `public/api/admin.php` (lines 191, 204), `public/api/razorpay-order.php` (lines 55–66)
- **Issue Description**:
  - `pro_token` returned by `razorpay-verify.php` is stored in `localStorage` and never verified by any server endpoint when creating/unlocking a card.
  - In `razorpay-order.php`, `coupon` discount can reduce `amount` down to 100 paise (₹1) without checking coupon expiry, usage limits, or minimum order value, and `admin.php` saves `coupons` array without validating `type` or `value` bounds.
- **Why It Is a Problem**: Pro features are only gated in client-side React state, and malformed coupons could discount orders to ₹1.
- **Recommended Solution**: Enforce entitlements server-side in `card.php` via MySQL `purchases`/`entitlements`; move coupons to a dedicated MySQL `coupons` table with `max_uses`, `used_count`, `expires_at`, and `is_active` checks.
- **Dependencies / Configuration Needed**: `coupons` and `purchases` MySQL tables.

---

## 8. Stored XSS Risk via Unescaped `payload_json` / Custom Card Fields & SVG/CSS Injection
- **Severity**: **Medium**
- **Affected Files**: `public/api/card.php` (lines 58–70), `src/utils/codec.ts` (lines 18–42), `src/utils/analytics.ts` (lines 23, 43, 57)
- **Issue Description**:
  - `card.php` stores arbitrary JSON keys/values up to 2MB without schema validation beyond `empty($data['k'])`.
  - `src/utils/analytics.ts` interpolates `pixelId`, `ga4Id`, `clarityId` directly into inline `<script>` strings (partially mitigated by regex sanitization in `admin.php`, but unsafe if `localStorage` fallback is tampered with).
- **Why It Is a Problem**: Defense-in-depth requires strict server-side schema validation on `card.php` and avoiding inline script string interpolation.
- **Recommended Solution**: Validate and sanitize all card payload fields in PHP (`card.php`) with strict length/type/image-MIME checks; avoid string interpolation in `analytics.ts` by passing IDs via `data-*` attributes or `gtag(...)` API calls safely.
- **Dependencies / Configuration Needed**: None.

---

## 9. Weak Password Policy & Missing CSRF / Rate Limiting
- **Severity**: **Medium**
- **Affected Files**: `public/api/users.php` (line 47), all `public/api/*.php`
- **Issue Description**: `users.php` allows 4-character passwords; no API endpoint has rate limiting (login, review spam, order creation, card creation) or CSRF/Origin checks.
- **Why It Is a Problem**: Susceptible to brute-force, spam submissions, and Razorpay order-creation flooding.
- **Recommended Solution**: Delegate password strength & brute-force protection to **Firebase Authentication**; enforce `Origin` / `Referer` + `Authorization: Bearer <Firebase JWT>` (which naturally mitigates CSRF compared to ambient cookies) + MySQL-backed rate limiting on public endpoints (`reviews.php`, `card.php`, `admin.php`).
- **Dependencies / Configuration Needed**: Firebase Auth + `rate_limits` table or lightweight IP throttling in MySQL.

---

## 10. Public Access to Premium Assets & Templates
- **Severity**: **Medium**
- **Affected Files**: `src/App.tsx`, `src/mohit/data/catalog.ts`, `public/api/card.php`
- **Issue Description**: All template components and demo routes (`/mohit/demo/:slug`) live inside the public client JS bundle, and `card.php?id=...` serves any card publicly without checking if the card has a passcode (`pc`) or expired/deleted status.
- **Why It Is a Problem**: While interactive card UIs in an SPA must exist in the frontend bundle, server-side **passcode protection (`pc`)** is currently checked only in React after `card.php` has already sent the full `payload_json` (including `pc`, private photos, and messages) over the network!
- **Recommended Solution**: For passcode-locked cards, strip sensitive fields (`p`, `mem`, `m`, `pc`) from `GET /api/card.php` until the recipient submits the correct passcode via `POST /api/card.php?action=unlock`, verified server-side.
- **Dependencies / Configuration Needed**: Passcode hash/verification endpoint in `card.php`.
