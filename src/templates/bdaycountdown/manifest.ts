import type { TemplateManifest } from '../types';

export type BdayCountdownTheme = 'blush' | 'peach' | 'midnight' | 'lavender';

export interface CountdownDayItem {
  day: number;
  title: string;
  revealType: 'gift' | 'scratch' | 'envelope' | 'balloon' | 'polaroid';
  message: string;
  photoUrl?: string;
}

export interface BdayCountdownData {
  [key: string]: unknown;
  recipientName: string;
  senderName: string;
  birthdayDate: string;
  theme: BdayCountdownTheme;
  introLine: string;
  days: CountdownDayItem[];
  finaleTitle: string;
  finaleLetter: string;
  passcode: string;
  musicTrack: 'warm-chime' | 'party-sparkle' | 'silent';
}

export const BDAYCOUNTDOWN_THEMES: Record<
  BdayCountdownTheme,
  { label: string; bg: string; isDark: boolean; accent: string }
> = {
  blush: { label: 'Blush Cream', bg: '#FFF7F5', isDark: false, accent: '#E11D48' },
  peach: { label: 'Warm Peach', bg: '#FFF6EB', isDark: false, accent: '#EA580C' },
  lavender: { label: 'Soft Lilac', bg: '#F6F3FF', isDark: false, accent: '#7C3AED' },
  midnight: { label: 'Starry Night', bg: '#181430', isDark: true, accent: '#FB7185' },
};

export const BDAYCOUNTDOWN_DEFAULT_DATA: BdayCountdownData = {
  recipientName: 'Riya',
  senderName: 'Aarav',
  birthdayDate: '2026-12-25',
  theme: 'blush',
  introLine: 'Aarav made a 7-day birthday countdown of little surprises for you.',
  days: [
    { day: 1, title: 'Day 1 · Warm-up', revealType: 'gift', message: '7 days until your favorite person (me) spoils you endlessly.' },
    { day: 2, title: 'Day 2 · Sweet Note', revealType: 'envelope', message: 'Your laugh is still my favorite sound in the entire world.' },
    { day: 3, title: 'Day 3 · Lucky Scratch', revealType: 'scratch', message: 'Coupon unlocked: one guilt-free dessert run anytime you say.' },
    { day: 4, title: 'Day 4 · Wish Pop', revealType: 'balloon', message: 'Halfway to your birthday! Wishing you the calmest, happiest week.' },
    { day: 5, title: 'Day 5 · Memory', revealType: 'polaroid', message: 'Every ordinary hangout with you turns into my favorite story.' },
    { day: 6, title: 'Day 6 · Almost 12', revealType: 'gift', message: 'Tomorrow is all about you. Get ready for cake & candles!' },
    { day: 7, title: 'Day 7 · Birthday Eve', revealType: 'envelope', message: 'One sleep left before your Grand Birthday Finale unlocks!' },
  ],
  finaleTitle: 'Happy Birthday, Riya!',
  finaleLetter:
    'Seven days of little reminders could never cover how grateful I am for you. Blow out the candles, make your biggest wish, and have the happiest birthday ever!',
  passcode: '',
  musicTrack: 'warm-chime',
};

export function validateBdayCountdownStep(step: number, data: BdayCountdownData): string | null {
  if (step === 1) {
    if (!data.recipientName.trim()) return 'Please enter the recipient name.';
    if (!data.senderName.trim()) return 'Please enter your name.';
  }
  if (step === 2) {
    if (!Array.isArray(data.days) || data.days.length < 3) {
      return 'Please include at least 3 countdown days.';
    }
    if (data.days.some((d) => !d.message.trim())) {
      return 'Please write a surprise message for every countdown day.';
    }
  }
  if (step === 3) {
    if (data.finaleLetter.trim().length < 5) {
      return 'Please write a Grand Finale birthday letter (at least 5 characters).';
    }
  }
  return null;
}

export const BDAYCOUNTDOWN_MANIFEST: TemplateManifest = {
  id: 'birthday-countdown-v1',
  slug: 'birthday-countdown',
  templateKey: 'bdaycountdown',
  name: 'Birthday Countdown',
  description:
    'Interactive 7-day birthday advent calendar with daily surprise cards (gift box, envelope, scratch, balloon & Polaroid) leading to a cake & candles Grand Finale.',
  category: 'birthday',
  version: '1.0.0',
  steps: [
    {
      id: 'names-date',
      order: 1,
      title: 'Names, Date & Mood',
      subtitle: 'Recipient, birthday date & palette',
      fields: [
        { key: 'recipientName', label: 'To', type: 'text', required: true, maxLength: 40 },
        { key: 'senderName', label: 'From', type: 'text', required: true, maxLength: 40 },
        { key: 'birthdayDate', label: 'Birthday Date', type: 'text', required: false },
      ],
    },
    {
      id: 'daily-surprises',
      order: 2,
      title: '7 Daily Surprises',
      subtitle: 'One mini-reveal for each countdown day',
      fields: [],
    },
    {
      id: 'grand-finale',
      order: 3,
      title: 'Grand Finale & PIN',
      subtitle: 'Birthday cake message & optional lock',
      fields: [
        { key: 'finaleTitle', label: 'Finale Heading', type: 'text', required: true, maxLength: 80 },
        { key: 'finaleLetter', label: 'Finale Letter', type: 'textarea', required: true, maxLength: 1000 },
      ],
    },
  ],
  scenes: [
    { id: 'gift-gate', order: 1, title: 'Gift Box Cover' },
    { id: 'calendar-grid', order: 2, title: '7-Day Countdown Calendar' },
    { id: 'cake-finale', order: 3, title: 'Birthday Cake & Candles Finale' },
  ],
  mediaRequirements: {
    maxCustomerPhotos: 3,
    maxFileSizeBytes: 5 * 1024 * 1024,
    acceptedMimeTypes: ['image/jpeg', 'image/png', 'image/webp'],
    captionMaxLength: 60,
  },
  systemAssets: [],
};
