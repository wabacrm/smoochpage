# SmoochPage Domain Migration: Database and Storage Mapping

No database connection was opened during this audit. Table lists come from the code (`public/api/**`) and the migration scripts in `project-audit/*.sql`. Production row counts and exact production schema are **unverified**. No credential values appear in this document.

---

## 1. One database, shared by both experiences

There is **one** MySQL/MariaDB database. The classic studio and the `/mohit` storefront use the same PHP endpoints, so they already read and write the same tables. There is no separate "original application" database in the repository or the deployed files.

- **Connection:** `public/api/lib/db.php` (PDO singleton), called via `requireDbConnection()`. `public/api/db.php` is a thin wrapper.
- **Credentials source** (`public/api/lib/config.php`, first match wins):
  1. file named by env var `SMOOCHPAGE_CONFIG_PATH`
  2. `smoochpage-config.php` two directory levels above `api/` (outside the web root)
  3. `smoochpage-config.php` three levels above `api/`
  4. `api/config.php`, written by the deploy workflow from GitHub secrets `DB_HOST`, `DB_NAME`, `DB_USER`, `DB_PASS`
  5. environment variables
  Which of these is active in production is **unverified**. Live `/api/health.php` reports `"database":"connected"`.
- **Engine:** InnoDB, `utf8mb4_unicode_ci` (from migration scripts). Earlier reports name MariaDB on Hostinger.

**Migration impact:** a URL-only migration (recommended approach) needs **no** schema change, data change or credential change.

---

## 2. Tables

| Table | Purpose | Written by | Defined in |
|---|---|---|---|
| `users` | Firebase-linked accounts, admin flag, Pro flag | `auth-sync.php`, `lib/auth.php`, `users.php`, payments | `schema.sql`, phase-2a |
| `cards` | Published cards: `id`, `template_key`, `payload_json` (LONGTEXT, includes photos), `passcode_hash`, counters, owner | `card.php` | `schema.sql` / final DB |
| `gift_sessions` | Recipient open/visit/response events | `account.php?action=record_visit` | `schema.sql` |
| `orders` | Razorpay orders and status | `razorpay-*.php`, `lib/payments.php` | `schema.sql` |
| `purchases` | Fulfilled purchases | `lib/payments.php` | phase-2a |
| `template_entitlements` | Per-template ownership | `lib/payments.php` | module-1 |
| `credit_transactions` | Credit ledger | `lib/payments.php` | phase-2c |
| `subscriptions`, `subscription_plans`, `subscription_discount_reservations` | Creator plans and discount caps | `lib/payments.php`, `admin.php` | module-1 |
| `payment_reconciliations` | Failed or partial fulfilment queue | webhook, verify, `admin.php` | module-1 |
| `payment_webhook_logs` | Webhook audit | `razorpay-webhook.php` | phase-2a |
| `coupons`, `coupon_redemptions` | Promo codes | `lib/coupons.php`, `admin.php` | phase-2a |
| `templates` | Catalog (key, slug, price…) | `admin.php?action=save_template`, `lib/catalog.php` | phase-2a |
| `reviews` | Reviews and moderation | `reviews.php` | `schema.sql` |
| `feedbacks` | Live feedback | `account.php?action=feedback` | `schema.sql` |
| `site_settings` | Admin settings (tracking IDs, support email…) | `admin.php` | `schema.sql` |
| `email_logs` | Outbound email audit | `lib/mailer.php` | phase-2a |
| `admin_audit_logs` | Admin actions | `lib/audit.php` | phase-2a |
| `card_unlock_attempts` | Passcode brute-force limiter | `card.php` | module-1 |

### 2.1 Path-dependent data

| Data | Stores a URL or path? | Migration impact |
|---|---|---|
| `cards` | Stores `template_key` and `id`, **not** a URL. Recipient URLs are rebuilt at runtime as `{origin}/{template_key}/#c={id}` | None, as long as recipient routes stay at the root |
| `cards.payload_json` | Photos as `data:image/...;base64` (validated in `lib/card_payload.php`). May contain user-entered links | None |
| `email_logs` | May contain card URLs or subjects (code path `send_card_email` passes `card_url`) | Historic rows only; no action |
| `site_settings` | Tracking IDs, support email | None expected. **Read-only check recommended** for any value containing `/mohit` |
| `templates` | `template_key`, `slug` | Check that no `template_key` collides with new root segments (ROUTE-AND-URL-MAPPING.md C-3) |
| `orders.notes` / Razorpay notes | `platform: smoochpage.store` | None |

