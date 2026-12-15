# SmoochPage Domain Migration: Route and URL Mapping

Source of truth: `src/App.tsx` on `origin/main` and on the Wave 3 branch (identical route tables), `public/.htaccess`, `public/api/**`. Production behaviour checked with anonymous HTTPS requests on 2026-12-15.

Background (see ARCHITECTURE-DISCOVERY.md §1): there is one SPA. "Original" means the classic studio routes; "New" means the `/mohit/*` storefront routes. Recipient, legal, admin and API routes are shared.

---

## 1. Current route inventory

### 1.1 Frontend routes (React Router, one `BrowserRouter`, no basename)

| # | Current path | Component | Owner | Auth | Indexed (robots) |
|---|---|---|---|---|---|
| 1 | `/` | `CreatorPage` | Classic | Optional | Allow |
| 2 | `/about` | `AboutPage` | Shared | — | Allow |
| 3 | `/pricing` | `PricingPage` | Shared | — | Allow |
| 4 | `/privacy-policy` | `PrivacyPolicyPage` | Shared | — | Allow |
| 5 | `/terms` | `TermsPage` | Shared | — | Allow |
| 6 | `/refund-policy` | `RefundPolicyPage` | Shared | — | Allow |
| 7 | `/contact` | `ContactPage` | Shared | — | Allow |
| 8 | `/admin` | `AdminPage` | Shared | Admin (server-enforced) | Disallow |
| 9 | `/mohit` | `MohitHomePage` | New | — | not listed |
| 10 | `/mohit/templates` (`?category=`) | `MohitTemplatesPage` | New | — | not listed |
| 11 | `/mohit/templates/:slug` | `MohitProductPage` | New | — | not listed |
| 12 | `/mohit/demo/:slug` | `MohitDemoPage` | New | — | not listed |
| 13 | `/mohit/create/:slug` | `MohitCreatePage` | New | Required for publish | Disallow |
| 14 | `/mohit/auth` (`?next=&back=`) | `MohitAuthPage mode=auth` | New (used by Classic too) | — | not listed |
| 15 | `/mohit/start` (`?next=&back=`) | `MohitAuthPage mode=start` | New | — | not listed |
| 16 | `/mohit/account` | `MohitAccountPage` | New (linked from Classic) | Required | Disallow |
| 17 | `/mohit/analytics/:id` | `MohitAnalyticsPage` | New | Required, owner-scoped | Disallow |
| 18 | `/sorry/*`, `/miss/*`, `/thanks/*`, `/bday/*`, `/love/*`, `/cheer/*`, `/loveos/*`, `/bestie/*`, `/membook/*`, `/diwali/*`, `/dinner/*` | `RecipientPage forcedTemplate` | **Shared recipient links** | Passcode if locked | Disallow |
| 19 | `/:templateParam/*` | `RecipientPage` (invalid key shows an error state) | Shared catch-all | — | — |
| 20 | `*` | `<Navigate to="/">` | — | — | — |

Recipient URL formats produced today (`src/utils/codec.ts`, `MohitAccountPage`, `MohitAnalyticsPage`):

- Server-stored card: `https://smoochpage.store/{templateKey}/#c={cardId}` (card id 5–16 lowercase alphanumerics)
- Inline/legacy card: `https://smoochpage.store/{templateKey}/#m={lz-string payload}`

Both formats use **root-level** paths and the URL **fragment**. Both experiences generate the same format. They are permanent customer links and must keep working byte-for-byte.

### 1.2 PHP API (shared by both experiences)

| Endpoint | Methods / `action` | Auth |
|---|---|---|
| `/api/health.php` | GET | public |
| `/api/templates.php` | GET | public |
| `/api/card.php` | GET `?id=`; POST `action=unlock`; POST create; PUT update; DELETE | mixed (create/update/delete require Firebase) |
| `/api/account.php` | `summary`, `update_name`, `analytics`, `record_visit`, `feedback` | Firebase (except visit/feedback) |
| `/api/auth-sync.php` | POST | Firebase |
| `/api/users.php` | `list`, `toggle_pro`, `delete` | Admin |
| `/api/reviews.php` | `list`, `submit` (public); `all`, `moderate` (admin) | mixed |
| `/api/admin.php` | `public_settings`, `validate_coupon` (public); `send_card_email` (Firebase); `stats`, `save_settings`, `save_template`, `save_subscription_plan`, `retry_reconciliation`, `delete_card`, `delete_coupon`, `send_email` (admin) | mixed |
| `/api/razorpay-order.php` | POST | Firebase |
| `/api/razorpay-verify.php` | POST | Firebase |
| `/api/razorpay-webhook.php` | POST (Razorpay → server) | HMAC signature |

