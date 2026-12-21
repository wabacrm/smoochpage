# SmoochPage 2.0 — Admin Panel 2.0 Roadmap

> **Audit Scope**: Based on `src/pages/AdminPage.tsx`, `public/api/admin.php`, `public/api/reviews.php`, and `project-audit/SMOOCHPAGE_FINAL_DATABASE.sql`.

---

## 1. Current Admin Panel State (Admin 1.0)

### What Already Works Well
- **Authentication & RBAC**: Secured via Firebase ID token + `requireAdminUser()` in `public/api/lib/auth.php`, verifying `role = 'admin'` in MySQL. Legacy `X-Admin-Pin` and hardcoded PINs are removed.
- **Audit Logging**: Privileged admin actions are recorded in `admin_audit_logs`.
- **7 Existing Tabs in `src/pages/AdminPage.tsx`**:
  1. `overview`: Basic KPI counters, orders list, recent cards, and system stats.
  2. `users`: Customer table with Pro status, credits, and manual credit/pro adjustment controls.
  3. `reviews`: Review moderation (approve/reject/delete) and customer feedback inbox (`feedbacks` table).
  4. `controls`: Site settings toggles (`site_settings` table) and coupon management (`coupons` table sync).
  5. `tracking`: Pixel/Analytics ID configuration (Meta Pixel, Google Analytics, Microsoft Clarity).
  6. `email`: Manual SMTP email sender (`sendCardShareEmail` / `sendAdminNotificationEmail`) and `email_logs` viewer.
  7. `tools`: WhatsApp `wa.me/` reminder link generator and utility tools.
- **Backend API Support**: `public/api/admin.php` already exposes `save_template` for persisting template configurations, though the frontend Admin UI lacks a dedicated Template Studio/CRUD interface.

---

## 2. Critical Gaps in Admin 1.0

| Area | Current Gap | Business / Operational Impact |
| :--- | :--- | :--- |
| **Template & Experience Management** | `save_template` exists in `admin.php`, but there is no visual UI for creating, editing, cloning, versioning, or archiving templates (`templates` table). Catalog entries remain hardcoded in `src/mohit/data/catalog.ts` and `src/data/templates.ts`. | Every new template or price/copy update requires a code commit and Hostinger FTP deployment. |
| **Revenue & Funnel Analytics** | Overview lacks date-range filtering, revenue-by-template breakdown, conversion funnel (Views → Studio Start → Checkout → Paid), and ARPU charts. | Admin cannot measure which templates or occasions drive impulse purchases. |
| **Order & Refund Operations** | Orders and `payment_webhook_logs` are visible, but there is no one-click refund initiation or order reconciliation tool inside the Admin UI. | Refunds must be executed manually in the Razorpay Dashboard without immediate admin visibility into webhook status. |
| **Coupon Analytics & Lifecycle** | Basic coupon creation/sync exists, but lacks per-coupon redemption history (`coupon_redemptions`), usage caps, expiry scheduling UI, and campaign tagging. | Risk of untracked promotional leakage and difficulty measuring influencer/festival campaigns. |
| **Email & Retention Automation** | Manual email compose + `email_logs` view only. No automated triggers, template editor, drip rules, or bounce/unsubscribe management. | Missed recovery on abandoned checkouts, draft cards, and upcoming couple countdowns. |
| **Data Export & Compliance** | No CSV/JSON export for GST/accounting reconciliation, orders, or user lists; no GDPR/privacy deletion workflow UI. | Manual SQL queries in phpMyAdmin are required for bookkeeping and user data deletion requests. |
| **Multi-Admin & Role Granularity** | Binary `user` vs `admin` role in `users.role`. No `support`, `moderator`, or `content_editor` sub-roles. | Cannot delegate review moderation or template editing without granting full billing/user access. |

---

## 3. Admin Panel 2.0 — Target Architecture & Modules

### Module A: Executive Analytics & Funnel Dashboard
- **Date-Range Filter**: Today, 7D, 30D, Custom Range.
- **Revenue Breakdown**: Gross revenue, refunds, net revenue, and breakdown by template/plan (`pro_card`, `couple_bundle`, `lifetime_vip`).
- **Conversion Funnel**: Storefront Pageviews → Template Detail → Studio Opened → Card Saved → Razorpay Order Created → Payment Captured.
- **Top Performing Experiences**: Ranked by opens, shares, partner replies, and paid conversions.

### Module B: Visual Template & Scene Studio (`templates` CRUD)
- **Full `templates` Table UI**: Create, edit, clone, toggle active/featured, set pricing, assign occasion categories, and manage scene JSON manifests (`scene_schema_json`).
- **Version Control & Preview**: Draft vs Published status (`draft`, `published`, `archived`) with a direct "Preview in Sandbox" button before making a template live.
- **Catalog Sync**: Deprecate hardcoded prices in `catalog.ts` so MySQL `templates` + `razorpay-order.php` act as the single source of truth.

### Module C: Order, Payment & Refund Command Center
- **Unified Order Inspector**: Links `orders` → `purchases` → `credit_transactions` → `payment_webhook_logs` on a single timeline per transaction.
- **Webhook Replay & Reconciliation**: View raw webhook event status and re-verify payment state against Razorpay API if a webhook arrived delayed.
- **Refund Workflow**: Admin-initiated full/partial refund trigger (backed by Razorpay Refunds API + idempotent `refund.processed` webhook reconciliation) with mandatory audit reason.

### Module D: Promotion & Coupon Engine
- **Rich Coupon Rules**: Percentage vs flat INR discount, minimum order value, applicable templates/plans, max global redemptions, per-user limit, and valid-from/valid-until timestamps.
- **Redemption Ledger**: Drill-down into `coupon_redemptions` showing who used the code and net revenue generated.

### Module E: Moderation, Trust & Safety Queue
- **Reported Cards & Abuse Queue**: Flagged public/recipient cards, ability to suspend a `slug` or revoke sharing immediately.
- **Enhanced Review Moderation**: Bulk approve/reject, filter by template/rating, verified-buyer badge verification.
- **Privacy & Deletion Requests**: One-click "Anonymize & Delete User Data" fulfilling SmoochPage's couple privacy promise across `cards`, `gift_sessions`, and `users`.

### Module F: Email & Reminder Operations
- **Campaign & Trigger Rules UI**: Enable/disable automated flows (Welcome, Order Receipt, Draft Reminder, Countdown Reminder).
- **Email Template Previewer**: Live HTML preview with variable substitution (`{{sender_name}}`, `{{card_url}}`, `{{order_id}}`).
- **Delivery & Suppression Logs**: Filter `email_logs` by status (`sent`, `failed`, `skipped`), recipient, or template key, plus suppression/unsubscribe list management.

### Module G: Staff Roles & Audit Explorer
- **Granular Staff Permissions**: Extend `users.role` or add `staff_permissions` (`super_admin`, `moderator`, `support`, `content_manager`).
- **Searchable `admin_audit_logs`**: Filter by admin user, action type, entity ID, and date range, with CSV export.

---

## 4. Security & Shared-Hosting Constraints
- All Admin 2.0 endpoints must continue using `requireAdminUser()` (or granular capability checks derived from MySQL `users.role`) and write to `admin_audit_logs`.
- All tabular views (`orders`, `cards`, `email_logs`, `admin_audit_logs`) must use server-side pagination (`LIMIT`/`OFFSET` or cursor) to stay lightweight on Hostinger PHP/MySQL.
- CSV exports must sanitize spreadsheet formula prefixes (`=`, `+`, `-`, `@`) to prevent CSV injection.
