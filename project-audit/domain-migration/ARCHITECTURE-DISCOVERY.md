# SmoochPage Domain Migration: Architecture Discovery

- **Date:** 2026-12-15 (UTC)
- **Scope:** Discovery only. No production, database, Firebase, Razorpay, workflow or git-branch changes were made.
- **Evidence sources:** local repository `/Users/rexmedia/Downloads/smoochpage`, GitHub Actions run logs (read via `gh`), and anonymous read-only HTTPS `GET`/`HEAD` requests to `https://smoochpage.store`.
- **Not available:** no Hostinger SSH, FTP, File Manager or hPanel access is configured on this machine (see section 6). The server filesystem was **not** inspected.

---

## 1. Headline finding (changes the premise of the migration)

The brief describes two separate applications: a "new Mohit application" at `/mohit/` and an "original application" at `/`. The evidence shows something different:

**Both are one React single-page application, built from one repository, shipped as one Vite bundle, backed by one PHP API directory (`/api/`) and one MySQL database.**

| Question | Answer | Evidence |
|---|---|---|
| Is `/mohit/` a physical directory? | **No.** It is a React Router route. | `src/App.tsx` declares `/mohit`, `/mohit/templates`, etc. Live `GET /mohit/`, `/mohit/index.html`, `/mohit/templates` all return the identical root `index.html` (same SHA-1 prefix `07044e0f52c9`) through the SPA fallback. A physical directory would be served directly by the `-d` rewrite condition. |
| Which application serves `/`? | The same bundle. `/` renders `CreatorPage` (the "classic studio"). | `src/App.tsx` line `path="/" element={<CreatorPage />}`; live `/` returns the current bundle (`/assets/index-BzeUoQp8.js`). |
| Does an `/old/` directory exist? | **No.** `/old/` and `/old/index.html` return the SPA fallback. Today `/old/` renders `RecipientPage` (via the `/:templateParam/*` catch-all), which shows an invalid-link state. | Live HTTP checks. |
| Where is the "original" backend? | There is no separate original backend in this repository or in the deployed file inventory. The classic studio calls the same `/api/*.php` endpoints as the Mohit pages. | `src/utils/codec.ts`, `src/utils/payment.ts`, `src/components/ProUpgradeModal.tsx` all call `/api/...`. |
| Are the two "apps" independent? | **No.** The classic studio already depends on Mohit pages: it links to `/mohit/account` and sends sign-in to `/mohit/auth`; recipient pages link to `/mohit`; legal/pricing pages link to `/mohit/templates`. | `src/pages/CreatorPage.tsx:450,888`, `src/pages/RecipientPage.tsx:227`, `src/pages/LegalPages.tsx:78,93`, `src/pages/AdminPage.tsx:451`, `src/components/ProUpgradeModal.tsx:150`. |

**Git history agrees.** The repository's first commit (`4af2149`, 2026-12-10, "Initial commit: SmoochPage interactive couple cards & Hostinger deploy") already contains `CreatorPage`, `RecipientPage`, `AdminPage` and the legal pages at `/`. The `/mohit` storefront was added three days later in the same codebase (`989d2ed`, 2026-12-13, "Add AlwaysYou-inspired UI preview under /mohit").

**Consequence:** what has to be "preserved at `/old/`" is the **classic studio experience** (`CreatorPage` and its flows), not a separate codebase with its own backend. One thing could not be ruled out without server access: an older, unrelated site may have existed in `public_html` before 2026-12-10 and may still sit there as files the deploy workflow does not manage. See section 6 and the readiness report.

---

## 2. Technology stack (verified from the repository)

| Layer | Technology | Source |
|---|---|---|
| Frontend | React 19, React Router DOM 7 (`BrowserRouter`, no `basename`), TypeScript, Vite 8 (`base` not set, so it defaults to `/`) | `package.json`, `vite.config.ts`, `src/App.tsx` |
| Frontend libraries | `firebase` (Auth only), `lucide-react`, `lz-string`, `qrcode.react` | `package.json` |
| Backend | Procedural PHP endpoints in `public/api/*.php` with shared `public/api/lib/*.php`. Composer: `firebase/php-jwt`, `phpmailer/phpmailer` | `public/api/` |
| Database | MySQL/MariaDB through PDO (`lib/db.php`). No JSON fallback on current branches. | `public/api/lib/db.php`, `public/api/db.php` |
| Authentication | Firebase Auth on the client (email/password, Google popup). The server verifies Firebase ID tokens against Google's JWKS and the configured project ID. | `src/lib/auth.ts`, `public/api/lib/auth.php` |
| Payments | Razorpay Checkout modal; server-side order creation, signature verification and webhook | `src/utils/payment.ts`, `public/api/razorpay-*.php`, `public/api/lib/payments.php` |
| Email | PHPMailer over SMTP | `public/api/lib/mailer.php` |
| Hosting | Hostinger shared hosting behind Hostinger CDN (`server: hcdn`, `platform: hostinger`), Apache `.htaccess` (mod_rewrite, mod_headers, mod_deflate) | Live response headers; `public/.htaccess` |
| CI/CD | GitHub Actions workflow `449419471` (`.github/workflows/deploy-hostinger.yml`), FTP deploy of `dist/` on every push to `main` | GitHub API, workflow file |

