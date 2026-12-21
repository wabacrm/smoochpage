import { useEffect, useState } from 'react';
import { apiRequest } from '../../lib/api';
import type { TemplateKey } from '../../types/card';
import { normalizePackageListing, type PackageListing } from '../../templates/packages/types';

export type MohitCategory =
  | 'all'
  | 'birthday'
  | 'proposal'
  | 'romance'
  | 'friendship'
  | 'festive'
  | 'apology';

export interface MohitReview {
  name: string;
  city: string;
  rating: number;
  date: string;
  text: string;
}

export interface MohitProductScreenshot {
  src: string;
  step: string;
  title: string;
  caption: string;
  label: string;
  sub: string;
}

export interface MohitProduct {
  slug: string;
  templateKey: TemplateKey;
  title: string;
  category: Exclude<MohitCategory, 'all'>;
  categoryLabel: string;
  tagline: string;
  price: number;
  mrp: number;
  discountPct: number;
  isPro?: boolean;
  rating: number;
  reviewCount: number;
  likes: number;
  badge?: string;
  isDarkSpecial?: boolean;
  comingSoon?: boolean;
  gradient: string;
  accent: string;
  emoji: string;
  bestFor: string[];
  highlights: string[];
  screenshots?: MohitProductScreenshot[];
  reviews: MohitReview[];
  /** Present only for imported template packages with an active, admin-approved version. */
  pkg?: PackageListing;
}

export const MOHIT_CATEGORIES: { key: MohitCategory; label: string; emoji: string }[] = [
  { key: 'all', label: 'All', emoji: '' },
  { key: 'birthday', label: 'Birthday', emoji: '🎂' },
  { key: 'proposal', label: 'Proposal', emoji: '💍' },
  { key: 'romance', label: 'Romance', emoji: '💌' },
  { key: 'friendship', label: 'Friendship', emoji: '🤝' },
  { key: 'festive', label: 'Festive', emoji: '🪔' },
  { key: 'apology', label: 'Sorry & Thanks', emoji: '🥺' },
];

