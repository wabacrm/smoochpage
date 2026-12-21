# SmoochPage — Frontend User Flow & Navigation Audit (Task 1 Audit)

**Audit Date:** `2026-12-14`  
**Scope:** End-to-end navigation, browser history, redirects, state persistence, mobile navigation, and friction points across every customer, recipient, and admin journey.

---

## 1. Journey-by-Journey Audit Matrix

| # | Journey | Route Chain | Status | Key Friction / Defect | Exact Repro |
|---:|---|---|---|---|---|
| 1 | Homepage → Template Catalogue | `/mohit` → `/mohit/templates` (or `?category=...`) | **WORKING** (with bugs) | Mobile drawer omits `/pricing`; off-screen hero slide CTAs remain tabbable; `?category=` fails to sync once mounted on `/mohit/templates` | Load `/mohit/templates`, click `Birthdays` in top navbar → URL changes to `?category=birthday`, grid remains `"All Templates"` |
| 2 | Catalogue → Template Details | `/mohit/templates` → `/mohit/templates/:slug` | **WORKING** | Bad `:slug` silently loads `products[0]`; dark `LOVEFLIX` drops breadcrumb/reviews/share/buy card/wishlist | Visit `/mohit/templates/does-not-exist` → renders `For My Princess` instead of 404 |
| 3 | Template Details → Live Preview | `/mohit/templates/:slug` → `/mohit/demo/:slug` | **PARTIAL** | Dark `LOVEFLIX` `Watch live demo` opens raw `/loveos/` in a new tab instead of `/mohit/demo/loveflix`; direct load/refresh of `/mohit/demo/:slug` skips `useCatalog()` (stale offline prices); zero `<h1>` | Open `/mohit/demo/loveflix` directly → displays offline catalog defaults |
| 4 | Preview → Creation | `/mohit/demo/:slug` → `/mohit/create/:slug` (or `/mohit/start`) | **PARTIAL** | Back logo inside `MohitCreatePage` always routes to `/mohit/templates/:slug`, losing demo origin; unauth gate on `/mohit/create/:slug` has **no Back/Home link** | Signed out, open `/mohit/create/birthday-special` → stuck with only `"Continue to Sign in →"` |
| 5 | Creation → Auth & Return | `/mohit/create/:slug` → `/mohit/start?next=...&back=...` → back | **PARTIAL (P0 risk)** | Unvalidated `next`/`back` params allow open-redirect / unsafe `<Link to>` targets; signup `displayName` race can overwrite user name with email prefix; returning to `/mohit/create/:slug` flashes unauth gate while `authLoading` | Visit `/mohit/auth?next=//evil.example&back=javascript:alert(1)` |
| 6 | Creation → Checkout | `/mohit/create/:slug` Step 2 → `ProUpgradeModal` | **PARTIAL / BROKEN UX** | `ProUpgradeModal` has **16 missing CSS classes** (largely unstyled); `Name`/`Email` cannot be cleared; coupon rounding & error messages mismatch backend; **desktop buy card on `MohitProductPage` opens legacy ₹49 credit modal even on Free/owned/₹149 templates** | Open `/mohit/templates/birthday-special` on desktop → sidebar shows `"Instant Pro Pass (₹49)"` + `LOVE20` |
| 7 | Checkout → Successful Payment Return | `ProUpgradeModal` → `razorpay-verify.php` → `finalizePublish()` | **PARTIAL** | `MohitCreatePage` sets `checkoutOpen = false` **immediately** inside `onUnlocked()`, destroying the payment receipt/Payment ID screen before users can see it; reopening modal later shows stale receipt | Complete Test Mode checkout inside `/mohit/create/:slug` → receipt never stays visible |
| 8 | Checkout → Failed / Cancelled Return | Razorpay modal `ondismiss` / `payment.failed` | **PARTIAL** | `ondismiss` cleanly resets `checkoutInFlight` and shows cancel msg, **but `rzp.on('payment.failed')` is never registered** inside `payment.ts` — failures rely on manual modal close | Trigger official Razorpay failure → must close modal to see UI recover |
| 9 | Creation → Publishing | Step 1 → Step 2 → Step 3 (`POST /api/card.php`) | **PARTIAL** | Zero required validation on Step 1; no draft persistence on reload; Step 2 shows **duplicate `publishError` toast**; legacy `/` calls `buildSmartShareUrl` (silent `#m=` bypass + plaintext `pc`, server drops 7 keepsake fields!) | Refresh `/mohit/create/birthday-special` mid-draft → all entered text/photo lost |
| 10 | Publishing → Sharing | Step 3 Copy / Open / QR / Email / Survey | **PARTIAL** | Copy shows `Copied!` unconditionally; email error text renders green & lacks submit guard; feedback/survey POSTs omit Bearer token; stepper blocks returning to Step 3 once leaving it; coffee card routes to `/pricing` | Submit email with invalid address / offline → error prints in green `#15803D` |
| 11 | Account → Purchases & Cards | `/mohit/account` | **PARTIAL / BUGGY** | Double `/api/account.php?action=summary` fetch; no loading/error states; name edit **silently reverts**; order status colors don't distinguish `failed`/`refunded`/`created`; paise truncated (`.toFixed(0)`); no card Edit/Delete; no subscription cancel; misleading `Extend` banner | Edit name on `/mohit/account` → reload → Google name returns |
| 12 | Account → Analytics | `/mohit/account` → `/mohit/analytics/:id` | **PARTIAL / BUGGY** | Falls back to unrelated `list[0]` from `localStorage` even on `401/403/404`; hides live link on other devices; hardcoded `'13 Dec 2026'` & `🎂`; misleading `Renew →` | Open `/mohit/analytics/missingid` on browser with prior local card → shows wrong card! |
| 13 | Admin Navigation | `/admin` (7 tabs) | **PARTIAL** | Tabs not URL-synced (refresh resets to `overview`); missing Module 1 tabs (`templates`, `subscription_plans`, `payment_reconciliations`, MySQL `coupons`); broken coupon delete; bogus `Grant Pro` | Delete coupon in Controls, save, validate → coupon stays active in MySQL |
| 14 | Recipient Experience | `/sorry/*`..`/dinner/*` (`#c=` or `#m=`) | **PARTIAL** | Zero 404/error state (bad link shows dummy sorry card); `LetterReveal` rewinds on tap-to-skip; `MissGame` touch double-fire & 320px overlap; `DiwaliGame` clips @ 320px; viral `Reply` CTA routes to legacy `/` instead of `/mohit/templates`; unconditional third-party tracking on private links | Visit `/sorry/#c=doesnotexist` or `/nonexistent/test-404` → renders `Boo Boo` sorry envelope |