All frontend calls use **absolute, root-relative** paths (`/api/...`). There is no API base-URL variable.

### 1.3 Static and server paths

| Path | Purpose |
|---|---|
| `/assets/*` | Vite hashed JS/CSS (absolute `/assets/` references in `index.html`) |
| `/favicon.svg`, `/icons.svg`, `/robots.txt`, `/sitemap.xml` | root static files |
| `/api/cards/`, `/api/orders/`, `/api/logs/` | legacy JSON stores and logs; HTTP-denied; excluded from deploy |
| `/uploads/` | **Does not exist.** Photos are stored as base64 data URLs inside `cards.payload_json` (see DATABASE-AND-STORAGE-MAPPING.md) |

### 1.4 Hard-coded absolute URLs outside the router

| Location | URL |
|---|---|
| `public/api/lib/mailer.php` | `https://smoochpage.store/mohit/templates`, `https://smoochpage.store/mohit/account`, `https://smoochpage.store` |
| `src/mohit/pages/MohitAccountPage.tsx:473` | copies `https://smoochpage.store/mohit` to the clipboard (referral/share) |
| `src/utils/url.ts:21` | `safeInternalPath()` default fallback `/mohit` |
| `src/mohit/pages/MohitAuthPage.tsx:12-13` | defaults `next=/mohit/templates`, `back=/mohit` |
| `src/utils/analytics.ts:17-36` | tracking allow/deny lists keyed on `/mohit/...` paths |
| `public/robots.txt`, `public/sitemap.xml` | root paths and `/mohit/...` disallows |
| `public/api/admin.php:isAllowedCardUrl` | host allow-list `smoochpage.store`, `www.smoochpage.store` (host only, path-agnostic) |
| `public/api/lib/config.php` | CORS allow-list by origin (path-agnostic) |

---

## 2. "Original application" routes, assets and forms

Everything the classic studio uses:

- **Routes:** `/` (studio), plus shared `/about`, `/pricing`, `/privacy-policy`, `/terms`, `/refund-policy`, `/contact`, `/admin`, and recipient routes.
- **Assets:** the same hashed `/assets/*` bundle (code-split chunk `CreatorPage-*.js`). No separate CSS or image tree; `src/index.css` is in the main bundle.
- **API calls:** `/api/card.php` (create, fetch, unlock), `/api/admin.php?action=validate_coupon`, `/api/razorpay-order.php`, `/api/razorpay-verify.php`, `/api/account.php?action=summary` (via `utils/payment.ts`).
- **Form actions:** none in HTML. All submissions are `fetch` calls. The contact page uses `mailto:`.
- **Redirects and internal links out of the classic studio:** `/mohit/account`, `/mohit/auth?next=…&back=…`, `/mohit/templates` (from pricing), `/` (back links).
- **Server-side redirects:** only HTTP→HTTPS in `.htaccess`.

No other "original application" routes, PHP pages or asset trees were found locally or in the deployed managed-file inventory. A pre-repository legacy site in `public_html` is **unverified** (ARCHITECTURE-DISCOVERY.md §6).

---

## 3. Target URL mapping (recommended architecture, see TARGET-ARCHITECTURE.md)

### 3.1 New storefront moves to the root

| Current | Target | Transition rule |
|---|---|---|
| `/mohit` | `/` | 301 `/mohit` → `/` |
| `/mohit/templates[?q]` | `/templates[?q]` | 301, query string kept |
| `/mohit/templates/:slug` | `/templates/:slug` | 301 |
| `/mohit/demo/:slug` | `/demo/:slug` | 301 |
| `/mohit/create/:slug` | `/create/:slug` | 301 |
| `/mohit/auth[?next&back]` | `/auth[?next&back]` | 301; the app must also rewrite legacy `next=/mohit/...` values to the root form |
| `/mohit/start[?next&back]` | `/start[...]` | 301, same `next` handling |
| `/mohit/account` | `/account` | 301 |
| `/mohit/analytics/:id` | `/analytics/:id` | 301 |
| `/mohit/<anything else>` | `/<anything else>` | 301 (generic) |

Keep these redirects **permanently**: they are in already-sent emails, WhatsApp shares (`MohitProductPage` shares `window.location.href`), clipboard copies and bookmarks.

### 3.2 Classic studio moves to `/old/`

| Current | Target | Rule |
|---|---|---|
| `/` (classic `CreatorPage`) | `/old/` (and `/old`) | New route. **No redirect from `/`**, because `/` becomes the storefront. |
| `/old/*` (other) | `/old/` | client-side `Navigate` |
| Classic links to `/mohit/account`, `/mohit/auth` | `/account`, `/auth?…&back=/old/` | code change |

### 3.3 Unchanged (must not move)

