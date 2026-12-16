// Single source of truth for the customer journey. The builder, the recipient experience,
// the manifest generator and the journey tests all read these graphs.

export type Condition =
  | { field: string; op: 'equals' | 'notEquals'; value: unknown }
  | { field: string; op: 'isEmpty' | 'isNotEmpty' };

export interface Transition {
  to: string;
  when?: Condition;
  label?: string;
  priority?: number;
}

export interface Photo {
  /** Host-issued media URL/ID in production. Demo payload uses bundled synthetic images. */
  src: string;
  caption: string;
}

export interface Payload {
  recipientName: string;
  senderName: string;
  birthdayDate: string; // YYYY-MM-DD (date-only, no timezone conversion)
  showAge: boolean;
  age: number | null;
  surpriseStart: 'lights' | 'straight';
  palette: 'blush' | 'lavender' | 'sunshine';
  addPhotos: 'yes' | 'no';
  photos: Photo[];
  letter: string;
  signoff: string;
  wishLine: string;
  finaleLine: string;
}

export const EMPTY_PAYLOAD: Payload = {
  recipientName: '',
  senderName: '',
  birthdayDate: '',
  showAge: false,
  age: null,
  surpriseStart: 'lights',
  palette: 'blush',
  addPhotos: 'no',
  photos: [],
  letter: '',
  signoff: 'with love,',
  wishLine: '',
  finaleLine: '',
};

export const LIMITS = {
  name: 40,
  letterMin: 20,
  letterMax: 1200,
  signoff: 30,
  wishLine: 90,
  finaleLine: 90,
  caption: 40,
  photosMin: 1,
  photosMax: 6,
  photoBytes: 8 * 1024 * 1024,
  photoMimes: ['image/jpeg', 'image/png', 'image/webp'],
  ageMin: 1,
  ageMax: 120,
} as const;

export interface BuilderScreen {
  id: string;
  type: 'intro' | 'form' | 'media-upload' | 'preview-review';
  title: string;
  description: string;
  fieldNames: string[];
  next: Transition[];
}

export const BUILDER_SCREENS: BuilderScreen[] = [
  {
    id: 'names',
    type: 'intro',
    title: 'Who is this surprise for?',
    description: 'Just two names to begin. You can change anything later.',
    fieldNames: ['recipientName', 'senderName'],
    next: [{ to: 'birthday', label: 'Continue' }],
  },
  {
    id: 'birthday',
    type: 'form',
    title: 'Their big day',
    description: 'Optional. The date and age appear on the birthday banner.',
    fieldNames: ['birthdayDate', 'showAge', 'age'],
    next: [{ to: 'style', label: 'Continue' }],
  },
  {
    id: 'style',
    type: 'form',
    title: 'How should it begin?',
    description: 'Pick the opening and the colours.',
    fieldNames: ['surpriseStart', 'palette'],
    next: [{ to: 'photosChoice', label: 'Continue' }],
  },
  {
    id: 'photosChoice',
    type: 'form',
    title: 'Add a few memories?',
    description: 'Photos become polaroids your person can flip through.',
    fieldNames: ['addPhotos'],
    next: [
      { to: 'photos', when: { field: 'addPhotos', op: 'equals', value: 'yes' }, label: 'Choose photos' },
      { to: 'letter', label: 'Skip photos', priority: 100 },
    ],
  },
  {
    id: 'photos',
    type: 'media-upload',
    title: 'Your memories',
    description: `Up to ${LIMITS.photosMax} photos, each with an optional caption.`,
    fieldNames: ['photos'],
    next: [{ to: 'letter', label: 'Continue' }],
  },
  {
    id: 'letter',
    type: 'form',
    title: 'Write your letter',
    description: 'This is the last thing they read. Take your time.',
    fieldNames: ['letter', 'signoff', 'wishLine', 'finaleLine'],
    next: [{ to: 'review', label: 'Review' }],
  },
  {
    id: 'review',
    type: 'preview-review',
    title: 'Check everything',
    description: 'Preview the full surprise exactly as they will see it.',
    fieldNames: [],
    next: [],
  },
];

export interface RecipientScene {
  id: string;
  title: string;
  component: string;
  fieldBindings: string[];
  visibleWhen?: Condition;
  completionGate: string;
  next: Transition[];
}

