# Phase 2A — Manual Hostinger & phpMyAdmin Steps

Follow these steps **when you are ready to apply Phase 2A on Hostinger** (or on a staging database first).

---

## Step 1: Verify Hostinger PHP Version (hPanel)
1. Log in to **Hostinger hPanel** -> **Advanced** -> **PHP Configuration**.
2. Confirm PHP version is **8.1, 8.2, or 8.3** (do not use PHP 7.x).
3. Ensure `pdo_mysql`, `curl`, `openssl`, `mbstring`, and `json` extensions are enabled (enabled by default on Hostinger).

---

## Step 2: Back Up Existing MySQL Database (phpMyAdmin)
1. Open **hPanel** -> **Databases** -> **phpMyAdmin** for your SmoochPage database.
2. Click your database name in the left sidebar.
3. Click the **Export** tab -> **Quick** -> **SQL** -> **Go** and save the `.sql` backup file to your computer.

---

## Step 3: Check Existing Tables & Run Migration SQL
1. In **phpMyAdmin**, check which tables already exist.
   - **If your database is completely empty** (no tables exist yet): first import `public/api/schema.sql`, then run `project-audit/phase-2a-database-migration.sql`.
   - **If your database already has tables and user data**: **DO NOT** re-import `schema.sql`. Go straight to the **SQL** tab and run `project-audit/phase-2a-database-migration.sql`.
2. Verify all 14 tables appear in phpMyAdmin (`users`, `cards`, `orders`, `gift_sessions`, `reviews`, `feedbacks`, `site_settings`, `templates`, `purchases`, `coupons`, `coupon_redemptions`, `email_logs`, `payment_webhook_logs`, `admin_audit_logs`).

---

## Step 4: (Recommended) Move Secrets Outside `public_html`
If your Hostinger account allows creating files one level above `public_html` (in `/home/uXXXXXXXXX/`):
1. Create `/home/uXXXXXXXXX/smoochpage-config.php` using `public/api/config.sample.php` as a template and fill in your `db_*` and `razorpay_*` values.
2. `public/api/lib/config.php` automatically checks outside `public_html` first before falling back to `public_html/api/config.php`.

---

## Step 5: Post-Deploy Verification Checks (After Merging to `main`)
1. Visit `https://smoochpage.store/api/health.php` -> should return `{"ok":true,"service":"smoochpage-api","database":"connected",...}`.
2. Visit `https://smoochpage.store/api/config.php`, `https://smoochpage.store/api/db.php`, `https://smoochpage.store/api/schema.sql`, and `https://smoochpage.store/api/lib/db.php` -> all **must return 403 Forbidden** (blocked by `.htaccess`).
