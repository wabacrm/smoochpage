import type { TemplateManifest } from '../types';

export type DilSeFmTheme = 'pastel' | 'midnight' | 'mint';

export interface DilSeFmStation {
  freq: string;
  label: string;
  dedication: string;
}

export interface DilSeFmData {
  [key: string]: unknown;
  recipientName: string;
  senderName: string;
  rjName: string;
  theme: DilSeFmTheme;
  stations: DilSeFmStation[];
  secretMessage: string;
  passcode: string;
  musicTrack: 'lofi-radio' | 'warm-acoustic' | 'silent';
}

export const DILSEFM_THEMES: Record<
  DilSeFmTheme,
  { label: string; bg: string; isDark: boolean; accent: string }
> = {
  pastel: {
    label: 'Pastel Retro',
    bg: 'linear-gradient(180deg, #F3E8FF 0%, #FCE7F3 50%, #FFEDD5 100%)',
    isDark: false,
    accent: '#E11D48',
  },
  mint: {
    label: 'Mint Breeze',
    bg: 'linear-gradient(180deg, #ECFEFF 0%, #DCFCE7 100%)',
    isDark: false,
    accent: '#0D9488',
  },
  midnight: {
    label: 'Late Night FM',
    bg: 'linear-gradient(180deg, #1E1B4B 0%, #31103C 100%)',
    isDark: true,
    accent: '#FB7185',
  },
};

export const DILSEFM_DEFAULT_DATA: DilSeFmData = {
  recipientName: 'Aanya',
  senderName: 'Aarav',
  rjName: 'RJ Aarav',
  theme: 'pastel',
  stations: [
    {
      freq: '91.1',
      label: '91.1 · Morning Chai',
      dedication: 'Good morning Aanya! Here is your daily reminder that your smile makes every morning brighter.',
    },
    {
      freq: '94.3',
      label: '94.3 · Late Drives',
      dedication: 'Playing our favorite 11 PM playlist in my head — still waiting for our next long drive.',
    },
    {
      freq: '98.3',
      label: '98.3 · Little Things',
      dedication: 'Dedicated to the way you get excited over small surprises and terrible jokes.',
    },
    {
      freq: '104.8',
      label: '104.8 · Always Us',
      dedication: 'No matter how busy the day gets, you are always my favorite frequency to tune into.',
    },
  ],
  secretMessage:
    'You unlocked 143.0 FM — our secret station! Thank you for being my favorite person on every single channel.',
  passcode: '',
  musicTrack: 'lofi-radio',
};

export function validateDilSeFmStep(step: number, data: DilSeFmData): string | null {
  if (step === 1) {
    if (!data.recipientName.trim()) return 'Please enter the listener name.';
    if (!data.senderName.trim()) return 'Please enter your name.';
  }
  if (step === 2) {
    if (data.stations.length < 3 || data.stations.some((s) => !s.dedication.trim())) {
      return 'Please write a dedication for every radio station.';
    }
  }
  if (step === 3) {
    if (data.secretMessage.trim().length < 5) {
      return 'Please write a secret 143.0 FM message (at least 5 characters).';
    }
  }
  return null;
}

export const DILSEFM_MANIFEST: TemplateManifest = {
  id: 'dil-se-fm-dedication-v1',
  slug: 'dil-se-fm-dedication',
  templateKey: 'dilsefm',
  name: 'Dil Se FM Dedication',
  description:
    'Retro pastel FM radio tuner with 4 interactive stations (91.1, 94.3, 98.3, 104.8) unlocking Secret Station 143.0 FM.',
  category: 'romance',
  version: '1.0.0',
  steps: [
    {
      id: 'names-rj',
      order: 1,
      title: 'Listener, RJ & Radio Mood',
      subtitle: 'Names, RJ persona & palette',
      fields: [
        { key: 'recipientName', label: 'To', type: 'text', required: true, maxLength: 40 },
        { key: 'senderName', label: 'From', type: 'text', required: true, maxLength: 40 },
      ],
    },
    {
      id: 'stations',
      order: 2,
      title: '4 FM Station Dedications',
      subtitle: '91.1, 94.3, 98.3 & 104.8',
      fields: [],
    },
    {
      id: 'secret-143',
      order: 3,
      title: 'Secret Station 143.0 & PIN',
      subtitle: 'Final unlocked broadcast',
      fields: [
        { key: 'secretMessage', label: '143.0 FM Message', type: 'textarea', required: true, maxLength: 600 },
      ],
    },
  ],
  scenes: [
    { id: 'tuner', order: 1, title: 'Interactive FM Radio Tuner' },
    { id: 'secret', order: 2, title: 'Secret Station 143.0 FM' },
  ],
  mediaRequirements: {
    maxCustomerPhotos: 0,
    maxFileSizeBytes: 5 * 1024 * 1024,
    acceptedMimeTypes: ['image/jpeg', 'image/png', 'image/webp'],
    captionMaxLength: 60,
  },
  systemAssets: [],
};
