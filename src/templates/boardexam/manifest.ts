import type { TemplateManifest } from '../types';

export type BoardExamMusicTrack = 'romantic-piano' | 'sweet-ukulele' | 'lofi-heartbeat' | 'silent';

export type BoardExamStickerId =
  | 'teddy-couple'
  | 'strawberry-cake'
  | 'heart-gem'
  | 'ice-cream'
  | 'ribbon-bow'
  | 'love-letter';

export interface BoardExamQuestionDraft {
  id: string;
  prompt: string;
  options: [string, string, string, string];
  correctIndex: number;
  dare: string;
  sweetNote: string;
}

export type BoardExamDraftData = {
  recipientName: string;
  senderName: string;
  examTitle: string;
  examYear: string;
  introNote: string;
  passcode: string;
  musicTrack: BoardExamMusicTrack;
  stickers: BoardExamStickerId[];
  questions: BoardExamQuestionDraft[];
  certificateTitle: string;
  passMessage: string;
  hugTokenReward: string;
}

export const BOARDEXAM_STICKERS: { id: BoardExamStickerId; label: string }[] = [
  { id: 'teddy-couple', label: 'Teddy Duo' },
  { id: 'strawberry-cake', label: 'Cupcake' },
  { id: 'heart-gem', label: 'Heart Gem' },
  { id: 'ice-cream', label: 'Sweet Cone' },
  { id: 'ribbon-bow', label: 'Satin Bow' },
  { id: 'love-letter', label: 'Love Note' },
];

export const BOARDEXAM_MUSIC_TRACKS: { id: BoardExamMusicTrack; label: string; desc: string }[] = [
  { id: 'romantic-piano', label: 'Romantic Piano', desc: 'Soft warm arpeggios' },
  { id: 'sweet-ukulele', label: 'Sweet Ukulele', desc: 'Playful plucking melody' },
  { id: 'lofi-heartbeat', label: 'Lo-Fi Heartbeat', desc: 'Cozy late-night chime' },
  { id: 'silent', label: 'No Music', desc: 'Sound effects only' },
];

export const BOARDEXAM_DEFAULT_DATA: BoardExamDraftData = {
  recipientName: 'Aanya',
  senderName: 'Kabir',
  examTitle: 'Girlfriend Board Exam',
  examYear: '2026',
  introNote: 'You always say you know me inside out — time to prove it! Every right answer earns a Hug Token, and every wrong one unlocks a cute dare.',
  passcode: '',
  musicTrack: 'romantic-piano',
  stickers: ['teddy-couple', 'strawberry-cake', 'heart-gem', 'ice-cream'],
  questions: [
    {
      id: 'q_1',
      prompt: 'What makes me melt or smile the fastest?',
      options: ['Late night ice cream', 'Your surprise voice notes', 'Long drives in the rain', 'A tight hug from behind'],
      correctIndex: 1,
      dare: 'Send me a 10-second cute voice note right now!',
      sweetNote: '+1 Hug Token! Your voice really is my favourite sound.',
    },
    {
      id: 'q_2',
      prompt: 'What makes me annoyed the quickest?',
      options: ['Late replies with no warning', 'Cold food', 'Traffic jams', 'Spoilers for our show'],
      correctIndex: 0,
      dare: 'Promise me 3 extra forehead kisses on our next date!',
      sweetNote: '+1 Hug Token! You actually do listen to me.',
    },
    {
      id: 'q_3',
      prompt: 'What is my go-to comfort food when I am tired?',
      options: ['Masala Maggi & chai', 'Double cheese pizza', 'Momos with spicy chutney', 'Chocolate brownies'],
      correctIndex: 0,
      dare: 'Treat me to my favourite snack the next time we meet!',
      sweetNote: '+1 Hug Token! Soulmate status confirmed.',
    },
    {
      id: 'q_4',
      prompt: 'Where would I pick for our dream Sunday date?',
      options: ['Cozy café with board games', 'Sunset walk by the water', 'Movie marathon in bed', 'Bookstore + street food crawl'],
      correctIndex: 1,
      dare: 'Plan our next Sunday date and text me the time!',
      sweetNote: '+1 Hug Token! Save the date already.',
    },
    {
      id: 'q_5',
      prompt: 'What is my favourite thing about you?',
      options: ['Your contagious laugh', 'The way you care about little things', 'Your chaotic energy', 'Literally everything'],
      correctIndex: 3,
      dare: 'Send me your cutest selfie right this second!',
      sweetNote: '+1 Hug Token! Trick question — it really is everything.',
    },
  ],
  certificateTitle: 'Certificate of Love',
  passMessage: 'Passed with distinction, extra giggles, and unlimited cuddles!',
  hugTokenReward: 'Each Hug Token = 1 long warm hug + 1 sweet treat on demand',
};

