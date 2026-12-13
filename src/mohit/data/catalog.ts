import type { TemplateKey } from '../../types/card';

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
  reviews: MohitReview[];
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
    rating: 4.9,
    reviewCount: 410,
    likes: 238,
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
        rating: 5,
        date: '2 days ago',
        text: 'She literally cried happy tears when the constellation unlocked our photo. Worth every rupee!',
      },
      {
        name: 'Kabir M.',
        city: 'Delhi',
        rating: 5,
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
    rating: 4.7,
    reviewCount: 327,
    likes: 194,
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
        rating: 5,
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
    rating: 4.9,
    reviewCount: 289,
    likes: 312,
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
        rating: 5,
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
    rating: 4.9,
    reviewCount: 164,
    likes: 142,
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
        rating: 5,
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
    rating: 4.8,
    reviewCount: 215,
    likes: 178,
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
        rating: 5,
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
    rating: 4.8,
    reviewCount: 192,
    likes: 156,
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
        rating: 5,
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
    rating: 4.9,
    reviewCount: 148,
    likes: 121,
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
        rating: 5,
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
    rating: 4.9,
    reviewCount: 512,
    likes: 405,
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
        rating: 5,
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
    rating: 4.8,
    reviewCount: 230,
    likes: 189,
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
        rating: 5,
        date: '3 days ago',
        text: 'Long distance hits hard, this made my boyfriend smile right away.',
      },
    ],
  },
];

export function getMohitProduct(slug?: string): MohitProduct {
  return MOHIT_PRODUCTS.find((p) => p.slug === slug) ?? MOHIT_PRODUCTS[0];
}
