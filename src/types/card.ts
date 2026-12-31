export type TemplateKey =
  | 'sorry'
  | 'miss'
  | 'thanks'
  | 'nystory'
  | 'bday'
  | 'love'
  | 'cheer'
  | 'loveos'
  | 'bestie'
  | 'membook'
  | 'diwali'
  | 'dinner'
  | 'starlight'
  | 'boardexam'
  | 'openwhen'
  | 'photopuzzle'
  | 'midnightbday'
  | 'bdaycountdown'
  | 'missionmanana'
  | 'bestieworld'
  | 'dilsefm'
  | 'littleworld'
  | 'ourlittleworld'
  | 'supposedtobehere'
  | 'makeyourown'
  | 'oursong'
  | 'nightoflights'
  | 'dilsebook'
  | 'museum3d'
  | 'christmas3d'
  | 'newyear3d'
  | 'dreamybday'
  | 'album3d'
  | 'myhero';

export type SenderPersona = 'b' | 'g';

export type CardTheme = 'parchment' | 'blush' | 'midnight' | 'matcha' | 'indian' | 'photo';

export type LanguageMode = 'hinglish' | 'english';

export type TemplateCategory = 'all' | 'apology' | 'romance' | 'gratitude' | 'celebration';

export type VirtualGiftType = 'rose' | 'mithai' | 'diya' | 'teddy' | 'jhumka' | 'chai';

export interface CouplePhotoPalette {
  bg: string;
  card: string;
  ink: string;
  mute: string;
  wine: string;
  line: string;
}

export interface MemoryItem {
  img: string;
  caption: string;
}

export interface CountdownItem {
  label: string;
  date: string;
}

export interface VirtualGiftItem {
  type: VirtualGiftType;
  note: string;
}

export interface PromiseItem {
  text: string;
  targetDate?: string;
}

export interface LoveList {
  traits: string[];
  outfits: string[];
  habits: string[];
}

export interface PartnerReply {
  thoughts: string;
  betterAnswer: string;
  updatedAt: number;
}

