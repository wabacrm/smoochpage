# SmoochPage Admin Panel 2.0 — UI/UX Specification

## 1. Layout & Navigation
- **Shell:** Dark slate left sidebar (`248px` on desktop, slide-over drawer `< 860px`) grouped into Core, Catalog & Monetisation, and Engagement & Safety.
- **Top Bar:** Sticky header with section title, global search dropdown (`customers`, `orders`, `templates`, `coupons`, `cards`), and refresh trigger.
- **Responsive Grids:** 4-column KPI grid (`> 1080px`), 2-column (`541px–1080px`), 1-column (`<= 540px`) with horizontal-scroll-safe table wrappers.

## 2. Core Workflows
- **Dashboard:** Window selector (`7d`, `30d`, `90d`, `all`), gross vs refunded vs net revenue KPIs, daily revenue SVG chart, order-status & revenue-by-type breakdowns, recent orders, and audit feed.
- **Inspectors & Editors:** Slide-over Customer Detail drawer (with self-demotion/last-admin guard), Order & Webhook/Reconciliation modal, Template Editor modal, and Coupon Editor modal.
- **Safety UX:** Confirmation modal (`ConfirmActionModal`) required for account deletion, coupon deactivation, card deactivation/reactivation, reconciliation refund retry, and bulk review moderation.