export function validateBoardExamStep(step: number, draft: BoardExamDraftData): string | null {
  if (step === 1) {
    if (draft.recipientName.trim().length < 1) return 'Please enter her name (e.g. Aanya).';
    if (draft.senderName.trim().length < 1) return 'Please enter your name (e.g. Kabir).';
    if (draft.examTitle.trim().length < 2) return 'Exam title must be at least 2 characters.';
  }
  if (step === 2) {
    if (draft.questions.length < 3 || draft.questions.length > 12) {
      return 'Board Exam requires between 3 and 12 questions.';
    }
    for (let i = 0; i < draft.questions.length; i++) {
      const q = draft.questions[i];
      if (q.prompt.trim().length < 3) return `Question #${i + 1} needs a prompt (min 3 characters).`;
      const filledOpts = q.options.filter((o) => o.trim().length > 0);
      if (filledOpts.length < 2) return `Question #${i + 1} needs at least 2 answer options.`;
      if (q.dare.trim().length < 3) return `Question #${i + 1} needs a playful dare (min 3 characters).`;
    }
  }
  if (step === 3) {
    if (draft.certificateTitle.trim().length < 2) return 'Certificate title is required.';
    if (draft.hugTokenReward.trim().length < 3) return 'Please describe what Hug Tokens unlock.';
  }
  return null;
}

export const BOARDEXAM_MANIFEST: TemplateManifest = {
  id: 'girlfriend-board-exam-v1',
  slug: 'girlfriend-board-exam',
  templateKey: 'boardexam',
  name: 'Girlfriend Board Exam',
  description: 'Interactive romantic board exam with wax-sealed cover, custom questions, dares, 3D-style stickers, Hug Tokens & Certificate of Love.',
  category: 'romance',
  version: '1.0.0',
  steps: [
    {
      id: 'names-cover',
      order: 1,
      title: 'Who is it for?',
      subtitle: 'Her name, yours & exam cover note',
      fields: [
        { key: 'recipientName', label: 'Her name', type: 'text', required: true, minLength: 1, maxLength: 24, placeholder: 'e.g. Aanya' },
        { key: 'senderName', label: 'Your name', type: 'text', required: true, minLength: 1, maxLength: 24, placeholder: 'e.g. Kabir' },
        { key: 'examTitle', label: 'Exam title', type: 'text', required: true, minLength: 2, maxLength: 60 },
        { key: 'introNote', label: 'Envelope note', type: 'textarea', required: false, maxLength: 280 },
      ],
    },
    {
      id: 'exam-paper',
      order: 2,
      title: 'Your exam paper',
      subtitle: 'Questions, right answers & playful dares',
      fields: [
        { key: 'questions', label: 'Exam questions (3–12)', type: 'custom', required: true, minItems: 3, maxItems: 12 },
      ],
    },
    {
      id: 'rewards-music',
      order: 3,
      title: 'Stickers, Music & Certificate',
      subtitle: '3D-style stickers, soundtrack & Hug Tokens',
      fields: [
        { key: 'stickers', label: 'Stickers', type: 'custom', required: true, minItems: 1, maxItems: 4 },
        { key: 'musicTrack', label: 'Background music', type: 'card-select', required: true },
        { key: 'certificateTitle', label: 'Certificate title', type: 'text', required: true, maxLength: 60 },
        { key: 'hugTokenReward', label: 'Hug Token reward', type: 'text', required: true, maxLength: 120 },
      ],
    },
  ],
  scenes: [
    { id: 'envelope-gate', order: 1, title: 'Wax-Sealed Exam Cover' },
    { id: 'intro-letter', order: 2, title: 'Personal Intro & Instructions' },
    { id: 'board-exam-quiz', order: 3, title: 'Interactive Questions, Hug Tokens & Dares' },
    { id: 'certificate-finale', order: 4, title: 'Certificate of Love Finale' },
  ],
  mediaRequirements: {
    maxCustomerPhotos: 0,
    maxFileSizeBytes: 0,
    acceptedMimeTypes: [],
    captionMaxLength: 0,
  },
  systemAssets: [
    { key: 'stickers', label: 'Original 3D-Style Glossy Stickers', kind: 'svg', path: 'inline://boardexam/stickers', replaceable: false, fallbackDescription: 'Built-in glossy SVG stickers' },
    { key: 'music', label: 'Synthesized Romantic Soundtrack', kind: 'audio', path: 'inline://boardexam/webaudio', replaceable: false, fallbackDescription: 'Gesture-unlocked Web Audio melody' },
  ],
};
