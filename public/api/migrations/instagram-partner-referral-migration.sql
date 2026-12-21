-- SmoochPage Instagram Partner Referral System — Additive Migration
-- Target: MariaDB 10.6+ / MySQL 8+ (InnoDB, utf8mb4_unicode_ci)
--
-- IMPORTANT:
--   - Do NOT execute automatically on customer requests.
--   - Back up the production database before running in production.
--   - Safe to run once or repeatedly (CREATE TABLE IF NOT EXISTS + INSERT IGNORE).
--   - Disabling partner_referrals_enabled preserves all earned balances & statements.
--
-- Rollback (disposable environments only — NEVER drop tables containing paid history in production):
--   DROP TABLE IF EXISTS `referral_job_runs`;
--   DROP TABLE IF EXISTS `referral_ops_queue`;
--   DROP TABLE IF EXISTS `referral_payout_items`;
--   DROP TABLE IF EXISTS `referral_payout_batches`;
--   DROP TABLE IF EXISTS `referral_refund_events`;
--   DROP TABLE IF EXISTS `referral_commission_ledger`;
--   DROP TABLE IF EXISTS `referral_order_attributions`;
--   DROP TABLE IF EXISTS `referral_attributions`;
--   DROP TABLE IF EXISTS `referral_clicks`;
--   DROP TABLE IF EXISTS `referral_campaigns`;
--   DROP TABLE IF EXISTS `referral_slug_reservations`;
--   DROP TABLE IF EXISTS `referral_partners`;
--   DROP TABLE IF EXISTS `referral_policy_history`;
--   DROP TABLE IF EXISTS `referral_policy_config`;

