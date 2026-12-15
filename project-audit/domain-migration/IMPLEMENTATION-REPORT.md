# Implementation Report: Root-Domain Migration

Branch: `feat/root-domain-migration`, built on the Wave 3 tip `9e37e9c` (which sits directly on `origin/main` `4f0332e`).
Status legend: **Verified** (checked locally with evidence) · **Not verified** · **Blocked** · **Requires owner approval**.

## What changed

| Area | Change | Status |
|---|---|---|
| Routing | New storefront at `/`, `/templates`, `/templates/:slug`, `/demo/:slug`, `/create/:slug`, `/auth`, `/start`, `/account`, `/analytics/:id`, `/notifications`. Classic studio (`CreatorPage`) at `/old` and `/old/*`. | Verified |
| Central routes | `src/routes.ts`: one route list, typed builders (`templatePath`, `createPath`, `accountPath`, `authPath`…), `RESERVED_ROOT_SEGMENTS`, `legacyMohitToRoot`. | Verified |
| Legacy URLs | `/mohit` and `/mohit/*` → 301 in `public/.htaccess` (before the SPA fallback) plus a client fallback that keeps query and hash. | Verified (local Apache 2.4 + Chrome) |
| Links | 96 `/mohit` occurrences in 20 files classified; every URL use moved to `ROUTES`/helpers. Remaining `mohit` strings are folder/import names only (enforced by a test). | Verified |
| Redirect safety | `safeInternalPath` default `/`, normalises legacy paths, still rejects external/protocol-relative/script URLs. | Verified |
| Analytics privacy | Private list now covers `/account`, `/analytics`, `/create`, `/auth`, `/start`, `/notifications`, `/old`, `/admin`, `/mohit` and every recipient route. New route gate disables GA4 *before* the URL changes, stops Clarity and suppresses Meta PageViews on private pages (closes a pre-existing SPA-navigation leak). | Verified |
| SEO | `RouteHead` sets canonical to `https://smoochpage.store/<path>` and `noindex` on private routes. robots.txt and sitemap.xml rewritten for root paths; `/old` and `/mohit` disallowed and absent from the sitemap. | Verified |
| Email | Welcome CTA → `/templates`; payment email CTA → `/account?tab=payments&order=…` (escaped). | Verified |
| Admin guard | `save_template` normalises the key and rejects reserved route names with `400 reserved_template_key`. | Verified |
| Hardening | `.htaccess`: `Options -Indexes`; `.ftp-deploy-sync-state.json` denied (finding S-1). | Verified locally; production Not verified |
| Notifications | Server-derived feed with real timestamps, per-user read state, deep links, pagination, full page. See NOTIFICATION-SYSTEM-REPORT.md. | Verified |
| Tests | 3 new suites (84 checks), stale expectations updated, 2 pre-existing broken suites repaired. | Verified |

## Not changed (by design)
- No database schema or data changes. No new tables or columns.
- Monetisation, prices, plan caps, coupons, Razorpay mode and webhook URL: untouched (no diff in payment, subscription, catalog-price, config or workflow files).
- Firebase, secrets, GitHub workflow, Vite config: untouched.
- Recipient link format `/{key}/#c=` and `/{key}/#m=`: untouched.
- No physical `public/old/` or `public/mohit/` directory.

## Known limitations
- Lint: 27 warnings / 0 errors (baseline 26). The extra one is `react-hooks/set-state-in-effect` on the notification fetch effect in `src/lib/notifications.ts`, the same data-fetch pattern already used elsewhere.
- Notification read state is per user, per device (localStorage). Cross-device read sync would need a table; that was out of scope because schema changes are not allowed.
- "Refund" notifications use `paid_at` (or `created_at`) because `orders` has no `refunded_at` column.
