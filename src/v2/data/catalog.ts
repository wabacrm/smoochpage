import { prices } from '../../special/prices';

export interface OccasionItem {
  id: string;
  slug: string;
  title: string;
  description: string;
  price: number;
  status: 'live' | 'soon';
  href: string;
  makeHref?: string; // Where "Make it yours" goes when it isn't href
  tilt: string;
  tapeTilt: string;
  image: string; // Replace with your own thumbnail in /public/assets/
  accent: string;
  bg: string;
  badgeText?: string;
}

export interface StepItem {
  number: number;
  step: number;
  title: string;
  description: string;
  desc: string;
  image: string; // Replace with your own phone preview screenshot in /public/assets/
}

export interface TestimonialItem {
  id: string;
  quote: string;
  source: string;
  image: string; // Replace with your own chat screenshot in /public/assets/
  tall?: boolean;
}

export interface FaqChatItem {
  id: string;
  question: string;
  answer: string;
}

export interface RelationshipOption {
  id: 'friend' | 'partner' | 'crush' | 'sibling' | 'parent' | 'other';
  label: string;
  tagline: string;
  signOff: string;
  hoopTitle: string;
  emoji: string;
  accent: string;
}

export interface CakeTheme {
  id: 'chocolate' | 'strawberry' | 'vanilla';
  label: string;
  subtitle: string;
  body: string;
  top: string;
  drip: string;
  plate: string;
  accent: string;
}

// ============================================================
// DROP-IN ASSET SLOTS (replace any file in /public/assets/)
// ============================================================
export const ASSET_SLOTS = {
  logo: '/assets/om/logo-v1.png',
  heroPhone: '/assets/om/om-hp-h-phone-v1.webp',
  heroPals: '/assets/om/om-hp-h-pals-v1.webp',
  step1Phone: '/assets/om/om-hp-s-step1-v1.webp',
  step2Phone: '/assets/om/om-hp-s-preview-v1.webp',
  step3Phone: '/assets/om/om-hp-h-phone-v1.webp',
  birthdayStickerGif: '/assets/om/cat-flower-sticker.gif',
  birthdayVideo: '/assets/om/Bday-Wish.mp4',
};

// ============================================================
// HOMEPAGE OCCASIONS, in the order they are shown
// ============================================================
export const OCCASIONS: OccasionItem[] = [
  {
    id: 'maanjao',
    slug: 'maanjao',
    title: 'Maan Jao · Sorry in 3D',
    description: 'Say sorry on a moonlit rooftop: kaan pakdo, dance, chai and a letter.',
    price: prices['maan-jao-rooftop'],
    status: 'live',
    href: '/special/sorry',
    makeHref: '/special/create/sorry',
    tilt: '-1.9deg',
    tapeTilt: '3deg',
    image: '/assets/gift-scenes/home/maan-jao-card.webp',
    accent: '#8F1F5A',
    bg: '#33205C',
  },
  {
    id: 'birthday',
    slug: 'birthday',
    title: 'Birthday',
    description: 'A bow to pull, a cake, balloons and your letter.',
    price: 149,
    status: 'live',
    href: '/templates/midnight-birthday-bash',
    tilt: '1.6deg',
    tapeTilt: '-4deg',
    image: '/assets/om/om-hp-g-birthday-v2.webp',
    accent: '#C2405C',
    bg: '#FFEBF1',
  },
  {
    id: 'girlfriend',
    slug: 'girlfriend',
    title: 'Girlfriend',
    description: 'Ten rooms of the two of you, opened one at a time.',
    price: 149,
    status: 'live',
    href: '/templates/for-my-princess',
    tilt: '1.8deg',
    tapeTilt: '3deg',
    image: '/assets/om/om-hp-g-girlfriend-v2.webp',
    accent: '#8E2F43',
    bg: '#FCE4EC',
  },
  {
    id: 'friendship',
    slug: 'friendship',
    title: 'Best friend',
    description: 'A museum of your friendship. Knock three times.',
    price: 149,
    status: 'live',
    href: '/templates/bestie-world-friendship',
    tilt: '-1.4deg',
    tapeTilt: '-2deg',
    image: '/assets/om/om-hp-g-friendship-v2.webp',
    accent: '#3949AB',
    bg: '#EEF0FF',
  },
  {
    id: 'anniversary',
    slug: 'anniversary',
    title: 'Anniversary',
    description: 'Your years together, as a timeline in gold.',
    price: 149,
    status: 'live',
    href: '/templates/3d-photo-album',
    tilt: '2.3deg',
    tapeTilt: '4deg',
    image: '/assets/om/om-hp-g-anniversary-v2.webp',
    accent: '#B78103',
    bg: '#FFF8E1',
  },
  {
    id: 'surprise',
    slug: 'surprise',
    title: 'Proposal',
    description: 'Music, your photos and a question with a Yes button.',
    price: 149,
    status: 'live',
    href: '/templates/sweet-proposal',
    tilt: '1.6deg',
    tapeTilt: '-3deg',
    image: '/assets/om/om-hp-g-surprise-v2.webp',
    accent: '#C2405C',
    bg: '#FFF0F5',
  },
  {
    id: 'apology',
    slug: 'apology',
    title: 'Apology',
    description: 'Sorry, in your words, with one question at the end.',
    price: 149,
    status: 'live',
    href: '/templates/seal-todo-sorry',
    tilt: '-2deg',
    tapeTilt: '3deg',
    image: '/assets/om/om-hp-g-apology-v2.webp',
    accent: '#6D4C41',
    bg: '#F7F1EE',
  },
  {
    id: 'puzzle',
    slug: 'puzzle',
    title: 'Photo puzzle',
    description: 'Your photo, scrambled. They solve it to read your note.',
    price: 149,
    status: 'live',
    href: '/templates/photo-puzzle',
    tilt: '1.4deg',
    tapeTilt: '-2deg',
    image: '/assets/om/om-hp-g-puzzle-v2.webp',
    accent: '#00897B',
    bg: '#E6F7F5',
  },
  {
    id: 'newyear',
    slug: 'newyear',
    title: 'New Year 2027',
    description: '25 stops: disco smash, Wrapped, sparkler Polaroid & fireworks.',
    price: 99,
    status: 'live',
    href: '/new-year-2027',
    tilt: '-1.9deg',
    tapeTilt: '3deg',
    image: '/assets/tpl-christmas-3d.jpg',
    accent: '#6B21A8',
    bg: '#2B144D',
  },
];

