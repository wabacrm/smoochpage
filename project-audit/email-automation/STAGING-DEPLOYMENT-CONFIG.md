# SmoochPage — Isolated Staging Deployment Configuration

## 1. Staging Safeguards Implemented in Code
- **`assertStagingDatabaseGuard()` (`public/api/lib/db.php`):** When `app_env === 'staging'`, refuses any database name other than `u633762037_test` (blocks `u633762037_db`).
- **Dry-Run SMTP (`public/api/lib/mailer.php`):** When `email_dry_run === true` (`EMAIL_DRY_RUN=1`), `sendSmtpEmail()` records `dry_run_mode: no SMTP dispatched` in `email_logs` and returns success without opening any SMTP connection.
- **Template Config (`public/api/config.staging.example.php`):** Safe, secret-free staging configuration template pointing exclusively to `u633762037_test`.

## 2. External Step Required Only When Enabling Live Staging Subdomain
1. In Hostinger hPanel, create subdomain `staging.smoochpage.store` pointing to a separate directory (e.g. `public_html/staging`) — never `public_html/` production.
2. Place a copy of `public/api/config.staging.example.php` outside staging webroot (e.g. `/home/<USER>/smoochpage-staging-config.php`) with `u633762037_test` user/password and Razorpay **Test Mode** keys (`rzp_test_*`), keeping `email_dry_run => true`.
3. Set `SMOOCHPAGE_CONFIG_PATH=/home/<USER>/smoochpage-staging-config.php` (or Apache `SetEnv` in staging `.htaccess`).
4. Ensure your Firebase admin account exists in `u633762037_test.users` with `role = 'admin'`, then test `/admin` and `Email & Automation` on `https://staging.smoochpage.store`.
