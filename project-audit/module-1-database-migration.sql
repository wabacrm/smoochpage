-- ============================================================================
-- SmoochPage 2.0 — Module 1 Additive Database Migration
-- Target: Hostinger MySQL / MariaDB (phpMyAdmin)
-- Safety: Additive & backward-compatible only. Does NOT drop, truncate,
--         or overwrite existing production prices, orders, purchases, or users.
-- ============================================================================

SET NAMES utf8mb4;
SET time_zone = '+00:00';

-- ----------------------------------------------------------------------------
-- 1. Extend `templates` with storefront catalog metadata columns (additive)
-- ----------------------------------------------------------------------------
ALTER TABLE `templates`
  ADD COLUMN IF NOT EXISTS `category_label` VARCHAR(80) NOT NULL DEFAULT 'Love Template' AFTER `category`,
  ADD COLUMN IF NOT EXISTS `tagline` VARCHAR(255) NOT NULL DEFAULT '' AFTER `category_label`,
  ADD COLUMN IF NOT EXISTS `mrp_inr` INT UNSIGNED NOT NULL DEFAULT 0 AFTER `price_inr`,
  ADD COLUMN IF NOT EXISTS `discount_pct` TINYINT UNSIGNED NOT NULL DEFAULT 0 AFTER `mrp_inr`,
  ADD COLUMN IF NOT EXISTS `rating` DECIMAL(3,2) NOT NULL DEFAULT 4.80 AFTER `discount_pct`,
  ADD COLUMN IF NOT EXISTS `review_count` INT UNSIGNED NOT NULL DEFAULT 0 AFTER `rating`,
  ADD COLUMN IF NOT EXISTS `likes_count` INT UNSIGNED NOT NULL DEFAULT 0 AFTER `review_count`,
  ADD COLUMN IF NOT EXISTS `badge` VARCHAR(40) NULL AFTER `likes_count`,
  ADD COLUMN IF NOT EXISTS `is_dark_special` TINYINT(1) NOT NULL DEFAULT 0 AFTER `badge`,
  ADD COLUMN IF NOT EXISTS `coming_soon` TINYINT(1) NOT NULL DEFAULT 0 AFTER `is_dark_special`,
  ADD COLUMN IF NOT EXISTS `gradient` VARCHAR(255) NOT NULL DEFAULT '' AFTER `coming_soon`,
  ADD COLUMN IF NOT EXISTS `accent` VARCHAR(32) NOT NULL DEFAULT '#E04D6D' AFTER `gradient`,
  ADD COLUMN IF NOT EXISTS `emoji` VARCHAR(16) NOT NULL DEFAULT '💌' AFTER `accent`,
  ADD COLUMN IF NOT EXISTS `highlights_json` TEXT NULL AFTER `emoji`,
  ADD COLUMN IF NOT EXISTS `best_for_json` TEXT NULL AFTER `highlights_json`;

