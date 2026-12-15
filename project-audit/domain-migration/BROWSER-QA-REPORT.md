# Browser QA Report

## Setup
- Production build (`dist/`) served by a throwaway local **Apache 2.4.67** with TLS and `AllowOverride All`, so the real `public/.htaccess` rules were exercised.
- Headless Google Chrome via Playwright. API calls mocked at the network layer (no PHP/MySQL locally): `public_settings` returns test tracker ids, card fixtures for recipient pages, everything else 401. Tracker scripts (GA4, Meta, Clarity) intercepted and recorded, never loaded from the internet.
- Viewports: 320, 375, 768, 1024, 1280, 1440 (height 900). 15 pages × 6 widths = 90 page loads.

## Results
| Page | Expected content | robots | canonical | Tracker requests |
|---|---|---|---|---|
| `/` storefront | yes | index | `/` | 3 (public) |
| `/templates` | yes | index | `/templates` | 3 |
| `/templates/loveflix` | yes | index | `/templates/loveflix` | 3 |
| `/demo/loveflix` | yes | index | `/demo/loveflix` | 3 |
| `/old/`, `/old` (classic studio) | yes ("Ek pyara sa message bhejo") | noindex | `/` | 0 |
| `/auth` | yes | noindex | `/` | 0 |
| `/account` signed out | sign-in prompt | noindex | `/` | 0 |
| `/notifications` signed out | sign-in prompt | noindex | `/` | 0 |
| `/create/loveflix` signed out | sign-in prompt | noindex | `/` | 0 |
| `/pricing`, `/about` | yes | index | own path | 3 |
| `/love/#c=abc12345` (stored card) | envelope "To: Aditi / From: Rohan"; visit recorded | noindex | `/` | 0 |
| `/love/#c=lockd1234` (locked card) | passcode lock with hint | noindex | `/` | 0 |
| `/love/#m=…` (legacy inline link) | renders | noindex | `/` | 0 |

- Horizontal overflow: **0 px** on all 90 loads.
- Console errors (excluding expected 401s from mocks): **none**.
- One flaky content check at 320px on `/` (text read before first render); re-run confirmed the storefront renders at 320px.

## Legacy redirects in the browser
| Opened | Landed on |
|---|---|
| `/mohit` | `/` |
| `/mohit/templates?category=birthday#top` | `/templates?category=birthday#top` |
| `/mohit/templates/loveflix` | `/templates/loveflix` |
| `/mohit/account?tab=payments` | `/account?tab=payments` |

## Analytics gating during SPA navigation
Start on `/` (3 tracker scripts loaded), then client-side navigation:
- → `/account`: `window['ga-disable-G-QATEST123'] === true`, `clarity('stop')` called, no Meta PageView.
- → `/templates`: GA re-enabled (`false`), `clarity('start')` called.

## Classic studio links
`/old/` exposes only `/about`, `/pricing`, `/privacy-policy`, `/terms`, `/refund-policy`, `/contact`, `/admin` as static links; no `/mohit` links.

## Not verified
- Signed-in flows (create, publish, checkout, account, notifications list with data, review form): need a Firebase session and live API.
- Real hcdn/Hostinger behaviour; real tracker providers.
- Screenshots (375 and 1280 for each page) are kept outside the repo as working evidence and were shared in the thread.