export interface CardPayload {
  sorry?: import('../special/gifts').Gift;
  bday?: import('../special/gifts').Gift;
  nystory?: import('../special/newyear/model').Story;
  thanks?: import('../special/khat/model').KhatData;
  /** Template key */
  k: TemplateKey;
  /** Occasion label (e.g., Anniversary, Birthday, Miss You, Proposal) */
  oc?: string;
  /** Recipient name */
  t: string;
  /** Sender name */
  f: string;
  /** Personal message */
  m: string;
  /** Sender persona ('b' = boy, 'g' = girl) */
  s: SenderPersona;
  /** Short unique ID */
  i: string;
  /** Visual theme */
  th?: CardTheme;
  /** Extracted palette when Couple Photo is used as theme */
  pal?: CouplePhotoPalette;
  /** Language mode */
  lg?: LanguageMode;
  /** Main couple photo / Polaroid data URL */
  p?: string;
  /** Optional secret passcode / answer */
  pc?: string;
  /** Optional secret passcode hint / question */
  pq?: string;
  /** Whether cozy sound/music is enabled */
  mu?: boolean;
  /** Feature 2: Days together start date (YYYY-MM-DD) */
  ts?: string;
  /** Feature 2: Special upcoming countdowns */
  cd?: CountdownItem[];
  /** Feature 3: Favorite memories (photos + captions) */
  mem?: MemoryItem[];
  /** Feature 4: Virtual gifts */
  gf?: VirtualGiftItem[];
  /** Feature 5: Proposal section */
  pr?: { enabled: boolean; message: string };
  /** Feature 6: Things I love about you */
  ll?: LoveList;
  /** Feature 7: Promises with optional countdown dates */
  pm?: PromiseItem[];
  /** Feature 8: Love poem */
  po?: string;
  /** Feature 9: Partner prompt (e.g., "How can I be better for you?") */
  pp?: string;
  /** Feature 9: Partner's side reply (if opened from a reply link) */
  rep?: PartnerReply;
  /** Optional Spotify / YouTube song link */
  song?: string;
  /** Render memories as a 4-frame Photo Booth strip */
  pb?: boolean;
  /** Starlight Birthday Keepsake structured payload */
  starlight?: {
    age?: number | null;
    cake: 'midnight-chocolate' | 'strawberry-blush' | 'vanilla-gold';
    balloons: [string, string, string, string, string];
    photos: { url: string; caption: string }[];
    letter: string;
  };
  /** TPL-009 Girlfriend Board Exam structured payload */
  boardexam?: {
    examTitle: string;
    examYear: string;
    introNote: string;
    musicTrack: 'romantic-piano' | 'sweet-ukulele' | 'lofi-heartbeat' | 'silent';
    stickers: string[];
    questions: {
      id: string;
      prompt: string;
      options: string[];
      correctIndex: number;
      dare: string;
      sweetNote: string;
    }[];
    certificateTitle: string;
    passMessage: string;
    hugTokenReward: string;
  };
  /** TPL-012 Open When Letters structured payload */
  openwhen?: {
    theme: 'kraft' | 'blush' | 'midnight';
    introNote: string;
    closingNote: string;
    musicTrack: 'warm-acoustic' | 'soft-piano' | 'rainy-lofi' | 'silent';
    letters: {
      id: string;
      prompt: string;
      body: string;
      unlockDate?: string;
    }[];
  };
  /** TPL-010 Photo Puzzle structured payload */
  photopuzzle?: {
    theme: 'indigo' | 'rose' | 'mint' | 'noir' | 'marigold' | 'lagoon' | 'paper';
    gridSize: 9 | 16 | 25;
    photoUrl: string;
    placeDate: string;
    introLine: string;
    storyNote: string;
    question: string;
    yesLabel: string;
    noLabel: string;
    finalReply: string;
    musicTrack: 'dreamy-chime' | 'warm-piano' | 'silent';
  };
  /** TPL-014 Midnight Birthday Bash structured payload */
  midnightbday?: {
    age: string;
    theme: 'midnight' | 'rose' | 'noir' | 'cream';
    alarmSubtitle: string;
    wishes: string[];
    cakeWishPrompt: string;
    letterTitle: string;
    letterBody: string;
    memories: { id: string; caption: string; photoUrl: string }[];
    prizes: string[];
    finaleNote: string;
    musicTrack: 'blue' | 'midnight-chime' | 'party-sparkle' | 'silent';
  };
  /** TPL-015 Birthday Countdown structured payload */
  bdaycountdown?: {
    birthdayDate: string;
    theme: 'blush' | 'peach' | 'midnight' | 'lavender';
    introLine: string;
    days: {
      day: number;
      title: string;
      revealType: 'gift' | 'scratch' | 'envelope' | 'balloon' | 'polaroid';
      message: string;
      photoUrl?: string;
    }[];
    finaleTitle: string;
    finaleLetter: string;
    musicTrack: 'warm-chime' | 'party-sparkle' | 'silent';
  };
  /** TPL-016 Mission Manana Apology structured payload */
  missionmanana?: {
    theme: 'plum' | 'pink' | 'blue' | 'green';
    doorSign: string;
    mistakeLine: string;
    couponTitle: string;
    couponNote: string;
    promises: string[];
    maafiLetter: string;
    musicTrack: 'soft-guitar' | 'warm-piano' | 'silent';
  };
  /** TPL-017 Bestie World Friendship structured payload */
  bestieworld?: {
    theme: 'original' | 'lavender' | 'ocean';
    welcomeLine: string;
    memories: { id: string; date: string; title: string; note: string }[];
    quiz: { question: string; options: string[]; correctIndex: number }[];
    jarNotes: string[];
    closingMessage: string;
    musicTrack: 'sunny-ukulele' | 'warm-piano' | 'silent';
  };
  /** TPL-020 Dil Se FM Dedication structured payload */
  dilsefm?: {
    rjName: string;
    theme: 'pastel' | 'midnight' | 'mint';
    stations: { freq: string; label: string; dedication: string }[];
    secretMessage: string;
    musicTrack: 'lofi-radio' | 'warm-acoustic' | 'silent';
  };
  /** TPL-006 Little World structured payload */
  littleworld?: {
    theme: 'original' | 'lavender' | 'ocean';
    tagline: string;
    memories: { id: string; caption: string; photoUrl: string }[];
    letterTitle: string;
    letterBody: string;
    songTitle: string;
    songArtist: string;
    songNote: string;
    giftSurprise: string;
    secretHint: string;
    secretMessage: string;
    musicTrack: 'soft-piano' | 'warm-acoustic' | 'silent';
  };
  /** TPL-007 Our Little World structured payload */
  ourlittleworld?: {
    theme: 'original' | 'lavender' | 'ocean';
    openingLine: string;
    moments: { id: string; date: string; caption: string; photoUrl: string }[];
    chats: { who: 'me' | 'you'; text: string }[];
    cassetteTitle: string;
    cassetteNote: string;
    secretNote: string;
    afterHoursNote: string;
    musicTrack: 'warm-lofi' | 'soft-piano' | 'silent';
  };
  /** TPL-008 You Were Supposed To Be Here structured payload */
  supposedtobehere?: {
    theme: 'daylight' | 'golden' | 'twilight';
    openingSubtitle: string;
    unsentDrafts: string[];
    wouldHaveTold: string[];
    ifYouWereHere: string;
    keepsakeNote: string;
    goodnightLine: string;
    musicTrack: 'soft-piano' | 'rainy-lofi' | 'silent';
  };
  /** TPL-011 Make Your Own structured payload */
  makeyourown?: {
    theme: 'cream' | 'blush' | 'lavender' | 'midnight';
    coverPrompt: string;
    pages: {
      id: string;
      kind: 'note' | 'scratch' | 'question';
      sticker: string;
      title: string;
      body: string;
      photoUrl?: string;
    }[];
    musicTrack: 'soft-piano' | 'warm-acoustic' | 'silent';
  };
  /** TPL-013 You Are My Favourite Song structured payload */
  oursong?: {
    songTitle: string;
    theme: 'plum' | 'midnight' | 'rose';
    frames: { id: string; caption: string; photoUrl: string }[];
    dedicationNote: string;
    musicTrack: 'warm-vinyl' | 'soft-piano' | 'silent';
  };
  /** TPL-018 A Night Full of Lights structured payload */
  nightoflights?: {
    theme: 'indigo' | 'royal' | 'crimson';
    greetingLine: string;
    favoriteMithai: string;
    letterBody: string;
    musicTrack: 'festive-sitar' | 'soft-piano' | 'silent';
  };
  /** TPL-019 Dil Se Book (Vol. 1) structured payload */
  dilsebook?: {
    photos?: string[];
    theme: 'crimson' | 'royal' | 'marigold';
    originCity: string;
    headline: string;
    songs: string[];
    chats: string[];
    dedicationNote: string;
    musicTrack: 'vintage-vinyl' | 'soft-piano' | 'silent';
  };
  /** TPL-001 3D Museum structured payload */
  museum3d?: {
    theme: 'ivory' | 'obsidian' | 'rose';
    welcomeLine: string;
    floors: { id: string; label: string; caption: string; photoUrl?: string }[];
    defaultDance: 'sway' | 'twirl' | 'bhangra' | 'heart';
    letterBody: string;
    musicTrack: 'museum-waltz' | 'soft-piano' | 'silent';
  };
  /** TPL-002 Christmas Wonderland 3D structured payload */
  christmas3d?: {
    theme: 'snowfall' | 'evergreen' | 'midnight' | 'candycane';
    introLine: string;
    stops: string[];
    letterBody: string;
    musicTrack: 'jingle-bells' | 'soft-piano' | 'silent';
  };
  /** New Year 2027 3D Rooftop Party structured payload */
  newyear3d?: {
    theme: 'midnight' | 'champagne' | 'aurora';
    year: string;
    introLine: string;
    memories: string[];
    wishPrompt: string;
    letterBody: string;
    musicTrack: 'celebration' | 'soft-piano' | 'silent';
  };
  /** TPL-003 Dreamy 3D Birthday structured payload */
  dreamybday?: {
    age: string;
    theme: 'blush' | 'lavender' | 'midnight';
    heroCaption?: string;
    unlockPin?: string;
    stickyNote1?: string;
    stickyNote2?: string;
    letterBody: string;
    photos?: { id: string; url: string; caption: string }[];
    capsules?: string[];
    wishes: string[];
    coupons: string[];
    musicTrack: 'birthday-musicbox' | 'soft-piano' | 'silent';
  };
  /** TPL-004 3D Photo Album structured payload */
  album3d?: {
    theme: 'linen' | 'velvet' | 'cream';
    albumTitle: string;
    chapters: { id: string; title: string; note: string; dateLabel: string }[];
    letterBody: string;
    musicTrack: 'slow-bloom' | 'soft-piano' | 'silent';
  };
  /** TPL-005 My Hero, Always structured payload */
  myhero?: {
    theme: 'rooftop' | 'gold' | 'midnight';
    awardTitle: string;
    awardLine: string;
    medals: { id: string; title: string; detail: string }[];
    skyMessage: string;
    letterBody: string;
    musicTrack: 'hero-anthem' | 'soft-piano' | 'silent';
  };
  /** Creator account email for DB sync */
  ue?: string;
}

export interface SavedCardEntry {
  id: string;
  url: string;
  createdAt: number;
  payload: CardPayload;
}
