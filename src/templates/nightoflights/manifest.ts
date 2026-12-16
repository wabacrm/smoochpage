import type { TemplateManifest } from '../types';

export type NightOfLightsTheme = 'indigo' | 'royal' | 'crimson';

export interface NightOfLightsData {
  [key: string]: unknown;
  recipientName: string;
  senderName: string;
  theme: NightOfLightsTheme;
  greetingLine: string;
  favoriteMithai: string;
  letterBody: string;
  passcode: string;
  musicTrack: 'festive-sitar' | 'soft-piano' | 'silent';
}

export const NIGHTOFLIGHTS_THEMES: Record<
  NightOfLightsTheme,
  { label: string; bg: string; accent: string }
> = {
  indigo: {
    label: 'Deepavali Night',
    bg: 'linear-gradient(180deg, #131129 0%, #26162F 100%)',
    accent: '#F59E0B',
  },
  royal: {
    label: 'Royal Marigold',
    bg: 'linear-gradient(180deg, #27121E 0%, #431407 100%)',
    accent: '#FBBF24',
  },
  crimson: {
    label: 'Utsav Crimson',
    bg: 'linear-gradient(180deg, #3B0719 0%, #1F0812 100%)',
    accent: '#FB923C',
  },
};

export const NIGHTOFLIGHTS_DEFAULT_DATA: NightOfLightsData = {
  recipientName: 'Ananya',
  senderName: 'Aarav',
  theme: 'indigo',
  greetingLine: 'Lights are brighter, sweets are sweeter, and celebrations are better when shared with you.',
  favoriteMithai: 'Kaju Katli & Hot Gulab Jamun',
  letterBody:
    'Some lights brighten our homes, and some people brighten our lives.\n\nWishing you a Diwali overflowing with warmth, laughter, peace, and every little joy you deserve!',
  passcode: '',
  musicTrack: 'festive-sitar',
};

export function validateNightOfLightsStep(step: number, data: NightOfLightsData): string | null {
  if (step === 1) {
    if (!data.recipientName.trim()) return 'Please enter recipient name.';
    if (!data.senderName.trim()) return 'Please enter your name.';
  }
  if (step === 2) {
    if (!data.favoriteMithai.trim()) return 'Please enter a favourite mithai.';
  }
  if (step === 3) {
    if (data.letterBody.trim().length < 5) {
      return 'Please write a festive wish letter (at least 5 characters).';
    }
  }
  return null;
}

export const NIGHTOFLIGHTS_MANIFEST: TemplateManifest = {
  id: 'a-night-full-of-lights-v1',
  slug: 'a-night-full-of-lights',
  templateKey: 'nightoflights',
  name: 'A Night Full of Lights',
  description:
    'Multi-scene Diwali festival walk-through: diya lighting, corner decor, mithai sharing, phuljhadi & anar fireworks, and festive letter.',
  category: 'festive',
  version: '1.0.0',
  steps: [
    {
      id: 'names-theme',
      order: 1,
      title: 'Names & Festive Mood',
      subtitle: 'Recipient, sender & Diwali sky',
      fields: [
        { key: 'recipientName', label: 'To', type: 'text', required: true, maxLength: 40 },
        { key: 'senderName', label: 'From', type: 'text', required: true, maxLength: 40 },
      ],
    },
    {
      id: 'mithai-greeting',
      order: 2,
      title: 'Mithai & Greeting',
      subtitle: 'Festive intro & sweet treat',
      fields: [],
    },
    {
      id: 'letter-pin',
      order: 3,
      title: 'Diwali Letter & PIN',
      subtitle: 'Heartfelt festive wish',
      fields: [
        { key: 'letterBody', label: 'Diwali Wish Letter', type: 'textarea', required: true, maxLength: 800 },
      ],
    },
  ],
  scenes: [
    { id: 'cover', order: 1, title: 'Enter The Celebration' },
    { id: 'diya', order: 2, title: 'Light The Diyas' },
    { id: 'decor', order: 3, title: 'Decorate Diwali Corner' },
    { id: 'mithai', order: 4, title: 'Share Some Mithai' },
    { id: 'fireworks', order: 5, title: 'Phuljhadi & Anar' },
    { id: 'letter', order: 6, title: 'Happy Diwali Wish' },
  ],
  mediaRequirements: {
    maxCustomerPhotos: 0,
    maxFileSizeBytes: 5 * 1024 * 1024,
    acceptedMimeTypes: ['image/jpeg', 'image/png', 'image/webp'],
    captionMaxLength: 60,
  },
  systemAssets: [],
};
