<?php
declare(strict_types=1);

/**
 * Authoritative server-side catalog helpers for SmoochPage 2.0 Module 1.
 * Maps all 11 canonical template keys and slugs, merges with MySQL `templates`,
 * and provides single-source-of-truth pricing & Pro entitlement resolution.
 */

function getCanonicalTemplateCatalogDefaults(): array {
    return [
        [
            'slug' => 'for-my-princess',
            'template_key' => 'love',
            'title' => 'For My Princess',
            'category' => 'romance',
            'category_label' => 'Love Template',
            'tagline' => 'A handwritten love letter, romantic couple timeline, virtual gifts, and AI love poem for your favorite person.',
            'price_inr' => 49,
            'mrp_inr' => 229,
            'discount_pct' => 79,
            'rating' => 4.9,
            'review_count' => 412,
            'likes' => 286,
            'badge' => 'Most Popular',
            'is_dark_special' => false,
            'coming_soon' => false,
            'gradient' => 'linear-gradient(135deg, #FFE4EB 0%, #F9B8C8 100%)',
            'accent' => '#E04D6D',
            'emoji' => '👑',
            'highlights' => [
                'Couple Photo auto-adapts page colors & mood',
                'Wax-seal animated reveal with handwritten note',
                'Promises with live day countdown + her private reply',
            ],
            'best_for' => ['Girlfriend', 'Wife', 'Crush', 'Anniversary'],
            'is_pro' => true,
            'is_active' => true,
            'sort_order' => 1,
        ],
        [
            'slug' => 'birthday-special',
            'template_key' => 'bday',
            'title' => 'Birthday Special',
            'category' => 'birthday',
            'category_label' => 'Birthday Template',
            'tagline' => 'Interactive birthday cake with blowable candles, confetti, and a custom wish card.',
            'price_inr' => 0,
            'mrp_inr' => 49,
            'discount_pct' => 100,
            'rating' => 4.7,
            'review_count' => 327,
            'likes' => 194,
            'badge' => 'Free',
            'is_dark_special' => false,
            'coming_soon' => false,
            'gradient' => 'linear-gradient(135deg, #FFF4E6 0%, #FFD8A8 100%)',
            'accent' => '#E07A22',
            'emoji' => '🎂',
            'highlights' => [
                'Tap-to-blow 3 flickering birthday candles',
                'Confetti burst + downloadable Keepsake PNG',
                'Works instantly on any phone browser',
            ],
            'best_for' => ['Best Friend', 'Partner', 'Sibling', 'Colleague'],
            'is_pro' => false,
            'is_active' => true,
            'sort_order' => 2,
        ],
        [
            'slug' => 'loveflix',
            'template_key' => 'loveos',
            'title' => 'LoveFlix',
            'category' => 'proposal',
            'category_label' => 'Cinematic Special',
            'tagline' => 'A Netflix-inspired couple micro-site featuring your love story as episodes, Polaroid scenes, and finale.',
            'price_inr' => 149,
            'mrp_inr' => 499,
            'discount_pct' => 70,
            'rating' => 4.9,
            'review_count' => 268,
            'likes' => 341,
            'badge' => 'Bestseller',
            'is_dark_special' => true,
            'coming_soon' => false,
            'gradient' => 'linear-gradient(135deg, #1E1418 0%, #581828 100%)',
            'accent' => '#E50914',
            'emoji' => '🎬',
            'highlights' => [
                'Dark-mode streaming UI customized with your names',
                'Episode-style memories gallery & date countdown',
                'Romantic soundtrack & confetti finale reveal',
            ],
            'best_for' => ['Anniversary', 'Proposal', 'Long Distance', 'Valentine'],
            'is_pro' => true,
            'is_active' => true,
            'sort_order' => 3,
        ],
        [
            'slug' => 'sweet-proposal',
            'template_key' => 'dinner',
            'title' => 'Sweet Proposal',
            'category' => 'proposal',
            'category_label' => 'Proposal & Date',
            'tagline' => 'Candlelight dinner invite, cute 2D flowers proposal sketch, and a Yes/No surprise button.',
            'price_inr' => 69,
            'mrp_inr' => 249,
            'discount_pct' => 72,
            'rating' => 4.8,
            'review_count' => 189,
            'likes' => 215,
            'badge' => 'Trending',
            'is_dark_special' => false,
            'coming_soon' => false,
            'gradient' => 'linear-gradient(135deg, #FFF0F3 0%, #FFC2D1 100%)',
            'accent' => '#C9184A',
            'emoji' => '💍',
            'highlights' => [
                'Cute 2D cartoon proposal scene with flowers',
                '3-course date menu + secret love quiz',
                'Her private Yes/No & thoughts response hub',
            ],
            'best_for' => ['Proposal', 'Date Night', 'Valentine', 'Crush'],
            'is_pro' => true,
            'is_active' => true,
            'sort_order' => 4,
        ],
        [
            'slug' => 'best-friend-box',
            'template_key' => 'bestie',
            'title' => 'Best Friend Box',
            'category' => 'friendship',
            'category_label' => 'Friendship Pack',
            'tagline' => 'Inside jokes, shared chaos scoreboard, bucket list cards, and chaotic appreciation gifts.',
            'price_inr' => 49,
            'mrp_inr' => 199,
            'discount_pct' => 75,
            'rating' => 4.8,
            'review_count' => 154,
            'likes' => 162,
            'badge' => null,
            'is_dark_special' => false,
            'coming_soon' => false,
            'gradient' => 'linear-gradient(135deg, #EAF6FF 0%, #BDE0FE 100%)',
            'accent' => '#2B7A9E',
            'emoji' => '🤝',
            'highlights' => [
                'Friendship milestones & inside-joke cards',
                'Tap-to-pop virtual chai, maggi & high-five gifts',
                'Zero cringe, 100% relatable Indian bestie vibes',
            ],
            'best_for' => ['Best Friend', 'Roommate', 'College Buddy', 'Sibling'],
            'is_pro' => true,
            'is_active' => true,
            'sort_order' => 5,
        ],
        [
            'slug' => 'memory-book',
            'template_key' => 'membook',
            'title' => 'Memory Book',
            'category' => 'romance',
            'category_label' => 'Scrapbook Edition',
            'tagline' => 'Polaroid scrapbook with captions, handwritten jhumka & smile notes, and couple song mood.',
            'price_inr' => 59,
            'mrp_inr' => 249,
            'discount_pct' => 76,
            'rating' => 4.9,
            'review_count' => 203,
            'likes' => 240,
            'badge' => null,
            'is_dark_special' => false,
            'coming_soon' => false,
            'gradient' => 'linear-gradient(135deg, #F6EFE8 0%, #E7D4C0 100%)',
            'accent' => '#7B4F35',
            'emoji' => '📸',
            'highlights' => [
                'Up to 6 Polaroid photo memories with captions',
                'Things I Love About You + favorite outfits list',
                'Private 4-digit PIN lock + instant delete control',
            ],
            'best_for' => ['Anniversary', 'Long Distance', 'Partner', 'Memories'],
            'is_pro' => true,
            'is_active' => true,
            'sort_order' => 6,
        ],
        [
            'slug' => 'diwali-lights',
            'template_key' => 'diwali',
            'title' => 'Diwali Lights',
            'category' => 'festive',
            'category_label' => 'Festive Special',
            'tagline' => 'Interactive floating diyas, mithai box, and warm festive blessings crafted with Indian doodles.',
            'price_inr' => 49,
            'mrp_inr' => 149,
            'discount_pct' => 67,
            'rating' => 4.7,
            'review_count' => 98,
            'likes' => 118,
            'badge' => 'Festive',
            'is_dark_special' => false,
            'coming_soon' => false,
            'gradient' => 'linear-gradient(135deg, #FFF3CC 0%, #F7C873 100%)',
            'accent' => '#B86B00',
            'emoji' => '🪔',
            'highlights' => [
                'Tap to light sparkling hand-drawn diyas',
                'Virtual Kaju Katli, Gulab Jamun & Laddu gifts',
                'Works in Hinglish & English for family or partner',
            ],
            'best_for' => ['Diwali', 'Family', 'Partner', 'Festive Wishes'],
            'is_pro' => true,
            'is_active' => true,
            'sort_order' => 7,
        ],
        [
            'slug' => 'seal-todo-sorry',
            'template_key' => 'sorry',
            'title' => 'Seal & Forgive Me',
            'category' => 'apology',
            'category_label' => 'Apology Card',
            'tagline' => 'A heartfelt apology letter sealed in wax with virtual golgappe peace offerings.',
            'price_inr' => 0,
            'mrp_inr' => 49,
            'discount_pct' => 100,
            'rating' => 4.8,
            'review_count' => 145,
            'likes' => 132,
            'badge' => 'Free',
            'is_dark_special' => false,
            'coming_soon' => false,
            'gradient' => 'linear-gradient(135deg, #F3F0FF 0%, #D0BFFF 100%)',
            'accent' => '#6741D9',
            'emoji' => '🥺',
            'highlights' => [
                'Cute apology note with gentle floating hearts',
                'Virtual peace-offering treats she can accept',
                'Instant private link — ready in 60 seconds',
            ],
            'best_for' => ['Boyfriend', 'Girlfriend', 'Best Friend', 'Peace Offering'],
            'is_pro' => false,
            'is_active' => true,
            'sort_order' => 8,
        ],
        [
            'slug' => 'miss-you-closer',
            'template_key' => 'miss',
            'title' => 'Miss You Closer',
            'category' => 'apology',
            'category_label' => 'Long Distance',
            'tagline' => 'Bring miles closer with a live hug meter, next-meeting countdown, and constellation wishes.',
            'price_inr' => 25,
            'mrp_inr' => 99,
            'discount_pct' => 75,
            'rating' => 4.8,
            'review_count' => 176,
            'likes' => 189,
            'badge' => null,
            'is_dark_special' => false,
            'coming_soon' => false,
            'gradient' => 'linear-gradient(135deg, #E8F5E9 0%, #A5D6A7 100%)',
            'accent' => '#2E7D32',
            'emoji' => '🫂',
            'highlights' => [
                'Live countdown to your next meeting day',
                'Interactive tap-to-send a virtual tight hug',
                'Private & hidden from Google search',
            ],
            'best_for' => ['Long Distance', 'Partner', 'Miss You', 'Husband/Wife'],
            'is_pro' => true,
            'is_active' => true,
            'sort_order' => 9,
        ],
        [
            'slug' => 'thank-you-note',
            'template_key' => 'thanks',
            'title' => 'Thank You Note',
            'category' => 'apology',
            'category_label' => 'Gratitude Card',
            'tagline' => 'A warm, interactive thank-you card with a surprise reveal and heartfelt appreciation treats.',
            'price_inr' => 0,
            'mrp_inr' => 49,
            'discount_pct' => 100,
            'rating' => 4.8,
            'review_count' => 112,
            'likes' => 104,
            'badge' => 'Free',
            'is_dark_special' => false,
            'coming_soon' => false,
            'gradient' => 'linear-gradient(135deg, #FFF8E7 0%, #FFE0B2 100%)',
            'accent' => '#D97706',
            'emoji' => '🙏',
            'highlights' => [
                'Warm wax-seal reveal with personal appreciation message',
                'Interactive bouquet & gratitude treats',
                'Works in Hinglish & English on any phone',
            ],
            'best_for' => ['Mentor', 'Friend', 'Partner', 'Family'],
            'is_pro' => false,
            'is_active' => true,
            'sort_order' => 10,
        ],
        [
            'slug' => 'cheer-up-hug',
            'template_key' => 'cheer',
            'title' => 'Cheer Up Hug',
            'category' => 'friendship',
            'category_label' => 'Mood Lifter',
            'tagline' => 'Send an instant smile with floating doodles, comfort treats, and an interactive mood-boost surprise.',
            'price_inr' => 0,
            'mrp_inr' => 49,
            'discount_pct' => 100,
            'rating' => 4.8,
            'review_count' => 128,
            'likes' => 119,
            'badge' => 'Free',
            'is_dark_special' => false,
            'coming_soon' => false,
            'gradient' => 'linear-gradient(135deg, #E0F7FA 0%, #B2EBF2 100%)',
            'accent' => '#00838F',
            'emoji' => '🌈',
            'highlights' => [
                'Interactive comfort treats & mood booster reveal',
                'Gentle animations crafted to make them smile',
                'Private shareable link with zero setup',
            ],
            'best_for' => ['Best Friend', 'Partner', 'Sibling', 'Tough Day'],
            'is_pro' => false,
            'is_active' => true,
            'sort_order' => 11,
        ],
    ];
}

