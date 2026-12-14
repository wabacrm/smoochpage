-- ============================================================================
-- SmoochPage — Phase 2C Database Migration (Non-Destructive / Preserves Data)
-- Prerequisite: Phase 2A migration (phase-2a-database-migration.sql) applied.
--
-- Adds:
-- 1. `credit_transactions` table for atomic credit audit trail
-- 2. `cards.purchase_id` FK linking Pro cards to the purchase that funded them
-- 3. `payment_webhook_logs.uniq_webhook_event_id` for idempotent webhook deduplication
-- ============================================================================

-- 1. Credit transaction ledger (records every credit grant & deduction)
CREATE TABLE IF NOT EXISTS `credit_transactions` (
  `id` VARCHAR(32) PRIMARY KEY,
  `user_id` VARCHAR(32) NOT NULL,
  `purchase_id` VARCHAR(32) NULL,
  `order_id` VARCHAR(64) NULL,
  `card_id` VARCHAR(16) NULL,
  `delta` INT NOT NULL,
  `balance_after` INT NOT NULL DEFAULT 0,
  `reason` VARCHAR(64) NOT NULL,
  `created_at` INT UNSIGNED NOT NULL,
  INDEX `idx_credit_tx_user` (`user_id`, `created_at`),
  INDEX `idx_credit_tx_purchase` (`purchase_id`),
  CONSTRAINT `fk_credit_tx_user` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT `fk_credit_tx_purchase` FOREIGN KEY (`purchase_id`) REFERENCES `purchases` (`id`) ON DELETE SET NULL ON UPDATE CASCADE,
  CONSTRAINT `fk_credit_tx_order` FOREIGN KEY (`order_id`) REFERENCES `orders` (`order_id`) ON DELETE SET NULL ON UPDATE CASCADE,
  CONSTRAINT `fk_credit_tx_card` FOREIGN KEY (`card_id`) REFERENCES `cards` (`id`) ON DELETE SET NULL ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 2. Link cards to the purchase that unlocked/funded them
ALTER TABLE `cards`
  ADD COLUMN `purchase_id` VARCHAR(32) NULL AFTER `user_id`,
  ADD INDEX `idx_cards_purchase_id` (`purchase_id`),
  ADD CONSTRAINT `fk_cards_purchase`
    FOREIGN KEY (`purchase_id`) REFERENCES `purchases` (`id`)
    ON DELETE SET NULL ON UPDATE CASCADE;

-- 3. Deduplicate Razorpay webhook events by event_id
ALTER TABLE `payment_webhook_logs`
  ADD UNIQUE INDEX `uniq_webhook_event_id` (`event_id`);
