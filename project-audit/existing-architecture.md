# SmoochPage — Existing Architecture

---

## 1. High-Level Stack

- **Frontend**: React `^19.3.1`, React Router DOM `^7.18.7`, TypeScript `~7.0.2`, Vite `^8.4.0`, `lucide-react`, `lz-string`, `qrcode.react`.
- **Backend**: Procedural PHP (tested locally with PHP `8.4.16`; no framework, no Composer, no `vendor/` directory).
- **Database**: MySQL (via PDO in `public/api/db.php`) with automatic silent fallback to local JSON files (`users.json`, `reviews.json`, `site-settings.json`, `cards/*.json`, `orders/*.json`).
- **Hosting & CI/CD**: Hostinger shared hosting (`platform: hostinger`, `panel: hpanel`), deployed via `.github/workflows/deploy-hostinger.yml` using `SamKirkland/FTP-Deploy-Action@v4.3.5` on push to `main`.

---

## 2. Frontend Architecture (`src/`)

### Routing (`src/App.tsx`)
- **Classic Studio**: `/` (`CreatorPage`)
- **Legal & Payment Gateway Pages**: `/about`, `/pricing`, `/privacy-policy`, `/terms`, `/refund-policy`, `/contact` (`LegalPages.tsx`)
- **Admin Dashboard**: `/admin` (`AdminPage.tsx`)
- **Modern Storefront (`/mohit`)**:
  - `/mohit` (`MohitHomePage`)
  - `/mohit/templates` (`MohitTemplatesPage`)
  - `/mohit/templates/:slug` (`MohitProductPage`)
  - `/mohit/demo/:slug` (`MohitDemoPage`)
  - `/mohit/create/:slug` (`MohitCreatePage`)
  - `/mohit/auth`, `/mohit/start` (`MohitAuthPage`)
  - `/mohit/account` (`MohitAccountPage`)
  - `/mohit/analytics/:id` (`MohitAnalyticsPage`)
- **Recipient Card Routes**: `/sorry/*`, `/miss/*`, `/thanks/*`, `/bday/*`, `/love/*`, `/cheer/*`, `/loveos/*`, `/bestie/*`, `/membook/*`, `/diwali/*`, `/dinner/*`, and `/:templateParam/*` (`RecipientPage`).

### Client State & Storage
Heavy reliance on `localStorage` as a source of truth:
- `mohit_user_v1`: Stores logged-in user object (`{ id?, name, email, phone?, verified? }`).
- `ptrexx_pro_license_v1`: Stores Razorpay payment license `{ plan, orderId, paymentId, proToken, creditsLeft, purchasedAt }`.
- `ptrexx_payment_history_v1`: Stores client-side payment history array.
- `ptrexx_card_history_v1`: Stores created card URLs/payloads.
- `ptrexx_admin_config_v1`: Stores admin settings including the admin PIN in plain text!

---

## 3. Backend Architecture (`public/api/`)

All backend endpoints are standalone `.php` scripts with no shared router, no middleware, and no centralized auth/session layer:

| File | Responsibility | Storage Used |
| :--- | :--- | :--- |
| `db.php` | Creates singleton `PDO` connection from `config.php` or env vars; returns `null` on failure | MySQL |
| `config.sample.php` | Template for `config.php` (real `config.php` is generated in GitHub Actions) | PHP array |
| `schema.sql` | Defines 7 MySQL tables (`users`, `cards`, `orders`, `gift_sessions`, `reviews`, `feedbacks`, `site_settings`) | MySQL |
| `users.php` | Register, login, OAuth upsert, and admin user list / toggle_pro / delete | MySQL `users` or `users.json` |
| `account.php` | Fetch user gifts & orders by email, update user name, record card visits, fetch analytics, save feedback | MySQL or `orders/*.json` |
| `card.php` | Save (`POST`) and fetch (`GET`) card JSON payloads | MySQL `cards` or `cards/*.json` |
| `razorpay-order.php` | Creates Razorpay order via cURL with server-side plan price + coupon calculation | MySQL `orders` + `orders/*.json` |
| `razorpay-verify.php` | Verifies Razorpay HMAC signature, marks order `paid`, sets `users.is_pro = 1`, returns `pro_token` | MySQL `orders`/`users` + `orders/*.json` |
| `razorpay-webhook.php` | Receives Razorpay webhook events (`payment.captured`, `order.paid`) and updates order status | MySQL `orders` + `orders/*.json` |
| `reviews.php` | Public approved review list, public review submission, admin moderation | MySQL `reviews` or `reviews.json` |
| `admin.php` | Public settings, coupon validation, `send_card_email`, admin stats, save settings, delete card, send email | MySQL or `site-settings.json` / dirs |

---

## 4. Deployment Architecture (`.github/workflows/deploy-hostinger.yml` & `public/.htaccess`)

- **Build**: GitHub Actions checks out `main`, runs `npm ci` and `npm run build` (outputs to `dist/`).
- **Secret Injection**: Writes `dist/api/config.php` using GitHub Secrets (`RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, `RAZORPAY_WEBHOOK_SECRET`, `DB_HOST`, `DB_NAME`, `DB_USER`, `DB_PASS`).
- **Upload**: FTP deploy uploads `./dist/` to Hostinger document root (`./`) with `dangerous-clean-slate: false`.
- **Apache Rules (`public/.htaccess`)**: Forces HTTPS, routes SPA paths to `/index.html`, sets security headers (`CSP`, `HSTS`, `X-Frame-Options`, `X-Content-Type-Options`), caches hashed assets for 1 year, and disables cache on `index.html`.
