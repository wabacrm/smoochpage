import type { TemplateManifest } from '../types';

export type MakeYourOwnTheme = 'cream' | 'blush' | 'lavender' | 'midnight';

export interface MakeYourOwnPage {
  id: string;
  kind: 'note' | 'scratch' | 'question';
  sticker: string;
  title: string;
  body: string;
  photoUrl?: string;
}

export interface MakeYourOwnData {
  [key: string]: unknown;
  recipientName: string;
  senderName: string;
  theme: MakeYourOwnTheme;
  coverPrompt: string;
  pages: MakeYourOwnPage[];
  passcode: string;
  musicTrack: 'soft-piano' | 'warm-acoustic' | 'silent';
}

export const MAKEYOUROWN_THEMES: Record<
  MakeYourOwnTheme,
  { label: string; bg: string; isDark: boolean; accent: string }
> = {
  cream: { label: 'Warm Paper', bg: '#FDF6F0', isDark: false, accent: '#BE5A6A' },
  blush: { label: 'Rose Milk', bg: '#FFF1F4', isDark: false, accent: '#E11D48' },
  lavender: { label: 'Lilac Mist', bg: '#F5F3FF', isDark: false, accent: '#7C3AED' },
  midnight: { label: 'Velvet Night', bg: '#18142C', isDark: true, accent: '#FB7185' },
};

export const MAKEYOUROWN_DEFAULT_DATA: MakeYourOwnData = {
  recipientName: 'Aanya',
  senderName: 'Kabir',
  theme: 'cream',
  coverPrompt: 'I made something just for you. Ready?',
  pages: [
    {
      id: 'p_1',
      kind: 'note',
      sticker: '💌',
      title: 'Page 1 · Why I made this',
      body: 'Sometimes a plain text message does not feel enough, so I put together a little custom book just for you.',
    },
    {
      id: 'p_2',
      kind: 'scratch',
      sticker: '✨',
      title: 'Page 2 · Scratch to reveal',
      body: 'Coupon unlocked: One guilt-free ice cream & late-night drive whenever you say the word!',
    },
    {
      id: 'p_3',
      kind: 'question',
      sticker: '💖',
      title: 'Page 3 · One quick question',
      body: 'Did this little surprise make you smile today?',
    },
  ],
  passcode: '',
  musicTrack: 'soft-piano',
};

export function validateMakeYourOwnStep(step: number, data: MakeYourOwnData): string | null {
  if (step === 1) {
    if (!data.recipientName.trim()) return 'Please enter recipient name.';
    if (!data.senderName.trim()) return 'Please enter your name.';
  }
  if (step === 2) {
    if (data.pages.length < 2 || data.pages.some((p) => !p.title.trim() || !p.body.trim())) {
      return 'Please complete at least 2 custom pages.';
    }
  }
  return null;
}

export const MAKEYOUROWN_MANIFEST: TemplateManifest = {
  id: 'make-your-own-v1',
  slug: 'make-your-own',
  templateKey: 'makeyourown',
  name: 'Make Your Own',
  description:
    'Open-ended multi-page custom gift studio with envelope cover, custom note/photo pages, scratch cards & runaway-NO question.',
  category: 'romance',
  version: '1.0.0',
  steps: [
    {
      id: 'names-cover',
      order: 1,
      title: 'Envelope Cover & Theme',
      subtitle: 'Recipient, sender & paper mood',
      fields: [
        { key: 'recipientName', label: 'To', type: 'text', required: true, maxLength: 40 },
        { key: 'senderName', label: 'From', type: 'text', required: true, maxLength: 40 },
      ],
    },
    {
      id: 'custom-pages',
      order: 2,
      title: 'Custom Pages & Scratch Cards',
      subtitle: 'Notes, photos, scratch reveals & question',
      fields: [],
    },
    {
      id: 'pin-finish',
      order: 3,
      title: 'Optional PIN & Publish',
      subtitle: 'Protect your custom book',
      fields: [],
    },
  ],
  scenes: [
    { id: 'envelope', order: 1, title: 'Heart-Seal Envelope Cover' },
    { id: 'storybook', order: 2, title: 'Interactive Custom Pages' },
  ],
  mediaRequirements: {
    maxCustomerPhotos: 4,
    maxFileSizeBytes: 5 * 1024 * 1024,
    acceptedMimeTypes: ['image/jpeg', 'image/png', 'image/webp'],
    captionMaxLength: 60,
  },
  systemAssets: [],
};