function mergeTemplateRowWithDefault(array $row, array $defaultsBySlug, array $defaultsByKey): array {
    $slug = (string)($row['slug'] ?? '');
    $tplKey = (string)($row['template_key'] ?? '');
    $base = $defaultsBySlug[$slug] ?? $defaultsByKey[$tplKey] ?? [
        'slug' => $slug,
        'template_key' => $tplKey,
        'title' => (string)($row['title'] ?? 'Custom Template'),
        'category' => (string)($row['category'] ?? 'romance'),
        'category_label' => 'Digital Keepsake',
        'tagline' => '',
        'price_inr' => (int)($row['price_inr'] ?? 49),
        'mrp_inr' => max((int)($row['price_inr'] ?? 49), 99),
        'discount_pct' => 0,
        'rating' => 4.8,
        'review_count' => 0,
        'likes' => 0,
        'badge' => null,
        'is_dark_special' => false,
        'coming_soon' => false,
        'gradient' => 'linear-gradient(135deg, #FFE4EB 0%, #F9B8C8 100%)',
        'accent' => '#E04D6D',
        'emoji' => '💌',
        'highlights' => [],
        'best_for' => [],
        'is_pro' => (bool)($row['is_pro'] ?? true),
        'is_active' => (bool)($row['is_active'] ?? true),
        'sort_order' => (int)($row['sort_order'] ?? 99),
    ];

    $priceInr = isset($row['price_inr']) ? (int)$row['price_inr'] : (int)$base['price_inr'];
    $isPro = isset($row['is_pro']) ? ((bool)$row['is_pro'] || $priceInr > 0) : ($priceInr > 0);

    $highlights = $base['highlights'];
    if (!empty($row['highlights_json'])) {
        $decoded = json_decode((string)$row['highlights_json'], true);
        if (is_array($decoded)) {
            $highlights = array_values(array_map('strval', $decoded));
        }
    }

    $bestFor = $base['best_for'];
    if (!empty($row['best_for_json'])) {
        $decoded = json_decode((string)$row['best_for_json'], true);
        if (is_array($decoded)) {
            $bestFor = array_values(array_map('strval', $decoded));
        }
    }

    return [
        'slug' => $slug !== '' ? $slug : $base['slug'],
        'template_key' => $tplKey !== '' ? $tplKey : $base['template_key'],
        'title' => !empty($row['title']) ? (string)$row['title'] : $base['title'],
        'category' => !empty($row['category']) ? (string)$row['category'] : $base['category'],
        'category_label' => !empty($row['category_label']) ? (string)$row['category_label'] : $base['category_label'],
        'tagline' => !empty($row['tagline']) ? (string)$row['tagline'] : $base['tagline'],
        'price_inr' => $priceInr,
        'mrp_inr' => !empty($row['mrp_inr']) ? (int)$row['mrp_inr'] : (int)$base['mrp_inr'],
        'discount_pct' => isset($row['discount_pct']) && (int)$row['discount_pct'] > 0
            ? (int)$row['discount_pct']
            : (int)$base['discount_pct'],
        'rating' => !empty($row['rating']) ? (float)$row['rating'] : (float)$base['rating'],
        'review_count' => isset($row['review_count']) && (int)$row['review_count'] > 0
            ? (int)$row['review_count']
            : (int)$base['review_count'],
        'likes' => isset($row['likes_count']) && (int)$row['likes_count'] > 0
            ? (int)$row['likes_count']
            : (int)$base['likes'],
        'badge' => array_key_exists('badge', $row) && $row['badge'] !== null && $row['badge'] !== ''
            ? (string)$row['badge']
            : ($priceInr === 0 ? 'Free' : $base['badge']),
        'is_dark_special' => isset($row['is_dark_special']) ? (bool)$row['is_dark_special'] : (bool)$base['is_dark_special'],
        'coming_soon' => isset($row['coming_soon']) ? (bool)$row['coming_soon'] : (bool)$base['coming_soon'],
        'gradient' => !empty($row['gradient']) ? (string)$row['gradient'] : $base['gradient'],
        'accent' => !empty($row['accent']) ? (string)$row['accent'] : $base['accent'],
        'emoji' => !empty($row['emoji']) ? (string)$row['emoji'] : $base['emoji'],
        'highlights' => $highlights,
        'best_for' => $bestFor,
        'is_pro' => $isPro,
        'is_active' => isset($row['is_active']) ? (bool)$row['is_active'] : (bool)$base['is_active'],
        'sort_order' => isset($row['sort_order']) ? (int)$row['sort_order'] : (int)$base['sort_order'],
    ];
}

