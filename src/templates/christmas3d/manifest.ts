import type { TemplateManifest } from '../types';

export type Christmas3DTheme = 'snowfall' | 'evergreen' | 'midnight' | 'candycane';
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
  introLine:
    'Step into a glowing snowy village with a circling express train, flying reindeer sleigh, cozy cabins & a letter made just for you.',
  stops: [
    'North Pole Station · Hot Cocoa',
    'Pinewood Square · Glowing Tree',
    'Starlight Sky · Santa’s Sleigh',
    'Memory Pavilion · Our Story',
  ],
  letterBody:
    'May your winter stay warm, your cocoa stay sweet, and every December memory shine brighter than the lights on the tree. Thank you for being my favourite part of the year. Merry Christmas!',
  musicTrack: 'jingle-bells',
};

export const CHRISTMAS3D_THEME_TOKENS: Record<
  Christmas3DTheme,
  {
    label: string;
    bg: string;
    skyTop: string;
    skyHorizon: string;
    auroraA: string;
    auroraB: string;
    snow: string;
    tree: string;
    accent: string;
    gold: string;
    ink: string;
    fog: string;
  }
> = {
  snowfall: {
    label: 'Winter Snowfall',
    bg: '#091426',
    skyTop: '#060D1E',
    skyHorizon: '#1C365C',
    auroraA: '#22D3EE',
    auroraB: '#34D399',
    snow: '#EEF4FB',
    tree: '#145A38',
    accent: '#D92B3A',
    gold: '#F5C451',
    ink: '#F8FAFC',
    fog: '#152A47',
  },
  evergreen: {
    label: 'Evergreen Gold',
    bg: '#071B13',
    skyTop: '#04120D',
    skyHorizon: '#17402F',
    auroraA: '#6EE7B7',
    auroraB: '#FCD34D',
    snow: '#ECFDF5',
    tree: '#0F4F32',
    accent: '#D97706',
    gold: '#FDE047',
    ink: '#F0FDF4',
    fog: '#103124',
  },
  midnight: {
    label: 'Silent Night',
    bg: '#0E0A24',
    skyTop: '#07051A',
    skyHorizon: '#281F5C',
    auroraA: '#A78BFA',
    auroraB: '#F472B6',
    snow: '#E6E9F5',
    tree: '#0E5C5B',
    accent: '#E11D48',
    gold: '#FBBF24',
    ink: '#F8FAFC',
    fog: '#1E1848',
  },
  candycane: {
    label: 'Candy Cane Rose',
    bg: '#230C1B',
    skyTop: '#160612',
    skyHorizon: '#4D1935',
    auroraA: '#FB7185',
    auroraB: '#FDE68A',
    snow: '#FFF1F4',
    tree: '#15604A',
    accent: '#E11D48',
    gold: '#FCD34D',
    ink: '#FFF5F7',
    fog: '#3A1328',
  },
};

export const CHRISTMAS3D_MANIFEST: TemplateManifest = {
  id: 'tpl-christmas3d-002',
  slug: 'christmas-wonderland-3d',
  templateKey: 'christmas3d',
  name: 'Christmas Wonderland 3D',
  description:
    'Walkable 3D snowy village with an aurora sky, glowing Christmas tree, steam express train on rails, cozy cabins, flying Santa sleigh, gallery pavilion, fireworks & letter reveal.',
  category: 'festive',
  version: '2.0.0',
  steps: [
    {
      id: 'town',
      order: 1,
      title: 'Snowy Village & Stops',
      subtitle: 'Personalize the recipient, sender & 4 Wonderland stops',
      fields: [
        { key: 'recipientName', label: 'Recipient Name', type: 'text', required: true, maxLength: 40 },
        { key: 'senderName', label: 'Sender Name', type: 'text', required: true, maxLength: 40 },
        { key: 'introLine', label: 'Wonderland Greeting', type: 'text', required: true, maxLength: 200 },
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
    { id: 'town', order: 2, title: '3D Snowy Village' },
    { id: 'train', order: 3, title: 'Wonderland Express' },
    { id: 'gallery', order: 4, title: 'Memory Pavilion' },
    { id: 'crackers', order: 5, title: 'Sky Fireworks' },
    { id: 'letter', order: 6, title: 'Christmas Letter & Hug' },
  ],
  mediaRequirements: {
    maxCustomerPhotos: 0,
    maxFileSizeBytes: 0,
    acceptedMimeTypes: [],
    captionMaxLength: 0,
  },
  systemAssets: [],
};
