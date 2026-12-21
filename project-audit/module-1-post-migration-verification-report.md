# SmoochPage Module 1 — Post-Migration Verification Report

**Status:** **PENDING DIRECT DB QUERY RESULTS** *(Live HTTP API confirms `templates` & `subscription_plans` migrated cleanly with `source: "mysql"`, but full phpMyAdmin `information_schema` and legacy-order row checks are NOT yet verified.)*  
**Migration Reported By User:** `module-1-database-migration.sql` imported via phpMyAdmin (14 queries executed, 0 SQL errors).  
**Safety Mode:** Strictly read-only — zero write SQL executed, zero files altered outside these two verification deliverables, zero credentials exposed.

---

## 1. Confirmed by Actual Live Production Checks (Read-Only HTTP)

Executed with standard browser `User-Agent` against `https://smoochpage.store`:

| Check | Endpoint | Expected | Actual | Status |
|---|---|---|---|---|
| **API & DB Connectivity** | `GET /api/health.php` | HTTP `200`, `database: "connected"` | HTTP `200`, `{"ok":true,"service":"smoochpage-api","database":"connected","timestamp":1797258923}` | **CONFIRMED** |
| **Catalog Source Switched to MySQL** | `GET /api/templates.php` | HTTP `200`, `"source": "mysql"`, `"total": 11` | HTTP `200`, `"source": "mysql"`, `"total": 11` *(was `"default_seed"` pre-migration)* | **CONFIRMED** |
| **All 11 Canonical Templates** | `GET /api/templates.php` | 4 free (`₹0`), 7 paid (`₹25`–`₹149`), all `is_active: true` | Exact 11 rows returned (`for-my-princess` ₹49, `birthday-special` ₹0, `loveflix` ₹149, `sweet-proposal` ₹69, `best-friend-box` ₹49, `memory-book` ₹59, `diwali-lights` ₹49, `seal-todo-sorry` ₹0, `miss-you-closer` ₹25, `thank-you-note` ₹0, `cheer-up-hug` ₹0) | **CONFIRMED** |
| **3 Subscription Plans & NULL Caps** | `GET /api/templates.php` | Starter ₹99/15%/5, Pro ₹249/20%/20, Premium ₹599/25%/75; all caps `null` / `cap_configured: false` | Exact 3 plans returned; all report `monthly_discount_cap_inr: null`, `monthly_discount_cap_paise: 0`, `cap_configured: false` | **CONFIRMED** |
| **Legacy Plans Exposed** | `GET /api/templates.php` | `pro_card` ₹49, `couple_bundle` ₹149, `lifetime_vip` ₹299 | Exact 3 legacy plans returned | **CONFIRMED** |
| **Protected Backend Paths** | `/api/config.php`, `/api/db.php`, `/api/lib/auth.php`, `/api/vendor/` | HTTP `403` | All returned HTTP `403` | **CONFIRMED** |
| **Unauthenticated Protected APIs** | `/api/account.php?action=summary`, `/api/admin.php?action=dashboard` | HTTP `401` | Both returned HTTP `401` | **CONFIRMED** |

---

## 2. Confirmed by Source-Code Inspection & Local Regression Tests

