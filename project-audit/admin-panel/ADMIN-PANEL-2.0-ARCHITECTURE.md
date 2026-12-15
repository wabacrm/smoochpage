# SmoochPage Admin Panel 2.0 — Architecture

## 1. Frontend Architecture (`src/admin/` + `src/pages/AdminPage.tsx`)
- **Isolated Stylesheet:** `src/admin/admin.css` uses `.adm2-*` classes scoped to `.adm2-shell` and `.adm2-gate`, keeping customer storefront CSS untouched.
- **Typed Contracts:** `src/admin/types.ts` defines strict TypeScript interfaces for all Admin 2.0 API payloads.
- **Modular Components:**
  - `src/admin/components/AdminCharts.tsx`: Interactive SVG daily revenue bar chart and horizontal breakdown charts.
  - `src/admin/components/AdminDrawers.tsx`: Customer Detail drawer, Order & Payment Inspector modal, Template Metadata Editor, Coupon Editor, and Confirmation modal.
  - `src/admin/components/AdminSections.tsx`: 14 domain-grouped admin views with server-side pagination and search/filter toolbars.
- **Code Splitting:** Vite bundles `AdminPage` (`89.20 kB`) and `AdminPage.css` (`9.86 kB`) separately from the storefront entry chunk.

## 2. Backend Architecture (`public/api/admin2.php` + `public/api/lib/admin2.php`)
- **Backward Compatibility:** All existing `public/api/admin.php`, `users.php`, and `reviews.php` endpoints remain intact.
- **Database Compatibility:** Queries use existing 21-table columns only (zero unapproved schema migrations) and portable SQL tested on SQLite and targeting MariaDB 12.3.4.
- **Preserved Business Rules:** 4 free templates (`bday`, `sorry`, `thanks`, `cheer`), 7 paid templates, 3 subscription plans with `monthly_discount_cap_inr = NULL` preserved, and no manual unpaid-to-paid order override.
