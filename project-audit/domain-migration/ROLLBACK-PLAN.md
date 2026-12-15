# Rollback Plan

The release is code-only (no schema or data changes), so rollback is a code revert.

1. **Revert on main**: `git revert -m 1 <merge-commit>` on `main` and push (with owner approval). The deploy workflow redeploys the previous build automatically.
2. **Emergency (site down, e.g. 500 from `.htaccess`)**: restore the previous `public_html/.htaccess` from the host's file manager backup, or remove the `Options -Indexes` line. Then do step 1.
3. **Purge the CDN cache** after either step.

## What stays safe during and after rollback
- Share links `/{key}/#c=` and `/{key}/#m=`: unchanged in both versions.
- Orders, cards, subscriptions, coupons, Razorpay webhook: untouched by this release.
- Notification read state lives in browser storage under a new key; the old version ignores it.

## Caveats
- Browsers that cached the `/mohit/*` → root 301 will keep going to root paths. After a rollback those root paths fall through to the old app's recipient route and show "invalid link" until the cache expires. Mitigation if needed: temporarily keep only the storefront routes at root, or accept the short window.
- Emails sent after release link to `/templates` and `/account?tab=payments…`; after a rollback those paths need the root routes to exist.