// ============================================================
// 3 HOW IT WORKS STEPS
// ============================================================
export const HOW_IT_WORKS_STEPS: StepItem[] = [
  {
    number: 1,
    step: 1,
    title: 'Fill it in',
    description: 'Their name, a few photos and a letter.',
    desc: 'Their name, a few photos and a letter.',
    image: '/assets/om/om-hp-s-step1-v1.webp',
  },
  {
    number: 2,
    step: 2,
    title: 'Watch it free, then pay ₹149',
    description: 'Walk through the whole gift first. Pay by UPI only if you like it.',
    desc: 'Walk through the whole gift first. Pay by UPI only if you like it.',
    image: '/assets/om/om-hp-s-preview-v1.webp',
  },
  {
    number: 3,
    step: 3,
    title: 'Send the link',
    description: 'On WhatsApp or anywhere. It stays live for 90 days.',
    desc: 'On WhatsApp or anywhere. It stays live for 90 days.',
    image: '/assets/om/om-hp-h-phone-v1.webp',
  },
];

// ============================================================
// 6 TESTIMONIAL CARDS
// ============================================================
export const TESTIMONIALS: TestimonialItem[] = [
  {
    id: 't1',
    quote: '“I was very amazed by this precious gift and now I am waiting for my hubby’s reaction”',
    source: 'WhatsApp, a birthday gift',
    image: '/assets/om/om-hp-t-c2-v1.webp',
    tall: true,
  },
  {
    id: 't2',
    quote: '“He really liked it, especially the letter part”',
    source: 'Instagram DM, 22 July',
    image: '/assets/om/om-hp-t-ct4-v1.webp',
  },
  {
    id: 't3',
    quote: '“Customer care — I didn’t expect they would help this fast!”',
    source: 'WhatsApp, support chat',
    image: '/assets/om/om-hp-t-c5-v1.webp',
    tall: true,
  },
  {
    id: 't4',
    quote: '“She really liked the surprise. Didn’t tell her anything before sending it”',
    source: 'Instagram DM, 16 June',
    image: '/assets/om/om-hp-t-ct5-v1.webp',
  },
  {
    id: 't5',
    quote: '“Thank you very much for making her day. She is feeling so special”',
    source: 'Instagram DM',
    image: '/assets/om/om-hp-t-ct2-v1.webp',
  },
  {
    id: 't6',
    quote: '“Thank you for this wonderful website”',
    source: 'WhatsApp, a birthday gift',
    image: '/assets/om/om-hp-t-c6-v1.webp',
    tall: true,
  },
];

