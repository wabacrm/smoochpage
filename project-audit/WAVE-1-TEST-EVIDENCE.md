# SmoochPage Wave 1 — Test Evidence

**Branch:** `fix/wave-1-security-data-checkout-hardening`  
**Date:** 2026-12-14  
**Environment:** Local machine (macOS, Node v24.22.2, PHP CLI with PDO SQLite, Vite 8.4.2 preview on `127.0.0.1:4173`). Zero production mutations performed.

---

## 1. Automated Frontend & Build Checks

| Command | Result | Details |
|---|---|---|
| `npx tsc -b --noEmit` | PASS | 0 TypeScript errors |
| `npm run lint` (`oxlint`) | PASS | 23 pre-existing warnings, 0 errors (zero warnings in new `src/utils/url.ts` and `src/components/ProUpgradeModal.tsx`) |
| `npm run build` | PASS | Built `dist/` cleanly in 860 ms (48 assets) |
| `node --test tests/wave1_frontend_security_test.mjs` | PASS | **7 passed, 0 failed** (`FE-001`, `FE-002`, `FE-003`, `FE-005`, `FE-015`, `FE-017`) |
| `node --test tests/anonymous_catalog_loading_test.mjs` | PASS | **6 passed, 0 failed** |
| `node tests/module1_catalog_parity_test.mjs` | PASS | 11/11 template parity & Privacy Policy check passed |

### Pre-Existing Legacy Test Harness Limitation (Unchanged, Not Introduced by Wave 1)
- `node tests/phase2b_frontend_api_test.mjs` — fails with `ERR_MODULE_NOT_FOUND` on extensionless TS import `./firebase` under bare Node v24 ESM resolver (no `registerHooks` shim in that older script).
- `node tests/phase2c_unlock_test.mjs` — fails with `ERR_MODULE_NOT_FOUND` on extensionless TS import `../lib/api` under bare Node v24 ESM resolver.

---

## 2. Automated PHP Syntax & Backend Tests

| Command | Result | Details |
|---|---|---|
| `find public/api -maxdepth 2 -name "*.php" -exec php -l {} +` | PASS | **26/26** PHP files syntax-clean |
| `php tests/wave1_backend_payload_coupon_test.php` | PASS | **31 passed, 0 failed** (`FE-004`, `FE-006`, `FE-017`) |
| `php tests/phase2b_auth_test.php` | PASS | **16 passed, 0 failed** |
| `php tests/phase2c_payment_test.php` | PASS | **24 passed, 0 failed** |
| `php tests/phase2d_admin_smtp_test.php` | PASS | **10 passed, 0 failed** |
| `php tests/module1_catalog_rate_limit_test.php` | PASS | **20 passed, 0 failed** |
| `php tests/module1_monetisation_test.php` | PASS | **32 passed, 0 failed** |
| `php tests/module1_remediation_test.php` | PASS | **25 passed, 0 failed** |

### Real Bugs Caught & Fixed During Testing
1. `public/api/lib/card_payload.php` initially declared a fallback `sanitizeStringInput()`, causing a fatal redeclaration error when `response.php` loaded after it. Fixed by replacing the fallback with `require_once __DIR__ . '/response.php';`.
2. `public/api/lib/coupons.php` initially ran `strtoupper(preg_replace('/[^A-Z0-9_-]/', '', $rawCode))`, which stripped lowercase letters before uppercasing (turning `'love20'` into `'20'`). Fixed to `preg_replace('/[^A-Z0-9_-]/', '', strtoupper($rawCode))`.

---

## 3. Secret & Legacy Reference Scans

- `grep -rnE "buildSmartShareUrl|Instant Pro Pass" src/` → **CLEAN** (0 remaining references).
- Secret scan across `src/`, `dist/`, `public/api/lib/card_payload.php`, `public/api/lib/coupons.php`, `tests/wave1_*`:
  - Only env-var lookup identifiers appear in `dist/api/lib/config.php` and `dist/api/config.sample.php` (`getenv('DB_PASS')`, `getenv('RAZORPAY_KEY_SECRET')`, `getenv('SMTP_PASS')`). Zero secret values found. Zero backend secret references in `dist/assets/`.

---

## 4. Local Browser Verification (`http://127.0.0.1:4173` — Read-Only Vite Preview)

Verified via headless browser subagent (no external sites visited; host-verified origin `http://127.0.0.1:4173`):

### Initial Pass (Exposed Real Modal Positioning Bug + Free Coupon Hint)
- `/mohit/templates/for-my-princess` (`1280x800`): `"Buy Template (₹49)"` displayed; `"Instant Pro Pass"` absent.
- Opening `role="dialog"` rendered fully styled modal (`440 × 540.77 px`), clearable Name/Email inputs (no snap-back), `Escape` closed cleanly.
- **Bug found:** Modal opened at `y = 1097.10 px` (offscreen at scroll `y = 0`) due to `.m-fade-in`'s `transform: translateY(0)` containing block.
- **Bug found:** Free template `/mohit/templates/birthday-special` still displayed `"Use code LOVE20 at checkout for 20% off"`.
- **Responsive check with modal open:** `1280px`, `430px`, `375px` had zero horizontal overflow; `320x640` had `24.5px` horizontal overflow on the underlying page while the modal card itself (`284px`) fit inside `320px`.
- **Note:** `/mohit/templates/loveflix` uses a custom dark Loveflix showcase page (`Create yours · from ₹149`) rather than the standard product buy card.

### Re-Check After `createPortal(..., document.body)` + `z-index: 1000` + Free Hint Fix
- `/mohit/templates/for-my-princess` (`1280x800`, scrolled at `y = 0`):
  - Backdrop (`body > div`) covered `0..1280 × 0..800`.
  - `.m-fade-in [role="dialog"]` count = `0`; direct portal under `document.body`.
  - `role="dialog"` opened immediately dead-center: `x = 420`, `y = 126.12`, `width = 440`, `height = 547.77`, `bottom = 673.88`.
  - `Escape` closed the modal (`1 -> 0`).
  - **0 console JS errors**.
- `/mohit/templates/birthday-special` (`1280x800`):
  - `"Buy Template"` count = `0`, `"Instant Pro Pass"` count = `0`, `"Use code LOVE20"` count = `0`.
  - Host-verified screenshot captured: `final_step_33.png`.

Local Vite preview server was terminated cleanly after verification.