export const MOHIT_PRODUCTS: MohitProduct[] = [
  {
    slug: 'for-my-princess',
    templateKey: 'love',
    title: 'For My Princess',
    category: 'romance',
    categoryLabel: 'Love Template',
    tagline: 'A dreamy star-connecting surprise with your Polaroids and a handwritten note.',
    price: 49,
    mrp: 229,
    discountPct: 79,
    rating: 0,
    reviewCount: 0,
    likes: 0,
    badge: "✨ Editor's Pick",
    gradient: 'linear-gradient(135deg, #FFF0F5 0%, #FFD6E4 100%)',
    accent: '#C8385A',
    emoji: '👑',
    bestFor: ['Girlfriend', 'Wife', 'Fiancée', 'Anniversary'],
    highlights: [
      'Connect 5 glowing stars to unlock your secret note',
      'Couple Photo custom palette & Polaroid gallery',
      'Private PIN lock & instant QR code included',
    ],
    reviews: [
      {
        name: 'Rohan S.',
        city: 'Pune',
        rating: 0,
        date: '2 days ago',
        text: 'She literally cried happy tears when the constellation unlocked our photo. Worth every rupee!',
      },
      {
        name: 'Kabir M.',
        city: 'Delhi',
        rating: 0,
        date: '5 days ago',
        text: 'Super clean on mobile, took me 3 minutes to customize and send on WhatsApp.',
      },
    ],
  },
  {
    slug: 'birthday-special',
    templateKey: 'bday',
    title: 'Birthday Special',
    category: 'birthday',
    categoryLabel: 'Birthday Template',
    tagline: 'Interactive birthday cake with blowable candles, confetti, and a custom wish card.',
    price: 0,
    mrp: 49,
    discountPct: 100,
    rating: 0,
    reviewCount: 0,
    likes: 0,
    badge: 'Free',
    gradient: 'linear-gradient(135deg, #FFF4E6 0%, #FFD8A8 100%)',
    accent: '#E07A22',
    emoji: '🎂',
    bestFor: ['Best Friend', 'Partner', 'Sibling', 'Colleague'],
    highlights: [
      'Tap-to-blow 3 flickering birthday candles',
      'Confetti burst + downloadable Keepsake PNG',
      'Works instantly on any phone browser',
    ],
    reviews: [
      {
        name: 'Ananya V.',
        city: 'Bengaluru',
        rating: 0,
        date: '1 day ago',
        text: 'Way better than a boring WhatsApp forward. My sister loved blowing the candles!',
      },
    ],
  },
  {
    slug: 'loveflix',
    templateKey: 'loveos',
    title: 'LOVEFLIX',
    category: 'romance',
    categoryLabel: 'Signature Edition',
    tagline: 'Turn their special day into their own retro streaming & desktop universe.',
    price: 149,
    mrp: 499,
    discountPct: 70,
    rating: 0,
    reviewCount: 0,
    likes: 0,
    badge: '🔥 Trending',
    isDarkSpecial: true,
    gradient: 'linear-gradient(135deg, #141414 0%, #2D0B12 100%)',
    accent: '#E50914',
    emoji: '🎬',
    bestFor: ['Partner', 'Long Distance', 'Birthday', 'Anniversary'],
    highlights: [
      'Catch floating hearts to boot into your custom desktop',
      'Interactive folders, Photo Booth strip & Keepsake Hub',
      'Phone & Desktop responsive live preview',
    ],
    reviews: [
      {
        name: 'Aditya K.',
        city: 'Mumbai',
        rating: 0,
        date: '3 days ago',
        text: 'The dark aesthetic looks straight out of a movie. Hands down the coolest gift I sent.',
      },
    ],
  },
  {
    slug: 'sweet-proposal',
    templateKey: 'dinner',
    title: 'For Her — Sweet Proposal',
    category: 'proposal',
    categoryLabel: 'Proposal Template',
    tagline: 'A romantic candlelight table, bouquet cartoon, and a "Yes, Forever" finale.',
    price: 69,
    mrp: 249,
    discountPct: 72,
    rating: 0,
    reviewCount: 0,
    likes: 0,
    gradient: 'linear-gradient(135deg, #FCE4EC 0%, #F8BBD0 100%)',
    accent: '#C8385A',
    emoji: '💍',
    bestFor: ['Crush', 'Girlfriend', 'Anniversary', 'Valentine'],
    highlights: [
      'Light table candles & share a slow-dance moment',
      'Cute 2D proposal cartoon holding flowers',
      'Partner can write back privately on the same link',
    ],
    reviews: [
      {
        name: 'Dev P.',
        city: 'Jaipur',
        rating: 0,
        date: '1 week ago',
        text: 'She said yes and sent me a screenshot of the certificate!',
      },
    ],
  },
  {
    slug: 'best-friend-box',
    templateKey: 'bestie',
    title: 'Best Friend Surprise Box',
    category: 'friendship',
    categoryLabel: 'Friendship Template',
    tagline: 'Certified Iconic award, inside jokes, bucket list & 4-shot Photo Booth strip.',
    price: 49,
    mrp: 199,
    discountPct: 75,
    rating: 0,
    reviewCount: 0,
    likes: 0,
    gradient: 'linear-gradient(135deg, #FFF9DB 0%, #FFE066 100%)',
    accent: '#E67700',
    emoji: '👯',
    bestFor: ['Bestie', 'College Gang', 'Roommate', 'Sibling'],
    highlights: [
      'Official "Certified Iconic" stamp & award card',
      '4-frame vertical Photo Booth memory strip',
      'Shared Bestie Bucket List checklist',
    ],
    reviews: [
      {
        name: 'Meera N.',
        city: 'Hyderabad',
        rating: 0,
        date: '4 days ago',
        text: 'The Certified Iconic stamp cracked up my best friend so hard!',
      },
    ],
  },
  {
    slug: 'memory-book',
    templateKey: 'membook',
    title: 'Photo Memory Book',
    category: 'romance',
    categoryLabel: 'Memory Book',
    tagline: 'Warm ivory digital scrapbook where every tap flips to your next chapter.',
    price: 59,
    mrp: 249,
    discountPct: 76,
    rating: 0,
    reviewCount: 0,
    likes: 0,
    gradient: 'linear-gradient(135deg, #F3D9FA 0%, #E599F7 100%)',
    accent: '#9C36B5',
    emoji: '📖',
    bestFor: ['Anniversary', 'Long Distance', 'Memories'],
    highlights: [
      '3-chapter interactive page-flipping scrapbook',
      'Days Together live timer & promise countdowns',
      'Optional Polaroid gallery & handwritten note',
    ],
    reviews: [
      {
        name: 'Siddharth R.',
        city: 'Chennai',
        rating: 0,
        date: '6 days ago',
        text: 'Feels like an actual handmade journal on the phone.',
      },
    ],
  },
  {
    slug: 'diwali-lights',
    templateKey: 'diwali',
    title: 'Diwali: Diyas & Fireworks',
    category: 'festive',
    categoryLabel: 'Festival Template',
    tagline: 'A starry night sky, 5 clay diyas they light themselves, and a fireworks finale.',
    price: 49,
    mrp: 149,
    discountPct: 67,
    rating: 0,
    reviewCount: 0,
    likes: 0,
    gradient: 'linear-gradient(135deg, #2B1B3D 0%, #5A2A4A 100%)',
    accent: '#D9480F',
    emoji: '🪔',
    bestFor: ['Family', 'Friends', 'Partner', 'Diwali'],
    highlights: [
      'Interactive 5-diya lighting ceremony',
      'Animated fireworks & warm festive greetings',
      'Desi Utsav theme with marigold accents',
    ],
    reviews: [
      {
        name: 'Pooja T.',
        city: 'Ahmedabad',
        rating: 0,
        date: '2 weeks ago',
        text: 'Sent this to my cousins abroad and they loved lighting the diyas!',
      },
    ],
  },
  {
    slug: 'seal-todo-sorry',
    templateKey: 'sorry',
    title: 'Sorry — Manao Mission',
    category: 'apology',
    categoryLabel: 'Apology Template',
    tagline: 'Break the wax seal, melt their anger meter with 4 flip cards, and lift the chai cup.',
    price: 0,
    mrp: 49,
    discountPct: 100,
    rating: 0,
    reviewCount: 0,
    likes: 0,
    badge: 'Free',
    gradient: 'linear-gradient(135deg, #FFE8EC 0%, #F9CED7 100%)',
    accent: '#8E2F43',
    emoji: '🥺',
    bestFor: ['Partner', 'Best Friend', 'Peace Offering'],
    highlights: [
      'Live Gussa-meter (100% → 0%) with 4 treat flip cards',
      'Interactive steaming chai cup hiding your note',
      'Official MAAF ✓ certificate at the end',
    ],
    reviews: [
      {
        name: 'Aman G.',
        city: 'Noida',
        rating: 0,
        date: 'Yesterday',
        text: 'Worked in 2 minutes flat. She smiled at the chai cup!',
      },
    ],
  },
  {
    slug: 'miss-you-closer',
    templateKey: 'miss',
    title: 'Miss You — Pull Us Closer',
    category: 'romance',
    categoryLabel: 'Long Distance',
    tagline: 'Press and hold the glowing heart to shrink 1,000 km down to 0 km.',
    price: 25,
    mrp: 99,
    discountPct: 75,
    rating: 0,
    reviewCount: 0,
    likes: 0,
    gradient: 'linear-gradient(135deg, #EFE5FF 0%, #DBC6FF 100%)',
    accent: '#7B2CBF',
    emoji: '🫂',
    bestFor: ['Long Distance', 'Partner', 'Travel'],
    highlights: [
      'Interactive heart-hold distance meter',
      'Live Days Together timer & next-meeting countdown',
      'Private partner reply box included',
    ],
    reviews: [
      {
        name: 'Neha B.',
        city: 'Kolkata',
        rating: 0,
        date: '3 days ago',
        text: 'Long distance hits hard, this made my boyfriend smile right away.',
      },
    ],
  },
  {
    slug: 'thank-you-note',
    templateKey: 'thanks',
    title: 'Thank You Note',
    category: 'apology',
    categoryLabel: 'Gratitude Card',
    tagline: 'A warm, interactive thank-you card with a surprise reveal and heartfelt appreciation treats.',
    price: 0,
    mrp: 49,
    discountPct: 100,
    isPro: false,
    rating: 0,
    reviewCount: 0,
    likes: 0,
    badge: 'Free',
    gradient: 'linear-gradient(135deg, #FFF8E7 0%, #FFE0B2 100%)',
    accent: '#D97706',
    emoji: '🙏',
    bestFor: ['Mentor', 'Friend', 'Partner', 'Family'],
    highlights: [
      'Warm wax-seal reveal with personal appreciation message',
      'Interactive bouquet & gratitude treats',
      'Works in Hinglish & English on any phone',
    ],
    reviews: [
      {
        name: 'Karan M.',
        city: 'Pune',
        rating: 0,
        date: '2 days ago',
        text: 'Sent this to my senior after project launch — super thoughtful!',
      },
    ],
  },
  {
    slug: 'cheer-up-hug',
    templateKey: 'cheer',
    title: 'Cheer Up Hug',
    category: 'friendship',
    categoryLabel: 'Mood Lifter',
    tagline: 'Send an instant smile with floating doodles, comfort treats, and an interactive mood-boost surprise.',
    price: 0,
    mrp: 49,
    discountPct: 100,
    isPro: false,
    rating: 0,
    reviewCount: 0,
    likes: 0,
    badge: 'Free',
    gradient: 'linear-gradient(135deg, #E0F7FA 0%, #B2EBF2 100%)',
    accent: '#00838F',
    emoji: '🌈',
    bestFor: ['Best Friend', 'Partner', 'Sibling', 'Tough Day'],
    highlights: [
      'Interactive comfort treats & mood booster reveal',
      'Gentle animations crafted to make them smile',
      'Private shareable link with zero setup',
    ],
    reviews: [
      {
        name: 'Riya S.',
        city: 'Delhi',
        rating: 0,
        date: '4 days ago',
        text: 'My bestie was stressed before exams and this cheered her up immediately.',
      },
    ],
  },
  {
    slug: 'birthday-starlight-keepsake',
    templateKey: 'starlight',
    title: 'Starlight Birthday Keepsake',
    category: 'birthday',
    categoryLabel: 'Birthday Experience',
    tagline:
      'A 9-scene interactive birthday journey with Cupid’s bow entry, blooming heart tree, custom cake wish, 5 balloon pops, and wax-sealed letter.',
    price: 0,
    mrp: 0,
    discountPct: 0,
    isPro: false,
    comingSoon: true,
    rating: 0,
    reviewCount: 0,
    likes: 0,
    badge: 'Admin Price Pending',
    isDarkSpecial: false,
    gradient: 'linear-gradient(135deg, #FFF4E6 0%, #FFD8A8 100%)',
    accent: '#F472B6',
    emoji: '✨',
    bestFor: ['Partner', 'Best Friend', 'Sister', 'Milestone Birthday'],
    highlights: [
      '9 interactive scenes including Cupid’s bow, Heart Tree & Cake Wish',
      '5 personalized poppable balloon affirmations + 0–5 fairy-light photos',
      'Wax-sealed birthday letter & grand finale keepsake',
    ],
    reviews: [],
  },
  {
    slug: 'girlfriend-board-exam',
    templateKey: 'boardexam',
    title: 'Girlfriend Board Exam',
    category: 'romance',
    categoryLabel: 'Couple Quiz · Interactive',
    tagline:
      'Set a playful romantic board exam about yourself: earn Hug Tokens for right answers, unlock cute dares for wrong ones, and award an official Certificate of Love.',
    price: 49,
    mrp: 199,
    discountPct: 75,
    isPro: true,
    comingSoon: false,
    rating: 0,
    reviewCount: 0,
    likes: 0,
    badge: 'New · Interactive',
    isDarkSpecial: false,
    gradient: 'linear-gradient(135deg, #FFF1F5 0%, #FDE2EE 100%)',
    accent: '#C8385A',
    emoji: '📝',
    bestFor: ['Girlfriend', 'Partner', 'Anniversary', 'Date Night'],
    highlights: [
      'Wax-sealed notebook exam cover with original 3D-style stickers',
      'Custom multiple-choice questions, Hug Tokens & playful dares',
      'Printable Certificate of Love finale with grade & reward tokens',
    ],
    reviews: [],
  },
  {
    slug: 'open-when-letters',
    templateKey: 'openwhen',
    title: 'Open When Letters',
    category: 'romance',
    categoryLabel: 'Sealed Letters · 5 to 20',
    tagline:
      'A ribbon-tied bundle of wax-sealed envelopes for every mood — open when you miss me, when we fight, or on a locked future date.',
    price: 99,
    mrp: 299,
    discountPct: 67,
    isPro: true,
    comingSoon: false,
    rating: 0,
    reviewCount: 0,
    likes: 0,
    badge: 'New · Sealed Bundle',
    isDarkSpecial: false,
    gradient: 'linear-gradient(135deg, #F5E6D3 0%, #E7C9A9 100%)',
    accent: '#9F1239',
    emoji: '✉️',
    bestFor: ['Long Distance', 'Partner', 'Best Friend', 'Anniversary'],
    highlights: [
      'Ribbon-tied envelope bundle with Kraft, Blush & Midnight stationery',
      '3 to 20 wax-sealed letters with optional future unlock dates',
      'Interactive seal-breaking reveal, closing note & quick replies',
    ],
    reviews: [],
  },
  {
    slug: 'photo-puzzle',
    templateKey: 'photopuzzle',
    title: 'Photo Puzzle',
    category: 'romance',
    categoryLabel: 'Memory Game · Interactive',
    tagline:
      'Hide a cherished photo, memory story, and personal question behind a playable 9/16/25-piece puzzle they have to solve first.',
    price: 49,
    mrp: 499,
    discountPct: 90,
    isPro: true,
    comingSoon: false,
    rating: 0,
    reviewCount: 0,
    likes: 0,
    badge: 'New · Puzzle Reveal',
    isDarkSpecial: false,
    gradient: 'linear-gradient(135deg, #1E1B4B 0%, #4C1D95 100%)',
    accent: '#6366F1',
    emoji: '🧩',
    bestFor: ['Partner', 'Best Friend', 'Anniversary', 'Surprise'],
    highlights: [
      'Tilted Polaroid cover & 7 colour themes (Indigo, Rose, Mint & more)',
      'Playable 9, 16, or 25-piece photo puzzle with Peek & Hint helpers',
      'Unlocks hidden memory story & interactive personal question',
    ],
    reviews: [],
  },
  {
    slug: 'midnight-birthday-bash',
    templateKey: 'midnightbday',
    title: 'Midnight Birthday Bash',
    category: 'birthday',
    categoryLabel: 'Birthday · Interactive Party',
    tagline:
      'A winged heart, blooming birthday tree, popping wish balloons, candle cake, Polaroid memories, prize wheel, and tap-the-sky fireworks.',
    price: 49,
    mrp: 499,
    discountPct: 90,
    isPro: true,
    comingSoon: false,
    rating: 0,
    reviewCount: 0,
    likes: 0,
    badge: 'New · Midnight Party',
    isDarkSpecial: false,
    gradient: 'linear-gradient(135deg, #1E164B 0%, #9F1239 100%)',
    accent: '#F43F5E',
    emoji: '🎂',
    bestFor: ['Partner', 'Best Friend', 'Sister', '12 AM Surprise'],
    highlights: [
      'Interactive Bow & Arrow pull-and-release intro & blooming heart tree',
      'Frosted layered birthday cake, wish balloons & hanging Polaroid memory lane',
      'Lined stationery letter, party kittens celebration reel & cat mascot finale',
    ],
    screenshots: [
      {
        src: '/screenshots/midnight-birthday-bash/scene-1.webp',
        step: '01', title: 'Bow & arrow', label: 'Bow & arrow',
        caption: 'Aim for the heart', sub: 'Aim for the heart',
      },
      {
        src: '/screenshots/midnight-birthday-bash/scene-2.webp',
        step: '02', title: 'Midnight bloom', label: 'Midnight bloom',
        caption: 'A tree of hearts', sub: 'A tree of hearts',
      },
      {
        src: '/screenshots/midnight-birthday-bash/scene-3.webp',
        step: '03', title: 'Make a wish', label: 'Make a wish',
        caption: 'Birthday candles', sub: 'Birthday candles',
      },
      {
        src: '/screenshots/midnight-birthday-bash/scene-4.webp',
        step: '04', title: 'Pop the balloons', label: 'Pop the balloons',
        caption: 'A wish in each balloon', sub: 'A wish in each balloon',
      },
    ],
    reviews: [],
  },
  {
    slug: 'birthday-countdown',
    templateKey: 'bdaycountdown',
    title: 'Birthday Countdown',
    category: 'birthday',
    categoryLabel: 'Birthday · 7-Day Advent',
    tagline:
      'One surprise a day leading up to their birthday, culminating in an interactive cake & candles Grand Finale.',
    price: 49,
    mrp: 499,
    discountPct: 90,
    isPro: true,
    comingSoon: false,
    rating: 0,
    reviewCount: 0,
    likes: 0,
    badge: 'New · 7-Day Countdown',
    isDarkSpecial: false,
    gradient: 'linear-gradient(135deg, #FFF1F2 0%, #FDE68A 100%)',
    accent: '#E11D48',
    emoji: '📅',
    bestFor: ['Partner', 'Best Friend', 'Long Distance', 'Birthday Week'],
    highlights: [
      '7 customizable daily surprise cards (gift, envelope, scratch, balloon, Polaroid)',
      '4 soft palettes (Blush Cream, Warm Peach, Soft Lilac & Starry Night)',
      'Grand Birthday Finale with interactive candles & personal letter',
    ],
    reviews: [],
  },
  {
    slug: 'mission-manana-apology',
    templateKey: 'missionmanana',
    title: 'Mission Manana Apology',
    category: 'apology',
    categoryLabel: 'Apology · Hinglish Interactive',
    tagline:
      'Knock on the door, clear angry clouds, claim an apology coupon, do uthak-baithak, and unlock 3 promises & a Maafi Patra.',
    price: 49,
    mrp: 499,
    discountPct: 90,
    isPro: true,
    comingSoon: false,
    rating: 0,
    reviewCount: 0,
    likes: 0,
    badge: 'New · Hinglish Apology',
    isDarkSpecial: false,
    gradient: 'linear-gradient(135deg, #1D1433 0%, #BE185D 100%)',
    accent: '#EC4899',
    emoji: '🚪',
    bestFor: ['Partner', 'Best Friend', 'After a Fight', 'Hinglish'],
    highlights: [
      '3-knock door gate, angry cloud clearing, & uthak-baithak counter',
      'Customizable VIP peace-offering coupon & 3 interactive Vaada cards',
      'Heartfelt Hinglish Maafi Patra with forgiving verdict screen',
    ],
    reviews: [],
  },
  {
    slug: 'bestie-world-friendship',
    templateKey: 'bestieworld',
    title: 'Bestie World Friendship',
    category: 'friendship',
    categoryLabel: 'Friendship · Kawaii World',
    tagline:
      'Platonic best-friend keepsake with memory cards, a 3-question bestie quiz, interactive Thank-You Jar, and virtual hug.',
    price: 49,
    mrp: 499,
    discountPct: 90,
    isPro: true,
    comingSoon: false,
    rating: 0,
    reviewCount: 0,
    likes: 0,
    badge: 'New · Bestie World',
    isDarkSpecial: false,
    gradient: 'linear-gradient(135deg, #FCE7F3 0%, #E0F2FE 100%)',
    accent: '#EC4899',
    emoji: '🧸',
    bestFor: ['Best Friend', 'Sister', 'Roommate', 'Friendship Day'],
    highlights: [
      '3 pastel themes (Cotton Candy, Lavender Dream & Ocean Breeze)',
      'Memory highlight cards & interactive Bestie Trivia Quiz',
      'Tap-to-draw Thank-You Jar & virtual bestie hug counter',
    ],
    reviews: [],
  },
  {
    slug: 'dil-se-fm-dedication',
    templateKey: 'dilsefm',
    title: 'Dil Se FM Dedication',
    category: 'romance',
    categoryLabel: 'Mini Gift · Radio Show',
    tagline:
      'Tactile retro FM radio dial tuner playing custom RJ dedications across 4 stations and unlocking Secret Station 143.0 FM.',
    price: 49,
    mrp: 499,
    discountPct: 90,
    isPro: true,
    comingSoon: false,
    rating: 0,
    reviewCount: 0,
    likes: 0,
    badge: 'New · Retro Radio',
    isDarkSpecial: false,
    gradient: 'linear-gradient(135deg, #F3E8FF 0%, #FDA4AF 100%)',
    accent: '#E11D48',
    emoji: '📻',
    bestFor: ['Partner', 'Crush', 'Long Distance', 'Mini Surprise'],
    highlights: [
      'Interactive FM frequency slider & 4 quick-tune station buttons',
      'Retro digital radio display screen with custom RJ dedications',
      'Unlocks Secret Station 143.0 FM after tuning all 4 frequencies',
    ],
    reviews: [],
  },
  {
    slug: 'little-world',
    templateKey: 'littleworld',
    title: 'Little World',
    category: 'romance',
    categoryLabel: 'Love · Desktop OS',
    tagline:
      'Cute romantic Desktop OS with clickable windows for memories, love letter, our song player, surprise gift box, and secret note.',
    price: 99,
    mrp: 699,
    discountPct: 86,
    isPro: true,
    comingSoon: false,
    rating: 0,
    reviewCount: 0,
    likes: 0,
    badge: 'New · Desktop OS',
    isDarkSpecial: false,
    gradient: 'linear-gradient(135deg, #FFE4EB 0%, #FDE68A 100%)',
    accent: '#9F1239',
    emoji: '🖥️',
    bestFor: ['Partner', 'Anniversary', 'Valentine', 'Long Distance'],
    highlights: [
      'Browser-window "Do you wanna see it?" YES/NO gate',
      '5 interactive Desktop OS windows (memories, letter, song, gift, secret)',
      '3 soft OS palettes (Blush OS, Lavender OS & Ocean OS)',
    ],
    reviews: [],
  },
  {
    slug: 'our-little-world',
    templateKey: 'ourlittleworld',
    title: 'Our Little World',
    category: 'romance',
    categoryLabel: 'Love · Couple Universe',
    tagline:
      'Couple universe featuring dated photo moments, simulated chat screenshots, cassette player, secret vault, and After Hours notes.',
    price: 99,
    mrp: 699,
    discountPct: 86,
    isPro: true,
    comingSoon: false,
    rating: 0,
    reviewCount: 0,
    likes: 0,
    badge: 'New · Couple Universe',
    isDarkSpecial: false,
    gradient: 'linear-gradient(135deg, #FFF7F3 0%, #FDA4AF 100%)',
    accent: '#9F1239',
    emoji: '🎧',
    bestFor: ['Partner', 'Anniversary', 'Long Distance', 'Date Night'],
    highlights: [
      '5-room couple universe: Moments, Saved Chats, Cassette, Secret & After Hours',
      'Simulated couple text thread & retro cassette tape player',
      'Dark-mode After Hours late-night note & unlockable secret vault',
    ],
    reviews: [],
  },
  {
    slug: 'you-were-supposed-to-be-here',
    templateKey: 'supposedtobehere',
    title: 'You Were Supposed To Be Here',
    category: 'romance',
    categoryLabel: 'I Miss You · Story',
    tagline:
      'Sunrise-to-midnight emotional pacing with unsent text drafts, golden-hour thoughts, keepsake box & starry goodnight.',
    price: 99,
    mrp: 699,
    discountPct: 86,
    isPro: true,
    comingSoon: false,
    rating: 0,
    reviewCount: 0,
    likes: 0,
    badge: 'New · I Miss You',
    isDarkSpecial: false,
    gradient: 'linear-gradient(135deg, #FDE68A 0%, #312E81 100%)',
    accent: '#9A3412',
    emoji: '🌅',
    bestFor: ['Long Distance', 'Partner', 'Missing You', 'Late Night'],
    highlights: [
      'Dynamic sunrise → afternoon → golden hour → midnight sky progression',
      'Interactive unsent text drafts you can "Send it anyway"',
      'Keepsake box reveal & starry goodnight replay',
    ],
    reviews: [],
  },
  {
    slug: 'make-your-own',
    templateKey: 'makeyourown',
    title: 'Make Your Own',
    category: 'romance',
    categoryLabel: 'Custom Studio · Multi-Page',
    tagline:
      'Open-ended multi-page custom gift studio with heart-seal envelope, custom note/photo pages, scratch cards & YES/NO finale.',
    price: 99,
    mrp: 699,
    discountPct: 86,
    isPro: true,
    comingSoon: false,
    rating: 0,
    reviewCount: 0,
    likes: 0,
    badge: 'New · Custom Studio',
    isDarkSpecial: false,
    gradient: 'linear-gradient(135deg, #FDF6F0 0%, #F9D5DF 100%)',
    accent: '#BE5A6A',
    emoji: '📖',
    bestFor: ['Partner', 'Best Friend', 'Anniversary', 'Custom'],
    highlights: [
      'Heart-seal envelope cover with 4 paper & velvet themes',
      'Mix-and-match custom pages: Notes, Photos, Scratch Cards & Question',
      'Interactive page-flipper & playful YES / runaway-NO finale',
    ],
    reviews: [],
  },
  {
    slug: 'you-are-my-favourite-song',
    templateKey: 'oursong',
    title: 'You Are My Favourite Song',
    category: 'romance',
    categoryLabel: 'Story Reel · Vinyl',
    tagline:
      'Spinning vinyl record, now-playing progress bar & multi-photo story reel dedicated to your favourite person.',
    price: 49,
    mrp: 149,
    discountPct: 67,
    isPro: true,
    comingSoon: false,
    rating: 0,
    reviewCount: 0,
    likes: 0,
    badge: 'New · Story Reel',
    isDarkSpecial: false,
    gradient: 'linear-gradient(135deg, #3B0734 0%, #BE185D 100%)',
    accent: '#FB7185',
    emoji: '💿',
    bestFor: ['Partner', 'Crush', 'Anniversary', 'Music Lovers'],
    highlights: [
      'Spinning vinyl record with your photo as the center label',
      'Now-playing progress bar with Play, Pause, Prev & Next controls',
      '3 dark vinyl moods (Velvet Plum, Midnight Vinyl & Crimson Rose)',
    ],
    reviews: [],
  },
  {
    slug: 'a-night-full-of-lights',
    templateKey: 'nightoflights',
    title: 'A Night Full of Lights',
    category: 'festive',
    categoryLabel: 'Festive · Diwali',
    tagline:
      'Multi-scene Diwali festival walk-through: light clay diyas, decorate your corner, share mithai, launch phuljhadi & anar, and read a wish.',
    price: 49,
    mrp: 499,
    discountPct: 90,
    isPro: true,
    comingSoon: false,
    rating: 0,
    reviewCount: 0,
    likes: 0,
    badge: 'New · Diwali',
    isDarkSpecial: false,
    gradient: 'linear-gradient(135deg, #131129 0%, #EA580C 100%)',
    accent: '#F59E0B',
    emoji: '🪔',
    bestFor: ['Family', 'Partner', 'Friends', 'Diwali'],
    highlights: [
      'Interactive 3-diya lighting ceremony & festive corner decoration',
      'Mithai platter selector + Phuljhadi & Anar fireworks launcher',
      'Heartfelt Happy Diwali wish card with replay',
    ],
    reviews: [],
  },
  {
    slug: 'dil-se-book-vol-1',
    templateKey: 'dilsebook',
    title: 'Dil Se Book (Vol. 1)',
    category: 'romance',
    categoryLabel: 'Love · Editorial Magazine',
    tagline:
      'A 14-page vintage Indian editorial magazine starring your favourite person — with Love Passport, Train Ticket, Newspaper, Mixtape, 2 AM Chats, Kundli, Love Bill & 26 photo spots.',
    price: 149,
    mrp: 399,
    discountPct: 63,
    isPro: true,
    comingSoon: false,
    rating: 0,
    reviewCount: 0,
    likes: 0,
    badge: 'New · Editorial Zine',
    isDarkSpecial: false,
    gradient: 'linear-gradient(135deg, #7A1424 0%, #E7B94B 100%)',
    accent: '#7A1424',
    emoji: '📖',
    bestFor: ['Partner', 'Anniversary', 'Long Distance', 'Valentine'],
    highlights: [
      'Crimson starburst Vol. 1 cover starring your recipient',
      'Interactive Love Passport, Dil Se Express Ticket & Newspaper Chronicle',
      'Side-A Mixtape, 2 AM Chats, 36/36 Kundli & Love Bill finale',
    ],
    reviews: [],
  },
  {
    slug: '3d-museum',
    templateKey: 'museum3d',
    title: '3D Museum',
    category: 'romance',
    categoryLabel: 'Love · 3D Gallery',
    tagline:
      'Interactive 3D WebGL gallery dedicated to your favourite person — explore 3 themed floors, framed memories, a live dance hall & curator letter.',
    price: 149,
    mrp: 999,
    discountPct: 85,
    isPro: true,
    comingSoon: false,
    rating: 0,
    reviewCount: 0,
    likes: 0,
    badge: '3D Flagship',
    isDarkSpecial: false,
    gradient: 'linear-gradient(135deg, #FFFDF8 0%, #F43F5E 100%)',
    accent: '#9F1239',
    emoji: '🏛️',
    bestFor: ['Partner', 'Anniversary', 'Milestone', 'Valentine'],
    highlights: [
      'Real-time Three.js 3D museum hall with orbit & floor camera views',
      '3 curated exhibition floors (How We Began, Our Trips, Celebrations)',
      'Interactive 3D Dance Hall & Curator’s final dedication letter',
    ],
    reviews: [],
  },
  {
    slug: 'christmas-wonderland-3d',
    templateKey: 'christmas3d',
    title: 'Christmas Wonderland 3D',
    category: 'festive',
    categoryLabel: 'Festive · 3D Wonderland',
    tagline:
      'Walkable 3D snowy village with an aurora sky, glowing Christmas tree, steam express train on rails, cozy cabins, flying Santa sleigh, gallery pavilion, fireworks & letter reveal.',
    price: 99,
    mrp: 699,
    discountPct: 86,
    isPro: true,
    comingSoon: false,
    rating: 0,
    reviewCount: 0,
    likes: 0,
    badge: '3D Festive',
    isDarkSpecial: false,
    gradient: 'linear-gradient(135deg, #091426 0%, #D92B3A 100%)',
    accent: '#DC2626',
    emoji: '🎄',
    bestFor: ['Partner', 'Family', 'Friends', 'Christmas'],
    highlights: [
      'Real-time 3D aurora village with dual-rail express train & Santa sleigh',
      'Walkable couple with joystick, 5 camera views, pavilion & polaroid snapshot',
      'Sky fireworks, 4 winter themes & personal letter with hug-back reply',
    ],
    reviews: [],
  },
  {
    slug: 'new-year-2027-3d',
    templateKey: 'newyear3d',
    title: 'New Year 2027 3D Party',
    category: 'festive',
    categoryLabel: 'Festive · 3D Rooftop Party',
    tagline:
      'Interactive 3D midnight rooftop overlooking a glowing skyline with a giant 2027 marquee, live countdown, champagne tower, floating wish lanterns, fireworks & memory strip.',
    price: 99,
    mrp: 699,
    discountPct: 86,
    isPro: true,
    comingSoon: false,
    rating: 0,
    reviewCount: 0,
    likes: 0,
    badge: 'New · 2027 3D',
    isDarkSpecial: false,
    gradient: 'linear-gradient(135deg, #060918 0%, #F59E0B 100%)',
    accent: '#F59E0B',
    emoji: '🎆',
    bestFor: ['Partner', 'Best Friend', 'Family', 'New Year'],
    highlights: [
      '3D skyline rooftop with glowing 2027 marquee, countdown & fireworks show',
      'Champagne coupe tower with fizz burst + floating wish sky lanterns',
      'Photo booth memory strip, 3 themes, snapshot & cheers-back letter',
    ],
    reviews: [],
  },
  {
    slug: 'dreamy-3d-birthday',
    templateKey: 'dreamybday',
    title: 'Dreamy 3D Birthday',
    category: 'birthday',
    categoryLabel: 'Birthday · 3D Cake & Coupons',
    tagline:
      'Pastel 3D birthday surprise with a 4-digit secret keypad, 3D cake blowing & cutting, wax-sealed envelope, 3D rotating photo ring, capsules, balloons & redeemable coupons.',
    price: 99,
    mrp: 699,
    discountPct: 86,
    isPro: true,
    comingSoon: false,
    rating: 0,
    reviewCount: 0,
    likes: 0,
    badge: '3D Birthday',
    isDarkSpecial: false,
    gradient: 'linear-gradient(135deg, #FFF1F5 0%, #DB2777 100%)',
    accent: '#DB2777',
    emoji: '🎂',
    bestFor: ['Partner', 'Best Friend', 'Sister', 'Birthday'],
    highlights: [
      '4-digit secret keypad lock + wax-sealed envelope with sticky notes',
      '3D pastel birthday cake with candle blowing & interactive slice cutting',
      '3D rotating Polaroid photo ring, capsule dispenser, balloons & coupons',
    ],
    screenshots: [
      {
        src: '/screenshots/dreamy-3d-birthday/01-keypad.png',
        step: '01 · Keypad',
        title: 'Secret 4-Digit Keypad',
        caption: 'Unlock with your custom 4-digit birthday code.',
        label: 'Secret Keypad',
        sub: 'Custom PIN unlock',
      },
      {
        src: '/screenshots/dreamy-3d-birthday/02-cake.png',
        step: '02 · 3D Cake',
        title: 'Blow & Cut 3D Cake',
        caption: 'Blow out all 5 glowing candles and cut a 3D slice.',
        label: '3D Birthday Cake',
        sub: 'Blow + slice in 3D',
      },
      {
        src: '/screenshots/dreamy-3d-birthday/03-photo-ring.png',
        step: '03 · Photo Ring',
        title: '3D Rotating Photo Ring',
        caption: 'Your uploaded Polaroids orbit in 3D with captions.',
        label: '3D Photo Ring',
        sub: 'Up to 6 custom photos',
      },
      {
        src: '/screenshots/dreamy-3d-birthday/04-coupons.png',
        step: '04 · Coupons',
        title: 'Capsules & Gift Coupons',
        caption: 'Grab reason capsules, pop balloons & redeem coupons.',
        label: 'Gift Coupons',
        sub: 'Tap-to-redeem passes',
      },
    ],
    reviews: [],
  },
  {
    slug: '3d-photo-album',
    templateKey: 'album3d',
    title: '3D Photo Album',
    category: 'romance',
    categoryLabel: 'Love · 3D Keepsake Album',
    tagline:
      'Tactile 3D page-turning photo album with pop-up memory spreads, chapter navigation & a closing dedication letter.',
    price: 99,
    mrp: 699,
    discountPct: 86,
    isPro: true,
    comingSoon: false,
    rating: 0,
    reviewCount: 0,
    likes: 0,
    badge: '3D Album',
    isDarkSpecial: false,
    gradient: 'linear-gradient(135deg, #FFFDF8 0%, #8B3A4A 100%)',
    accent: '#9F1239',
    emoji: '📖',
    bestFor: ['Partner', 'Anniversary', 'Long Distance', 'Memories'],
    highlights: [
      'Real-time Three.js 3D page-turning keepsake book',
      'Customizable chapters (How We Began, Our Trips, Celebrations)',
      'Closing dedication letter & 3 luxury binding themes',
    ],
    reviews: [],
  },
  {
    slug: 'my-hero-always',
    templateKey: 'myhero',
    title: 'My Hero, Always',
    category: 'romance',
    categoryLabel: 'Love · 3D Award Show',
    tagline:
      '3D rooftop award show starring your favourite person — featuring a rotating 3D golden trophy, 4 custom medals, chai recharge & drone skywriting.',
    price: 99,
    mrp: 699,
    discountPct: 86,
    isPro: true,
    comingSoon: false,
    rating: 0,
    reviewCount: 0,
    likes: 0,
    badge: '3D Award Show',
    isDarkSpecial: false,
    gradient: 'linear-gradient(135deg, #1E1B4B 0%, #F59E0B 100%)',
    accent: '#F59E0B',
    emoji: '🏆',
    bestFor: ['Boyfriend', 'Husband', 'Papa', 'Partner'],
    highlights: [
      'Real-time Three.js 3D golden trophy stage with orbit controls',
      '4 custom honour medals + interactive Chai Recharge boost',
      'Drone skywriting tribute banner & personal speech card',
    ],
    reviews: [],
  },
];

