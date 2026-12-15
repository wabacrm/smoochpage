import type { TemplateManifest } from '../types';

export type StarlightCakeVariant = 'midnight-chocolate' | 'strawberry-blush' | 'vanilla-gold';

export interface StarlightPhotoItem {
  id: string;
  url: string;
  caption: string;
  localPreviewUrl?: string;
  uploading?: boolean;
  error?: string;
}

export interface StarlightData extends Record<string, unknown> {
  recipientName: string;
  senderName: string;
  age?: number | null;
  cake: StarlightCakeVariant;
  balloons: [string, string, string, string, string];
  photos: StarlightPhotoItem[];
  letter: string;
}

export const STARLIGHT_CAKES: {
  id: StarlightCakeVariant;
  name: string;
  tagline: string;
  frosting: string;
  sponge: string;
  accent: string;
}[] = [
  {
    id: 'midnight-chocolate',
    name: 'Midnight Chocolate',
    tagline: 'Velvet dark cocoa ganache with gold starlight drizzle',
    frosting: '#3b1d1a',
    sponge: '#5c2d27',
    accent: '#fbbf24',
  },
  {
    id: 'strawberry-blush',
    name: 'Strawberry Blush',
    tagline: 'Rose-berry buttercream with soft blush pearls',
    frosting: '#f9a8d4',
    sponge: '#fbcfe8',
    accent: '#db2777',
  },
  {
    id: 'vanilla-gold',
    name: 'Vanilla Gold',
    tagline: 'Whipped Madagascar vanilla bean with champagne shimmer',
    frosting: '#fef3c7',
    sponge: '#fde68a',
    accent: '#d97706',
  },
];

export const SUGGESTED_AFFIRMATIONS = [
  'You light up every room you walk into',
  'Grateful for your laugh every single day',
  'Here is to your brightest year yet',
  'You make ordinary days feel magical',
  'Always cheering loudest for your dreams',
  'Thank you for being wonderfully you',
  'More adventures & late-night talks ahead',
  'Wishing you endless joy & starlight',
];

export const SUGGESTED_LETTERS = [
  'Happy Birthday! Watching you grow into everything you dreamed of is my favorite thing. Thank you for every laugh, every late-night conversation, and every bit of warmth you bring into my life. May this year bring you gentle mornings and unforgettable milestones.',
  'Another trip around the sun and you somehow shine even brighter! I put this little starlight keepsake together so you always remember how deeply appreciated you are. Make a big wish tonight—you deserve every bit of happiness coming your way.',
];

export const STARLIGHT_DEFAULT_DATA: StarlightData = {
  recipientName: '',
  senderName: '',
  age: null,
  cake: 'strawberry-blush',
  balloons: ['', '', '', '', ''],
  photos: [],
  letter: '',
};

