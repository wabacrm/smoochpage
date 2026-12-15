-- ============================================================================
-- SmoochPage — Production Additive Migration (Phase 2 Email + Starlight)
-- Target: u633762037_db (Hostinger MariaDB 12.3.4)
-- Safety: 100% additive & idempotent (CREATE TABLE IF NOT EXISTS / INSERT IGNORE).
--         Does NOT drop, truncate, overwrite, or delete any existing data.
--         Starlight is inserted with price_inr = 0, is_active = 0 until Admin sets price.
-- ============================================================================

SET NAMES utf8mb4;
SET time_zone = '+00:00';

-- 1. Email Templates
CREATE TABLE IF NOT EXISTS `email_templates` (
  `template_key` VARCHAR(64) NOT NULL,
  `name` VARCHAR(120) NOT NULL,
  `category` ENUM('transactional', 'marketing') NOT NULL DEFAULT 'transactional',
  `subject` VARCHAR(255) NOT NULL,
  `html_body` LONGTEXT NOT NULL,
  `text_body` LONGTEXT NOT NULL,
  `variables_json` TEXT NULL,
  `is_active` TINYINT(1) NOT NULL DEFAULT 1,
  `version` INT UNSIGNED NOT NULL DEFAULT 1,
  `created_at` INT UNSIGNED NOT NULL,
  `updated_at` INT UNSIGNED NOT NULL,
  PRIMARY KEY (`template_key`),
  KEY `idx_etpl_cat_active` (`category`, `is_active`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 2. Email Automation Rules
CREATE TABLE IF NOT EXISTS `email_automation_rules` (
  `id` VARCHAR(32) NOT NULL,
  `rule_key` VARCHAR(64) NOT NULL,
  `name` VARCHAR(120) NOT NULL,
  `event_name` VARCHAR(64) NOT NULL,
  `template_key` VARCHAR(64) NOT NULL,
  `category` ENUM('transactional', 'marketing') NOT NULL DEFAULT 'transactional',
  `delay_seconds` INT UNSIGNED NOT NULL DEFAULT 0,
  `max_attempts` TINYINT UNSIGNED NOT NULL DEFAULT 3,
  `conditions_json` TEXT NULL,
  `is_active` TINYINT(1) NOT NULL DEFAULT 1,
  `last_executed_at` INT UNSIGNED NULL,
  `sent_count` INT UNSIGNED NOT NULL DEFAULT 0,
  `failed_count` INT UNSIGNED NOT NULL DEFAULT 0,
  `created_at` INT UNSIGNED NOT NULL,
  `updated_at` INT UNSIGNED NOT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uniq_ear_rule_key` (`rule_key`),
  KEY `idx_ear_event_active` (`event_name`, `is_active`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 3. Email Marketing Preferences & Unsubscribe Tokens
CREATE TABLE IF NOT EXISTS `email_preferences` (
  `user_id` VARCHAR(32) NOT NULL,
  `email` VARCHAR(190) NOT NULL,
  `marketing_enabled` TINYINT(1) NOT NULL DEFAULT 0,
  `consent_source` VARCHAR(64) NOT NULL DEFAULT 'none',
  `consent_at` INT UNSIGNED NULL,
  `unsubscribed_at` INT UNSIGNED NULL,
  `unsubscribe_token_hash` VARCHAR(64) NOT NULL,
  `updated_at` INT UNSIGNED NOT NULL,
  PRIMARY KEY (`user_id`),
  UNIQUE KEY `uniq_epref_token_hash` (`unsubscribe_token_hash`),
  KEY `idx_epref_email` (`email`),
  KEY `idx_epref_marketing` (`marketing_enabled`, `unsubscribed_at`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 4. Email Suppressions
CREATE TABLE IF NOT EXISTS `email_suppressions` (
  `email` VARCHAR(190) NOT NULL,
  `scope` ENUM('marketing', 'all') NOT NULL DEFAULT 'marketing',
  `reason` VARCHAR(120) NOT NULL DEFAULT 'user_unsubscribed',
  `source` VARCHAR(64) NOT NULL DEFAULT 'unsubscribe_link',
  `created_at` INT UNSIGNED NOT NULL,
  PRIMARY KEY (`email`),
  KEY `idx_esup_scope` (`scope`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 5. Marketing Campaigns
CREATE TABLE IF NOT EXISTS `email_campaigns` (
  `id` VARCHAR(32) NOT NULL,
  `name` VARCHAR(120) NOT NULL,
  `subject` VARCHAR(255) NOT NULL,
  `template_key` VARCHAR(64) NOT NULL,
  `segment` VARCHAR(48) NOT NULL DEFAULT 'all_opted_in',
  `status` ENUM('draft', 'scheduled', 'processing', 'sent', 'cancelled') NOT NULL DEFAULT 'draft',
  `scheduled_at` INT UNSIGNED NULL,
  `total_targeted` INT UNSIGNED NOT NULL DEFAULT 0,
  `sent_count` INT UNSIGNED NOT NULL DEFAULT 0,
  `failed_count` INT UNSIGNED NOT NULL DEFAULT 0,
  `suppressed_count` INT UNSIGNED NOT NULL DEFAULT 0,
  `created_by` VARCHAR(32) NULL,
  `created_at` INT UNSIGNED NOT NULL,
  `updated_at` INT UNSIGNED NOT NULL,
  PRIMARY KEY (`id`),
  KEY `idx_ecamp_status_sched` (`status`, `scheduled_at`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 6. Email Queue
CREATE TABLE IF NOT EXISTS `email_queue` (
  `id` VARCHAR(32) NOT NULL,
  `idempotency_key` VARCHAR(128) NOT NULL,
  `rule_id` VARCHAR(32) NULL,
  `campaign_id` VARCHAR(32) NULL,
  `event_name` VARCHAR(64) NOT NULL,
  `event_id` VARCHAR(64) NULL,
  `user_id` VARCHAR(32) NULL,
  `recipient_email` VARCHAR(190) NOT NULL,
  `template_key` VARCHAR(64) NOT NULL,
  `category` ENUM('transactional', 'marketing') NOT NULL DEFAULT 'transactional',
  `subject` VARCHAR(255) NOT NULL,
  `payload_json` LONGTEXT NOT NULL,
  `status` ENUM('pending', 'processing', 'sent', 'failed', 'cancelled', 'suppressed') NOT NULL DEFAULT 'pending',
  `attempts` TINYINT UNSIGNED NOT NULL DEFAULT 0,
  `max_attempts` TINYINT UNSIGNED NOT NULL DEFAULT 3,
  `scheduled_at` INT UNSIGNED NOT NULL,
  `next_retry_at` INT UNSIGNED NULL,
  `last_attempt_at` INT UNSIGNED NULL,
  `sent_at` INT UNSIGNED NULL,
  `error_category` VARCHAR(48) NULL,
  `last_error` VARCHAR(500) NULL,
  `worker_token` VARCHAR(64) NULL,
  `lease_expires_at` INT UNSIGNED NULL,
  `created_at` INT UNSIGNED NOT NULL,
  `updated_at` INT UNSIGNED NOT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uniq_equeue_idempotency` (`idempotency_key`),
  KEY `idx_equeue_due` (`status`, `scheduled_at`, `next_retry_at`),
  KEY `idx_equeue_lease` (`status`, `lease_expires_at`),
  KEY `idx_equeue_recipient` (`recipient_email`),
  KEY `idx_equeue_campaign` (`campaign_id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 7. Seed Email Templates (INSERT IGNORE preserves any edits)
INSERT IGNORE INTO `email_templates` (`template_key`, `name`, `category`, `subject`, `html_body`, `text_body`, `variables_json`, `is_active`, `version`, `created_at`, `updated_at`) VALUES
('welcome_user', 'Welcome Email', 'transactional', 'Welcome to SmoochPage, {{customer_name}}! 💌',
 '<p>Hi {{customer_name}},</p><p>Welcome to SmoochPage Studio! Your account is ready to create interactive greeting cards, memories, and surprises.</p><p style="margin:20px 0"><a href="{{site_url}}/templates" style="background:#8E2F43;color:#fff;padding:12px 22px;border-radius:999px;text-decoration:none;font-weight:bold">Browse Templates ✨</a></p>',
 'Hi {{customer_name}}, Welcome to SmoochPage Studio! Browse templates at {{site_url}}/templates',
 '["customer_name","site_url","support_email"]', 1, 1, UNIX_TIMESTAMP(), UNIX_TIMESTAMP()),
('card_published', 'Card Published Confirmation', 'transactional', 'Your SmoochPage card "{{card_title}}" is live ✨',
 '<p>Hi {{customer_name}},</p><p>Your <strong>{{template_name}}</strong> card (<strong>{{card_title}}</strong>) has been published and is ready to share.</p><p style="margin:20px 0"><a href="{{card_url}}" style="background:#8E2F43;color:#fff;padding:12px 22px;border-radius:999px;text-decoration:none;font-weight:bold">Open Card Link</a></p><p style="font-size:12px;color:#5E5650">For privacy, passcodes and private notes are never included in emails.</p>',
 'Hi {{customer_name}}, Your {{template_name}} card ({{card_title}}) is live: {{card_url}}',
 '["customer_name","template_name","card_title","card_url","site_url"]', 1, 1, UNIX_TIMESTAMP(), UNIX_TIMESTAMP()),
('order_created', 'Order Received', 'transactional', 'Order {{order_id}} created — SmoochPage',
 '<p>Hi {{customer_name}},</p><p>We received your order <strong>{{order_id}}</strong> for <strong>{{template_name}}</strong> ({{order_amount}}).</p><p>Complete your Razorpay payment anytime from your checkout window.</p>',
 'Hi {{customer_name}}, Order {{order_id}} for {{template_name}} ({{order_amount}}) was created.',
 '["customer_name","order_id","order_amount","template_name","site_url"]', 1, 1, UNIX_TIMESTAMP(), UNIX_TIMESTAMP()),
('payment_succeeded', 'Payment Confirmed', 'transactional', 'Payment Confirmed — {{template_name}} ({{order_id}})',
 '<p>Hi {{customer_name}},</p><p>Thank you! Your payment of <strong>{{order_amount}}</strong> for <strong>{{template_name}}</strong> is confirmed.</p><p>Order ID: <code>{{order_id}}</code> · Payment ID: <code>{{payment_id}}</code></p><p style="margin:20px 0"><a href="{{site_url}}/account?tab=payments" style="background:#8E2F43;color:#fff;padding:12px 22px;border-radius:999px;text-decoration:none;font-weight:bold">View My Account</a></p>',
 'Hi {{customer_name}}, Payment of {{order_amount}} for {{template_name}} is confirmed. Order: {{order_id}}',
 '["customer_name","order_id","payment_id","order_amount","template_name","site_url"]', 1, 1, UNIX_TIMESTAMP(), UNIX_TIMESTAMP()),
('payment_failed', 'Payment Failed Notice', 'transactional', 'Payment did not complete for order {{order_id}}',
 '<p>Hi {{customer_name}},</p><p>Your payment attempt for <strong>{{template_name}}</strong> ({{order_amount}}) did not complete.</p><p>No funds were captured for this attempt. You can safely retry from <a href="{{site_url}}/templates">{{site_url}}/templates</a>.</p>',
 'Hi {{customer_name}}, Your payment attempt for {{template_name}} ({{order_amount}}) did not complete.',
 '["customer_name","order_id","order_amount","template_name","site_url"]', 1, 1, UNIX_TIMESTAMP(), UNIX_TIMESTAMP()),
('subscription_activated', 'Subscription Activated', 'transactional', 'Your {{subscription_plan}} plan is active 🎉',
 '<p>Hi {{customer_name}},</p><p>Your <strong>{{subscription_plan}}</strong> monthly discount membership is now active until <strong>{{expiry_date}}</strong>.</p><p style="margin:20px 0"><a href="{{site_url}}/account" style="background:#8E2F43;color:#fff;padding:12px 22px;border-radius:999px;text-decoration:none;font-weight:bold">View Membership</a></p>',
 'Hi {{customer_name}}, Your {{subscription_plan}} plan is active until {{expiry_date}}.',
 '["customer_name","subscription_plan","expiry_date","order_id","site_url"]', 1, 1, UNIX_TIMESTAMP(), UNIX_TIMESTAMP()),
('refund_completed', 'Refund Processed', 'transactional', 'Refund confirmed for order {{order_id}}',
 '<p>Hi {{customer_name}},</p><p>Your refund of <strong>{{order_amount}}</strong> for order <code>{{order_id}}</code> has been processed by Razorpay.</p><p>Funds typically reflect in your original payment method within 5–7 business days.</p>',
 'Hi {{customer_name}}, Refund of {{order_amount}} for order {{order_id}} has been processed.',
 '["customer_name","order_id","order_amount","support_email"]', 1, 1, UNIX_TIMESTAMP(), UNIX_TIMESTAMP()),
('abandoned_cart_1h', 'Abandoned Checkout Reminder', 'marketing', 'Complete your {{template_name}} gift on SmoochPage 💌',
 '<p>Hi {{customer_name}},</p><p>You left <strong>{{template_name}}</strong> ({{order_amount}}) in checkout. Your design is waiting whenever you are ready.</p><p style="margin:20px 0"><a href="{{site_url}}/templates" style="background:#8E2F43;color:#fff;padding:12px 22px;border-radius:999px;text-decoration:none;font-weight:bold">Return to SmoochPage</a></p>',
 'Hi {{customer_name}}, Complete your {{template_name}} ({{order_amount}}) checkout at {{site_url}}/templates',
 '["customer_name","template_name","order_amount","order_id","site_url"]', 1, 1, UNIX_TIMESTAMP(), UNIX_TIMESTAMP()),
('subscription_expiring', 'Subscription Expiry Reminder', 'transactional', 'Your {{subscription_plan}} membership renews/expires on {{expiry_date}}',
 '<p>Hi {{customer_name}},</p><p>Your <strong>{{subscription_plan}}</strong> membership cycle ends on <strong>{{expiry_date}}</strong>.</p><p>Your previously purchased templates and published cards remain accessible even after a cycle ends.</p>',
 'Hi {{customer_name}}, Your {{subscription_plan}} membership cycle ends on {{expiry_date}}.',
 '["customer_name","subscription_plan","expiry_date","site_url"]', 1, 1, UNIX_TIMESTAMP(), UNIX_TIMESTAMP()),
('subscription_expired', 'Subscription Expired Notice', 'transactional', 'Your {{subscription_plan}} membership has ended',
 '<p>Hi {{customer_name}},</p><p>Your <strong>{{subscription_plan}}</strong> membership ended on <strong>{{expiry_date}}</strong>. Any templates you purchased individually and all published cards remain permanently accessible.</p><p style="margin:20px 0"><a href="{{site_url}}/pricing" style="background:#8E2F43;color:#fff;padding:12px 22px;border-radius:999px;text-decoration:none;font-weight:bold">Renew Membership</a></p>',
 'Hi {{customer_name}}, Your {{subscription_plan}} membership ended on {{expiry_date}}. Renew at {{site_url}}/pricing',
 '["customer_name","subscription_plan","expiry_date","site_url"]', 1, 1, UNIX_TIMESTAMP(), UNIX_TIMESTAMP());

-- 8. Seed Automation Rules
INSERT IGNORE INTO `email_automation_rules` (`id`, `rule_key`, `name`, `event_name`, `template_key`, `category`, `delay_seconds`, `max_attempts`, `is_active`, `created_at`, `updated_at`) VALUES
('rule_welcome',    'welcome_on_signup',     'Welcome Email on Signup',       'user.registered',        'welcome_user',           'transactional', 0,    3, 1, UNIX_TIMESTAMP(), UNIX_TIMESTAMP()),
('rule_card_pub',   'card_published_notice', 'Card Published Confirmation',   'card.published',         'card_published',         'transactional', 0,    3, 1, UNIX_TIMESTAMP(), UNIX_TIMESTAMP()),
('rule_order_mk',   'order_created_notice',  'Order Created Confirmation',    'order.created',          'order_created',          'transactional', 0,    3, 0, UNIX_TIMESTAMP(), UNIX_TIMESTAMP()),
('rule_pay_ok',     'payment_confirmed',     'Payment & Purchase Receipt',    'payment.succeeded',      'payment_succeeded',      'transactional', 0,    5, 1, UNIX_TIMESTAMP(), UNIX_TIMESTAMP()),
('rule_pay_fail',   'payment_failed_notice', 'Payment Failed Notification',   'payment.failed',         'payment_failed',         'transactional', 0,    3, 1, UNIX_TIMESTAMP(), UNIX_TIMESTAMP()),
('rule_sub_active', 'subscription_welcome',  'Subscription Activated Notice', 'subscription.activated', 'subscription_activated', 'transactional', 0,    3, 1, UNIX_TIMESTAMP(), UNIX_TIMESTAMP()),
('rule_sub_exp3d',  'subscription_expiring_3d','Subscription Expiry Reminder', 'subscription.expiring',  'subscription_expiring',  'transactional', 0,    3, 1, UNIX_TIMESTAMP(), UNIX_TIMESTAMP()),
('rule_sub_expd',   'subscription_expired_notice','Subscription Expired Notice','subscription.expired', 'subscription_expired',   'transactional', 0,    3, 1, UNIX_TIMESTAMP(), UNIX_TIMESTAMP()),
('rule_refund',     'refund_confirmed',      'Refund Confirmation',           'refund.completed',       'refund_completed',       'transactional', 0,    5, 1, UNIX_TIMESTAMP(), UNIX_TIMESTAMP()),
('rule_cart_1h',    'abandoned_cart_1h',     'Abandoned Checkout (1h)',       'cart.abandoned',         'abandoned_cart_1h',      'marketing',     3600, 2, 1, UNIX_TIMESTAMP(), UNIX_TIMESTAMP());

-- 9. Seed Starlight Birthday Keepsake (unavailable & unpriced until Admin configures)
INSERT IGNORE INTO `templates` (
  `slug`, `template_key`, `title`, `category`, `category_label`, `tagline`,
  `price_inr`, `mrp_inr`, `discount_pct`, `rating`, `review_count`, `likes_count`,
  `badge`, `is_dark_special`, `coming_soon`, `gradient`, `accent`, `emoji`,
  `highlights_json`, `best_for_json`, `is_pro`, `is_active`, `sort_order`, `created_at`, `updated_at`
) VALUES (
  'birthday-starlight-keepsake',
  'starlight',
  'Starlight Birthday Keepsake',
  'birthday',
  'Birthday Experience',
  'A 9-scene interactive birthday journey with Cupid’s bow entry, blooming heart tree, custom cake wish, 5 balloon pops, and wax-sealed letter.',
  0,
  0,
  0,
  0.00,
  0,
  0,
  'Admin Price Pending',
  0,
  1,
  'linear-gradient(135deg, #FFF4E6 0%, #FFD8A8 100%)',
  '#F472B6',
  '✨',
  '["9 interactive scenes including Cupid’s bow, Heart Tree & Cake Wish","5 personalized poppable balloon affirmations + 0–5 fairy-light photos","Wax-sealed birthday letter & grand finale keepsake"]',
  '["Partner","Best Friend","Sister","Milestone Birthday"]',
  0,
  0,
  12,
  UNIX_TIMESTAMP(),
  UNIX_TIMESTAMP()
);

-- 10. Verification
SHOW TABLES LIKE 'email_%';
SELECT slug, template_key, price_inr, is_pro, is_active, coming_soon FROM `templates` WHERE `slug` = 'birthday-starlight-keepsake';
