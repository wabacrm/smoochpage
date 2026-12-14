-- ============================================================================
-- SmoochPage — Phase 2A Database Migration (Non-Destructive / Preserves Data)
-- Target: Hostinger MySQL (phpMyAdmin) — InnoDB + utf8mb4_unicode_ci
--
-- IMPORTANT:
-- 1. Take a full SQL Export backup in phpMyAdmin BEFORE running this script.
-- 2. Do NOT run this against production until reviewed and tested.
-- 3. Do NOT drop existing tables.
-- ============================================================================

-- 1. Upgrade `users` table (Firebase identity + Role-Based Access Control)
-- Note: `password_hash` is intentionally preserved (nullable) until Phase 2B
-- completes Firebase migration, so existing accounts are not broken.
ALTER TABLE `users`
  ADD COLUMN `firebase_uid` VARCHAR(128) NULL AFTER `id`,
  ADD COLUMN `auth_provider` VARCHAR(32) NOT NULL DEFAULT 'email' AFTER `firebase_uid`,
  ADD COLUMN `role` ENUM('customer', 'admin') NOT NULL DEFAULT 'customer' AFTER `is_pro`,
  ADD UNIQUE INDEX `uniq_users_firebase_uid` (`firebase_uid`),
  ADD INDEX `idx_users_role` (`role`);

-- 2. Upgrade `cards` table (Ownership, Soft-Delete/Active flag, Server Passcode)
ALTER TABLE `cards`
  ADD COLUMN `user_id` VARCHAR(32) NULL AFTER `id`,
  ADD COLUMN `passcode_hash` VARCHAR(255) NULL AFTER `payload_json`,
  ADD COLUMN `is_active` TINYINT(1) NOT NULL DEFAULT 1 AFTER `responses_count`,
  ADD COLUMN `updated_at` INT UNSIGNED NULL AFTER `created_at`,
  ADD INDEX `idx_cards_user_id` (`user_id`),
  ADD INDEX `idx_cards_template_key` (`template_key`);

-- Backfill `cards.user_id` from matching `users.email` (preserves ownership)
UPDATE `cards` c
INNER JOIN `users` u ON LOWER(TRIM(c.user_email)) = LOWER(TRIM(u.email))
SET c.user_id = u.id
WHERE c.user_id IS NULL AND c.user_email <> '';

ALTER TABLE `cards`
  ADD CONSTRAINT `fk_cards_user`
  FOREIGN KEY (`user_id`) REFERENCES `users` (`id`)
  ON DELETE SET NULL ON UPDATE CASCADE;

-- 3. Upgrade `orders` table (Ownership, Template, Coupon, Signature, Failure tracking)
ALTER TABLE `orders`
  ADD COLUMN `user_id` VARCHAR(32) NULL AFTER `order_id`,
  ADD COLUMN `template_slug` VARCHAR(64) NULL AFTER `plan`,
  ADD COLUMN `coupon_code` VARCHAR(32) NULL AFTER `template_slug`,
  ADD COLUMN `discount_paise` INT UNSIGNED NOT NULL DEFAULT 0 AFTER `coupon_code`,
  ADD COLUMN `razorpay_signature` VARCHAR(128) NULL AFTER `payment_id`,
  ADD COLUMN `failure_reason` VARCHAR(255) NULL AFTER `status`,
  ADD INDEX `idx_orders_user_id` (`user_id`),
  ADD INDEX `idx_orders_payment_id` (`payment_id`),
  ADD INDEX `idx_orders_created_at` (`created_at`);

-- Backfill `orders.user_id` from matching `users.email`
UPDATE `orders` o
INNER JOIN `users` u ON LOWER(TRIM(o.user_email)) = LOWER(TRIM(u.email))
SET o.user_id = u.id
WHERE o.user_id IS NULL AND o.user_email <> '';

ALTER TABLE `orders`
  ADD CONSTRAINT `fk_orders_user`
  FOREIGN KEY (`user_id`) REFERENCES `users` (`id`)
  ON DELETE SET NULL ON UPDATE CASCADE;

-- 4. Add FK on `gift_sessions.card_id` -> `cards.id`
-- Clean up any orphaned gift_sessions first (if any exist from before FK)
-- MANUAL REVIEW RECOMMENDED if you want to archive orphaned rows before deleting:
DELETE gs FROM `gift_sessions` gs
LEFT JOIN `cards` c ON gs.card_id = c.id
WHERE c.id IS NULL;

ALTER TABLE `gift_sessions`
  ADD CONSTRAINT `fk_gift_sessions_card`
  FOREIGN KEY (`card_id`) REFERENCES `cards` (`id`)
  ON DELETE CASCADE ON UPDATE CASCADE;

