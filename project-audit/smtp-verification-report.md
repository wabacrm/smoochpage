# SmoochPage — SMTP Verification Report

**Audit Date:** 2026-12-14  
**Environment:** Live Production (`https://smoochpage.store`) + Local `tests/phase2d_admin_smtp_test.php`  
**Phase Status:** Phase 1 Read-Only Audit Complete; **Phase 2 Controlled Live Test Awaiting User Approval**.

---

## 1. Phase 1 — Read-Only Audit Matrix (`PASS` / `FAIL` / `NOT TESTED`)

| # | Check | Status | Evidence & Notes |
| :--- | :--- | :--- | :--- |
| 1 | **SMTP configuration loaded securely from backend config** | **PASS** | `public/api/lib/mailer.php` (`sendSmtpEmail`) loads `smtp_host`, `smtp_port`, `smtp_user`, `smtp_pass` strictly from `loadAppConfig()` (`smoochpage-config.php` or `.htaccess`-protected `api/config.php`). |
| 2 | **PHPMailer uses authenticated SMTP** | **PASS** | `phpmailer/phpmailer` `v7.5.0` installed via Composer; `$mail->isSMTP()` and `$mail->SMTPAuth = true` enforced. |
| 3 | **TLS/SSL configuration matches configured port** | **PASS** | Port `465` uses `PHPMailer::ENCRYPTION_SMTPS` (SSL); other ports (e.g. `587`) use `PHPMailer::ENCRYPTION_STARTTLS` (TLS). |
| 4 | **Sender address and sender name consistency** | **PASS** | `$mail->setFrom($fromEmail, 'SmoochPage Studio')` uses validated `$smtp_user` (or `support@smoochpage.store` if `$smtp_user` is not an email address). |
| 5 | **SMTP credentials never reach frontend JS** | **PASS** | `deploy-hostinger.yml` excludes `SMTP_*` from `npm run build`, and bundle scan confirmed zero SMTP credentials in `dist/assets/*.js`. |
| 6 | **Authentication & authorization enforced on email endpoints** | **PASS** | `send_card_email` requires `requireFirebaseUser($pdo)`. `send_email` requires `requireAdminUser($pdo)`. Live unauthenticated `POST` to both endpoints returned **`HTTP 401`** (`missing_token`). |
| 7 | **Rate limits enforced** | **PASS** | `enforceEmailRateLimit($pdo, $user['id'], 10)` limits `send_card_email` to 10 emails/hour per authenticated user (`HTTP 429 rate_limited`). |
| 8 | **`email_logs` records delivery attempts & outcomes** | **PASS** *(Local Suite)* / **NOT TESTED** *(Live)* | `sendSmtpEmail()` inserts `'queued'`, then updates `'sent'` or `'failed'` with sanitized `error_message`. Verified in `tests/phase2d_admin_smtp_test.php`; live `email_logs` table requires Phase 2 live test. |
| 9 | **Errors do not reveal SMTP passwords or sensitive details** | **PASS** | Failures return generic `'Email delivery is temporarily unavailable'` / `'Email could not be delivered right now'`; detailed errors go only to `email_logs` / private `api-error.log`. Verified in `phase2d_admin_smtp_test.php`. |
| 10 | **No insecure PHP `mail()` fallback exists** | **PASS** | Codebase scan in `phase2d_admin_smtp_test.php` confirmed zero `mail()` calls in `src/` and `public/api/`. |

---

## 2. Phase 2 — Controlled Live SMTP Test Plan (Awaiting Your Approval)

No test email has been sent. Once you approve:
- **Intended Endpoint:** `POST https://smoochpage.store/api/admin.php?action=send_email` (using your authenticated Firebase Admin account on `/admin` -> **Email & WA** tab, or via an authorized admin test).
- **Intended Recipient:** Your own administrator email address (please confirm the exact email address you want to test with).
- **Verification After Send:**
  1. Confirm `send_email` returns HTTP `200` `{"ok":true,"sent":true,"log_id":"eml_..."}`.
  2. Confirm the email arrives in your inbox from `SmoochPage Studio` (`SMTP_USER`).
  3. Confirm `email_logs` in phpMyAdmin shows `status = 'sent'` and `admin_audit_logs` records `send_admin_email`.