export const RECIPIENT_SCENES: RecipientScene[] = [
  {
    id: 'gift',
    title: 'A gift is waiting',
    component: 'GiftScene',
    fieldBindings: ['recipientName', 'palette'],
    completionGate: 'tap-open-gift',
    next: [
      { to: 'darkroom', when: { field: 'surpriseStart', op: 'equals', value: 'lights' }, label: 'Open it' },
      { to: 'banner', label: 'Open it', priority: 100 },
    ],
  },
  {
    id: 'darkroom',
    title: 'Lights off on purpose',
    component: 'DarkRoomScene',
    fieldBindings: [],
    visibleWhen: { field: 'surpriseStart', op: 'equals', value: 'lights' },
    completionGate: 'switch-on-lights',
    next: [{ to: 'banner', label: 'Switch on the lights' }],
  },
  {
    id: 'banner',
    title: 'Happy birthday banner',
    component: 'BannerScene',
    fieldBindings: ['recipientName', 'birthdayDate', 'showAge', 'age'],
    completionGate: 'continue-button',
    next: [{ to: 'cake', label: 'There is more' }],
  },
  {
    id: 'cake',
    title: 'Cut the cake',
    component: 'CakeScene',
    fieldBindings: [],
    completionGate: 'swipe-or-button-cut',
    next: [{ to: 'wish', label: 'Make a wish' }],
  },
  {
    id: 'wish',
    title: 'Blow out the candles and wish',
    component: 'WishScene',
    fieldBindings: ['wishLine'],
    completionGate: 'candles-out-and-wish',
    next: [
      { to: 'memories', when: { field: 'photos', op: 'isNotEmpty' }, label: 'Continue' },
      { to: 'letter', label: 'Continue', priority: 100 },
    ],
  },
  {
    id: 'memories',
    title: 'Memories',
    component: 'MemoriesScene',
    fieldBindings: ['photos'],
    visibleWhen: { field: 'photos', op: 'isNotEmpty' },
    completionGate: 'continue-button',
    next: [{ to: 'letter', label: 'Read your letter' }],
  },
  {
    id: 'letter',
    title: 'The letter',
    component: 'LetterScene',
    fieldBindings: ['recipientName', 'letter', 'signoff', 'senderName'],
    completionGate: 'continue-button',
    next: [{ to: 'finale', label: 'One last thing' }],
  },
  {
    id: 'finale',
    title: 'Finale',
    component: 'FinaleScene',
    fieldBindings: ['recipientName', 'senderName', 'finaleLine'],
    completionGate: 'replay',
    next: [],
  },
];

function fieldValue(payload: Record<string, unknown>, field: string): unknown {
  return payload[field];
}

export function evaluate(cond: Condition | undefined, payload: Record<string, unknown>): boolean {
  if (!cond) return true;
  const v = fieldValue(payload, cond.field);
  switch (cond.op) {
    case 'equals':
      return v === cond.value;
    case 'notEquals':
      return v !== cond.value;
    case 'isEmpty':
      return v == null || v === '' || (Array.isArray(v) && v.length === 0);
    case 'isNotEmpty':
      return !(v == null || v === '' || (Array.isArray(v) && v.length === 0));
  }
}

/** Picks the first matching transition; unconditional/fallback transitions use priority 100. */
export function nextId(transitions: Transition[], payload: Record<string, unknown>): string | null {
  const sorted = [...transitions].sort((a, b) => (a.priority ?? 0) - (b.priority ?? 0));
  for (const t of sorted) if (evaluate(t.when, payload)) return t.to;
  return null;
}

export function walk<T extends { id: string; next: Transition[] }>(
  graph: T[],
  startId: string,
  payload: Record<string, unknown>
): string[] {
  const byId = new Map(graph.map((s) => [s.id, s]));
  const path: string[] = [];
  let cur: string | null = startId;
  while (cur && byId.has(cur) && path.length <= graph.length) {
    path.push(cur);
    cur = nextId(byId.get(cur)!.next, payload);
  }
  return path;
}

export const builderPath = (p: Payload) => walk(BUILDER_SCREENS, 'names', p as unknown as Record<string, unknown>);
export const recipientPath = (p: Payload) => walk(RECIPIENT_SCENES, 'gift', p as unknown as Record<string, unknown>);

export type FieldErrors = Partial<Record<keyof Payload, string>>;

