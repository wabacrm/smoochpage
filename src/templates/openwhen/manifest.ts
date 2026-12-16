import type { TemplateManifest } from '../types';

export type OpenWhenThemeId = 'kraft' | 'blush' | 'midnight';
export type OpenWhenMusicTrack = 'warm-acoustic' | 'soft-piano' | 'rainy-lofi' | 'silent';

export interface OpenWhenLetterItem {
  id: string;
  prompt: string;
  body: string;
  unlockDate?: string;
}

export type OpenWhenDraftData = {
  recipientName: string;
  senderName: string;
  theme: OpenWhenThemeId;
  introNote: string;
  closingNote: string;
  passcode: string;
  musicTrack: OpenWhenMusicTrack;
  letters: OpenWhenLetterItem[];
};

export const OPENWHEN_THEMES: {
  id: OpenWhenThemeId;
  label: string;
  subtitle: string;
  swatch: string;
  sealColor: string;
}[] = [
  { id: 'kraft', label: 'Kraft', subtitle: 'Brown paper, red wax, twine', swatch: '#B8956A', sealColor: '#B91C1C' },
  { id: 'blush', label: 'Blush', subtitle: 'Soft pink, gold wax, satin', swatch: '#FCE7F3', sealColor: '#D97706' },
  { id: 'midnight', label: 'Midnight', subtitle: 'Navy paper, silver ink, stars', swatch: '#17203A', sealColor: '#94A3B8' },
];

export const OPENWHEN_MUSIC_TRACKS: { id: OpenWhenMusicTrack; label: string; desc: string }[] = [
  { id: 'warm-acoustic', label: 'Warm Acoustic', desc: 'Gentle golden-hour chords' },
  { id: 'soft-piano', label: 'Soft Piano', desc: 'Slow letter-reading melody' },
  { id: 'rainy-lofi', label: 'Rainy Lo-Fi', desc: 'Cozy late-night chime' },
  { id: 'silent', label: 'No Music', desc: 'Paper & seal interaction only' },
];

export const OPENWHEN_DEFAULT_DATA: OpenWhenDraftData = {
  recipientName: 'Aanya',
  senderName: 'Kabir',
  theme: 'kraft',
  introNote: '5 sealed letters for the days I cannot be right next to you. Untie the ribbon and open each one only when the moment arrives.',
  closingNote: 'Whether you opened one letter or all of them, remember that you are always my favourite person to come home to.',
  passcode: '',
  musicTrack: 'warm-acoustic',
  letters: [
    {
      id: 'ltr_1',
      prompt: 'Open when you miss me',
      body: 'Close your eyes for five seconds and picture me smiling at my phone because you just crossed my mind. Distance is temporary — call me whenever you want, even if it is 2 AM.',
    },
    {
      id: 'ltr_2',
      prompt: 'Open when we fight',
      body: 'Even on the days we disagree, I am still on your team. Take a deep breath, drink some water, and remember that us matters way more than any argument.',
    },
    {
      id: 'ltr_3',
      prompt: "Open when you can't sleep",
      body: 'Put your phone face down after reading this, pull the blanket up to your chin, and count three good things about today. I am sending you the warmest virtual hug.',
    },
    {
      id: 'ltr_4',
      prompt: 'Open when you doubt yourself',
      body: 'I have watched you handle things most people would give up on. You are kinder, stronger, and more capable than you give yourself credit for — always.',
    },
    {
      id: 'ltr_5',
      prompt: 'Open when you need a smile',
      body: 'Remember that random inside joke we could not stop laughing at? Consider this your official voucher for one spontaneous ice-cream run together.',
    },
  ],
};

export function validateOpenWhenStep(step: number, draft: OpenWhenDraftData): string | null {
  if (step === 1) {
    if (draft.recipientName.trim().length < 1) return 'Please enter recipient name.';
    if (draft.senderName.trim().length < 1) return 'Please enter your name.';
  }
  if (step === 2) {
    if (draft.letters.length < 3 || draft.letters.length > 20) {
      return 'Open When Letters requires between 3 and 20 envelopes.';
    }
    for (let i = 0; i < draft.letters.length; i++) {
      const l = draft.letters[i];
      if (l.prompt.trim().length < 3) return `Envelope #${i + 1} needs a title (min 3 characters).`;
      if (l.body.trim().length < 5) return `Envelope #${i + 1} needs a letter message (min 5 characters).`;
    }
  }
  if (step === 3) {
    if (draft.closingNote.trim().length < 5) return 'Please write a short closing note.';
  }
  return null;
}

export const OPENWHEN_MANIFEST: TemplateManifest = {
  id: 'open-when-letters-v1',
  slug: 'open-when-letters',
  templateKey: 'openwhen',
  name: 'Open When Letters',
  description: 'Ribbon-tied bundle of 3–20 wax-sealed envelopes with Kraft/Blush/Midnight stationery, optional unlock dates & closing reply.',
  category: 'romance',
  version: '1.0.0',
  steps: [
    {
      id: 'cover-names',
      order: 1,
      title: 'Who & Cover Note',
      subtitle: 'Recipient, sender & ribbon-bundle note',
      fields: [
        { key: 'recipientName', label: 'To', type: 'text', required: true, maxLength: 24 },
        { key: 'senderName', label: 'From', type: 'text', required: true, maxLength: 24 },
        { key: 'introNote', label: 'Bundle intro', type: 'textarea', required: false, maxLength: 280 },
      ],
    },
    {
      id: 'sealed-letters',
      order: 2,
      title: 'Your Sealed Letters',
      subtitle: '3–20 envelopes with optional unlock dates',
      fields: [
        { key: 'letters', label: 'Letters', type: 'custom', required: true, minItems: 3, maxItems: 20 },
      ],
    },
    {
      id: 'theme-closing',
      order: 3,
      title: 'Stationery, Music & Closing',
      subtitle: 'Paper theme, soundtrack & last note',
      fields: [
        { key: 'theme', label: 'Paper theme', type: 'card-select', required: true },
        { key: 'musicTrack', label: 'Music', type: 'card-select', required: true },
        { key: 'closingNote', label: 'Closing note', type: 'textarea', required: true, maxLength: 400 },
      ],
    },
  ],
  scenes: [
    { id: 'ribbon-bundle', order: 1, title: 'Ribbon-Tied Bundle Cover' },
    { id: 'letters-board', order: 2, title: 'Sealed Envelopes Board' },
    { id: 'letter-reader', order: 3, title: 'Wax-Seal Break & Letter View' },
    { id: 'closing-note', order: 4, title: 'Closing Note & Quick Reply' },
  ],
  mediaRequirements: {
    maxCustomerPhotos: 0,
    maxFileSizeBytes: 0,
    acceptedMimeTypes: [],
    captionMaxLength: 0,
  },
  systemAssets: [
    { key: 'stationery', label: 'Kraft, Blush & Midnight Envelopes', kind: 'svg', path: 'inline://openwhen/envelopes', replaceable: false, fallbackDescription: 'CSS/SVG tactile stationery' },
    { key: 'music', label: 'Synthesized Letter Soundtrack', kind: 'audio', path: 'inline://openwhen/webaudio', replaceable: false, fallbackDescription: 'Gesture-unlocked Web Audio melody' },
  ],
};
