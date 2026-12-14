# SmoochPage — Bugs & Errors Audit

Every issue below includes its severity, affected component, impact, recommended fix, and required configuration/dependencies.

---

## 1. Fake / Client-Only Authentication & Dummy OTP Flow
- **Severity**: **Critical**
- **Affected Files**: `src/mohit/components/MohitAuthModal.tsx` (lines 43–64, 96–137), `src/mohit/pages/MohitAuthPage.tsx` (lines 55–99)
- **Description**:
  - The OTP login tab accepts a hardcoded dummy OTP (`1234`) in the browser and writes `mohit_user_v1` directly to `localStorage` without calling any backend or Firebase service.
  - On `/mohit/start`, clicking "Continue with Google" writes a hardcoded user (`Mohit`, `mohit@smoochpage.store`) directly into `localStorage`.
  - If `/api/users.php` fails or is offline, `MohitAuthModal` silently catches the error and logs the user in locally anyway.
- **Why It Is a Problem**: Users are not actually authenticated; no real session exists, accounts are not synced to Firebase/MySQL, and anyone can pretend to be any email.
- **Recommended Solution**: Replace all custom password/OTP/dummy-Google flows with **Firebase Authentication** (`signInWithEmailAndPassword`, `createUserWithEmailAndPassword`, `signInWithPopup(GoogleAuthProvider)`), send the Firebase ID Token (`user.getIdToken()`) to PHP, verify it server-side, and sync the user profile to MySQL.
- **Dependencies / Configuration Needed**: `firebase` npm package, Firebase Web SDK config, `firebase/php-jwt` in PHP, Firebase Project ID.

---

## 2. Razorpay Checkout & Pro License Stored Only in `localStorage` (Lost on Refresh/New Device, Never Synced to Credits)
- **Severity**: **High**
- **Affected Files**: `src/utils/payment.ts` (lines 62–79, 196–220), `src/mohit/pages/MohitCreatePage.tsx` (lines 68, 172–178)
- **Description**:
  - After payment verification, `proLicense` (including `creditsLeft: 1` or `5` or `-1`) is saved only in `localStorage` (`ptrexx_pro_license_v1`).
  - `creditsLeft` is **never decremented** in `finalizePublish()` and is **never tracked in MySQL**.
  - On the server, `razorpay-verify.php` only flips a boolean `users.is_pro = 1` regardless of whether the user bought a 1-card pass, 5-card pack, or lifetime VIP.
- **Why It Is a Problem**:
  - Clearing browser storage or switching devices loses the user's paid Pro pass.
  - Paying once for a 1-card pass (`pro_card`) allows unlimited card creations because `creditsLeft` is never decremented or enforced on the server.
- **Recommended Solution**: Create a `purchases` / `entitlements` table in MySQL linked to `users.id` and `orders.order_id`, decrement credits atomically in MySQL when publishing a paid card, and fetch entitlements from the authenticated PHP API.
- **Dependencies / Configuration Needed**: MySQL schema update (`purchases` / `entitlements` table) + authenticated `/api/card.php` creation check.

---

## 3. Card Ownership (`user_email`) Can Be Blank or Spoofed, Breaking "My Gifts" History
- **Severity**: **High**
- **Affected Files**: `src/mohit/pages/MohitCreatePage.tsx` (line 104), `public/api/card.php` (lines 74–88), `public/api/account.php` (lines 25–37)
- **Description**: `MohitCreatePage` attaches `ue: user?.email` from `localStorage`. If a user creates a card before signing in, `user_email` is saved as `''` in MySQL and the card never appears in their account dashboard. Worse, if `/api/card.php` falls back to JSON (`cards/*.json`), `account.php?action=summary` **only queries MySQL for `gifts`** and never scans `cards/*.json`!
- **Why It Is a Problem**: Users who create cards while MySQL is unavailable or before signing in lose their gift history in MySQL/Account view.
- **Recommended Solution**: Require authenticated Firebase user (`user_id`) for saving/claiming cards to an account, and store `user_id` (foreign key to `users.id`) in `cards`. Remove unreliable JSON fallback in production or fail loudly when MySQL is down.
- **Dependencies / Configuration Needed**: Firebase ID token verification in `card.php` and `account.php`.

---

## 4. `account.php` Does Not Sync `users.is_pro` or User Profile Back to Frontend
- **Severity**: **Medium**
- **Affected Files**: `public/api/account.php` (lines 16–74), `src/mohit/pages/MohitAccountPage.tsx` (lines 61–94)
- **Description**: `account.php?action=summary` returns `gifts` and `orders`, but does **not** return the user's database record (`id`, `name`, `is_pro`, `credits`). Meanwhile `MohitAccountPage` reads `getProLicense()` solely from `localStorage`.
- **Why It Is a Problem**: Even if an admin toggles Pro status in `users.php` or a payment succeeds on another device, `MohitAccountPage` will not reflect the user's updated Pro/credit status.
- **Recommended Solution**: Return the authenticated user's profile and active entitlements from MySQL in `account.php?action=summary`.
- **Dependencies / Configuration Needed**: Authenticated session/token middleware in PHP.

---

