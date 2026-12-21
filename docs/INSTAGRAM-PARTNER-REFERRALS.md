# Instagram Partner Referral System — Operations & Deployment Guide

## 1. Architecture Summary
- **Bio link:** `https://smoochpage.store/r/{partner}`
- **Campaign link:** `https://smoochpage.store/r/{partner}/{campaign}`
- **Redirect handler:** `public/r.php` (HTTP 302, `Cache-Control: private, no-store`, `Vary: Cookie, User-Agent`, bot/preview filtered, allowlisted internal destinations only).
- **Partner dashboard:** `/partner` → `public/api/partner.php` (separate from admin role; strictly scoped to signed-in verified partner).
- **Admin management:** `/admin` → **Instagram Partners** tab → `public/api/referral-admin.php` (`requireAdminUser`).
- **Store revenue integrity:** Underlying template (`orders`) and bouquet (`bouquet_orders`) sales remain counted once. Partner commissions are tracked in `referral_commission_ledger` and reported separately as an expense.

## 2. Fail-Closed Configuration Flags
In `smoochpage-config.php` (outside `public_html`) or environment variables:
```php
'partner_referrals_enabled' => false, // Set true ONLY after migration + QA sign-off
'partner_payouts_enabled'   => false, // Keep false until owner approves real INR payouts
'cron_secret'               => '...', // Required for HTTP cron invocation
```
Disabling `partner_referrals_enabled` stops new click attribution and new order snapshots while preserving all historical earnings, statements, refunds, and fee reconciliation.

## 3. Backup & Migration (Manual — Never Auto-Run on Requests)
1. **Back up the production database first:**
   ```bash
   mysqldump --single-transaction --routines --triggers -u "$DB_USER" -p "$DB_NAME" > "backup-before-referrals-$(date -u +%Y%m%d%H%M%S).sql"
   ```
2. **Apply the additive migration:**
   ```bash
   mysql -u "$DB_USER" -p "$DB_NAME" < public/api/migrations/instagram-partner-referral-migration.sql
   ```
3. **Verify:**
   - All 14 `referral_*` tables exist with `ENGINE=InnoDB` and `utf8mb4_unicode_ci`.
   - `referral_policy_config` contains row `id = 1` with `commission_bps = 3000`, `attribution_window_seconds = 2592000`, `hold_days = 14`, `payout_cutoff_day = 28`, `payout_day_of_month = 5`, `min_payout_paise = 50000`, `payouts_enabled = 0`.
4. **Rollback:**
   - For immediate rollback, set `partner_referrals_enabled => false` and `partner_payouts_enabled => false`. Do NOT drop tables once real commission history exists.

## 4. Scheduled Job (Safe to Rerun & Overlap-Safe)
Run hourly (or daily) via Hostinger Cron or CLI:
```bash
php /home/USER/public_html/api/referral-cron.php
```
Or HTTP with `X-Cron-Secret: <CRON_SECRET>` header calling `https://smoochpage.store/api/referral-cron.php`.
- Acquires an exclusive DB lease in `referral_job_runs` (prevents overlapping runs).
- Releases matured holds (`pending_hold` → `available`).
- Retries missing Razorpay payment fee lookups (`GET /v1/payments/{id}`) when Razorpay credentials are configured.

## 5. Razorpay Fee & Webhook Checklist
- Ensure Razorpay webhook subscribes to: `payment.captured`, `order.paid`, `payment.failed`, `refund.processed`, `payment.dispute.created`, `payment.dispute.won`, `payment.dispute.lost`.
- **Critical GST rule:** Razorpay's `payment.fee` ALREADY includes GST (`payment.tax`). Store `fee` as `gateway_fee_paise` and `tax` as `gateway_tax_paise` (informational only). Never subtract `tax` twice.
- Missing fee data stays `awaiting_reconciliation` (estimate shown clearly, **never** payable).

## 6. Owner Decisions Required Before Enabling Real Payouts
1. Confirm proposed defaults: **14-day hold**, **28th UTC monthly cutoff**, **5th-of-next-month payout date**, **₹500.00 minimum payout**.
2. Confirm TDS/tax/invoice compliance requirements for Indian creator payouts (PAN/GST/invoice collection outside this MVP).
3. Complete one real controlled test purchase + webhook fee reconciliation + sample statement check against Razorpay settlement CSV before flipping `partner_payouts_enabled` and policy `payouts_enabled` to `true`.
4. Set up a Hostinger cron entry for `api/referral-cron.php`.
