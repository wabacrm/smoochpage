import type { CSSProperties } from 'react';
import type { MohitProduct } from '../data/catalog';

interface PosterMeta {
  kicker: string;
  titleTop: string;
  titleAccent: string;
  desc: string;
  chips: [string, string, string];
  bg: string;
  accent: string;
  shots?: [string, string];
  crop?: boolean;
  rightPos?: string;
}

const THEME = {
  rose: {
    bg: 'linear-gradient(135deg, #FFF5F5 0%, #FBE7EA 56%, #F5D6DE 100%)',
    accent: '#9E1F3A',
  },
  blush: {
    bg: 'linear-gradient(135deg, #FFF7F4 0%, #FCE8E4 56%, #F7D7D2 100%)',
    accent: '#A62C42',
  },
  lavender: {
    bg: 'linear-gradient(135deg, #FBF5FF 0%, #EFE4FA 56%, #E3D2F6 100%)',
    accent: '#6F2A7A',
  },
  cream: {
    bg: 'linear-gradient(135deg, #FFFBF3 0%, #F9EFE0 56%, #F2E0C8 100%)',
    accent: '#9A3D1E',
  },
  festive: {
    bg: 'linear-gradient(135deg, #FFF7F0 0%, #FCE6D6 56%, #F6D2BA 100%)',
    accent: '#9E3119',
  },
  mint: {
    bg: 'linear-gradient(135deg, #F5FBF9 0%, #E3F3EE 56%, #CFE9E1 100%)',
    accent: '#1E6153',
  },
  sky: {
    bg: 'linear-gradient(135deg, #F6F8FF 0%, #E6ECFC 56%, #D7E0F8 100%)',
    accent: '#2B427E',
  },
} as const;

