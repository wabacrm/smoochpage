# SmoochPage — Project Overview

**Audit Date:** 2026-12-14  
**Workspace Path:** `/Users/rexmedia/Downloads/smoochpage`  
**Live URL:** `https://smoochpage.store/mohit` (Root `/` also active)  
**Target Environment:** Hostinger Shared Hosting (Apache / hPanel) + PHP + MySQL (phpMyAdmin) + Firebase Auth + Razorpay + SMTP

---

## 1. Executive Summary

SmoochPage is an interactive greeting-card creator and template storefront built with **React 19 + TypeScript + Vite 8** on the frontend and **procedural PHP 8 + PDO MySQL (with JSON flat-file fallbacks)** on the backend.

Right now, the project works as an **early prototype / MVP**, NOT a production-ready marketplace:
- **Frontend UI is rich**, with two storefronts/experiences (`/` classic studio and `/mohit` AlwaysYou-inspired storefront), 11 interactive card templates, photo-theme extraction, live demos, account pages, and an admin panel.
- **Backend & Security are NOT production-ready**:
  - **Authentication is client-trusted and bypassable** (local `localStorage` user objects, dummy OTP `1234`, and an `oauth` endpoint that accepts any email without verifying any token).
  - **Firebase Authentication is NOT installed or integrated** anywhere in the codebase yet.
  - **Authorization & IDOR protections are missing** on user data, account updates, card updates/overwrites, and email sending.
  - **Database schema is incomplete** (`templates`, `purchases`/`entitlements`, `coupons`, `email_logs`, `admin_audit_logs`, `firebase_uid` are missing, and no foreign keys exist).
  - **Emails use PHP `mail()`**, not authenticated SMTP (PHPMailer/SMTP), making deliverability unreliable.
  - **Admin authentication relies on a static shared PIN** (with a default fallback hardcoded in both frontend and backend) instead of verified Firebase Admin accounts + server sessions/JWTs.

---

## 2. Current Feature Inventory (Verified vs. UI-Only / Stubbed)

| Feature | Current State | Verification Status |
| :--- | :--- | :--- |
| **Storefront & Templates UI** (`/mohit`, `/mohit/templates`, `/mohit/templates/:slug`) | Implemented in React + TypeScript (`src/mohit/*`) | Verified in codebase; HTTP 200 on `/mohit` |
| **Card Creation & Compression** (`src/utils/codec.ts`, `public/api/card.php`) | Saves JSON to MySQL `cards` table or `public/api/cards/*.json` | Verified in code; DB write `NOT VERIFIED` live |
| **Public Settings Endpoint** (`/api/admin.php?action=public_settings`) | Returns pricing, announcement, maintenance mode, tracking IDs | **VERIFIED** live (HTTP 200) |
| **Firebase Auth (Email/Password + Google)** | **Missing** — uses `users.php` + dummy OTP `1234` + `localStorage` | Verified absent in `package.json` and PHP |
| **Razorpay Order & Signature Verify** (`razorpay-order.php`, `razorpay-verify.php`) | Implemented with cURL + HMAC-SHA256 | Verified in code; live checkout `NOT VERIFIED` |
| **Razorpay Webhook** (`razorpay-webhook.php`) | Implemented, but skips signature check if secret/header missing & does not update `users.is_pro` | Verified in code; live delivery `NOT VERIFIED` |
| **SMTP Email Delivery** | **Missing** — uses PHP `@mail()` in `admin.php` | Verified in code (`mail()` only) |
| **Admin Dashboard** (`/admin`, `public/api/admin.php`) | Exists, but uses static `X-Admin-Pin` header and lacks coupon/email/audit tables | Verified in code; live DB stats `NOT VERIFIED` |
| **Account Page** (`/mohit/account`, `public/api/account.php`) | Shows gifts & orders by email query param (no auth check) | Verified in code |
| **Reviews & Moderation** (`public/api/reviews.php`) | Submit + approve/reject/delete with `X-Admin-Pin` | Verified in code |

---

## 3. Items Explicitly Marked `NOT VERIFIED`

Because Phase 1 is strictly read-only and non-destructive:
1. **Live Hostinger MySQL connection (`db.php` -> `config.php`)**: `config.php` is generated during GitHub Actions deployment from GitHub Secrets (`DB_HOST`, `DB_NAME`, `DB_USER`, `DB_PASS`). Whether `schema.sql` has been imported into Hostinger phpMyAdmin and whether `getDbConnection()` currently connects or silently falls back to JSON is **NOT VERIFIED**.
2. **Live Razorpay Checkout & Webhook delivery**: Could not be executed without creating/paying real or test orders. **NOT VERIFIED**.
3. **Live Hostinger PHP `mail()` / outbound SMTP ports (465/587)**: Could not be tested without sending real emails. **NOT VERIFIED**.
4. **Live `cards/` and `orders/` directory contents on Hostinger**: Not accessible via HTTP (protected by `.htaccess` `Deny from all`) and no FTP/SSH check was run. **NOT VERIFIED**.
