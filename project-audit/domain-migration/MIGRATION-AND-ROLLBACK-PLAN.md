# SmoochPage Domain Migration: Migration and Rollback Plan

Applies to the recommended **Approach C** (route-level separation; TARGET-ARCHITECTURE.md). Nothing in this plan has been executed. Each phase needs the owner's explicit go-ahead in the execution phase.

Key fact: GitHub Actions workflow **`449419471`** deploys to production on **every push to `main`**. Merging is deploying. All testing happens before the merge.

---

## Phase 0: Gates before any work starts

| # | Gate | Owner action |
|---|---|---|
| G-1 | Decide whether "preserve the original at `/old/`" means the classic studio from this codebase served at `/old/` (recommended), or a frozen snapshot (Approach A-1) | Decision |
| G-2 | Read-only Hostinger inspection of `public_html` (File Manager or SSH `ls -la`), to confirm there is **no other legacy site or folder** outside the deploy-managed files | hPanel access |
| G-3 | Wave 3 decision: merge and stabilise Wave 3 first (recommended), or rebase Wave 3 after the migration | Decision |
| G-4 | Agree on a release window with low traffic and no running campaign | Decision |

## Phase 1: Backups (all required before the release merge)

| # | Backup | How | Verify |
|---|---|---|---|
| B-1 | Full production files | hPanel → Files → Backups (or File Manager "Compress" of `public_html`) and download | Archive opens; file count roughly ≥ 197 managed files + `api/cards`, `api/orders`, `api/logs` |
| B-2 | Classic studio snapshot | Git tag on the commit currently live (`origin/main` = `4f0332e`, or later if Wave 3 merges first), e.g. `pre-domain-migration` | `git show <tag>` resolves; a local `npm run build` of the tag succeeds |
| B-3 | Database | hPanel → Databases → phpMyAdmin → Export (SQL, full) or Hostinger DB backup | Import into a scratch DB succeeds; row counts match the baseline queries in DATABASE-AND-STORAGE-MAPPING.md §6.1 |
| B-4 | Uploads and media | Contained in B-3 (`cards.payload_json`) plus `api/cards/` and `api/orders/` legacy JSON from B-1 | Present in archives |
| B-5 | Configuration (no secrets in reports) | Download `api/.htaccess`, root `.htaccess`, and confirm which config file is live (`api/config.php` vs external `smoochpage-config.php`). Store any secret-bearing file only in the owner's secure storage | Checksum recorded; values never pasted into reports or chat |
| B-6 | Git | Confirm `origin/main` SHA, Wave 3 branch SHA (`9e37e9c` at audit time), all branches pushed | `git ls-remote` matches |
| B-7 | Deploy state | Download `.ftp-deploy-sync-state.json` | Saved |
| B-8 | Dashboards (read-only) | Screenshot or record: Firebase Authorized Domains; Razorpay webhook URL and events; Razorpay website/policy URLs; GA4/Meta/Clarity goals referencing `/mohit` | Recorded |

## Phase 2: Implementation on a new branch (no production impact)

Branch from `main` **after** the Wave 3 decision (G-3), e.g. `feat/root-domain-migration`.

1. Add `src/routes.ts` (single source of paths).
2. `App.tsx` route swap; `/old`, `/old/*`; `/mohit/*` client redirect (keeps search and hash).
3. Replace all 96 `/mohit` occurrences (20 files) with route constants. Classic back links → `/old/`.
4. `utils/url.ts`: default `/`; normalise legacy `/mohit/...`.
5. `utils/analytics.ts`: root-path gating.
6. `lib/mailer.php`: root links.
7. `admin.php`: reserved template-key guard.
8. `public/.htaccess`: `/mohit` 301 rules above the SPA fallback; deny `.ftp-deploy-sync-state.json`.
9. `robots.txt`, `sitemap.xml`.
10. Tests (route table, redirect mapping incl. query strings, analytics gating, reserved keys, `safeInternalPath`), plus the full existing suites, `tsc`, `oxlint`, `vite build`.

## Phase 3: Staging / isolated verification (before merge)

Because merge = deploy, pick one:

- **Preferred:** a Hostinger subdomain (e.g. `staging.smoochpage.store`) with its own document root, deployed **manually** from the branch's `dist/`, with Razorpay **Test Mode** keys, a **separate test database**, and the staging host added to Firebase Authorized Domains and CORS `allowed_origins`. Those dashboard additions are configuration changes and need separate approval.
- **Minimum:** local `vite preview` plus a local Apache with the new `.htaccess` (or `php -S` for API smoke tests against a local DB) to verify routing, redirects and analytics gating. No payment or auth verification is possible this way.

