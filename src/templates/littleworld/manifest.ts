import type { TemplateManifest } from '../types';

export type LittleWorldTheme = 'original' | 'lavender' | 'ocean';

export interface LittleWorldMemory {
  id: string;
  caption: string;
  photoUrl: string;
}

export interface LittleWorldData {
  [key: string]: unknown;
  recipientName: string;
  senderName: string;
  theme: LittleWorldTheme;
  tagline: string;
  memories: LittleWorldMemory[];
  letterTitle: string;
  letterBody: string;
  songTitle: string;
  songArtist: string;
  songNote: string;
  giftSurprise: string;
  secretHint: string;
  secretMessage: string;
  passcode: string;
  musicTrack: 'soft-piano' | 'warm-acoustic' | 'silent';
}

export const LITTLEWORLD_THEMES: Record<
  LittleWorldTheme,
  { label: string; bg: string; accent: string }
> = {
  original: {
    label: 'Blush OS',
    bg: 'linear-gradient(135deg, #FFE4EB 0%, #FFF1E6 100%)',
    accent: '#9F1239',
  },
  lavender: {
    label: 'Lavender OS',
    bg: 'linear-gradient(135deg, #EDE9FE 0%, #FCE7F3 100%)',
    accent: '#7C3AED',
  },
  ocean: {
    label: 'Ocean OS',
    bg: 'linear-gradient(135deg, #E0F2FE 0%, #ECFEFF 100%)',
    accent: '#0284C7',
  },
};

const SVG_MEM_1 =
  'data:image/svg+xml;utf8,' +
  encodeURIComponent(
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 320"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#FB7185"/><stop offset="100%" stop-color="#FBBF24"/></linearGradient></defs><rect width="400" height="320" fill="url(#g)"/><circle cx="200" cy="140" r="56" fill="#FFFBEB" opacity="0.9"/><text x="200" y="156" text-anchor="middle" font-size="44">🌸</text></svg>'
  );

const SVG_MEM_2 =
  'data:image/svg+xml;utf8,' +
  encodeURIComponent(
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 320"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#8B5CF6"/><stop offset="100%" stop-color="#EC4899"/></linearGradient></defs><rect width="400" height="320" fill="url(#g)"/><text x="200" y="176" text-anchor="middle" font-size="68">☕</text></svg>'
  );

const SVG_MEM_3 =
  'data:image/svg+xml;utf8,' +
  encodeURIComponent(
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 320"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#0EA5E9"/><stop offset="100%" stop-color="#6366F1"/></linearGradient></defs><rect width="400" height="320" fill="url(#g)"/><text x="200" y="176" text-anchor="middle" font-size="68">✨</text></svg>'
  );

export const LITTLEWORLD_DEFAULT_DATA: LittleWorldData = {
  recipientName: 'Meera',
  senderName: 'Aarav',
  theme: 'original',
  tagline: 'for-you.our-little.world',
  memories: [
    { id: 'lw_1', caption: 'one of my favourites ♡', photoUrl: SVG_MEM_1 },
    { id: 'lw_2', caption: 'remember this coffee?', photoUrl: SVG_MEM_2 },
    { id: 'lw_3', caption: 'still makes me smile', photoUrl: SVG_MEM_3 },
  ],
  letterTitle: 'A little letter for you',
  letterBody:
    'Every small moment with you feels like my favorite corner of the internet.\n\nThank you for filling my days with laughter, warmth, and the softest memories.',
  songTitle: 'Our Midnight Song',
  songArtist: 'Aarav & Meera Mix',
  songNote: 'Every time this plays, I immediately think of our late drives.',
  giftSurprise: '1x Weekend Coffee & Sunset Walk Date — redeemable whenever you smile!',
  secretHint: 'Tap the heart to unlock our secret note',
  secretMessage: 'No matter how big the world gets, my favorite place is always right beside you.',
  passcode: '',
  musicTrack: 'soft-piano',
};

export function validateLittleWorldStep(step: number, data: LittleWorldData): string | null {
  if (step === 1) {
    if (!data.recipientName.trim()) return 'Please enter recipient name.';
    if (!data.senderName.trim()) return 'Please enter your name.';
  }
  if (step === 2) {
    if (data.letterBody.trim().length < 5) return 'Please write a letter (at least 5 characters).';
  }
  if (step === 3) {
    if (data.secretMessage.trim().length < 5) return 'Please write a secret note (at least 5 characters).';
  }
  return null;
}

export const LITTLEWORLD_MANIFEST: TemplateManifest = {
  id: 'little-world-v1',
  slug: 'little-world',
  templateKey: 'littleworld',
  name: 'Little World',
  description:
    'Cute romantic Desktop OS with clickable windows for memories, love letter, song player, surprise gift box, and secret note.',
  category: 'romance',
  version: '1.0.0',
  steps: [
    {
      id: 'names-os',
      order: 1,
      title: 'Names & OS Theme',
      subtitle: 'Couple names, domain bar & palette',
      fields: [
        { key: 'recipientName', label: 'To', type: 'text', required: true, maxLength: 40 },
        { key: 'senderName', label: 'From', type: 'text', required: true, maxLength: 40 },
      ],
    },
    {
      id: 'memories-letter',
      order: 2,
      title: 'Memories & Letter Window',
      subtitle: 'Photo folder & heartfelt note',
      fields: [
        { key: 'letterBody', label: 'Letter', type: 'textarea', required: true, maxLength: 1000 },
      ],
    },
    {
      id: 'song-gift-secret',
      order: 3,
      title: 'Song, Gift & Secret PIN',
      subtitle: 'Music player, surprise & lock',
      fields: [
        { key: 'secretMessage', label: 'Secret note', type: 'textarea', required: true, maxLength: 500 },
      ],
    },
  ],
  scenes: [
    { id: 'browser-gate', order: 1, title: 'Do You Wanna See It? Gate' },
    { id: 'desktop-os', order: 2, title: 'Interactive 5-Window Desktop OS' },
  ],
  mediaRequirements: {
    maxCustomerPhotos: 3,
    maxFileSizeBytes: 5 * 1024 * 1024,
    acceptedMimeTypes: ['image/jpeg', 'image/png', 'image/webp'],
    captionMaxLength: 60,
  },
  systemAssets: [],
};