## 5. `razorpay-order.php` and `razorpay-verify.php` Fail Silently on MySQL Errors
- **Severity**: **High**
- **Affected Files**: `public/api/razorpay-order.php` (lines 104–111), `public/api/account.php` (lines 42–44, 105–107), `public/api/card.php` (lines 90–92)
- **Description**: Several `try { ... } catch (Throwable $e) { // ignore }` blocks swallow PDO exceptions completely without logging or returning an error.
- **Why It Is a Problem**: If a MySQL query fails (e.g., missing table, column mismatch, constraint violation), the order/payment/card is silently missing from MySQL while returning `200 OK` to the client, causing split-brain data between JSON files and phpMyAdmin.
- **Recommended Solution**: Log all PDO exceptions to a secure server error log (`error_log()` or `error_logs` table) and return proper `500` errors for critical DB operations (like order creation and payment verification).
- **Dependencies / Configuration Needed**: Centralized PHP error handler and logging configuration.

---

## 6. `MohitCreatePage.tsx` Shows Misleading "Sent via fallback" / "Queued" Email Messages on Failure
- **Severity**: **Medium**
- **Affected Files**: `src/mohit/pages/MohitCreatePage.tsx` (lines 180–199)
- **Description**: If `/api/admin.php?action=send_card_email` returns HTTP 500 or throws a network error, the UI tells the user `"⚠️ Sent via fallback"` or `"✅ Queued for delivery on live host"` even though **no email was sent or queued**.
- **Why It Is a Problem**: Misleads customers into thinking their partner received an email when delivery actually failed.
- **Recommended Solution**: Show an accurate error message if SMTP delivery fails, and implement real SMTP sending + `email_logs` tracking on the backend.
- **Dependencies / Configuration Needed**: PHPMailer + SMTP credentials + `email_logs` MySQL table.

---

## 7. `admin.php` Email Sending Uses Unauthenticated PHP `mail()` Instead of SMTP
- **Severity**: **High**
- **Affected Files**: `public/api/admin.php` (lines 99–101, 238–240)
- **Description**: Both `send_card_email` and admin `send_email` use `@mail(...)` with `@` error suppression.
- **Why It Is a Problem**: Shared hosting `mail()` frequently lands in spam, lacks DKIM/SPF alignment, provides no error diagnostics, and fails to meet the production SMTP requirement.
- **Recommended Solution**: Replace `mail()` with **PHPMailer** over authenticated SMTP (TLS/SSL) using Hostinger/external SMTP credentials stored in `config.php`, and log every attempt in MySQL `email_logs`.
- **Dependencies / Configuration Needed**: `phpmailer/phpmailer` via Composer, SMTP host/port/user/pass in `config.php`.

---

## 8. `razorpay-webhook.php` Does Not Upgrade User Pro Status or Support `payment.failed` / `refund.processed`
- **Severity**: **High**
- **Affected Files**: `public/api/razorpay-webhook.php` (lines 24–43)
- **Description**: When Razorpay sends `payment.captured` or `order.paid`, `razorpay-webhook.php` updates `orders.status = "paid"`, but it **never** updates `users.is_pro` or creates a purchase/entitlement record, and it ignores `payment.failed` and `refund.processed` events.
- **Why It Is a Problem**: If a customer's browser closes right after paying on UPI/Razorpay before `razorpay-verify.php` runs, the webhook marks the order paid in `orders` but the customer never receives their purchased plan/credits.
- **Recommended Solution**: Share an idempotent `fulfillPaidOrder($pdo, $orderId, $paymentId)` service function between `razorpay-verify.php` and `razorpay-webhook.php`, and handle `payment.failed` and `refund.processed`.
- **Dependencies / Configuration Needed**: `RAZORPAY_WEBHOOK_SECRET` configured in Razorpay Dashboard & GitHub Secrets.

---

## 9. `Public/.htaccess` CSP Blocks Firebase Auth & Google Sign-In Scripts/Frames
- **Severity**: **High**
- **Affected Files**: `public/.htaccess` (lines 24–25)
- **Description**: The live `Content-Security-Policy` header only allows `script-src`, `connect-src`, and `frame-src` for Razorpay, Meta Pixel, GA4, and Clarity. It does **not** allow Firebase (`identitytoolkit.googleapis.com`, `securetoken.googleapis.com`, `*.firebaseapp.com`, `apis.google.com`, `accounts.google.com`).
- **Why It Is a Problem**: As soon as Firebase Authentication (Email/Password + Google Sign-In) is added, browsers on `smoochpage.store` will block Firebase API calls and Google Sign-In popups/iframes unless CSP is updated.
- **Recommended Solution**: Update `Content-Security-Policy` in `public/.htaccess` to explicitly allow Firebase Auth & Google OAuth domains.
- **Dependencies / Configuration Needed**: `public/.htaccess` update in Phase 2.

---

## 10. `deploy-hostinger.yml` Secret Escaping Risk in `config.php` Generation
- **Severity**: **Medium**
- **Affected Files**: `.github/workflows/deploy-hostinger.yml` (lines 32–42)
- **Description**: `config.php` is generated in bash via `cat <<'EOF' > dist/api/config.php` with `'${{ secrets.DB_PASS }}'` wrapped in single quotes.
- **Why It Is a Problem**: If any secret (especially `DB_PASS` or `SMTP_PASS`) contains a single quote `'`, bash writes invalid PHP syntax and breaks every API endpoint with a 500 Fatal Error.
- **Recommended Solution**: Pass secrets through GitHub Actions `env:` and serialize `config.php` safely using `php -r 'file_put_contents("dist/api/config.php", "<?php\nreturn " . var_export([...], true) . ";\n");'`.
- **Dependencies / Configuration Needed**: Update `.github/workflows/deploy-hostinger.yml`.