Staging checklist: every row of the test matrix in Phase 5 passes.

## Phase 4: Release (production)

| Step | Action | Stop if |
|---|---|---|
| R-1 | Re-run baseline row counts (read-only) | DB unreachable |
| R-2 | Confirm backups B-1 … B-8 complete | Any missing |
| R-3 | Owner approves the PR; merge to `main` → workflow `449419471` deploys | The workflow fails. FTP sync can stop midway and leave a mixed state, so go to Phase 6 step 3 |
| R-4 | Watch the run to completion; confirm "Uploading/Deleting" summary is in the expected range | Unexpected deletions outside `assets/` |
| R-5 | Purge the Hostinger CDN cache | — |
| R-6 | Run the Phase 5 production smoke matrix (read-only, plus one real low-value purchase only if the owner approves) | Any rollback trigger |

## Phase 5: Verification matrix

| Area | Check | Expected |
|---|---|---|
| Root | `GET /` | Storefront home |
| Storefront routes | `/templates`, `/templates/{slug}`, `/demo/{slug}`, `/create/{slug}`, `/auth`, `/start`, `/account`, `/analytics/{id}` | Correct pages; private pages require sign-in |
| Legacy redirects | `/mohit`, `/mohit/templates?category=birthday`, `/mohit/templates/{slug}`, `/mohit/account`, `/mohit/auth?next=/mohit/create/x` | 301 to the root path with the query kept; auth `next` lands on `/create/x` |
| Classic | `/old`, `/old/` | Classic studio renders; create flow works; Pro checkout opens; sign-in round-trip returns to `/old/` |
| Recipient links | Several existing `/{key}/#c={id}` links (one locked, one unlocked) and one `#m=` link | Render exactly as before; unlock works; visit recorded |
| API | `/api/health.php` | `ok:true`, DB connected |
| Auth | Email sign-in, Google popup, password reset email, sign-out | Work; existing sessions still signed in |
| Payments | Order creation and checkout modal (test mode on staging; in production only an owner-approved real purchase or observation of organic payments) | `orders` row created; verify succeeds; webhook log `signature_valid=1` |
| Webhook | Latest `payment_webhook_logs` rows after release | New events still arriving |
| Email | Trigger a template email on staging | Links point to `/templates`, `/account` |
| Admin | `/admin` | Loads for admin; stats show the same counts |
| Privacy | Visit `/account`, `/create/x`, a recipient link with tracking enabled | No GA/Meta/Clarity requests |
| Security | `/.ftp-deploy-sync-state.json`, `/api/config.php` | 403 |
| SEO | `/robots.txt`, `/sitemap.xml` | Updated content |
| Data | Baseline counts | Unchanged (apart from organic growth) |

## Phase 6: Rollback

### Triggers (any one)

- Recipient links fail to render or unlock.
- Sign-in fails for existing users.
- Order creation, verification or webhook processing fails.
- `/api/health.php` not `ok`.
- Tracking scripts load on private or recipient pages.
- Classic studio at `/old/` cannot create or publish a card.
- Unexpected file deletions in the deploy summary outside `assets/`.

### Procedure

1. **Revert the release merge on `main`** (`git revert -m 1 <merge-sha>`, via a PR the owner approves). The workflow redeploys the previous route table. The FTP sync restores the previous `index.html`, `.htaccess`, assets, `robots.txt`, `sitemap.xml` and `api/` code. This takes about 1–2 minutes based on recent run times.
2. Purge the CDN cache.
3. If the workflow itself is failing, restore from B-1 manually via File Manager (root `index.html`, `.htaccess`, `assets/`, `api/*.php`, `api/lib/`). Do **not** overwrite `api/cards/`, `api/orders/`, `api/logs/` or the config file.
4. Database: the migration makes no DB changes, so DB restore is **not** part of rollback. Restore B-3 only for an unrelated data incident, with a separate decision.
5. After rollback, `/mohit/*` works again as before. Any `/templates`-style links created during the window fall into the recipient catch-all and show "invalid card". This is acceptable for a short window; note it.
6. Record the incident and re-plan.

## Phase 7: After cut-over

- Keep the `/mohit/*` 301s permanently.
- Resubmit the sitemap in Search Console; update analytics goals.
- After 2–4 weeks of stable operation, decide separately whether to remove the now-unused classic-only code paths. Not part of this migration.
