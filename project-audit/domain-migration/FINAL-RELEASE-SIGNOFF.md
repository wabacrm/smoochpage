# Final Release Sign-off (pre-production)

This is an **engineering** sign-off for a release candidate. It is not a production sign-off: nothing has been merged or deployed, and live verification has not happened.

## Acceptance criteria

| Criterion | Status | Evidence |
|---|---|---|
| New storefront works at `/` | Verified (local) | Routes suite; browser QA 6 widths |
| Classic CreatorPage works at `/old/` | Verified (local) | Routes suite; browser QA |
| No physical `/old/` directory required | Verified | SPA route; test asserts no `public/old` |
| All storefront navigation uses root routes | Verified | Stale-path test over `src/` |
| Legacy `/mohit/*` redirects work | Verified (local Apache) | 301s + client fallback |
| Query strings and hashes preserved | Verified (local) | Chrome landed on `/templates?category=birthday#top` |
| Recipient links work | Verified (local) | `#c=`, locked `#c=`, legacy `#m=` render; route tests for all 11 keys |
| Existing cards and customer data intact | Verified | No schema/data changes; no stored `/mohit` URLs |
| Authentication works | Not verified end-to-end | Auth code paths only rerouted; phase2b suites pass; real Firebase sign-in not exercised |
| PHP APIs work | Verified (unit) | 279 PHP checks, `php -l` 26/26; not run against MySQL/MariaDB |
| Payment flows preserve existing rules | Verified (unit) | No payment diff; monetisation 32/32, payment 24/24; real Test Mode checkout Not verified (FE-014) |
| Webhook URL unchanged | Verified | No diff |
| Notification timestamps real and correct | Verified | Backend + relative-time tests |
| Notification destinations open the right context | Verified | Link tests; account order focus |
| Notification ownership and read state correct | Verified | Cross-user test; read-state tests |
| Email links use new paths | Verified | Backend suite |
| Analytics privacy rules correct | Verified | Unit + browser network evidence |
| Reserved template keys protected | Verified | Backend suite |
| FTP sync-state file not public | Verified locally; **production pending deploy** | Local Apache 403 |
| All required automated tests pass | Verified | Node 53/53, PHP 279/279, tsc 0, build OK |
| Browser QA passes | Verified for signed-out journeys; signed-in Not verified | BROWSER-QA-REPORT |
| Database integrity checks pass | Verified (no changes); MariaDB run Blocked (FE-006) | DATABASE-INTEGRITY-REPORT |
| Backup and rollback documented | Verified | ROLLBACK-PLAN, DEPLOYMENT-READINESS |
| PR prepared | See PR | Consolidated PR to `main`, not merged |
| No unauthorized production changes | Verified | No merge, no push to main, no deploy, no FTP/DB/Firebase/Razorpay/secret/dashboard changes |

## Requires owner approval
- Merge to `main` (this deploys production).
- Decision on FE-006 and FE-014 carry-overs from Wave 3.
- CDN purge and the post-deploy smoke test in DEPLOYMENT-READINESS.
- Optional: update GA4/Meta/Clarity reports that filter on `/mohit`; resubmit the sitemap.

## Recommendation
**READY FOR OWNER RELEASE APPROVAL**: no engineering defects remain open; the remaining items are owner decisions and post-deploy live checks.
