# SmoochPage — Direct Production Deployment Runbook (`https://smoochpage.store`)

## 1. Automated Code Deployment (`main` → Hostinger)
- `.github/workflows/deploy-hostinger.yml` builds `dist/`, installs Composer deps in `dist/api`, injects production secrets into `dist/api/config.php`, and deploys via FTP while preserving `api/cards/**`, `api/orders/**`, `api/logs/**`, and `uploads/media/**`.

## 2. Production Database Steps (`u633762037_db`)
1. **Mandatory Backup:** Export full `u633762037_db` SQL backup in Hostinger phpMyAdmin.
2. **Import Migration:** Import `project-audit/PRODUCTION-PHASE2-AND-STARLIGHT-MIGRATION.sql` into `u633762037_db` (additive only; preserves all existing rows).
3. **Verify:** Confirm 6 `email_*` tables exist and `birthday-starlight-keepsake` has `price_inr = 0, is_active = 0` (fail-closed until configured).

## 3. Razorpay & Starlight Activation
1. Confirm GitHub `RAZORPAY_KEY_ID` / `RAZORPAY_KEY_SECRET` are **Test Mode** (`rzp_test_*`) before running initial live-server purchase tests.
2. Sign in to `https://smoochpage.store/admin` → **Templates** → Edit `birthday-starlight-keepsake`: set approved selling price, uncheck **Coming Soon**, check **Active in Storefront**, and save.
3. Optional cron: after `[TEST]` email smoke test in **Email & Automation**, schedule Hostinger cron `php /home/<USER>/public_html/cron/process-email-queue.php`.
