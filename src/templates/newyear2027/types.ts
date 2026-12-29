export interface NewYearPhoto {
  id: string;
  month: string;
  date: string;
  title: string;
  caption: string;
  story: string;
  url: string;
  likes: number;
}

export interface QuizQuestion {
  id: string;
  question: string;
  answer: 'you' | 'me' | 'both';
  note: string;
}

export interface AwardItem {
  id: string;
  title: string;
  winner: string;
  reason: string;
  color: string;
  emoji: string;
}

export interface ResolutionItem {
  id: string;
  text: string;
  correction: string;
  checked: boolean;
}

export interface PlanItem {
  month: string;
  title: string;
  detail: string;
  emoji: string;
}

export interface CouponItem {
  id: string;
  title: string;
  color: string;
  emoji: string;
}

export interface NewYear2027Data {
  recipientName: string;
  senderName: string;
  tagline: string;
  favoritePhotoIndex: number;
  photos: NewYearPhoto[];
  wrappedStats: { label: string; value: string; sub: string; color: string }[];
  quiz: QuizQuestion[];
  awards: AwardItem[];
  habitsToCross: string[];
  resolutions: ResolutionItem[];
  plans: PlanItem[];
  coupons: CouponItem[];
  letterTitle: string;
  letterBody: string;
  grapeWishes: string[];
  chatPrompts: { q: string; chips: string[]; botReply: string }[];
  closingNote: string;
}

export interface NewYearRuntimeState {
  scene: number;
  likedMonths: string[];
  quizPicks: Record<string, 'you' | 'me' | 'both'>;
  openedAwards: string[];
  crossedHabits: number[];
  sparklerDataUrl: string | null;
  chatHistory: { sender: 'bot' | 'user'; text: string }[];
  chatStep: number;
  checkedResolutions: string[];
  wonCoupons: string[];
  thumbSigned: boolean;
  poppedGrapes: number[];
  replyLanternText: string;
  replyLanternSent: boolean;
  cameraPhotoIdx: number;
}

const PRESET_PHOTOS = [
  '/assets/tpl-happy-anniversary.jpg',
  '/assets/tpl-birthday-wish-2.jpg',
  '/assets/tpl-wedding-invite.jpg',
  '/assets/tpl-birthday-island-3d.jpg',
  '/assets/mascot-mochi.jpg',
  '/assets/mascot-song.jpg',
  '/assets/mascot-book.jpg',
  '/assets/mascot-artist.jpg',
  '/assets/mascot-fox.jpg',
  '/assets/tpl-christmas-3d.jpg',
  '/assets/om/om-hp-g-girlfriend-v2.webp',
  '/assets/om/om-hp-g-anniversary-v2.webp',
];