const POSTER_META: Record<string, PosterMeta> = {
  midnightbday: {
    kicker: 'INTERACTIVE PARTY',
    titleTop: 'Midnight',
    titleAccent: 'Birthday Bash',
    desc: 'Shoot the winged heart, pop balloons, blow 3D candles & open your letter.',
    chips: ['9 story scenes', '3D cake & bow', 'Hidden letter'],
    ...THEME.rose,
    shots: [
      '/screenshots/midnight-birthday-bash/scene-1.webp',
      '/screenshots/midnight-birthday-bash/scene-2.webp',
    ],
  },
  love: {
    kicker: 'LOVE EXPERIENCE',
    titleTop: 'For My',
    titleAccent: 'Princess',
    desc: 'Break the wax seal, catch falling stars & unlock a private love note.',
    chips: ['Wax seal reveal', 'Starry mini-game', 'Love letter'],
    ...THEME.rose,
  },
  bday: {
    kicker: 'BIRTHDAY CARD',
    titleTop: 'Birthday',
    titleAccent: 'Special',
    desc: 'Open the envelope, blow out birthday candles & reveal your secret wish.',
    chips: ['Free forever', 'Interactive candles', 'Instant link'],
    ...THEME.blush,
  },
  dinner: {
    kicker: 'SWEET PROPOSAL',
    titleTop: 'Candlelit',
    titleAccent: 'Proposal',
    desc: 'Set a romantic table for two and ask the question they will remember.',
    chips: ['Dinner reveal', 'Yes/No moment', 'Private note'],
    ...THEME.rose,
  },
  bestie: {
    kicker: 'FRIENDSHIP GIFT',
    titleTop: 'Best Friend',
    titleAccent: 'Surprise Box',
    desc: 'Award your favourite human trophies, inside jokes & chaotic memories.',
    chips: ['Bestie awards', 'Custom jokes', 'Shareable link'],
    ...THEME.cream,
  },
  membook: {
    kicker: 'MEMORY BOOK',
    titleTop: 'Photo',
    titleAccent: 'Memory Book',
    desc: 'Turn your photos and favourite captions into a flip-through story.',
    chips: ['Chapter pages', 'Photo keepsake', 'Personal note'],
    ...THEME.lavender,
  },
  diwali: {
    kicker: 'FESTIVE WISH',
    titleTop: 'Diwali:',
    titleAccent: 'Diyas & Lights',
    desc: 'Light five festive diyas together and spark a warm firework blessing.',
    chips: ['Tap to light', 'Firework burst', 'Festive note'],
    ...THEME.festive,
  },
  sorry: {
    kicker: 'CUTE APOLOGY',
    titleTop: 'Sorry —',
    titleAccent: 'Manao Mission',
    desc: 'Cool the anger meter, own up sweetly & win back their smile.',
    chips: ['Anger meter', 'Peace treaty', 'Playful sorry'],
    ...THEME.blush,
  },
  miss: {
    kicker: 'LONG DISTANCE',
    titleTop: 'Miss You',
    titleAccent: 'Pull Closer',
    desc: 'Hold the button to bridge the miles with a warm interactive hug.',
    chips: ['Hold to hug', 'Distance bar', 'Soft note'],
    ...THEME.lavender,
  },
  thanks: {
    kicker: 'GRATITUDE CARD',
    titleTop: 'Thank You',
    titleAccent: 'Note',
    desc: 'Let them tap open a hidden gift box wrapped with heartfelt thanks.',
    chips: ['Free forever', 'Gift reveal', 'Warm note'],
    ...THEME.cream,
  },
  cheer: {
    kicker: 'MOOD LIFTER',
    titleTop: 'Cheer Up',
    titleAccent: 'Little Hug',
    desc: 'Swipe away the rain clouds and bring out a bright little smile.',
    chips: ['Cloud game', 'Feel-good notes', 'Free forever'],
    ...THEME.mint,
  },
  starlight: {
    kicker: 'STARRY JOURNEY',
    titleTop: 'Starlight',
    titleAccent: 'Keepsake',
    desc: 'A dreamy midnight birthday journey filled with stars, balloons & wishes.',
    chips: ['Multi-scene', 'Starry theme', 'Private link'],
    ...THEME.sky,
  },
  boardexam: {
    kicker: 'PLAYFUL QUIZ',
    titleTop: 'Girlfriend',
    titleAccent: 'Board Exam',
    desc: 'Grade their love trivia, award hug tokens & issue a cute certificate.',
    chips: ['Custom quiz', 'Hug tokens', 'Certificate'],
    ...THEME.rose,
  },
  openwhen: {
    kicker: 'LETTER BUNDLE',
    titleTop: 'Open When',
    titleAccent: 'Letters',
    desc: 'Seal multiple envelopes they can open whenever they miss or need you.',
    chips: ['Sealed letters', 'Mood prompts', 'Forever link'],
    ...THEME.blush,
  },
  photopuzzle: {
    kicker: 'PUZZLE REVEAL',
    titleTop: 'Photo',
    titleAccent: 'Puzzle Gift',
    desc: 'Let them slide the tiles together to unlock your favourite photo & note.',
    chips: ['Playable game', 'Your photo', 'Secret reveal'],
    ...THEME.cream,
  },
  bdaycountdown: {
    kicker: '7-DAY COUNTDOWN',
    titleTop: 'Birthday',
    titleAccent: 'Countdown',
    desc: 'Unlock a fresh mini-surprise every single day until the big birthday.',
    chips: ['Daily unlocks', '7 surprises', 'Countdown timer'],
    ...THEME.rose,
  },
  missionmanana: {
    kicker: 'HINGLISH APOLOGY',
    titleTop: 'Mission',
    titleAccent: 'Manana',
    desc: 'Play through a cute apology quest until they press forgive & smile.',
    chips: ['Hinglish vibe', 'Apology quest', 'Forgive meter'],
    ...THEME.lavender,
  },
  bestieworld: {
    kicker: 'BESTIE UNIVERSE',
    titleTop: 'Bestie',
    titleAccent: 'World Box',
    desc: 'Pack friendship memories, inside jokes & cute stickers in one world.',
    chips: ['Memory box', 'Inside jokes', 'Playful UI'],
    ...THEME.cream,
  },
  dilsefm: {
    kicker: 'RETRO RADIO',
    titleTop: 'Dil Se FM',
    titleAccent: 'Dedication',
    desc: 'Host a late-night radio show dedicating songs & notes just for them.',
    chips: ['Radio tuning', 'Song notes', 'Audio vibe'],
    ...THEME.blush,
  },
  littleworld: {
    kicker: 'DESKTOP OS',
    titleTop: 'Little',
    titleAccent: 'Secret World',
    desc: 'A tiny pastel desktop stuffed with folders, photos & hidden notes.',
    chips: ['Mini OS', 'Secret folders', 'Photo notes'],
    ...THEME.lavender,
  },
  ourlittleworld: {
    kicker: 'COUPLE UNIVERSE',
    titleTop: 'Our Little',
    titleAccent: 'World',
    desc: 'Revisit cassette tapes, chat snippets & tiny moments only you two know.',
    chips: ['Cassette deck', 'Chat memories', 'Photo card'],
    ...THEME.cream,
  },
  supposedtobehere: {
    kicker: 'HEARTFELT STORY',
    titleTop: 'Supposed',
    titleAccent: 'To Be Here',
    desc: 'Share unsent drafts, quiet thoughts & everything you wished to say.',
    chips: ['Unsent drafts', 'Story pacing', 'Emotional note'],
    ...THEME.blush,
  },
  makeyourown: {
    kicker: 'CUSTOM STUDIO',
    titleTop: 'Make Your',
    titleAccent: 'Own Page',
    desc: 'Build a multi-page personalised surprise tailored exactly to your story.',
    chips: ['Custom pages', 'Flexible flow', 'Private link'],
    ...THEME.mint,
  },
  oursong: {
    kicker: 'SONG REEL',
    titleTop: 'Favourite',
    titleAccent: 'Song Gift',
    desc: 'Spin a custom vinyl record paired with lyrics, photos & your dedication.',
    chips: ['Vinyl player', 'Song story', 'Dedication'],
    ...THEME.rose,
  },
  nightoflights: {
    kicker: 'DIWALI STORY',
    titleTop: 'A Night Full',
    titleAccent: 'Of Lights',
    desc: 'Float glowing lanterns, light diyas & send a warm festive message.',
    chips: ['Lantern sky', 'Diya lights', 'Warm wishes'],
    ...THEME.festive,
  },
  dilsebook: {
    kicker: 'EDITORIAL ZINE',
    titleTop: 'Dil Se Book',
    titleAccent: 'Volume 1',
    desc: 'A 14-page personalised love magazine with photos, tickets & chai menus.',
    chips: ['14 zine pages', '26 photo slots', 'Page flips'],
    ...THEME.cream,
    shots: [
      '/screenshots/dilsebook/0.webp',
      '/screenshots/dilsebook/1.webp',
    ],
    rightPos: 'left center',
  },
  museum3d: {
    kicker: '3D GALLERY',
    titleTop: '3D Museum',
    titleAccent: 'Of Memories',
    desc: 'Stroll a private 3D gallery displaying your favourite framed photos.',
    chips: ['3D walkthrough', 'Framed photos', 'Guided notes'],
    ...THEME.rose,
  },
  christmas3d: {
    kicker: '3D WONDERLAND',
    titleTop: 'Christmas',
    titleAccent: 'Wonderland 3D',
    desc: 'Walk a glowing 3D snowy village with an aurora sky, express train, Santa sleigh & letter.',
    chips: ['Aurora 3D town', 'Express train', 'Fireworks & hug'],
    ...THEME.sky,
  },
  newyear3d: {
    kicker: '3D ROOFTOP PARTY',
    titleTop: 'New Year',
    titleAccent: '2027 3D Party',
    desc: 'Midnight skyline rooftop with glowing 2027 lights, champagne tower, wish lanterns & fireworks.',
    chips: ['3D city skyline', 'Wish lanterns', 'Fireworks show'],
    ...THEME.cream,
  },
  dreamybday: {
    kicker: '3D BIRTHDAY',
    titleTop: 'Dreamy 3D',
    titleAccent: 'Birthday',
    desc: 'Blow out a 3D birthday cake, spin the photo ring & claim cute coupons.',
    chips: ['3D cake', 'Photo ring', 'Gift coupons'],
    ...THEME.rose,
    shots: [
      '/screenshots/dreamy-3d-birthday/02-cake.png',
      '/screenshots/dreamy-3d-birthday/03-photo-ring.png',
    ],
    crop: true,
  },
  album3d: {
    kicker: '3D ALBUM',
    titleTop: '3D Photo',
    titleAccent: 'Story Album',
    desc: 'Flip real 3D pages filled with your chapters, photos & dedication.',
    chips: ['3D page flip', 'Photo spreads', 'Keepsake link'],
    ...THEME.blush,
  },
  myhero: {
    kicker: '3D AWARD SHOW',
    titleTop: 'My Hero,',
    titleAccent: 'Always',
    desc: 'Roll out the red carpet with a glowing 3D trophy made just for them.',
    chips: ['3D trophy', 'Award speech', 'Red carpet'],
    ...THEME.sky,
  },
};

