<?php
declare(strict_types=1);

/**
 * Authoritative server-side catalog helpers for SmoochPage 2.0 Module 1.
 * Maps all 11 canonical template keys and slugs, merges with MySQL `templates`,
 * and provides single-source-of-truth pricing & Pro entitlement resolution.
 */

/**
 * Root path segments owned by the application. A template key must never resolve to one of these,
 * otherwise recipient links (/{templateKey}/#c=…) would collide with application routes.
 * Keep in sync with RESERVED_ROOT_SEGMENTS in src/routes.ts.
 */
const RESERVED_TEMPLATE_KEYS = [
    'templates', 'demo', 'create', 'bouquet', 'b', 'auth', 'start', 'account', 'analytics', 'notifications',
    'old', 'mohit', 'admin', 'api', 'assets', 'r', 'partner',
    'about', 'pricing', 'privacy-policy', 'terms', 'refund-policy', 'contact',
    'special',
];

/** Normalises a template key exactly as the admin API stores it (lowercase a–z, 0–9 only). */
function normalizeTemplateKey(string $raw): string {
    return (string)preg_replace('/[^a-z0-9]/', '', strtolower(trim($raw)));
}

/** True when the (raw or normalised) key collides with a reserved application route. */
function isReservedTemplateKey(string $raw): bool {
    $key = normalizeTemplateKey($raw);
    if ($key === '') {
        return false;
    }
    foreach (RESERVED_TEMPLATE_KEYS as $reserved) {
        if ($key === normalizeTemplateKey($reserved)) {
            return true;
        }
    }
    return false;
}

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
            'rating' => 0.0,
            'review_count' => 0,
            'likes' => 0,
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
            'rating' => 0.0,
            'review_count' => 0,
            'likes' => 0,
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
            'rating' => 0.0,
            'review_count' => 0,
            'likes' => 0,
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
            'rating' => 0.0,
            'review_count' => 0,
            'likes' => 0,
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
            'rating' => 0.0,
            'review_count' => 0,
            'likes' => 0,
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
            'rating' => 0.0,
            'review_count' => 0,
            'likes' => 0,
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
            'rating' => 0.0,
            'review_count' => 0,
            'likes' => 0,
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
            'rating' => 0.0,
            'review_count' => 0,
            'likes' => 0,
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
            'rating' => 0.0,
            'review_count' => 0,
            'likes' => 0,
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
            'rating' => 0.0,
            'review_count' => 0,
            'likes' => 0,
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
            'rating' => 0.0,
            'review_count' => 0,
            'likes' => 0,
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
        [
            'slug' => 'birthday-starlight-keepsake',
            'template_key' => 'starlight',
            'title' => 'Starlight Birthday Keepsake',
            'category' => 'birthday',
            'category_label' => 'Birthday Experience',
            'tagline' => 'A 9-scene interactive birthday journey with Cupid’s bow entry, blooming heart tree, custom cake wish, 5 balloon pops, and wax-sealed letter.',
            'price_inr' => 0,
            'mrp_inr' => 0,
            'discount_pct' => 0,
            'rating' => 0.0,
            'review_count' => 0,
            'likes' => 0,
            'badge' => 'Admin Price Pending',
            'is_dark_special' => false,
            'coming_soon' => true,
            'gradient' => 'linear-gradient(135deg, #FFF4E6 0%, #FFD8A8 100%)',
            'accent' => '#F472B6',
            'emoji' => '✨',
            'highlights' => [
                '9 interactive scenes including Cupid’s bow, Heart Tree & Cake Wish',
                '5 personalized poppable balloon affirmations + 0–5 fairy-light photos',
                'Wax-sealed birthday letter & grand finale keepsake',
            ],
            'best_for' => ['Partner', 'Best Friend', 'Sister', 'Milestone Birthday'],
            'is_pro' => false,
            'is_active' => false,
            'sort_order' => 12,
        ],
        [
            'slug' => 'girlfriend-board-exam',
            'template_key' => 'boardexam',
            'title' => 'Girlfriend Board Exam',
            'category' => 'romance',
            'category_label' => 'Couple Quiz · Interactive',
            'tagline' => 'Set a playful romantic board exam about yourself: earn Hug Tokens for right answers, unlock cute dares for wrong ones, and award an official Certificate of Love.',
            'price_inr' => 49,
            'mrp_inr' => 199,
            'discount_pct' => 75,
            'rating' => 0.0,
            'review_count' => 0,
            'likes' => 0,
            'badge' => 'New · Interactive',
            'is_dark_special' => false,
            'coming_soon' => false,
            'gradient' => 'linear-gradient(135deg, #FFF1F5 0%, #FDE2EE 100%)',
            'accent' => '#C8385A',
            'emoji' => '📝',
            'highlights' => [
                'Wax-sealed notebook exam cover with original 3D-style stickers',
                'Custom multiple-choice questions, Hug Tokens & playful dares',
                'Printable Certificate of Love finale with grade & reward tokens',
            ],
            'best_for' => ['Girlfriend', 'Partner', 'Anniversary', 'Date Night'],
            'is_pro' => true,
            'is_active' => true,
            'sort_order' => 13,
        ],
        [
            'slug' => 'open-when-letters',
            'template_key' => 'openwhen',
            'title' => 'Open When Letters',
            'category' => 'romance',
            'category_label' => 'Sealed Letters · 5 to 20',
            'tagline' => 'A ribbon-tied bundle of wax-sealed envelopes for every mood — open when you miss me, when we fight, or on a locked future date.',
            'price_inr' => 99,
            'mrp_inr' => 299,
            'discount_pct' => 67,
            'rating' => 0.0,
            'review_count' => 0,
            'likes' => 0,
            'badge' => 'New · Sealed Bundle',
            'is_dark_special' => false,
            'coming_soon' => false,
            'gradient' => 'linear-gradient(135deg, #F5E6D3 0%, #E7C9A9 100%)',
            'accent' => '#9F1239',
            'emoji' => '✉️',
            'highlights' => [
                'Ribbon-tied envelope bundle with Kraft, Blush & Midnight stationery',
                '3 to 20 wax-sealed letters with optional future unlock dates',
                'Interactive seal-breaking reveal, closing note & quick replies',
            ],
            'best_for' => ['Long Distance', 'Partner', 'Best Friend', 'Anniversary'],
            'is_pro' => true,
            'is_active' => true,
            'sort_order' => 14,
        ],
        [
            'slug' => 'photo-puzzle',
            'template_key' => 'photopuzzle',
            'title' => 'Photo Puzzle',
            'category' => 'romance',
            'category_label' => 'Memory Game · Interactive',
            'tagline' => 'Hide a cherished photo, memory story, and personal question behind a playable 9/16/25-piece puzzle they have to solve first.',
            'price_inr' => 49,
            'mrp_inr' => 499,
            'discount_pct' => 90,
            'rating' => 0.0,
            'review_count' => 0,
            'likes' => 0,
            'badge' => 'New · Puzzle Reveal',
            'is_dark_special' => false,
            'coming_soon' => false,
            'gradient' => 'linear-gradient(135deg, #1E1B4B 0%, #4C1D95 100%)',
            'accent' => '#6366F1',
            'emoji' => '🧩',
            'highlights' => [
                'Tilted Polaroid cover & 7 colour themes (Indigo, Rose, Mint & more)',
                'Playable 9, 16, or 25-piece photo puzzle with Peek & Hint helpers',
                'Unlocks hidden memory story & interactive personal question',
            ],
            'best_for' => ['Partner', 'Best Friend', 'Anniversary', 'Surprise'],
            'is_pro' => true,
            'is_active' => true,
            'sort_order' => 15,
        ],
        [
            'slug' => 'midnight-birthday-bash',
            'template_key' => 'midnightbday',
            'title' => 'Midnight Birthday Bash',
            'category' => 'birthday',
            'category_label' => 'Birthday · Interactive Party',
            'tagline' => 'A winged heart, blooming birthday tree, popping wish balloons, candle cake, Polaroid memories, prize wheel, and tap-the-sky fireworks.',
            'price_inr' => 99,
            'mrp_inr' => 499,
            'discount_pct' => 80,
            'rating' => 0.0,
            'review_count' => 0,
            'likes' => 0,
            'badge' => 'New · Midnight Party',
            'is_dark_special' => false,
            'coming_soon' => false,
            'gradient' => 'linear-gradient(135deg, #1E164B 0%, #9F1239 100%)',
            'accent' => '#F43F5E',
            'emoji' => '🎂',
            'highlights' => [
                'Aim a birthday arrow to grow a tree of hearts',
                'Interactive wish balloons, candle cake, & 3 developable Polaroids',
                'Customizable 6-prize birthday wheel & tap-the-sky fireworks finale',
            ],
            'best_for' => ['Partner', 'Best Friend', 'Sister', '12 AM Surprise'],
            'is_pro' => true,
            'is_active' => true,
            'sort_order' => 16,
        ],
        [
            'slug' => 'birthday-countdown',
            'template_key' => 'bdaycountdown',
            'title' => 'Birthday Countdown',
            'category' => 'birthday',
            'category_label' => 'Birthday · 7-Day Advent',
            'tagline' => 'One surprise a day leading up to their birthday, culminating in an interactive cake & candles Grand Finale.',
            'price_inr' => 49,
            'mrp_inr' => 499,
            'discount_pct' => 90,
            'rating' => 0.0,
            'review_count' => 0,
            'likes' => 0,
            'badge' => 'New · 7-Day Countdown',
            'is_dark_special' => false,
            'coming_soon' => false,
            'gradient' => 'linear-gradient(135deg, #FFF1F2 0%, #FDE68A 100%)',
            'accent' => '#E11D48',
            'emoji' => '📅',
            'highlights' => [
                '7 customizable daily surprise cards (gift, envelope, scratch, balloon, Polaroid)',
                '4 soft palettes (Blush Cream, Warm Peach, Soft Lilac & Starry Night)',
                'Grand Birthday Finale with interactive candles & personal letter',
            ],
            'best_for' => ['Partner', 'Best Friend', 'Long Distance', 'Birthday Week'],
            'is_pro' => true,
            'is_active' => true,
            'sort_order' => 17,
        ],
        [
            'slug' => 'mission-manana-apology',
            'template_key' => 'missionmanana',
            'title' => 'Mission Manana Apology',
            'category' => 'apology',
            'category_label' => 'Apology · Hinglish Interactive',
            'tagline' => 'Knock on the door, clear angry clouds, claim an apology coupon, do uthak-baithak, and unlock 3 promises & a Maafi Patra.',
            'price_inr' => 49,
            'mrp_inr' => 499,
            'discount_pct' => 90,
            'rating' => 0.0,
            'review_count' => 0,
            'likes' => 0,
            'badge' => 'New · Hinglish Apology',
            'is_dark_special' => false,
            'coming_soon' => false,
            'gradient' => 'linear-gradient(135deg, #1D1433 0%, #BE185D 100%)',
            'accent' => '#EC4899',
            'emoji' => '🚪',
            'highlights' => [
                '3-knock door gate, angry cloud clearing, & uthak-baithak counter',
                'Customizable VIP peace-offering coupon & 3 interactive Vaada cards',
                'Heartfelt Hinglish Maafi Patra with forgiving verdict screen',
            ],
            'best_for' => ['Partner', 'Best Friend', 'After a Fight', 'Hinglish'],
            'is_pro' => true,
            'is_active' => true,
            'sort_order' => 18,
        ],
        [
            'slug' => 'bestie-world-friendship',
            'template_key' => 'bestieworld',
            'title' => 'Bestie World Friendship',
            'category' => 'friendship',
            'category_label' => 'Friendship · Kawaii World',
            'tagline' => 'Platonic best-friend keepsake with memory cards, a 3-question bestie quiz, interactive Thank-You Jar, and virtual hug.',
            'price_inr' => 49,
            'mrp_inr' => 499,
            'discount_pct' => 90,
            'rating' => 0.0,
            'review_count' => 0,
            'likes' => 0,
            'badge' => 'New · Bestie World',
            'is_dark_special' => false,
            'coming_soon' => false,
            'gradient' => 'linear-gradient(135deg, #FCE7F3 0%, #E0F2FE 100%)',
            'accent' => '#EC4899',
            'emoji' => '🧸',
            'highlights' => [
                '3 pastel themes (Cotton Candy, Lavender Dream & Ocean Breeze)',
                'Memory highlight cards & interactive Bestie Trivia Quiz',
                'Tap-to-draw Thank-You Jar & virtual bestie hug counter',
            ],
            'best_for' => ['Best Friend', 'Sister', 'Roommate', 'Friendship Day'],
            'is_pro' => true,
            'is_active' => true,
            'sort_order' => 19,
        ],
        [
            'slug' => 'dil-se-fm-dedication',
            'template_key' => 'dilsefm',
            'title' => 'Dil Se FM Dedication',
            'category' => 'romance',
            'category_label' => 'Mini Gift · Radio Show',
            'tagline' => 'Tactile retro FM radio dial tuner playing custom RJ dedications across 4 stations and unlocking Secret Station 143.0 FM.',
            'price_inr' => 49,
            'mrp_inr' => 499,
            'discount_pct' => 90,
            'rating' => 0.0,
            'review_count' => 0,
            'likes' => 0,
            'badge' => 'New · Retro Radio',
            'is_dark_special' => false,
            'coming_soon' => false,
            'gradient' => 'linear-gradient(135deg, #F3E8FF 0%, #FDA4AF 100%)',
            'accent' => '#E11D48',
            'emoji' => '📻',
            'highlights' => [
                'Interactive FM frequency slider & 4 quick-tune station buttons',
                'Retro digital radio display screen with custom RJ dedications',
                'Unlocks Secret Station 143.0 FM after tuning all 4 frequencies',
            ],
            'best_for' => ['Partner', 'Crush', 'Long Distance', 'Mini Surprise'],
            'is_pro' => true,
            'is_active' => true,
            'sort_order' => 20,
        ],
        [
            'slug' => 'little-world',
            'template_key' => 'littleworld',
            'title' => 'Little World',
            'category' => 'romance',
            'category_label' => 'Love · Desktop OS',
            'tagline' => 'Cute romantic Desktop OS with clickable windows for memories, love letter, our song player, surprise gift box, and secret note.',
            'price_inr' => 99,
            'mrp_inr' => 699,
            'discount_pct' => 86,
            'rating' => 0.0,
            'review_count' => 0,
            'likes' => 0,
            'badge' => 'New · Desktop OS',
            'is_dark_special' => false,
            'coming_soon' => false,
            'gradient' => 'linear-gradient(135deg, #FFE4EB 0%, #FDE68A 100%)',
            'accent' => '#9F1239',
            'emoji' => '🖥️',
            'highlights' => [
                'Browser-window "Do you wanna see it?" YES/NO gate',
                '5 interactive Desktop OS windows (memories, letter, song, gift, secret)',
                '3 soft OS palettes (Blush OS, Lavender OS & Ocean OS)',
            ],
            'best_for' => ['Partner', 'Anniversary', 'Valentine', 'Long Distance'],
            'is_pro' => true,
            'is_active' => true,
            'sort_order' => 21,
        ],
        [
            'slug' => 'our-little-world',
            'template_key' => 'ourlittleworld',
            'title' => 'Our Little World',
            'category' => 'romance',
            'category_label' => 'Love · Couple Universe',
            'tagline' => 'Couple universe featuring dated photo moments, simulated chat screenshots, cassette player, secret vault, and After Hours notes.',
            'price_inr' => 99,
            'mrp_inr' => 699,
            'discount_pct' => 86,
            'rating' => 0.0,
            'review_count' => 0,
            'likes' => 0,
            'badge' => 'New · Couple Universe',
            'is_dark_special' => false,
            'coming_soon' => false,
            'gradient' => 'linear-gradient(135deg, #FFF7F3 0%, #FDA4AF 100%)',
            'accent' => '#9F1239',
            'emoji' => '🎧',
            'highlights' => [
                '5-room couple universe: Moments, Saved Chats, Cassette, Secret & After Hours',
                'Simulated couple text thread & retro cassette tape player',
                'Dark-mode After Hours late-night note & unlockable secret vault',
            ],
            'best_for' => ['Partner', 'Anniversary', 'Long Distance', 'Date Night'],
            'is_pro' => true,
            'is_active' => true,
            'sort_order' => 22,
        ],
        [
            'slug' => 'you-were-supposed-to-be-here',
            'template_key' => 'supposedtobehere',
            'title' => 'You Were Supposed To Be Here',
            'category' => 'romance',
            'category_label' => 'I Miss You · Story',
            'tagline' => 'Sunrise-to-midnight emotional pacing with unsent text drafts, golden-hour thoughts, keepsake box & starry goodnight.',
            'price_inr' => 99,
            'mrp_inr' => 699,
            'discount_pct' => 86,
            'rating' => 0.0,
            'review_count' => 0,
            'likes' => 0,
            'badge' => 'New · I Miss You',
            'is_dark_special' => false,
            'coming_soon' => false,
            'gradient' => 'linear-gradient(135deg, #FDE68A 0%, #312E81 100%)',
            'accent' => '#9A3412',
            'emoji' => '🌅',
            'highlights' => [
                'Dynamic sunrise → afternoon → golden hour → midnight sky progression',
                'Interactive unsent text drafts you can "Send it anyway"',
                'Keepsake box reveal & starry goodnight replay',
            ],
            'best_for' => ['Long Distance', 'Partner', 'Missing You', 'Late Night'],
            'is_pro' => true,
            'is_active' => true,
            'sort_order' => 23,
        ],
        [
            'slug' => 'make-your-own',
            'template_key' => 'makeyourown',
            'title' => 'Make Your Own',
            'category' => 'romance',
            'category_label' => 'Custom Studio · Multi-Page',
            'tagline' => 'Open-ended multi-page custom gift studio with heart-seal envelope, custom note/photo pages, scratch cards & YES/NO finale.',
            'price_inr' => 99,
            'mrp_inr' => 699,
            'discount_pct' => 86,
            'rating' => 0.0,
            'review_count' => 0,
            'likes' => 0,
            'badge' => 'New · Custom Studio',
            'is_dark_special' => false,
            'coming_soon' => false,
            'gradient' => 'linear-gradient(135deg, #FDF6F0 0%, #F9D5DF 100%)',
            'accent' => '#BE5A6A',
            'emoji' => '📖',
            'highlights' => [
                'Heart-seal envelope cover with 4 paper & velvet themes',
                'Mix-and-match custom pages: Notes, Photos, Scratch Cards & Question',
                'Interactive page-flipper & playful YES / runaway-NO finale',
            ],
            'best_for' => ['Partner', 'Best Friend', 'Anniversary', 'Custom'],
            'is_pro' => true,
            'is_active' => true,
            'sort_order' => 24,
        ],
        [
            'slug' => 'you-are-my-favourite-song',
            'template_key' => 'oursong',
            'title' => 'You Are My Favourite Song',
            'category' => 'romance',
            'category_label' => 'Story Reel · Vinyl',
            'tagline' => 'Spinning vinyl record, now-playing progress bar & multi-photo story reel dedicated to your favourite person.',
            'price_inr' => 49,
            'mrp_inr' => 149,
            'discount_pct' => 67,
            'rating' => 0.0,
            'review_count' => 0,
            'likes' => 0,
            'badge' => 'New · Story Reel',
            'is_dark_special' => false,
            'coming_soon' => false,
            'gradient' => 'linear-gradient(135deg, #3B0734 0%, #BE185D 100%)',
            'accent' => '#FB7185',
            'emoji' => '💿',
            'highlights' => [
                'Spinning vinyl record with your photo as the center label',
                'Now-playing progress bar with Play, Pause, Prev & Next controls',
                '3 dark vinyl moods (Velvet Plum, Midnight Vinyl & Crimson Rose)',
            ],
            'best_for' => ['Partner', 'Crush', 'Anniversary', 'Music Lovers'],
            'is_pro' => true,
            'is_active' => true,
            'sort_order' => 25,
        ],
        [
            'slug' => 'a-night-full-of-lights',
            'template_key' => 'nightoflights',
            'title' => 'A Night Full of Lights',
            'category' => 'festive',
            'category_label' => 'Festive · Diwali',
            'tagline' => 'Multi-scene Diwali festival walk-through: light clay diyas, decorate your corner, share mithai, launch phuljhadi & anar, and read a wish.',
            'price_inr' => 49,
            'mrp_inr' => 499,
            'discount_pct' => 90,
            'rating' => 0.0,
            'review_count' => 0,
            'likes' => 0,
            'badge' => 'New · Diwali',
            'is_dark_special' => false,
            'coming_soon' => false,
            'gradient' => 'linear-gradient(135deg, #131129 0%, #EA580C 100%)',
            'accent' => '#F59E0B',
            'emoji' => '🪔',
            'highlights' => [
                'Interactive 3-diya lighting ceremony & festive corner decoration',
                'Mithai platter selector + Phuljhadi & Anar fireworks launcher',
                'Heartfelt Happy Diwali wish card with replay',
            ],
            'best_for' => ['Family', 'Partner', 'Friends', 'Diwali'],
            'is_pro' => true,
            'is_active' => true,
            'sort_order' => 26,
        ],
        [
            'slug' => 'dil-se-book-vol-1',
            'template_key' => 'dilsebook',
            'title' => 'Dil Se Book (Vol. 1)',
            'category' => 'romance',
            'category_label' => 'Love · Editorial Magazine',
            'tagline' => 'A 14-page vintage Indian editorial magazine starring your favourite person — with Love Passport, Train Ticket, Newspaper, Mixtape, 2 AM Chats, Kundli, Love Bill & 26 photo spots.',
            'price_inr' => 149,
            'mrp_inr' => 399,
            'discount_pct' => 63,
            'rating' => 0.0,
            'review_count' => 0,
            'likes' => 0,
            'badge' => 'New · Editorial Zine',
            'is_dark_special' => false,
            'coming_soon' => false,
            'gradient' => 'linear-gradient(135deg, #7A1424 0%, #E7B94B 100%)',
            'accent' => '#7A1424',
            'emoji' => '📖',
            'highlights' => [
                'Crimson starburst Vol. 1 cover starring your recipient',
                'Interactive Love Passport, Dil Se Express Ticket & Newspaper Chronicle',
                'Side-A Mixtape, 2 AM Chats, 36/36 Kundli & Love Bill finale',
            ],
            'best_for' => ['Partner', 'Anniversary', 'Long Distance', 'Valentine'],
            'is_pro' => true,
            'is_active' => true,
            'sort_order' => 27,
        ],
        [
            'slug' => '3d-museum',
            'template_key' => 'museum3d',
            'title' => '3D Museum',
            'category' => 'romance',
            'category_label' => 'Love · 3D Gallery',
            'tagline' => 'Interactive 3D WebGL gallery dedicated to your favourite person — explore 3 themed floors, framed memories, a live dance hall & curator letter.',
            'price_inr' => 149,
            'mrp_inr' => 999,
            'discount_pct' => 85,
            'rating' => 0.0,
            'review_count' => 0,
            'likes' => 0,
            'badge' => '3D Flagship',
            'is_dark_special' => false,
            'coming_soon' => false,
            'gradient' => 'linear-gradient(135deg, #FFFDF8 0%, #F43F5E 100%)',
            'accent' => '#9F1239',
            'emoji' => '🏛️',
            'highlights' => [
                'Real-time Three.js 3D museum hall with orbit & floor camera views',
                '3 curated exhibition floors (How We Began, Our Trips, Celebrations)',
                'Interactive 3D Dance Hall & Curator’s final dedication letter',
            ],
            'best_for' => ['Partner', 'Anniversary', 'Milestone', 'Valentine'],
            'is_pro' => true,
            'is_active' => true,
            'sort_order' => 28,
        ],
        [
            'slug' => 'christmas-wonderland-3d',
            'template_key' => 'christmas3d',
            'title' => 'Christmas Wonderland 3D',
            'category' => 'festive',
            'category_label' => 'Festive · 3D Wonderland',
            'tagline' => 'Walkable 3D snowy village with an aurora sky, glowing Christmas tree, steam express train on rails, cozy cabins, flying Santa sleigh, gallery pavilion, fireworks & letter reveal.',
            'price_inr' => 99,
            'mrp_inr' => 699,
            'discount_pct' => 86,
            'rating' => 0.0,
            'review_count' => 0,
            'likes' => 0,
            'badge' => '3D Festive',
            'is_dark_special' => false,
            'coming_soon' => false,
            'gradient' => 'linear-gradient(135deg, #091426 0%, #D92B3A 100%)',
            'accent' => '#DC2626',
            'emoji' => '🎄',
            'highlights' => [
                'Real-time 3D aurora village with dual-rail express train & Santa sleigh',
                'Walkable couple with joystick, 5 camera views, pavilion & polaroid snapshot',
                'Sky fireworks, 4 winter themes & personal letter with hug-back reply',
            ],
            'best_for' => ['Partner', 'Family', 'Friends', 'Christmas'],
            'is_pro' => true,
            'is_active' => true,
            'sort_order' => 29,
        ],
        [
            'slug' => 'new-year-2027-3d',
            'template_key' => 'newyear3d',
            'title' => 'New Year 2027 3D Party',
            'category' => 'festive',
            'category_label' => 'Festive · 3D Rooftop Party',
            'tagline' => 'Interactive 3D midnight rooftop overlooking a glowing skyline with a giant 2027 marquee, live countdown, champagne tower, floating wish lanterns, fireworks & memory strip.',
            'price_inr' => 99,
            'mrp_inr' => 699,
            'discount_pct' => 86,
            'rating' => 0.0,
            'review_count' => 0,
            'likes' => 0,
            'badge' => 'New · 2027 3D',
            'is_dark_special' => false,
            'coming_soon' => false,
            'gradient' => 'linear-gradient(135deg, #060918 0%, #F59E0B 100%)',
            'accent' => '#F59E0B',
            'emoji' => '🎆',
            'highlights' => [
                '3D skyline rooftop with glowing 2027 marquee, countdown & fireworks show',
                'Champagne coupe tower with fizz burst + floating wish sky lanterns',
                'Photo booth memory strip, 3 themes, snapshot & cheers-back letter',
            ],
            'best_for' => ['Partner', 'Best Friend', 'Family', 'New Year'],
            'is_pro' => true,
            'is_active' => true,
            'sort_order' => 30,
        ],
        [
            'slug' => 'dreamy-3d-birthday',
            'template_key' => 'dreamybday',
            'title' => 'Dreamy 3D Birthday',
            'category' => 'birthday',
            'category_label' => 'Birthday · 3D Cake & Coupons',
            'tagline' => 'Interactive 3D birthday surprise with a dreamy keypad intro, 3D candle-blowing cake, balloon pop & redeemable birthday coupons.',
            'price_inr' => 99,
            'mrp_inr' => 699,
            'discount_pct' => 86,
            'rating' => 0.0,
            'review_count' => 0,
            'likes' => 0,
            'badge' => '3D Birthday',
            'is_dark_special' => false,
            'coming_soon' => false,
            'gradient' => 'linear-gradient(135deg, #FFF1F5 0%, #DB2777 100%)',
            'accent' => '#DB2777',
            'emoji' => '🎂',
            'highlights' => [
                'Real-time Three.js 3D birthday cake with interactive candle blowing',
                'Tap-to-pop birthday balloons revealing heartfelt reasons & wishes',
                'Redeemable birthday gift coupons with instant claim state',
            ],
            'best_for' => ['Partner', 'Best Friend', 'Sister', 'Birthday'],
            'is_pro' => true,
            'is_active' => true,
            'sort_order' => 30,
        ],
        [
            'slug' => '3d-photo-album',
            'template_key' => 'album3d',
            'title' => '3D Photo Album',
            'category' => 'romance',
            'category_label' => 'Love · 3D Keepsake Album',
            'tagline' => 'Tactile 3D page-turning photo album with pop-up memory spreads, chapter navigation & a closing dedication letter.',
            'price_inr' => 99,
            'mrp_inr' => 699,
            'discount_pct' => 86,
            'rating' => 0.0,
            'review_count' => 0,
            'likes' => 0,
            'badge' => '3D Album',
            'is_dark_special' => false,
            'coming_soon' => false,
            'gradient' => 'linear-gradient(135deg, #FFFDF8 0%, #8B3A4A 100%)',
            'accent' => '#9F1239',
            'emoji' => '📖',
            'highlights' => [
                'Real-time Three.js 3D page-turning keepsake book',
                'Customizable chapters (How We Began, Our Trips, Celebrations)',
                'Closing dedication letter & 3 luxury binding themes',
            ],
            'best_for' => ['Partner', 'Anniversary', 'Long Distance', 'Memories'],
            'is_pro' => true,
            'is_active' => true,
            'sort_order' => 31,
        ],
        [
            'slug' => 'my-hero-always',
            'template_key' => 'myhero',
            'title' => 'My Hero, Always',
            'category' => 'romance',
            'category_label' => 'Love · 3D Award Show',
            'tagline' => '3D rooftop award show starring your favourite person — featuring a rotating 3D golden trophy, 4 custom medals, chai recharge & drone skywriting.',
            'price_inr' => 99,
            'mrp_inr' => 699,
            'discount_pct' => 86,
            'rating' => 0.0,
            'review_count' => 0,
            'likes' => 0,
            'badge' => '3D Award Show',
            'is_dark_special' => false,
            'coming_soon' => false,
            'gradient' => 'linear-gradient(135deg, #1E1B4B 0%, #F59E0B 100%)',
            'accent' => '#F59E0B',
            'emoji' => '🏆',
            'highlights' => [
                'Real-time Three.js 3D golden trophy stage with orbit controls',
                '4 custom honour medals + interactive Chai Recharge boost',
                'Drone skywriting tribute banner & personal speech card',
            ],
            'best_for' => ['Boyfriend', 'Husband', 'Papa', 'Partner'],
            'is_pro' => true,
            'is_active' => true,
            'sort_order' => 32,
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
        'rating' => 0.0,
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
        'rating' => 0.0,
        'review_count' => 0,
        'likes' => 0,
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

/**
 * Aggregates public ratings strictly from approved rows in the `reviews` table.
 * Pending, rejected, and deleted reviews never contribute, and seeded columns
 * on `templates` are intentionally ignored so public ratings stay trustworthy.
 *
 * @return array<string, array{rating: float, review_count: int}>
 */
function fetchApprovedReviewStats(PDO $pdo): array {
    $stats = [];
    try {
        $stmt = $pdo->query(
            "SELECT slug,
                    COUNT(*) AS review_count,
                    ROUND(AVG(CASE WHEN rating < 1 THEN 1 WHEN rating > 5 THEN 5 ELSE rating END), 1) AS avg_rating
             FROM reviews
             WHERE status = 'approved'
             GROUP BY slug"
        );
        if ($stmt) {
            foreach ($stmt->fetchAll() as $row) {
                $slug = strtolower(trim((string)($row['slug'] ?? '')));
                $cnt = (int)($row['review_count'] ?? 0);
                if ($slug !== '' && $cnt > 0) {
                    $stats[$slug] = [
                        'rating' => (float)($row['avg_rating'] ?? 0),
                        'review_count' => $cnt,
                    ];
                }
            }
        }
    } catch (Throwable $e) {
        // Fail closed to zero reviews if reviews table is unavailable
        return [];
    }
    return $stats;
}

function applyApprovedReviewStatsToTemplate(array $tpl, array $reviewStats): array {
    $slug = strtolower((string)($tpl['slug'] ?? ''));
    if ($slug !== '' && isset($reviewStats[$slug]) && $reviewStats[$slug]['review_count'] > 0) {
        $tpl['rating'] = (float)$reviewStats[$slug]['rating'];
        $tpl['review_count'] = (int)$reviewStats[$slug]['review_count'];
    } else {
        $tpl['rating'] = 0.0;
        $tpl['review_count'] = 0;
    }
    $tpl['likes'] = 0;
    return $tpl;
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

    // Retired products stay addressable for historical cards and orders, while
    // new customers should no longer discover or purchase them from the catalog.
    $rows = array_values(array_filter(
        $rows,
        static fn(array $tpl): bool => (string)($tpl['slug'] ?? '') !== 'loveflix'
    ));

    $reviewStats = fetchApprovedReviewStats($pdo);
    foreach ($rows as $idx => $tpl) {
        if ((string)($tpl['slug'] ?? '') === 'dil-se-book-vol-1') {
            $tpl['price_inr'] = 149;
            $tpl['mrp_inr'] = 399;
            $tpl['discount_pct'] = 63;
        }
        $rows[$idx] = applyApprovedReviewStatsToTemplate($tpl, $reviewStats);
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

    $reviewStats = fetchApprovedReviewStats($pdo);

    if ($dbRow) {
        return applyApprovedReviewStatsToTemplate(
            mergeTemplateRowWithDefault($dbRow, $defaultsBySlug, $defaultsByKey),
            $reviewStats
        );
    }

    if ($templateSlug !== null && isset($defaultsBySlug[$templateSlug])) {
        return applyApprovedReviewStatsToTemplate($defaultsBySlug[$templateSlug], $reviewStats);
    }
    if (isset($defaultsByKey[$templateKey])) {
        return applyApprovedReviewStatsToTemplate($defaultsByKey[$templateKey], $reviewStats);
    }

    return [
        'slug' => $templateKey,
        'template_key' => $templateKey,
        'title' => $templateKey,
        'price_inr' => 49,
        'is_pro' => true,
        'is_active' => true,
        'rating' => 0.0,
        'review_count' => 0,
        'likes' => 0,
    ];
}
