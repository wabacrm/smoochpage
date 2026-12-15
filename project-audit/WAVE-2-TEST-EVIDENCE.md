# SmoochPage — Wave 2 Test Evidence

- **Branch:** `fix/wave-2-customer-experience-mobile`
- **Base Commit:** `04d1e6b19ea274d08ba4899498118923ce445881`
- **Environment:** Local macOS workspace (`/Users/rexmedia/Downloads/smoochpage`) — **NOT GitHub Actions CI** (no CI workflow runs on this branch).

---

## 1. Static Checks & Production Build

| Check | Command | Result |
| --- | --- | --- |
| TypeScript | `npx tsc -b --noEmit` | **PASS** (0 errors) |
| Linter | `npm run lint` (`oxlint`) | **PASS** (`26 warnings and 0 errors` across `51 files`, `116 rules`, `143ms`) |
| Production Build | `npm run build` | **PASS** (`built in 627ms`) |
| PHP Syntax | `find public/api -maxdepth 2 -name "*.php" -exec php -l {} +` | **PASS** (`26` PHP files, no syntax errors detected — no PHP edits after run) |
| Secret Scan | `grep -EIn` on full Wave 2 `git diff` | **CLEAN** (no secrets/keys detected) |

---

## 2. Automated Test Suites (Local Execution)

### Node.js Test Suites (`node --test ...`) — **21 passed, 0 failed** (`255.66ms`)
- `tests/anonymous_catalog_loading_test.mjs`: **6 passed**
- `tests/fe014_checkout_lifecycle_test.mjs`: **3 passed**
- `tests/wave1_frontend_security_test.mjs`: **7 passed**
- `tests/wave2_ux_reliability_test.mjs`: **5 passed**
  1. `mobile viewport allows zoom and robots.txt protects all 11 recipient + private routes`
  2. `navbar breakpoints prevent 320px/768px overflow and mobile drawer links to /pricing`
  3. `fake social proof, static rating bars, and fake ContactPage/Review submit removed`
  4. `all 11 templates & recipient interactions meet reliability/a11y baseline`
  5. `checkout script timeout, payment.failed handler, and API timeout guards exist`

### Catalog Parity Check
- `node tests/module1_catalog_parity_test.mjs`: **PASS** (`11/11 templates` and Privacy Policy alignment verified)

### PHP Backend Test Suites — **183 passed, 0 failed**
| Suite | Result |
| --- | --- |
| `tests/module1_catalog_rate_limit_test.php` | **20 passed, 0 failed** |
| `tests/module1_monetisation_test.php` | **32 passed, 0 failed** |
| `tests/module1_remediation_test.php` | **25 passed, 0 failed** |
| `tests/phase2b_auth_test.php` | **16 passed, 0 failed** |
| `tests/phase2c_payment_test.php` | **24 passed, 0 failed** |
| `tests/phase2d_admin_smtp_test.php` | **10 passed, 0 failed** |
| `tests/wave1_backend_payload_coupon_test.php` | **56 passed, 0 failed** |

---

## 3. Browser / Responsive Viewport Verification — **PASS (Host-Verified on Local Preview)**

- **Origin:** `http://127.0.0.1:4174` (local static Vite preview of `dist/` only; `blocked_origins: none`, confirmed via `BROWSER_HOST_FACTS` for subagent `e74c1f5b-daaf-4242-9017-b7b79b139129`, `Model: "inherit"`).
- **Prior attempt note:** Earlier subagent `3eb17c6a-d453-441d-abd2-11834f40582f` (`Model: "flash"`) stopped with `429 RESOURCE_EXHAUSTED` and produced no `BROWSER_HOST_FACTS`; it is not counted as evidence.
- **Measurement method:** `page.evaluate` is unavailable in the browser sandbox, so overflow checks used `html.boundingBox().width`, `mouse.wheel(4000, 0)` horizontal scroll-shift probes (`hScrollShift = 0`), and visible element right-edge bounding-box scans.
- **Screenshots (host-verified `latest_screenshot`):**
  - Pass 1 (`/mohit` at `320×640`, Slide 2 settled): `browser_evidence/e74c1f5b-daaf-4242-9017-b7b79b139129/final_step_34.png`
  - Pass 2 (`/mohit/templates/for-my-princess` at `320×640`, post-fix): `browser_evidence/e74c1f5b-daaf-4242-9017-b7b79b139129/final_step_52.png`