No filesystem paths are stored in the database as far as the code shows. Confirm with the read-only queries in §5.

---

## 3. File storage

| Storage | Location | Status |
|---|---|---|
| Uploaded photos | **Inside the DB** (`cards.payload_json`, base64 data URLs) | No upload directory exists; `/uploads/` is not used |
| Legacy JSON stores | `api/cards/*.json`, `api/orders/*.json` (pre-MySQL era) | Excluded from deploy; HTTP-denied. Whether files remain on the server is **unverified**. Preserve them; do not delete |
| Logs | `api/logs/*.log` | Excluded from deploy; HTTP-denied |
| Rate-limit and JWKS cache | `lib/rate_limit.php` and `lib/auth.php` use temp or cache storage (likely `sys_get_temp_dir()`) | Path does not depend on URL |
| Build assets | `assets/` | Replaced on every deploy |

---

## 4. Sessions and authentication state

- **No PHP sessions.** Every request is authenticated by a Firebase ID token (`Authorization: Bearer`), verified in `lib/auth.php` (issuer `https://securetoken.google.com/{project}`, audience = project ID).
- **Firebase client session** lives in the browser (IndexedDB/localStorage) and is **per origin**. The origin stays `https://smoochpage.store`, so every signed-in customer stays signed in.
- **localStorage keys** (`mohit_user_v1`, `mohit_notifications_v1`, `ptrexx_*`) are per origin, not per path. They survive the migration unchanged.
- Cookies: none set by the app for auth.

---

## 5. Shared-resource risks

| Risk | Detail | Mitigation |
|---|---|---|
| R-DB-1: two code versions writing one DB | If the classic studio were frozen with its **own** copy of the PHP backend (e.g. `/old/api/`), old payment, entitlement and coupon code (pre-Wave 1–3 fixes) would write to the same tables as the current code. This could corrupt entitlements, coupons and reconciliation | Keep **one** backend. The classic studio is a UI and keeps calling `/api/` |
| R-DB-2: copying the DB for `/old/` | A separate DB for the classic studio would split customers, purchases and cards | Do not split |
| R-DB-3: Razorpay webhook | One webhook URL points at one endpoint. A second backend would never receive webhooks | Keep `/api/razorpay-webhook.php` where it is |
| R-DB-4: reserved template keys | Admin could create a key that hijacks a root route | Server-side guard (code change in the execution phase) |

---

## 6. Preservation requirements

The URL migration must preserve, and the plan verifies:

| Asset | Where it lives | Preserved because |
|---|---|---|
| Customer accounts | Firebase + `users` | Origin and project unchanged; no DB change |
| Published cards and recipient links | `cards`; URLs `/{key}/#c=` | Recipient routes unchanged |
| Purchases, entitlements, payments | `orders`, `purchases`, `template_entitlements`, `credit_transactions`, `subscriptions`, `payment_*` | No DB change; `/api/` unchanged; webhook URL unchanged |
| Uploaded photos | inside `cards.payload_json` | No DB change |
| Classic templates and functionality | same bundle, `src/data/templates.ts`, `CreatorPage` | Served at `/old/` from the same build |

### 6.1 Read-only verification queries (run in the execution phase with a read-only DB user, or phpMyAdmin)

```sql
-- table inventory and approximate sizes
SELECT table_name, table_rows FROM information_schema.tables WHERE table_schema = DATABASE();
-- reserved-word collisions in templates
SELECT template_key, slug FROM templates
 WHERE template_key IN ('templates','demo','create','auth','start','account','analytics','old','mohit','admin','api','assets','about','pricing','privacy-policy','terms','refund-policy','contact');
-- any stored '/mohit' references in settings
SELECT setting_key FROM site_settings WHERE setting_value LIKE '%/mohit%';
-- baseline counts for pre/post comparison
SELECT (SELECT COUNT(*) FROM users) u, (SELECT COUNT(*) FROM cards) c, (SELECT COUNT(*) FROM orders) o,
       (SELECT COUNT(*) FROM purchases) p, (SELECT COUNT(*) FROM template_entitlements) e;
```

Column names in the queries (`setting_key`, `setting_value`) follow the code. Confirm against production before running.
