# SmoochPage — Frontend Auth, Account, Purchase & Admin Audit (Task 1 Audit)

**Audit Date:** `2026-12-14`  
**Scope:** [`firebase.ts`](file:///Users/rexmedia/Downloads/smoochpage/src/lib/firebase.ts), [`auth.ts`](file:///Users/rexmedia/Downloads/smoochpage/src/lib/auth.ts), [`api.ts`](file:///Users/rexmedia/Downloads/smoochpage/src/lib/api.ts), [`payment.ts`](file:///Users/rexmedia/Downloads/smoochpage/src/utils/payment.ts), [`MohitAuthModal.tsx`](file:///Users/rexmedia/Downloads/smoochpage/src/mohit/components/MohitAuthModal.tsx), [`MohitAuthPage.tsx`](file:///Users/rexmedia/Downloads/smoochpage/src/mohit/pages/MohitAuthPage.tsx), [`MohitAccountPage.tsx`](file:///Users/rexmedia/Downloads/smoochpage/src/mohit/pages/MohitAccountPage.tsx), [`MohitAnalyticsPage.tsx`](file:///Users/rexmedia/Downloads/smoochpage/src/mohit/pages/MohitAnalyticsPage.tsx), [`ProUpgradeModal.tsx`](file:///Users/rexmedia/Downloads/smoochpage/src/components/ProUpgradeModal.tsx), [`AdminPage.tsx`](file:///Users/rexmedia/Downloads/smoochpage/src/pages/AdminPage.tsx) + backend contract cross-checks. Zero secrets exposed.

---

## 1. Authentication Frontend Audit

### Strengths (Preserve)
- Single module-level auth store (`src/lib/auth.ts:44-61`) — **no duplicate React AuthContext**.
- Pure Firebase Auth (`firebase.ts:4-37`) using `import.meta.env.VITE_FIREBASE_*` only; zero hardcoded secrets or client-side admin PINs.
- Backend verifies Bearer ID tokens (`requireFirebaseUser` / `requireAdminUser`), never trusting client `uid`/`email`/`role`.
- Legacy `mohit_user_v1`, `ptrexx_pro_license_v1`, `ptrexx_payment_history_v1` are actively purged.
- `api.ts` defaults to `auth = true` and retries once on HTTP `401` with a force-refreshed Firebase ID token (public `/api/templates.php` explicitly passes `{ auth: false }`, fixed in PR #4).

### Defects & Risks
| ID | Severity | Location | Finding |
|---|---|---|---|
| AUTH-1 | **P0** | `MohitAuthPage.tsx:11-12,21,30-31,42,76,150,159` | **Unvalidated `next` / `back` query params** passed directly to `navigate(...)` and `<Link to={backUrl}>` (open-redirect / unsafe `javascript:`/`//evil.example` link target risk). Same unvalidated `?back=` in `CreatorPage.tsx:62,356`. |
| AUTH-2 | **P1** | `src/lib/auth.ts:107-138,151-165,216-221` | **Signup `displayName` race:** `createUserWithEmailAndPassword` fires `onAuthStateChanged` before `updateProfile` runs. Second `syncWithBackend(user, true)` overwrites `activeSyncPromise`; if first response arrives last, user name reverts to email prefix, and `finally` clears the newer promise reference. |
| AUTH-3 | **P1** | `src/lib/auth.ts:126,283-290` | **Logout resurrection & account-switch stale sync:** `syncWithBackend` emits `res.user` without checking `auth.currentUser?.uid === fbUser.uid` or an auth epoch token. An in-flight sync finishing after `signOut()` resurrects a signed-out user! |
| AUTH-4 | **P1** | `src/lib/auth.ts:224,249,266` | **Error-path session clobber:** `registerWithEmail`, `loginWithEmail`, and `loginWithGoogle` unconditionally emit `user: null` on error (including `auth/popup-closed-by-user`), wiping an active session. |
| AUTH-5 | **P1** | `auth.ts:283-290`, `MohitAccountPage.tsx:41`, `MohitNavbar.tsx:31` | **Cross-account `localStorage` leakage:** `ptrexx_card_history_v1` and `mohit_notifications_v1` are never cleared on logout or scoped by `user.id`. |
| AUTH-6 | **P2** | `src/lib/api.ts:22-29,71-90` | `getFreshIdToken()` checks `auth?.currentUser` synchronously without awaiting `auth.authStateReady()` (cold-boot `missing_token`); non-JSON HTTP `200` returns `{}` silently; no request timeout/`AbortController`; case-sensitive `Content-Type` check (`:47`); `syncWithBackend` bypasses automatic 401 retry. |
| AUTH-7 | **P2** | `src/lib/auth.ts:158` | Skipping re-sync when `firebase_uid` matches leaves server-side `role`/`is_pro` changes stale until full reload. Also `AppUser.is_pro` (`users.is_pro`) conflicts with `useEntitlements().is_pro` (computed from `purchases`/`template_entitlements`/`subscriptions`). |
| AUTH-8 | **P2** | `src/lib/auth.ts:254-269`, `MohitAuthModal.tsx:25,35,60,77,79,91,201,227` | `loginWithGoogle` inherits prior email login's `setPersistence`; Remember Me shown on `signup` where ignored; `minLength=6` on `signin`; stale modal state on reopen; uncleaned `setTimeout`s; `Lead` event fires on returning Google sign-ins; backdrop closes while `loading`; missing `role="dialog"`, Escape, focus trap, `autoComplete`, `aria-pressed`. |
| AUTH-9 | **P2** | `MohitCreatePage.tsx:228-250` | Unauth gate renders without checking `authLoading`, briefly flashing `"Sign in to personalise"` on direct reload. |

---

## 2. Account, Purchases & Analytics Audit

### `MohitAccountPage.tsx` (462 lines)
| Area | Displayed State vs Backend Reality | Defect / Severity |
|---|---|---|
| Profile Name Edit (`:82-95`) | Updates MySQL `users.name` via `update_name`, ignores errors, **never calls Firebase `updateProfile`**. Next authenticated API call triggers `syncFirebaseUserToDb()` (`auth.php:233`), overwriting `users.name` back to JWT `$claims->name`! | **P1 — silently reverts on reload** |
| Profile Badges (`:171-176`) | Hardcodes `· Since Dec 2026` and `G Google Verified` even for email/password users or other signup dates | **P2 — misleading metadata** |
| Summary Fetch (`:53,55-80`) | Called **twice** on mount (`useEntitlements()` + local `useEffect`); re-fetched on every auth `emit()` with truthy user (`payment.ts:222-228`). Zero loading or error states (`catch {}` swallows errors, leaving stale `localStorage` cards visible!) | **P2 — over-fetch & missing states** |
| Gifts List (`:261-331`) | Missing per-card **Edit** and **Delete** buttons (even though `card.php:323,367` implements both and `PrivacyPolicyPage:179` promises deletion!); `LIVE` duplicates `history.length`; `SESSIONS` actually sums `visits`; misleading `"Extend"` banner (`:291-296`) contradicts permanent ownership; Copy ignores clipboard failure; crashes on missing `payload.k` | **P2** |
| Orders / Payment History (`:334-389`) | Only checks `status === 'paid'` (green) vs everything else (amber) — `failed`, `refunded`, `cancelled`, `created` look identical! Ignores `template_slug`, `coupon_code`, `discount_paise`, `paid_at` returned by `account.php:38`. `.toFixed(0)` truncates paise (`₹21.25` → `₹21`) | **P2** |
| Template Ownership & Subscription (`:178-218`) | Owned templates print as raw comma-separated slugs (no links/titles/dates); subscription card has no Cancel button (`payments.php:1336` has no route in `account.php`); no upgrade CTA | **P2** |
| Wishlist / Refer & Earn (`:391-412`) | Wishlist is static placeholder; Refer & Earn hardcodes `LOVE20` with no per-user tracking or copy feedback | **P3** |
| Settings (`:414-438`) | `Delete All Local Gifts` lacks confirm dialog and leaves server gifts intact; `logout()` not awaited and doesn't clear local cards/notifications or redirect | **P2** |

### `MohitAnalyticsPage.tsx` (247 lines)
- **P1 — Wrong-card data leak (`:33-41, 148-170`):** `list.find(x => x.id === id) ?? list[0] ?? null` displays an **unrelated card** when `id` isn't in `localStorage` — even when the API returns `401`, `403`, or `404`!
- **P2:** Hardcoded `'13 Dec 2026'`, `🎂`, and `"Synced with database"` even on error; `Open live site` hidden on other devices despite `dbStats.id` + `dbStats.template_key` being available; misleading `Renew →` button (`/pricing`); `Last Opened` omits date; raw `event_type` strings (`visit`/`open`/`response`); `"No views yet"` shown on `401`/`403` errors.

---

## 3. Checkout (`ProUpgradeModal.tsx` + `payment.ts`)

| Severity | Location | Finding |
|---|---|---|
| **P0** | `ProUpgradeModal.tsx:145-286` (and `AdminPage.tsx:393`) | **16 undefined/orphaned CSS classes** (`modal-body`, `btn-primary`, `btn-soft`, `pro-plan-*`, `pro-perks-list`, `pro-form-row`, `pro-coupon-*`, `pro-error-msg`, `pro-pay-btn`, `pro-trust-line`, `pro-receipt-*`); legacy CSS rules in `src/index.css:2649-2770` are unused! Modal renders largely unstyled. |
| **P0** | `ProUpgradeModal.tsx:198-216`, `LegalPages.tsx:99-133` | **Missing subscription checkout UI** — `payment.ts` and backend support `purchaseType: 'subscription'`, but zero buttons exist in the UI. |
| **P1** | `ProUpgradeModal.tsx:38-55,115-120`, `MohitCreatePage.tsx:695-699` | **Stale receipt on reopen** (`!open` returns `null` without resetting state); **receipt destroyed immediately** inside `MohitCreatePage` `onUnlocked` callback; **un-clearable `Name`/`Email` inputs** (`useEffect` snaps profile values back when deleting last char); backdrop closes during `loading`. |
| **P1** | `payment.ts:19-95`, `ProUpgradeModal.tsx:59,198-216` | **Hardcoded plan prices** (`PRO_PLANS` ₹49/₹149/₹299 & `SUBSCRIPTION_PLANS` ₹99/₹249/₹599) never synced with `/api/templates.php` or `public_settings`. |
| **P2** | `ProUpgradeModal.tsx:63-94,255-266` | Coupon preview rounds whole rupees vs backend paise (₹25 @ 15% off → ₹21 vs ₹21.25), ignores `min_order_inr` (omitted by `validate_coupon`), generic `"Invalid coupon code"` hides `expired_coupon`/`coupon_exhausted`, no remove button, no loading state, no Enter submit, persists across plan switch. |
| **P2** | `payment.ts:266-283,308-319,362,366-448` | No Razorpay script timeout (hang permanently locks `checkoutInFlight`), no failed `<script>` cleanup, no `rzp.on('payment.failed', ...)` listener, analytics falls back to `4900` paise if `amount` missing. |

---

## 4. Admin Frontend Audit (`AdminPage.tsx`, 967 lines)

### Authorization Boundary
- **Frontend gate:** Displays clean `"Sign in with Firebase Admin →"` screen when signed out; requires live `Promise.all` against `/api/admin.php?action=stats`, `/api/users.php?action=list`, `/api/reviews.php?action=all` (all enforced server-side by `requireAdminUser()` reading MySQL `role='admin'`). **No client-side role bypass.**
- **Defense note:** Both footers link publicly to `/admin` (UX exposure, not auth bypass); `/admin` lacks `<meta name="robots" content="noindex, nofollow">`.

### Tab-by-Tab Status Matrix

| Tab | Implemented | Working? | Broken / Missing / Placeholder |
|---|---|---|---|
| `overview` (`:437-525`) | KPIs (`total_cards`, `paid_orders`, `revenue_inr`), recent 25 orders & 25 cards, refresh, open, delete card | **PARTIAL** | `total_orders`, `created_at`, `mtime`, `order_type`, `template_slug`, `coupon_code`, `discount_paise` hidden; `.toFixed(0)` truncates paise; only `paid` badge colored green; no search/filter/pagination; delete lacks confirm/error UI |
| `users` (`:528-588`) | Up to 200 users, badges, Grant/Revoke Pro, email/WA reminders, delete user | **PARTIAL / BROKEN** | **`Grant Pro` / `Revoke Pro` flips unused `users.is_pro`**, NOT real entitlements! Delete button shown on admin's own row; no confirm/error UI; `auth_provider`/`created_at`/`last_login` hidden; WA opens empty `wa.me/` without digits |
| `reviews` (`:591-624`) | Up to 100 reviews, pending count, Approve/Reject/Delete | **PARTIAL** | `pending`/`rejected` share style; no revert-to-pending; silent `catch {}`; no confirm/filter/pagination |
| `controls` (`:627-760`) | Announcement, 3 legacy prices, support email, maintenance toggle, legacy coupons | **PARTIAL / BROKEN** | **Removing a coupon (`×`, `:731-738`) NEVER calls `delete_coupon` — removed coupons remain active in MySQL!** `Number(v) \|\| 49` snaps cleared inputs; `0 → 10` silent coupon coercion; maintenance/announcement ignored by `/mohit/*`; no `allow_coupon_subscription_stacking` toggle |
| `tracking` (`:763-807`) | `meta_pixel_id`, `ga4_id`, `clarity_id` | **WORKING** | Shares `saveToast` with Controls; no button disabled guard; `analytics.ts` lacks client-side regex guard; `trackEvent` doesn't dispatch to Clarity |
| `email` (`:810-891`) | Preset templates, SMTP form, 10 of 30 `email_logs` | **PARTIAL** | Hardcoded `LOVE20` in follow-up preset; no empty state for `email_logs`; `created_at` hidden; `failed`/`queued` share gray badge |
| `tools` (`:894-959`) | Static checklist, 10 `audit_logs`, 10 `feedbacks`, Card Link Inspector | **PARTIAL** | Missing empty states; `audit_logs` omits `admin_user_id`, time-of-day, `details_json`; `feedbacks` omits `created_at`; Card Inspector shows no error on invalid link |

### Missing Module 1 Admin Screens (Backend Already Implemented in `public/api/admin.php`!)
| Entity | Backend Support | UI Status |
|---|---|---|
| `templates` | `stats.templates` (`:210`), `action=save_template` (`:297`) | **NOT IMPLEMENTED** (cannot edit prices, `is_pro`, `is_active`, `sort_order`) |
| `subscription_plans` | `stats.subscription_plans` (`:211`), `action=save_subscription_plan` (`:324`) | **NOT IMPLEMENTED** (cannot configure **`monthly_discount_cap_inr`**!) |
| `payment_reconciliations` | `stats.reconciliations` (`:212`), `action=retry_reconciliation` (`:366`) | **NOT IMPLEMENTED** (cannot inspect/retry conflict refunds!) |
| MySQL `coupons` table | `stats.coupons` (`:213`), `action=delete_coupon` (`:380`) | **PARTIAL / BROKEN** (legacy `site_settings.coupons` only; missing `min_order_inr`, `max_uses`, `used_count`, `expires_at`, `is_active`, and deletion!) |
| `admin_audit_logs` | `stats.audit_logs` (`:216`) | **PARTIAL** (10-row truncated view, no actor/details/time/filtering) |

---

## 5. Frontend Security Summary

- **Zero** occurrences of `dangerouslySetInnerHTML`, `innerHTML`, `outerHTML`, `document.write`, `eval(`, `new Function`, or `javascript:` URLs in `src/`.
- **All 2 `window.open`** calls and **all 7 `<a target="_blank">`** links set `rel="noopener noreferrer"`.
- **Concrete frontend security / defense-in-depth findings:**
  1. **P0:** Unvalidated `next`/`back` redirect/link params in `MohitAuthPage.tsx` (+ `?back=` in `CreatorPage.tsx:62,356`).
  2. **P0 (defense-in-depth):** Unescaped `meta_pixel_id` / `ga4_id` / `clarity_id` interpolation into inline `<script>.textContent` in `src/utils/analytics.ts:23,43,57` (mitigated today by server regex stripping on write in `admin.php:253-255`, vulnerable if DB/proxy tampered).
  3. **P1:** Silent `#m=` auth/paywall bypass + plaintext `pc` passcode & creator email `ue` leaked in `#m=` hash URLs (`codec.ts`, `CreatorPage.tsx`, `MohitCreatePage.tsx:101`).
  4. **P1:** Unsanitized `payload.pal` CSS custom property injection (`RecipientPage.tsx:174-181`, `codec.ts`, `card.php:53-55`).
  5. **P1:** Unconditional third-party tracking (`initTracking()`) on private `noindex` recipient cards without consent/DNT/GPC.
  6. **P1:** Cross-account `localStorage` leaks (`ptrexx_card_history_v1`, `mohit_notifications_v1`, `MohitAnalyticsPage` `list[0]` fallback).
  7. **P2:** CSP in `public/.htaccess:25` permits `'unsafe-inline'` for `script-src` and `style-src` (no nonce/hash).
