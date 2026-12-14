# Phase 2A — Rollback Plan

If anything goes wrong during or after applying Phase 2A changes, use the steps below to revert safely without data loss.

---

## 1. Code & Deployment Rollback (Git)
Because all Phase 2A work is isolated on branch `phase-2a-backend-foundation`:
```bash
git checkout main
```
If changes were ever merged/deployed to Hostinger, revert the merge commit on `main` and push to re-trigger `.github/workflows/deploy-hostinger.yml`.

---

## 2. Database Rollback (phpMyAdmin / MySQL)

> **Best Practice:** Always restore from the full `.sql` export taken immediately before running `phase-2a-database-migration.sql`.

If you need to undo only the Phase 2A schema additions manually while preserving existing rows in `users`, `cards`, `orders`, `gift_sessions`, `reviews`, `feedbacks`, and `site_settings`:

```sql
-- 1. Drop new tables in reverse dependency order
DROP TABLE IF EXISTS `admin_audit_logs`;
DROP TABLE IF EXISTS `payment_webhook_logs`;
DROP TABLE IF EXISTS `email_logs`;
DROP TABLE IF EXISTS `coupon_redemptions`;
DROP TABLE IF EXISTS `coupons`;
DROP TABLE IF EXISTS `purchases`;
DROP TABLE IF EXISTS `templates`;

-- 2. Remove Foreign Keys and added columns on `gift_sessions`
ALTER TABLE `gift_sessions`
  DROP FOREIGN KEY `fk_gift_sessions_card`;

-- 3. Remove Foreign Keys, indexes, and added columns on `orders`
ALTER TABLE `orders`
  DROP FOREIGN KEY `fk_orders_user`,
  DROP INDEX `idx_orders_user_id`,
  DROP INDEX `idx_orders_payment_id`,
  DROP INDEX `idx_orders_created_at`,
  DROP COLUMN `user_id`,
  DROP COLUMN `template_slug`,
  DROP COLUMN `coupon_code`,
  DROP COLUMN `discount_paise`,
  DROP COLUMN `razorpay_signature`,
  DROP COLUMN `failure_reason`;

-- 4. Remove Foreign Keys, indexes, and added columns on `cards`
ALTER TABLE `cards`
  DROP FOREIGN KEY `fk_cards_user`,
  DROP INDEX `idx_cards_user_id`,
  DROP INDEX `idx_cards_template_key`,
  DROP COLUMN `user_id`,
  DROP COLUMN `passcode_hash`,
  DROP COLUMN `is_active`,
  DROP COLUMN `updated_at`;

-- 5. Remove indexes and added columns on `users`
ALTER TABLE `users`
  DROP INDEX `uniq_users_firebase_uid`,
  DROP INDEX `idx_users_role`,
  DROP COLUMN `firebase_uid`,
  DROP COLUMN `auth_provider`,
  DROP COLUMN `role`;
```

---

## 3. Manual Review Items Before Running Migration
1. **Orphaned `gift_sessions`:** Step 4 of `phase-2a-database-migration.sql` deletes any `gift_sessions` rows whose `card_id` no longer exists in `cards` so the foreign key can be created. Export `gift_sessions` first if you want an archive of orphaned analytics rows.
2. **Unlinked `cards` / `orders`:** Rows where `user_email` is empty or does not match any row in `users` will have `user_id = NULL`. Review them in phpMyAdmin after migration if you want to assign them manually.
3. **Hostinger `public/api/db.php` Strict Mode:** Once deployed, if `DB_NAME`/`DB_USER`/`DB_PASS` in GitHub Secrets are wrong, APIs will return `503` JSON instead of silently writing `.json` files. Verify `https://smoochpage.store/api/health.php` immediately after deploying!
