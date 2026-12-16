import type { TemplateManifest } from '../types';

export type DreamyBdayTheme = 'blush' | 'lavender' | 'midnight';
export type DreamyBdayMusicTrack = 'birthday-musicbox' | 'soft-piano' | 'silent';

export interface DreamyBdayPhoto {
  id: string;
  url: string;
  caption: string;
}

export interface DreamyBdayData {
  recipientName: string;
  senderName: string;
  age: string;
  theme: DreamyBdayTheme;
  heroCaption: string;
  unlockPin: string;
  stickyNote1: string;
  stickyNote2: string;
  letterBody: string;
  photos: DreamyBdayPhoto[];
  capsules: string[];
  wishes: string[];
  coupons: string[];
  musicTrack: DreamyBdayMusicTrack;
}

export const DREAMYBDAY_DEFAULT_DATA: DreamyBdayData = {
  recipientName: 'Anvi',
  senderName: 'Anubhav',
  age: '24',
  theme: 'blush',
  heroCaption: 'my favourite person',
  unlockPin: '1402',
  stickyNote1: "you're glowing.",
  stickyNote2: 'make a wish.',
  letterBody:
    'Another trip around the sun — and somehow you still make it look effortless. I hope this year brings loud laughs, quiet wins, and cake that tastes like childhood.',
  photos: [
    { id: 'p1', url: '', caption: 'Golden hour coffee run' },
    { id: 'p2', url: '', caption: 'That chaotic late-night drive' },
    { id: 'p3', url: '', caption: 'Still my favourite smile' },
    { id: 'p4', url: '', caption: 'More adventures ahead ✨' },
  ],
  capsules: [
    'Your laugh fixes every bad day instantly.',
    'You remember the smallest details about people you love.',
    'Every plan with you turns into my favourite story.',
  ],
  wishes: [
    'One year older, ten times brighter.',
    'Always down for late-night fries.',
    'The kindest heart in every room.',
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
  {
    label: string;
    bg: string;
    card: string;
    cake: string;
    icing: string;
    accent: string;
    soft: string;
    ink: string;
  }
> = {
  blush: {
    label: 'Dreamy Blush',
    bg: 'linear-gradient(180deg, #FFF1F5 0%, #FFE4EC 55%, #FDE8F2 100%)',
    card: '#FFFFFF',
    cake: '#F9A8D4',
    icing: '#FFFDF9',
    accent: '#DB2777',
    soft: '#FDF2F8',
    ink: '#3B1024',
  },
  lavender: {
    label: 'Lavender Cloud',
    bg: 'linear-gradient(180deg, #F5F3FF 0%, #EDE9FE 60%, #E0E7FF 100%)',
    card: '#FFFFFF',
    cake: '#C4B5FD',
    icing: '#FAF5FF',
    accent: '#7C3AED',
    soft: '#F5F3FF',
    ink: '#2E1065',
  },
  midnight: {
    label: 'Starry Velvet',
    bg: 'linear-gradient(180deg, #1E1B4B 0%, #312E81 100%)',
    card: '#252259',
    cake: '#F472B6',
    icing: '#F8FAFC',
    accent: '#EC4899',
    soft: '#312E81',
    ink: '#F8FAFC',
  },
};

export const DREAMYBDAY_MANIFEST: TemplateManifest = {
  id: 'tpl-dreamybday-003',
  slug: 'dreamy-3d-birthday',
  templateKey: 'dreamybday',
  name: 'Dreamy 3D Birthday',
  description:
    'Pastel 3D birthday surprise with a 4-digit secret keypad, 3D cake blowing & cutting, wax-sealed envelope letter, 3D rotating photo ring, capsule machine, balloons & redeemable coupons.',
  category: 'birthday',
  version: '2.0.0',
  steps: [
    {
      id: 'basics',
      order: 1,
      title: 'Birthday Star & Secret Code',
      subtitle: 'Personalize recipient, age, caption & 4-digit keypad code',
      fields: [
        { key: 'recipientName', label: 'Birthday Star', type: 'text', required: true, maxLength: 40 },
        { key: 'senderName', label: 'From', type: 'text', required: true, maxLength: 40 },
        { key: 'age', label: 'Age / Milestone', type: 'text', required: false, maxLength: 10 },
        { key: 'unlockPin', label: '4-Digit Keypad Code', type: 'text', required: false, maxLength: 6 },
      ],
    },
    {
      id: 'wishes',
      order: 2,
      title: 'Letter, Sticky Notes & Photos',
      subtitle: 'Write the letter, sticky notes & add up to 6 Polaroid photos',
      fields: [
        { key: 'letterBody', label: 'Birthday Letter', type: 'textarea', required: true, maxLength: 800 },
      ],
    },
  ],
  scenes: [
    { id: 'keypad', order: 1, title: '3D Secret Keypad' },
    { id: 'cake', order: 2, title: '3D Cake Blow & Cut' },
    { id: 'letter', order: 3, title: 'Envelope & Sticky Notes' },
    { id: 'ring', order: 4, title: '3D Rotating Photo Ring' },
    { id: 'balloons', order: 5, title: 'Capsules & Balloons' },
    { id: 'coupons', order: 6, title: 'Redeemable Coupons' },
  ],
  mediaRequirements: {
    maxCustomerPhotos: 6,
    maxFileSizeBytes: 5 * 1024 * 1024,
    acceptedMimeTypes: ['image/jpeg', 'image/png', 'image/webp'],
    captionMaxLength: 80,
  },
  systemAssets: [],
};