-- ----------------------------------------------------------------------------
-- 2. Seed all 11 canonical templates safely (INSERT IGNORE preserves any
--    existing production template rows, pricing, or admin customizations)
-- ----------------------------------------------------------------------------
INSERT IGNORE INTO `templates` (
  `slug`, `template_key`, `title`, `category`, `category_label`, `tagline`,
  `price_inr`, `mrp_inr`, `discount_pct`, `rating`, `review_count`, `likes_count`,
  `badge`, `is_dark_special`, `coming_soon`, `gradient`, `accent`, `emoji`,
  `highlights_json`, `best_for_json`, `is_pro`, `is_active`, `sort_order`, `created_at`, `updated_at`
) VALUES
(
  'for-my-princess', 'love', 'For My Princess', 'romance', 'Love Template',
  'A handwritten love letter, romantic couple timeline, virtual gifts, and AI love poem for your favorite person.',
  49, 229, 79, 4.90, 412, 286, 'Most Popular', 0, 0,
  'linear-gradient(135deg, #FFE4EB 0%, #F9B8C8 100%)', '#E04D6D', '👑',
  '["Couple Photo auto-adapts page colors & mood","Wax-seal animated reveal with handwritten note","Promises with live day countdown + her private reply"]',
  '["Girlfriend","Wife","Crush","Anniversary"]',
  1, 1, 1, UNIX_TIMESTAMP(), UNIX_TIMESTAMP()
),
(
  'birthday-special', 'bday', 'Birthday Special', 'birthday', 'Birthday Template',
  'Interactive birthday cake with blowable candles, confetti, and a custom wish card.',
  0, 49, 100, 4.70, 327, 194, 'Free', 0, 0,
  'linear-gradient(135deg, #FFF4E6 0%, #FFD8A8 100%)', '#E07A22', '🎂',
  '["Tap-to-blow 3 flickering birthday candles","Confetti burst + downloadable Keepsake PNG","Works instantly on any phone browser"]',
  '["Best Friend","Partner","Sibling","Colleague"]',
  0, 1, 2, UNIX_TIMESTAMP(), UNIX_TIMESTAMP()
),
(
  'loveflix', 'loveos', 'LoveFlix', 'proposal', 'Cinematic Special',
  'A Netflix-inspired couple micro-site featuring your love story as episodes, Polaroid scenes, and finale.',
  149, 499, 70, 4.90, 268, 341, 'Bestseller', 1, 0,
  'linear-gradient(135deg, #1E1418 0%, #581828 100%)', '#E50914', '🎬',
  '["Dark-mode streaming UI customized with your names","Episode-style memories gallery & date countdown","Romantic soundtrack & confetti finale reveal"]',
  '["Anniversary","Proposal","Long Distance","Valentine"]',
  1, 1, 3, UNIX_TIMESTAMP(), UNIX_TIMESTAMP()
),
(
  'sweet-proposal', 'dinner', 'Sweet Proposal', 'proposal', 'Proposal & Date',
  'Candlelight dinner invite, cute 2D flowers proposal sketch, and a Yes/No surprise button.',
  69, 249, 72, 4.80, 189, 215, 'Trending', 0, 0,
  'linear-gradient(135deg, #FFF0F3 0%, #FFC2D1 100%)', '#C9184A', '💍',
  '["Cute 2D cartoon proposal scene with flowers","3-course date menu + secret love quiz","Her private Yes/No & thoughts response hub"]',
  '["Proposal","Date Night","Valentine","Crush"]',
  1, 1, 4, UNIX_TIMESTAMP(), UNIX_TIMESTAMP()
),
(
  'best-friend-box', 'bestie', 'Best Friend Box', 'friendship', 'Friendship Pack',
  'Inside jokes, shared chaos scoreboard, bucket list cards, and chaotic appreciation gifts.',
  49, 199, 75, 4.80, 154, 162, NULL, 0, 0,
  'linear-gradient(135deg, #EAF6FF 0%, #BDE0FE 100%)', '#2B7A9E', '🤝',
  '["Friendship milestones & inside-joke cards","Tap-to-pop virtual chai, maggi & high-five gifts","Zero cringe, 100% relatable Indian bestie vibes"]',
  '["Best Friend","Roommate","College Buddy","Sibling"]',
  1, 1, 5, UNIX_TIMESTAMP(), UNIX_TIMESTAMP()
),
(
  'memory-book', 'membook', 'Memory Book', 'romance', 'Scrapbook Edition',
  'Polaroid scrapbook with captions, handwritten jhumka & smile notes, and couple song mood.',
  59, 249, 76, 4.90, 203, 240, NULL, 0, 0,
  'linear-gradient(135deg, #F6EFE8 0%, #E7D4C0 100%)', '#7B4F35', '📸',
  '["Up to 6 Polaroid photo memories with captions","Things I Love About You + favorite outfits list","Private 4-digit PIN lock + instant delete control"]',
  '["Anniversary","Long Distance","Partner","Memories"]',
  1, 1, 6, UNIX_TIMESTAMP(), UNIX_TIMESTAMP()
),
(
  'diwali-lights', 'diwali', 'Diwali Lights', 'festive', 'Festive Special',
  'Interactive floating diyas, mithai box, and warm festive blessings crafted with Indian doodles.',
  49, 149, 67, 4.70, 98, 118, 'Festive', 0, 0,
  'linear-gradient(135deg, #FFF3CC 0%, #F7C873 100%)', '#B86B00', '🪔',
  '["Tap to light sparkling hand-drawn diyas","Virtual Kaju Katli, Gulab Jamun & Laddu gifts","Works in Hinglish & English for family or partner"]',
  '["Diwali","Family","Partner","Festive Wishes"]',
  1, 1, 7, UNIX_TIMESTAMP(), UNIX_TIMESTAMP()
),
(
  'seal-todo-sorry', 'sorry', 'Seal & Forgive Me', 'apology', 'Apology Card',
  'A heartfelt apology letter sealed in wax with virtual golgappe peace offerings.',
  0, 49, 100, 4.80, 145, 132, 'Free', 0, 0,
  'linear-gradient(135deg, #F3F0FF 0%, #D0BFFF 100%)', '#6741D9', '🥺',
  '["Cute apology note with gentle floating hearts","Virtual peace-offering treats she can accept","Instant private link — ready in 60 seconds"]',
  '["Boyfriend","Girlfriend","Best Friend","Peace Offering"]',
  0, 1, 8, UNIX_TIMESTAMP(), UNIX_TIMESTAMP()
),
(
  'miss-you-closer', 'miss', 'Miss You Closer', 'apology', 'Long Distance',
  'Bring miles closer with a live hug meter, next-meeting countdown, and constellation wishes.',
  25, 99, 75, 4.80, 176, 189, NULL, 0, 0,
  'linear-gradient(135deg, #E8F5E9 0%, #A5D6A7 100%)', '#2E7D32', '🫂',
  '["Live countdown to your next meeting day","Interactive tap-to-send a virtual tight hug","Private & hidden from Google search"]',
  '["Long Distance","Partner","Miss You","Husband/Wife"]',
  1, 1, 9, UNIX_TIMESTAMP(), UNIX_TIMESTAMP()
),
(
  'thank-you-note', 'thanks', 'Thank You Note', 'apology', 'Gratitude Card',
  'A warm, interactive thank-you card with a surprise reveal and heartfelt appreciation treats.',
  0, 49, 100, 4.80, 112, 104, 'Free', 0, 0,
  'linear-gradient(135deg, #FFF8E7 0%, #FFE0B2 100%)', '#D97706', '🙏',
  '["Warm wax-seal reveal with personal appreciation message","Interactive bouquet & gratitude treats","Works in Hinglish & English on any phone"]',
  '["Mentor","Friend","Partner","Family"]',
  0, 1, 10, UNIX_TIMESTAMP(), UNIX_TIMESTAMP()
),
(
  'cheer-up-hug', 'cheer', 'Cheer Up Hug', 'friendship', 'Mood Lifter',
  'Send an instant smile with floating doodles, comfort treats, and an interactive mood-boost surprise.',
  0, 49, 100, 4.80, 128, 119, 'Free', 0, 0,
  'linear-gradient(135deg, #E0F7FA 0%, #B2EBF2 100%)', '#00838F', '🌈',
  '["Interactive comfort treats & mood booster reveal","Gentle animations crafted to make them smile","Private shareable link with zero setup"]',
  '["Best Friend","Partner","Sibling","Tough Day"]',
  0, 1, 11, UNIX_TIMESTAMP(), UNIX_TIMESTAMP()
);

