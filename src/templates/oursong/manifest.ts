import type { TemplateManifest } from '../types';

export type OurSongTheme = 'plum' | 'midnight' | 'rose';

export interface OurSongFrame {
  id: string;
  caption: string;
  photoUrl: string;
}

export interface OurSongData {
  [key: string]: unknown;
  recipientName: string;
  senderName: string;
  songTitle: string;
  theme: OurSongTheme;
  frames: OurSongFrame[];
  dedicationNote: string;
  passcode: string;
  musicTrack: 'warm-vinyl' | 'soft-piano' | 'silent';
}

export const OURSONG_THEMES: Record<
  OurSongTheme,
  { label: string; bg: string; accent: string }
> = {
  plum: {
    label: 'Velvet Plum',
    bg: 'linear-gradient(180deg, #3B0734 0%, #19051A 100%)',
    accent: '#FB7185',
  },
  midnight: {
    label: 'Midnight Vinyl',
    bg: 'linear-gradient(180deg, #1E1B4B 0%, #090A1A 100%)',
    accent: '#A78BFA',
  },
  rose: {
    label: 'Crimson Rose',
    bg: 'linear-gradient(180deg, #4C0519 0%, #1F040E 100%)',
    accent: '#F43F5E',
  },
};

const SVG_SONG_1 =
  'data:image/svg+xml;utf8,' +
  encodeURIComponent(
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 400"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#FB7185"/><stop offset="100%" stop-color="#C084FC"/></linearGradient></defs><rect width="400" height="400" fill="url(#g)"/><text x="200" y="218" text-anchor="middle" font-size="88">🎶</text></svg>'
  );

const SVG_SONG_2 =
  'data:image/svg+xml;utf8,' +
  encodeURIComponent(
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 400"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#F59E0B"/><stop offset="100%" stop-color="#EC4899"/></linearGradient></defs><rect width="400" height="400" fill="url(#g)"/><text x="200" y="218" text-anchor="middle" font-size="88">🌅</text></svg>'
  );

const SVG_SONG_3 =
  'data:image/svg+xml;utf8,' +
  encodeURIComponent(
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 400"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#6366F1"/><stop offset="100%" stop-color="#EC4899"/></linearGradient></defs><rect width="400" height="400" fill="url(#g)"/><text x="200" y="218" text-anchor="middle" font-size="88">💖</text></svg>'
  );

export const OURSONG_DEFAULT_DATA: OurSongData = {
  recipientName: 'Aanya',
  senderName: 'Aarav',
  songTitle: 'You Are My Favourite Song',
  theme: 'plum',
  frames: [
    { id: 'f_1', caption: 'Every lyric reminds me of you', photoUrl: SVG_SONG_1 },
    { id: 'f_2', caption: 'Golden hour drives together', photoUrl: SVG_SONG_2 },
    { id: 'f_3', caption: 'My forever favourite track', photoUrl: SVG_SONG_3 },
  ],
  dedicationNote: 'Out of every song in the world, your laugh is still my favourite melody.',
  passcode: '',
  musicTrack: 'warm-vinyl',
};

export function validateOurSongStep(step: number, data: OurSongData): string | null {
  if (step === 1) {
    if (!data.recipientName.trim()) return 'Please enter recipient name.';
    if (!data.senderName.trim()) return 'Please enter your name.';
  }
  if (step === 2) {
    if (data.frames.length < 2) return 'Please include at least 2 photo reel frames.';
  }
  if (step === 3) {
    if (data.dedicationNote.trim().length < 5) {
      return 'Please write a short dedication note (at least 5 characters).';
    }
  }
  return null;
}

export const OURSONG_MANIFEST: TemplateManifest = {
  id: 'you-are-my-favourite-song-v1',
  slug: 'you-are-my-favourite-song',
  templateKey: 'oursong',
  name: 'You Are My Favourite Song',
  description:
    'Spinning vinyl record, now-playing progress bar & multi-photo story reel dedicated to your favourite person.',
  category: 'romance',
  version: '1.0.0',
  steps: [
    {
      id: 'names-track',
      order: 1,
      title: 'Listener, Title & Vinyl Mood',
      subtitle: 'Recipient, song title & colour',
      fields: [
        { key: 'recipientName', label: 'To', type: 'text', required: true, maxLength: 40 },
        { key: 'senderName', label: 'From', type: 'text', required: true, maxLength: 40 },
      ],
    },
    {
      id: 'photo-reel',
      order: 2,
      title: 'Photo Reel Frames',
      subtitle: 'Upload up to 8 memory photos',
      fields: [],
    },
    {
      id: 'dedication-pin',
      order: 3,
      title: 'Dedication & PIN',
      subtitle: 'Closing note & optional lock',
      fields: [
        { key: 'dedicationNote', label: 'Dedication', type: 'textarea', required: true, maxLength: 500 },
      ],
    },
  ],
  scenes: [
    { id: 'vinyl-player', order: 1, title: 'Spinning Vinyl Now-Playing Reel' },
    { id: 'dedication', order: 2, title: 'Closing Dedication Card' },
  ],
  mediaRequirements: {
    maxCustomerPhotos: 8,
    maxFileSizeBytes: 5 * 1024 * 1024,
    acceptedMimeTypes: ['image/jpeg', 'image/png', 'image/webp'],
    captionMaxLength: 60,
  },
  systemAssets: [],
};