| Route | Viewports Checked | Result | Key Observations |
| --- | --- | --- | --- |
| `/` (Legacy Creator Studio) | `320×640`, `375×812`, `768×1024`, `1280×800` | **PASS** | `hScrollShift = 0`, header buttons & category chips wrap cleanly with no clipping; `Pro` button not shown offline. |
| `/mohit` (Storefront Home) | `320×640`, `375×812`, `768×1024`, `1280×800` | **PASS** | `Sign in` single-line (`h=34–38px`), `0` `.m-proof-toast`, mobile drawer contains `Pricing` and closes cleanly, `⌘K` search empty state & reset verified, zero fabricated ratings after follow-up fix. |
| `/mohit/templates` | `320×640`, `768×1024`, `1280×800` | **PASS** | `hScrollShift = 0`, `11` templates, `?category=romance` (`4` cards) & `?category=birthday` (`1` card) URL filtering work, zero fabricated ratings after follow-up fix. |
| `/mohit/templates/for-my-princess` | `320×640`, `375×812`, `768×1024`, `1280×800` | **PASS** | `hScrollShift = 0`, jump nav single active underline including `"Templates"` after bottom scroll-spy fix, zero fake `4.9` / `410` / `saves` strings, `"No approved reviews yet · Write the first"`, `1–5★` options present, `ProUpgradeModal` fits cleanly at `1280×800` (`440×548`) and `375×812` (`339×650`) and closes cleanly. |
| `/mohit/demo/for-my-princess` | `375×812`, `1280×800` | **PASS** | `hScrollShift = 0`, phone-bezel iframe (`331×646` mobile / `374×634` desktop), CTA matches `₹49`. |
| `/mohit/create/for-my-princess` | `320×640`, `375×812` | **PASS** | `hScrollShift = 0`, clean signed-out gate with working Back link. |
| `/mohit/auth` | `375×812` | **PASS** | `hScrollShift = 0`, auth card fits vertically (`bottom=671 <= 812`). |
| `/pricing` | `320×640`, `1280×800` | **PASS** | `hScrollShift = 0`, readable tiers (`₹0`, `₹25 – ₹149`, `₹99/mo`, `₹249/mo`, `₹599/mo`). |
| `/contact` | `375×812` | **PASS** | `hScrollShift = 0`, `"Compose Email to Support"` triggers real `mailto:support@smoochpage.store?...` compose flow and renders `"Ready to Send in Your Email App"` with `"Open Email App"` / `"Edit Message"`. |
| `/sorry` | `320×640`, `375×812` | **PASS** | `hScrollShift = 0`, envelope opens cleanly. |
| `/bestie` | `320×640` | **PASS** | `hScrollShift = 0`, bucket-list toggle flips `aria-pressed="false" → "true"` with `"✓ "` checkmark. |
| `/membook` | `375×812` | **PASS** | `hScrollShift = 0`, envelope renders cleanly. |
| `/nonexistent/test-404` | `375×812`, `1280×800` | **PASS** | `hScrollShift = 0`, renders honest `"Page Not Found"` with `"Explore SmoochPage →"` (not fallback `"Sorry"` card). |

- **Console / Runtime Errors:** **0** `ConsoleErrors` or React runtime errors across both passes (`50` network requests on Pass 2, zero `4xx`/`5xx` or status `0`; `/api/*` returned Vite SPA HTML fallback `200`, expected without a local PHP backend).
- **Two Minor Cosmetic Notes (Low Priority, Non-Blocking):**
  1. Inside the `42px` `<select>` rating dropdown on `"Write a review"`, macOS Chromium renders the `5 ★` label slightly top-aligned even though outer control boxes share `centerY=536`.
  2. In `ProUpgradeModal` at `1280×800` (2-column input row), `"Email for receipt (optional)"` clips its trailing `)` (`375×812` stacks with full text).

---

## 4. Explicitly NOT Tested in Wave 2
- **`FE-017` production verification:** **PASS** (owner-verified in production: **3 active cards, 0 legacy fallback cards, 0 manual-check cards**).
- Signed-in interactive E2E flows against Firebase Auth + live MySQL (`MohitCreatePage` photo upload/publish, `MohitProductPage` review submission, `MohitAccountPage`, `MohitAnalyticsPage`, `AdminPage`).
- Real Razorpay Test Mode checkout & receipt rendering (pending `FE-014` authorization).
- Isolated MariaDB 12.3.4 coupon synchronization (`FE-006`).
- GitHub Actions CI checks (repository has no CI test workflow configured).
- Pre-existing legacy scripts (`tests/phase2b_frontend_api_test.mjs`, `tests/phase2c_unlock_test.mjs`) were not re-run in this batch (known to fail under bare Node v24 ESM).