function listPublicTemplates(PDO $pdo): array {
    $defaults = getCanonicalTemplateCatalogDefaults();
    $defaultsBySlug = [];
    $defaultsByKey = [];
    foreach ($defaults as $item) {
        $defaultsBySlug[$item['slug']] = $item;
        $defaultsByKey[$item['template_key']] = $item;
    }

    $rows = [];
    $source = 'default_seed';

    try {
        $stmt = $pdo->query(
            'SELECT * FROM templates ORDER BY sort_order ASC, created_at DESC'
        );
        $dbRows = $stmt ? $stmt->fetchAll() : [];
        if (!empty($dbRows)) {
            $source = 'mysql';
            $seenSlugs = [];
            foreach ($dbRows as $row) {
                $slug = (string)($row['slug'] ?? '');
                if ($slug !== '') {
                    $seenSlugs[$slug] = true;
                }
                if (!(bool)($row['is_active'] ?? true)) {
                    continue;
                }
                $rows[] = mergeTemplateRowWithDefault($row, $defaultsBySlug, $defaultsByKey);
            }
            // Append any canonical templates not yet inserted into DB so all 11 remain reachable
            foreach ($defaults as $def) {
                if (!isset($seenSlugs[$def['slug']])) {
                    $rows[] = $def;
                }
            }
        } else {
            $rows = $defaults;
        }
    } catch (Throwable $e) {
        $rows = $defaults;
    }

    usort($rows, static fn(array $a, array $b): int => ($a['sort_order'] ?? 99) <=> ($b['sort_order'] ?? 99));

    return [
        'templates' => array_values($rows),
        'source' => $source,
    ];
}

