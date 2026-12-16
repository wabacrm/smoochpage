import type { TemplateManifest } from '../types';

export type DilSeBookTheme = 'crimson' | 'royal' | 'marigold';
export type DilSeBookMusicTrack = 'vintage-vinyl' | 'soft-piano' | 'silent';

export interface DilSeBookData {
  recipientName: string;
  senderName: string;
  theme: DilSeBookTheme;
  originCity: string;
  headline: string;
  songs: string[];
  chats: string[];
  dedicationNote: string;
  musicTrack: DilSeBookMusicTrack;
}

export const DILSEBOOK_DEFAULT_DATA: DilSeBookData = {
  recipientName: 'Aanya',
  senderName: 'Kabir',
  theme: 'crimson',
  originCity: 'Jaipur',
  headline: 'Two Strangers Share One Umbrella, Still Talking Years Later',
  songs: [
    'Tum Se Hi — 2 AM Drive Mix',
    'Raabta — Rooftop Rain Version',
    'Kho Gaye Hum Kahan — Sunday Morning',
  ],
  chats: [
    '02:14 AM: Are you awake or pretending to sleep?',
    '02:15 AM: Awake only because you texted.',
    '02:17 AM: Good. Save tomorrow evening for me.',
  ],
  dedicationNote:
    'Every page of this little magazine is a reminder that my favourite chapters are the ones we are still writing together.',
  musicTrack: 'vintage-vinyl',
};

export const DILSEBOOK_THEME_TOKENS: Record<
  DilSeBookTheme,
  { label: string; coverBg: string; coverBurst: string; paperBg: string; ink: string; accent: string; gold: string }
> = {
  crimson: {
    label: 'Crimson Press',
    coverBg: '#7A1424',
    coverBurst: '#961B2E',
    paperBg: '#F6EBD2',
    ink: '#231214',
    accent: '#7A1424',
    gold: '#E7B94B',
  },
  royal: {
    label: 'Midnight Indigo',
    coverBg: '#1E2448',
    coverBurst: '#2B3566',
    paperBg: '#F5EFE2',
    ink: '#171A2E',
    accent: '#2B3566',
    gold: '#E9C46A',
  },
  marigold: {
    label: 'Marigold Vintage',
    coverBg: '#7C2D12',
    coverBurst: '#9A3412',
    paperBg: '#FDF3DC',
    ink: '#291509',
    accent: '#9A3412',
    gold: '#F59E0B',
  },
};

export const DILSEBOOK_MANIFEST: TemplateManifest = {
  id: 'tpl-dilsebook-019',
  slug: 'dil-se-book-vol-1',
  templateKey: 'dilsebook',
  name: 'Dil Se Book (Vol. 1)',
  description:
    'A 12-page vintage Indian editorial magazine starring your favourite person — featuring a Love Passport, Train Ticket, Newspaper Front Page, Mixtape, 2 AM Chats, Kundli & Love Bill.',
  category: 'romance',
  version: '1.0.0',
  steps: [
    {
      id: 'cover',
      order: 1,
      title: 'Cover & Starring',
      subtitle: 'Choose the magazine press palette, names & origin city',
      fields: [
        { key: 'recipientName', label: 'Starring (Recipient)', type: 'text', required: true, maxLength: 40 },
        { key: 'senderName', label: 'Produced By (Your Name)', type: 'text', required: true, maxLength: 40 },
        { key: 'originCity', label: 'Boarding City', type: 'text', required: true, maxLength: 40 },
      ],
    },
    {
      id: 'story',
      order: 2,
      title: 'Editorial Spreads',
      subtitle: 'Customize the Newspaper headline, Mixtape tracks & 2 AM chats',
      fields: [
        { key: 'headline', label: 'Newspaper Headline', type: 'text', required: true, maxLength: 120 },
        { key: 'dedicationNote', label: 'Back-Cover Dedication', type: 'textarea', required: true, maxLength: 500 },
      ],
    },
  ],
  scenes: [
    { id: 'cover', order: 1, title: 'Vol. 1 Cover' },
    { id: 'passport', order: 2, title: 'Love Passport' },
    { id: 'ticket', order: 3, title: 'Dil Se Express' },
    { id: 'newspaper', order: 4, title: 'The Chronicle' },
    { id: 'mixtape', order: 5, title: 'Side A Mixtape' },
    { id: 'chats', order: 6, title: '2 AM Chats' },
    { id: 'kundli', order: 7, title: 'Kundli Match' },
    { id: 'bill', order: 8, title: 'Love Bill & Hug' },
  ],
  mediaRequirements: {
    maxCustomerPhotos: 0,
    maxFileSizeBytes: 0,
    acceptedMimeTypes: [],
    captionMaxLength: 0,
  },
  systemAssets: [],
};