---

## 3. Application inventory

### 3.1 "New application" (Mohit storefront) — `src/mohit/`

| File | Route |
|---|---|
| `pages/MohitHomePage.tsx` | `/mohit` |
| `pages/MohitTemplatesPage.tsx` | `/mohit/templates` |
| `pages/MohitProductPage.tsx` | `/mohit/templates/:slug` |
| `pages/MohitDemoPage.tsx` | `/mohit/demo/:slug` |
| `pages/MohitCreatePage.tsx` | `/mohit/create/:slug` |
| `pages/MohitAuthPage.tsx` | `/mohit/auth`, `/mohit/start` |
| `pages/MohitAccountPage.tsx` | `/mohit/account` |
| `pages/MohitAnalyticsPage.tsx` | `/mohit/analytics/:id` |
| `components/MohitNavbar.tsx`, `MohitFooter.tsx`, `MohitAuthModal.tsx` | shared chrome |
| `data/catalog.ts`, `mohit.css` | catalog and styles |

### 3.2 "Original application" (classic studio) — `src/pages/`, `src/components/`

| File | Route | Notes |
|---|---|---|
| `pages/CreatorPage.tsx` | `/` | Classic card builder, Pro checkout, keepsake export |
| `pages/LegalPages.tsx` | `/about`, `/pricing`, `/privacy-policy`, `/terms`, `/refund-policy`, `/contact` | Policy pages are **shared business pages**, likely referenced by the Razorpay merchant profile (unverified) |
| `pages/AdminPage.tsx` | `/admin` | Admin for the whole site (both experiences) |
| `pages/RecipientPage.tsx` | `/sorry/*` … `/dinner/*`, `/:templateParam/*` | **Shared**: renders every recipient card, whichever experience created it |
| `components/*` (CoupleKeepsakeHub, CoupleStudioPanel, WaxSealEnvelope, games, ProUpgradeModal, SiteFooter, PageSkeleton) | — | Used by classic and recipient pages; `PageSkeleton` used by all |

### 3.3 Shared code (belongs to both)

`src/lib/api.ts`, `src/lib/auth.ts`, `src/lib/firebase.ts`, `src/utils/*` (codec, payment, analytics, url, snapshot), `src/data/templates.ts`, `src/types/card.ts`, `src/index.css`, `public/api/**` (entire backend), `public/.htaccess`, `public/robots.txt`, `public/sitemap.xml`.

---

## 4. Branches and working tree