// Retired from new discovery. Historical cards and orders continue to resolve by slug.
export const PUBLIC_RETIRED_TEMPLATE_KEYS = new Set(['loveflix']);

export function isRetiredPublicTemplate(slug?: string): boolean {
  if (!slug) return false;
  return PUBLIC_RETIRED_TEMPLATE_KEYS.has(slug.trim().toLowerCase());
}

export type CatalogSource = 'live' | 'fallback';

export interface ServerTemplateDto {
  slug: string;
  template_key: TemplateKey;
  title: string;
  category: Exclude<MohitCategory, 'all'>;
  category_label?: string;
  tagline?: string;
  price_inr: number;
  mrp_inr?: number;
  discount_pct?: number;
  rating?: number;
  review_count?: number;
  likes?: number;
  badge?: string | null;
  is_dark_special?: boolean;
  coming_soon?: boolean;
  gradient?: string;
  accent?: string;
  emoji?: string;
  highlights?: string[];
  best_for?: string[];
  is_pro?: boolean;
  is_active?: boolean;
  sort_order?: number;
  package?: unknown;
}

export interface CatalogState {
  products: MohitProduct[];
  loading: boolean;
  source: CatalogSource;
  error: string | null;
  reload: () => void;
}

const VALID_CATEGORIES = new Set<Exclude<MohitCategory, 'all'>>([
  'birthday',
  'proposal',
  'romance',
  'friendship',
  'festive',
  'apology',
]);