export function hasPosterCover(product: MohitProduct): boolean {
  return !product.pkg && Object.hasOwn(POSTER_META, product.templateKey);
}

export function TemplateIcon({ product, compact = false }: { product: MohitProduct; compact?: boolean }) {
  const key = product.templateKey;

  if (key === 'midnightbday' && !product.pkg && compact) {
    return <img src="/assets/midnightbday/heart.svg" alt="" className="m-midnight-icon" />;
  }

  if (compact) return <>{product.emoji}</>;

  const meta = !product.pkg ? POSTER_META[key] : undefined;
  if (meta) {
    const leftShot = meta.shots ? meta.shots[0] : `/screenshots/${key}/0.webp`;
    const rightShot = meta.shots ? meta.shots[1] : `/screenshots/${key}/1.webp`;
    const pillLabel = (product.badge ? product.badge.replace(/^[^\p{L}\p{N}]+/u, '').trim() : meta.kicker) || meta.kicker;
    const style = {
      background: meta.bg,
      '--poster-accent': meta.accent,
    } as CSSProperties;

    return (
      <div className={`m-poster ${meta.crop ? 'is-cropped' : ''}`} style={style} aria-hidden="true">
        <div className="m-poster-copy">
          <div className="m-poster-brand">
            <img src="/logo.png" alt="" width={24} height={24} decoding="async" />
            <span>SmoochPage</span>
          </div>

          <div className="m-poster-pill">
            <span className="m-poster-dot" />
            <span>{pillLabel}</span>
          </div>

          <div className="m-poster-title">
            <span>{meta.titleTop}</span>
            <em>{meta.titleAccent}</em>
          </div>

          <p className="m-poster-desc">{meta.desc}</p>

          <div className="m-poster-chips">
            {meta.chips.map((chip) => (
              <span key={chip} className="m-poster-chip">
                <span className="m-poster-chip-dot" />
                {chip}
              </span>
            ))}
          </div>

          <div className="m-poster-cta-row">
            <span className="m-poster-cta">Make one →</span>
            <span className="m-poster-tagline">made with love</span>
          </div>
        </div>

        <div className="m-poster-phones">
          <div className="m-poster-phone is-left">
            <div className="m-poster-screen">
              <img src={leftShot} alt="" loading="lazy" decoding="async" />
            </div>
          </div>
          <div className="m-poster-phone is-right">
            <div className="m-poster-screen">
              <img
                src={rightShot}
                alt=""
                loading="lazy"
                decoding="async"
                style={meta.rightPos ? { objectPosition: meta.rightPos } : undefined}
              />
            </div>
          </div>
        </div>
      </div>
    );
  }

  return <span className="m-card-emoji">{product.emoji}</span>;
}
