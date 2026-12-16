import type { TemplateManifest } from '../types';

export type MyHeroTheme = 'rooftop' | 'gold' | 'midnight';
export type MyHeroMusicTrack = 'hero-anthem' | 'soft-piano' | 'silent';

export interface MyHeroMedal {
  id: string;
  title: string;
  detail: string;
}

export interface MyHeroData {
  recipientName: string;
  senderName: string;
  theme: MyHeroTheme;
  awardTitle: string;
  awardLine: string;
  medals: MyHeroMedal[];
  skyMessage: string;
  letterBody: string;
  musicTrack: MyHeroMusicTrack;
}

export const MYHERO_DEFAULT_DATA: MyHeroData = {
  recipientName: 'Arjun',
  senderName: 'Meera',
  theme: 'rooftop',
  awardTitle: 'My Hero, Always',
  awardLine: 'Presented for showing up with quiet strength, warmth, and the best chai runs.',
  medals: [
    { id: 'm1', title: 'Calm in Chaos', detail: 'Turns every stressful day into a solvable plan.' },
    { id: 'm2', title: 'Chai & Late Drives', detail: 'Always down for a quick midnight recharge.' },
    { id: 'm3', title: 'Unmatched Loyalty', detail: 'Stands by the people he loves without hesitation.' },
    { id: 'm4', title: 'Silent Protector', detail: 'Takes care of small details nobody else notices.' },
  ],
  skyMessage: 'THANK YOU FOR BEING MY HERO ❤️',
  letterBody:
    'You rarely ask for applause, so tonight I built you an entire rooftop award show. Thank you for being my rock, my calm, and my favourite human.',
  musicTrack: 'hero-anthem',
};

export const MYHERO_THEME_TOKENS: Record<
  MyHeroTheme,
  { label: string; bg: string; stage: string; trophy: string; accent: string; ink: string }
> = {
  rooftop: {
    label: 'Sunset Rooftop',
    bg: 'linear-gradient(180deg, #1E1B4B 0%, #312E81 60%, #7C2D12 100%)',
    stage: '#1E293B',
    trophy: '#FACC15',
    accent: '#F59E0B',
    ink: '#F8FAFC',
  },
  gold: {
    label: 'Black Tie Gold',
    bg: 'linear-gradient(180deg, #09090B 0%, #18181B 100%)',
    stage: '#27272A',
    trophy: '#FDE047',
    accent: '#EAB308',
    ink: '#FAFAFA',
  },
  midnight: {
    label: 'Starlight Blue',
    bg: 'linear-gradient(180deg, #0F172A 0%, #1E3A8A 100%)',
    stage: '#1E293B',
    trophy: '#FBBF24',
    accent: '#38BDF8',
    ink: '#F8FAFC',
  },
};

export const MYHERO_MANIFEST: TemplateManifest = {
  id: 'tpl-myhero-005',
  slug: 'my-hero-always',
  templateKey: 'myhero',
  name: 'My Hero, Always',
  description:
    '3D rooftop award show starring your favourite person — featuring a rotating 3D golden trophy, 4 custom medals, chai recharge & drone skywriting.',
  category: 'romance',
  version: '1.0.0',
  steps: [
    {
      id: 'stage',
      order: 1,
      title: 'Award & Hero',
      subtitle: 'Customize the honoree, award title & drone skywriting',
      fields: [
        { key: 'recipientName', label: 'Hero Name (Recipient)', type: 'text', required: true, maxLength: 40 },
        { key: 'senderName', label: 'Presented By (Your Name)', type: 'text', required: true, maxLength: 40 },
        { key: 'awardTitle', label: 'Award Title', type: 'text', required: true, maxLength: 60 },
      ],
    },
    {
      id: 'tribute',
      order: 2,
      title: 'Tribute Speech',
      subtitle: 'Write the skywriting banner and final tribute note',
      fields: [
        { key: 'skyMessage', label: 'Drone Skywriting', type: 'text', required: true, maxLength: 80 },
        { key: 'letterBody', label: 'Tribute Speech', type: 'textarea', required: true, maxLength: 800 },
      ],
    },
  ],
  scenes: [
    { id: 'curtain', order: 1, title: 'Walk on Stage' },
    { id: 'trophy', order: 2, title: '3D Trophy & Medals' },
    { id: 'chai', order: 3, title: 'Chai Recharge & Skywriting' },
  ],
  mediaRequirements: {
    maxCustomerPhotos: 0,
    maxFileSizeBytes: 0,
    acceptedMimeTypes: [],
    captionMaxLength: 0,
  },
  systemAssets: [],
};
