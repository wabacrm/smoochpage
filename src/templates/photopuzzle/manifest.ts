import type { TemplateManifest } from '../types';

export type PhotoPuzzleThemeId = 'indigo' | 'rose' | 'mint' | 'noir' | 'marigold' | 'lagoon' | 'paper';
export type PhotoPuzzleGridSize = 9 | 16 | 25;
export type PhotoPuzzleMusicTrack = 'dreamy-chime' | 'warm-piano' | 'silent';

export type PhotoPuzzleDraftData = {
  recipientName: string;
  senderName: string;
  theme: PhotoPuzzleThemeId;
  gridSize: PhotoPuzzleGridSize;
  photoUrl: string;
  placeDate: string;
  introLine: string;
  storyNote: string;
  question: string;
  yesLabel: string;
  noLabel: string;
  finalReply: string;
  passcode: string;
  musicTrack: PhotoPuzzleMusicTrack;
};

export const PHOTOPUZZLE_THEMES: {
  id: PhotoPuzzleThemeId;
  label: string;
  bg: string;
  swatch: string;
  accent: string;
  isDark: boolean;
}[] = [
  { id: 'indigo', label: 'Indigo', bg: '#13113A', swatch: '#1E1B4B', accent: '#A5B4FC', isDark: true },
  { id: 'rose', label: 'Rose', bg: '#4C0D26', swatch: '#9D174D', accent: '#FBCFE8', isDark: true },
  { id: 'mint', label: 'Mint', bg: '#ECFDF5', swatch: '#A7F3D0', accent: '#047857', isDark: false },
  { id: 'noir', label: 'Noir', bg: '#111827', swatch: '#1F2937', accent: '#FBBF24', isDark: true },
  { id: 'marigold', label: 'Marigold', bg: '#FFFBEB', swatch: '#FDE68A', accent: '#B45309', isDark: false },
  { id: 'lagoon', label: 'Lagoon', bg: '#083344', swatch: '#155E75', accent: '#67E8F9', isDark: true },
  { id: 'paper', label: 'Paper', bg: '#FAF6F0', swatch: '#E7E5E4', accent: '#9F1239', isDark: false },
];

