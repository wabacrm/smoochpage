# SmoochPage Domain Migration: Integration Dependencies

The new storefront is not moving to a new origin. It moves from the path `/mohit/` to `/` on the **same origin** (`https://smoochpage.store`). Most third-party integrations depend on the origin, not the path, so most need **no change**. Each item below is marked:

- **NO CHANGE**: verified in code to be path-independent
- **CODE CHANGE**: repository change needed in the execution phase
- **VERIFY**: external dashboard setting, not inspectable from here (read-only check needed)

No values from Firebase, Razorpay, SMTP or DB configuration are recorded here.

---

## 1. Firebase Authentication

| Item | Current implementation | Impact |
|---|---|---|
| Frontend config | `src/lib/firebase.ts` reads `VITE_FIREBASE_API_KEY`, `_AUTH_DOMAIN`, `_PROJECT_ID`, `_APP_ID` at build time (GitHub secrets) | NO CHANGE |
| Sign-in methods | `signInWithEmailAndPassword`, `signInWithPopup(GoogleAuthProvider)` (`src/lib/auth.ts`) | NO CHANGE. Popup flow uses `authDomain` and needs the **page origin** in Authorized Domains, not a path |
| Authorized domains | Must include `smoochpage.store` (and `www.` if used) | VERIFY only (already working in production). Do not edit |
| Redirect / callback URLs | No `signInWithRedirect`, no email-link sign-in, no `actionCodeSettings` / `continueUrl` | NO CHANGE |
| Password reset | `sendPasswordResetEmail(auth, email)` with no continue URL, so Firebase's hosted action page is used | NO CHANGE. Optional VERIFY: if a custom action URL is set in the Firebase console template, confirm it is not a `/mohit/...` path |
| Server token verification | `lib/auth.php`: Google JWKS, `iss = https://securetoken.google.com/{project}`, `aud = project`; no origin check | NO CHANGE |
| CSP | `frame-src https://smoochpage.firebaseapp.com https://accounts.google.com`; `connect-src identitytoolkit/securetoken/googleapis` | NO CHANGE |
| App-level post-auth navigation | `MohitAuthPage` defaults `next=/mohit/templates`, `back=/mohit`; classic pages send users to `/mohit/auth?...` | CODE CHANGE: root paths, plus legacy `next` normalisation |

## 2. Razorpay

| Item | Current implementation | Impact |
|---|---|---|
| Checkout | `checkout.js` modal with a JS `handler` (`src/utils/payment.ts`). No `callback_url` or `redirect: true` | NO CHANGE (no return URL exists) |
| Order creation | `POST /api/razorpay-order.php` (server computes the price; Firebase-authenticated) | NO CHANGE while `/api/` stays at the root |
| Payment verification | `POST /api/razorpay-verify.php` (HMAC of `order_id|payment_id`) | NO CHANGE |
| Webhook endpoint | `POST /api/razorpay-webhook.php`; HMAC-SHA256 of the raw body using the webhook secret; logs to `payment_webhook_logs`; idempotent fulfilment and reconciliation in `lib/payments.php` | NO CHANGE, **provided `/api/` is not moved**. VERIFY (read-only) that the dashboard webhook URL is `https://smoochpage.store/api/razorpay-webhook.php` and note which events are subscribed |
| Signature validation | Secret read from config; never from the request | NO CHANGE |
| Reconciliation | `payment_reconciliations` + `admin.php?action=retry_reconciliation` | NO CHANGE |
| Merchant website and policy URLs | Razorpay KYC usually lists the site and policy pages (`/terms`, `/privacy-policy`, `/refund-policy`, `/contact`, `/pricing`) | VERIFY. These pages stay at the same root URLs in the recommended plan, so no dashboard change is expected. Do not move them under `/old/` |
| CSP | `checkout.razorpay.com`, `api.razorpay.com`, `lumberjack.razorpay.com` | NO CHANGE |

## 3. SMTP and email

| Item | Current implementation | Impact |
|---|---|---|
| Transport | PHPMailer, SMTP host, port, user and password from config | NO CHANGE |
| Sender | SMTP user if it is a valid email, else `support@smoochpage.store` | NO CHANGE |
| Links in templates (`lib/mailer.php`) | `https://smoochpage.store/mohit/templates`, `https://smoochpage.store/mohit/account`, `https://smoochpage.store` | CODE CHANGE to `/templates` and `/account`. Previously sent emails keep working through the permanent 301 redirects |
| Card email (`admin.php?action=send_card_email`) | Validates `card_url` host against `smoochpage.store` / `www.` (path-agnostic) | NO CHANGE |
| Reset and verification emails | Sent by Firebase, not SMTP | See §1 |

## 4. Frontend configuration