---

## 2. Browser History, Refresh, Direct Routes & Lost State

- **Lost state on refresh:**
  - `MohitCreatePage` Step 1 form (text, photo, PIN) — zero autosave.
  - `MohitAccountPage` & `AdminPage` active tab — always resets to first tab (`gifts` / `overview`).
  - `CreatorPage` `loadFromHistory` — drops all 12 keepsake fields & `photoPalette`.
- **Broken Back/Forward / direct navigation:**
  - `/mohit/templates?category=birthday` → clicking navbar `Love` updates URL only (stale `useState`).
  - `/mohit/create/:slug` direct load while signed in → flashes unauth gate during `authLoading`.
  - `/mohit/demo/:slug` direct load → stale offline `MOHIT_PRODUCTS` (no `useCatalog()`).
  - `/nonexistent/test-404` → HTTP `200` fallback card instead of 404 (live verified).
  - `/mohit/unknown` → matched by `/:templateParam/*` → HTTP `200` fallback card.
- **Cross-account state pollution on shared browsers:**
  - `ptrexx_card_history_v1` and `mohit_notifications_v1` are **not cleared on logout** (`auth.ts:283-290`), leaking Account A's local cards/notifications to Account B until refresh (or indefinitely if summary fetch fails).
  - `CreatorPage` truncates shared `ptrexx_card_history_v1` from `25` down to `20` on mount!
- **Split-brain legacy `/` vs `/mohit`:**
  - Visitors arriving at `/` land on the legacy unauthenticated `CreatorPage` (with broken mobile header clipping up to 414px, legacy Pro pricing modal, and silent `#m=` bypass), while viral recipients clicking `Reply / Apna Card Banao` (`RecipientPage.tsx:360`) and Legal `Back to SmoochPage` (`LegalPages.tsx:14`) are **also** routed back to legacy `/` instead of `/mohit` or `/mohit/templates`!

---

## 3. Highest-Friction UX Improvements (Quick Wins)

1. Unify entry routes (redirect or clearly link `/` ↔ `/mohit`, route `LegalPages` back-link and `RecipientPage` viral CTA to `/mohit/templates`).
2. Add a real 404 component before `/:templateParam/*` (validate `:templateParam` against the 11 template keys).
3. Persist `MohitCreatePage` Step 1 drafts per `userId + slug` (excluding plaintext PIN), show Step 1 validation errors inline, and add Back/Home link on the unauth gate.
4. Keep `ProUpgradeModal` receipt visible until user clicks Continue/Close, and fix `MohitTemplatesPage` to read `category` directly from `useSearchParams()`.
5. Sync active tabs to `?tab=` on `MohitAccountPage` and `AdminPage`.
