# SmoochPage Phase 2.1 — Security & Consent Report

- **Admin Auth:** `public/api/email-admin.php` enforces `$admin = requireAdminUser($pdo);` before routing; all mutating actions write to `admin_audit_logs`.
- **Transactional vs Marketing Separation:**
  - New accounts default to `marketing_enabled = 0` (`email_preferences`).
  - `emailEngineCanSend()` enforces opt-in + unsuppressed status at **both** enqueue time and send time for `marketing` emails, while keeping `transactional` emails independent of marketing opt-outs.
- **GET-Safe One-Click Unsubscribe (`public/api/email-unsubscribe.php`):**
  - `GET ?token=...` renders a confirmation `<form method="POST">` without mutating database state (prevents accidental unsubscribe by email scanners or link prefetchers).
  - `POST` validates 48-char random hex tokens via SHA-256 (`unsubscribe_token_hash`), supports RFC 8058 `List-Unsubscribe-Post: List-Unsubscribe=One-Click`, returns neutral output without enumeration, and records `email_suppressions` (`scope = 'marketing'`).
- **Abandoned Cart Safeguards:** Enforces 24h per-user deduplication, cancels on order payment/failure/refund, cancels at send time if user paid via a newer order for the same item, and expires carts older than 7 days.
- **Template & Transport Safety:** `emailEngineRenderTemplate()` escapes `{{vars}}` via `htmlspecialchars(..., ENT_QUOTES, 'UTF-8')` and strips CRLF header injection; `<script>` tags are stripped on save; SMTP passwords never leave `loadAppConfig()`.
- **Cron Safety (`public/cron/process-email-queue.php`):** CLI preferred; HTTP calls require `hash_equals($cronSecret, $provided)`.