| Item | Current | Required change |
|---|---|---|
| Vite `base` | default `/` | **NO CHANGE** in the recommended approach (one bundle at the root). Approach A would need a second build with `base: '/old/'` |
| React Router `basename` | none | NO CHANGE |
| Route table (`src/App.tsx`) | storefront under `/mohit/*`, classic at `/` | CODE CHANGE: storefront at root, classic at `/old`, `/mohit/*` redirect route |
| Internal links | 96 `/mohit` occurrences in 20 files (on the Wave 3 branch) across `src/mohit/**`, `CreatorPage`, `RecipientPage`, `LegalPages`, `AdminPage`, `ProUpgradeModal`, `utils/url.ts`, `utils/analytics.ts` | CODE CHANGE. Recommend a single `routes.ts` constant module so this cannot drift again |
| API base URL | hard-coded absolute `/api/...` | NO CHANGE |
| Asset paths | absolute `/assets/...` | NO CHANGE |
| Analytics gating (`utils/analytics.ts`) | allow/deny lists by `/mohit/...` path | CODE CHANGE, **privacy-critical** (tracking must stay off `/account`, `/analytics/*`, `/create/*`, recipient routes) |
| Canonical URLs | none present (`index.html` has no `<link rel=canonical>`) | Optional: add a canonical per route |
| Open Graph / Twitter tags | none present | Optional improvement. Not required for the migration |
| Title and description | static in `index.html` (classic copy: "Interactive Couple Cards & Mini-Games") | Optional copy update for the new home page |
| `robots.txt` | root and `/mohit/...` rules | CODE CHANGE (ROUTE-AND-URL-MAPPING.md C-13) |
| `sitemap.xml` | 7 root URLs | CODE CHANGE: add `/templates` and product URLs |
| Share and referral URLs | `MohitAccountPage` copies `https://smoochpage.store/mohit`; product share uses `location.href` | CODE CHANGE for the copy text; `location.href` follows automatically |
| CSP (`public/.htaccess`) | path-agnostic | NO CHANGE |
| Service worker / PWA | none | NO CHANGE |

## 5. API dependencies

| Item | Impact |
|---|---|
| CORS allow-list (`lib/config.php` default or `allowed_origins` in the config file) | Origin-based. NO CHANGE |
| PHP includes | All `__DIR__`-relative. NO CHANGE if `api/` stays in place |
| Config file discovery | `dirname(api, 2|3)/smoochpage-config.php`. NO CHANGE if `api/` stays in place. **Breaks if `api/` moves into a subdirectory** (Approach B) |
| Rate limiting, JWKS cache | Path-independent |
| Health check | `/api/health.php`, used for post-deploy checks |

## 6. Other third parties

| Service | Dependency | Impact |
|---|---|---|
| Google Analytics 4, Meta Pixel, Microsoft Clarity | IDs in `site_settings`, loaded by `utils/analytics.ts` | Path gating change (above). VERIFY any funnel or goal definitions in those dashboards that reference `/mohit/...` URLs; update them after cut-over |
| Google Fonts | CSS link | NO CHANGE |
| Hostinger CDN (`hcdn`) | Caches static files; `index.html` sent with `no-cache` | Purge the CDN cache after deploy (hPanel), especially for `robots.txt`, `sitemap.xml` and `.htaccess`-driven redirects |
| Search engines | `/mohit/*` URLs may be indexed | 301s transfer them; resubmit the sitemap in Search Console after cut-over (VERIFY access) |

---

## 7. Change list for the execution phase

1. `src/App.tsx`: route swap, `/old`, `/mohit/*` redirect route, reserved-path ordering.
2. New `src/routes.ts` (or equivalent): one source for every internal path; replace the `/mohit/...` literals.
3. `src/utils/url.ts`: default fallback `/`; normalise legacy `/mohit/...` `next` and `back` values.
4. `src/utils/analytics.ts`: root-path allow/deny lists and a test.
5. `src/pages/CreatorPage.tsx`, `RecipientPage.tsx`, `LegalPages.tsx`, `AdminPage.tsx`, `components/ProUpgradeModal.tsx`: links to `/account`, `/auth`, `/templates`; classic back links to `/old/`.
6. `src/mohit/**`: all links to root paths; referral copy URL.
7. `public/api/lib/mailer.php`: email links.
8. `public/api/admin.php` (`save_template`): reserved-key guard.
9. `public/.htaccess`: `/mohit` 301 rules (before the SPA fallback); deny `.ftp-deploy-sync-state.json`; optional `Options -Indexes`.
10. `public/robots.txt`, `public/sitemap.xml`.
11. Tests: route table, redirect mapping, analytics gating, `safeInternalPath` legacy normalisation, reserved keys.

External dashboards: **no changes required** in Firebase, Razorpay or SMTP for the recommended approach. Read-only verification only.