-- 5. New Table: `templates` (Database-driven marketplace catalog & pricing)
CREATE TABLE IF NOT EXISTS `templates` (
  `slug` VARCHAR(64) PRIMARY KEY,
  `template_key` VARCHAR(24) NOT NULL,
  `title` VARCHAR(120) NOT NULL,
  `category` VARCHAR(64) NOT NULL DEFAULT 'couple',
  `price_inr` INT UNSIGNED NOT NULL DEFAULT 49,
  `is_pro` TINYINT(1) NOT NULL DEFAULT 1,
  `is_active` TINYINT(1) NOT NULL DEFAULT 1,
  `sort_order` INT NOT NULL DEFAULT 0,
  `created_at` INT UNSIGNED NOT NULL,
  `updated_at` INT UNSIGNED NULL,
  INDEX `idx_templates_active_sort` (`is_active`, `sort_order`),
  INDEX `idx_templates_key` (`template_key`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 6. New Table: `purchases` (Authoritative server-side Pro entitlements & credits)
CREATE TABLE IF NOT EXISTS `purchases` (
  `id` VARCHAR(32) PRIMARY KEY,
  `user_id` VARCHAR(32) NOT NULL,
  `order_id` VARCHAR(64) NOT NULL,
  `plan` VARCHAR(32) NOT NULL,
  `template_slug` VARCHAR(64) NULL,
  `credits_total` INT NOT NULL DEFAULT 1,
  `credits_remaining` INT NOT NULL DEFAULT 1,
  `status` ENUM('active', 'exhausted', 'refunded', 'revoked') NOT NULL DEFAULT 'active',
  `expires_at` INT UNSIGNED NULL,
  `created_at` INT UNSIGNED NOT NULL,
  UNIQUE INDEX `uniq_purchases_order` (`order_id`),
  INDEX `idx_purchases_user_status` (`user_id`, `status`),
  CONSTRAINT `fk_purchases_user` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT `fk_purchases_order` FOREIGN KEY (`order_id`) REFERENCES `orders` (`order_id`) ON DELETE RESTRICT ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 7. New Table: `coupons`
CREATE TABLE IF NOT EXISTS `coupons` (
  `code` VARCHAR(32) PRIMARY KEY,
  `discount_type` ENUM('percent', 'flat') NOT NULL DEFAULT 'percent',
  `discount_value` INT UNSIGNED NOT NULL,
  `min_order_inr` INT UNSIGNED NOT NULL DEFAULT 0,
  `max_uses` INT UNSIGNED NULL,
  `used_count` INT UNSIGNED NOT NULL DEFAULT 0,
  `expires_at` INT UNSIGNED NULL,
  `is_active` TINYINT(1) NOT NULL DEFAULT 1,
  `created_at` INT UNSIGNED NOT NULL,
  INDEX `idx_coupons_active` (`is_active`, `expires_at`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 8. New Table: `coupon_redemptions`
CREATE TABLE IF NOT EXISTS `coupon_redemptions` (
  `id` VARCHAR(32) PRIMARY KEY,
  `coupon_code` VARCHAR(32) NOT NULL,
  `order_id` VARCHAR(64) NOT NULL,
  `user_id` VARCHAR(32) NULL,
  `discount_paise` INT UNSIGNED NOT NULL DEFAULT 0,
  `created_at` INT UNSIGNED NOT NULL,
  UNIQUE INDEX `uniq_redemption_order` (`order_id`),
  INDEX `idx_redemptions_coupon` (`coupon_code`),
  INDEX `idx_redemptions_user` (`user_id`),
  CONSTRAINT `fk_redemptions_coupon` FOREIGN KEY (`coupon_code`) REFERENCES `coupons` (`code`) ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT `fk_redemptions_order` FOREIGN KEY (`order_id`) REFERENCES `orders` (`order_id`) ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT `fk_redemptions_user` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE SET NULL ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 9. New Table: `email_logs` (SMTP delivery audit trail)
CREATE TABLE IF NOT EXISTS `email_logs` (
  `id` VARCHAR(32) PRIMARY KEY,
  `user_id` VARCHAR(32) NULL,
  `recipient_email` VARCHAR(190) NOT NULL,
  `subject` VARCHAR(255) NOT NULL,
  `template_type` VARCHAR(48) NOT NULL DEFAULT 'transactional',
  `status` ENUM('queued', 'sent', 'failed') NOT NULL DEFAULT 'queued',
  `error_message` TEXT NULL,
  `created_at` INT UNSIGNED NOT NULL,
  INDEX `idx_email_logs_recipient` (`recipient_email`),
  INDEX `idx_email_logs_status_created` (`status`, `created_at`),
  CONSTRAINT `fk_email_logs_user` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE SET NULL ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 10. New Table: `payment_webhook_logs` (Idempotent Razorpay webhook audit trail)
CREATE TABLE IF NOT EXISTS `payment_webhook_logs` (
  `id` VARCHAR(32) PRIMARY KEY,
  `event_id` VARCHAR(96) NULL,
  `event_type` VARCHAR(64) NOT NULL,
  `order_id` VARCHAR(64) NULL,
  `payment_id` VARCHAR(64) NULL,
  `signature_valid` TINYINT(1) NOT NULL DEFAULT 0,
  `payload_json` LONGTEXT NOT NULL,
  `processed_status` VARCHAR(32) NOT NULL DEFAULT 'received',
  `created_at` INT UNSIGNED NOT NULL,
  INDEX `idx_webhook_order` (`order_id`),
  INDEX `idx_webhook_event` (`event_type`, `created_at`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 11. New Table: `admin_audit_logs`
CREATE TABLE IF NOT EXISTS `admin_audit_logs` (
  `id` VARCHAR(32) PRIMARY KEY,
  `admin_user_id` VARCHAR(32) NULL,
  `action` VARCHAR(64) NOT NULL,
  `target_type` VARCHAR(48) NOT NULL DEFAULT '',
  `target_id` VARCHAR(64) NOT NULL DEFAULT '',
  `details_json` TEXT NULL,
  `ip_address` VARCHAR(45) NOT NULL DEFAULT '',
  `created_at` INT UNSIGNED NOT NULL,
  INDEX `idx_admin_logs_user` (`admin_user_id`),
  INDEX `idx_admin_logs_created` (`created_at`),
  CONSTRAINT `fk_admin_logs_user` FOREIGN KEY (`admin_user_id`) REFERENCES `users` (`id`) ON DELETE SET NULL ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
