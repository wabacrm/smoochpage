# SmoochPage Admin Panel 2.0 — Pre-Upgrade Audit

## 1. Existing Admin 1.0 Baseline
- **Frontend entry:** `src/pages/AdminPage.tsx` (routed at `/admin`), styled via legacy `.admin-*` classes in `src/index.css`.
- **Backend endpoints:** `public/api/admin.php`, `public/api/users.php`, `public/api/reviews.php`, guarded by `requireAdminUser($pdo)` in `public/api/lib/auth.php`.
- **Database:** 21 InnoDB `utf8mb4_unicode_ci` tables across `SMOOCHPAGE_FINAL_DATABASE.sql` and `module-1-database-migration.sql`.

## 2. Verified Gaps Fixed in Admin 2.0
1. **Unpaginated queries:** `admin.php?action=stats` and `users.php?action=list` used fixed `LIMIT 25`–`200` with no server-side pagination, search, or filtering.
2. **No global search or detail inspectors:** Admins could not inspect full customer entitlements/orders/cards or order webhook/reconciliation timelines.
3. **Missing CSV exports & analytics:** No date-range windowing (`7d|30d|90d|all`), no revenue/order trend charts, and no formula-safe CSV export.
4. **Coupon & template management limits:** Coupons lacked full `min_order_inr` / `max_uses` / active-status editing in UI, and templates lacked inline metadata editing.
5. **Single-row review moderation:** Reviews required one-by-one moderation without bulk approve/reject/delete.
6. **CSS & mobile responsiveness:** Legacy `.admin-tabs` lacked a structured sidebar/drawer shell, KPI grid, and mobile-safe layout.
