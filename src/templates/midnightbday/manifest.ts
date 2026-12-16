import type { TemplateManifest } from '../types';

export type MidnightBdayTheme = 'midnight' | 'rose' | 'noir' | 'cream';

export interface MidnightBdayMemory {
  id: string;
  caption: string;
  photoUrl: string;
}

export interface MidnightBdayData {
  [key: string]: unknown;
  recipientName: string;
  senderName: string;
  age: string;
  theme: MidnightBdayTheme;
  alarmSubtitle: string;
  wishes: string[];
  cakeWishPrompt: string;
  letterTitle: string;
  letterBody: string;
  memories: MidnightBdayMemory[];
  prizes: string[];
  finaleNote: string;
  passcode: string;
  musicTrack: 'midnight-chime' | 'party-sparkle' | 'silent';
}

export const MIDNIGHTBDAY_THEMES: Record<
  MidnightBdayTheme,
  { label: string; bg: string; isDark: boolean; accent: string }
> = {
  midnight: { label: 'Midnight Sky', bg: '#1E164B', isDark: true, accent: '#F43F5E' },
  rose: { label: 'Starry Rose', bg: '#2C112B', isDark: true, accent: '#FB7185' },
  noir: { label: 'Velvet Noir', bg: '#11131C', isDark: true, accent: '#F59E0B' },
  cream: { label: 'Champagne', bg: '#FFFDF8', isDark: false, accent: '#E11D48' },
};

const DEFAULT_MEMORY_SVG_1 =
  'data:image/svg+xml;utf8,' +
  encodeURIComponent(
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 400"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#312E81"/><stop offset="100%" stop-color="#F43F5E"/></linearGradient></defs><rect width="400" height="400" fill="url(#g)"/><circle cx="200" cy="170" r="64" fill="#FDE68A" opacity="0.9"/><path d="M90 310 Q200 230 310 310 Z" fill="#1E1B4B" opacity="0.55"/></svg>'
  );

const DEFAULT_MEMORY_SVG_2 =
  'data:image/svg+xml;utf8,' +
  encodeURIComponent(
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 400"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#0F172A"/><stop offset="100%" stop-color="#0EA5E9"/></linearGradient></defs><rect width="400" height="400" fill="url(#g)"/><circle cx="290" cy="110" r="46" fill="#FEF08A"/><rect x="40" y="260" width="320" height="100" rx="18" fill="#38BDF8" opacity="0.35"/></svg>'
  );

const DEFAULT_MEMORY_SVG_3 =
  'data:image/svg+xml;utf8,' +
  encodeURIComponent(
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 400"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#4C1D95"/><stop offset="100%" stop-color="#EC4899"/></linearGradient></defs><rect width="400" height="400" fill="url(#g)"/><text x="200" y="218" text-anchor="middle" font-size="96">✨</text></svg>'
  );

export const MIDNIGHTBDAY_DEFAULT_DATA: MidnightBdayData = {
  recipientName: 'Riya',
  senderName: 'Aarav',
  age: '22',
  theme: 'midnight',
  alarmSubtitle: "Don't fall asleep yet... just 3 seconds to go!",
  wishes: [
    'May every 11:11 wish you make come true twice over.',
    'More spontaneous late-night drives and zero Monday blues.',
    'Endless laughter, good coffee, and mornings you never have to rush.',
    'May this year bring the boldest adventures and softest landings.',
    'Always surrounded by people who celebrate your light.',
    'Keep shining brighter than midnight fireworks!',
  ],
  cakeWishPrompt: 'Close your eyes, tap the candles, and make your biggest birthday wish.',
  letterTitle: 'A midnight note for you',
  letterBody:
    'I wanted to be the very first person to celebrate you the second the clock struck twelve.\n\nThank you for making every ordinary day feel like a celebration. Here is to your brightest, happiest chapter yet!',
  memories: [
    { id: 'mem_1', caption: 'Our first coffee', photoUrl: DEFAULT_MEMORY_SVG_1 },
    { id: 'mem_2', caption: 'That evening at the beach', photoUrl: DEFAULT_MEMORY_SVG_2 },
    { id: 'mem_3', caption: 'Long late-night talks', photoUrl: DEFAULT_MEMORY_SVG_3 },
  ],
  prizes: [
    'Dinner on me',
    'Midnight ice cream',
    'Movie marathon',
    'No-chores pass',
    'Surprise gift box',
    '24h Yes-day',
  ],
  finaleNote: 'Happy Birthday! Tap anywhere in the sky to light up your midnight fireworks.',
  passcode: '',
  musicTrack: 'midnight-chime',
};

