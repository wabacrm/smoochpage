import type { TemplateManifest } from '../types';

export type SupposedToBeHereTheme = 'daylight' | 'golden' | 'twilight';

export interface SupposedToBeHereData {
  [key: string]: unknown;
  recipientName: string;
  senderName: string;
  theme: SupposedToBeHereTheme;
  openingSubtitle: string;
  unsentDrafts: string[];
  wouldHaveTold: string[];
  ifYouWereHere: string;
  keepsakeNote: string;
  goodnightLine: string;
  passcode: string;
  musicTrack: 'soft-piano' | 'rainy-lofi' | 'silent';
}

export const SUPPOSEDTOBEHERE_THEMES: Record<
  SupposedToBeHereTheme,
  { label: string; accent: string }
> = {
  daylight: { label: 'Sunrise to Midnight', accent: '#9A3412' },
  golden: { label: 'Warm Amber', accent: '#B45309' },
  twilight: { label: 'Soft Dusk', accent: '#6D28D9' },
};

export const SUPPOSEDTOBEHERE_DEFAULT_DATA: SupposedToBeHereData = {
  recipientName: 'Aanya',
  senderName: 'Aarav',
  theme: 'daylight',
  openingSubtitle: 'Today was just another day. Except you weren’t here.',
  unsentDrafts: [
    'Walked past our favorite coffee spot and almost called you.',
    'Saw the funniest reel at 2 PM and typed your name before remembering.',
    'The evening sky looked exactly like that drive we took last month.',
  ],
  wouldHaveTold: [
    'How weirdly quiet the afternoon felt without your random updates.',
    'That I saved the last seat by the window just out of habit.',
    'How much easier everything feels when you are around.',
  ],
  ifYouWereHere: 'We would have split an iced coffee, complained about the heat, and stayed out way past sunset.',
  keepsakeNote:
    'Even on days we are miles apart, you still show up in every small hour of my day.\n\nCannot wait until I do not have to imagine you here.',
  goodnightLine: 'Goodnight, Aanya. Same time tomorrow — hopefully together soon.',
  passcode: '',
  musicTrack: 'soft-piano',
};

export function validateSupposedToBeHereStep(step: number, data: SupposedToBeHereData): string | null {
  if (step === 1) {
    if (!data.recipientName.trim()) return 'Please enter recipient name.';
    if (!data.senderName.trim()) return 'Please enter your name.';
  }
  if (step === 2) {
    if (data.unsentDrafts.filter((d) => d.trim()).length < 2) {
      return 'Please include at least 2 unsent text drafts.';
    }
  }
  if (step === 3) {
    if (data.keepsakeNote.trim().length < 5) {
      return 'Please write a keepsake note (at least 5 characters).';
    }
  }
  return null;
}

export const SUPPOSEDTOBEHERE_MANIFEST: TemplateManifest = {
  id: 'you-were-supposed-to-be-here-v1',
  slug: 'you-were-supposed-to-be-here',
  templateKey: 'supposedtobehere',
  name: 'You Were Supposed To Be Here',
  description:
    'Sunrise-to-midnight emotional journey through unsent text drafts, golden-hour thoughts, keepsake box reveal & starry goodnight.',
  category: 'romance',
  version: '1.0.0',
  steps: [
    {
      id: 'names-morning',
      order: 1,
      title: 'Names & Morning Opening',
      subtitle: 'Recipient, sender & pacing mood',
      fields: [
        { key: 'recipientName', label: 'To', type: 'text', required: true, maxLength: 40 },
        { key: 'senderName', label: 'From', type: 'text', required: true, maxLength: 40 },
      ],
    },
    {
      id: 'unsent-evening',
      order: 2,
      title: 'Unsent Texts & Evening Thoughts',
      subtitle: 'Drafts you almost sent today',
      fields: [],
    },
    {
      id: 'keepsake-night',
      order: 3,
      title: 'Keepsake Box & Goodnight PIN',
      subtitle: 'Final box note & starry sign-off',
      fields: [
        { key: 'keepsakeNote', label: 'Keepsake Note', type: 'textarea', required: true, maxLength: 1000 },
      ],
    },
  ],
  scenes: [
    { id: 'morning', order: 1, title: 'Sunrise Opening' },
    { id: 'afternoon', order: 2, title: 'I Almost Texted You' },
    { id: 'evening', order: 3, title: 'If You Were Here' },
    { id: 'night', order: 4, title: 'One Last Thing Keepsake Box' },
    { id: 'midnight', order: 5, title: 'Starry Goodnight' },
  ],
  mediaRequirements: {
    maxCustomerPhotos: 0,
    maxFileSizeBytes: 5 * 1024 * 1024,
    acceptedMimeTypes: ['image/jpeg', 'image/png', 'image/webp'],
    captionMaxLength: 60,
  },
  systemAssets: [],
};
