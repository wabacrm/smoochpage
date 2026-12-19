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
  musicTrack: 'blue' | 'midnight-chime' | 'party-sparkle' | 'silent';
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

// Original sample postcards use the same data-URL format as existing saved cards.
function postcard(sky:string, horizon:string, scene:string) {
  return 'data:image/svg+xml;utf8,' + encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 400">
    <defs><linearGradient id="sky" x2="0" y2="1"><stop stop-color="${sky}"/><stop offset="1" stop-color="${horizon}"/></linearGradient></defs>
    <rect width="400" height="400" fill="url(#sky)"/>
    <path d="M50 84h16m-8-8v16M315 95h22m-11-11v22M258 42h10m-5-5v10M97 168h10m-5-5v10" stroke="#fff1c8" stroke-width="3" stroke-linecap="round"/>
    ${scene}</svg>`);
}
const DEFAULT_MEMORY_SVG_1 = postcard('#ac4161','#ffb789',`
  <path fill="#793850" d="M0 265H400V400H0Z"/>
  <path id="steam" d="M110 173q-12-22 3-40t-2-35" stroke="#ffe5ca" opacity=".75" fill="none" stroke-width="6" stroke-linecap="round"/>
  <use href="#steam" x="173" y="26"/>
  <g id="mug"><ellipse cx="116" cy="302" rx="91" ry="18" fill="#502038"/>
  <circle cx="48" cy="243" r="28" fill="none" stroke="#ffe1ab" stroke-width="15"/>
  <path d="M48 203H184Q184 304 116 304T48 203" fill="#ffe1ab"/>
  <ellipse cx="116" cy="203" rx="68" ry="21" fill="#fff6e0"/>
  <ellipse cx="116" cy="205" rx="58" ry="15" fill="#9e5239"/>
  <path d="M116 265C63 226 114 222 116 240C124 221 166 232 116 265" fill="#d94065"/></g>
  <use href="#mug" transform="translate(400 26) scale(-1 1)"/>`);
const DEFAULT_MEMORY_SVG_2 = postcard('#77436f','#ffac77',`
  <circle cx="200" cy="215" r="77" fill="#ffe2a3"/>
  <path fill="#614477" d="M0 228Q80 211 200 228T400 223V400H0Z"/>
  <path d="M130 242h127m-103 14h66m-25 15h35m-62 15h61m-43 14h29" stroke="#ffc686" stroke-width="7" stroke-linecap="round"/>
  <path d="M0 301Q70 276 157 340T400 328V400H0Z" fill="#39294e"/>
  <path d="M81 109q18-4 23 9q9-15 26-10M223 81q15-3 21 8q7-14 22-8" fill="none" stroke="#39294e" stroke-width="6"/>`);
const DEFAULT_MEMORY_SVG_3 = postcard('#271f55','#a46587',`
  <path d="M273 57A64 64 0 1 0 322 147Q244 157 273 57" fill="#ffe2a3"/>
  <path d="M0 253H52V200H134V300H174V260H224V318H278V236H375V275H400V400H0Z" fill="#271e47"/>
  <path d="M79 223v17m26-17v17m-26 24v17m121 4v17m105-43v17m27 19v17m-27 13v17M24 277v17" stroke="#ffcc87" stroke-width="14"/>
  <path d="M0 42Q115 135 203 101" fill="none" stroke="#ffe6bc" stroke-width="3"/>
  <g fill="#ffe6bc"><circle cx="40" cy="70" r="8"/><circle cx="83" cy="92" r="8"/><circle cx="130" cy="106" r="8"/><circle cx="180" cy="108" r="8"/></g>`);

export const MIDNIGHTBDAY_DEFAULT_DATA: MidnightBdayData = {
  recipientName: 'Riya',
  senderName: 'Aarav',
  age: '22',
  theme: 'midnight',
  alarmSubtitle: "A little magic for your midnight.",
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
  musicTrack: 'blue',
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
    'A winged heart, blooming birthday tree, popping wish balloons, interactive candle cake, Polaroid memories, prize wheel, and tap-the-sky fireworks.',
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
    { id: 'bow', order: 1, title: 'Birthday Bow' },
    { id: 'flash', order: 2, title: 'Midnight Reveal' },
    { id: 'tree', order: 3, title: 'Blooming Heart Tree' },
    { id: 'cake', order: 4, title: 'Interactive Candle Cake' },
    { id: 'balloons', order: 5, title: 'Popping Wish Balloons' },
    { id: 'memories', order: 6, title: 'Polaroid Memories' },
    { id: 'letter', order: 7, title: 'Birthday Letter' },
    { id: 'wheel', order: 8, title: 'Birthday Prize Wheel' },
    { id: 'party', order: 9, title: 'Kitten Party' },
    { id: 'finale', order: 10, title: 'Tap-the-Sky Fireworks' },
  ],
  mediaRequirements: {
    maxCustomerPhotos: 3,
    maxFileSizeBytes: 5 * 1024 * 1024,
    acceptedMimeTypes: ['image/jpeg', 'image/png', 'image/webp'],
    captionMaxLength: 60,
  },
  systemAssets: [],
};
