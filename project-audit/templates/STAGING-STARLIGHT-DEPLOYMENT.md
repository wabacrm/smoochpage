# SmoochPage — Starlight Birthday Keepsake Staging Deployment Guide

> **Scope:** Hostinger staging (`u633762037_test` + isolated staging directory). No production changes.

## 1. Staging Database Registration
1. Open Hostinger phpMyAdmin and select **`u633762037_test`**.
2. Import `project-audit/templates/STAGING-STARLIGHT-MIGRATION.sql`.
3. Confirm the verification `SELECT` returns `slug = 'birthday-starlight-keepsake'`, `price_inr = 0`, `is_active = 0`, `coming_soon = 1`.
4. **Fail-Closed Guarantee:** Before Admin sets a positive price and activates it, `payments.php` rejects checkout (`400 template_unavailable`) and `card.php` rejects publishing (`400 template_unavailable`).

## 2. Build & Staging Upload
1. Build frontend (`npm run build`) with staging Vite env (`VITE_FIREBASE_*`).
2. Upload `dist/` + `public/api/` + `public/uploads/.htaccess` to the isolated staging webroot (never production `public_html/`).
3. Ensure `public/uploads/media/` is writable by PHP (`0750`) and `public/uploads/.htaccess` is present to block `.php`/script execution.
4. Ensure `SMOOCHPAGE_CONFIG_PATH` points to your staging config (`app_env => 'staging'`, `db_name => 'u633762037_test'`, `email_dry_run => true`, Razorpay Test Mode keys `rzp_test_*`).

## 3. Admin Panel Price & Activation
1. Sign in to `https://staging.smoochpage.store/admin` with your MySQL `role='admin'` account.
2. Open **Templates** → **Edit** `birthday-starlight-keepsake`.
3. Set your approved selling **Price (INR)** (and MRP), uncheck **Coming Soon Flag**, check **Active in Storefront**, and click **Save Template**.

## 4. Staging End-to-End Smoke Checklist
1. Open `/templates/birthday-starlight-keepsake` and verify the admin-set price appears.
2. Complete all 5 steps in `/create/birthday-starlight-keepsake` with 1–2 JPEG/PNG/WebP photos (<= 5 MB), assemble, and verify preview Scene 6 gallery renders.
3. Complete Razorpay **Test Mode** checkout, verify permanent ownership in `template_entitlements`, publish card, and open `/c/<cardId>` on mobile & desktop.