-- ----------------------------------------------------------------------------
-- 3. Persistent Recipient PIN Unlock Rate Limiting Table
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS `card_unlock_attempts` (
  `attempt_key` VARCHAR(96) NOT NULL,
  `card_id` VARCHAR(32) NOT NULL,
  `ip_hash` VARCHAR(64) NOT NULL,
  `failed_count` INT UNSIGNED NOT NULL DEFAULT 0,
  `first_failed_at` INT UNSIGNED NOT NULL DEFAULT 0,
  `last_failed_at` INT UNSIGNED NOT NULL DEFAULT 0,
  `locked_until` INT UNSIGNED NOT NULL DEFAULT 0,
  PRIMARY KEY (`attempt_key`),
  KEY `idx_unlock_card` (`card_id`),
  KEY `idx_unlock_ip` (`ip_hash`),
  KEY `idx_unlock_locked` (`locked_until`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ----------------------------------------------------------------------------
-- 4. Paid Monthly Subscription Plans (Discount Model — DB-Backed)
--    NOTE: `monthly_discount_cap_inr` is NULL until approved/configured by admin.
--          Until configured (> 0), discounted subscription purchases are blocked
--          and full-price template purchases remain available.
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS `subscription_plans` (
  `plan_code` VARCHAR(32) NOT NULL,
  `name` VARCHAR(80) NOT NULL,
  `price_inr` INT UNSIGNED NOT NULL,
  `billing_interval` ENUM('monthly') NOT NULL DEFAULT 'monthly',
  `discount_percent` TINYINT UNSIGNED NOT NULL,
  `monthly_redemption_limit` INT UNSIGNED NOT NULL,
  `monthly_discount_cap_inr` INT UNSIGNED NULL DEFAULT NULL,
  `is_active` TINYINT(1) NOT NULL DEFAULT 1,
  `sort_order` INT NOT NULL DEFAULT 0,
  `created_at` INT UNSIGNED NOT NULL,
  `updated_at` INT UNSIGNED NULL,
  PRIMARY KEY (`plan_code`),
  KEY `idx_sub_plans_active_sort` (`is_active`, `sort_order`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

INSERT IGNORE INTO `subscription_plans` (
  `plan_code`, `name`, `price_inr`, `billing_interval`, `discount_percent`, `monthly_redemption_limit`, `monthly_discount_cap_inr`, `is_active`, `sort_order`, `created_at`, `updated_at`
) VALUES
('creator_starter', 'Creator Starter', 99,  'monthly', 15, 5,  NULL, 1, 1, UNIX_TIMESTAMP(), UNIX_TIMESTAMP()),
('creator_pro',     'Creator Pro',     249, 'monthly', 20, 20, NULL, 1, 2, UNIX_TIMESTAMP(), UNIX_TIMESTAMP()),
('creator_premium', 'Creator Premium', 599, 'monthly', 25, 75, NULL, 1, 3, UNIX_TIMESTAMP(), UNIX_TIMESTAMP());

-- ----------------------------------------------------------------------------
-- 5. Permanent Individual Template Ownership (`template_entitlements`)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS `template_entitlements` (
  `id` VARCHAR(32) NOT NULL,
  `user_id` VARCHAR(32) NOT NULL,
  `template_slug` VARCHAR(64) NOT NULL,
  `template_key` VARCHAR(24) NOT NULL,
  `order_id` VARCHAR(64) NULL,
  `source` ENUM('purchase', 'legacy_pro', 'admin_grant') NOT NULL DEFAULT 'purchase',
  `status` ENUM('active', 'refunded', 'revoked') NOT NULL DEFAULT 'active',
  `granted_at` INT UNSIGNED NOT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uniq_tpl_entitlement_order` (`order_id`),
  KEY `idx_tpl_ent_user_slug_status` (`user_id`, `template_slug`, `status`),
  KEY `idx_tpl_ent_user_key_status` (`user_id`, `template_key`, `status`),
  CONSTRAINT `fk_tpl_ent_user`
    FOREIGN KEY (`user_id`) REFERENCES `users` (`id`)
    ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT `fk_tpl_ent_order`
    FOREIGN KEY (`order_id`) REFERENCES `orders` (`order_id`)
    ON DELETE SET NULL ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ----------------------------------------------------------------------------
-- 6. Customer Paid Monthly Subscriptions (`subscriptions` — Discount Tracking)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS `subscriptions` (
  `id` VARCHAR(32) NOT NULL,
  `user_id` VARCHAR(32) NOT NULL,
  `plan_code` VARCHAR(32) NOT NULL,
  `order_id` VARCHAR(64) NOT NULL,
  `payment_id` VARCHAR(64) NULL,
  `status` ENUM('active', 'cancelled', 'expired', 'refunded') NOT NULL DEFAULT 'active',
  `discount_percent` TINYINT UNSIGNED NOT NULL,
  `monthly_redemption_limit` INT UNSIGNED NOT NULL,
  `redemptions_used` INT UNSIGNED NOT NULL DEFAULT 0,
  `monthly_discount_cap_paise` INT UNSIGNED NOT NULL DEFAULT 0,
  `discount_used_paise` INT UNSIGNED NOT NULL DEFAULT 0,
  `cycle_start` INT UNSIGNED NOT NULL,
  `cycle_end` INT UNSIGNED NOT NULL,
  `cancelled_at` INT UNSIGNED NULL,
  `created_at` INT UNSIGNED NOT NULL,
  `updated_at` INT UNSIGNED NOT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uniq_subscriptions_order` (`order_id`),
  KEY `idx_subscriptions_user_status_end` (`user_id`, `status`, `cycle_end`),
  KEY `idx_subscriptions_plan` (`plan_code`),
  CONSTRAINT `fk_subscriptions_user`
    FOREIGN KEY (`user_id`) REFERENCES `users` (`id`)
    ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT `fk_subscriptions_plan`
    FOREIGN KEY (`plan_code`) REFERENCES `subscription_plans` (`plan_code`)
    ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT `fk_subscriptions_order`
    FOREIGN KEY (`order_id`) REFERENCES `orders` (`order_id`)
    ON DELETE RESTRICT ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ----------------------------------------------------------------------------
-- 6b. Order-Scoped Subscription Discount Reservations (`subscription_discount_reservations`)
--     Prevents concurrent checkout sessions from overspending redemptions or cap.
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS `subscription_discount_reservations` (
  `order_id` VARCHAR(64) NOT NULL,
  `subscription_id` VARCHAR(32) NOT NULL,
  `user_id` VARCHAR(32) NOT NULL,
  `discount_paise` INT UNSIGNED NOT NULL,
  `status` ENUM('reserved', 'consumed', 'released', 'expired', 'refunded') NOT NULL DEFAULT 'reserved',
  `expires_at` INT UNSIGNED NOT NULL,
  `created_at` INT UNSIGNED NOT NULL,
  `updated_at` INT UNSIGNED NOT NULL,
  PRIMARY KEY (`order_id`),
  KEY `idx_sub_res_sub_status_exp` (`subscription_id`, `status`, `expires_at`),
  KEY `idx_sub_res_user` (`user_id`),
  CONSTRAINT `fk_sub_res_order`
    FOREIGN KEY (`order_id`) REFERENCES `orders` (`order_id`)
    ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT `fk_sub_res_sub`
    FOREIGN KEY (`subscription_id`) REFERENCES `subscriptions` (`id`)
    ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ----------------------------------------------------------------------------
-- 6c. Captured-Payment Financial Reconciliation (`payment_reconciliations`)
--     Durable state machine when a captured payment cannot be fulfilled.
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS `payment_reconciliations` (
  `id` VARCHAR(32) NOT NULL,
  `order_id` VARCHAR(64) NOT NULL,
  `payment_id` VARCHAR(64) NOT NULL,
  `user_id` VARCHAR(32) NOT NULL,
  `amount_paise` INT UNSIGNED NOT NULL,
  `currency` VARCHAR(10) NOT NULL DEFAULT 'INR',
  `reason` VARCHAR(120) NOT NULL,
  `status` ENUM('reconciliation_required', 'refund_pending', 'refund_processing', 'refunded', 'refund_failed', 'resolved') NOT NULL DEFAULT 'reconciliation_required',
  `refund_reference` VARCHAR(64) NOT NULL,
  `provider_refund_id` VARCHAR(64) NULL,
  `refunded_amount_paise` INT UNSIGNED NULL,
  `attempt_count` INT UNSIGNED NOT NULL DEFAULT 0,
  `lease_token` VARCHAR(64) NULL,
  `lease_expires_at` INT UNSIGNED NULL DEFAULT NULL,
  `last_error` VARCHAR(255) NULL,
  `created_at` INT UNSIGNED NOT NULL,
  `updated_at` INT UNSIGNED NOT NULL,
  `resolved_at` INT UNSIGNED NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uniq_prec_order` (`order_id`),
  UNIQUE KEY `uniq_prec_payment` (`payment_id`),
  UNIQUE KEY `uniq_prec_refund_ref` (`refund_reference`),
  KEY `idx_prec_status_updated` (`status`, `updated_at`),
  KEY `idx_prec_lease` (`lease_expires_at`),
  KEY `idx_prec_user` (`user_id`),
  CONSTRAINT `fk_prec_order`
    FOREIGN KEY (`order_id`) REFERENCES `orders` (`order_id`)
    ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT `fk_prec_user`
    FOREIGN KEY (`user_id`) REFERENCES `users` (`id`)
    ON DELETE RESTRICT ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ----------------------------------------------------------------------------
-- 7. Additive columns on `orders` and `cards` (preserve all existing rows)
--    NOTE: `ADD COLUMN IF NOT EXISTS` works on Hostinger MariaDB 10.x; if using
--          strict MySQL 8.0 without IF NOT EXISTS support, omit `IF NOT EXISTS`.
-- ----------------------------------------------------------------------------
ALTER TABLE `orders`
  MODIFY COLUMN `status` ENUM('created', 'paid', 'failed', 'refunded', 'reconciliation_required') NOT NULL DEFAULT 'created',
  ADD COLUMN IF NOT EXISTS `order_type` ENUM('legacy_plan', 'template', 'subscription') NOT NULL DEFAULT 'legacy_plan' AFTER `plan`,
  ADD COLUMN IF NOT EXISTS `original_amount_paise` INT UNSIGNED NULL AFTER `template_slug`,
  ADD COLUMN IF NOT EXISTS `subscription_id` VARCHAR(32) NULL AFTER `original_amount_paise`,
  ADD COLUMN IF NOT EXISTS `subscription_plan_code` VARCHAR(32) NULL AFTER `subscription_id`,
  ADD COLUMN IF NOT EXISTS `subscription_discount_paise` INT UNSIGNED NOT NULL DEFAULT 0 AFTER `subscription_plan_code`,
  ADD COLUMN IF NOT EXISTS `discount_source` ENUM('none', 'subscription', 'coupon', 'stacked') NOT NULL DEFAULT 'none' AFTER `discount_paise`;

ALTER TABLE `cards`
  ADD COLUMN IF NOT EXISTS `entitlement_source` ENUM('free_template', 'template_purchase', 'legacy_credit') NULL AFTER `purchase_id`;

-- ----------------------------------------------------------------------------
-- ROLLBACK REFERENCE (Execute manually ONLY if reverting Module 1)
-- ----------------------------------------------------------------------------
-- ALTER TABLE `cards` DROP COLUMN IF EXISTS `entitlement_source`;
-- ALTER TABLE `orders`
--   DROP COLUMN IF EXISTS `discount_source`,
--   DROP COLUMN IF EXISTS `subscription_discount_paise`,
--   DROP COLUMN IF EXISTS `subscription_plan_code`,
--   DROP COLUMN IF EXISTS `subscription_id`,
--   DROP COLUMN IF EXISTS `original_amount_paise`,
--   DROP COLUMN IF EXISTS `order_type`;
-- DROP TABLE IF EXISTS `payment_reconciliations`;
-- DROP TABLE IF EXISTS `subscription_discount_reservations`;
-- DROP TABLE IF EXISTS `subscriptions`;
-- DROP TABLE IF EXISTS `template_entitlements`;
-- DROP TABLE IF EXISTS `subscription_plans`;
-- DROP TABLE IF EXISTS `card_unlock_attempts`;
-- ALTER TABLE `templates`
--   DROP COLUMN IF EXISTS `best_for_json`,
--   DROP COLUMN IF EXISTS `highlights_json`,
--   DROP COLUMN IF EXISTS `emoji`,
--   DROP COLUMN IF EXISTS `accent`,
--   DROP COLUMN IF EXISTS `gradient`,
--   DROP COLUMN IF EXISTS `coming_soon`,
--   DROP COLUMN IF EXISTS `is_dark_special`,
--   DROP COLUMN IF EXISTS `badge`,
--   DROP COLUMN IF EXISTS `likes_count`,
--   DROP COLUMN IF EXISTS `review_count`,
--   DROP COLUMN IF EXISTS `rating`,
--   DROP COLUMN IF EXISTS `discount_pct`,
--   DROP COLUMN IF EXISTS `mrp_inr`,
--   DROP COLUMN IF EXISTS `tagline`,
--   DROP COLUMN IF EXISTS `category_label`;
