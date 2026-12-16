import type { TemplateManifest } from '../types';

export type DreamyBdayTheme = 'blush' | 'lavender' | 'midnight';
export type DreamyBdayMusicTrack = 'birthday-musicbox' | 'soft-piano' | 'silent';

export interface DreamyBdayData {
  recipientName: string;
  senderName: string;
  age: string;
  theme: DreamyBdayTheme;
  letterBody: string;
  wishes: string[];
  coupons: string[];
  musicTrack: DreamyBdayMusicTrack;
}

export const DREAMYBDAY_DEFAULT_DATA: DreamyBdayData = {
  recipientName: 'Aanya',
  senderName: 'Kabir',
  age: '22',
  theme: 'blush',
  letterBody:
    'Happy Birthday! Here is to another year of loud laughs, spontaneous desserts, and making every ordinary day feel like a celebration.',
  wishes: [
    'Your laugh lights up every room.',
    'Always down for late-night fries.',
    'The kindest heart I know.',
  ],
  coupons: [
    '1× Dessert & Coffee Date (My Treat)',
    '1× Movie Night With Zero Vetoes',
    '1× Surprise Weekend Drive',
  ],
  musicTrack: 'birthday-musicbox',
};

export const DREAMYBDAY_THEME_TOKENS: Record<
  DreamyBdayTheme,
  { label: string; bg: string; card: string; cake: string; icing: string; accent: string; ink: string }
> = {
  blush: {
    label: 'Dreamy Blush',
    bg: 'linear-gradient(180deg, #FFF1F5 0%, #FFE4EC 100%)',
    card: '#FFFFFF',
    cake: '#F9A8D4',
    icing: '#FFFDF9',
    accent: '#DB2777',
    ink: '#3B1024',
  },
  lavender: {
    label: 'Lavender Cloud',
    bg: 'linear-gradient(180deg, #F5F3FF 0%, #EDE9FE 100%)',
    card: '#FFFFFF',
    cake: '#C4B5FD',
    icing: '#FAF5FF',
    accent: '#7C3AED',
    ink: '#2E1065',
  },
  midnight: {
    label: 'Starry Velvet',
    bg: 'linear-gradient(180deg, #1E1B4B 0%, #312E81 100%)',
    card: '#252259',
    cake: '#F472B6',
    icing: '#F8FAFC',
    accent: '#EC4899',
    ink: '#F8FAFC',
  },
};

export const DREAMYBDAY_MANIFEST: TemplateManifest = {
  id: 'tpl-dreamybday-003',
  slug: 'dreamy-3d-birthday',
  templateKey: 'dreamybday',
  name: 'Dreamy 3D Birthday',
  description:
    'Interactive 3D birthday surprise with a dreamy keypad intro, 3D candle-blowing cake, rotating memory ring, balloon pop & redeemable birthday coupons.',
  category: 'birthday',
  version: '1.0.0',
  steps: [
    {
      id: 'basics',
      order: 1,
      title: 'Birthday Star & Theme',
      subtitle: 'Personalize recipient, age, sender & palette',
      fields: [
        { key: 'recipientName', label: 'Birthday Star', type: 'text', required: true, maxLength: 40 },
        { key: 'senderName', label: 'From', type: 'text', required: true, maxLength: 40 },
        { key: 'age', label: 'Age / Milestone', type: 'text', required: false, maxLength: 10 },
      ],
    },
    {
      id: 'wishes',
      order: 2,
      title: 'Letter & Gift Coupons',
      subtitle: 'Write the birthday letter and redeemable gift coupons',
      fields: [
        { key: 'letterBody', label: 'Birthday Letter', type: 'textarea', required: true, maxLength: 800 },
      ],
    },
  ],
  scenes: [
    { id: 'keypad', order: 1, title: 'Dreamy Keypad' },
    { id: 'cake', order: 2, title: '3D Cake & Candles' },
    { id: 'letter', order: 3, title: 'Birthday Letter' },
    { id: 'ring', order: 4, title: 'Memory Ring & Balloons' },
    { id: 'coupons', order: 5, title: 'Gift Coupons' },
  ],
  mediaRequirements: {
    maxCustomerPhotos: 0,
    maxFileSizeBytes: 0,
    acceptedMimeTypes: [],
    captionMaxLength: 0,
  },
  systemAssets: [],
};
