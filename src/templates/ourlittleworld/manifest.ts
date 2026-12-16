import type { TemplateManifest } from '../types';

export type OurLittleWorldTheme = 'original' | 'lavender' | 'ocean';

export interface OlwMoment {
  id: string;
  date: string;
  caption: string;
  photoUrl: string;
}

export interface OlwChatLine {
  who: 'me' | 'you';
  text: string;
}

export interface OurLittleWorldData {
  [key: string]: unknown;
  recipientName: string;
  senderName: string;
  theme: OurLittleWorldTheme;
  openingLine: string;
  moments: OlwMoment[];
  chats: OlwChatLine[];
  cassetteTitle: string;
  cassetteNote: string;
  secretNote: string;
  afterHoursNote: string;
  passcode: string;
  musicTrack: 'warm-lofi' | 'soft-piano' | 'silent';
}

export const OURLITTLEWORLD_THEMES: Record<
  OurLittleWorldTheme,
  { label: string; bg: string; accent: string }
> = {
  original: {
    label: 'Warm Cream',
    bg: 'linear-gradient(135deg, #FFF7F3 0%, #FCEEF2 100%)',
    accent: '#9F1239',
  },
  lavender: {
    label: 'Lavender',
    bg: 'linear-gradient(135deg, #F3E8FF 0%, #FCE7F3 100%)',
    accent: '#7C3AED',
  },
  ocean: {
    label: 'Ocean',
    bg: 'linear-gradient(135deg, #E0F2FE 0%, #F0FDFA 100%)',
    accent: '#0369A1',
  },
};

const SVG_OLW_1 =
  'data:image/svg+xml;utf8,' +
  encodeURIComponent(
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 300"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#FDA4AF"/><stop offset="100%" stop-color="#FDE68A"/></linearGradient></defs><rect width="400" height="300" fill="url(#g)"/><text x="200" y="165" text-anchor="middle" font-size="64">📷</text></svg>'
  );

const SVG_OLW_2 =
  'data:image/svg+xml;utf8,' +
  encodeURIComponent(
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 300"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#C084FC"/><stop offset="100%" stop-color="#FB7185"/></linearGradient></defs><rect width="400" height="300" fill="url(#g)"/><text x="200" y="165" text-anchor="middle" font-size="64">🌅</text></svg>'
  );

export const OURLITTLEWORLD_DEFAULT_DATA: OurLittleWorldData = {
  recipientName: 'Meera',
  senderName: 'Aarav',
  theme: 'original',
  openingLine: 'I made a tiny place for us.',
  moments: [
    { id: 'om_1', date: '09 nov 2024', caption: 'remember this?', photoUrl: SVG_OLW_1 },
    { id: 'om_2', date: '14 feb 2025', caption: 'one of my favourites', photoUrl: SVG_OLW_2 },
  ],
  chats: [
    { who: 'you', text: 'Did you reach home safe?' },
    { who: 'me', text: 'Just stepped in. Still smiling from tonight.' },
    { who: 'you', text: 'Same. Text me when you wake up ♡' },
  ],
  cassetteTitle: 'Side A · Late Night Us',
  cassetteNote: 'Press play when the whole city goes quiet.',
  secretNote: 'You tilted my whole world in the best way. Every single time.',
  afterHoursNote: 'For 2 AM thoughts when you miss me: close your eyes, I am right there with you.',
  passcode: '',
  musicTrack: 'warm-lofi',
};

export function validateOurLittleWorldStep(step: number, data: OurLittleWorldData): string | null {
  if (step === 1) {
    if (!data.recipientName.trim()) return 'Please enter recipient name.';
    if (!data.senderName.trim()) return 'Please enter your name.';
  }
  if (step === 2) {
    if (data.chats.filter((c) => c.text.trim()).length < 2) {
      return 'Please include at least 2 chat messages.';
    }
  }
  if (step === 3) {
    if (data.secretNote.trim().length < 5) return 'Please write a secret vault note.';
    if (data.afterHoursNote.trim().length < 5) return 'Please write an After Hours note.';
  }
  return null;
}

export const OURLITTLEWORLD_MANIFEST: TemplateManifest = {
  id: 'our-little-world-v1',
  slug: 'our-little-world',
  templateKey: 'ourlittleworld',
  name: 'Our Little World',
  description:
    'Couple universe featuring dated moments, simulated chat screenshots, cassette soundtrack player, secret vault & after-hours notes.',
  category: 'romance',
  version: '1.0.0',
  steps: [
    {
      id: 'names-theme',
      order: 1,
      title: 'Names & World Mood',
      subtitle: 'Couple names & palette',
      fields: [
        { key: 'recipientName', label: 'To', type: 'text', required: true, maxLength: 40 },
        { key: 'senderName', label: 'From', type: 'text', required: true, maxLength: 40 },
      ],
    },
    {
      id: 'moments-chat',
      order: 2,
      title: 'Moments & Simulated Chat',
      subtitle: 'Dated photos & saved texts',
      fields: [],
    },
    {
      id: 'cassette-secret',
      order: 3,
      title: 'Cassette, Secret & After Hours',
      subtitle: 'Soundtrack, vault & late-night note',
      fields: [
        { key: 'secretNote', label: 'Secret note', type: 'textarea', required: true, maxLength: 500 },
        { key: 'afterHoursNote', label: 'After Hours note', type: 'textarea', required: true, maxLength: 500 },
      ],
    },
  ],
  scenes: [
    { id: 'gate', order: 1, title: 'Wanna Come In? Gate' },
    { id: 'universe', order: 2, title: '5-Room Couple Universe' },
  ],
  mediaRequirements: {
    maxCustomerPhotos: 4,
    maxFileSizeBytes: 5 * 1024 * 1024,
    acceptedMimeTypes: ['image/jpeg', 'image/png', 'image/webp'],
    captionMaxLength: 60,
  },
  systemAssets: [],
};