export const DEFAULT_NEWYEAR_DATA: NewYear2027Data = {
  recipientName: 'Ananya',
  senderName: 'Arjun',
  tagline: 'The last night of 2026',
  favoritePhotoIndex: 0,
  photos: [
    { month: 'Jan', date: 'Jan 14', title: 'First chai of the year', caption: 'Two mugs, cold hands, zero silence.', story: 'Started 2026 talking about all the big things we wanted to do—and ended up laughing for three hours instead.', url: PRESET_PHOTOS[0], likes: 12 },
    { month: 'Feb', date: 'Feb 18', title: 'Golden hour walk', caption: 'Everything looked softer that evening.', story: 'We missed the turn, found the nicest little lane in the city, and pretended we planned it.', url: PRESET_PHOTOS[1], likes: 18 },
    { month: 'Mar', date: 'Mar 09', title: 'Our playlist phase', caption: 'One song on repeat for a week.', story: 'Every car ride turned into a mini concert with questionable harmonies.', url: PRESET_PHOTOS[5], likes: 9 },
    { month: 'Apr', date: 'Apr 22', title: 'That spontaneous drive', caption: 'Left at 6 PM, snacks in the back.', story: 'No map, just good music and the windows down all the way back.', url: PRESET_PHOTOS[3], likes: 21 },
    { month: 'May', date: 'May 11', title: 'Bookstore detour', caption: 'Promised to buy one, left with four.', story: 'Still proud of how fast we turned a quick errand into an entire afternoon.', url: PRESET_PHOTOS[6], likes: 14 },
    { month: 'Jun', date: 'Jun 27', title: 'Monsoon magic', caption: 'Rain outside, cozy everything inside.', story: 'The exact evening we decided we should never take calm days for granted.', url: PRESET_PHOTOS[4], likes: 16 },
    { month: 'Jul', date: 'Jul 15', title: 'Midnight snack run', caption: 'Worth every single minute.', story: 'Still undefeated as our best terrible idea of the summer.', url: PRESET_PHOTOS[7], likes: 24 },
    { month: 'Aug', date: 'Aug 19', title: 'Big laughs day', caption: 'My cheeks hurt from smiling.', story: 'If we could bottle one afternoon from 2026, it would be this one.', url: PRESET_PHOTOS[2], likes: 19 },
    { month: 'Sep', date: 'Sep 06', title: 'Quiet sunset roof', caption: 'Fairy lights and slow talks.', story: 'Just watching the sky turn purple and talking about 2027.', url: PRESET_PHOTOS[10], likes: 15 },
    { month: 'Oct', date: 'Oct 28', title: 'Festive sparkles', caption: 'Brighter than all the lights.', story: 'Dressed up, took 47 photos, and loved the blurry one best.', url: PRESET_PHOTOS[11], likes: 28 },
    { month: 'Nov', date: 'Nov 12', title: 'Cozy winter start', caption: 'Sweaters, cocoa & inside jokes.', story: 'We started planning next year’s adventures on the back of a receipt.', url: PRESET_PHOTOS[8], likes: 17 },
    { month: 'Dec', date: 'Dec 31', title: 'Right before midnight', caption: 'My favorite chapter of 2026.', story: 'And somehow, the very best part is still ahead of us.', url: PRESET_PHOTOS[9], likes: 32 },
  ].map((p, i) => ({ ...p, id: `ny-m-${i}` })),
  wrappedStats: [
    { label: 'days of 2026. You got through every one.', value: '365', sub: 'worth celebrating every single one', color: '#F43F5E' },
    { label: 'cups of chai together', value: '214', sub: 'and counting into 2027', color: '#7C3AED' },
    { label: 'times you said "five minutes"', value: '38', sub: 'avg wait: 47 minutes', color: '#10B981' },
    { label: 'times Arjun thought of you', value: 'ERROR', sub: 'NUMBER TOO HIGH · SYSTEM OVERHEAT', color: '#2B0F47' },
  ],
  quiz: [
    { id: 'q1', question: 'Who takes longer to get ready?', answer: 'you', note: 'And somehow still always looks effortless.' },
    { id: 'q2', question: 'Who says "I’m not hungry" then eats half the fries?', answer: 'both', note: 'Okay fine, we are both guilty here.' },
    { id: 'q3', question: 'Who remembers the tiny dates & details?', answer: 'you', note: 'Your memory is basically a superpower.' },
    { id: 'q4', question: 'Who sends the most unhinged midnight memes?', answer: 'me', note: 'Keeping the group chat alive since 2026.' },
    { id: 'q5', question: 'Who is luckier to walk into 2027 together?', answer: 'me', note: 'Easy win. Not even close.' },
  ],
  awards: [
    { id: 'a1', title: 'Best Laugh of 2026', winner: 'Ananya', reason: 'Turned every ordinary Tuesday into a sitcom episode.', color: '#FFD6E7', emoji: '🏆' },
    { id: 'a2', title: 'Midnight Therapist', winner: 'Ananya', reason: 'Always knew the exact right thing to say at 1:43 AM.', color: '#FFE5CC', emoji: '🌙' },
    { id: 'a3', title: 'Favorite Human Award', winner: 'Ananya', reason: 'Unanimously voted #1 across all 12 months.', color: '#D8F5E3', emoji: '💖' },
  ],
  habitsToCross: [
    'Overthinking tiny texts',
    'Sleeping past 3 alarms',
    'Skipping desserts to be "healthy"',
    'Saying "we should meet soon" without picking a date',
    'Carrying 2026 stress into 2027',
  ],
  resolutions: [
    { id: 'r1', text: 'Wake up at 6 AM every morning', correction: 'Fine… 9:30 AM counts as morning.', checked: false },
    { id: 'r2', text: 'Scroll less phone before bed', correction: 'Unless we’re sending each other reels.', checked: false },
    { id: 'r3', text: 'Go on way more unplanned drives', correction: 'APPROVED. Snacks mandatory.', checked: false },
    { id: 'r4', text: 'Stop buying iced coffee every day', correction: 'Lol we both know this one’s a lie.', checked: false },
    { id: 'r5', text: 'Celebrate the small wins together', correction: 'Already crushing this one. Keep going.', checked: false },
  ],
  plans: [
    { month: 'Jan', title: 'Cozy rooftop chai', detail: 'Write our 2027 bucket list on napkins.', emoji: '☕' },
    { month: 'Feb', title: 'Sunset picnic', detail: 'Blanket, playlist, favorite snacks.', emoji: '🧺' },
    { month: 'Mar', title: 'Mini road trip', detail: 'Windows down, nowhere to rush.', emoji: '🚗' },
    { month: 'Apr', title: 'Movie marathon', detail: 'Zero pausing, maximum popcorn.', emoji: '🍿' },
    { month: 'May', title: 'Ice cream hunt', detail: 'Try 3 new spots in one evening.', emoji: '🍦' },
    { month: 'Jun', title: 'Rainy-day café', detail: 'Books, pastries & slow conversations.', emoji: '🌧️' },
    { month: 'Jul', title: 'Game night', detail: 'Loser buys late-night momos.', emoji: '🎲' },
    { month: 'Aug', title: 'Photo walk', detail: 'Recreate our favorite 2026 shots.', emoji: '📸' },
    { month: 'Sep', title: 'Stargazing', detail: 'Away from city lights with hot cocoa.', emoji: '✨' },
    { month: 'Oct', title: 'Festive lights tour', detail: 'Dressed up & way too many selfies.', emoji: '🪔' },
    { month: 'Nov', title: 'Cook together', detail: 'Try a recipe we’ve never made.', emoji: '🍝' },
    { month: 'Dec', title: 'NYE 2028 countdown', detail: 'Do this all over again—even bigger.', emoji: '🎆' },
  ],
  coupons: [
    { id: 'c1', title: '1 Free Dinner Date', color: '#FFD6E7', emoji: '🍜' },
    { id: 'c2', title: 'Midnight Ice Cream Pass', color: '#FFE5CC', emoji: '🍨' },
    { id: 'c3', title: 'No-Arguments Card', color: '#D8F5E3', emoji: '🕊️' },
    { id: 'c4', title: 'Movie Pick Override', color: '#E9DDFF', emoji: '🎬' },
    { id: 'c5', title: 'Surprise Coffee Drop', color: '#FFF3C4', emoji: '☕' },
    { id: 'c6', title: '24-Hour Yes Day', color: '#D6F0FF', emoji: '👑' },
  ],
  letterTitle: 'Before the clock hits 12…',
  letterBody:
    'If I could pick one thing to carry into 2027, it would be every single laugh we had in 2026.\n\nThank you for making the messy days lighter, the ordinary evenings brighter, and always feeling like home. I cannot wait to fill side B of our record together.\n\nHappy New Year 2027 — to us, and every sparkle still waiting in the sky.',
  grapeWishes: [
    'Peaceful mornings & soft starts',
    'At least one unforgettable trip',
    'Health, energy & bright smiles',
    'Big wins on every dream you chase',
    'Endless good coffee & comfort food',
    'More belly laughs until we cry',
    'Bold adventures with zero fear',
    'People who love you loudly',
    'Quiet nights that feel like magic',
    'Miracles in unexpected places',
    'Confidence in every step ahead',
    'A 2027 even sweeter than 2026',
  ],
  chatPrompts: [
    {
      q: 'What was your favorite tiny moment from our 2026?',
      chips: ['The late-night drives 🚗', 'Every coffee talk ☕', 'All the blurry laughs 📸'],
      botReply: 'Same!! Honestly I replay that one in my head way too often. Saving a whole chapter for 2027.',
    },
    {
      q: 'One promise we’re making for 2027?',
      chips: ['Never skip our celebrations 🎉', 'More spontaneous plans ✨', 'Always pick up the call 📞'],
      botReply: 'Locked in! The owl mascot officially stamped it in glitter ink.',
    },
  ],
  closingNote: 'Here’s to 365 brand-new pages. Happy New Year 2027!',
};

