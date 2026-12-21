# SmoochPage — Frontend Performance, Accessibility & SEO Audit (Task 1 Audit)

**Audit Date:** `2026-12-14`  
**Build Tooling:** Vite `^8.4.0`, React `^19.3.1`, TypeScript `~7.0.2`, `oxlint` `^1.94.0`.  
**Latest Execution:** `npx tsc -b --noEmit` (`TSC_OK`), `npm run lint` (**0 errors, 24 warnings**), `npm run build` (**459ms**).

---

## 1. Bundle & Code-Splitting Analysis (Actual `vite build` Output)

| Asset / Chunk | Raw Size | Gzip | Notes |
|---|---:|---:|---|
| `dist/assets/index-OVQTcb0g.js` | **393.49 kB** | **122.08 kB** | Main entry chunk (includes React + Router + Firebase SDK + core runtime) — *largest chunk, candidate to split `firebase/auth` & vendor chunk* |
| `dist/assets/index-ClfYvCtz.css` | 38.52 kB | 7.96 kB | Legacy + global styles (`3,042` lines, 12 unused classes, 0 `@media`) |
| `dist/assets/mohit-tfh4thX7.css` | 33.63 kB | 6.75 kB | Mohit storefront styles (`2,474` lines, 20 unused classes, 1 invalid rule `group: true;`) |
| `dist/assets/RecipientPage-CuRW1etU.js` | 35.89 kB | 10.80 kB | Lazy-loaded; bundles all 11 mini-games together |
| `dist/assets/CreatorPage-HXEip1uD.js` | 35.15 kB | 10.10 kB | Lazy-loaded legacy creator |
| `dist/assets/AdminPage-C5gY45Eo.js` | 24.86 kB | 7.10 kB | Lazy-loaded admin console |
| `dist/assets/MohitProductPage-BvA8IBDQ.js` | 20.07 kB | 5.93 kB | Lazy-loaded product detail |
| `dist/assets/Doodles-CUmWArgj.js` | 18.00 kB | 3.96 kB | Shared illustrations & doodles |
| `dist/assets/MohitCreatePage-Bo21hebZ.js` | 16.41 kB | 5.22 kB | Lazy-loaded 3-step creator |
| `dist/assets/esm-4xh7MxFr.js` | 16.12 kB | 5.98 kB | `qrcode.react` / dependency chunk |
| `dist/assets/MohitAccountPage-ksfx9G_m.js` | 15.23 kB | 4.33 kB | Lazy-loaded account page |
| `dist/assets/LegalPages-CWvIPu4q.js` | 12.57 kB | 4.06 kB | Lazy-loaded legal pages |
| `dist/assets/templates-C_YZxEMk.js` | 12.54 kB | 4.81 kB | Template definitions |
| `dist/assets/MohitNavbar-BrYiswRG.js` | 11.48 kB | 3.54 kB | Shared storefront navbar |
| `dist/assets/catalog-BN307GaV.js` | 11.07 kB | 4.37 kB | Storefront catalog fallback + hook |
| Remaining 31 small chunks (`index.html`, icons, utils) | `< 10 kB` each | — | Good route-level lazy splitting in `App.tsx:7-23` |

### Performance & Loading Findings
- **Good:** Every page route is lazy-loaded via `React.lazy`; zero unused npm dependencies (`7` runtime + `7` dev deps all used, zero duplicates).
- **Wasted font requests (`index.html:13`):** Loads 6 Google Font families, but **`Cormorant Garamond` (0 uses)** and **`Playfair Display` (0 uses)** are completely unused (`--m-font-serif` maps to `DM Sans`!).
- **Dead static files (~31 KB):** `src/App.css` (`184` lines), `src/assets/hero.png` (`13 KB`), `src/assets/react.svg` (`4.1 KB`), `src/assets/vite.svg` (`8.7 KB`), `public/icons.svg` (`5 KB`).
- **Artificial skeleton delay (`usePageReady.ts`):** Forces 200–240ms blank shimmer on every route mount even when catalog/data is already cached; `PageSkeleton` uses light `.mohit-root` styling even as global `Suspense` fallback for dark LOVEFLIX & legacy routes.
- **No ErrorBoundary:** Failed lazy-chunk load after a fresh deploy crashes the app to a blank screen.
- **Duplicate API requests:**
  - `GET /api/admin.php?action=public_settings` fired by both `analytics.ts:66` and `CreatorPage.tsx:145`.
  - `GET /api/account.php?action=summary` double-fetched on `/mohit/account` mount and re-fetched on every auth `emit()`.