function normalizeServerTemplate(dto: ServerTemplateDto): MohitProduct {
  const localMatch = MOHIT_PRODUCTS.find(
    (p) => p.slug === dto.slug || p.templateKey === dto.template_key
  );
  const category = VALID_CATEGORIES.has(dto.category)
    ? dto.category
    : (localMatch?.category ?? 'romance');
  const isDsbVol1 = dto.slug === 'dil-se-book-vol-1';
  const price = isDsbVol1
    ? 149
    : typeof dto.price_inr === 'number'
      ? dto.price_inr
      : (localMatch?.price ?? 49);
  const mrp = isDsbVol1
    ? 399
    : typeof dto.mrp_inr === 'number' && dto.mrp_inr > 0
      ? dto.mrp_inr
      : (localMatch?.mrp ?? Math.max(price, 49));
  const isPro = isDsbVol1 ? true : (typeof dto.is_pro === 'boolean' ? dto.is_pro : price > 0);

  return {
    slug: dto.slug || localMatch?.slug || dto.template_key,
    templateKey: dto.template_key || localMatch?.templateKey || 'love',
    title: dto.title || localMatch?.title || 'SmoochPage Card',
    category,
    categoryLabel: dto.category_label || localMatch?.categoryLabel || 'Keepsake Card',
    tagline: dto.tagline || localMatch?.tagline || '',
    price,
    mrp,
    discountPct: isDsbVol1
      ? 63
      : typeof dto.discount_pct === 'number' && dto.discount_pct > 0
        ? dto.discount_pct
        : mrp > price
          ? Math.round(((mrp - price) / mrp) * 100)
          : 0,
    isPro,
    rating: typeof dto.rating === 'number' && dto.rating > 0 ? dto.rating : 0,
    reviewCount: typeof dto.review_count === 'number' && dto.review_count > 0 ? dto.review_count : 0,
    likes: typeof dto.likes === 'number' && dto.likes > 0 ? dto.likes : 0,
    badge:
      dto.badge !== undefined
        ? (dto.badge ?? undefined)
        : price === 0
          ? 'Free'
          : localMatch?.badge,
    isDarkSpecial:
      typeof dto.is_dark_special === 'boolean' ? dto.is_dark_special : localMatch?.isDarkSpecial,
    comingSoon: typeof dto.coming_soon === 'boolean' ? dto.coming_soon : localMatch?.comingSoon,
    gradient: dto.gradient || localMatch?.gradient || 'linear-gradient(135deg, #FFE4EB 0%, #F9B8C8 100%)',
    accent: dto.accent || localMatch?.accent || '#E04D6D',
    emoji: dto.emoji || localMatch?.emoji || '💌',
    bestFor: Array.isArray(dto.best_for) && dto.best_for.length > 0 ? dto.best_for : (localMatch?.bestFor ?? []),
    highlights:
      Array.isArray(dto.highlights) && dto.highlights.length > 0
        ? dto.highlights
        : (localMatch?.highlights ?? []),
    reviews: [],
    screenshots: localMatch?.screenshots,
    pkg: normalizePackageListing(dto.package),
  };
}