// ============================================================
// 8 INTERACTIVE FAQ CHAT ITEMS
// ============================================================
export const FAQ_CHATS: FaqChatItem[] = [
  {
    id: 'paid-no-link',
    question: "Money left my account but I didn't get a link",
    answer:
      "Don't pay again. Open the same gift page in the same browser and it finishes the job. If it doesn't, message us the UPI reference and we will send your link by hand.",
  },
  {
    id: 'how-long-link',
    question: 'How long until I get my link?',
    answer:
      'Right away. It appears on the same screen once your UPI payment goes through. You can make it at 11:58 pm and send it at midnight.',
  },
  {
    id: 'how-to-send',
    question: 'How do I send it to them?',
    answer:
      "It is a normal link. Send it on WhatsApp, Instagram or anywhere. It opens in their phone's browser with no app and no sign-up.",
  },
  {
    id: 'how-long-live',
    question: 'How long does it stay live?',
    answer: '90 days. They can open it as many times as they like.',
  },
  {
    id: 'cost',
    question: 'What does it cost?',
    answer: '₹149 per gift, paid once by UPI. No subscription and no account.',
  },
  {
    id: 'midnight',
    question: 'Can it open at exactly midnight?',
    answer:
      'It opens the moment they tap the link, so send it at midnight. Make it and pay earlier in the day, and keep the link ready on your phone.',
  },
  {
    id: 'privacy',
    question: 'Who else can see our photos?',
    answer:
      'Only people who have the link. There is no public gallery, and we never post your gift anywhere.',
  },
  {
    id: 'paid-twice',
    question: 'I paid twice by mistake. What now?',
    answer:
      'Message us both UPI references within 48 hours of paying. We refund the extra payment, and it reaches you in 5 to 7 working days.',
  },
];

// ============================================================
// BIRTHDAY BUILDER WIZARD OPTIONS
// ============================================================
export const RELATIONSHIP_OPTIONS: RelationshipOption[] = [
  {
    id: 'friend',
    label: 'Best friend',
    tagline: 'Fun, teasing and full of inside jokes.',
    signOff: 'Your best friend,',
    hoopTitle: 'Best friends, by hand',
    emoji: '🫶',
    accent: '#3949AB',
  },
  {
    id: 'partner',
    label: 'Partner',
    tagline: 'Full romance: hearts, roses, all of it.',
    signOff: 'Yours always,',
    hoopTitle: 'Us, stitched in red',
    emoji: '💖',
    accent: '#E91E63',
  },
  {
    id: 'crush',
    label: 'Crush',
    tagline: 'Sweet and a little shy. Nothing too much.',
    signOff: 'From someone smiling,',
    hoopTitle: 'A little crush, by hand',
    emoji: '🌷',
    accent: '#EC407A',
  },
  {
    id: 'sibling',
    label: 'Brother / sister',
    tagline: 'Teasing, with lots of home in it.',
    signOff: 'Your favourite sibling,',
    hoopTitle: 'Family, stitched with love',
    emoji: '🏡',
    accent: '#F59E0B',
  },
  {
    id: 'parent',
    label: 'Mum / dad',
    tagline: 'Warm, thankful and respectful.',
    signOff: 'With all my gratitude,',
    hoopTitle: 'Thank you, by hand',
    emoji: '🌼',
    accent: '#10B981',
  },
  {
    id: 'other',
    label: 'Someone else',
    tagline: 'Kind words that suit anyone.',
    signOff: 'Warmly,',
    hoopTitle: 'Made for you, by hand',
    emoji: '✨',
    accent: '#7C3AED',
  },
];

export const CAKE_THEMES: CakeTheme[] = [
  {
    id: 'chocolate',
    label: 'Midnight Chocolate',
    subtitle: 'Rich, dark & dreamy',
    body: '#4E2A1E',
    top: '#6B3B2A',
    drip: '#2E160E',
    plate: '#F5EDE8',
    accent: '#FFD93D',
  },
  {
    id: 'strawberry',
    label: 'Strawberry Blush',
    subtitle: 'Soft, sweet & rosy',
    body: '#F8BBD0',
    top: '#FCE4EC',
    drip: '#E91E63',
    plate: '#FFF5F7',
    accent: '#FF80AB',
  },
  {
    id: 'vanilla',
    label: 'Vanilla Gold',
    subtitle: 'Classic, warm & glowing',
    body: '#F5E1B8',
    top: '#FFF8E1',
    drip: '#E2A93B',
    plate: '#FFFDF7',
    accent: '#FFD93D',
  },
];

export const BALLOON_SPARKS = [
  'You laugh before your own joke ends',
  'You pick up, even at 2 in the night',
  'You remember the small things nobody else notices',
  'You turn boring errands into proper memories',
  'You always make everyone feel safe around you',
  'You bring the best energy into every room',
];

export const LETTER_SPARKS = [
  {
    label: 'Warm & playful',
    body: (name: string) =>
      `Happy birthday, ${name}!\n\nI honestly don’t know how you keep making every ordinary week feel lighter just by being around. Thank you for the late-night talks, the ridiculous jokes, and always being my first call when something happens.\n\nHere’s to another year of chaos, good food, and memories we’ll laugh about forever.`,
  },
  {
    label: 'Short & heartfelt',
    body: (name: string) =>
      `Dearest ${name},\n\nI wanted to give you something you could keep and open whenever you need a smile. You mean more to me than words in a normal text could ever say.\n\nI hope this year brings you calm mornings, big laughs, and everything you’ve been quietly wishing for.`,
  },
];

