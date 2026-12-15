# SmoochPage Admin Panel 2.0 — API & Security

## 1. Authentication & Authorization
- `public/api/admin2.php` invokes `$admin = requireAdminUser($pdo);` before dispatching any action.
- Identity is verified server-side via Firebase ID Token (`Authorization: Bearer <token>`) and MySQL `users.role = 'admin'`.
- Zero `X-Admin-Pin` headers, hardcoded PINs, or `localStorage` auth bypasses exist.

## 2. Implemented Endpoints (`public/api/admin2.php`)
- `GET dashboard`, `GET global_search`, `GET customers`, `GET customer_detail`, `POST update_customer`
- `GET templates`, `POST update_template_meta`, `GET template_purchases`
- `GET orders`, `GET order_detail`, `GET payments`, `GET subscriptions`
- `GET coupons`, `POST save_coupon`, `GET reviews_feedback`, `POST bulk_moderate_reviews`
- `GET cards`, `POST toggle_card_status`, `GET reports`, `GET export_csv`, `GET audit_security`

## 3. Hardening Controls
- **No secret/PII leakage:** `password_hash`, `razorpay_signature`, `cards.payload_json`, `cards.passcode_hash`, SMTP passwords, and Razorpay secrets are never returned.
- **Role safety:** `admin2UpdateCustomer` blocks self-demotion and demoting the last remaining admin.
- **SQL LIKE escaping:** `admin2EscapeLike()` escapes `\`, `%`, `_` before parameterized `LIKE ? ESCAPE '\'` queries.
- **CSV formula injection protection:** `admin2SanitizeCsvCell()` prefixes cells starting with `=`, `+`, `-`, `@`, `\t`, or `\r` with `'`.
- **Audit trail:** Every mutating Admin 2.0 action and CSV export calls `recordAdminAuditLog()`.
