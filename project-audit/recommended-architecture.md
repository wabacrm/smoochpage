# SmoochPage — Recommended Production Architecture

This architecture strictly meets all 8 of your technology requirements while staying 100% compatible with **Hostinger Shared Hosting**.

---

## 1. System Diagram

```
[ React 19 + Vite SPA (smoochpage.store) ]
   ├── Firebase Web SDK (ONLY for Auth: Email/Password + Google Sign-In)
   │      └── Obtains short-lived Firebase ID Token (JWT)
   └── Calls PHP APIs with Header: Authorization: Bearer <firebase_id_token>
          │
          ▼
[ PHP 8+ API Layer on Hostinger (public/api/) ]
   ├── lib/bootstrap.php    (JSON responses, error logging, CORS/Origin checks)
   ├── lib/auth.php         (Verifies Firebase JWT via firebase/php-jwt + cached Google JWKS)
   ├── lib/db.php           (Strict PDO MySQL connection — NO silent JSON fallback)
   ├── lib/mailer.php       (PHPMailer authenticated SMTP + logs to MySQL email_logs)
   ├── lib/razorpay.php     (Order creation, signature verify, idempotent fulfillment)
   └── Endpoints:
         ├── auth-sync.php      (POST: verifies Firebase token, upserts MySQL user)
         ├── templates.php      (GET: active templates & pricing from MySQL)
         ├── account.php        (GET/PATCH: user profile, orders, purchases, cards)
         ├── card.php           (GET/POST/PUT/DELETE/unlock: MySQL cards + ownership)
         ├── razorpay-order.php (POST: auth required, MySQL plan/coupon -> Razorpay)
         ├── razorpay-verify.php(POST: auth required, verify HMAC -> atomic MySQL update)
         ├── razorpay-webhook.php(POST: strict HMAC verify -> idempotent fulfillment)
         ├── reviews.php        (GET public, POST auth/rate-limited, admin moderation)
         └── admin.php          (GET/POST: verified Firebase user with role='admin')
          │
          ▼
[ MySQL Database (Hostinger phpMyAdmin) ]
   ├── users            (id, firebase_uid, email, name, phone, role, is_pro, created_at, last_login)
   ├── templates        (slug, template_key, title, category, price_inr, is_active, sort_order)
   ├── orders           (order_id, user_id, plan, template_slug, coupon_code, amount_paise, status, ...)
   ├── purchases        (id, user_id, order_id, plan, credits_total, credits_remaining, expires_at)
   ├── cards            (id, user_id, template_key, to_name, from_name, payload_json, passcode_hash, ...)
   ├── gift_sessions    (id, card_id, event_type, created_at)
   ├── coupons          (code, discount_type, discount_value, max_uses, used_count, expires_at, is_active)
   ├── reviews          (id, user_id, slug, name, city, rating, text, status, created_at)
   ├── feedbacks        (id, user_id, score, heard_from, created_at)
   ├── email_logs       (id, recipient_email, subject, template_type, status, error_message, created_at)
   ├── site_settings    (setting_key, setting_value, updated_at)
   └── admin_audit_logs (id, admin_user_id, action, target_type, target_id, details_json, created_at)
```

---

## 2. Key Architectural Decisions

1. **Firebase = Identity ONLY; MySQL = Source of Truth**:
   - Users sign in with Email/Password or Google via Firebase Auth in React.
   - React attaches `Authorization: Bearer <idToken>` to every protected PHP API request.
   - PHP verifies the JWT signature against Google's public keys (`https://www.googleapis.com/robot/v1/metadata/x509/securetoken@system.gserviceaccount.com`), checks `aud` (your Firebase Project ID), `iss`, and `exp`, and loads/creates the corresponding user in MySQL `users` by `firebase_uid`.
2. **Server-Enforced Payments & Credits**:
   - `razorpay-order.php` calculates prices and coupon discounts strictly from MySQL (`templates` / `site_settings` / `coupons`).
   - Both `razorpay-verify.php` and `razorpay-webhook.php` call the same idempotent MySQL transaction (`fulfillOrder`) inside `PDO::beginTransaction()` with `SELECT ... FOR UPDATE` so double-clicks or simultaneous webhook + browser verify never double-credit a user.
   - Creating a paid card decrements `purchases.credits_remaining` atomically in MySQL.
3. **Secure Admin Access**:
   - No hardcoded PIN in frontend JS! Admin access requires signing in with Firebase, and PHP checks `users.role = 'admin'` in MySQL. All admin actions are recorded in `admin_audit_logs`.
4. **Reliable SMTP Emails**:
   - `lib/mailer.php` uses `PHPMailer` with Hostinger SMTP (or configured SMTP provider) and writes every result (`sent` or `failed` + error) to `email_logs` in MySQL.