CREATE TABLE IF NOT EXISTS `referral_policy_config` (
  `id` TINYINT UNSIGNED NOT NULL,
  `policy_version` INT UNSIGNED NOT NULL DEFAULT 1,
  `commission_bps` INT UNSIGNED NOT NULL DEFAULT 3000,
  `attribution_window_seconds` INT UNSIGNED NOT NULL DEFAULT 2592000,
  `hold_days` INT UNSIGNED NOT NULL DEFAULT 14,
  `payout_cutoff_day` TINYINT UNSIGNED NOT NULL DEFAULT 28,
  `payout_day_of_month` TINYINT UNSIGNED NOT NULL DEFAULT 5,
  `min_payout_paise` INT UNSIGNED NOT NULL DEFAULT 50000,
  `payouts_enabled` TINYINT(1) NOT NULL DEFAULT 0,
  `updated_by` VARCHAR(32) DEFAULT NULL,
  `updated_at` INT UNSIGNED NOT NULL,
  PRIMARY KEY (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

INSERT IGNORE INTO `referral_policy_config` (
  `id`, `policy_version`, `commission_bps`, `attribution_window_seconds`,
  `hold_days`, `payout_cutoff_day`, `payout_day_of_month`,
  `min_payout_paise`, `payouts_enabled`, `updated_by`, `updated_at`
) VALUES (
  1, 1, 3000, 2592000,
  14, 28, 5,
  50000, 0, NULL, UNIX_TIMESTAMP()
);

CREATE TABLE IF NOT EXISTS `referral_policy_history` (
  `id` VARCHAR(32) NOT NULL,
  `entity_type` ENUM('policy','partner','campaign') NOT NULL,
  `entity_id` VARCHAR(32) NOT NULL,
  `version` INT UNSIGNED NOT NULL,
  `change_reason` VARCHAR(255) NOT NULL,
  `snapshot_json` LONGTEXT NOT NULL,
  `changed_by` VARCHAR(32) DEFAULT NULL,
  `created_at` INT UNSIGNED NOT NULL,
  PRIMARY KEY (`id`),
  KEY `idx_rph_entity` (`entity_type`, `entity_id`, `version`),
  KEY `idx_rph_created` (`created_at`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `referral_partners` (
  `id` VARCHAR(32) NOT NULL,
  `user_id` VARCHAR(32) DEFAULT NULL,
  `invite_email` VARCHAR(190) NOT NULL DEFAULT '',
  `instagram_handle` VARCHAR(64) NOT NULL,
  `display_name` VARCHAR(120) NOT NULL,
  `slug` VARCHAR(48) NOT NULL,
  `status` ENUM('invited','active','paused','suspended') NOT NULL DEFAULT 'active',
  `commission_bps` INT UNSIGNED NOT NULL DEFAULT 3000,
  `policy_version` INT UNSIGNED NOT NULL DEFAULT 1,
  `payout_method` ENUM('upi','bank_transfer','unspecified') NOT NULL DEFAULT 'unspecified',
  `payout_label_masked` VARCHAR(80) NOT NULL DEFAULT '',
  `payout_details_enc` TEXT DEFAULT NULL,
  `default_destination` VARCHAR(160) NOT NULL DEFAULT '/templates',
  `bio_campaign_id` VARCHAR(32) DEFAULT NULL,
  `version` INT UNSIGNED NOT NULL DEFAULT 1,
  `notes` VARCHAR(500) NOT NULL DEFAULT '',
  `created_by` VARCHAR(32) DEFAULT NULL,
  `created_at` INT UNSIGNED NOT NULL,
  `updated_at` INT UNSIGNED NOT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_rp_slug` (`slug`),
  UNIQUE KEY `uq_rp_user_id` (`user_id`),
  KEY `idx_rp_status` (`status`),
  KEY `idx_rp_handle` (`instagram_handle`),
  KEY `idx_rp_invite_email` (`invite_email`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `referral_slug_reservations` (
  `scope` ENUM('partner','campaign') NOT NULL,
  `partner_id` VARCHAR(32) NOT NULL DEFAULT '',
  `slug` VARCHAR(64) NOT NULL,
  `owner_id` VARCHAR(32) NOT NULL,
  `reserved_at` INT UNSIGNED NOT NULL,
  PRIMARY KEY (`scope`, `partner_id`, `slug`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `referral_campaigns` (
  `id` VARCHAR(32) NOT NULL,
  `partner_id` VARCHAR(32) NOT NULL,
  `slug` VARCHAR(64) NOT NULL,
  `is_bio_link` TINYINT(1) NOT NULL DEFAULT 0,
  `name` VARCHAR(120) NOT NULL,
  `channel` ENUM('bio','reel','story','dm','other') NOT NULL DEFAULT 'reel',
  `destination_path` VARCHAR(160) NOT NULL,
  `status` ENUM('active','paused','archived') NOT NULL DEFAULT 'active',
  `created_at` INT UNSIGNED NOT NULL,
  `updated_at` INT UNSIGNED NOT NULL,
  `archived_at` INT UNSIGNED DEFAULT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_rc_partner_slug` (`partner_id`, `slug`),
  KEY `idx_rc_partner_status` (`partner_id`, `status`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `referral_clicks` (
  `id` VARCHAR(32) NOT NULL,
  `partner_id` VARCHAR(32) NOT NULL,
  `campaign_id` VARCHAR(32) NOT NULL,
  `visitor_hash` VARCHAR(64) DEFAULT NULL,
  `user_id` VARCHAR(32) DEFAULT NULL,
  `ip_prefix_hash` VARCHAR(64) NOT NULL,
  `ua_hash` VARCHAR(64) NOT NULL,
  `is_bot` TINYINT(1) NOT NULL DEFAULT 0,
  `is_qualified` TINYINT(1) NOT NULL DEFAULT 0,
  `is_eligible_for_attribution` TINYINT(1) NOT NULL DEFAULT 0,
  `campaign_status_at_click` VARCHAR(16) NOT NULL DEFAULT 'active',
  `partner_status_at_click` VARCHAR(16) NOT NULL DEFAULT 'active',
  `destination_path` VARCHAR(160) NOT NULL,
  `attribution_outcome` ENUM('won','existing_window','ineligible_bot','ineligible_paused','ineligible_self','ineligible_flag_off','cookie_missing','error') NOT NULL DEFAULT 'existing_window',
  `created_at` INT UNSIGNED NOT NULL,
  PRIMARY KEY (`id`),
  KEY `idx_rck_partner_created` (`partner_id`, `created_at`),
  KEY `idx_rck_campaign_created` (`campaign_id`, `created_at`),
  KEY `idx_rck_visitor_created` (`visitor_hash`, `created_at`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `referral_attributions` (
  `id` VARCHAR(32) NOT NULL,
  `subject_type` ENUM('visitor','user') NOT NULL,
  `subject_key` VARCHAR(64) NOT NULL,
  `partner_id` VARCHAR(32) NOT NULL,
  `campaign_id` VARCHAR(32) NOT NULL,
  `first_click_id` VARCHAR(32) NOT NULL,
  `first_click_at` INT UNSIGNED NOT NULL,
  `expires_at` INT UNSIGNED NOT NULL,
  `window_seconds` INT UNSIGNED NOT NULL DEFAULT 2592000,
  `commission_bps` INT UNSIGNED NOT NULL DEFAULT 3000,
  `policy_version` INT UNSIGNED NOT NULL DEFAULT 1,
  `bound_user_id` VARCHAR(32) DEFAULT NULL,
  `merged_from_visitor_hash` VARCHAR(64) DEFAULT NULL,
  `updated_at` INT UNSIGNED NOT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_ra_subject` (`subject_type`, `subject_key`),
  KEY `idx_ra_partner_click` (`partner_id`, `first_click_at`),
  KEY `idx_ra_expires` (`expires_at`),
  KEY `idx_ra_bound_user` (`bound_user_id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `referral_order_attributions` (
  `order_source` ENUM('template','bouquet') NOT NULL,
  `order_id` VARCHAR(64) NOT NULL,
  `user_id` VARCHAR(32) NOT NULL,
  `partner_id` VARCHAR(32) NOT NULL,
  `campaign_id` VARCHAR(32) NOT NULL,
  `first_click_id` VARCHAR(32) NOT NULL,
  `first_click_at` INT UNSIGNED NOT NULL,
  `window_expires_at` INT UNSIGNED NOT NULL,
  `order_created_at` INT UNSIGNED NOT NULL,
  `product_type` VARCHAR(24) NOT NULL,
  `product_slug` VARCHAR(64) DEFAULT NULL,
  `order_type` VARCHAR(24) NOT NULL,
  `is_test_order` TINYINT(1) NOT NULL DEFAULT 0,
  `is_eligible` TINYINT(1) NOT NULL DEFAULT 1,
  `ineligible_reason` VARCHAR(64) DEFAULT NULL,
  `commission_bps` INT UNSIGNED NOT NULL DEFAULT 3000,
  `policy_version` INT UNSIGNED NOT NULL DEFAULT 1,
  `gross_order_paise` INT UNSIGNED NOT NULL,
  `captured_paise` INT UNSIGNED NOT NULL DEFAULT 0,
  `refunded_paise` INT UNSIGNED NOT NULL DEFAULT 0,
  `gateway_fee_paise` INT UNSIGNED DEFAULT NULL,
  `gateway_tax_paise` INT UNSIGNED DEFAULT NULL,
  `fee_credit_paise` INT UNSIGNED NOT NULL DEFAULT 0,
  `fee_status` ENUM('awaiting_reconciliation','reconciled','not_applicable') NOT NULL DEFAULT 'awaiting_reconciliation',
  `fee_source` VARCHAR(32) DEFAULT NULL,
  `payment_id` VARCHAR(64) DEFAULT NULL,
  `settlement_id` VARCHAR(64) DEFAULT NULL,
  `dispute_status` ENUM('none','open','won','lost') NOT NULL DEFAULT 'none',
  `order_status` ENUM('created','paid','failed','cancelled','partially_refunded','refunded','disputed') NOT NULL DEFAULT 'created',
  `recognized_commission_paise` BIGINT NOT NULL DEFAULT 0,
  `estimated_commission_paise` BIGINT DEFAULT NULL,
  `hold_until` INT UNSIGNED DEFAULT NULL,
  `flagged_reason` VARCHAR(120) DEFAULT NULL,
  `paid_at` INT UNSIGNED DEFAULT NULL,
  `updated_at` INT UNSIGNED NOT NULL,
  PRIMARY KEY (`order_source`, `order_id`),
  KEY `idx_roa_partner_paid` (`partner_id`, `paid_at`),
  KEY `idx_roa_campaign_paid` (`campaign_id`, `paid_at`),
  KEY `idx_roa_payment_id` (`payment_id`),
  KEY `idx_roa_fee_status` (`fee_status`, `order_status`),
  KEY `idx_roa_user_id` (`user_id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `referral_commission_ledger` (
  `id` VARCHAR(32) NOT NULL,
  `idempotency_key` VARCHAR(128) NOT NULL,
  `partner_id` VARCHAR(32) NOT NULL,
  `campaign_id` VARCHAR(32) NOT NULL,
  `order_source` ENUM('template','bouquet') NOT NULL,
  `order_id` VARCHAR(64) NOT NULL,
  `entry_type` ENUM('earning','fee_reconciliation','refund_adjustment','dispute_hold','dispute_release','dispute_reversal','manual_adjustment') NOT NULL,
  `amount_paise` BIGINT NOT NULL,
  `is_estimate` TINYINT(1) NOT NULL DEFAULT 0,
  `is_test` TINYINT(1) NOT NULL DEFAULT 0,
  `status` ENUM('pending_fee','pending_hold','held_dispute','held_admin','available','reserved_payout','paid','void') NOT NULL DEFAULT 'pending_fee',
  `available_at` INT UNSIGNED DEFAULT NULL,
  `payout_batch_id` VARCHAR(32) DEFAULT NULL,
  `payout_item_id` VARCHAR(32) DEFAULT NULL,
  `reference_id` VARCHAR(96) DEFAULT NULL,
  `reason` VARCHAR(255) NOT NULL,
  `calc_snapshot_json` TEXT DEFAULT NULL,
  `created_by` VARCHAR(32) DEFAULT NULL,
  `created_at` INT UNSIGNED NOT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_rcl_idem` (`idempotency_key`),
  KEY `idx_rcl_partner_status` (`partner_id`, `status`),
  KEY `idx_rcl_order` (`order_source`, `order_id`),
  KEY `idx_rcl_batch` (`payout_batch_id`),
  KEY `idx_rcl_created` (`created_at`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `referral_refund_events` (
  `id` VARCHAR(32) NOT NULL,
  `order_source` ENUM('template','bouquet') NOT NULL,
  `order_id` VARCHAR(64) NOT NULL,
  `event_kind` ENUM('refund','dispute_open','dispute_won','dispute_lost') NOT NULL,
  `external_event_id` VARCHAR(96) NOT NULL,
  `payment_id` VARCHAR(64) DEFAULT NULL,
  `amount_paise` INT UNSIGNED NOT NULL DEFAULT 0,
  `fee_credit_paise` INT UNSIGNED NOT NULL DEFAULT 0,
  `currency` VARCHAR(8) NOT NULL DEFAULT 'INR',
  `created_at` INT UNSIGNED NOT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_rfe_kind_ext` (`event_kind`, `external_event_id`),
  KEY `idx_rfe_order` (`order_source`, `order_id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `referral_payout_batches` (
  `id` VARCHAR(32) NOT NULL,
  `batch_key` VARCHAR(64) NOT NULL,
  `period_start` INT UNSIGNED NOT NULL,
  `period_end` INT UNSIGNED NOT NULL,
  `status` ENUM('prepared','approved','paid','cancelled','failed') NOT NULL DEFAULT 'prepared',
  `is_test_batch` TINYINT(1) NOT NULL DEFAULT 0,
  `total_paise` BIGINT NOT NULL DEFAULT 0,
  `partners_count` INT UNSIGNED NOT NULL DEFAULT 0,
  `entries_count` INT UNSIGNED NOT NULL DEFAULT 0,
  `payout_reference` VARCHAR(120) DEFAULT NULL,
  `failure_reason` VARCHAR(255) DEFAULT NULL,
  `notes` VARCHAR(500) NOT NULL DEFAULT '',
  `prepared_by` VARCHAR(32) NOT NULL,
  `approved_by` VARCHAR(32) DEFAULT NULL,
  `approved_at` INT UNSIGNED DEFAULT NULL,
  `paid_by` VARCHAR(32) DEFAULT NULL,
  `paid_at` INT UNSIGNED DEFAULT NULL,
  `cancelled_by` VARCHAR(32) DEFAULT NULL,
  `cancelled_at` INT UNSIGNED DEFAULT NULL,
  `created_at` INT UNSIGNED NOT NULL,
  `updated_at` INT UNSIGNED NOT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_rpb_batch_key` (`batch_key`),
  KEY `idx_rpb_status` (`status`),
  KEY `idx_rpb_period` (`period_start`, `period_end`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `referral_payout_items` (
  `id` VARCHAR(32) NOT NULL,
  `batch_id` VARCHAR(32) NOT NULL,
  `partner_id` VARCHAR(32) NOT NULL,
  `period_start` INT UNSIGNED NOT NULL,
  `period_end` INT UNSIGNED NOT NULL,
  `gross_earnings_paise` BIGINT NOT NULL DEFAULT 0,
  `adjustments_paise` BIGINT NOT NULL DEFAULT 0,
  `net_payout_paise` BIGINT NOT NULL DEFAULT 0,
  `entries_count` INT UNSIGNED NOT NULL DEFAULT 0,
  `payout_method_masked` VARCHAR(80) NOT NULL DEFAULT '',
  `payout_reference` VARCHAR(120) DEFAULT NULL,
  `status` ENUM('prepared','approved','paid','cancelled','failed') NOT NULL DEFAULT 'prepared',
  `paid_at` INT UNSIGNED DEFAULT NULL,
  `created_at` INT UNSIGNED NOT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_rpi_batch_partner` (`batch_id`, `partner_id`),
  KEY `idx_rpi_partner_status` (`partner_id`, `status`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `referral_ops_queue` (
  `id` VARCHAR(32) NOT NULL,
  `queue_type` ENUM('missing_fee','unmatched_payment','unmatched_refund','duplicate_notification','held_commission','failed_payout','suspicious_referral') NOT NULL,
  `dedupe_key` VARCHAR(128) NOT NULL,
  `order_source` VARCHAR(16) DEFAULT NULL,
  `order_id` VARCHAR(64) DEFAULT NULL,
  `payment_id` VARCHAR(64) DEFAULT NULL,
  `partner_id` VARCHAR(32) DEFAULT NULL,
  `summary` VARCHAR(255) NOT NULL,
  `details_json` TEXT DEFAULT NULL,
  `status` ENUM('open','resolved','dismissed') NOT NULL DEFAULT 'open',
  `resolved_by` VARCHAR(32) DEFAULT NULL,
  `resolution_note` VARCHAR(255) DEFAULT NULL,
  `resolved_at` INT UNSIGNED DEFAULT NULL,
  `created_at` INT UNSIGNED NOT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_roq_dedupe` (`dedupe_key`),
  KEY `idx_roq_type_status` (`queue_type`, `status`),
  KEY `idx_roq_order` (`order_source`, `order_id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `referral_job_runs` (
  `job_name` VARCHAR(64) NOT NULL,
  `lease_token` VARCHAR(64) DEFAULT NULL,
  `lease_expires_at` INT UNSIGNED NOT NULL DEFAULT 0,
  `last_started_at` INT UNSIGNED DEFAULT NULL,
  `last_finished_at` INT UNSIGNED DEFAULT NULL,
  `last_status` VARCHAR(24) NOT NULL DEFAULT 'idle',
  `last_summary_json` TEXT DEFAULT NULL,
  PRIMARY KEY (`job_name`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
