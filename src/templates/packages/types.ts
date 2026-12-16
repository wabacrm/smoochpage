/** Listing data the server derives from an active, admin-approved template package (never from client input). */
export interface PackageImage {
  url: string;
  alt: string;
  caption?: string;
  role?: string;
  width: number;
  height: number;
}

export interface PackageListing {
  package_id: string;
  template_id: string;
  version: string;
  protocol: string;
  entry: string;
  short_description: string;
  description: string;
  thumbnail: PackageImage & { focal_point?: { x: number; y: number } | null };
  gallery: PackageImage[];
  demo_video: {
    url: string;
    poster: string;
    duration_seconds: number;
    width: number;
    height: number;
    caption: string;
    has_audio: boolean;
  };
  live_demo: boolean;
  sections: {
    overview_heading: string;
    highlights: { title: string; description: string }[];
    how_it_works: { title: string; description: string }[];
    whats_included: { title: string; description: string }[];
    faq: { question: string; answer: string }[];
  };
  audio: { enabled: boolean; music_tracks: number; sound_effects: number };
  media_limits: {
    id: string;
    field: string | null;
    max_items: number | null;
    accepted_mime_types: string[];
    max_file_size_bytes: number;
  }[];
}

const RUNTIME_PREFIX = /^(https:\/\/[a-z0-9.-]+)?\/api\/template-files\.php\//i;

function safeUrl(v: unknown): string {
  return typeof v === 'string' && RUNTIME_PREFIX.test(v) && !v.includes('..') ? v : '';
}
function str(v: unknown, max = 2000): string {
  return typeof v === 'string' ? v.slice(0, max) : '';
}
function arr<T>(v: unknown, map: (x: Record<string, unknown>) => T | null, max = 20): T[] {
  if (!Array.isArray(v)) return [];
  return v
    .slice(0, max)
    .map((x) => (x && typeof x === 'object' ? map(x as Record<string, unknown>) : null))
    .filter((x): x is T => x !== null);
}

/** Defensive normalisation of the server listing block (drops anything malformed). */
export function normalizePackageListing(raw: unknown): PackageListing | undefined {
  if (!raw || typeof raw !== 'object') return undefined;
  const r = raw as Record<string, unknown>;
  const entry = safeUrl(r.entry);
  const thumb = (r.thumbnail ?? {}) as Record<string, unknown>;
  const video = (r.demo_video ?? {}) as Record<string, unknown>;
  const sections = (r.sections ?? {}) as Record<string, unknown>;
  const audio = (r.audio ?? {}) as Record<string, unknown>;
  if (!entry || !safeUrl(thumb.url)) return undefined;
  const image = (x: Record<string, unknown>): PackageImage | null =>
    safeUrl(x.url)
      ? { url: safeUrl(x.url), alt: str(x.alt, 300), caption: str(x.caption, 200), role: str(x.role, 40), width: Number(x.width) || 0, height: Number(x.height) || 0 }
      : null;
  return {
    package_id: str(r.package_id, 40),
    template_id: str(r.template_id, 100),
    version: str(r.version, 40),
    protocol: str(r.protocol, 40),
    entry,
    short_description: str(r.short_description, 300),
    description: str(r.description, 4000),
    thumbnail: { ...(image(thumb) as PackageImage), focal_point: null },
    gallery: arr(r.gallery, image, 10),
    demo_video: {
      url: safeUrl(video.url),
      poster: safeUrl(video.poster),
      duration_seconds: Number(video.duration_seconds) || 0,
      width: Number(video.width) || 0,
      height: Number(video.height) || 0,
      caption: str(video.caption, 300),
      has_audio: Boolean(video.has_audio),
    },
    live_demo: Boolean(r.live_demo),
    sections: {
      overview_heading: str(sections.overview_heading, 200),
      highlights: arr(sections.highlights, (x) => ({ title: str(x.title, 120), description: str(x.description, 400) }), 12),
      how_it_works: arr(sections.how_it_works, (x) => ({ title: str(x.title, 120), description: str(x.description, 400) }), 10),
      whats_included: arr(sections.whats_included, (x) => ({ title: str(x.title, 120), description: str(x.description, 400) }), 20),
      faq: arr(sections.faq, (x) => ({ question: str(x.question, 200), answer: str(x.answer, 800) }), 12),
    },
    audio: { enabled: Boolean(audio.enabled), music_tracks: Number(audio.music_tracks) || 0, sound_effects: Number(audio.sound_effects) || 0 },
    media_limits: arr(r.media_limits, (x) => ({
      id: str(x.id, 80),
      field: typeof x.field === 'string' ? x.field.slice(0, 80) : null,
      max_items: typeof x.max_items === 'number' ? x.max_items : null,
      accepted_mime_types: Array.isArray(x.accepted_mime_types) ? x.accepted_mime_types.map((m) => str(m, 40)) : [],
      max_file_size_bytes: Number(x.max_file_size_bytes) || 0,
    }), 10),
  };
}
