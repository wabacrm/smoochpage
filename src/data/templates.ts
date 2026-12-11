import type { CardTheme, LanguageMode, TemplateCategory, TemplateKey } from '../types/card';

export interface TemplateConfig {
  key: TemplateKey;
  category: Exclude<TemplateCategory, 'all'>;
  accent: string;
  badge: string;
  title: Record<LanguageMode, string>;
  subtitle: Record<LanguageMode, string>;
  envelopeTitle: Record<LanguageMode, string>;
  envelopeSubtitle: Record<LanguageMode, string>;
  waIntro: Record<LanguageMode, string>;
  presets: Record<LanguageMode, string[]>;
}

export const TEMPLATES: TemplateConfig[] = [
  {
    key: 'sorry',
    category: 'apology',
    accent: '#C2405C',
    badge: '🥺',
    title: {
      hinglish: 'Sorry',
      english: 'I’m Sorry',
    },
    subtitle: {
      hinglish: 'Seal todo, manao mission',
      english: 'Break the seal, peace mission',
    },
    envelopeTitle: {
      hinglish: 'Maafi ka lifafa 💌',
      english: 'An apology note 💌',
    },
    envelopeSubtitle: {
      hinglish: 'ne bheja hai. Seal todo aur dekho.',
      english: 'sent this. Break the wax seal to open.',
    },
    waIntro: {
      hinglish: 'Arre suno, ek chhota sa sorry card bheja hai 🥺👇',
      english: 'Hey, I made a little interactive apology card for you 🥺👇',
    },
    presets: {
      hinglish: [
        'Galti ho gayi yaar, sach mein dil se sorry. Ab maan bhi jao na 🥺🍫',
        'Tumhare bina mood bilkul off rehta hai. Ek smile de do aur maaf kar do 🤍',
        'Agli baar aisa nahi hoga, pinky promise! Chalo golgappe khane chalte hain 😋',
      ],
      english: [
        'I messed up and I’m truly sorry from the bottom of my heart. Please forgive me 🥺🍫',
        'Everything feels off when you’re upset with me. Sending you a big hug and a truce 🤍',
        'Pinky promise I’ll do better next time. Let me make it up to you with your favorite treat! 😋',
      ],
    },
  },
  {
    key: 'miss',
    category: 'romance',
    accent: '#9D4EDD',
    badge: '🫂',
    title: {
      hinglish: 'Miss you',
      english: 'Miss You',
    },
    subtitle: {
      hinglish: 'Dabake rakho, paas aao',
      english: 'Hold to pull us closer',
    },
    envelopeTitle: {
      hinglish: 'Kisi ne yaad kiya 🌙',
      english: 'Someone misses you 🌙',
    },
    envelopeSubtitle: {
      hinglish: 'ne tumhe dil se yaad kiya hai.',
      english: 'is thinking of you right now.',
    },
    waIntro: {
      hinglish: 'Tumhari bahut yaad aa rahi thi, ye dekho 🌙👇',
      english: 'I’ve been missing you a lot, open this 🌙👇',
    },
    presets: {
      hinglish: [
        'Har gaane aur har chai ke cup mein tumhari yaad aati hai. Jaldi milte hain 🫂',
        'Distance chahe jitna ho, dil hamesha tumhare paas hi rehta hai 💖',
        'Aaj kuch zyada hi miss kar raha hoon tumhe. Video call karein? 🥺',
      ],
      english: [
        'Every little song and quiet moment reminds me of you. Can’t wait to see you soon 🫂',
        'No matter the miles between us, my heart is always right next to yours 💖',
        'Missing you a little extra today. Let’s catch up tonight? 🥺',
      ],
    },
  },
  {
    key: 'thanks',
    category: 'gratitude',
    accent: '#2F7D6D',
    badge: '🎁',
    title: {
      hinglish: 'Thank you',
      english: 'Thank You',
    },
    subtitle: {
      hinglish: 'Gift dhundho, ribbon kholo',
      english: 'Find the gift, untie the ribbon',
    },
    envelopeTitle: {
      hinglish: 'Ek thank you aaya hai 🎀',
      english: 'A thank-you gift 🎀',
    },
    envelopeSubtitle: {
      hinglish: 'ne tumhare liye ek surprise rakha hai.',
      english: 'wrapped a little thank-you surprise.',
    },
    waIntro: {
      hinglish: 'Dil se thank you bolna tha, ye chhota sa gift dekho 🎁👇',
      english: 'Wanted to say a huge thank you—open your little gift 🎁👇',
    },
    presets: {
      hinglish: [
        'Tumhare bina ye bilkul possible nahi tha. Thank you hamesha saath dene ke liye 🤍',
        'Chhoti chhoti baaton mein tum jo care dikhate ho, wo sabse special hai ✨',
        'Thank you meri life itni bright aur happy banane ke liye! 🌻',
      ],
      english: [
        'I couldn’t have done it without you. Thank you for always having my back 🤍',
        'The little ways you show up mean the absolute world to me ✨',
        'Thank you for making everyday life brighter and kinder! 🌻',
      ],
    },
  },
  {
    key: 'bday',
    category: 'celebration',
    accent: '#E07A22',
    badge: '🎂',
    title: {
      hinglish: 'Birthday',
      english: 'Birthday',
    },
    subtitle: {
      hinglish: 'Candles bujhao, gift kholo',
      english: 'Blow candles, unwrap gift',
    },
    envelopeTitle: {
      hinglish: 'Aaj kisi ka birthday hai 🎂',
      english: 'It’s someone’s birthday! 🎂',
    },
    envelopeSubtitle: {
      hinglish: 'ne cake aur wish bheji hai.',
      english: 'sent you a cake & a birthday wish.',
    },
    waIntro: {
      hinglish: 'Happy Birthday!! 🎂 Tumhare liye ek special game bheja hai 👇',
      english: 'Happy Birthday!! 🎂 Made a fun little birthday game for you 👇',
    },
    presets: {
      hinglish: [
        'Happy Birthday! Tumhara har din itna hi khushiyon bhara rahe jitna tum sabko rakhte ho 🎂✨',
        'Aaj wish maango, cake kato, aur party tayyar rakho! Love you loads 🥳💖',
        'Ek aur saal aur zyada awesome! Hamesha aise hi chamakte raho 🌟',
      ],
      english: [
        'Happy Birthday! May your year be as bright and joyful as you make everyone else’s 🎂✨',
        'Make a big wish, blow out the candles, and get ready to celebrate! 🥳💖',
        'Another year wiser and even more amazing. Keep shining! 🌟',
      ],
    },
  },
  {
    key: 'love',
    category: 'romance',
    accent: '#D6336C',
    badge: '💘',
    title: {
      hinglish: 'Dil ki baat',
      english: 'Love Note',
    },
    subtitle: {
      hinglish: 'Taare jodo, dil kholo',
      english: 'Connect stars, unlock heart',
    },
    envelopeTitle: {
      hinglish: 'Dil se ek raaz 💘',
      english: 'A secret from the heart 💘',
    },
    envelopeSubtitle: {
      hinglish: 'ne kuch khaas likha hai tumhare liye.',
      english: 'wrote something special just for you.',
    },
    waIntro: {
      hinglish: 'Kuch dil ki baat kehni thi, ye dekho 💘👇',
      english: 'Wanted to tell you something from the heart 💘👇',
    },
    presets: {
      hinglish: [
        'Jab se tum mile ho, har chhoti cheez mein ek alag hi magic aa gaya hai ✨💘',
        'Tum meri favorite notification, favorite person aur favorite jagah ho 🥰',
        'Bas itna kehna tha — I really, really adore you! ❤️',
      ],
      english: [
        'Ever since you came into my life, even ordinary days feel magical ✨💘',
        'You are my favorite notification, favorite person, and favorite place to be 🥰',
        'Just wanted to remind you — I adore you endlessly ❤️',
      ],
    },
  },
  {
    key: 'cheer',
    category: 'celebration',
    accent: '#2B7A78',
    badge: '🌈',
    title: {
      hinglish: 'Cheer up',
      english: 'Cheer Up',
    },
    subtitle: {
      hinglish: 'Clouds hatao, sunshine lao',
      english: 'Pop the clouds, find sunshine',
    },
    envelopeTitle: {
      hinglish: 'Ek chhoti si smile 🌈',
      english: 'A pocket full of sunshine 🌈',
    },
    envelopeSubtitle: {
      hinglish: 'ne tumhara din bright karne bheja hai.',
      english: 'sent this to brighten your day.',
    },
    waIntro: {
      hinglish: 'Thoda sa stress kam karne ke liye ek pyara game bheja hai 🌈👇',
      english: 'Sending a little pocket of sunshine to brighten your day 🌈👇',
    },
    presets: {
      hinglish: [
        'Jo bhi chal raha hai, yaad rakhna tum bahut strong ho aur main hamesha saath hoon 🌈🤍',
        'Thoda break lo, gehri saans lo, aur smile karo — sab theek ho jayega ✨',
        'Aaj ka din heavy tha? Koi nahi, kal naya suraj aur nayi chai hogi ☕☀️',
      ],
      english: [
        'Whatever you’re going through, remember you’re stronger than you know and never alone 🌈🤍',
        'Take a deep breath, pause for a moment, and smile — you’ve got this ✨',
        'Sending you good energy, warm hugs, and brighter days ahead ☕☀️',
      ],
    },
  },
];

