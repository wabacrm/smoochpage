import type { TemplateManifest } from '../types';

export type NewYear3DTheme = 'midnight' | 'champagne' | 'aurora';
export type NewYear3DMusicTrack = 'celebration' | 'soft-piano' | 'silent';

export interface NewYear3DData {
  recipientName: string;
  senderName: string;
  theme: NewYear3DTheme;
  year: string;
  introLine: string;
  memories: string[];
  wishPrompt: string;
  letterBody: string;
  musicTrack: NewYear3DMusicTrack;
}

export const NEWYEAR3D_DEFAULT_DATA: NewYear3DData = {
  recipientName: 'Aanya',
  senderName: 'Kabir',
  theme: 'midnight',
  year: '2027',
  introLine:
    'Step onto our private midnight rooftop overlooking the city skyline — launch fireworks, toast champagne & release a wish lantern for 2027.',
  memories: [
    'Late-night laughs that turned minutes into hours',
    'Spontaneous trips, iced coffee & window seats',
    'Being each other’s calm through every busy week',
  ],
  wishPrompt: 'More laughter, bold dreams & nights under city lights together.',
  letterBody:
    'Thank you for every single memory we shared this past year. Here is to 365 brand-new mornings, bigger adventures, softer evenings, and endless reasons to smile. Happy New Year 2027!',
  musicTrack: 'celebration',
};

export const NEWYEAR3D_THEME_TOKENS: Record<
  NewYear3DTheme,
  {
    label: string;
    bg: string;
    skyTop: string;
    skyHorizon: string;
    accent: string;
    gold: string;
    glow: string;
    fog: string;
    ink: string;
  }
> = {
  midnight: {
    label: 'Midnight Gold',
    bg: '#060918',
    skyTop: '#030511',
    skyHorizon: '#1c244f',
    accent: '#e11d48',
    gold: '#facc15',
    glow: '#38bdf8',
    fog: '#12183a',
    ink: '#f8fafc',
  },
  champagne: {
    label: 'Rose Champagne',
    bg: '#1c0b16',
    skyTop: '#0f050d',
    skyHorizon: '#4c1d38',
    accent: '#fb7185',
    gold: '#fde68a',
    glow: '#f9a8d4',
    fog: '#311226',
    ink: '#fff5f7',
  },
  aurora: {
    label: 'Electric Aurora',
    bg: '#071426',
    skyTop: '#030916',
    skyHorizon: '#134e4a',
    accent: '#a855f7',
    gold: '#5eead4',
    glow: '#22d3ee',
    fog: '#0d2c3b',
    ink: '#f0fdfa',
  },
};

export const NEWYEAR3D_MANIFEST: TemplateManifest = {
  id: 'tpl-newyear3d-001',
  slug: 'new-year-2027-3d',
  templateKey: 'newyear3d',
  name: 'New Year 2027 3D Party',
  description:
    'Interactive 3D midnight rooftop party with a glowing 2027 skyline, live countdown, champagne fountain, floating wish lanterns, sky fireworks, memory strip & letter reveal.',
  category: 'festive',
  version: '1.0.0',
  steps: [
    {
      id: 'party',
      order: 1,
      title: 'Rooftop Party Details',
      subtitle: 'Personalize the midnight greeting & 2026 memory strip',
      fields: [
        { key: 'recipientName', label: 'Recipient Name', type: 'text', required: true, maxLength: 40 },
        { key: 'senderName', label: 'Sender Name', type: 'text', required: true, maxLength: 40 },
        { key: 'introLine', label: 'Opening Line', type: 'text', required: true, maxLength: 200 },
      ],
    },
    {
      id: 'letter',
      order: 2,
      title: '2027 Wish & Letter',
      subtitle: 'Write the toast & New Year letter',
      fields: [
        { key: 'letterBody', label: 'New Year Letter', type: 'textarea', required: true, maxLength: 800 },
      ],
    },
  ],
  scenes: [
    { id: 'countdown', order: 1, title: 'Midnight Countdown' },
    { id: 'rooftop', order: 2, title: '3D Skyline Rooftop' },
    { id: 'memories', order: 3, title: 'Memory Strip' },
    { id: 'toast', order: 4, title: 'Champagne Toast & Lanterns' },
    { id: 'letter', order: 5, title: 'New Year Letter & Cheers' },
  ],
  mediaRequirements: {
    maxCustomerPhotos: 0,
    maxFileSizeBytes: 0,
    acceptedMimeTypes: [],
    captionMaxLength: 0,
  },
  systemAssets: [],
};
