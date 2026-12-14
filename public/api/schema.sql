-- SmoochPage MySQL Schema (Import / Run in Hostinger phpMyAdmin)

CREATE TABLE IF NOT EXISTS `users` (
  `id` VARCHAR(32) PRIMARY KEY,
  `name` VARCHAR(120) NOT NULL,
  `email` VARCHAR(190) NOT NULL UNIQUE,
  `phone` VARCHAR(30) DEFAULT '',
  `password_hash` VARCHAR(255) DEFAULT '',
  `is_pro` TINYINT(1) NOT NULL DEFAULT 0,
  `created_at` INT UNSIGNED NOT NULL,
  `last_login` INT UNSIGNED NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `cards` (
  `id` VARCHAR(16) PRIMARY KEY,
  `user_email` VARCHAR(190) DEFAULT '',
  `template_key` VARCHAR(24) NOT NULL,
  `to_name` VARCHAR(80) NOT NULL,
  `from_name` VARCHAR(80) NOT NULL,
  `payload_json` LONGTEXT NOT NULL,
  `opens_count` INT UNSIGNED NOT NULL DEFAULT 0,
  `visits_count` INT UNSIGNED NOT NULL DEFAULT 0,
  `responses_count` INT UNSIGNED NOT NULL DEFAULT 0,
  `last_opened_at` INT UNSIGNED DEFAULT NULL,
  `created_at` INT UNSIGNED NOT NULL,
  INDEX `idx_created` (`created_at`),
  INDEX `idx_user_email` (`user_email`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `orders` (
  `order_id` VARCHAR(64) PRIMARY KEY,
  `user_email` VARCHAR(190) DEFAULT '',
  `payment_id` VARCHAR(64) DEFAULT NULL,
  `plan` VARCHAR(32) NOT NULL,
  `amount_paise` INT UNSIGNED NOT NULL,
  `currency` VARCHAR(10) NOT NULL DEFAULT 'INR',
  `receipt` VARCHAR(64) DEFAULT '',
  `status` VARCHAR(24) NOT NULL DEFAULT 'created',
  `created_at` INT UNSIGNED NOT NULL,
  `paid_at` INT UNSIGNED DEFAULT NULL,
  INDEX `idx_status` (`status`),
  INDEX `idx_order_email` (`user_email`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `gift_sessions` (
  `id` VARCHAR(32) PRIMARY KEY,
  `card_id` VARCHAR(16) NOT NULL,
  `event_type` VARCHAR(24) NOT NULL,
  `created_at` INT UNSIGNED NOT NULL,
  INDEX `idx_card_id` (`card_id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `reviews` (
  `id` VARCHAR(32) PRIMARY KEY,
  `slug` VARCHAR(64) NOT NULL,
  `name` VARCHAR(100) NOT NULL,
  `city` VARCHAR(80) DEFAULT 'India',
  `rating` TINYINT UNSIGNED NOT NULL DEFAULT 5,
  `text` TEXT NOT NULL,
  `status` ENUM('pending', 'approved', 'rejected') NOT NULL DEFAULT 'pending',
  `created_at` INT UNSIGNED NOT NULL,
  INDEX `idx_slug_status` (`slug`, `status`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `feedbacks` (
  `id` VARCHAR(32) PRIMARY KEY,
  `user_email` VARCHAR(190) DEFAULT '',
  `score` TINYINT UNSIGNED DEFAULT NULL,
  `heard_from` VARCHAR(64) DEFAULT '',
  `created_at` INT UNSIGNED NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `site_settings` (
  `setting_key` VARCHAR(64) PRIMARY KEY,
  `setting_value` LONGTEXT NOT NULL,
  `updated_at` INT UNSIGNED NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
