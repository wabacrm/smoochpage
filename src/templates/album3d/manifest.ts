import type { TemplateManifest } from '../types';

export type Album3DTheme = 'linen' | 'velvet' | 'cream';
export type Album3DMusicTrack = 'slow-bloom' | 'soft-piano' | 'silent';

export interface Album3DChapter {
  id: string;
  title: string;
  note: string;
  dateLabel: string;
}

export interface Album3DData {
  recipientName: string;
  senderName: string;
  theme: Album3DTheme;
  albumTitle: string;
  chapters: Album3DChapter[];
  letterBody: string;
  musicTrack: Album3DMusicTrack;
}

export const ALBUM3D_DEFAULT_DATA: Album3DData = {
  recipientName: 'Aanya',
  senderName: 'Kabir',
  theme: 'linen',
  albumTitle: 'Our Story in Pages',
  chapters: [
    {
      id: 'c1',
      title: 'How We Began',
      dateLabel: 'Chapter 01',
      note: 'Two strangers who ended up talking until the cafe turned off the lights.',
    },
    {
      id: 'c2',
      title: 'Our Trips',
      dateLabel: 'Chapter 02',
      note: 'Window seats, chai stops, and blurry selfies we still keep as favourites.',
    },
    {
      id: 'c3',
      title: 'Our Celebrations',
      dateLabel: 'Chapter 03',
      note: 'Every little milestone that felt twice as bright because you were there.',
    },
  ],
  letterBody:
    'If we could print every laugh we shared into an album, it would fill an entire shelf. Thank you for turning ordinary days into keepsakes.',
  musicTrack: 'slow-bloom',
};

export const ALBUM3D_THEME_TOKENS: Record<
  Album3DTheme,
  { label: string; bg: string; cover: string; page: string; accent: string; ink: string }
> = {
  linen: {
    label: 'Warm Linen',
    bg: '#FFFDF8',
    cover: '#8B3A4A',
    page: '#FAF3E7',
    accent: '#9F1239',
    ink: '#302A2C',
  },
  velvet: {
    label: 'Midnight Velvet',
    bg: '#161424',
    cover: '#4C1D95',
    page: '#F5F3FF',
    accent: '#7C3AED',
    ink: '#F8FAFC',
  },
  cream: {
    label: 'Candlelight Cream',
    bg: '#FDF6EC',
    cover: '#7C2D12',
    page: '#FFFBEB',
    accent: '#B45309',
    ink: '#291509',
  },
};

export const ALBUM3D_MANIFEST: TemplateManifest = {
  id: 'tpl-album3d-004',
  slug: '3d-photo-album',
  templateKey: 'album3d',
  name: '3D Photo Album',
  description:
    'Tactile 3D page-turning photo album with pop-up memory spreads, chapter navigation & a closing dedication letter.',
  category: 'romance',
  version: '1.0.0',
  steps: [
    {
      id: 'cover',
      order: 1,
      title: 'Album Cover & Names',
      subtitle: 'Choose album binding, title & names',
      fields: [
        { key: 'recipientName', label: 'For (Recipient)', type: 'text', required: true, maxLength: 40 },
        { key: 'senderName', label: 'From (Your Name)', type: 'text', required: true, maxLength: 40 },
        { key: 'albumTitle', label: 'Album Title', type: 'text', required: true, maxLength: 80 },
      ],
    },
    {
      id: 'letter',
      order: 2,
      title: 'Closing Letter',
      subtitle: 'Write the final dedication inside the album',
      fields: [
        { key: 'letterBody', label: 'Closing Letter', type: 'textarea', required: true, maxLength: 800 },
      ],
    },
  ],
  scenes: [
    { id: 'cover', order: 1, title: 'Album Cover' },
    { id: 'spreads', order: 2, title: '3D Page Spreads' },
    { id: 'letter', order: 3, title: 'Closing Letter' },
  ],
  mediaRequirements: {
    maxCustomerPhotos: 0,
    maxFileSizeBytes: 0,
    acceptedMimeTypes: [],
    captionMaxLength: 0,
  },
  systemAssets: [],
};