| Branch | State |
|---|---|
| `origin/main` | `4f0332e` (merge of PR #6, Wave 2). Deployed to production at 2026-12-15 04:00 UTC (run `49459508046`, success). |
| local `main` | `c8104d8`, **31 commits behind `origin/main`** (stale; not used as a source of truth). |
| `fix/wave-3-trust-payments-customer-journeys` (checked out) | 4 commits ahead of `origin/main` (`f609879`, `e4d16d9`, `4b30b4c`, `9e37e9c`), pushed to origin. Not merged. Not touched by this audit. |
| Other branches | `feature/module-1-unified-catalog`, `fix/anonymous-public-catalog`, `fix/payment-audit-findings`, `fix/wave-1-…`, `fix/wave-2-…`, `phase-2a-backend-foundation` (all merged via PRs #1–#6 per run history). |
| Working tree | Clean for tracked files. 33 untracked audit documents under `project-audit/`. |

Local artefacts that are **not** in git: `dist/` (a local build dated 2026-12-14 20:20, not authoritative), `smoochpage-hostinger-dist.zip` (an early 9-file build from 2026-12-10), `.env.local` (Firebase web config and a webhook secret; values not recorded here), `public/api/vendor/`, `public/api/logs/api-error.log`.

---

## 5. Deployment pipeline (verified)

`.github/workflows/deploy-hostinger.yml`, workflow ID `449419471`, state **active**:

1. Trigger: `push` to `main` (every merge deploys).
2. `npm ci` then `npm run build` with four `VITE_FIREBASE_*` secrets.
3. `composer install` inside `dist/api`.
4. Generates `dist/api/config.php` from repository secrets (Razorpay, DB, Firebase project, SMTP). Values are masked in logs.
5. `SamKirkland/FTP-Deploy-Action@v4.3.5` uploads `dist/` to FTP `server-dir: ./` with `dangerous-clean-slate: false`, excluding `api/cards/**`, `api/orders/**`, `api/logs/**`.

Behaviours that matter for the migration:

- **Sync-state deletion.** The action records every file it uploaded in `.ftp-deploy-sync-state.json` on the server and **deletes** files that it previously uploaded but that are missing from a new `dist/` (the latest run deleted 759 kB of superseded hashed assets). Files it never uploaded (e.g. a manually uploaded legacy site) are not deleted.
- **FTP root equals the web root.** Run 1 (`48727208638`) used `server-dir: ./public_html/` and found an empty target; commit `eea2cbc` changed it to `./` with the message "FTP root is already public_html". Every run since deploys to `./`, and the live site serves those files, so the FTP account root is the document root of `smoochpage.store`. Whether run 1's upload left a nested `public_html/public_html/` folder on disk is **unverified**; `https://smoochpage.store/public_html/...` returns the SPA fallback, so if it exists it is not reachable under that URL.
- **Managed inventory.** The live sync-state file lists 197 managed entries: `.htaccess`, `index.html`, `favicon.svg`, `icons.svg`, `robots.txt`, `sitemap.xml`, `assets/*`, and `api/**` (endpoints, `lib/`, `vendor/`, `config.php`, `schema.sql`, `composer.*`).

---

## 6. Production structure

### 6.1 Access status

| Route | Status |
|---|---|
| Hostinger SSH | Not configured. `~/.ssh/known_hosts` holds two hosts on port 65002 (Hostinger's usual SSH port), but there is no SSH config entry or identity for them, and no credentials were attempted. |
| FTP / SFTP / hPanel / File Manager | No client, saved site or credential on this machine. |
| Anonymous HTTPS | Used for read-only checks only. |

**The `public_html` directory tree is therefore UNVERIFIED.** The tree below combines the deploy workflow's own managed-file inventory (served publicly, see 6.3) with HTTP behaviour. It is not a server listing.

### 6.2 Reconstructed production tree (managed files only)

```
<FTP root> = document root of smoochpage.store   (path on disk: UNVERIFIED)
├── .htaccess                     # SPA fallback + security headers (managed)
├── .ftp-deploy-sync-state.json   # deploy bookkeeping, PUBLICLY READABLE (finding S-1)
├── index.html                    # single SPA entry for "/" AND "/mohit/*"
├── favicon.svg, icons.svg, robots.txt, sitemap.xml
├── assets/                       # hashed Vite bundle (directory listing → 403)
└── api/                          # SHARED PHP backend (both experiences)
    ├── .htaccess                 # denies config/db/composer/json/sql/log; blocks lib|logs|vendor|cards|orders
    ├── account.php, admin.php, auth-sync.php, card.php, health.php,
    │   razorpay-order.php, razorpay-verify.php, razorpay-webhook.php,
    │   reviews.php, templates.php, users.php, db.php
    ├── config.php                # generated by CI; HTTP 403 (verified)
    ├── config.sample.php, schema.sql, composer.json, composer.lock  # HTTP 403
    ├── lib/                      # 403
    ├── vendor/                   # 403
    ├── cards/, orders/, logs/    # NOT managed by deploy (excluded); 403 over HTTP
```

Unknown without server access: other files or folders in `public_html` not managed by the workflow (for example a pre-2026-12-10 site, `.well-known/`, `cgi-bin/`, a nested `public_html/`), symbolic links, `smoochpage-config.php` above the web root (supported by `lib/config.php`), the PHP version and `open_basedir`, and whether `mod_proxy` is available.

### 6.3 Live HTTP observations (2026-12-15)

| Path | Result | Meaning |
|---|---|---|
| `/`, `/mohit`, `/mohit/`, `/mohit/templates`, `/old/`, `/admin`, `/love/`, `/uploads/`, `/index.php`, `/wp-login.php` | 200, same 1268-byte `index.html` | SPA fallback; no physical `mohit/`, `old/` or `uploads/` directory, no root `index.php`, no WordPress |
| `/api/health.php` | 200 JSON `{"ok":true,"service":"smoochpage-api","database":"connected",…}` | Backend live, DB reachable |
| `/api/config.php`, `/api/config.sample.php`, `/api/composer.json`, `/api/vendor/`, `/api/cards/`, `/api/orders/`, `/api/logs/`, `/api/`, `/assets/`, `/.htaccess` | 403 | Protected as intended |
| `/api/schema.sql`, `/.env` | 403 (10-byte plain-text body, different from Apache's page) | Blocked, probably at the CDN or server level |
| `/api/users.json` | 403 | Inconclusive (blocked by the `.json` rule whether or not the file exists) |
| `/api/site-settings.json`, `/api/reviews.json` | 404 | Not present, or the rule is applied differently. Inconclusive |
| `/.ftp-deploy-sync-state.json` | **200, 43 KB JSON** | **Finding S-1:** full managed-file inventory with hashes is public. No secret values, but it discloses the backend layout (including the existence of `api/config.php`). Fix in the execution phase with a deny rule. |

### 6.4 Security observations relevant to the migration

- **S-1** (above): deploy state file publicly readable.
- **S-2:** `api/config.php` holds production secrets inside the web root. It is protected by `.htaccess` and returns 403. `lib/config.php` already prefers a `smoochpage-config.php` above the web root; whether that file exists is unverified.
- **S-3:** the root `.htaccess` has no `Options -Indexes`. `/api/` sets it; `/assets/` returned 403. Any new `old/` directory must set it explicitly.
- **S-4:** `.env.local` in the local checkout contains real values (git-ignored; not printed in any report).
