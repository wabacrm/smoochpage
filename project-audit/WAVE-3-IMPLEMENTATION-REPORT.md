# SmoochPage — Wave 3 Implementation Report

- **Branch:** `fix/wave-3-trust-payments-customer-journeys`
- **Base Commit:** `4f0332edd5d806071e9fed7c39052bd664137781` (`origin/main`, merged Wave 2 PR #6)
- **Scope:** Wave 3 — Trustworthy Reviews & Catalog, Coupon Consistency (`FE-006`), Payment & Checkout UX (`FE-014`), Signed-In Account/Analytics Scoping (`FE-012`/`FE-018`), Photo Upload Hardening, Admin Error Handling, Email Copy Hygiene, and 6-Viewport UI Polish
- **Deployment Status:** Not merged, not deployed. GitHub Actions workflow **`449419471` (`Deploy SmoochPage to Hostinger`)** remains **`active`** — merging to `main` will auto-deploy to production.

---

## 1. Summary of Changes by Feature Area

### A. Trustworthy Reviews & Authoritative Catalog Data (Critical)
- [`public/api/lib/catalog.php`](file:///Users/rexmedia/Downloads/smoochpage/public/api/lib/catalog.php)
  - Zeroed all seeded `rating`, `review_count`, and `likes` literals in `getCanonicalTemplateCatalogDefaults()` and `mergeTemplateRowWithDefault()`.
  - Added `fetchApprovedReviewStats(PDO $pdo)` aggregating strictly from `reviews WHERE status = 'approved' GROUP BY slug` with `1..5` rating clamping.
  - Added `applyApprovedReviewStatsToTemplate()` and applied it inside both `listPublicTemplates()` and `resolveTemplateForCard()`, ignoring seeded `templates.rating`, `templates.review_count`, and `templates.likes_count` columns even while historical rows remain untouched in production MySQL.
- [`src/mohit/data/catalog.ts`](file:///Users/rexmedia/Downloads/smoochpage/src/mohit/data/catalog.ts)
  - Zeroed all seeded `rating`, `reviewCount`, and `likes` literals in `MOHIT_PRODUCTS` offline fallback defaults.
- [`public/api/reviews.php`](file:///Users/rexmedia/Downloads/smoochpage/public/api/reviews.php)
  - Validated submitted `$slug` against `listPublicTemplates($pdo)` (`400 invalid_template` for unknown slugs).
  - Prioritized `pending` reviews first in `action=all` (`LIMIT 200`).
  - Verified row existence in `action=moderate` and returned `404 review_not_found` for nonexistent IDs.

### B. Coupon Consistency & Settings Integrity (`FE-006`)
- [`public/api/lib/payments.php`](file:///Users/rexmedia/Downloads/smoochpage/public/api/lib/payments.php)
  - Required `coupons.php` and switched `$cleanCoupon` and fallback `site_settings.coupons` matching to `normalizeCouponCode()` so checkout pricing matches `validate_coupon` identically across spaces, punctuation, and case variations.
- [`public/api/admin.php`](file:///Users/rexmedia/Downloads/smoochpage/public/api/admin.php)
  - `validate_coupon`: normalized fallback `site_settings.coupons` codes, returned `min_order_inr`, and enforced optional `amount_inr` (`400 coupon_min_not_met`).
  - `save_settings`: preserved existing `allow_coupon_subscription_stacking` boolean so saving settings in Admin never silently resets it.
- [`src/components/ProUpgradeModal.tsx`](file:///Users/rexmedia/Downloads/smoochpage/src/components/ProUpgradeModal.tsx)
  - Aligned promo-code input sanitization to `normalizeCouponCode()` rules and passed `amount_inr: basePrice` to `validate_coupon`.
  - Shortened `"Email for receipt (optional)"` → `"Receipt email (optional)"` to eliminate desktop 2-column clipping.

### C. Signed-In Account Scoping, Analytics & Permanent Links (`FE-012`, `FE-018`)
- [`public/api/account.php`](file:///Users/rexmedia/Downloads/smoochpage/public/api/account.php)
  - Replaced bare `unset($payload['pc'])` with `stripPrivateCardFields($payload)` so `ue` (creator email) is also stripped and palette/song fields are sanitized on account summaries.
- [`src/mohit/pages/MohitAccountPage.tsx`](file:///Users/rexmedia/Downloads/smoochpage/src/mohit/pages/MohitAccountPage.tsx)
  - Removed global `localStorage` (`ptrexx_card_history_v1`) fallback initialization to prevent cross-account gift leakage on shared devices (`FE-018`).
  - Added `accountLoading`, `accountError` with **Retry**, and explicit error/status feedback on `handleSaveName` (`FE-012`: updates local profile only after server `update_name` succeeds).
  - Replaced misleading `"Keep your surprise live forever"` + `"Extend"` button with honest `"Published permanently · Private link"`.
  - Clarified order status badges (`paid` green, `failed` red, `refunded` slate, others amber), added honest async clipboard `"Copied!"` confirmation, and renamed `"Delete All Local Gifts"` → `"Clear Cached Local Drafts"`.
- [`src/mohit/pages/MohitAnalyticsPage.tsx`](file:///Users/rexmedia/Downloads/smoochpage/src/mohit/pages/MohitAnalyticsPage.tsx)
  - Removed unscoped `localStorage` `list[0]` fallback (which could leak another card's title/URL on `403`).
  - Removed hardcoded `'13 Dec 2026'` date and misleading `"Renew →"` button; derives live gift URL strictly from verified `dbStats`.

### D. Photo Upload & Payload Security
- [`public/api/lib/card_payload.php`](file:///Users/rexmedia/Downloads/smoochpage/public/api/lib/card_payload.php)
  - Added strict `base64_decode($m[2], true)` validation in `isSafeImageDataUrl()` (continues rejecting SVG XSS, GIF, malformed base64, and payloads `> 450000` bytes).
- [`src/mohit/pages/MohitCreatePage.tsx`](file:///Users/rexmedia/Downloads/smoochpage/src/mohit/pages/MohitCreatePage.tsx) & [`src/pages/CreatorPage.tsx`](file:///Users/rexmedia/Downloads/smoochpage/src/pages/CreatorPage.tsx)
  - Tightened file `<input accept=...>` and client MIME validation to `['image/jpeg', 'image/png', 'image/webp']`, enforced `8 MB` cap, and reset `e.target.value = ''` in `finally`.
  - `MohitCreatePage.tsx` now handles both `no_credits` and `template_purchase_required` when opening checkout on `402`.

### E. Admin Operational Reliability
- [`src/pages/AdminPage.tsx`](file:///Users/rexmedia/Downloads/smoochpage/src/pages/AdminPage.tsx)
  - Replaced empty `catch { // ignore }` handlers across `handleDeleteCard`, `handleToggleUserPro`, `handleDeleteUser`, and `handleModerateReview` with `actionError` banner, `busyAction` duplicate guard, success toasts, and `window.confirm()` on destructive actions.
  - Added `normalizeCouponCode`-aligned sanitization and duplicate-code validation when adding coupons in Admin Controls.

### F. Email Hygiene (No Bulk Marketing / No Hot-Path SMTP Timeouts)
- [`public/api/lib/mailer.php`](file:///Users/rexmedia/Downloads/smoochpage/public/api/lib/mailer.php)
  - Updated `sendPaymentConfirmationEmail()` to render accurate labels (`Permanent Ownership` for individual templates vs legacy/subscription labels), escaped amount paid, and order ID instead of always claiming `"Pro Unlocked 🎉"`.
  - Kept synchronous payment fulfillment / webhooks free of blocking SMTP calls; missing event auto-triggers (`sendWelcomeEmail`, `sendOrderConfirmationEmail`, `sendPaymentConfirmationEmail`) are documented for the future Email Automation Center roadmap.

### G. UI Polish (Verified in Real Browser Across 6 Viewports)
- [`src/mohit/mohit.css`](file:///Users/rexmedia/Downloads/smoochpage/src/mohit/mohit.css) & [`src/mohit/pages/MohitProductPage.tsx`](file:///Users/rexmedia/Downloads/smoochpage/src/mohit/pages/MohitProductPage.tsx)
  - Fixed `Submit Review` button collapsing from `38px` to `19px` inside vertical flex `.m-review-form` (`.m-review-form .m-crimson-btn { flex: none; width: 100%; height: 40px; min-height: 40px; }`).
  - Removed duplicate SVG chevron background on `.m-rform-grid select.m-auth-input`, keeping a single vertically centered native arrow (`▼`) with `height: 42px; line-height: 40px; padding: 0 10px;`.

### H. New Regression Tests Added
- [`tests/wave3_reviews_coupon_upload_test.php`](file:///Users/rexmedia/Downloads/smoochpage/tests/wave3_reviews_coupon_upload_test.php) (**28 assertions**)
- [`tests/wave3_ux_trust_test.mjs`](file:///Users/rexmedia/Downloads/smoochpage/tests/wave3_ux_trust_test.mjs) (**5 tests**)

---

## 2. Business Rules & Guardrails Preserved
- Four free templates (`bday`, `sorry`, `thanks`, `cheer`) remain permanently free and unlimited.
- Seven paid templates retain their exact catalog prices with permanent individual ownership.
- Subscriptions (`creator_starter` ₹99/15%/5, `creator_pro` ₹249/20%/20, `creator_premium` ₹599/25%/75) keep `monthly_discount_cap_inr = NULL` and fail closed (`subscription_cap_not_configured`).
- Coupon stacking remains disabled by default unless explicitly enabled in `site_settings.config`.
- Zero production DB migrations or writes performed; Razorpay remains in Test Mode.
