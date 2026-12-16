import type { TemplateManifest } from '../types';

export type Christmas3DTheme = 'snowfall' | 'evergreen' | 'midnight';
export type Christmas3DMusicTrack = 'jingle-bells' | 'soft-piano' | 'silent';

export interface Christmas3DData {
  recipientName: string;
  senderName: string;
  theme: Christmas3DTheme;
  introLine: string;
  stops: string[];
  letterBody: string;
  musicTrack: Christmas3DMusicTrack;
}

export const CHRISTMAS3D_DEFAULT_DATA: Christmas3DData = {
  recipientName: 'Aanya',
  senderName: 'Kabir',
  theme: 'snowfall',
  introLine: 'A snowy little wonderland built just for your December.',
  stops: [
    'North Pole Station · Hot Cocoa',
    'Pinewood Square · Glowing Tree',
    'Starlight Bridge · Midnight Snow',
    'Santa’s Rooftop · Final Gift',
  ],
  letterBody:
    'May your winter be warm, your cocoa always sweet, and every December memory shine brighter than the tree lights. Merry Christmas!',
  musicTrack: 'jingle-bells',
};

export const CHRISTMAS3D_THEME_TOKENS: Record<
  Christmas3DTheme,
  { label: string; bg: string; sky: string; snow: string; tree: string; accent: string; ink: string }
> = {
  snowfall: {
    label: 'Winter Snowfall',
    bg: '#0F1E33',
    sky: '#162C47',
    snow: '#F1F5F9',
    tree: '#15803D',
    accent: '#DC2626',
    ink: '#F8FAFC',
  },
  evergreen: {
    label: 'Evergreen Gold',
    bg: '#0B2419',
    sky: '#133828',
    snow: '#ECFDF5',
    tree: '#166534',
    accent: '#D97706',
    ink: '#F0FDF4',
  },
  midnight: {
    label: 'Silent Night',
    bg: '#131129',
    sky: '#1E1B4B',
    snow: '#E2E8F0',
    tree: '#0F766E',
    accent: '#E11D48',
    ink: '#F8FAFC',
  },
};

export const CHRISTMAS3D_MANIFEST: TemplateManifest = {
  id: 'tpl-christmas3d-002',
  slug: 'christmas-wonderland-3d',
  templateKey: 'christmas3d',
  name: 'Christmas Wonderland 3D',
  description:
    'Walkable 3D snowy town with a circling train, glowing Christmas tree, Santa sleigh, festive crackers & Christmas hug-back.',
  category: 'festive',
  version: '1.0.0',
  steps: [
    {
      id: 'town',
      order: 1,
      title: 'Snowy Town & Stops',
      subtitle: 'Personalize the recipient, sender & 4 Wonderland stops',
      fields: [
        { key: 'recipientName', label: 'Recipient Name', type: 'text', required: true, maxLength: 40 },
        { key: 'senderName', label: 'Sender Name', type: 'text', required: true, maxLength: 40 },
        { key: 'introLine', label: 'Wonderland Greeting', type: 'text', required: true, maxLength: 160 },
      ],
    },
    {
      id: 'letter',
      order: 2,
      title: 'Christmas Letter',
      subtitle: 'Write the gift-box letter inside the snowy town',
      fields: [
        { key: 'letterBody', label: 'Christmas Letter', type: 'textarea', required: true, maxLength: 800 },
      ],
    },
  ],
  scenes: [
    { id: 'gift', order: 1, title: 'Open Your Gift' },
    { id: 'town', order: 2, title: '3D Snowy Town' },
    { id: 'crackers', order: 3, title: 'Festive Crackers' },
    { id: 'letter', order: 4, title: 'Christmas Letter & Hug' },
  ],
  mediaRequirements: {
    maxCustomerPhotos: 0,
    maxFileSizeBytes: 0,
    acceptedMimeTypes: [],
    captionMaxLength: 0,
  },
  systemAssets: [],
};
