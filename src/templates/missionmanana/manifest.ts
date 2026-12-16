import type { TemplateManifest } from '../types';

export type MissionMananaTheme = 'plum' | 'pink' | 'blue' | 'green';

export interface MissionMananaData {
  [key: string]: unknown;
  recipientName: string;
  senderName: string;
  theme: MissionMananaTheme;
  doorSign: string;
  mistakeLine: string;
  couponTitle: string;
  couponNote: string;
  promises: string[];
  maafiLetter: string;
  passcode: string;
  musicTrack: 'soft-guitar' | 'warm-piano' | 'silent';
}

export const MISSIONMANANA_THEMES: Record<
  MissionMananaTheme,
  { label: string; bg: string; isDark: boolean; accent: string }
> = {
  plum: { label: 'Midnight Plum', bg: '#1D1433', isDark: true, accent: '#EC4899' },
  pink: { label: 'Blush Rose', bg: '#FFF5F7', isDark: false, accent: '#E11D48' },
  blue: { label: 'Calm Sky', bg: '#EFF6FF', isDark: false, accent: '#2563EB' },
  green: { label: 'Sage Mint', bg: '#ECFDF5', isDark: false, accent: '#059669' },
};

export const MISSIONMANANA_DEFAULT_DATA: MissionMananaData = {
  recipientName: 'Riya',
  senderName: 'Aarav',
  theme: 'plum',
  doorSign: 'Naraz hoon · disturb mat karo',
  mistakeLine: 'Pata hai meri galti thi. Bas teen baar knock karne do.',
  couponTitle: '1x Momos + Ice Cream Treat',
  couponNote: 'Valid anytime, anywhere — no excuses allowed!',
  promises: [
    'Gussa aaye toh pehle sununga, phir bolunga.',
    'Tumhari chhoti baatein bhi yaad rakhunga.',
    'Ladai kitni bhi ho, raat se pehle sulah.',
  ],
  maafiLetter:
    'Sach bolun toh tumhare bina ek ghanta bhi ajeeb lagta hai.\n\nJo bhi hua uske liye dil se sorry. Ab please smile kar do — kaan pakad ke maafi maang raha hoon!',
  passcode: '',
  musicTrack: 'soft-guitar',
};

export function validateMissionMananaStep(step: number, data: MissionMananaData): string | null {
  if (step === 1) {
    if (!data.recipientName.trim()) return 'Please enter recipient name.';
    if (!data.senderName.trim()) return 'Please enter your name.';
  }
  if (step === 2) {
    if (!data.couponTitle.trim()) return 'Please enter an apology coupon title.';
    if (data.promises.filter((p) => p.trim()).length < 2) {
      return 'Please add at least 2 promises.';
    }
  }
  if (step === 3) {
    if (data.maafiLetter.trim().length < 5) {
      return 'Please write a short Maafi Patra (at least 5 characters).';
    }
  }
  return null;
}

export const MISSIONMANANA_MANIFEST: TemplateManifest = {
  id: 'mission-manana-apology-v1',
  slug: 'mission-manana-apology',
  templateKey: 'missionmanana',
  name: 'Mission Manana Apology',
  description:
    'Hinglish interactive apology: knock on the door, clear angry clouds, claim an apology coupon, do uthak-baithak, flip promises & Maafi Patra.',
  category: 'apology',
  version: '1.0.0',
  steps: [
    {
      id: 'names-door',
      order: 1,
      title: 'Names & Door Sign',
      subtitle: 'Recipient, sender & colour mood',
      fields: [
        { key: 'recipientName', label: 'To', type: 'text', required: true, maxLength: 40 },
        { key: 'senderName', label: 'From', type: 'text', required: true, maxLength: 40 },
      ],
    },
    {
      id: 'coupon-promises',
      order: 2,
      title: 'Inaam Coupon & Vaade',
      subtitle: 'Peace-offering treat & 3 promises',
      fields: [],
    },
    {
      id: 'maafi-letter',
      order: 3,
      title: 'Maafi Patra & PIN',
      subtitle: 'Heartfelt Hinglish apology note',
      fields: [
        { key: 'maafiLetter', label: 'Maafi Patra', type: 'textarea', required: true, maxLength: 1000 },
      ],
    },
  ],
  scenes: [
    { id: 'door', order: 1, title: 'Darwaza Toh Kholo' },
    { id: 'clouds', order: 2, title: 'Gusse Ke Baadal' },
    { id: 'coupon', order: 3, title: 'Chhota Sa Inaam' },
    { id: 'uthak', order: 4, title: 'Kaan Pakad Ke Sorry' },
    { id: 'promises', order: 5, title: 'Vaadon Ka Dabba & Maafi Patra' },
    { id: 'verdict', order: 6, title: 'Faisla Tumhare Haath Mein' },
  ],
  mediaRequirements: {
    maxCustomerPhotos: 0,
    maxFileSizeBytes: 5 * 1024 * 1024,
    acceptedMimeTypes: ['image/jpeg', 'image/png', 'image/webp'],
    captionMaxLength: 60,
  },
  systemAssets: [],
};
