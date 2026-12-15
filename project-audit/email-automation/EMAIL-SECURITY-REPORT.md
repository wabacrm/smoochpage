# SmoochPage Phase 2 — Security & Consent Report

- **Admin Auth:** `public/api/email-admin.php` enforces `$admin = requireAdminUser($pdo);` before routing; all mutating actions write to `admin_audit_logs`.
- **Transactional vs Marketing Separation:**
  - New accounts default to `marketing_enabled = 0` (`email_preferences`).
  - `emailEngineCanSend()` enforces opt-in + unsuppressed status at **both** enqueue time and send time for `marketing` emails, while keeping `transactional` emails independent of marketing opt-outs.
- **One-Click Unsubscribe (`public/api/email-unsubscribe.php`):** Uses 48-char random hex tokens stored as SHA-256 hashes (`unsubscribe_token_hash`), returns neutral confirmation without email enumeration, and adds to `email_suppressions` (`scope = 'marketing'`).
- **Template & Transport Safety:** `emailEngineRenderTemplate()` escapes `{{vars}}` via `htmlspecialchars(..., ENT_QUOTES, 'UTF-8')` and strips CRLF header injection; `<script>` tags are stripped on save; SMTP passwords never leave `loadAppConfig()`.
- **Cron Safety (`public/cron/process-email-queue.php`):** CLI preferred; HTTP calls require `hash_equals($cronSecret, $provided)`.
