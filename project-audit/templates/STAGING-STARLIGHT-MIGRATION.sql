-- ============================================================================
-- SmoochPage — STAGING ONLY Starlight Template Registration (u633762037_test)
-- Target: Hostinger MariaDB 12.3.4 (`u633762037_test` ONLY — NEVER run on prod without review)
-- Safety: Idempotent INSERT IGNORE. Inserts with `price_inr = 0, is_active = 0`
--         so checkout fails closed until Admin Panel 2.0 configures price & activates.
-- ============================================================================

SET NAMES utf8mb4;
SET time_zone = '+00:00';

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

-- Verification query
SELECT slug, template_key, price_inr, is_pro, is_active, coming_soon
FROM `templates`
WHERE `slug` = 'birthday-starlight-keepsake';
