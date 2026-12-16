import type { TemplateManifest } from '../types';

export type Museum3DTheme = 'ivory' | 'obsidian' | 'rose';
export type Museum3DDance = 'sway' | 'twirl' | 'bhangra' | 'heart';
export type Museum3DMusicTrack = 'museum-waltz' | 'soft-piano' | 'silent';

export interface Museum3DFloor {
  id: string;
  label: string;
  caption: string;
  photoUrl?: string;
}

export interface Museum3DData {
  recipientName: string;
  senderName: string;
  theme: Museum3DTheme;
  welcomeLine: string;
  floors: Museum3DFloor[];
  defaultDance: Museum3DDance;
  letterBody: string;
  musicTrack: Museum3DMusicTrack;
}

export const MUSEUM3D_DEFAULT_DATA: Museum3DData = {
  recipientName: 'Aanya',
  senderName: 'Kabir',
  theme: 'ivory',
  welcomeLine: 'Every wing of this gallery holds a moment we never want to forget.',
  floors: [
    {
      id: 'L1',
      label: 'L1 · How We Began',
      caption: 'The first coffee that turned into four hours of talking without checking our phones.',
    },
    {
      id: 'L2',
      label: 'L2 · Our Trips',
      caption: 'Missed trains, mountain sunsets, and playlists we still replay on rainy nights.',
    },
    {
      id: 'L3',
      label: 'L3 · Our Celebrations',
      caption: 'Every birthday, festival, and quiet victory we celebrated side by side.',
    },
  ],
  defaultDance: 'sway',
  letterBody:
    'If I could build a real museum for every smile you gave me, even three floors would not be enough. Thank you for being my favourite exhibition.',
  musicTrack: 'museum-waltz',
};

export const MUSEUM3D_THEME_TOKENS: Record<
  Museum3DTheme,
  { label: string; bg: string; wall: string; floor: string; frame: string; ink: string; accent: string }
> = {
  ivory: {
    label: 'Ivory Gallery',
    bg: '#FFFDF8',
    wall: '#F6EFE4',
    floor: '#E6D8C5',
    frame: '#B8893A',
    ink: '#302A2C',
    accent: '#9F1239',
  },
  obsidian: {
    label: 'Night Louvre',
    bg: '#11131C',
    wall: '#1D2130',
    floor: '#161924',
    frame: '#D4AF37',
    ink: '#F8FAFC',
    accent: '#F43F5E',
  },
  rose: {
    label: 'Rosewood Wing',
    bg: '#FFF5F7',
    wall: '#FCE7F3',
    floor: '#F3D1E0',
    frame: '#9D174D',
    ink: '#2D1422',
    accent: '#BE185D',
  },
};

export const MUSEUM3D_MANIFEST: TemplateManifest = {
  id: 'tpl-museum3d-001',
  slug: '3d-museum',
  templateKey: 'museum3d',
  name: '3D Museum',
  description:
    'Interactive 3D WebGL gallery dedicated to your favourite person — explore 3 themed floors, framed memories, a live dance hall & curator letter.',
  category: 'romance',
  version: '1.0.0',
  steps: [
    {
      id: 'wing',
      order: 1,
      title: 'Museum & Curator',
      subtitle: 'Choose gallery palette, recipient & curator names',
      fields: [
        { key: 'recipientName', label: 'Honoree (Recipient)', type: 'text', required: true, maxLength: 40 },
        { key: 'senderName', label: 'Curator (Your Name)', type: 'text', required: true, maxLength: 40 },
        { key: 'welcomeLine', label: 'Entrance Plaque', type: 'text', required: true, maxLength: 160 },
      ],
    },
    {
      id: 'letter',
      order: 2,
      title: 'Curator’s Letter',
      subtitle: 'Write the final gallery dedication',
      fields: [
        { key: 'letterBody', label: 'Curator’s Letter', type: 'textarea', required: true, maxLength: 800 },
      ],
    },
  ],
  scenes: [
    { id: 'gate', order: 1, title: 'Museum Gate' },
    { id: 'gallery', order: 2, title: '3D Gallery Floors' },
    { id: 'dance', order: 3, title: 'Dance Hall' },
    { id: 'letter', order: 4, title: 'Curator Letter' },
  ],
  mediaRequirements: {
    maxCustomerPhotos: 3,
    maxFileSizeBytes: 5 * 1024 * 1024,
    acceptedMimeTypes: ['image/jpeg', 'image/png', 'image/webp'],
    captionMaxLength: 200,
  },
  systemAssets: [],
};