export const INITIAL_RUNTIME: NewYearRuntimeState = {
  scene: 0,
  likedMonths: [],
  quizPicks: {},
  openedAwards: [],
  crossedHabits: [],
  sparklerDataUrl: null,
  chatHistory: [],
  chatStep: 0,
  checkedResolutions: [],
  wonCoupons: [],
  thumbSigned: false,
  poppedGrapes: [],
  replyLanternText: '',
  replyLanternSent: false,
  cameraPhotoIdx: 0,
};

export const SCENE_META = [
  { id: 'intro', label: 'Skyline Intro' },
  { id: 'smash', label: '2026 → 2027' },
  { id: 'wrapped', label: '2026 Wrapped' },
  { id: 'timeline', label: '12-Month Path' },
  { id: 'quiz', label: 'You or Me' },
  { id: 'blow', label: 'Blow Reveal' },
  { id: 'awards', label: 'Awards' },
  { id: 'vinyl', label: 'Vinyl Record' },
  { id: 'cracker-cross', label: 'Firecracker' },
  { id: 'puzzle', label: '3×3 Puzzle' },
  { id: 'sparkler', label: 'Sparkler Draw' },
  { id: 'chat', label: 'Two Questions' },
  { id: 'call', label: 'Dec 2027 Call' },
  { id: 'resolutions', label: 'Resolutions' },
  { id: 'calendar', label: '2027 Plans' },
  { id: 'wheel', label: 'Prize Wheel' },
  { id: 'contract', label: 'Thumbprint' },
  { id: 'mosaic', label: 'Word Mosaic' },
  { id: 'letter', label: 'Paper Cracker' },
  { id: 'grapes', label: '12 Grapes' },
  { id: 'countdown', label: 'Ball Drop & Sky' },
  { id: 'lantern', label: 'Reply Lantern' },
  { id: 'camera', label: 'Polaroid Finale' },
];
