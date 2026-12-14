# SmoochPage — Prioritized Implementation Roadmap

> **Status:** Waiting for user approval before starting Phase 2.

---

## Phase 2A — Foundation, Hosting Security & Database (Priority 1 — Critical)
1. **Composer & Dependencies Setup**:
   - Add `composer.json` (`firebase/php-jwt`, `phpmailer/phpmailer`) and update `.github/workflows/deploy-hostinger.yml` to run `composer install --no-dev --optimize-autoloader` and safely export `config.php` via PHP `var_export`.
2. **Hostinger `.htaccess` & CSP Hardening**:
   - Add `public/api/.htaccess` to block direct HTTP access to `*.json`, `*.sql`, `config.php`, `db.php`, `lib/`, `vendor/`.
   - Update `public/.htaccess` CSP to allow Firebase Auth & Google Sign-In domains.
3. **MySQL Schema Upgrade (`schema.sql` + Migration)**:
   - Upgrade `users` (`firebase_uid`, `role`, `auth_provider`, drop `password_hash`).
   - Add `templates`, `purchases`, `coupons`, `email_logs`, `admin_audit_logs`, and proper `FOREIGN KEY` + `INDEX` definitions.
   - Remove silent JSON fallbacks from `db.php` and API endpoints so MySQL is the single source of truth.

## Phase 2B — Firebase Auth & Backend Middleware (Priority 2 — Critical)
1. **PHP Auth Middleware (`public/api/lib/auth.php`)**:
   - Verify Firebase ID tokens (RS256 + cached Google JWKS), auto-sync user to MySQL `users`, and enforce `requireFirebaseUser()` / `requireAdminUser()`.
2. **Frontend Firebase Integration**:
   - Install `firebase` npm package, configure Firebase Auth (Email/Password, Google Sign-In, Password Reset).
   - Replace dummy OTP `1234`, hardcoded `Mohit` Google login, and `localStorage`-trusted user objects in `MohitAuthModal.tsx` and `MohitAuthPage.tsx`.
   - Create an API client helper (`src/utils/api.ts`) that automatically attaches the fresh Firebase `idToken` to API calls.

## Phase 2C — Payments, Webhooks & Card Ownership (Priority 3 — High)
1. **Razorpay Hardening**:
   - Fix `razorpay-webhook.php` to fail closed on missing/invalid signature.
   - Unify `razorpay-verify.php` and `razorpay-webhook.php` with an idempotent MySQL transaction creating `purchases` / credits and handling `payment.failed` and `refund.processed`.
2. **Cards & Account Sync**:
   - Bind `cards.user_id` to verified Firebase user, enforce ownership on edit/delete, hash/verify card passcodes server-side (`POST /api/card.php?action=unlock`), and decrement paid credits atomically in MySQL.
   - Update `account.php` and `MohitAccountPage.tsx` to read real user profile, credits, gifts, and orders from MySQL.

## Phase 2D — SMTP Emails & Secure Admin Dashboard (Priority 4 — High)
1. **PHPMailer SMTP Service**:
   - Replace `@mail()` in `admin.php` with `PHPMailer` SMTP + rate-limited card email sharing + `email_logs` tracking in MySQL.
   - Fix `MohitCreatePage.tsx` email error handling (no fake success messages).
2. **Admin Dashboard Upgrade (`/admin` & `admin.php`)**:
   - Remove hardcoded PIN `'smooch2026'` from frontend/backend; authenticate via Firebase + `users.role = 'admin'`.
   - Add management UI for Coupons (MySQL), Templates/Pricing, Email Logs, Orders/Purchases, and Audit Logs.

## Phase 2E — End-to-End Verification & Launch Checklist
1. Import updated `schema.sql` in Hostinger phpMyAdmin and designate your admin email (`role = 'admin'`).
2. Add Firebase, SMTP, and Razorpay secrets to GitHub Repository Secrets.
3. Push to `main` -> verify GitHub Actions deploy -> test Email/Google login, Razorpay test payment + webhook, SMTP email delivery, Admin panel, and phpMyAdmin records end-to-end.
