-- ============================================================================
-- SmoochPage — Final Consolidated Production Database Schema (Fresh Install)
-- Target: Hostinger MySQL / MariaDB (phpMyAdmin)
-- Engine: InnoDB | Charset: utf8mb4 | Collation: utf8mb4_unicode_ci
--
-- Instructions:
-- 1. Import this single file into a clean / empty MySQL database via phpMyAdmin.
-- 2. Do NOT run incremental Phase 2A / 2C migrations after importing this file.
-- 3. No fake users, hardcoded passwords, or API secrets are included.
-- ============================================================================

SET NAMES utf8mb4;
SET time_zone = '+00:00';

-- ----------------------------------------------------------------------------
-- 1. users (Firebase Identity Mapping + RBAC)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS `users` (
  `id` VARCHAR(32) NOT NULL,
  `firebase_uid` VARCHAR(128) NULL,
  `auth_provider` VARCHAR(32) NOT NULL DEFAULT 'email',
  `name` VARCHAR(120) NOT NULL,
  `email` VARCHAR(190) NOT NULL,
  `phone` VARCHAR(30) NOT NULL DEFAULT '',
  `password_hash` VARCHAR(255) NOT NULL DEFAULT '',
  `is_pro` TINYINT(1) NOT NULL DEFAULT 0,
  `role` ENUM('customer', 'admin') NOT NULL DEFAULT 'customer',
  `created_at` INT UNSIGNED NOT NULL,
  `last_login` INT UNSIGNED NOT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uniq_users_firebase_uid` (`firebase_uid`),
  UNIQUE KEY `uniq_users_email` (`email`),
  KEY `idx_users_role` (`role`),
  KEY `idx_users_created_at` (`created_at`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ----------------------------------------------------------------------------
-- 2. templates (Marketplace Catalog & Pricing)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS `templates` (
  `slug` VARCHAR(64) NOT NULL,
  `template_key` VARCHAR(24) NOT NULL,
  `title` VARCHAR(120) NOT NULL,
  `category` VARCHAR(64) NOT NULL DEFAULT 'couple',
  `price_inr` INT UNSIGNED NOT NULL DEFAULT 49,
  `is_pro` TINYINT(1) NOT NULL DEFAULT 1,
  `is_active` TINYINT(1) NOT NULL DEFAULT 1,
  `sort_order` INT NOT NULL DEFAULT 0,
  `created_at` INT UNSIGNED NOT NULL,
  `updated_at` INT UNSIGNED NULL,
  PRIMARY KEY (`slug`),
  KEY `idx_templates_active_sort` (`is_active`, `sort_order`),
  KEY `idx_templates_key` (`template_key`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ----------------------------------------------------------------------------
-- 3. coupons (Discount Codes)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS `coupons` (
  `code` VARCHAR(32) NOT NULL,
  `discount_type` ENUM('percent', 'flat') NOT NULL DEFAULT 'percent',
  `discount_value` INT UNSIGNED NOT NULL,
  `min_order_inr` INT UNSIGNED NOT NULL DEFAULT 0,
  `max_uses` INT UNSIGNED NULL,
  `used_count` INT UNSIGNED NOT NULL DEFAULT 0,
  `expires_at` INT UNSIGNED NULL,
  `is_active` TINYINT(1) NOT NULL DEFAULT 1,
  `created_at` INT UNSIGNED NOT NULL,
  PRIMARY KEY (`code`),
  KEY `idx_coupons_active_expires` (`is_active`, `expires_at`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ----------------------------------------------------------------------------
-- 4. site_settings (Key-Value Runtime Settings)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS `site_settings` (
  `setting_key` VARCHAR(64) NOT NULL,
  `setting_value` LONGTEXT NOT NULL,
  `updated_at` INT UNSIGNED NOT NULL,
  PRIMARY KEY (`setting_key`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ----------------------------------------------------------------------------
-- 5. reviews (Moderated Product Reviews)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS `reviews` (
  `id` VARCHAR(32) NOT NULL,
  `slug` VARCHAR(64) NOT NULL,
  `name` VARCHAR(100) NOT NULL,
  `city` VARCHAR(80) NOT NULL DEFAULT 'India',
  `rating` TINYINT UNSIGNED NOT NULL DEFAULT 5,
  `text` TEXT NOT NULL,
  `status` ENUM('pending', 'approved', 'rejected') NOT NULL DEFAULT 'pending',
  `created_at` INT UNSIGNED NOT NULL,
  PRIMARY KEY (`id`),
  KEY `idx_reviews_slug_status` (`slug`, `status`),
  KEY `idx_reviews_created_at` (`created_at`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ----------------------------------------------------------------------------
-- 6. feedbacks (Post-Creation Creator Feedback)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS `feedbacks` (
  `id` VARCHAR(32) NOT NULL,
  `user_email` VARCHAR(190) NOT NULL DEFAULT '',
  `score` TINYINT UNSIGNED NULL,
  `heard_from` VARCHAR(64) NOT NULL DEFAULT '',
  `created_at` INT UNSIGNED NOT NULL,
  PRIMARY KEY (`id`),
  KEY `idx_feedbacks_created_at` (`created_at`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ----------------------------------------------------------------------------
-- 7. orders (Razorpay Payment Orders)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS `orders` (
  `order_id` VARCHAR(64) NOT NULL,
  `user_id` VARCHAR(32) NULL,
  `user_email` VARCHAR(190) NOT NULL DEFAULT '',
  `payment_id` VARCHAR(64) NULL,
  `razorpay_signature` VARCHAR(128) NULL,
  `plan` VARCHAR(32) NOT NULL,
  `template_slug` VARCHAR(64) NULL,
  `coupon_code` VARCHAR(32) NULL,
  `discount_paise` INT UNSIGNED NOT NULL DEFAULT 0,
  `amount_paise` INT UNSIGNED NOT NULL,
  `currency` VARCHAR(10) NOT NULL DEFAULT 'INR',
  `receipt` VARCHAR(64) NOT NULL DEFAULT '',
  `status` ENUM('created', 'paid', 'failed', 'refunded') NOT NULL DEFAULT 'created',
  `failure_reason` VARCHAR(255) NULL,
  `created_at` INT UNSIGNED NOT NULL,
  `paid_at` INT UNSIGNED NULL,
  PRIMARY KEY (`order_id`),
  KEY `idx_orders_user_id` (`user_id`),
  KEY `idx_orders_email` (`user_email`),
  KEY `idx_orders_payment_id` (`payment_id`),
  KEY `idx_orders_status` (`status`),
  KEY `idx_orders_created_at` (`created_at`),
  CONSTRAINT `fk_orders_user`
    FOREIGN KEY (`user_id`) REFERENCES `users` (`id`)
    ON DELETE SET NULL ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ----------------------------------------------------------------------------
-- 8. purchases (Authoritative Server-Side Pro Entitlements & Credit Balances)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS `purchases` (
  `id` VARCHAR(32) NOT NULL,
  `user_id` VARCHAR(32) NOT NULL,
  `order_id` VARCHAR(64) NOT NULL,
  `plan` VARCHAR(32) NOT NULL,
  `template_slug` VARCHAR(64) NULL,
  `credits_total` INT NOT NULL DEFAULT 1,
  `credits_remaining` INT NOT NULL DEFAULT 1,
  `status` ENUM('active', 'exhausted', 'refunded', 'revoked') NOT NULL DEFAULT 'active',
  `expires_at` INT UNSIGNED NULL,
  `created_at` INT UNSIGNED NOT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uniq_purchases_order` (`order_id`),
  KEY `idx_purchases_user_status` (`user_id`, `status`),
  CONSTRAINT `fk_purchases_user`
    FOREIGN KEY (`user_id`) REFERENCES `users` (`id`)
    ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT `fk_purchases_order`
    FOREIGN KEY (`order_id`) REFERENCES `orders` (`order_id`)
    ON DELETE RESTRICT ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ----------------------------------------------------------------------------
-- 9. cards (User-Owned Greeting Cards & Server Passcode Hashes)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS `cards` (
  `id` VARCHAR(16) NOT NULL,
  `user_id` VARCHAR(32) NULL,
  `purchase_id` VARCHAR(32) NULL,
  `user_email` VARCHAR(190) NOT NULL DEFAULT '',
  `template_key` VARCHAR(24) NOT NULL,
  `to_name` VARCHAR(80) NOT NULL,
  `from_name` VARCHAR(80) NOT NULL,
  `payload_json` LONGTEXT NOT NULL,
  `passcode_hash` VARCHAR(255) NULL,
  `opens_count` INT UNSIGNED NOT NULL DEFAULT 0,
  `visits_count` INT UNSIGNED NOT NULL DEFAULT 0,
  `responses_count` INT UNSIGNED NOT NULL DEFAULT 0,
  `is_active` TINYINT(1) NOT NULL DEFAULT 1,
  `last_opened_at` INT UNSIGNED NULL,
  `created_at` INT UNSIGNED NOT NULL,
  `updated_at` INT UNSIGNED NULL,
  PRIMARY KEY (`id`),
  KEY `idx_cards_user_active` (`user_id`, `is_active`),
  KEY `idx_cards_purchase_id` (`purchase_id`),
  KEY `idx_cards_user_email` (`user_email`),
  KEY `idx_cards_template_key` (`template_key`),
  KEY `idx_cards_created_at` (`created_at`),
  CONSTRAINT `fk_cards_user`
    FOREIGN KEY (`user_id`) REFERENCES `users` (`id`)
    ON DELETE SET NULL ON UPDATE CASCADE,
  CONSTRAINT `fk_cards_purchase`
    FOREIGN KEY (`purchase_id`) REFERENCES `purchases` (`id`)
    ON DELETE SET NULL ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ----------------------------------------------------------------------------
-- 10. gift_sessions (Recipient Open / Visit / Response Events)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS `gift_sessions` (
  `id` VARCHAR(32) NOT NULL,
  `card_id` VARCHAR(16) NOT NULL,
  `event_type` VARCHAR(24) NOT NULL,
  `created_at` INT UNSIGNED NOT NULL,
  PRIMARY KEY (`id`),
  KEY `idx_gift_sessions_card_created` (`card_id`, `created_at`),
  CONSTRAINT `fk_gift_sessions_card`
    FOREIGN KEY (`card_id`) REFERENCES `cards` (`id`)
    ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ----------------------------------------------------------------------------
-- 11. credit_transactions (Atomic Credit Addition & Deduction Ledger)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS `credit_transactions` (
  `id` VARCHAR(32) NOT NULL,
  `user_id` VARCHAR(32) NOT NULL,
  `purchase_id` VARCHAR(32) NULL,
  `order_id` VARCHAR(64) NULL,
  `card_id` VARCHAR(16) NULL,
  `delta` INT NOT NULL,
  `balance_after` INT NOT NULL DEFAULT 0,
  `reason` VARCHAR(64) NOT NULL,
  `created_at` INT UNSIGNED NOT NULL,
  PRIMARY KEY (`id`),
  KEY `idx_credit_tx_user_created` (`user_id`, `created_at`),
  KEY `idx_credit_tx_purchase` (`purchase_id`),
  CONSTRAINT `fk_credit_tx_user`
    FOREIGN KEY (`user_id`) REFERENCES `users` (`id`)
    ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT `fk_credit_tx_purchase`
    FOREIGN KEY (`purchase_id`) REFERENCES `purchases` (`id`)
    ON DELETE SET NULL ON UPDATE CASCADE,
  CONSTRAINT `fk_credit_tx_order`
    FOREIGN KEY (`order_id`) REFERENCES `orders` (`order_id`)
    ON DELETE SET NULL ON UPDATE CASCADE,
  CONSTRAINT `fk_credit_tx_card`
    FOREIGN KEY (`card_id`) REFERENCES `cards` (`id`)
    ON DELETE SET NULL ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ----------------------------------------------------------------------------
-- 12. coupon_redemptions (Per-Order Coupon Usage Tracking)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS `coupon_redemptions` (
  `id` VARCHAR(32) NOT NULL,
  `coupon_code` VARCHAR(32) NOT NULL,
  `order_id` VARCHAR(64) NOT NULL,
  `user_id` VARCHAR(32) NULL,
  `discount_paise` INT UNSIGNED NOT NULL DEFAULT 0,
  `created_at` INT UNSIGNED NOT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uniq_redemption_order` (`order_id`),
  KEY `idx_redemptions_coupon` (`coupon_code`),
  KEY `idx_redemptions_user` (`user_id`),
  CONSTRAINT `fk_redemptions_coupon`
    FOREIGN KEY (`coupon_code`) REFERENCES `coupons` (`code`)
    ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT `fk_redemptions_order`
    FOREIGN KEY (`order_id`) REFERENCES `orders` (`order_id`)
    ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT `fk_redemptions_user`
    FOREIGN KEY (`user_id`) REFERENCES `users` (`id`)
    ON DELETE SET NULL ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ----------------------------------------------------------------------------
-- 13. payment_webhook_logs (Idempotent Razorpay Webhook Audit Log)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS `payment_webhook_logs` (
  `id` VARCHAR(32) NOT NULL,
  `event_id` VARCHAR(96) NULL,
  `event_type` VARCHAR(64) NOT NULL,
  `order_id` VARCHAR(64) NULL,
  `payment_id` VARCHAR(64) NULL,
  `signature_valid` TINYINT(1) NOT NULL DEFAULT 0,
  `payload_json` LONGTEXT NOT NULL,
  `processed_status` VARCHAR(32) NOT NULL DEFAULT 'received',
  `created_at` INT UNSIGNED NOT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uniq_webhook_event_id` (`event_id`),
  KEY `idx_webhook_order_id` (`order_id`),
  KEY `idx_webhook_event_created` (`event_type`, `created_at`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ----------------------------------------------------------------------------
-- 14. email_logs (SMTP Delivery Audit Trail)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS `email_logs` (
  `id` VARCHAR(32) NOT NULL,
  `user_id` VARCHAR(32) NULL,
  `recipient_email` VARCHAR(190) NOT NULL,
  `subject` VARCHAR(255) NOT NULL,
  `template_type` VARCHAR(48) NOT NULL DEFAULT 'transactional',
  `status` ENUM('queued', 'sent', 'failed') NOT NULL DEFAULT 'queued',
  `error_message` TEXT NULL,
  `created_at` INT UNSIGNED NOT NULL,
  PRIMARY KEY (`id`),
  KEY `idx_email_logs_recipient` (`recipient_email`),
  KEY `idx_email_logs_status_created` (`status`, `created_at`),
  CONSTRAINT `fk_email_logs_user`
    FOREIGN KEY (`user_id`) REFERENCES `users` (`id`)
    ON DELETE SET NULL ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ----------------------------------------------------------------------------
-- 15. admin_audit_logs (Admin Action Audit Trail)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS `admin_audit_logs` (
  `id` VARCHAR(32) NOT NULL,
  `admin_user_id` VARCHAR(32) NULL,
  `action` VARCHAR(64) NOT NULL,
  `target_type` VARCHAR(48) NOT NULL DEFAULT '',
  `target_id` VARCHAR(64) NOT NULL DEFAULT '',
  `details_json` TEXT NULL,
  `ip_address` VARCHAR(45) NOT NULL DEFAULT '',
  `created_at` INT UNSIGNED NOT NULL,
  PRIMARY KEY (`id`),
  KEY `idx_admin_logs_user` (`admin_user_id`),
  KEY `idx_admin_logs_created` (`created_at`),
  CONSTRAINT `fk_admin_logs_user`
    FOREIGN KEY (`admin_user_id`) REFERENCES `users` (`id`)
    ON DELETE SET NULL ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