// Preserve the server's order for all other items and never reinsert an inactive item.
export function storefrontOrder(products: MohitProduct[]): MohitProduct[] {
  const visible = products.filter(p => !PUBLIC_RETIRED_TEMPLATE_KEYS.has(p.slug));
  const index = visible.findIndex(p => p.templateKey === 'midnightbday' && !p.comingSoon);
  if (index <= 0) return visible;
  return [visible[index], ...visible.slice(0, index), ...visible.slice(index + 1)];
}

let cachedCatalogProducts: MohitProduct[] = storefrontOrder(MOHIT_PRODUCTS);
let cachedCatalogSource: CatalogSource = 'fallback';
let cachedCatalogError: string | null = null;
let catalogFetchInFlight: Promise<void> | null = null;
const catalogListeners = new Set<() => void>();

function notifyCatalogListeners(): void {
  for (const listener of catalogListeners) {
    listener();
  }
}

export async function refreshCatalog(force = false): Promise<void> {
  if (catalogFetchInFlight && !force) {
    return catalogFetchInFlight;
  }
  catalogFetchInFlight = (async () => {
    try {
      const res = await apiRequest<{ ok?: boolean; templates?: ServerTemplateDto[]; source?: string }>(
        '/api/templates.php',
        { auth: false }
      );
      if (Array.isArray(res.templates) && res.templates.length > 0) {
        cachedCatalogProducts = storefrontOrder(res.templates.map(normalizeServerTemplate));
        cachedCatalogSource = 'live';
        cachedCatalogError = null;
      } else {
        cachedCatalogSource = 'fallback';
        cachedCatalogError = 'Server returned an empty template catalog; showing default catalog.';
      }
    } catch (err) {
      cachedCatalogSource = 'fallback';
      cachedCatalogError =
        err instanceof Error ? err.message : 'Unable to reach live catalog; showing offline fallback.';
    } finally {
      catalogFetchInFlight = null;
      notifyCatalogListeners();
    }
  })();
  return catalogFetchInFlight;
}

export function useCatalog(): CatalogState {
  const [, setTick] = useState(0);
  const [loading, setLoading] = useState<boolean>(cachedCatalogSource === 'fallback');

  useEffect(() => {
    const onUpdate = () => {
      setLoading(false);
      setTick((t) => t + 1);
    };
    catalogListeners.add(onUpdate);

    if (cachedCatalogSource === 'fallback') {
      void refreshCatalog().finally(() => setLoading(false));
    } else {
      setLoading(false);
    }

    return () => {
      catalogListeners.delete(onUpdate);
    };
  }, []);

  return {
    products: cachedCatalogProducts,
    loading,
    source: cachedCatalogSource,
    error: cachedCatalogError,
    reload: () => {
      setLoading(true);
      void refreshCatalog(true).finally(() => setLoading(false));
    },
  };
}

export function getMohitProduct(
  slug?: string,
  products: MohitProduct[] = cachedCatalogProducts
): MohitProduct {
  return products.find((p) => p.slug === slug) ?? products[0] ?? MOHIT_PRODUCTS[0];
}
