# Route Migration Report

## Final route table (src/App.tsx, resolved with React Router's own `matchRoutes` in tests)

| Path | Renders | Indexed |
|---|---|---|
| `/` | MohitHomePage (storefront) | yes |
| `/templates`, `/templates/:slug` | MohitTemplatesPage, MohitProductPage | yes |
| `/demo/:slug` | MohitDemoPage | allowed, not in sitemap |
| `/create/:slug` | MohitCreatePage | noindex |
| `/auth`, `/start` | MohitAuthPage | noindex |
| `/account` | MohitAccountPage | noindex |
| `/analytics/:id` | MohitAnalyticsPage | noindex |
| `/notifications` | MohitNotificationsPage (new) | noindex |
| `/old`, `/old/*` | CreatorPage (classic studio) | noindex, disallowed |
| `/admin` | AdminPage | noindex |
| `/about`, `/pricing`, `/privacy-policy`, `/terms`, `/refund-policy`, `/contact` | Legal/info pages | yes |
| `/mohit`, `/mohit/*` | LegacyMohitRedirect (client fallback) | disallowed |
| `/:templateParam/*` | RecipientPage (unchanged) | noindex, disallowed |

Static routes outrank the recipient catch-all: verified for every static segment.

## Legacy redirects (local Apache 2.4.67 with the real `public/.htaccess`)

| Request | Response |
|---|---|
| `/mohit` | 301 → `/` |
| `/mohit/` | 301 → `/` |
| `/mohit/templates?category=birthday` | 301 → `/templates?category=birthday` |
| `/mohit/templates/loveflix` | 301 → `/templates/loveflix` |
| `/mohit/account` | 301 → `/account` |
| `/mohit/auth?next=%2Fmohit%2Fcreate%2Floveflix&back=%2Fmohit` | 301 → `/auth?next=…&back=…` (the inner `next` is normalised by `safeInternalPath` after sign-in) |
| `/mohitx`, `/old/`, `/love/`, `/api/*` | not redirected |

In Chrome the hash survives the 301: `/mohit/templates?category=birthday#top` landed on `/templates?category=birthday#top`.

## Classification of the 96 `/mohit` occurrences
- **Public URLs** (links, navigate calls, auth `next`/`back`, email/WhatsApp copy, sitemap): moved to `ROUTES`/helpers or root URLs.
- **Folder/import names** (`../mohit.css`, `src/mohit/data/...`, CSS comments): kept. They are not URLs.
- **Compatibility** (routes.ts mapper, App.tsx redirect route, analytics private list, robots `Disallow: /mohit`): intentional.
A test fails if any other quoted `/mohit` path or `smoochpage.store/mohit` appears in `src/`, mailer, admin or sitemap.

## Classic studio at /old
- Sign-in from `/old/` uses `authPath({ next: current path, back: current path })`, so the user returns to `/old/`.
- Account links point to `/account`, templates to `/templates`.
- `/` never redirects to `/old/`.

## Reserved keys
`RESERVED_ROOT_SEGMENTS` (TS) and `RESERVED_TEMPLATE_KEYS` (PHP) are the same list: templates, demo, create, auth, start, account, analytics, notifications, old, mohit, admin, api, assets, about, pricing, privacy-policy, terms, refund-policy, contact. A test asserts the lists match and that every static route segment is reserved, and that no live recipient key is reserved.
