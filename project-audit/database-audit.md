# SmoochPage — Database Audit

**Target Requirement:** All business data must be stored in **MySQL** (managed via Hostinger phpMyAdmin). Firebase must ONLY be used for authentication, NOT as the application database.

---

## 1. Current MySQL Schema (`public/api/schema.sql`)

Currently, `schema.sql` defines 7 tables using `InnoDB` and `utf8mb4_unicode_ci`:
1. `users` (`id`, `name`, `email`, `phone`, `password_hash`, `is_pro`, `created_at`, `last_login`)
2. `cards` (`id`, `user_email`, `template_key`, `to_name`, `from_name`, `payload_json`, `opens_count`, `visits_count`, `responses_count`, `last_opened_at`, `created_at`)
3. `orders` (`order_id`, `user_email`, `payment_id`, `plan`, `amount_paise`, `currency`, `receipt`, `status`, `created_at`, `paid_at`)
4. `gift_sessions` (`id`, `card_id`, `event_type`, `created_at`)
5. `reviews` (`id`, `slug`, `name`, `city`, `rating`, `text`, `status`, `created_at`)
6. `feedbacks` (`id`, `user_email`, `score`, `heard_from`, `created_at`)
7. `site_settings` (`setting_key`, `setting_value`, `updated_at`)

> **Verification Note**: Whether `schema.sql` has actually been imported into the live Hostinger MySQL database is **NOT VERIFIED** (read-only audit).

---

## 2. Database Design Issues & Missing Requirements

### Issue 1: Missing `firebase_uid` and Role Column on `users`
- **Severity**: **Critical**
- **Affected Component**: `public/api/schema.sql` (`users` table)
- **Why It Is a Problem**: `users` uses a random `usr_...` string ID, stores `password_hash` for local passwords, and has no `firebase_uid` or `role` (`customer` / `admin`). When switching to Firebase Auth, PHP needs `firebase_uid` (indexed, `UNIQUE`) to map verified Firebase tokens to MySQL user records reliably even if a user updates their email.
- **Recommended Solution**: Add `firebase_uid VARCHAR(128) UNIQUE`, `auth_provider VARCHAR(32)`, `role ENUM('customer','admin') NOT NULL DEFAULT 'customer'`, and remove `password_hash`.
- **Dependencies / Configuration Needed**: Migration SQL in phpMyAdmin.

### Issue 2: No Foreign Keys or Referential Integrity Anywhere
- **Severity**: **High**
- **Affected Component**: `public/api/schema.sql` (all tables)
- **Why It Is a Problem**: `cards`, `orders`, `gift_sessions`, and `feedbacks` link loosely by `user_email` or `card_id` with **zero `FOREIGN KEY` constraints**. Deleting a user or card leaves orphaned rows in `orders`, `cards`, and `gift_sessions`, and `user_email` can be empty (`''`).
- **Recommended Solution**: Link `cards.user_id -> users.id`, `orders.user_id -> users.id`, `gift_sessions.card_id -> cards.id` (`ON DELETE CASCADE`), `purchases.user_id -> users.id`, `purchases.order_id -> orders.order_id`.
- **Dependencies / Configuration Needed**: Ensure all tables use `InnoDB` and matching column types/lengths before adding `FOREIGN KEY` constraints.

### Issue 3: Missing Core Marketplace Tables (`templates`, `purchases`/`entitlements`, `coupons`, `email_logs`, `admin_logs`)
- **Severity**: **Critical**
- **Affected Component**: `public/api/schema.sql`
- **Why It Is a Problem**:
  - **Templates** are hardcoded in `src/mohit/data/catalog.ts` and `src/data/templates.ts` instead of MySQL, so admins cannot manage templates, prices, or active status dynamically.
  - **Purchases / Credits** are stored only in `localStorage` (`ptrexx_pro_license_v1`), not MySQL. There is no way to track how many card credits a `5-Card Couple Pack` buyer has left.
  - **Coupons** are jammed inside a JSON blob in `site_settings`, preventing usage limits, expiration dates, or per-order coupon tracking.
  - **Email & Admin Logs** do not exist, leaving no audit trail for SMTP deliveries, Razorpay webhooks, or admin actions.
- **Recommended Solution**: Add `templates`, `purchases` (entitlements & remaining credits), `coupons`, `coupon_redemptions`, `email_logs`, `payment_webhook_logs`, and `admin_audit_logs` tables.
- **Dependencies / Configuration Needed**: Updated `schema.sql` + migration script.

### Issue 4: `orders` Table Cannot Support Multiple Currencies, Coupon Tracking, or Failure Reasons Cleanly
- **Severity**: **Medium**
- **Affected Component**: `public/api/schema.sql` (`orders` table)
- **Why It Is a Problem**: `orders` lacks `user_id`, `template_slug`, `coupon_code`, `discount_paise`, `razorpay_signature`, and `failure_reason`. Also `status` is an unconstrained `VARCHAR(24)` instead of an `ENUM('created','paid','failed','refunded')`.
- **Recommended Solution**: Add those columns, index `payment_id` and `user_id`, and use `ENUM` for `status`.
- **Dependencies / Configuration Needed**: MySQL `ALTER TABLE` migration.

### Issue 5: Storing Base64 Couple Photos (`payload_json`) Inside MySQL `LONGTEXT`
- **Severity**: **Medium**
- **Affected Component**: `public/api/schema.sql` (`cards.payload_json`), `public/api/card.php`
- **Why It Is a Problem**: Base64-encoded photos inflate file size by ~33% inside `cards.payload_json`, slowing down `account.php?action=summary` (which fetches up to 50 `payload_json` rows at once!) and bloating MySQL backups on Hostinger shared hosting.
- **Recommended Solution**: Keep `cards.payload_json` for lightweight text/settings, and store uploaded images either as validated files outside/protected on disk (e.g. `uploads/cards/<id>/...` served via PHP with MIME checks) or keep strict compressed size caps (e.g., max 200KB per image) and exclude `payload_json` from list queries unless needed.
- **Dependencies / Configuration Needed**: Optional upload directory + file validation helper in PHP.

### Issue 6: Silent JSON Flat-File Fallbacks Cause Split-Brain Data
- **Severity**: **High**
- **Affected Component**: `public/api/db.php`, `users.php`, `card.php`, `reviews.php`, `admin.php`, `account.php`, `razorpay-*.php`
- **Why It Is a Problem**: If `config.php` has a typo or MySQL restarts momentarily, PHP silently reads/writes local `.json` files instead of MySQL. Later, phpMyAdmin shows missing orders/users/cards!
- **Recommended Solution**: Remove JSON write fallbacks in production; if `getDbConnection()` fails, log the error and return a clean `503 Service Unavailable` JSON error.
- **Dependencies / Configuration Needed**: Verified MySQL credentials in `config.php`.