export const STARLIGHT_MANIFEST: TemplateManifest = {
  id: 'birthday-starlight-keepsake-v1',
  slug: 'birthday-starlight-keepsake',
  templateKey: 'starlight',
  name: 'Starlight Birthday Keepsake',
  description:
    'A 9-scene interactive birthday journey with Cupid’s bow entry, blooming heart tree, custom cake wish, 5 poppable affirmation balloons, fairy-light photo gallery, and wax-sealed letter.',
  category: 'birthday',
  version: '1.0.0',
  mediaRequirements: {
    maxCustomerPhotos: 5,
    maxFileSizeBytes: 5 * 1024 * 1024,
    acceptedMimeTypes: ['image/jpeg', 'image/png', 'image/webp'],
    captionMaxLength: 60,
  },
  steps: [
    {
      id: 'star',
      order: 1,
      title: 'The Star',
      subtitle: 'Who are we celebrating tonight?',
      fields: [
        { key: 'recipientName', label: 'Recipient Name', type: 'text', required: true, minLength: 1, maxLength: 30 },
        { key: 'senderName', label: 'Sender Name', type: 'text', required: true, minLength: 1, maxLength: 30 },
        { key: 'age', label: 'Turning Age (Optional)', type: 'number', required: false, min: 1, max: 120 },
      ],
    },
    {
      id: 'cake',
      order: 2,
      title: 'The Cake',
      subtitle: 'Choose their birthday cake flavor',
      fields: [
        { key: 'cake', label: 'Cake Variant', type: 'card-select', required: true },
      ],
    },
    {
      id: 'balloons',
      order: 3,
      title: 'Balloons',
      subtitle: 'Write 5 affirmations they will pop one by one',
      fields: [
        { key: 'balloons', label: '5 Balloon Affirmations', type: 'text-array', required: true, minItems: 5, maxItems: 5, minLength: 2, maxLength: 50 },
      ],
    },
    {
      id: 'photos',
      order: 4,
      title: 'Photos',
      subtitle: 'Optional 0–5 memory photos with captions',
      fields: [
        { key: 'photos', label: 'Memory Gallery', type: 'image-gallery', required: false, maxItems: 5, maxFileSizeBytes: 5 * 1024 * 1024, acceptedMimeTypes: ['image/jpeg', 'image/png', 'image/webp'] },
      ],
    },
    {
      id: 'letter',
      order: 5,
      title: 'The Letter',
      subtitle: 'Seal your birthday note with wax',
      fields: [
        { key: 'letter', label: 'Personal Birthday Letter', type: 'textarea', required: true, minLength: 10, maxLength: 500 },
      ],
    },
  ],
  scenes: [
    { id: 'cupid-gate', order: 1, title: "Cupid's Bow Entry Gate" },
    { id: 'kinetic-type', order: 2, title: 'Kinetic Birthday Typography' },
    { id: 'heart-tree', order: 3, title: 'Blooming Heart Tree' },
    { id: 'cake-wish', order: 4, title: 'Cake & Candle Wish' },
    { id: 'balloon-pops', order: 5, title: 'Five Interactive Balloon Pops' },
    { id: 'memory-gallery', order: 6, title: 'Fairy-Light Memory Gallery', optional: true, skipCondition: 'photos.length === 0' },
    { id: 'wax-letter', order: 7, title: 'Wax-Sealed Personal Letter' },
    { id: 'surprise-video', order: 8, title: 'Balloon-Suspended Surprise Video' },
    { id: 'grand-finale', order: 9, title: 'Grand Finale' },
  ],
  systemAssets: [
    { key: 'cake-midnight-chocolate', label: 'Midnight Chocolate Cake SVG', kind: 'svg', path: 'inline://starlight/cake-chocolate', replaceable: false, fallbackDescription: 'Built-in vector cake illustration' },
    { key: 'cake-strawberry-blush', label: 'Strawberry Blush Cake SVG', kind: 'svg', path: 'inline://starlight/cake-strawberry', replaceable: false, fallbackDescription: 'Built-in vector cake illustration' },
    { key: 'cake-vanilla-gold', label: 'Vanilla Gold Cake SVG', kind: 'svg', path: 'inline://starlight/cake-vanilla', replaceable: false, fallbackDescription: 'Built-in vector cake illustration' },
    { key: 'cupid-bow', label: 'Cupid Bow & Heart Artwork', kind: 'svg', path: 'inline://starlight/cupid-bow', replaceable: false, fallbackDescription: 'Built-in interactive SVG bow' },
    { key: 'heart-tree', label: 'Procedural Heart Tree', kind: 'canvas', path: 'inline://starlight/heart-tree', replaceable: false, fallbackDescription: 'Procedural SVG/Canvas heart canopy' },
    { key: 'surprise-video', label: 'Balloon-Suspended Surprise Video', kind: 'video', path: '/assets/starlight/surprise-video.mp4', replaceable: true, fallbackDescription: 'Graceful animated starlight celebration scene when MP4 is absent or blocked' },
    { key: 'birthday-music', label: 'Starlight Background Music', kind: 'audio', path: '/assets/starlight/birthday-theme.mp3', replaceable: true, fallbackDescription: 'Gesture-unlocked Web Audio synthesized birthday chime when MP3 is absent' },
    { key: 'finale-mascot', label: 'Grand Finale Mascot SVG', kind: 'svg', path: 'inline://starlight/finale-mascot', replaceable: false, fallbackDescription: 'Built-in SmoochPage starlight mascot' },
  ],
};

export function validateStarlightStep(step: number, data: StarlightData): string | null {
  if (step === 1) {
    const rec = data.recipientName.trim();
    const snd = data.senderName.trim();
    if (rec.length < 1 || rec.length > 30) {
      return 'Recipient name must be 1–30 characters.';
    }
    if (snd.length < 1 || snd.length > 30) {
      return 'Sender name must be 1–30 characters.';
    }
    if (data.age !== null && data.age !== undefined && data.age !== ('' as unknown)) {
      const n = Number(data.age);
      if (!Number.isInteger(n) || n < 1 || n > 120) {
        return 'Turning age must be a whole number between 1 and 120.';
      }
    }
    return null;
  }

  if (step === 2) {
    const valid = STARLIGHT_CAKES.some((c) => c.id === data.cake);
    return valid ? null : 'Please select one of the three cake variants.';
  }

  if (step === 3) {
    if (!Array.isArray(data.balloons) || data.balloons.length !== 5) {
      return 'Please provide exactly 5 balloon affirmations.';
    }
    for (let i = 0; i < 5; i++) {
      const msg = (data.balloons[i] || '').trim();
      if (msg.length < 2 || msg.length > 50) {
        return `Balloon #${i + 1} must be 2–50 characters.`;
      }
    }
    return null;
  }

  if (step === 4) {
    if (data.photos.length > 5) {
      return 'Maximum 5 photos allowed.';
    }
    for (const p of data.photos) {
      if (p.uploading) return 'Please wait for photo uploads to finish.';
      if ((p.caption || '').length > 60) return 'Photo captions must be 60 characters or fewer.';
    }
    return null;
  }

  if (step === 5) {
    const len = data.letter.trim().length;
    if (len < 10 || len > 500) {
      return 'Your birthday letter must be 10–500 characters.';
    }
    return null;
  }

  return null;
}

export function hasDuplicateParagraphs(letter: string): boolean {
  const paragraphs = letter
    .split(/\n+/)
    .map((p) => p.trim().toLowerCase())
    .filter((p) => p.length > 8);
  return new Set(paragraphs).size < paragraphs.length;
}