export interface ThemeTokens {
  id: CardTheme;
  label: string;
  swatch: string;
  bg: string;
  card: string;
  ink: string;
  mute: string;
  wine: string;
  line: string;
  isDark?: boolean;
}

export const THEMES: Record<CardTheme, ThemeTokens> = {
  parchment: {
    id: 'parchment',
    label: 'Parchment',
    swatch: '#F6F1E8',
    bg: '#F6F1E8',
    card: '#FFFCF7',
    ink: '#2B2320',
    mute: '#5E5650',
    wine: '#8E2F43',
    line: '#E7DCCD',
  },
  blush: {
    id: 'blush',
    label: 'Blush Rose',
    swatch: '#FCEEF2',
    bg: '#FCEEF2',
    card: '#FFF9FB',
    ink: '#341D25',
    mute: '#765460',
    wine: '#C2405C',
    line: '#F2D2DC',
  },
  midnight: {
    id: 'midnight',
    label: 'Starlight',
    swatch: '#1B192B',
    bg: '#161424',
    card: '#221F35',
    ink: '#F8F4FF',
    mute: '#B4AECB',
    wine: '#FF7597',
    line: '#383354',
    isDark: true,
  },
  matcha: {
    id: 'matcha',
    label: 'Matcha',
    swatch: '#EEF5EE',
    bg: '#EDF4EE',
    card: '#FAFDF9',
    ink: '#1E2E24',
    mute: '#556B5D',
    wine: '#2F7D6D',
    line: '#D4E4D7',
  },
  indian: {
    id: 'indian',
    label: 'Desi Utsav 🪔',
    swatch: '#FFF1DF',
    bg: '#FDF0DF',
    card: '#FFFBF4',
    ink: '#3A1D14',
    mute: '#7B4E3E',
    wine: '#B83A2D',
    line: '#F0CFAF',
  },
  photo: {
    id: 'photo',
    label: 'Couple Photo 📸',
    swatch: 'linear-gradient(135deg, #FF7597, #FFD166)',
    bg: '#F9EEF2',
    card: '#FFFCF9',
    ink: '#2B2320',
    mute: '#625652',
    wine: '#C2405C',
    line: '#EAD5DC',
  },
};

export function getTemplateByKey(key: TemplateKey): TemplateConfig {
  return TEMPLATES.find((t) => t.key === key) ?? TEMPLATES[0];
}
