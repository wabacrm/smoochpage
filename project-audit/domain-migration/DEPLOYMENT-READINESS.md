# Deployment Readiness

Nothing has been deployed. Merging to `main` triggers the FTP deploy workflow, so merge = deploy. That step **requires owner approval**.

## Pre-merge checklist (owner)
1. Review the consolidated PR (Wave 3 + migration).
2. Decide on the Wave 3 carry-overs: FE-006 (MariaDB check, Blocked) and FE-014 (real Razorpay Test Mode checkout, Not verified).
3. Optional: run one real Test Mode checkout on a preview/staging host if one exists.

## What the deploy changes on the server
- New `index.html` + hashed `assets/` (as every deploy).
- `.htaccess`: `Options -Indexes`, deny rule for `.ftp-deploy-sync-state.json`, `/mohit` → root 301s.
- `robots.txt`, `sitemap.xml`.
- `api/account.php`, `api/admin.php`, `api/lib/catalog.php`, `api/lib/mailer.php`, new `api/lib/notifications.php`.
- No change to `api/config.php`, `api/cards/`, `api/orders/`, `api/logs/`, Firebase, Razorpay (Test Mode, webhook `https://smoochpage.store/api/razorpay-webhook.php` unchanged).

## Risks and checks right after deploy
| Risk | Check |
|---|---|
| Host rejects `Options -Indexes` (500 on every page) | Low: `api/.htaccess` already uses it on this host. Open `/` immediately; if 500, roll back (see ROLLBACK-PLAN). |
| CDN (hcdn) serves an old `index.html` | Purge the CDN cache, then hard-refresh `/`, `/templates`, `/old/`. |
| Old 301s cached by browsers | 301s only go from `/mohit/*` to root paths, which stay valid; no loop possible. |
| Deploy-state file still readable | `curl -I https://smoochpage.store/.ftp-deploy-sync-state.json` should return 403. |

## Post-deploy smoke test (read-only)
- `/` shows the storefront; `/templates`, `/templates/loveflix`, `/demo/loveflix` load.
- `/old/` shows the classic studio; sign-in from it returns to `/old/`.
- `/mohit/templates` → 301 → `/templates`.
- An existing share link `/{key}/#c={id}` opens its card.
- Signed in: navbar bell shows real times; clicking a payment notification opens `/account?tab=payments&order=…`.
- One Razorpay Test Mode purchase completes and appears under payments.
- `/api/health.php` reports ok.
- Resubmit `sitemap.xml` in Search Console (owner, optional).

## External dashboards (owner, optional, not changed by this work)
GA4/Meta/Clarity: page paths change from `/mohit/...` to root paths, so reports that filter on `/mohit` need updating. Nothing was changed in those dashboards.
