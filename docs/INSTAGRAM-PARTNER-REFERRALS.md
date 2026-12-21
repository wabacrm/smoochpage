# Instagram Partner Referral System — Operations & Release Guide

## Owner-Approved Policy
> “You earn 30% after payment gateway fees. Once Razorpay settles a payment, we include your available earnings in our every-two-days payout run. There’s no minimum payout.”

- **Attribution:** Fixed 30 × 24h (`2592000s`) first-click UTC window. Later clicks never extend or replace the winning partner or reel.
- **Commission:** `3000` bps (`30%`) of captured amount after actual gateway deduction, pure integer paise, rounded once (`HALF_UP`).
  - Razorpay `payment.fee` / webhook `fee` **includes** GST (`tax`) → deduct `fee` directly.
  - Razorpay `/v1/settlements/recon/combined` `fee` **excludes** GST (`tax`) → prefer `amount - credit` (else `fee + tax`).
- **Eligible products:** Paid, one-time template (`orders.order_type = 'template'`) and bouquet (`bouquet_orders`) purchases. Test payments, free publishes, subscriptions, and legacy credit packs are excluded.
- **Settlement gate:** Zero extra holding period after confirmed Razorpay settlement (`hold_days = 0`). Captured + unsettled stays `awaiting_settlement` even after 2+ days. Settled + missing fee stays `pending_fee`. Open dispute holds in `held_dispute`.
- **Cadence:** Every 2 days continuously (`payout_interval_days = 2`), anchored in `Asia/Kolkata` (`2026-12-22 09:00:00 IST` default, configurable via `PARTNER_PAYOUT_ANCHOR_IST`). Uses durable `next_payout_due_at` — never cron day-of-month `*/2`. Missed runs catch up cleanly; overlapping runs never duplicate a batch.
- **Minimum payout:** None (`min_payout_paise = 0`). Every positive payable balance (`≥ 1` paisa) qualifies. Zero or negative balances carry forward without creating a transfer.
- **Manual transfer:** Admin pays manually and records UTR/reference. Exporting a CSV never marks a batch paid. Failed transfers preserve balances and support retry.

## Configuration (Survives Future Deploys)
`.github/workflows/deploy-hostinger.yml` regenerates `dist/api/config.php` on every deploy using GitHub repository variables & secrets:
- `vars.PARTNER_REFERRALS_ENABLED` (`true` to enable `/r/*` tracking & order snapshots)
- `vars.PARTNER_PAYOUTS_ENABLED` (`false` until a real production settlement report reconciles to orders/fees/totals)
- `vars.PARTNER_PAYOUT_ANCHOR_IST` (optional override, default `2026-12-22 09:00:00`)
- `secrets.CRON_SECRET` (for HTTP cron invocations of `/api/referral-cron.php`)

## Backup, Migration & Rollback
- Automated pre-deploy migration runner: `public/api/referral-migrate.php` (HMAC-signed via `TEMPLATE_SIGNING_SECRET`, creates & validates SQL backup outside `public_html` before DDL, runs idempotent migration SQL, verifies all 15 InnoDB tables & columns).
- Immediate rollback: set `PARTNER_REFERRALS_ENABLED=false` and `PARTNER_PAYOUTS_ENABLED=false` (preserves all earned balances, past statements, refunds, and reconciliation). Do not drop tables containing accounting history.

## Hostinger Cron Setup
Run frequently (e.g., hourly `0 * * * *`) — the DB lease and durable `next_payout_due_at` guarantee safe catch-up and zero duplicate batches:
```bash
php /home/USER/public_html/api/referral-cron.php
```
Or HTTP with `X-Cron-Secret: <CRON_SECRET>`:
```bash
curl -fsS -X POST -H "X-Cron-Secret: $CRON_SECRET" https://smoochpage.store/api/referral-cron.php
```

## Razorpay Webhook Events
Subscribe to: `payment.captured`, `order.paid`, `payment.failed`, `refund.processed`, `payment.dispute.created`, `payment.dispute.won`, `payment.dispute.lost`.