export const DEFAULT_PUZZLE_ARTWORK_SVG =
  "data:image/svg+xml;utf8," +
  encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 600 600">
      <defs>
        <linearGradient id="sky" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="#312E81"/>
          <stop offset="52%" stop-color="#BE185D"/>
          <stop offset="100%" stop-color="#FDBA74"/>
        </linearGradient>
      </defs>
      <rect width="600" height="600" fill="url(#sky)"/>
      <circle cx="300" cy="330" r="108" fill="#FEF08A" opacity="0.92"/>
      <circle cx="120" cy="110" r="4" fill="#FFFFFF" opacity="0.8"/>
      <circle cx="480" cy="95" r="5" fill="#FFFFFF" opacity="0.85"/>
      <circle cx="410" cy="160" r="3" fill="#FFFFFF" opacity="0.7"/>
      <path d="M0 430 Q150 385 300 420 T600 405 L600 600 L0 600 Z" fill="#1E1B4B" opacity="0.9"/>
      <path d="M300 292 C300 292 260 264 260 238 C260 223 272 212 287 212 C295 212 300 218 300 218 C300 218 305 212 313 212 C328 212 340 223 340 238 C340 264 300 292 300 292 Z" fill="#FFF1F2"/>
    </svg>`
  );

export const PHOTOPUZZLE_DEFAULT_DATA: PhotoPuzzleDraftData = {
  recipientName: 'Aarav',
  senderName: 'Meera',
  theme: 'indigo',
  gridSize: 9,
  photoUrl: '',
  placeDate: 'Marine Drive · 14 Feb',
  introLine: 'Somebody took this memory apart before you could see it.',
  storyNote: 'Some moments are too special to show all at once. Piece this together and remember how golden that evening felt.',
  question: 'Can we make a hundred more memories like this?',
  yesLabel: 'Yes, always!',
  noLabel: 'Ask me again',
  finalReply: 'Best answer ever. Keeping this moment forever.',
  passcode: '',
  musicTrack: 'dreamy-chime',
};

export function validatePhotoPuzzleStep(step: number, draft: PhotoPuzzleDraftData): string | null {
  if (step === 1) {
    if (draft.recipientName.trim().length < 1) return 'Please enter recipient name.';
    if (draft.senderName.trim().length < 1) return 'Please enter your name.';
  }
  if (step === 2) {
    if (![9, 16, 25].includes(draft.gridSize)) return 'Choose 9, 16, or 25 puzzle pieces.';
  }
  if (step === 3) {
    if (draft.storyNote.trim().length < 5) return 'Please write a short memory story (min 5 characters).';
    if (draft.question.trim().length < 3) return 'Please add a personal question.';
  }
  return null;
}

export const PHOTOPUZZLE_MANIFEST: TemplateManifest = {
  id: 'photo-puzzle-v1',
  slug: 'photo-puzzle',
  templateKey: 'photopuzzle',
  name: 'Photo Puzzle',
  description: 'Tilted Polaroid gate & playable 9/16/25-piece photo puzzle unlocking a memory story and personal question.',
  category: 'romance',
  version: '1.0.0',
  steps: [
    {
      id: 'names-cover',
      order: 1,
      title: 'Who & Polaroid Cover',
      subtitle: 'Recipient, sender & opening line',
      fields: [
        { key: 'recipientName', label: 'To', type: 'text', required: true, maxLength: 24 },
        { key: 'senderName', label: 'From', type: 'text', required: true, maxLength: 24 },
        { key: 'introLine', label: 'Polaroid teaser', type: 'text', required: false, maxLength: 160 },
      ],
    },
    {
      id: 'photo-puzzle',
      order: 2,
      title: 'Photo, Grid & Theme',
      subtitle: 'Upload memory photo, 9/16/25 pieces & 7 themes',
      fields: [
        { key: 'photoUrl', label: 'Memory photo', type: 'image-gallery', required: false, acceptedMimeTypes: ['image/jpeg', 'image/png', 'image/webp'], maxFileSizeBytes: 5 * 1024 * 1024 },
        { key: 'gridSize', label: 'Puzzle pieces', type: 'card-select', required: true },
        { key: 'theme', label: 'Colour theme', type: 'card-select', required: true },
      ],
    },
    {
      id: 'story-question',
      order: 3,
      title: 'Memory Story & Question',
      subtitle: 'Unlocked after solving the puzzle',
      fields: [
        { key: 'placeDate', label: 'Place & date', type: 'text', required: false, maxLength: 80 },
        { key: 'storyNote', label: 'Memory story', type: 'textarea', required: true, maxLength: 600 },
        { key: 'question', label: 'Personal question', type: 'text', required: true, maxLength: 160 },
      ],
    },
  ],
  scenes: [
    { id: 'polaroid-gate', order: 1, title: 'Unfinished Polaroid Cover' },
    { id: 'puzzle-board', order: 2, title: 'Interactive Tile-Swap Puzzle' },
    { id: 'story-reveal', order: 3, title: 'Memory Story & Personal Question' },
    { id: 'finale', order: 4, title: 'Celebration Finale' },
  ],
  mediaRequirements: {
    maxCustomerPhotos: 1,
    maxFileSizeBytes: 5 * 1024 * 1024,
    acceptedMimeTypes: ['image/jpeg', 'image/png', 'image/webp'],
    captionMaxLength: 80,
  },
  systemAssets: [
    { key: 'default-artwork', label: 'Default Golden Hour Polaroid Art', kind: 'svg', path: 'inline://photopuzzle/art', replaceable: true, fallbackDescription: 'Built-in romantic sunset SVG' },
  ],
};