### PHP Query ↔ Migration Schema Cross-Check
Cross-checked `project-audit/module-1-database-migration.sql` (lines 1–357) against every SQL statement in `public/api/*.php` and `public/api/lib/*.php`:
- `templates` (`catalog.php`, `admin.php`, `payments.php`): all base columns + 15 added storefront metadata columns match.
- `subscription_plans` (`payments.php`, `admin.php`): `plan_code`, `name`, `price_inr`, `billing_interval`, `discount_percent`, `monthly_redemption_limit`, `monthly_discount_cap_inr`, `is_active`, `sort_order`, `created_at`, `updated_at` match.
- `subscriptions` (`payments.php`): all 16 columns match.
- `subscription_discount_reservations` (`payments.php`): all 8 columns match.
- `template_entitlements` (`payments.php`): all 8 columns match.
- `payment_reconciliations` (`payments.php`, `admin.php`): all 18 columns (including `lease_token`, `lease_expires_at`) match.
- `card_unlock_attempts` (`rate_limit.php`): all 7 columns match.
- `orders` (`payments.php`, `razorpay-order.php`, `razorpay-webhook.php`): expanded `status` ENUM + 6 new columns match.
- `cards` (`card.php`): `entitlement_source` matches.
- **Note on statement count**: `module-1-database-migration.sql` contains 13 semicolon-terminated active SQL statements; phpMyAdmin commonly reports 14 queries executed due to session/delimiter parsing. Still verify all 6 tables directly via SQL script below.

### Local Read-Only / In-Memory Automated Regression Suite (Exit Code `0`)
| Command | Exit Code | Result |
|---|---:|---|
| `find public/api -maxdepth 2 -name "*.php" -exec php -l {} +` | `0` | 24/24 PHP files passed syntax lint |
| `php tests/phase2b_auth_test.php` | `0` | 16 passed, 0 failed |
| `php tests/phase2c_payment_test.php` | `0` | 24 passed, 0 failed |
| `php tests/phase2d_admin_smtp_test.php` | `0` | 10 passed, 0 failed |
| `php tests/module1_catalog_rate_limit_test.php` | `0` | 20 passed, 0 failed |
| `php tests/module1_monetisation_test.php` | `0` | 32 passed, 0 failed |
| `php tests/module1_remediation_test.php` | `0` | 25 passed, 0 failed |
| `node tests/module1_catalog_parity_test.mjs` | `0` | Passed (11/11 catalog parity + Privacy Policy) |

*(Note: No real payments, refunds, or production customer mutations were executed.)*

---

## 3. Not Yet Verified (Awaiting phpMyAdmin Read-Only Script Output)

Because this environment does not hold direct MySQL/phpMyAdmin access to `u633762037_db`, the following items **cannot** be marked verified from HTTP alone and MUST be checked by running `project-audit/module-1-post-migration-verification.sql` in phpMyAdmin:

- [ ] Total table count equals `21` (`15` existing + `6` new).
- [ ] All 6 new tables exist with `ENGINE = InnoDB` and `TABLE_COLLATION = utf8mb4_unicode_ci`.
- [ ] Exact column definitions & defaults for `subscriptions`, `subscription_discount_reservations`, `template_entitlements`, `payment_reconciliations` (including `lease_token` and `lease_expires_at`), and `card_unlock_attempts`.
- [ ] All 15 metadata columns on `templates` physically present (`category_label` through `best_for_json`).
- [ ] `orders.status` ENUM physically includes `'reconciliation_required'`, plus all 6 new `orders` columns (`order_type`, `original_amount_paise`, `subscription_id`, `subscription_plan_code`, `subscription_discount_paise`, `discount_source`).
- [ ] `cards.entitlement_source` physically present (`ENUM('free_template','template_purchase','legacy_credit') NULL`).
- [ ] All 9 foreign keys and all unique/secondary indexes exist with expected `UPDATE_RULE` / `DELETE_RULE`.
- [ ] Existing legacy orders `order_UBtbNPMNMXmIoU` (`paid`, `pro_card`, `order_type = 'legacy_plan'`) and `order_UBtZEgxtrPPPFG` (`created`, `pro_card`, `order_type = 'legacy_plan'`) remain intact.
- [ ] Row counts of existing core tables (`users`, `orders`, `purchases`, `cards`, `credit_transactions`) remain preserved and new operational tables are empty (`0` rows).

---

## 4. Missing or Mismatched Objects Flagged So Far
- **None detected** by live API response or source-code inspection. Any discrepancy found when running `project-audit/module-1-post-migration-verification.sql` should be shared back before proceeding to subscription cap configuration or Module 2.
