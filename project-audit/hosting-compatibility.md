# SmoochPage — Hostinger Shared Hosting Compatibility Audit

**Verified Live Server Info:** `HTTP/2 200`, `platform: hostinger`, `panel: hpanel`, `alt-svc: h3=":443"`.

---

## 1. Compatibility Checklist

| Requirement | Hostinger Shared Hosting Support | Current Project Status / Action Needed |
| :--- | :--- | :--- |
| **PHP Version (8.1 / 8.2 / 8.3)** | Supported in hPanel -> Advanced -> PHP Configuration | Code uses PHP 8+ syntax (`fn()`, `Throwable`, `match` not used yet); passed `php -l` on PHP 8.4.16. **Verify hPanel PHP version is 8.1+ (NOT VERIFIED live).** |
| **Required PHP Extensions** | `pdo_mysql`, `curl`, `openssl`, `json`, `mbstring` are standard on Hostinger | Needed for MySQL PDO, Razorpay cURL, Firebase RS256 OpenSSL JWT verification, and PHPMailer SMTP. **Live extension list NOT VERIFIED.** |
| **Composer Dependencies (`vendor/`)** | Shared hosting works cleanly if `vendor/` is built in CI (GitHub Actions) and uploaded via FTP | Currently **no `composer.json` or `vendor/`**. Add `composer.json` (`firebase/php-jwt`, `phpmailer/phpmailer`) and run `composer install --no-dev` in GitHub Actions before FTP deploy. |
| **Public Document Root (`public_html`)** | Hostinger serves `/public_html` | `.github/workflows/deploy-hostinger.yml` deploys `./dist/` to FTP root `./` (which maps to the configured FTP root, typically `public_html`). Keep sensitive `config.php` protected or outside `public_html` if FTP root permits, or block direct access via `.htaccess`. |
| **Apache Rewrite Rules (`.htaccess`)** | Supported (`mod_rewrite`, `mod_headers`, `mod_deflate`) | `public/.htaccess` works (verified live CSP & cache headers on `/mohit`). **Must update CSP** to allow Firebase Auth & Google Sign-In domains. |
| **Database Connectivity (MySQL + phpMyAdmin)** | Supported (`localhost` MySQL via hPanel) | `db.php` uses `PDO` with `utf8mb4`. **Live `schema.sql` import & connection NOT VERIFIED.** |
| **HTTPS / SSL** | Active & verified live (`HTTP/2 200`, HSTS header active) | Working. |
| **Razorpay Webhook Accessibility** | Public HTTPS POST to `https://smoochpage.store/api/razorpay-webhook.php` | Accessible on Hostinger; **must fix signature verification** and configure `RAZORPAY_WEBHOOK_SECRET`. |
| **SMTP Emails** | Hostinger allows authenticated SMTP (e.g., `smtp.hostinger.com:465` SSL or `587` TLS, or external SMTP like Brevo/Resend/Gmail App Password) | Currently uses PHP `mail()` (`admin.php`), which is unreliable. Switch to **PHPMailer** over SMTP. **Live outbound SMTP port test NOT VERIFIED.** |
| **Cron Jobs / Background Tasks** | Supported in hPanel -> Advanced -> Cron Jobs (PHP CLI) | Not strictly needed at launch, except optional scheduled cleanup of expired rate-limits / abandoned `created` orders / cached JWKS keys. |
| **File Permissions & Uploads** | Standard `0755` dirs / `0644` files | `cards/.htaccess` & `orders/.htaccess` correctly deny HTTP access (`Require all denied`). Note: `dangerous-clean-slate: false` in FTP deploy preserves runtime directories, which is good, **but stale deleted build files are never cleaned up**. |

---

## 2. Hostinger-Specific Risks & Recommendations

1. **Protecting `config.php` and `vendor/`**:
   - Currently `dist/api/config.php` is inside the web root (`public_html/api/config.php`). If PHP ever fails to execute (misconfiguration), raw `.php` source could be exposed, or `.json` files in `api/` (`users.json`, `reviews.json`, `site-settings.json`) could be requested directly via HTTPS!
   - **Severity: High** — `public/api/.htaccess` does **not** exist yet to block direct HTTP access to `*.json`, `*.sql`, `config.php`, `db.php`, `lib/`, or `vendor/`!
   - **Fix**: Add `public/api/.htaccess` denying direct HTTP access to `.json`, `.sql`, `config.php`, `config.sample.php`, `db.php`, `composer.*`, `vendor/`, and `lib/`.
2. **No Node.js Runtime Needed on Hostinger**:
   - Because React/Vite compiles to static HTML/JS/CSS in GitHub Actions and PHP handles the backend API, Hostinger shared hosting runs everything natively without needing a VPS or Node.js server upgrade.
3. **Firebase JWKS Caching Without Redis**:
   - Shared hosting has no Redis/APCu guarantee. PHP can cache Google's public JWKS certificates in `sys_get_temp_dir()` (or a protected `api/cache/` folder) for 1–6 hours using file `mtime` + `curl`, keeping Firebase token verification fast (< 2ms locally) on Hostinger shared hosting.