function resolveTemplateForCard(PDO $pdo, string $templateKey, ?string $templateSlug = null): array {
    $defaults = getCanonicalTemplateCatalogDefaults();
    $defaultsBySlug = [];
    $defaultsByKey = [];
    foreach ($defaults as $item) {
        $defaultsBySlug[$item['slug']] = $item;
        $defaultsByKey[$item['template_key']] = $item;
    }

    $dbRow = null;
    try {
        if ($templateSlug !== null && $templateSlug !== '') {
            $stmt = $pdo->prepare('SELECT * FROM templates WHERE slug = ? LIMIT 1');
            $stmt->execute([$templateSlug]);
            $dbRow = $stmt->fetch() ?: null;
        }
        if (!$dbRow) {
            $stmt = $pdo->prepare('SELECT * FROM templates WHERE template_key = ? ORDER BY sort_order ASC LIMIT 1');
            $stmt->execute([$templateKey]);
            $dbRow = $stmt->fetch() ?: null;
        }
    } catch (Throwable $e) {
        $dbRow = null;
    }

    if ($dbRow) {
        return mergeTemplateRowWithDefault($dbRow, $defaultsBySlug, $defaultsByKey);
    }

    if ($templateSlug !== null && isset($defaultsBySlug[$templateSlug])) {
        return $defaultsBySlug[$templateSlug];
    }
    if (isset($defaultsByKey[$templateKey])) {
        return $defaultsByKey[$templateKey];
    }

    return [
        'slug' => $templateKey,
        'template_key' => $templateKey,
        'title' => $templateKey,
        'price_inr' => 49,
        'is_pro' => true,
        'is_active' => true,
    ];
}
