# SmoochPage 2.0 — Email Automation Architecture (Hostinger + PHPMailer)

> **Audit Scope**: Based on `public/api/lib/mailer.php`, `public/api/admin.php`, `public/api/auth-sync.php`, `public/api/razorpay-verify.php`, `public/api/razorpay-webhook.php`, and `project-audit/SMOOCHPAGE_FINAL_DATABASE.sql`.

---

## 1. Current Email Implementation Audit

### What Exists Today
- **Library**: PHPMailer `v7.5.0` installed via Composer in `public/api/vendor/`.
- **Core Mailer (`public/api/lib/mailer.php`)**:
  - `sendSmtpEmail()` loads SMTP host, port, username, password, encryption, and sender details from secure backend configuration (`config.php`) with **no** insecure `mail()` fallback.
  - `enforceEmailRateLimit()` protects against bursts.
  - Every attempt is logged in `email_logs`.
  - Pre-built HTML helper functions already exist in `mailer.php`:
    1. `sendWelcomeEmail()`
    2. `sendOrderConfirmationEmail()`
    3. `sendPaymentConfirmationEmail()`
    4. `sendPasswordResetNoticeEmail()`
    5. `sendCardShareEmail()`
    6. `sendAdminNotificationEmail()`

### Current Gaps
1. **Transactional Helpers Not Wired to Lifecycle Events**: Only `sendCardShareEmail()` and `sendAdminNotificationEmail()` are actively invoked from `public/api/admin.php`. `sendWelcomeEmail()`, `sendOrderConfirmationEmail()`, and `sendPaymentConfirmationEmail()` are not yet triggered automatically by `auth-sync.php`, `razorpay-verify.php`, or `razorpay-webhook.php`.
2. **Synchronous Execution Risk**: Sending SMTP emails inline during checkout verification or webhook handling adds 500ms–2500ms latency and risks PHP timeout or webhook retry loops if Hostinger SMTP temporarily throttles.
3. **No Event Queue or Retry Mechanism**: Failed SMTP sends are logged in `email_logs`, but there is no `email_queue` table or retry backoff.
4. **No Automated Retention / Countdown Reminders**: Features like incomplete card drafts, recipient card opened alerts, and upcoming Promises/Countdown reminders (`CountdownItem`, `PromiseItem`) have no background scheduler.
5. **No User Notification Preferences / Unsubscribe**: Marketing or reminder emails lack per-user opt-out tokens and `email_preferences` tracking.

---

## 2. Target Event-Driven Email Architecture (Hostinger Compatible)

Because Hostinger shared hosting does not provide persistent Node/Redis queue daemons, SmoochPage 2.0 should implement a **MySQL-backed Outbox Queue + Hostinger Cron Worker**:

```
[App Event: auth-sync / checkout / card-publish / recipient-open]
       │
       ▼
  Enqueue row into `email_queue` (status = 'pending', idempotency_key)
       │  (Fast <5ms MySQL INSERT; never blocks Razorpay webhook or user UI)
       ▼
  Hostinger Cron Job (every 2–5 mins: `php public/api/cron-email-worker.php`)
       ├── Acquires lightweight file/DB lock (prevents overlapping cron runs)
       ├── Claims batch of up to 20 `pending` jobs
       ├── Checks `email_preferences` (skips promotional/reminder if unsubscribed)
       ├── Sends via `sendSmtpEmail()` (PHPMailer)
       ├── Logs result in `email_logs`
       └── Marks `sent` or increments `attempts` with exponential backoff (`max_attempts = 3`)
```

---

## 3. Transactional & Lifecycle Email Catalog

| Trigger Event | Email Key | Priority | Recipient | Purpose & Key Variables |
| :--- | :--- | :--- | :--- | :--- |
| First-time `auth-sync.php` user creation | `welcome_user` | High | Sender | Welcome to SmoochPage, quick link to Studio & Free templates. |
| `razorpay-verify.php` or `razorpay-webhook.php` (`payment.captured`) | `payment_receipt` | Critical | Buyer | Order ID, Razorpay Payment ID, Plan/Template unlocked, Credits added, GST/support info. |
| Card published (`card.php` create/publish) | `card_published_backup` | High | Sender | Private backup of the share URL, slug, and reminder if PIN-protected. |
| Optional sender-requested delivery | `card_recipient_invite` | High | Recipient | "Someone special sent you a SmoochPage" with CTA link (never reveals PIN). |
| First recipient open (`gift_sessions` / `card.php` view) | `recipient_opened_alert` | Medium | Sender | Notifies sender when their partner first opens the envelope. |
| Partner submits reply (`PartnerReply`) | `partner_reply_received` | Medium | Sender | Prompts sender to return to their card/analytics to read her reply. |
| 24h after draft started without publish | `abandoned_draft_nudge` | Low | Sender | Gentle reminder to finish personalizing their saved draft (unsubscribe-aware). |
| 3 days before `CountdownItem` / `PromiseItem` date | `countdown_milestone_reminder` | Low | Sender | Reminds sender of upcoming anniversary/birthday/promise date. |
| Admin-triggered refund (`refund.processed`) | `refund_confirmation` | Critical | Buyer | Confirms refund initiation and timeline. |

---

## 4. Required Database Additions (Future Phase)

1. **`email_queue` Table**:
   - `id`, `idempotency_key` (UNIQUE, e.g., `payment_receipt:order_123`), `user_id`, `recipient_email`, `template_key`, `payload_json`, `priority`, `status` (`pending`, `processing`, `sent`, `failed`, `cancelled`), `attempts`, `next_attempt_at`, `last_error`, `created_at`, `sent_at`.
2. **`email_preferences` Table**:
   - `user_id` (PK/FK), `transactional_enabled` (always 1 for receipts/security), `activity_alerts_enabled` (default 1), `reminders_enabled` (default 1), `marketing_enabled` (default 1), `unsubscribe_token` (UNIQUE HMAC/random token), `updated_at`.
3. **`email_templates` Table** (optional Phase 2):
   - Allows Admin Panel 2.0 to edit subject lines and intro copy without redeploying `mailer.php`.

---

## 5. Hostinger Shared Hosting Limits & Safeguards

- **SMTP Hourly Quotas**: Hostinger Titan/Hostinger Email typically enforces hourly sending limits (e.g., 100–200 emails/hour on shared plans). The cron worker must enforce a configurable `max_per_run` (e.g., 15–20) and `max_per_hour` cap, prioritizing `Critical` (receipts) over `Low` (draft nudges).
- **Idempotency Keys**: Prevent duplicate emails when both `razorpay-verify.php` and `razorpay-webhook.php` fire for the same payment (`INSERT IGNORE` on `idempotency_key`).
- **One-Click Unsubscribe**: Every non-critical email (`activity_alerts`, `reminders`, `marketing`) must include a signed `unsubscribe_token` link pointing to `/api/email-unsubscribe.php?token=...` (returning a clean confirmation page without requiring login).
- **Secrets & Error Hygiene**: Keep using `config.php` outside public HTTP access; sanitize PHPMailer exceptions before storing in `email_queue.last_error` or `email_logs`.