export function validateMidnightBdayStep(step: number, data: MidnightBdayData): string | null {
  if (step === 1) {
    if (!data.recipientName.trim()) return 'Please enter the recipient name.';
    if (!data.senderName.trim()) return 'Please enter your name.';
  }
  if (step === 2) {
    if (data.wishes.filter((w) => w.trim()).length < 3) {
      return 'Please add at least 3 balloon wishes.';
    }
    if (data.letterBody.trim().length < 5) {
      return 'Please write a short birthday letter (at least 5 characters).';
    }
  }
  if (step === 3) {
    if (data.prizes.filter((p) => p.trim()).length < 4) {
      return 'Please add at least 4 birthday wheel prizes.';
    }
  }
  return null;
}

export const MIDNIGHTBDAY_MANIFEST: TemplateManifest = {
  id: 'midnight-birthday-bash-v1',
  slug: 'midnight-birthday-bash',
  templateKey: 'midnightbday',
  name: 'Midnight Birthday Bash',
  description:
    '11:59:57 midnight alarm clock, popping wish balloons, interactive candle cake, Polaroid memories, prize wheel, and tap-the-sky fireworks.',
  category: 'birthday',
  version: '1.0.0',
  steps: [
    {
      id: 'names-theme',
      order: 1,
      title: 'Names & Midnight Sky',
      subtitle: 'Recipient, age & sky mood',
      fields: [
        { key: 'recipientName', label: 'To', type: 'text', required: true, maxLength: 40 },
        { key: 'senderName', label: 'From', type: 'text', required: true, maxLength: 40 },
        { key: 'age', label: 'Age', type: 'text', required: false, maxLength: 6 },
      ],
    },
    {
      id: 'wishes-letter',
      order: 2,
      title: 'Balloons & Birthday Note',
      subtitle: 'Pop-to-reveal wishes & letter',
      fields: [
        { key: 'letterTitle', label: 'Letter title', type: 'text', required: false, maxLength: 80 },
        { key: 'letterBody', label: 'Birthday letter', type: 'textarea', required: true, maxLength: 1000 },
      ],
    },
    {
      id: 'memories-wheel',
      order: 3,
      title: 'Memories & Prize Wheel',
      subtitle: '3 Polaroids, 6 prizes & PIN',
      fields: [
        { key: 'finaleNote', label: 'Fireworks message', type: 'text', required: false, maxLength: 240 },
      ],
    },
  ],
  scenes: [
    { id: 'alarm', order: 1, title: 'Midnight Alarm Clock' },
    { id: 'balloons', order: 2, title: 'Popping Wish Balloons' },
    { id: 'cake', order: 3, title: 'Interactive Candle Cake' },
    { id: 'memories', order: 4, title: 'Polaroid Memories & Letter' },
    { id: 'wheel', order: 5, title: 'Birthday Prize Wheel' },
    { id: 'finale', order: 6, title: 'Tap-the-Sky Fireworks' },
  ],
  mediaRequirements: {
    maxCustomerPhotos: 3,
    maxFileSizeBytes: 5 * 1024 * 1024,
    acceptedMimeTypes: ['image/jpeg', 'image/png', 'image/webp'],
    captionMaxLength: 60,
  },
  systemAssets: [],
};
