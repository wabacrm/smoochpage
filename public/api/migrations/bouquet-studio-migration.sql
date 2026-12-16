-- SmoochPage 3D Bouquet Studio — Production Database Migration (DO NOT RUN WITHOUT BACKUP & REVIEW)
-- Target: MariaDB 12.3.4 (u633762037_db)
-- Rollback:
--   DROP TABLE IF EXISTS `bouquet_webhook_logs`;
--   DROP TABLE IF EXISTS `bouquet_unlock_attempts`;
--   DROP TABLE IF EXISTS `bouquet_orders`;
--   DROP TABLE IF EXISTS `bouquet_creations`;

CREATE TABLE IF NOT EXISTS `bouquet_creations` (
  `id` VARCHAR(32) NOT NULL,
  `user_id` VARCHAR(32) NOT NULL,
  `owner_uid` VARCHAR(64) NOT NULL,
  `recipient_slug` VARCHAR(80) DEFAULT NULL,
  `sender_name` VARCHAR(80) NOT NULL DEFAULT '',
  `recipient_name` VARCHAR(80) NOT NULL DEFAULT '',
  `dedication_message` VARCHAR(400) NOT NULL DEFAULT '',
  `stationery_id` VARCHAR(40) NOT NULL DEFAULT 'ivory-cotton',
  `bouquet_json` LONGTEXT NOT NULL,
  `audio_url` VARCHAR(500) DEFAULT NULL,
  `audio_mime` VARCHAR(64) DEFAULT NULL,
  `audio_bytes` INT UNSIGNED NOT NULL DEFAULT 0,
  `pin_enabled` TINYINT(1) NOT NULL DEFAULT 0,
  `pin_hash` VARCHAR(255) DEFAULT NULL,
  `piece_count` INT UNSIGNED NOT NULL DEFAULT 0,
  `price_paise` INT UNSIGNED NOT NULL DEFAULT 0,
  `custom_url_paise` INT UNSIGNED NOT NULL DEFAULT 0,
  `razorpay_order_id` VARCHAR(64) DEFAULT NULL,
  `razorpay_payment_id` VARCHAR(64) DEFAULT NULL,
  `payment_status` ENUM('draft','pending','paid','failed','refunded') NOT NULL DEFAULT 'draft',
  `is_published` TINYINT(1) NOT NULL DEFAULT 0,
  `published_at` INT UNSIGNED DEFAULT NULL,
  `expires_at` INT UNSIGNED DEFAULT NULL,
  `reconciliation_note` VARCHAR(255) DEFAULT NULL,
  `created_at` INT UNSIGNED NOT NULL,
  `updated_at` INT UNSIGNED NOT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_bouquet_recipient_slug` (`recipient_slug`),
  KEY `idx_bouquet_user` (`user_id`),
  KEY `idx_bouquet_owner_uid` (`owner_uid`),
  KEY `idx_bouquet_status` (`payment_status`),
  KEY `idx_bouquet_published` (`is_published`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `bouquet_orders` (
  `order_id` VARCHAR(64) NOT NULL,
  `bouquet_id` VARCHAR(32) NOT NULL,
  `user_id` VARCHAR(32) NOT NULL,
  `amount_paise` INT UNSIGNED NOT NULL,
  `currency` VARCHAR(8) NOT NULL DEFAULT 'INR',
  `status` ENUM('created','paid','failed','refunded') NOT NULL DEFAULT 'created',
  `payment_id` VARCHAR(64) DEFAULT NULL,
  `razorpay_signature` VARCHAR(128) DEFAULT NULL,
  `failure_reason` VARCHAR(255) DEFAULT NULL,
  `refund_id` VARCHAR(64) DEFAULT NULL,
  `refunded_at` INT UNSIGNED DEFAULT NULL,
  `created_at` INT UNSIGNED NOT NULL,
  `paid_at` INT UNSIGNED DEFAULT NULL,
  PRIMARY KEY (`order_id`),
  KEY `idx_bouquet_order_bouquet` (`bouquet_id`),
  KEY `idx_bouquet_order_user` (`user_id`),
  KEY `idx_bouquet_order_status` (`status`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `bouquet_unlock_attempts` (
  `attempt_key` VARCHAR(96) NOT NULL,
  `bouquet_id` VARCHAR(32) NOT NULL,
  `ip_hash` VARCHAR(64) NOT NULL,
  `failed_count` INT UNSIGNED NOT NULL DEFAULT 0,
  `first_failed_at` INT UNSIGNED NOT NULL DEFAULT 0,
  `last_failed_at` INT UNSIGNED NOT NULL DEFAULT 0,
  `locked_until` INT UNSIGNED NOT NULL DEFAULT 0,
  PRIMARY KEY (`attempt_key`),
  KEY `idx_bq_unlock_bouquet` (`bouquet_id`),
  KEY `idx_bq_unlock_ip` (`ip_hash`),
  KEY `idx_bq_unlock_locked` (`locked_until`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `bouquet_webhook_logs` (
  `id` VARCHAR(32) NOT NULL,
  `event_id` VARCHAR(96) DEFAULT NULL,
  `event_type` VARCHAR(64) NOT NULL,
  `order_id` VARCHAR(64) DEFAULT NULL,
  `payment_id` VARCHAR(64) DEFAULT NULL,
  `signature_valid` TINYINT(1) NOT NULL DEFAULT 0,
  `payload_json` LONGTEXT NOT NULL,
  `processed_status` VARCHAR(40) NOT NULL,
  `created_at` INT UNSIGNED NOT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_bq_wh_event_id` (`event_id`),
  KEY `idx_bq_wh_order` (`order_id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