export function validateScreen(screenId: string, p: Payload): FieldErrors {
  const e: FieldErrors = {};
  const clean = (s: string) => s.trim();
  if (screenId === 'names') {
    if (!clean(p.recipientName)) e.recipientName = 'Add their name';
    else if (p.recipientName.length > LIMITS.name) e.recipientName = `Keep it under ${LIMITS.name} characters`;
    if (!clean(p.senderName)) e.senderName = 'Add your name';
    else if (p.senderName.length > LIMITS.name) e.senderName = `Keep it under ${LIMITS.name} characters`;
  }
  if (screenId === 'birthday') {
    if (p.birthdayDate && !/^\d{4}-\d{2}-\d{2}$/.test(p.birthdayDate)) e.birthdayDate = 'Use a valid date';
    if (p.showAge) {
      if (p.age == null || !Number.isInteger(p.age) || p.age < LIMITS.ageMin || p.age > LIMITS.ageMax) {
        e.age = `Enter an age from ${LIMITS.ageMin} to ${LIMITS.ageMax}`;
      }
    }
  }
  if (screenId === 'photos') {
    if (p.photos.length < LIMITS.photosMin) e.photos = 'Add at least one photo, or go back and skip photos';
    if (p.photos.length > LIMITS.photosMax) e.photos = `Up to ${LIMITS.photosMax} photos`;
    if (p.photos.some((ph) => ph.caption.length > LIMITS.caption)) e.photos = `Captions are up to ${LIMITS.caption} characters`;
  }
  if (screenId === 'letter') {
    const len = clean(p.letter).length;
    if (len < LIMITS.letterMin) e.letter = `Write at least ${LIMITS.letterMin} characters`;
    if (p.letter.length > LIMITS.letterMax) e.letter = `Keep it under ${LIMITS.letterMax} characters`;
    if (p.signoff.length > LIMITS.signoff) e.signoff = `Up to ${LIMITS.signoff} characters`;
    if (p.wishLine.length > LIMITS.wishLine) e.wishLine = `Up to ${LIMITS.wishLine} characters`;
    if (p.finaleLine.length > LIMITS.finaleLine) e.finaleLine = `Up to ${LIMITS.finaleLine} characters`;
  }
  return e;
}

/** Normalises any incoming payload (demo file, host bridge, draft) into a safe Payload. */
export function sanitizePayload(raw: unknown): Payload {
  const r = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
  const str = (v: unknown, max: number) => (typeof v === 'string' ? v.slice(0, max) : '');
  const photos = Array.isArray(r.photos)
    ? r.photos
        .filter((x): x is Record<string, unknown> => !!x && typeof x === 'object')
        .map((x) => ({ src: safeMediaSrc(x.src), caption: str(x.caption, LIMITS.caption) }))
        .filter((x) => x.src)
        .slice(0, LIMITS.photosMax)
    : [];
  const ageNum = typeof r.age === 'number' && Number.isInteger(r.age) ? r.age : null;
  return {
    recipientName: str(r.recipientName, LIMITS.name),
    senderName: str(r.senderName, LIMITS.name),
    birthdayDate: typeof r.birthdayDate === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(r.birthdayDate) ? r.birthdayDate : '',
    showAge: r.showAge === true && ageNum != null,
    age: ageNum != null && ageNum >= LIMITS.ageMin && ageNum <= LIMITS.ageMax ? ageNum : null,
    surpriseStart: r.surpriseStart === 'straight' ? 'straight' : 'lights',
    palette: r.palette === 'lavender' || r.palette === 'sunshine' ? r.palette : 'blush',
    addPhotos: photos.length > 0 || r.addPhotos === 'yes' ? 'yes' : 'no',
    photos: r.addPhotos === 'no' ? [] : photos,
    letter: str(r.letter, LIMITS.letterMax),
    signoff: str(r.signoff, LIMITS.signoff) || 'with love,',
    wishLine: str(r.wishLine, LIMITS.wishLine),
    finaleLine: str(r.finaleLine, LIMITS.finaleLine),
  };
}

/** Only same-origin relative paths, blob: previews and https media URLs are rendered. */
export function safeMediaSrc(v: unknown): string {
  if (typeof v !== 'string') return '';
  if (v.startsWith('blob:')) return v;
  if (/^https:\/\/[^\s"'<>]+$/i.test(v)) return v;
  if (/^(\.\/|\/)?[a-z0-9_\-/.]+\.(webp|jpe?g|png)$/i.test(v) && !v.includes('..')) return v;
  return '';
}

/** Formats a date-only string without timezone shifts (no Date parsing of YYYY-MM-DD as UTC). */
export function formatBirthday(iso: string, locale = 'en-IN'): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso);
  if (!m) return '';
  const d = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]), 12);
  return new Intl.DateTimeFormat(locale, { day: 'numeric', month: 'long' }).format(d);
}

export function ordinal(n: number): string {
  const s = ['th', 'st', 'nd', 'rd'];
  const v = n % 100;
  return `${n}${s[(v - 20) % 10] || s[v] || s[0]}`;
}
