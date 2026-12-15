# SmoochPage Domain Migration: Target Architecture

## 1. Requirements

- `https://smoochpage.store/` serves the new storefront (today's `/mohit` experience) with all its current behaviour.
- `https://smoochpage.store/old/` serves the original classic studio (today's `/`), with its templates and functionality.
- Nothing is deleted. Existing accounts, cards, recipient links, purchases, entitlements, payments and photos keep working.
- Existing `/mohit/...` links (emails, shares, bookmarks) keep working.

## 2. Constraints from discovery

1. Both experiences are **one SPA, one bundle, one `/api/`, one database** (ARCHITECTURE-DISCOVERY.md §1).
2. The classic studio already depends on storefront pages (`/mohit/auth`, `/mohit/account`).
3. Recipient links for both are root-level `/{templateKey}/#c=…` and are rendered by one shared `RecipientPage`.
4. The Razorpay webhook, CORS, config discovery and PHP includes are all tied to `api/` staying at `<docroot>/api/`.
5. Deployment is an FTP sync of `dist/` to the document root on every push to `main`, with sync-state deletion of previously managed files.
6. Hostinger shared hosting: `.htaccess` with mod_rewrite, mod_headers and mod_deflate is confirmed working. `mod_proxy` / `[P]` reverse proxying is **unverified** and is generally not offered on shared plans; do not rely on it.

---

## 3. Approaches evaluated

### Approach A: physical directory separation with app-specific rewrite rules

Build the classic studio as a **second Vite build** (`base: '/old/'`, router `basename="/old"`, only the classic routes) and deploy it to `<docroot>/old/` with its own `old/.htaccess` SPA fallback. The root keeps the storefront build.

Variant A-1 (shared backend): `/old/` calls the root `/api/`.
Variant A-2 (separate backend): `/old/api/` holds a frozen copy of the PHP backend.

### Approach B: separate internal deployment directories with Apache routing

Deploy each build into an internal directory, e.g. `<docroot>/apps/store/` and `<docroot>/apps/classic/`, and use root `.htaccess` internal rewrites (or `[P]` proxy) so `/` maps to `apps/store/` and `/old/` maps to `apps/classic/`.

### Approach C: single build, route-level separation (recommended)

Keep the single bundle and the single root deployment. Change the **route table**: storefront routes at the root, `CreatorPage` at `/old`, and `/mohit/*` permanently 301-redirected to the root equivalents. `/api/`, recipient routes, legal pages and `/admin` stay where they are.

### Comparison

| Criterion | A-1 (separate classic build, shared API) | A-2 (separate classic build + own API) | B (internal dirs + rewrite/proxy) | **C (route-level)** |
|---|---|---|---|---|
| Compatibility with current code | Medium. Needs a second entry point and router, `base: '/old/'`, and shared-code duplication. Classic still needs auth and account pages, which live in the storefront build, so cross-build links are needed | Low. Two PHP backends against one DB | Low. SPA fallbacks, `RewriteBase`, asset paths and `api/` location all change | **High.** Same bundle, same API, same assets |
| Security | Good. One backend | **Poor.** Pre-hardening payment, coupon and entitlement code writing the live DB; second config file with secrets; second webhook surface | Medium. More rewrite surface; risk of exposing internal dirs directly at `/apps/...` | **Good.** One backend; no new directories or secret copies |
| Data integrity | Safe | **Unsafe** (R-DB-1, R-DB-3) | Safe if API unchanged | **Safe** |
| Deployment complexity | Medium. Workflow builds twice; FTP sync manages `old/**` | High | High. Workflow `server-dir`, sync state and `api/` path change; first run would orphan or delete current root files | **Low.** Same workflow, same `dist/` shape |
| PHP include behaviour | Unchanged | Duplicated | `api/` moves → `dirname(api,2|3)` config lookup changes | **Unchanged** |
| Asset paths | Separate `/old/assets/` (must not collide) | same as A-1 | Every asset URL rewritten | **Unchanged** |
| API paths | Unchanged | Two | Must be special-cased to stay at `/api/` for the webhook | **Unchanged** |
| Recipient links | Rendered by root build (classic build must not own them) | same | Rewrites must keep root-level recipient paths | **Unchanged** |
| Rollback | Delete `old/` and redeploy previous root | Hard (DB writes from two codebases) | Hard (path moves) | **Revert one merge commit; redeploy** |
| Maintainability | Two builds to keep in sync | Worst | Fragile rewrites | **One codebase, one test suite** |
| Freezes the classic UI | Yes | Yes | Yes | No. Classic code keeps receiving shared fixes (auth, payments, security), which is desirable |

### Why not B

Hostinger shared hosting cannot be assumed to proxy, and internal rewrites into subdirectories would move `api/`, which breaks the Razorpay webhook URL and the config-file lookup, or require special-casing every root-level path (`/api/`, recipient keys, legal pages, `/admin`). It adds risk and gains nothing, because there are not two independent applications to isolate.

### Why not A-2

It would run two generations of payment and entitlement code against one database. That is a data-corruption risk, not a preservation measure.

### When A-1 is the right choice

Only if the owner's intent is a **frozen snapshot** of the classic UI that must never change. Even then, it must use the root `/api/` (never its own backend) and leave recipient links to the root build. It can be added later on top of C without undoing anything.

---

## 4. Recommended architecture: Approach C

### 4.1 Directory structure (production document root, unchanged shape)

```
<docroot> (FTP root)
├── .htaccess          # + /mohit 301 rules, + deny .ftp-deploy-sync-state.json
├── index.html         # single SPA entry
├── assets/            # single hashed bundle (storefront + classic chunks)
├── favicon.svg, icons.svg, robots.txt (updated), sitemap.xml (updated)
└── api/               # unchanged location, unchanged code paths
    ├── *.php, lib/, vendor/, config.php (CI-generated) or external smoochpage-config.php
    └── cards/, orders/, logs/   # preserved, never deployed over
```

No `mohit/` and no `old/` physical directories. Both are routes.

### 4.2 URL routing

```
Apache (.htaccess, in order)
 1. HTTP → HTTPS (existing)
 2. ^mohit/?$        → /      [R=301,L]
    ^mohit/(.*)$     → /$1    [R=301,L]   (query string preserved by default)
 3. existing file or dir → serve (api/*.php, assets/*, static files)
 4. everything else  → /index.html (SPA)

React Router (App.tsx), static segments first
 /                       storefront home          (was /mohit)
 /templates[/:slug]      catalog, product         (was /mohit/templates…)
 /demo/:slug             demo                     (was /mohit/demo/:slug)
 /create/:slug           builder                  (was /mohit/create/:slug)
 /auth, /start           auth                     (was /mohit/auth, /mohit/start)
 /account                account                  (was /mohit/account)
 /analytics/:id          analytics                (was /mohit/analytics/:id)
 /old, /old/*            classic studio           (was /)
 /about … /contact       legal (unchanged)
 /admin                  admin (unchanged)
 /mohit/*                client fallback redirect to root equivalent
 /sorry/* … /dinner/*    recipient (unchanged)
 /:templateParam/*       recipient catch-all (unchanged)
 *                       → /
```

### 4.3 Separation between the two experiences

- **Code:** keep the existing folder split (`src/mohit/**` storefront, `src/pages/CreatorPage.tsx` + classic components). Optionally rename `src/mohit` → `src/store` in a later, separate refactor. Not part of the migration.
- **Bundle:** route-level code splitting already isolates each experience's chunks.
- **Styles:** `mohit.css` (scoped `.m-*` classes) and `index.css` already coexist in the same bundle today without conflict.
- **Data:** shared by design. One account, one entitlement ledger.

### 4.4 Security boundaries

- One backend and one secret store. No secrets duplicated.
- Add `.htaccess` deny for `.ftp-deploy-sync-state.json` (finding S-1).
- Keep `api/.htaccess` protections unchanged.
- Reserved-key guard in `admin.php?action=save_template` so no template can capture a root route.
- `safeInternalPath()` keeps rejecting off-site redirects; it gains `/mohit/…` → root normalisation only.
- Analytics gating moved to root paths so trackers never load on account, analytics, create or recipient pages.
- Optional (separately approved): move `api/config.php` to `smoochpage-config.php` above the web root (already supported by `lib/config.php`).

### 4.5 Deployment architecture

- Unchanged workflow `449419471`: merge to `main` → build → FTP sync of `dist/` to the root.
- The release is **one merge** containing the route change, `.htaccess` redirects, robots/sitemap and email links, so the site never sits half-migrated.
- Rollback is reverting that merge (or redeploying the previous commit). See MIGRATION-AND-ROLLBACK-PLAN.md.
- Because the workflow deploys on merge, staging verification must happen **before** the merge (local preview against production-like routes, or a separate Hostinger subdomain; see the plan).