// ============================================================
// COMPATIBILITY EXPORTS (keeps secondary pages building cleanly)
// ============================================================
export interface TemplateItem {
  id: string;
  slug: string;
  title: string;
  tagline: string;
  category: string;
  description: string;
  price: number;
  plusPrice: number;
  rating: string;
  reviews: number;
  badge?: string;
  badgeText?: string;
  accentFrom: string;
  accentTo: string;
  sections: string[];
  image: string;
  highlights: string[];
  themeColor: string;
  is3D?: boolean;
}

export const ANNOUNCEMENTS = [
  'Seven interactive gifts ready today · ₹149 paid once by UPI',
  'Watch the full free preview before you pay a single rupee',
  'Opens in any phone browser · Stays live for 90 days',
];

export const HERO_RECIPIENTS = ['for her', 'for him', 'for a best friend', 'for your sister', 'for your partner'];

export const TEMPLATES: TemplateItem[] = OCCASIONS.map((o) => ({
  id: o.id,
  slug: o.slug,
  title: o.title,
  tagline: o.description,
  category: o.slug === 'birthday' ? 'Birthday' : o.slug === 'friendship' ? 'Friendship' : 'Love',
  description: o.description,
  price: o.price,
  plusPrice: 149,
  rating: '4.9',
  reviews: 420,
  badge: o.status === 'soon' ? 'Soon' : 'Popular',
  badgeText: o.status === 'soon' ? 'Soon' : undefined,
  accentFrom: o.bg,
  accentTo: '#FFFFFF',
  sections: ['PIN lock arrival', 'Interactive cake & balloons', 'Handwritten letter', 'Fireworks finale'],
  image: o.image,
  highlights: ['Live preview before you pay', 'Private link for 90 days', 'Works on any phone browser'],
  themeColor: o.accent,
}));

export const CATEGORY_CARDS = [
  { name: 'Birthday', count: 1, image: '/assets/tpl-birthday-wish-2.jpg', from: '#FFEBF1', to: '#FFF5F7' },
  { name: 'Love', count: 4, image: '/assets/tpl-happy-anniversary.jpg', from: '#FCE4EC', to: '#FFF0F5' },
  { name: 'Friendship', count: 1, image: '/assets/mascot-book.jpg', from: '#EEF0FF', to: '#FFF9FB' },
];

export const REVIEWS = TESTIMONIALS.map((t, i) => ({
  id: t.id,
  name: `Customer ${i + 1}`,
  occasion: t.source,
  city: 'India',
  rating: 5,
  text: t.quote,
  quote: t.quote.replace(/[“”]/g, ''),
}));

export const ECOSYSTEM_APPS = [
  { name: 'Birthday', desc: 'Bow, cake, balloons & letter', badge: '₹149', href: '/birthday', color: '#FFEBF1' },
  { name: 'Girlfriend', desc: 'Ten rooms opened one by one', badge: '₹149', href: '/girlfriend', color: '#FCE4EC' },
  { name: 'Best friend', desc: 'A museum of your friendship', badge: '₹149', href: '/friendship', color: '#EEF0FF' },
  { name: 'Anniversary', desc: 'Your years in gold', badge: '₹149', href: '/anniversary', color: '#FFF8E1' },
];

export const JUST_ADDED = [
  { title: 'Birthday Gift', desc: '14-scene interactive preview with bow, cake & balloons.', href: '/birthday' },
  { title: 'Photo Puzzle', desc: 'Scramble a photo they solve to read your note.', href: '/puzzle' },
  { title: 'Proposal Page', desc: 'Music, photos and a Yes button.', href: '/surprise' },
];

export const PLUS_BENEFITS = [
  { title: 'Free preview first', desc: 'Build the entire gift and watch every scene before you pay.' },
  { title: 'Paid once by UPI', desc: '₹149 per gift. No subscription and no account required.' },
  { title: 'Stays live 90 days', desc: 'Open it as many times as you like on any phone browser.' },
];

export const FAQS = FAQ_CHATS.map((f) => ({ q: f.question, a: f.answer }));

export const TUTORIAL_VIDEOS = [
  { title: 'Fill in your gift', duration: '20 sec', lang: 'English', thumb: '/assets/tpl-birthday-wish-2.jpg' },
  { title: 'Preview for free', duration: '30 sec', lang: 'English', thumb: '/assets/tpl-happy-anniversary.jpg' },
];
