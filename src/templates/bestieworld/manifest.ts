import type { TemplateManifest } from '../types';

export type BestieWorldTheme = 'original' | 'lavender' | 'ocean';

export interface BestieMemory {
  id: string;
  date: string;
  title: string;
  note: string;
}

export interface BestieQuizQuestion {
  question: string;
  options: string[];
  correctIndex: number;
}

export interface BestieWorldData {
  [key: string]: unknown;
  recipientName: string;
  senderName: string;
  theme: BestieWorldTheme;
  welcomeLine: string;
  memories: BestieMemory[];
  quiz: BestieQuizQuestion[];
  jarNotes: string[];
  closingMessage: string;
  passcode: string;
  musicTrack: 'sunny-ukulele' | 'warm-piano' | 'silent';
}

export const BESTIEWORLD_THEMES: Record<
  BestieWorldTheme,
  { label: string; bg: string; accent: string }
> = {
  original: {
    label: 'Cotton Candy',
    bg: 'linear-gradient(135deg, #FCE7F3 0%, #EDE9FE 50%, #E0F2FE 100%)',
    accent: '#EC4899',
  },
  lavender: {
    label: 'Lavender Dream',
    bg: 'linear-gradient(135deg, #EDE9FE 0%, #F3E8FF 50%, #FCE7F3 100%)',
    accent: '#8B5CF6',
  },
  ocean: {
    label: 'Ocean Breeze',
    bg: 'linear-gradient(135deg, #E0F2FE 0%, #ECFEFF 50%, #DCFCE7 100%)',
    accent: '#0EA5E9',
  },
};

export const BESTIEWORLD_DEFAULT_DATA: BestieWorldData = {
  recipientName: 'Riya',
  senderName: 'Aanya',
  theme: 'original',
  welcomeLine: 'I made a tiny world just for you. Come in?',
  memories: [
    { id: 'bm_1', date: 'Day 1', title: 'Instant Besties', note: 'How we went from strangers to sharing everything in 48 hours.' },
    { id: 'bm_2', date: 'Late Night', title: '2 AM Voice Notes', note: 'Turning every mini crisis into a 40-minute comedy podcast.' },
    { id: 'bm_3', date: 'Weekend', title: 'Chai & Gossip Runs', note: 'No plan, zero budget, and still the best day of the month.' },
    { id: 'bm_4', date: 'Always', title: 'My Safe Space', note: 'The one person I never have to explain myself to.' },
  ],
  quiz: [
    {
      question: 'What is our undisputed go-to comfort food?',
      options: ['Cheese Maggi', 'Cold Coffee & Fries', 'Momos', 'Pizza'],
      correctIndex: 1,
    },
    {
      question: 'Who is always late when we plan to meet?',
      options: ['Definitely me', 'Definitely you', 'Both of us', 'Neither (lie)'],
      correctIndex: 2,
    },
    {
      question: 'How long does a "quick 5 min call" usually last?',
      options: ['5 minutes', '15 minutes', '1+ hour minimum', 'Never ends'],
      correctIndex: 2,
    },
  ],
  jarNotes: [
    'Thank you for always hyping me up before big days.',
    'Thank you for never judging my terrible decisions.',
    'Thank you for sending memes when I am having a rough day.',
    'Thank you for being my unpaid therapist since forever.',
  ],
  closingMessage: 'No matter where life takes us, you are stuck with me as your bestie forever!',
  passcode: '',
  musicTrack: 'sunny-ukulele',
};

export function validateBestieWorldStep(step: number, data: BestieWorldData): string | null {
  if (step === 1) {
    if (!data.recipientName.trim()) return 'Please enter your bestie’s name.';
    if (!data.senderName.trim()) return 'Please enter your name.';
  }
  if (step === 2) {
    if (data.memories.length < 2 || data.memories.some((m) => !m.title.trim() || !m.note.trim())) {
      return 'Please complete at least 2 memory cards.';
    }
  }
  if (step === 3) {
    if (data.jarNotes.filter((n) => n.trim()).length < 2) {
      return 'Please add at least 2 Thank-You Jar notes.';
    }
    if (data.closingMessage.trim().length < 5) {
      return 'Please write a closing note (at least 5 characters).';
    }
  }
  return null;
}

export const BESTIEWORLD_MANIFEST: TemplateManifest = {
  id: 'bestie-world-friendship-v1',
  slug: 'bestie-world-friendship',
  templateKey: 'bestieworld',
  name: 'Bestie World Friendship',
  description:
    'Kawaii pastel best-friend world with memory cards, a 3-question bestie quiz, interactive Thank-You Jar, and virtual hug finale.',
  category: 'friendship',
  version: '1.0.0',
  steps: [
    {
      id: 'names-theme',
      order: 1,
      title: 'Bestie Names & Pastel Mood',
      subtitle: 'Recipient, sender & world theme',
      fields: [
        { key: 'recipientName', label: 'To', type: 'text', required: true, maxLength: 40 },
        { key: 'senderName', label: 'From', type: 'text', required: true, maxLength: 40 },
      ],
    },
    {
      id: 'memories-quiz',
      order: 2,
      title: 'Memory Cards & Quiz',
      subtitle: 'Friendship highlights & trivia',
      fields: [],
    },
    {
      id: 'jar-closing',
      order: 3,
      title: 'Thank-You Jar & PIN',
      subtitle: 'Appreciation notes & closing hug',
      fields: [
        { key: 'closingMessage', label: 'Closing Note', type: 'textarea', required: true, maxLength: 600 },
      ],
    },
  ],
  scenes: [
    { id: 'welcome', order: 1, title: 'Enter Our World Gate' },
    { id: 'memories', order: 2, title: 'Bestie Memory Cards' },
    { id: 'quiz', order: 3, title: 'Bestie Trivia Quiz' },
    { id: 'jar', order: 4, title: 'Thank-You Jar' },
    { id: 'hug', order: 5, title: 'Virtual Bestie Hug Finale' },
  ],
  mediaRequirements: {
    maxCustomerPhotos: 0,
    maxFileSizeBytes: 5 * 1024 * 1024,
    acceptedMimeTypes: ['image/jpeg', 'image/png', 'image/webp'],
    captionMaxLength: 60,
  },
  systemAssets: [],
};
