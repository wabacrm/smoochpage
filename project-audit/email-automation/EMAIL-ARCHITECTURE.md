# SmoochPage Phase 2 — Email Automation Architecture

## 1. Existing Transport Preserved
- **PHPMailer (`v7.5.0`)** in `public/api/lib/mailer.php` (`sendSmtpEmail()`), supporting SMTPS port `465` and STARTTLS port `587` via `loadAppConfig()` with `email_logs` persistence and zero PHP `mail()` fallback.

## 2. New Event-Driven Queue Architecture
- **Core Engine (`public/api/lib/email_engine.php`):**
  - `emailEngineDispatchEvent()`: Evaluates active `email_automation_rules`, renders `email_templates` (`{{var}}`), and inserts idempotent jobs (`rule_key:event_id`) into `email_queue`. Never throws or blocks checkout/auth.
  - `emailEngineProcessQueue()`: Uses atomic per-job worker leases (`worker_token`, `lease_expires_at`), recovers stale leases, prioritizes `transactional` over `marketing`, checks send-time consent/suppression (`emailEngineCanSend()`), and releases DB locks before calling `sendSmtpEmail()`.
  - Exponential retry backoff (`60s`, `300s`, `900s`, `1800s`) up to `max_attempts`.
- **Cron Worker (`public/cron/process-email-queue.php`):** CLI-first with `flock()` lockfile and bounded batch size (`25` CLI / `15` HTTP with `CRON_SECRET`).