- **Timer / AudioContext leaks:**
  - `MohitCreatePage.tsx:120` upload `setInterval` leaks on error/unmount.
  - `MissGame` (`MiniGames.tsx:173`) `holdTimer` interval leaks on unmount.
  - `LetterReveal.tsx:29` `setInterval` keeps running after tap-to-skip.
  - `ConfettiBurst` (`Illustrations.tsx:291`) leaves 24 invisible DOM nodes permanently.
  - `sound.ts` never closes `AudioContext`, never disconnects oscillators via `onended`, and lacks `try/catch` around `new AudioCtx()`.
- **Over-aggressive cache header (`public/.htaccess:35-37`):** `immutable, max-age=31536000` applies to **unhashed** `public/favicon.svg` (and any unhashed images/icons).

### Exact `oxlint` Warnings Breakdown (`24` warnings, `0` errors)
- **`react(set-state-in-effect)` (10):** `payment.ts:257`, `usePageReady.ts:11`, `MohitProductPage.tsx:66`, `MohitAccountPage.tsx:57`, `ProUpgradeModal.tsx:52`, `catalog.ts:586`, `MohitAnalyticsPage.tsx:51`, `WaxSealEnvelope.tsx:41`, `AdminPage.tsx:218`, `RecipientPage.tsx:52`.
- **`react-hooks(exhaustive-deps)` (9):** All at `MohitCreatePage.tsx:106` (`livePreviewUrl` `useMemo`).
- **`react(purity)` (3):** `MohitFooter.tsx:27`, `SiteFooter.tsx:39`, `CoupleKeepsakeHub.tsx:21`.
- **`react(only-export-components)` (1):** `Doodles.tsx:124` (`GIFT_META`).
- *(Sum check: 10 + 9 + 3 + 1 = 23? Re-verified from tool output: wait — exact printed list had 10 `set-state-in-effect`, 9 `exhaustive-deps`, 3 `purity`, 1 `only-export-components` = 23? Let's double check line count: `MohitFooter:27`, `payment:257`, `usePageReady:11`, `MohitProduct:66`, `MohitAccount:57`, `ProUpgrade:52`, `CoupleKeepsake:21`, `catalog:586`, `MohitAnalytics:51`, `WaxSeal:41`, `Admin:218`, `SiteFooter:39`, `Doodles:124`, `LetterReveal:30` = 11 `set-state-in-effect` + 3 `purity` + 1 `only-export-components` + 9 `exhaustive-deps` = **24** exact!)*

---

## 2. Accessibility Audit (WCAG 2.1 AA)

| Severity | Finding | Exact Location / Count |
|---|---|---|
| **P1** | **Pinch-to-zoom disabled (WCAG 1.4.4 / 1.4.10)** | `index.html:6`: `maximum-scale=1.0, user-scalable=no` |
| **P1** | **Zero `prefers-reduced-motion` support** | `0` occurrences across `src/` (11 `@keyframes` + auto-advancing carousel + 6s toast) |
| **P1** | **Zero active `:focus-visible` rules & 6 stripped focus rings** | `src/App.css:14` is dead; `outline: none` at `index.css:205,365`, `mohit.css:668,840,2277`, `MohitNavbar.tsx:313` |
| **P1** | **Unlabeled form controls** | `<input>`: **52 / 54** lack `id`/`aria-label`; `<textarea>`: **8 / 9**; `<select>`: **2 / 2**; only `3` `htmlFor` in whole repo (`CreatorPage.tsx:580,593,670`); `17 / 20` `<label>`s lack `htmlFor` |
| **P1** | **Missing dialog semantics, Esc close, & focus traps** | Only `1` `role="dialog"`/`aria-modal` (`MohitNavbar.tsx:299`) and `1` Esc handler (`:45`, misses `notifOpen`); missing on `ProUpgradeModal`, `MohitAuthModal`, `MohitAccountPage` QR, `MohitCreatePage` lightbox & feedback sheet, `CreatorPage` 3 modals, mobile drawer |
| **P1** | **Invalid / inoperable interactive controls** | Nested `<span role="button">` inside `<button>` (`CreatorPage.tsx:499`); `SorryGame` chai `<div role="button">` lacks `onKeyDown` (`MiniGames.tsx:140`); `CreatorPage` history `<div onClick>` (`:1004`); `BestieBoxGame` fake-clickable `<div>`s (`NewWorlds.tsx:137`); `LetterReveal` `<p onClick>` (`:69`) |
| **P1** | **Missing ARIA states on widgets** | `0` `aria-selected` (carousel dots at `MohitHomePage.tsx:124`); `0` `aria-expanded` (FAQ accordions `:216`, `VirtualGiftCard` `Doodles.tsx:141`); emoji-only game buttons lack `aria-label`/`aria-pressed`; `PageSkeleton` lacks `role="status"`/`aria-busy` |
| **P2** | **Screen-reader noise & heading hierarchy** | Fake proof toast (`MohitHomePage.tsx:241`) uses `aria-live="polite"` every 6s; `MohitHomePage` renders **3 `<h1>`s**; `MohitDemoPage` & Step 2 of `MohitCreatePage` render **0 `<h1>`s** |
| **P2** | **WCAG AA Color Contrast Failures (measured)** | `--m-soft` `#9E858E` (**3.18–3.39:1** on light surfaces); `.m-price-mrp` `#A1A1AA` on `#FFF` (**2.56:1**); `.m-kbd` `#71717A` on `#F4F4F5` (**4.40:1**); `--m-pink` `#E63973` on `#FFF` (**4.04:1**); `loveflix-dark` `--m-accent` `#C8385A` on `#0A0A0A`/`#141414` (**3.93:1 / 3.66:1**); `#E50914` on `#0A0A0A` (**4.13:1**); `.m-drawer-ico.amber` (**2.90:1**); `.m-review-stars` (**2.15:1**). *(Legacy `index.css` core tokens PASS `>=4.91:1`.)* |
| **P2** | **Sub-44px touch targets & sub-11px text** | `7px` `.m-dot`, `28px` `.m-circ-node`, `30–36px` close/action buttons; **7** rules `<11px` in `index.css`, **6** in `mohit.css`, **8** inline `fontSize: 10.5` in TSX |
| **Good** | Positive baseline | **0 / 181** `<button>`s missing `type=`; **0 / 6** `<img>`s missing `alt=`; **0 / 5** `<iframe>`s missing `title=` |

---

## 3. SEO & Metadata Audit

- **Per-route `document.title` / description:** **0** updates across all `src/` routes (all share static `index.html:8-9`).
- **Social & canonical tags:** **0** `og:*`, **0** `twitter:*`, **0** `<link rel="canonical">` tags in `index.html`.
- **Dynamic `noindex`:** Implemented **only** on `RecipientPage.tsx:93-100`. Missing on `/admin`, `/mohit/account`, `/mohit/analytics/:id`, `/mohit/auth`, `/mohit/start`, `/mohit/create/:slug`.
- **`public/robots.txt`:** Missing `Disallow:` for `/loveos`, `/bestie`, `/membook`, `/diwali`, `/dinner`, and private `/mohit/*` routes (`/mohit/account`, `/mohit/analytics`, `/mohit/auth`, `/mohit/start`, `/mohit/create`).
- **`public/sitemap.xml`:** Lists only 7 routes (root + 6 legal); omits `/mohit`, `/mohit/templates`, and `/mohit/templates/:slug` URLs.
- **Unreachable 404 status:** `/nonexistent/test-404` returns HTTP `200` with fallback envelope (`App.tsx:63`).
- **Structured data:** Zero `JSON-LD` (`Product`, `AggregateRating`, `FAQPage`, `Organization`) — *do NOT add `AggregateRating` until fake baseline review counts/reviews are removed!*

---

## 4. Test Setup & Config Audit

- **No unit/component test runner installed** (`package.json` has no `vitest`, `jest`, `playwright`, `cypress`, or `tsx`).
- `tests/anonymous_catalog_loading_test.mjs`: **6/6 passed** (via Node v24 `registerHooks`).
- `tests/module1_catalog_parity_test.mjs`: **PASS** (11/11 templates + Privacy Policy).
- `tests/phase2b_frontend_api_test.mjs` & `tests/phase2c_unlock_test.mjs`: fail under bare Node v24 (`ERR_MODULE_NOT_FOUND` on extensionless TS imports).
- `tsconfig.app.json` & `tsconfig.node.json` do not explicitly set `"strict": true`.
- `package.json:2` still carries old brand name `"name": "ptrexx"`.
- `vercel.json` defines SPA rewrite only (zero security headers — Hostinger uses `public/.htaccess`).
