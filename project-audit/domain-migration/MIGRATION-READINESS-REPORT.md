# SmoochPage Domain Migration: Readiness Report

- **Date:** 2026-12-15 (UTC)
- **Status:** Discovery complete. **Not ready to execute** until the blockers in §3 are cleared.
- **Changes made by this audit:** only the seven files in `project-audit/domain-migration/`. No production, DB, Firebase, Razorpay, workflow, branch or commit changes.

---

## Executive summary

The brief assumes two separate applications. They are not. The `/mohit` storefront and the classic studio at `/` are **one React app, one bundle, one PHP `/api/`, one MySQL database**, built from one repository and deployed together by workflow `449419471`. `/mohit/` is a React route, not a directory. `/old/` does not exist today. Recipient links for both experiences are the same root-level `/{templateKey}/#c={id}` URLs.

So the migration is a **routing change, not a file move**. The safest architecture is **Approach C**: keep one deployment at the document root, put the storefront routes at `/`, serve the classic studio at `/old/`, permanently 301-redirect `/mohit/*` to the root, and leave `/api/`, recipient links, legal pages and `/admin` exactly where they are. This needs no database, Firebase, Razorpay or SMTP configuration change. It can be rolled back by reverting one merge.

Physically separating the apps (Approach A) or routing internal directories (Approach B) would either duplicate the payment backend against one database or move `/api/` and break the Razorpay webhook. Both are riskier with no benefit.

---

## 1. Verified facts

| # | Fact | How verified |
|---|---|---|
| V-1 | One SPA contains both experiences; `/mohit/*` are React routes | `src/App.tsx`; live `/mohit/`, `/mohit/index.html` return the root `index.html` |
| V-2 | Production `/` serves the current bundle and renders the classic studio | Live `index.html` (asset `index-BzeUoQp8.js`) + route table |
| V-3 | No physical `mohit/`, `old/` or `uploads/` directory is web-reachable; no root `index.php`; no WordPress | Live HTTP: all return the SPA fallback |
| V-4 | One shared backend at `/api/`, DB connected | `/api/health.php` → `ok`, `database: connected` |
| V-5 | Sensitive API files return 403 (`config.php`, `composer.*`, `lib/`, `vendor/`, `cards/`, `orders/`, `logs/`) | Live HTTP |
| V-6 | Workflow `449419471` is active and deploys `dist/` to the FTP root (= document root) on every push to `main`; last deploy 2026-12-15 04:00 UTC (Wave 2) succeeded | GitHub API + run logs |
| V-7 | The FTP deploy deletes files it previously deployed that are no longer in `dist/`; it never touches unmanaged files | Action config + run logs |
| V-8 | `.ftp-deploy-sync-state.json` is publicly readable (inventory of 197 managed files) | Live HTTP 200 |
| V-9 | Photos are stored as base64 inside `cards.payload_json`; there is no upload directory | `lib/card_payload.php`, client code |
| V-10 | Firebase uses popup and password sign-in only; no redirect or continue URLs | `src/lib/auth.ts` |
| V-11 | Razorpay uses a modal handler (no return URL); verify and webhook live under `/api/` | `src/utils/payment.ts`, `api/razorpay-*.php` |
| V-12 | CORS and card-URL checks are origin/host based, not path based | `lib/config.php`, `admin.php` |
| V-13 | Wave 3 branch is 4 commits ahead of `origin/main`, pushed, unmerged; local `main` is 31 commits stale | `git` |
| V-14 | Wave 3 keeps all `/mohit` assumptions (no new path model), including `/mohit` links in `MohitAccountPage` and `MohitAnalyticsPage` and `/mohit` email links | `git diff origin/main..HEAD` |
| V-15 | Current template keys do not collide with planned root routes | `src/data/templates.ts`, `src/mohit/data/catalog.ts` |

## 2. Unverified assumptions

| # | Assumption | Why it matters | How to verify (read-only) |
|---|---|---|---|
| U-1 | `public_html` holds **nothing besides** the deploy-managed files (+ `api/cards`, `api/orders`, `api/logs`) | If a pre-2026-12-10 legacy site exists on disk, that is the real "original application" and needs its own plan | hPanel File Manager listing of `public_html` (and any nested `public_html/` left by deploy run 1) |
| U-2 | No symlinks or shared directories | Affects backup scope | `ls -la` via SSH or File Manager |
| U-3 | Which config file is live (`api/config.php` vs external `smoochpage-config.php`) | Backup and rollback must not overwrite it | File Manager |
| U-4 | Razorpay dashboard webhook URL = `/api/razorpay-webhook.php`; policy URLs registered at root paths | If different, the plan changes | Razorpay dashboard (view only) |
| U-5 | Firebase Authorized Domains include `smoochpage.store` (and `www`) | Expected, since auth already works | Firebase console (view only) |
| U-6 | Production `templates.template_key` values contain no reserved words | Root-route collisions | Read-only SQL (DATABASE-AND-STORAGE-MAPPING.md §6.1) |
| U-7 | No `site_settings` values contain `/mohit` | Stored links | Read-only SQL |
| U-8 | Analytics and ads dashboards have no `/mohit`-based goals that would silently break | Reporting continuity | Dashboard review |
| U-9 | Hostinger plan cannot reverse-proxy (`mod_proxy`) | Only relevant to Approach B, which is not recommended | Hostinger docs or support |
| U-10 | Whether `www.smoochpage.store` redirects to the apex | Canonical and redirect rules | Live check in the execution phase |

## 3. Blockers (must be cleared before execution)

