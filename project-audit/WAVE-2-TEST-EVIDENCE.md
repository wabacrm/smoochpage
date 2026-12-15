# SmoochPage — Wave 2 Test Evidence

- **Branch:** `fix/wave-2-customer-experience-mobile`
- **Base Commit:** `04d1e6b19ea274d08ba4899498118923ce445881`
- **Environment:** Local macOS workspace (`/Users/rexmedia/Downloads/smoochpage`) — **NOT GitHub Actions CI** (no CI workflow runs on this branch).

---

## 1. Static Checks & Production Build

| Check | Command | Result |
| --- | --- | --- |
| TypeScript | `npx tsc -b --noEmit` | **PASS** (0 errors) |
| Linter | `npm run lint` (`oxlint`) | **PASS** (`26 warnings and 0 errors` across `51 files`, `116 rules`, `154ms`) |
| Production Build | `npm run build` | **PASS** (`built in 933ms`) |
| PHP Syntax | `find public/api -maxdepth 2 -name "*.php" -exec php -l {} +` | **PASS** (`26` PHP files, no syntax errors detected) |
| Secret Scan | `grep -EIn` on full Wave 2 `git diff` | **CLEAN** (no secrets/keys detected) |

---

## 2. Automated Test Suites (Local Execution)

### Node.js Test Suites (`node --test ...`) — **21 passed, 0 failed** (`207.77ms`)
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

## 3. Browser / Responsive Viewport Verification — **BLOCKED (NOT HOST-VERIFIED)**

- **Attempted run:** Local Vite preview server started at `http://127.0.0.1:4174/` and delegated to browser subagent `3eb17c6a-d453-441d-abd2-11834f40582f` (`Model: "flash"`) to check `/`, `/mohit`, `/mohit/templates/for-my-princess`, `/nonexistent/test-404`, and `/contact` at `320×640`, `375×812`, `768×1024`, and `1280×800`.
- **Actual outcome:** Subagent terminated with `RESOURCE_EXHAUSTED (code 429): Resource has been exhausted (e.g. check quota)` before completion and returned **no** `BROWSER_HOST_FACTS` message.
- **Verification rule applied:** Partial output from the interrupted subagent is **not** counted as host-verified evidence. No model switch was performed automatically.
- **Action needed from owner:** Approve retrying browser verification with a different model (or deferring visual verification until quota resets / staging review).

---

## 4. Explicitly NOT Tested in Wave 2
- Signed-in interactive E2E flows against Firebase Auth + live MySQL (`MohitCreatePage` photo upload/publish, `MohitProductPage` review submission, `MohitAccountPage`, `MohitAnalyticsPage`, `AdminPage`).
- Real Razorpay Test Mode checkout & receipt rendering (pending `FE-014` authorization).
- Isolated MariaDB 12.3.4 coupon synchronization (`FE-006`).
- Production `payload['pc']` legacy-card query (`FE-017`).
- GitHub Actions CI checks (repository has no CI test workflow configured).
- Pre-existing legacy scripts (`tests/phase2b_frontend_api_test.mjs`, `tests/phase2c_unlock_test.mjs`) were not re-run in this batch (known to fail under bare Node v24 ESM).
