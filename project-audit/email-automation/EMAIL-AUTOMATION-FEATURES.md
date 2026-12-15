# SmoochPage Phase 2 — Automation Features & Admin Center

## 1. Email & Automation Center (`src/admin/components/EmailAutomationCenter.tsx` + `public/api/email-admin.php`)
Integrated into Admin Panel 2.0 under **Email & Automation**:
- **Overview:** Total/today SMTP sent, failed logs, queue status breakdown, active rules, opted-in count, suppressed count, and non-secret SMTP/cron status.
- **Queue & Logs:** Search/filter `email_queue` (`pending`, `processing`, `sent`, `failed`, `suppressed`, `cancelled`), retry failed/cancelled jobs, cancel pending jobs.
- **Templates:** Edit subject, HTML, and plain-text fallback; safe sandboxed HTML preview (`sandbox=""`); explicit-recipient `[TEST]` send.
- **Automation Rules:** Enable/disable rules and inspect sent/failed counters.
- **Abandoned Carts:** Inspect open `created` checkout orders and reminder status; auto-cancelled on payment/failure/refund.
- **Campaigns:** Target strictly opted-in, unsuppressed subscribers with explicit confirmation modal.
- **Subscribers & Suppression:** Manage `email_preferences` and inspect `email_suppressions`.