| Path | Reason |
|---|---|
| `/{templateKey}/#c=…`, `/{templateKey}/#m=…` | permanent recipient links, shared by both experiences |
| `/api/*` | Razorpay webhook URL, Razorpay verify flow, CORS and every client call; moving it breaks payments |
| `/about`, `/pricing`, `/privacy-policy`, `/terms`, `/refund-policy`, `/contact` | shared business and legal pages; likely registered with Razorpay for merchant website verification (unverified) |
| `/admin` | one admin for the whole site and its data |
| `/assets/*`, `/favicon.svg`, `/icons.svg`, `/robots.txt`, `/sitemap.xml` | single bundle |

---

## 4. Conflicts and how each is resolved

| # | Conflict | Detail | Resolution |
|---|---|---|---|
| C-1 | `/` is claimed by both | `CreatorPage` today, storefront in the target | Swap in `App.tsx`; classic studio moves to `/old` |
| C-2 | Root catch-all `/:templateParam/*` | Any unknown first segment renders `RecipientPage`. New root segments (`templates`, `demo`, `create`, `auth`, `start`, `account`, `analytics`, `old`) must be declared as explicit routes; React Router ranks static segments above dynamic ones, so explicit routes win | Declare all routes explicitly; add a reserved-word list |
| C-3 | Template keys vs new root segments | Current keys: `sorry, miss, thanks, bday, love, cheer, loveos, bestie, membook, diwali, dinner`. **No collision today.** But `admin.php?action=save_template` lets an admin create a template with any key; a key such as `account`, `templates`, `old` or `api` would collide | Add a server-side reserved-key guard (`templates, demo, create, auth, start, account, analytics, old, mohit, admin, api, assets, about, pricing, privacy-policy, terms, refund-policy, contact`). Read-only check of `templates.template_key` in production before release |
| C-4 | `/old/` today | Renders `RecipientPage` with an invalid key; nobody depends on it | Explicit `/old` route; no data impact |
| C-5 | `/api/` | Single shared backend; a second copy under `/old/api/` would double-write the same DB with different code (see TARGET-ARCHITECTURE.md) | Keep one `/api/` at the root; the classic studio keeps calling `/api/...` |
| C-6 | `/assets/` | One bundle today. A separate classic build (Approach A) would need `base: '/old/'` so its assets live under `/old/assets/` and never overwrite root assets | Not needed in the recommended approach |
| C-7 | `/uploads/` | Not used; no conflict | — |
| C-8 | `/admin/` | Shared | Stays at root; optional `/old/admin` → `/admin` redirect |
| C-9 | `/mohit/` | Becomes a legacy prefix | 301 rules in `.htaccess` plus a client-side fallback route, so redirects still work if `.htaccess` is not applied |
| C-10 | History fallback | Root `.htaccess` rewrites every non-file to `/index.html`, which covers `/old/*` and root routes. An `old/` **directory** must not exist in the recommended approach, or Apache would serve it directly | Do not create a physical `old/` folder (unless Approach A is chosen) |
| C-11 | Auth `next`/`back` values | Values like `next=/mohit/create/x` persist in emails and open tabs | Map `^/mohit(/|$)` → root form inside `safeInternalPath` |
| C-12 | Analytics gating | `utils/analytics.ts` blocks tracking on `/mohit/account`, `/mohit/analytics`, `/mohit/create`. After the move these become `/account`, `/analytics`, `/create`; **without an update, tracking scripts would load on private pages** | Update both allow and deny lists in the same release (privacy-critical) |
| C-13 | robots.txt | Disallows `/mohit/account` etc. | Replace with `/account`, `/analytics`, `/create`, `/auth`, `/start`; keep recipient disallows; disallow `/old/` from indexing if desired |
| C-14 | Sitemap | Lists classic root and legal pages only | Add `/templates` and product pages; remove nothing that still resolves |
| C-15 | PHP include paths | All includes use `__DIR__` | Unaffected as long as `/api/` does not move |
| C-16 | Config lookup | `lib/config.php` looks for `dirname(api,2)` and `dirname(api,3)` `/smoochpage-config.php` | Unaffected as long as `/api/` does not move; any approach that moves `api/` deeper changes these paths |

---

## 5. Redirect requirements (summary)

1. Server (root `.htaccess`, before the SPA fallback):
   - `^mohit/?$` → `/` [R=301,L]
   - `^mohit/(.*)$` → `/$1` [R=301,L,QSA]
2. Client (`App.tsx`): `/mohit/*` route that rewrites to the root path and keeps search and hash. This is a fallback for CDN-cached or `.htaccess`-bypassing cases.
3. No redirect for recipient links (they do not move).
4. No redirect from `/` to `/old/`. Optionally show a small "Looking for the classic studio?" link on the new home page.
5. Optional: `/old/admin` → `/admin`.