| # | Blocker | Needed from |
|---|---|---|
| X-1 | **Owner decision on what "original application" means:** the classic studio from this codebase at `/old/` (recommended), or a frozen snapshot (Approach A-1), or a different legacy site that exists on the server (U-1) | Owner |
| X-2 | **Read-only server listing** of `public_html` (U-1, U-2, U-3). This audit had no Hostinger access, so the production tree is unverified | Owner (hPanel) |
| X-3 | **Wave 3 sequencing.** Both Wave 3 and the migration edit the same files (`MohitAccountPage`, `MohitAnalyticsPage`, `MohitCreatePage`, `MohitProductPage`, `mailer.php`, `admin.php`, `CreatorPage`). Recommended: merge and verify Wave 3 first, then branch the migration from the new `main` | Owner |
| X-4 | **Backups B-1 … B-8** (MIGRATION-AND-ROLLBACK-PLAN.md Phase 1) | Owner / operator |
| X-5 | **Staging choice.** A staging subdomain needs Firebase Authorized Domain and CORS additions plus Razorpay test keys. These are configuration changes that need separate approval. Otherwise, accept local-only pre-merge testing | Owner |

## 4. Risks

| # | Risk | Likelihood | Impact | Mitigation |
|---|---|---|---|---|
| K-1 | Recipient links break | Low (they do not move) | Critical | No change to recipient routes; explicit tests with real links |
| K-2 | Payment flow breaks | Low (`/api/` unchanged) | Critical | Keep `/api/`; verify webhook logs after release |
| K-3 | Legacy `/mohit` links in sent emails and shares 404 | Medium without redirects | High | Permanent server 301 + client fallback route |
| K-4 | Trackers load on private pages after the path change | **High if missed** | High (privacy) | Update `utils/analytics.ts` in the same release + test |
| K-5 | Admin creates a template key that shadows a root route | Low | Medium | Reserved-key guard |
| K-6 | Merge to `main` deploys untested code | Medium | High | All testing before merge; owner-approved PR; release window |
| K-7 | FTP sync interrupted mid-deploy | Low | Medium | Manual restore from B-1; revert merge |
| K-8 | Wave 3 merge conflicts with the migration | High if done in parallel | Medium | Sequence (X-3) |
| K-9 | Unknown legacy files on the server (U-1) | Unknown | Unknown | Server listing before execution |
| K-10 | Deploy-state file leaks inventory | Exists today | Low | `.htaccess` deny in the release |
| K-11 | SEO dip from moved URLs | Medium | Low | 301s + sitemap resubmission |

## 5. Wave 3 status and required adjustments

- **Status:** 4 commits (`f609879`, `e4d16d9`, `4b30b4c`, `9e37e9c`), 21 files changed, pushed to `origin/fix/wave-3-trust-payments-customer-journeys`, not merged, untouched by this audit. Its own reports list post-deploy smoke checks still to be done.
- **`/mohit` assumptions in Wave 3:** route links throughout `src/mohit/**`; `MohitAccountPage` referral copy `https://smoochpage.store/mohit`; `MohitAnalyticsPage` back and auth links; `mailer.php` links to `/mohit/templates` and `/mohit/account`; six test files reference `/mohit` paths and must be updated in the migration branch: `tests/anonymous_catalog_loading_test.mjs`, `fe014_checkout_lifecycle_test.mjs`, `module1_catalog_parity_test.mjs`, `wave1_frontend_security_test.mjs`, `wave2_ux_reliability_test.mjs`, `wave3_ux_trust_test.mjs`.
- **Path-independent Wave 3 parts:** server-side rating computation, coupon normalisation, payload and upload hardening, account and analytics scoping. These carry over unchanged.
- **Recommendation:** finish Wave 3 (merge → deploy → its smoke checks), then start the migration branch from the new `main`. The migration branch rewrites the `/mohit` paths once, through a single `routes.ts`.

## 6. Recommended execution order

1. Owner decides X-1 (scope of "original") and X-3 (Wave 3 first).
2. Read-only Hostinger listing (X-2) and dashboard checks (U-4, U-5, U-8); read-only SQL (U-6, U-7).
3. Merge and verify Wave 3 (separate approval; existing process).
4. Backups B-1 … B-8; tag `pre-domain-migration`.
5. Migration branch from `main`: route table, `routes.ts`, link rewrite, analytics gating, mailer links, reserved keys, `.htaccess` redirects and deny rule, robots and sitemap, tests.
6. Staging or local verification (Phase 3); PR review.
7. Owner-approved merge in a release window → automatic deploy → CDN purge → Phase 5 matrix.
8. Monitor 24–48 h (webhook logs, error log, analytics); keep the rollback ready.
9. Post-cut-over: Search Console sitemap and analytics goals.

## 7. Document index

| Document | Contents |
|---|---|
| `ARCHITECTURE-DISCOVERY.md` | Stack, inventories, branches, pipeline, production observations and tree |
| `ROUTE-AND-URL-MAPPING.md` | Current routes and APIs, target mapping, conflicts, redirects |
| `DATABASE-AND-STORAGE-MAPPING.md` | DB, tables, storage, sessions, shared-resource risks, read-only queries |
| `INTEGRATION-DEPENDENCIES.md` | Firebase, Razorpay, SMTP, frontend, API; change list |
| `TARGET-ARCHITECTURE.md` | Approaches A, B, C compared; recommended architecture |
| `MIGRATION-AND-ROLLBACK-PLAN.md` | Gates, backups, implementation, staging, release, verification, rollback |
| `MIGRATION-READINESS-REPORT.md` | This report |
