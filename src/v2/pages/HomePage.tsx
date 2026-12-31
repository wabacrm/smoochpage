import { isNewYear } from '../components/newYearSchedule'
import { NewYearSky, NewYearCreateLink } from '../components/NewYearSky'
import { SpecialGiftsSection } from '../components/SpecialGiftsSection'
import React, { Suspense, lazy, useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  ArrowRight,
  ArrowUpRight,
  Building2,
  Clock,
  Globe,
  Lock,
  Mail,
  QrCode,
  Sparkles,
  Wand2,
  X,
} from 'lucide-react';
import {
  FAQ_CHATS,
  HOW_IT_WORKS_STEPS,
  OCCASIONS,
  TESTIMONIALS,
  type TestimonialItem,
} from '../data/catalog';
import { MohitNavbar } from '../../mohit/components/MohitNavbar';
import '../../mohit/mohit.css';
import { Footer } from '../components/Footer';
import { OccasionPillStrip } from '../components/Navbar';
import { SmoochBotWidget } from '../components/SmoochBotWidget';
import '../v2-theme.css';

// Three.js is heavy, so it only downloads on days this scene is shown.
const SakuraValleyHeroCanvas = lazy(() =>
  import('../components/SakuraValleyHeroCanvas').then((m) => ({ default: m.SakuraValleyHeroCanvas })),
);

interface ChatMessage {
  id: string;
  sender: 'bot' | 'user';
  text: string;
}

const BENTO_PERKS = [
  {
    icon: Wand2,
    tag: 'Interactive',
    title: '14 mini-scenes inside',
    desc: 'Light switch, bow & arrow, blooming tree, blowable cake, balloons, letter & fireworks.',
    gradient: 'linear-gradient(125deg, #FFF5F7 0%, #F7DCE5 100%)',
  },
  {
    icon: Lock,
    tag: 'Private',
    title: 'Locked with your PIN',
    desc: 'Only the person with your link and secret 4 or 6 digit PIN can open it.',
    gradient: 'linear-gradient(125deg, #F5F2FF 0%, #E7DFFF 100%)',
  },
  {
    icon: Sparkles,
    tag: 'Risk-free',
    title: 'Watch free, pay ₹149',
    desc: 'Walk through the entire gift with your own names and photos before paying once by UPI.',
    gradient: 'linear-gradient(125deg, #FFF8EC 0%, #FCE7C6 100%)',
  },
  {
    icon: Clock,
    tag: 'Instant',
    title: 'Live link for 90 days',
    desc: 'Appears in seconds after UPI. Open it at midnight as many times as they like.',
    gradient: 'linear-gradient(125deg, #EFFAF5 0%, #D4F1E4 100%)',
  },
];

const HERO_VIBES = [
  {
    id: 'birthday',
    label: 'Birthday',
    emoji: '🎂',
    href: '/templates/midnight-birthday-bash',
    tagLine: 'Happy birthday',
    inside: ['a 3D cake to blow out', 'a bow to pull', 'your secret letter'],
    cta: 'Start Birthday Gift — ₹149',
    phoneImg: '/assets/om/om-hp-h-phone-v1.webp',
  },
  {
    id: 'girlfriend',
    label: 'Love',
    emoji: '💖',
    href: '/templates/for-my-princess',
    tagLine: 'For my favourite person',
    inside: ['10 rooms of memories', 'your love note', 'soft music inside'],
    cta: 'Start Love Gift — ₹149',
    phoneImg: '/assets/om/om-hp-g-girlfriend-v2.webp',
  },
  {
    id: 'friendship',
    label: 'Best friend',
    emoji: '🫶',
    href: '/templates/bestie-world-friendship',
    tagLine: 'To my partner in crime',
    inside: ['our friendship museum', 'inside jokes', 'knock three times'],
    cta: 'Start Friend Gift — ₹149',
    phoneImg: '/assets/om/om-hp-g-friendship-v2.webp',
  },
  {
    id: 'anniversary',
    label: 'Anniversary',
    emoji: '✨',
    href: '/templates/3d-photo-album',
    tagLine: 'Happy anniversary',
    inside: ['a timeline in gold', 'our best photos', 'a promise note'],
    cta: 'Start Anniversary — ₹149',
    phoneImg: '/assets/om/om-hp-g-anniversary-v2.webp',
  },
  {
    id: 'surprise',
    label: 'Proposal',
    emoji: '💍',
    href: '/templates/sweet-proposal',
    tagLine: 'One big question',
    inside: ['music & photos', 'a sweet build-up', 'the Yes button'],
    cta: 'Start Proposal — ₹149',
    phoneImg: '/assets/om/om-hp-g-surprise-v2.webp',
  },
  {
    id: 'apology',
    label: 'Apology',
    emoji: '🌷',
    href: '/templates/seal-todo-sorry',
    tagLine: 'I’m really sorry',
    inside: ['honest words', 'a gentle promise', 'one last question'],
    cta: 'Start Apology — ₹149',
    phoneImg: '/assets/om/om-hp-g-apology-v2.webp',
  },
];

const AUDIENCE_ROTATION = [
  'for her',
  'for him',
  'for a best friend',
  'for your wife',
  'for your husband',
];

function getTimeToMidnight(): { h: string; m: string; s: string } {
  const now = new Date();
  const mid = new Date(now);
  mid.setHours(24, 0, 0, 0);
  const diff = Math.max(0, Math.floor((mid.getTime() - now.getTime()) / 1000));
  const h = String(Math.floor(diff / 3600)).padStart(2, '0');
  const m = String(Math.floor((diff % 3600) / 60)).padStart(2, '0');
  const s = String(diff % 60).padStart(2, '0');
  return { h, m, s };
}

export const HomePage: React.FC = () => {
  const navigate = useNavigate();

  // Hero state (exact Cutiepage centered hero + live customizer dock)
  const [recipientName, setRecipientName] = useState('Ananya');
  const [senderName, setSenderName] = useState('Rahul');
  const [vibeId, setVibeId] = useState('birthday');
  const [audienceIdx, setAudienceIdx] = useState(0);
  const [liveMakers, setLiveMakers] = useState(() => Math.floor(Math.random() * 191) + 10);
  const [midnightLeft, setMidnightLeft] = useState(getTimeToMidnight);

  // Three steps interactive state
  const [activeStep, setActiveStep] = useState(0);
  const [stepProgressKey, setStepProgressKey] = useState(0);

  // Testimonial lightbox
  const [zoomedItem, setZoomedItem] = useState<TestimonialItem | null>(null);

  // Interactive FAQ Chat
  const [messages, setMessages] = useState<ChatMessage[]>([
    { id: 'b0', sender: 'bot', text: 'Hi! What would you like to know?' },
    { id: 'u0', sender: 'user', text: 'Can I see it before I pay?' },
    {
      id: 'b1',
      sender: 'bot',
      text: 'Yes. Every gift has a free preview with your own names and photos, exactly as they will see it. You pay ₹149 only when you love it.',
    },
  ]);
  const [askedIds, setAskedIds] = useState<string[]>([]);
  const [isTyping, setIsTyping] = useState(false);
  const chatScrollRef = useRef<HTMLDivElement>(null);

  // Interactive Wish Candle
  const [candleLit, setCandleLit] = useState(true);
  const [smokeSeed, setSmokeSeed] = useState(0);

  const displayName = recipientName.trim() || 'Ananya';
  const displaySender = senderName.trim() || 'Rahul';
  const activeVibe = HERO_VIBES.find((v) => v.id === vibeId) || HERO_VIBES[0];

  // Live countdown to midnight + rotating audience phrase
  useEffect(() => {
    const t = setInterval(() => setMidnightLeft(getTimeToMidnight()), 1000);
    return () => clearInterval(t);
  }, []);

  useEffect(() => {
    const t = setInterval(
      () => setAudienceIdx((i) => (i + 1) % AUDIENCE_ROTATION.length),
      2800
    );
    return () => clearInterval(t);
  }, []);

  // Random live makers count (10–200) so it never looks predictable
  useEffect(() => {
    const t = setInterval(() => {
      setLiveMakers((prev) => {
        let next = Math.floor(Math.random() * 191) + 10;
        if (next === prev) next = next < 200 ? next + 1 : 10;
        return next;
      });
    }, 4500);
    return () => clearInterval(t);
  }, []);

  // Auto-advance the 3-step showcase every 4.2s
  useEffect(() => {
    const t = setInterval(() => {
      setActiveStep((s) => (s + 1) % HOW_IT_WORKS_STEPS.length);
      setStepProgressKey((k) => k + 1);
    }, 4200);
    return () => clearInterval(t);
  }, []);

  // Auto-scroll FAQ chat container
  useEffect(() => {
    if (chatScrollRef.current) {
      chatScrollRef.current.scrollTo({
        top: chatScrollRef.current.scrollHeight,
        behavior: 'smooth',
      });
    }
  }, [messages, isTyping]);

  const handleSelectStep = (idx: number) => {
    setActiveStep(idx);
    setStepProgressKey((k) => k + 1);
  };

  const handleAskFaq = (id: string) => {
    void id;
  };
  void handleAskFaq;
  void setMessages;
  void setAskedIds;
  void setIsTyping;

  const handleToggleCandle = () => {
    if (candleLit) {
      setCandleLit(false);
      setSmokeSeed((s) => s + 1);
    } else {
      setCandleLit(true);
    }
  };

  const handleStartGift = (e: React.FormEvent) => {
    e.preventDefault();
    navigate(
      `${activeVibe.href}?name=${encodeURIComponent(displayName)}&from=${encodeURIComponent(displaySender)}`
    );
  };

  const celebrating = isNewYear()
  const remainingChips = FAQ_CHATS.filter((f) => !askedIds.includes(f.id));
  void remainingChips;

  return (
    <div className="v2-shell">
      <div className="mohit-root v2-nav-host" style={{ minHeight: 'auto', background: 'transparent' }}>
        <MohitNavbar />
      </div>
      <OccasionPillStrip />
      <main className="flex-1">
    <div className="omh-paper w-full relative">
      {/* ============================================================
          1. HERO — Exact Cutiepage-Style Centered Hero + 3D Sakura Valley
          ============================================================ */}
      <section className="relative overflow-hidden px-4 sm:px-8 pt-6 sm:pt-9 pb-12 sm:pb-16 flex items-start justify-center">
        {!celebrating && <Suspense fallback={null}><SakuraValleyHeroCanvas /></Suspense>}

        <div className="relative z-10 w-full max-w-[920px] mx-auto text-center flex flex-col items-center">
          {celebrating ? <NewYearSky /> : <NewYearCreateLink />}
          {/* Live pulsing green dot counter (exact Cutiepage vibe) */}
          <div
            className="nyh-makers cp-hero-rise inline-flex items-center gap-2 rounded-full bg-white/80 backdrop-blur-md border border-white/80 px-3.5 py-1.5 shadow-[0_6px_20px_-8px_rgba(46,20,32,0.16)] mb-6"
            style={{ '--i': 0 } as React.CSSProperties}
          >
            <span className="relative flex h-2 w-2">
              <span className="cp-ping absolute inline-flex h-full w-full rounded-full bg-[#12A150] opacity-75" />
              <span className="relative inline-flex h-2 w-2 rounded-full bg-[#12A150]" />
            </span>
            <span className="text-[12.5px] font-medium text-[#3B1D2A]/80">
              <strong className="font-semibold text-[#3B1D2A]">{liveMakers}</strong> people are making their page right now
            </span>
          </div>

          {/* Exact Cutiepage Satoshi 500 Hero H1 + Vertical Rotating Audience */}
          <h1
            className="omh-h1 cp-hero-rise"
            style={{ '--i': 1 } as React.CSSProperties}
          >
            Make a SmoochPage
            <span className="block overflow-hidden h-[1.12em] mt-1">
              <span
                key={audienceIdx}
                className="cp-word-swap text-[#A8284E]"
              >
                {AUDIENCE_ROTATION[audienceIdx]}
              </span>
            </span>
          </h1>

          {/* Clean Midnight Countdown Strip (Cutiepage style) */}
          <div
            className="nyh-regular-clock cp-hero-rise mt-6 flex flex-wrap items-center justify-center gap-4 text-[13px] text-[#6B4D59]"
            style={{ '--i': 2 } as React.CSSProperties}
          >
            <span className="font-medium text-[#3B1D2A]/75">Midnight begins in</span>
            <div className="inline-flex items-center gap-2 font-semibold text-[#3B1D2A] tabular-nums">
              <span className="rounded-lg bg-white/80 backdrop-blur-sm border border-white px-2.5 py-1 shadow-sm">
                {midnightLeft.h} <span className="text-[10px] font-medium text-[#9B7E89] uppercase">hrs</span>
              </span>
              <span className="text-[#A8284E]/50">:</span>
              <span className="rounded-lg bg-white/80 backdrop-blur-sm border border-white px-2.5 py-1 shadow-sm">
                {midnightLeft.m} <span className="text-[10px] font-medium text-[#9B7E89] uppercase">min</span>
              </span>
              <span className="text-[#A8284E]/50">:</span>
              <span className="rounded-lg bg-white/80 backdrop-blur-sm border border-white px-2.5 py-1 shadow-sm">
                {midnightLeft.s} <span className="text-[10px] font-medium text-[#9B7E89] uppercase">sec</span>
              </span>
            </div>
          </div>

          <p
            className="cp-hero-rise mt-4 text-[15px] sm:text-[16px] font-medium text-[#6B4D59]"
            style={{ '--i': 3 } as React.CSSProperties}
          >
            Every template just <strong className="text-[#A8284E] font-semibold">₹149</strong> · Free live preview before you pay once by Razorpay UPI
          </p>

          {/* Frosted Glass Customizer Dock (keeps all user options ultra-clean over the 3D valley) */}
          <form
            onSubmit={handleStartGift}
            className="cp-hero-rise cp-frosted mt-8 w-full max-w-[760px] rounded-[26px] p-4 sm:p-5 space-y-4"
            style={{ '--i': 4 } as React.CSSProperties}
          >
            {/* Vibe Selector Pills */}
            <div className="flex flex-wrap items-center justify-center gap-1.5">
              {HERO_VIBES.map((vibe) => {
                const selected = vibe.id === vibeId;
                return (
                  <button
                    key={vibe.id}
                    type="button"
                    onClick={() => setVibeId(vibe.id)}
                    className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-[13px] font-medium transition-all cursor-pointer border ${
                      selected
                        ? 'bg-[#A8284E] text-white border-[#A8284E] shadow-[0_6px_16px_-6px_rgba(212,11,82,0.65)]'
                        : 'bg-white/80 text-[#6B4D59] border-[#F2DCE4]/80 hover:bg-[#FCE8EE] hover:text-[#8B1F3F]'
                    }`}
                  >
                    <span>{vibe.emoji}</span>
                    <span>{vibe.label}</span>
                  </button>
                );
              })}
            </div>

            {/* Dual Live Name Inputs + Primary CTA */}
            <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5 items-center">
              <div className="sm:col-span-4">
                <input
                  id="hero-name"
                  type="text"
                  maxLength={24}
                  value={recipientName}
                  onChange={(e) => setRecipientName(e.target.value)}
                  placeholder="Their name (e.g. Ananya)"
                  aria-label="Their name"
                  className="w-full rounded-full border border-[#F2DCE4] bg-white px-4 py-3 text-[15px] font-medium text-[#3B1D2A] placeholder:text-[#9B7E89] focus:border-[#A8284E] focus:outline-none transition-colors"
                />
              </div>
              <div className="sm:col-span-4">
                <input
                  id="hero-from"
                  type="text"
                  maxLength={24}
                  value={senderName}
                  onChange={(e) => setSenderName(e.target.value)}
                  placeholder="Your name (e.g. Rahul)"
                  aria-label="From you"
                  className="w-full rounded-full border border-[#F2DCE4] bg-white px-4 py-3 text-[15px] font-medium text-[#3B1D2A] placeholder:text-[#9B7E89] focus:border-[#A8284E] focus:outline-none transition-colors"
                />
              </div>
              <div className="sm:col-span-4">
                <button
                  type="submit"
                  className="w-full omh-cta px-5 py-3 text-[15px] whitespace-nowrap"
                >
                  Make a SmoochPage
                  <ArrowRight className="h-4 w-4" />
                </button>
              </div>
            </div>
          </form>

          <a
            href="#experiences"
            className="cp-hero-rise mt-5 inline-flex items-center gap-1 text-[14px] font-medium text-[#3B1D2A]/75 hover:text-[#A8284E] transition-colors"
            style={{ '--i': 5 } as React.CSSProperties}
          >
            or browse all 8 templates →
          </a>
        </div>
      </section>

      {/* The gifts under /special, right after the hero */}
      <SpecialGiftsSection />

      {/* ============================================================
          2. PICK ONE. MAKE IT THEIRS. — Clean White Product Cards + Make Your Own
          ============================================================ */}
      <section id="experiences" className="omh-sec scroll-mt-28 cp-scroll-reveal">
        <div className="omh-in space-y-10">
          {/* Header Row with Fanned Mini-Preview Collage filling the right side */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-6">
            <div className="space-y-4">
              <h2 className="omh-h2 leading-[1.04]">
                <span className="block text-[#3B1D2A]">Pick one.</span>
                <span className="block text-[#9B7E89]">Make it theirs.</span>
              </h2>
              <div className="flex flex-wrap items-center gap-3">
                <Link
                  to="/templates"
                  className="omh-cta px-6 py-3 text-[14.5px]"
                >
                  See all designs
                  <ArrowRight className="h-4 w-4" />
                </Link>
                <span className="inline-flex items-center gap-1.5 rounded-full bg-white/85 border border-[#F2DCE4] px-3.5 py-2 text-[12.5px] font-medium text-[#6B4D59] shadow-sm">
                  <Sparkles className="h-3.5 w-3.5 text-[#A8284E]" />
                  32+ interactive gifts
                </span>
              </div>
            </div>

            {/* Interactive Tilted Polaroid Preview Stack (fills blank right area cleanly) */}
            <div className="hidden sm:flex items-center gap-4 shrink-0">
              <div className="relative h-[138px] w-[238px] group">
                <Link
                  to="/templates/sweet-proposal"
                  className="absolute left-0 top-3 w-[108px] h-[116px] rounded-[14px] bg-white p-1.5 shadow-[0_14px_28px_-14px_rgba(59,29,42,0.38)] border border-[#F2DCE4] -rotate-[11deg] transition-transform duration-300 group-hover:-rotate-[15deg] group-hover:-translate-x-2"
                >
                  <img
                    loading="lazy"
                    decoding="async"
                    src="/assets/om/om-hp-g-surprise-v2.webp"
                    alt="Proposal gift"
                    className="h-[82px] w-full rounded-[9px] object-cover"
                  />
                  <span className="block pt-1 text-center font-hand text-[12.5px] text-[#3B1D2A] leading-none">
                    proposal 💍
                  </span>
                </Link>
                <Link
                  to="/templates/midnight-birthday-bash"
                  className="absolute left-[64px] top-0 z-10 w-[114px] h-[124px] rounded-[14px] bg-white p-1.5 shadow-[0_18px_34px_-14px_rgba(168,40,78,0.42)] border border-[#F2DCE4] -rotate-[1deg] transition-transform duration-300 group-hover:-translate-y-1.5 group-hover:scale-[1.03]"
                >
                  <img
                    loading="lazy"
                    decoding="async"
                    src="/assets/om/om-hp-g-birthday-v2.webp"
                    alt="Birthday gift"
                    className="h-[88px] w-full rounded-[9px] object-cover"
                  />
                  <span className="block pt-1 text-center font-hand text-[13px] text-[#A8284E] leading-none">
                    birthday 🎂
                  </span>
                </Link>
                <Link
                  to="/new-year-2027"
                  className="absolute right-0 top-3 w-[108px] h-[116px] rounded-[14px] bg-white p-1.5 shadow-[0_14px_28px_-14px_rgba(59,29,42,0.38)] border border-[#F2DCE4] rotate-[10deg] transition-transform duration-300 group-hover:rotate-[14deg] group-hover:translate-x-2"
                >
                  <img
                    loading="lazy"
                    decoding="async"
                    src="/assets/tpl-christmas-3d.jpg"
                    alt="New Year 2027"
                    className="h-[82px] w-full rounded-[9px] object-cover"
                  />
                  <span className="block pt-1 text-center font-hand text-[12.5px] text-[#3B1D2A] leading-none">
                    2027 ✨
                  </span>
                </Link>
              </div>
              <div className="hidden md:flex flex-col gap-2 text-[12.5px] text-[#6B4D59]">
                <span className="inline-flex items-center gap-1.5 rounded-full bg-[#FFF3F6] border border-[#F2DCE4] px-3 py-1 font-medium text-[#3B1D2A]">
                  <Wand2 className="h-3.5 w-3.5 text-[#A8284E]" />
                  Preview free first
                </span>
                <span className="inline-flex items-center gap-1.5 rounded-full bg-[#FFF3F6] border border-[#F2DCE4] px-3 py-1 font-medium text-[#3B1D2A]">
                  <Clock className="h-3.5 w-3.5 text-[#A8284E]" />
                  Ready in 2 mins
                </span>
                <span className="inline-flex items-center gap-1.5 rounded-full bg-[#FFF3F6] border border-[#F2DCE4] px-3 py-1 font-medium text-[#3B1D2A]">
                  <Lock className="h-3.5 w-3.5 text-[#A8284E]" />
                  Private PIN link
                </span>
              </div>
            </div>
          </div>

          {/* Clean 2-Column Upright White Cards Grid (mobile & desktop, matching reference) */}
          <div className="grid grid-cols-2 gap-3 sm:gap-6">
            {OCCASIONS.map((occ) => {
              const isSoon = occ.status === 'soon';
              const isFeatured = occ.id === 'newyear' || occ.id === 'birthday';
              return (
                <div
                  key={occ.id}
                  className="rounded-[20px] sm:rounded-[24px] border border-[#F2DCE4] bg-white p-2.5 sm:p-4 shadow-[0_14px_30px_-22px_rgba(168,40,78,0.18)] hover:shadow-[0_22px_40px_-20px_rgba(168,40,78,0.28)] hover:-translate-y-1 transition-all flex flex-col justify-between gap-2.5 sm:gap-3.5 min-w-0"
                >
                  <div className="min-w-0">
                    {/* Cover thumbnail */}
                    <div
                      className="relative aspect-[16/10] w-full overflow-hidden rounded-[14px] sm:rounded-[16px] mb-2.5 sm:mb-3.5"
                      style={{ backgroundColor: occ.bg }}
                    >
                      <img
                        loading="lazy"
                        decoding="async"
                        src={occ.image}
                        alt={occ.title}
                        className={`h-full w-full object-cover transition-transform duration-500 hover:scale-105 ${
                          isSoon ? 'grayscale-[45%] saturate-[75%]' : ''
                        }`}
                      />
                      <span
                        className={`absolute top-2 left-2 rounded-full px-2 py-0.5 text-[10px] sm:text-[11px] font-bold shadow-sm ${
                          isSoon
                            ? 'bg-white/95 text-[#9B7E89]'
                            : 'bg-[#A8284E] text-white'
                        }`}
                      >
                        {isSoon ? 'Soon' : isFeatured ? 'New' : 'Popular'}
                      </span>
                    </div>

                    {/* Title & Description (zero dummy reviews) */}
                    <div className="px-0.5 sm:px-1 space-y-1">
                      <h3 className="font-display text-[15px] sm:text-[19px] font-semibold text-[#3B1D2A] leading-snug truncate">
                        {occ.title}
                      </h3>
                      <p className="text-[11.5px] sm:text-[13.5px] leading-snug text-[#6B4D59] line-clamp-2">
                        {occ.description}
                      </p>

                      <div className="pt-0.5 flex items-baseline gap-1">
                        <span className="font-display text-[16px] sm:text-[20px] font-bold text-[#3B1D2A]">
                          {isSoon ? 'Soon' : `₹${occ.price}`}
                        </span>
                        {!isSoon && (
                          <span className="text-[10.5px] sm:text-[12.5px] text-[#9B7E89]">one-time</span>
                        )}
                      </div>
                    </div>
                  </div>

                  {/* Two Stacked Full-Width Buttons matching reference */}
                  <div className="space-y-1.5 sm:space-y-2 pt-0.5">
                    {isSoon ? (
                      <button
                        type="button"
                        disabled
                        className="w-full rounded-[12px] sm:rounded-[14px] border border-[#F2DCE4] bg-[#FFFBF7] py-2 sm:py-2.5 text-[12px] sm:text-[14px] font-semibold text-[#9B7E89] cursor-not-allowed"
                      >
                        Coming soon
                      </button>
                    ) : (
                      <>
                        <Link
                          to={occ.href}
                          className="w-full inline-flex items-center justify-center rounded-[12px] sm:rounded-[14px] border border-[#F2DCE4] bg-white hover:bg-[#FFF3F6] py-2 sm:py-2.5 text-[12px] sm:text-[14px] font-semibold text-[#3B1D2A] shadow-[0_2px_8px_rgba(59,29,42,0.04)] transition-colors"
                        >
                          Explore first
                        </Link>
                        <Link
                          to={occ.href}
                          className="w-full omh-cta !rounded-[12px] sm:!rounded-[14px] py-2 sm:py-2.5 text-[12px] sm:text-[14px]"
                        >
                          Make it yours
                        </Link>
                      </>
                    )}
                  </div>
                </div>
              );
            })}
          </div>

          {/* Single-Row "Make your own" Pastel Banner matching theme */}
          <div
            className="rounded-[26px] border border-[#C6EADB] px-6 py-5 sm:px-9 sm:py-6 flex flex-row items-center justify-between gap-4 overflow-hidden shadow-[0_14px_30px_-22px_rgba(16,185,129,0.22)]"
            style={{
              background: 'linear-gradient(120deg, #ECFFF7 0%, #D3F5EA 55%, #C8F1E8 100%)',
            }}
          >
            <div className="flex flex-col sm:flex-row sm:items-center gap-2 sm:gap-6 min-w-0 flex-1">
              <div className="min-w-0">
                <div className="text-[12.5px] font-semibold text-[#1E6B4B]">Make your own</div>
                <h3 className="font-display text-[22px] sm:text-[28px] font-medium tracking-[-0.035em] leading-tight text-[#3B1D2A]">
                  Design a page from scratch.
                </h3>
                <p className="text-[12.5px] text-[#6B4D59] mt-0.5 hidden sm:block">
                  Custom photos, letters, songs & animations
                </p>
              </div>
              <Link
                to="/birthday"
                className="shrink-0 self-start sm:self-center inline-flex items-center gap-1.5 rounded-full bg-white hover:bg-[#FFFBF7] px-5 py-2.5 text-[13.5px] font-semibold text-[#3B1D2A] shadow-sm transition-transform hover:-translate-y-0.5 whitespace-nowrap"
              >
                Start creating <ArrowUpRight className="h-4 w-4 text-[#A8284E]" />
              </Link>
            </div>
            <div className="w-20 h-20 sm:w-24 sm:h-24 rounded-full overflow-hidden border-4 border-white/85 shadow-md shrink-0 bg-white">
              <img
                loading="lazy"
                decoding="async"
                src="/assets/mascot-artist.jpg"
                alt="Design your own gift"
                className="h-full w-full object-cover"
              />
            </div>
          </div>

          {/* Non-Clickable Feature Pills Strip matching uploaded reference */}
          <div className="pt-4 flex flex-col items-center text-center gap-4">
            <div className="flex flex-wrap items-center justify-center gap-2.5 max-w-[540px]">
              {[
                { icon: Globe, label: 'Website gifts' },
                { icon: Mail, label: 'Invites' },
                { icon: QrCode, label: 'QR Studio' },
                { icon: Building2, label: 'Corporate gifting' },
              ].map((pill) => {
                const Icon = pill.icon;
                return (
                  <span
                    key={pill.label}
                    className="inline-flex items-center gap-2 rounded-full border border-[#F2DCE4] bg-white px-4 py-2 text-[14px] font-semibold text-[#3B1D2A] shadow-[0_6px_18px_-12px_rgba(46,20,32,0.18)] select-none cursor-default"
                  >
                    <Icon className="h-4 w-4 text-[#A8284E]" />
                    <span>{pill.label}</span>
                  </span>
                );
              })}
            </div>
            <p className="text-[14px] text-[#6B4D59] max-w-[440px] leading-relaxed">
              Every template and Live Pass includes unlimited edits and password protection.
            </p>
          </div>
        </div>
      </section>

      {/* ============================================================
          3. NEW ORIGINAL SECTION — Cutiepage-Style Pastel Bento Strip
          ============================================================ */}
      <section className="omh-sec cp-scroll-reveal">
        <div className="omh-in">
          <div className="max-w-[580px] mb-10 space-y-2">
            <div className="font-hand text-[14.5px] text-[#A8284E]">why SmoochPage feels different</div>
            <h2 className="omh-h2">Built to feel alive</h2>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
            {BENTO_PERKS.map((perk) => {
              const Icon = perk.icon;
              return (
                <div
                  key={perk.title}
                  className="cp-bento-card p-6 flex flex-col justify-between gap-5"
                  style={{ background: perk.gradient }}
                >
                  <div className="flex items-center justify-between">
                    <span className="flex h-10 w-10 items-center justify-center rounded-2xl bg-white text-[#A8284E] shadow-sm">
                      <Icon className="h-5 w-5" />
                    </span>
                    <span className="rounded-full bg-white/80 px-2.5 py-0.5 text-[11px] font-bold uppercase tracking-wider text-[#8B1F3F]">
                      {perk.tag}
                    </span>
                  </div>
                  <div>
                    <h3 className="font-display text-[20px] text-[#3B1D2A] leading-snug">
                      {perk.title}
                    </h3>
                    <p className="mt-1.5 text-[14px] leading-relaxed text-[#6B4D59]">
                      {perk.desc}
                    </p>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* ============================================================
          4. THREE QUICK STEPS — Animated Progress Bar & Phone Switcher
          ============================================================ */}
      <section id="how-it-works" className="omh-sec scroll-mt-28 cp-scroll-reveal">
        <div className="omh-in grid grid-cols-1 lg:grid-cols-12 gap-12 items-center">
          <div className="lg:col-span-6 space-y-8">
            <h2 className="omh-h2">From idea to link in 3 steps</h2>

            <div className="space-y-4">
              {HOW_IT_WORKS_STEPS.map((step, idx) => {
                const isActive = idx === activeStep;
                return (
                  <button
                    key={step.number}
                    type="button"
                    onClick={() => handleSelectStep(idx)}
                    className={`w-full text-left rounded-[18px] border p-5 transition-all cursor-pointer ${
                      isActive
                        ? 'bg-white border-[#FFB6D4] shadow-[0_14px_30px_-18px_rgba(179,8,68,0.35)]'
                        : 'bg-white/55 border-[#F2DCE4] hover:bg-white'
                    }`}
                  >
                    <div className="flex items-start gap-4">
                      <span
                        className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-[15px] font-bold transition-colors ${
                          isActive ? 'bg-[#A8284E] text-white' : 'bg-[#FCE8EE] text-[#8B1F3F]'
                        }`}
                      >
                        {step.number}
                      </span>
                      <div className="flex-1">
                        <h3 className="text-[17px] font-semibold text-[#3B1D2A] tracking-[-0.005em]">
                          {step.title}
                        </h3>
                        <p className="mt-1 text-[15px] text-[#6B4D59] leading-relaxed">
                          {step.description}
                        </p>
                      </div>
                    </div>

                    <div className="mt-4 h-[3px] w-full overflow-hidden rounded-full bg-[#F2DCE4]">
                      {isActive && (
                        <div
                          key={stepProgressKey}
                          className="h-full bg-[#A8284E] rounded-full anim-bar"
                        />
                      )}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="lg:col-span-6 flex justify-center">
            <div className="w-[260px] sm:w-[290px] rounded-[36px] bg-[#3B1D2A] p-2.5 shadow-[0_24px_44px_-16px_rgba(46,20,32,0.45)]">
              <div className="relative overflow-hidden rounded-[28px] bg-[#FFF3F6] aspect-[9/19]">
                <img
                  key={HOW_IT_WORKS_STEPS[activeStep].number}
                  loading="lazy"
                  decoding="async"
                  src={HOW_IT_WORKS_STEPS[activeStep].image}
                  alt={HOW_IT_WORKS_STEPS[activeStep].title}
                  className="h-full w-full object-cover anim-pop"
                />
                <div className="absolute inset-x-3 bottom-3 rounded-2xl bg-white/94 backdrop-blur-sm p-3.5 shadow-md border border-[#F2DCE4]">
                  <div className="text-[11px] font-bold uppercase tracking-[0.1em] text-[#A8284E]">
                    Step {HOW_IT_WORKS_STEPS[activeStep].number} of 3
                  </div>
                  <div className="text-[14.5px] font-semibold text-[#3B1D2A] mt-0.5">
                    {HOW_IT_WORKS_STEPS[activeStep].title}
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ============================================================
          5. LOVE NOTES MARQUEE — Infinite Smooth Edge-Faded Marquee
          ============================================================ */}
      <section className="py-16 sm:py-24 overflow-hidden cp-scroll-reveal">
        <div className="omh-in px-5 sm:px-8 mb-10 text-center space-y-2">
          <div className="font-hand text-[14.5px] text-[#A8284E]">real reactions after they opened it</div>
          <h2 className="omh-h2">Notes from happy senders</h2>
          <p className="text-[15.5px] text-[#6B4D59]">
            Hover to pause, tap any card to zoom in.
          </p>
        </div>

        <div className="cp-marquee-mask w-full overflow-hidden py-2">
          {/* The first picture to load brings the rest, so none pop in while the row slides. */}
          <div
            className="cp-marquee-track"
            onLoad={(e) => e.currentTarget.querySelectorAll('img').forEach((i) => { i.loading = 'eager' })}
          >
            {[...TESTIMONIALS, ...TESTIMONIALS].map((item, idx) => (
              <button
                key={`${item.id}-${idx}`}
                type="button"
                onClick={() => setZoomedItem(item)}
                className="shrink-0 w-[260px] sm:w-[290px] text-left rounded-[18px] border border-[#F2DCE4] bg-white p-4 shadow-[0_14px_28px_-20px_rgba(179,8,68,0.28)] hover:shadow-[0_20px_36px_-18px_rgba(179,8,68,0.42)] hover:-translate-y-1 transition-all cursor-pointer flex flex-col justify-between"
              >
                <div className="aspect-[4/5] w-full overflow-hidden rounded-[12px] bg-[#FFF3F6] mb-3.5">
                  <img
                    loading="lazy"
                    decoding="async"
                    src={item.image}
                    alt={item.source}
                    className="h-full w-full object-cover object-top"
                  />
                </div>
                <p className="text-[14px] leading-relaxed text-[#3B1D2A] font-medium">
                  {item.quote}
                </p>
                <div className="mt-2.5 font-hand text-[12.5px] text-[#9B7E89]">
                  {item.source}
                </div>
              </button>
            ))}
          </div>
        </div>
      </section>

      {/* Testimonial Lightbox */}
      {zoomedItem && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 backdrop-blur-sm p-5"
          onClick={() => setZoomedItem(null)}
        >
          <div
            className="relative max-w-[440px] w-full rounded-[22px] bg-white p-5 shadow-[0_30px_60px_-20px_rgba(0,0,0,0.6)] anim-pop"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              onClick={() => setZoomedItem(null)}
              aria-label="Close"
              className="absolute -top-3 -right-3 flex h-9 w-9 items-center justify-center rounded-full bg-white text-[#3B1D2A] shadow-md cursor-pointer"
            >
              <X className="h-4 w-4" />
            </button>
            <div className="overflow-hidden rounded-[14px] bg-[#FFF3F6] mb-4 max-h-[60vh]">
              <img
                src={zoomedItem.image}
                alt={zoomedItem.source}
                className="w-full h-full object-cover object-top"
              />
            </div>
            <p className="text-[16px] leading-relaxed text-[#3B1D2A] font-medium">
              {zoomedItem.quote}
            </p>
            <p className="mt-2 font-hand text-[13px] text-[#9B7E89]">{zoomedItem.source}</p>
          </div>
        </div>
      )}

      {/* ============================================================
          6. INTERACTIVE WISH CANDLE (Moved above FAQ for fresh flow)
          ============================================================ */}
      <section className="omh-sec !py-16 sm:!py-24 cp-scroll-reveal">
        <div className="omh-in flex flex-col items-center text-center space-y-6">
          <button
            type="button"
            onClick={handleToggleCandle}
            aria-label={candleLit ? 'Blow out the candle' : 'Light the candle again'}
            className="group relative flex flex-col items-center pt-14 pb-2 focus:outline-none cursor-pointer"
          >
            <div className="relative h-14 w-16 mb-[-2px]">
              {candleLit ? (
                <>
                  <span
                    aria-hidden
                    className="absolute left-1/2 top-5 h-16 w-16 rounded-full bg-[#FFD93D]/45 blur-xl anim-glow"
                  />
                  <span
                    aria-hidden
                    className="absolute left-1/2 bottom-1 h-9 w-5 rounded-[50%_50%_45%_45%/60%_60%_40%_40%] bg-gradient-to-t from-[#FF6B6B] via-[#FFD93D] to-[#FFFDF7] shadow-[0_0_16px_rgba(255,217,61,0.8)] anim-flick"
                  />
                </>
              ) : (
                <div key={smokeSeed} aria-hidden className="pointer-events-none">
                  {[-10, 6, 18].map((sx, idx) => (
                    <span
                      key={idx}
                      className="absolute left-1/2 bottom-1 h-4 w-4 rounded-full bg-[#9B7E89]/45 blur-[2px] anim-smoke"
                      style={
                        {
                          '--sx': `${sx}px`,
                          animationDelay: `${idx * 0.16}s`,
                        } as React.CSSProperties
                      }
                    />
                  ))}
                </div>
              )}
              <span className="absolute left-1/2 -translate-x-1/2 bottom-0 h-2.5 w-[3px] rounded-full bg-[#3B1D2A]" />
            </div>

            <div className="h-14 w-5 rounded-t-[6px] bg-gradient-to-r from-[#FF8FA3] via-[#FFB6D4] to-[#A8284E] shadow-sm relative overflow-hidden">
              <div className="absolute inset-0 opacity-35 bg-[repeating-linear-gradient(-35deg,#fff_0_4px,transparent_4px_10px)]" />
            </div>

            <div className="relative -mt-1 w-40 h-16 rounded-t-[16px] rounded-b-[8px] bg-[#FCE4EC] border border-[#F2DCE4] shadow-[0_14px_26px_-16px_rgba(179,8,68,0.38)] overflow-hidden">
              <div className="h-5 w-full bg-[#A8284E] rounded-b-[12px]" />
              <div className="absolute top-3 left-6 h-4 w-3 rounded-full bg-[#A8284E]" />
              <div className="absolute top-3 left-14 h-6 w-3.5 rounded-full bg-[#A8284E]" />
              <div className="absolute top-3 right-8 h-5 w-3 rounded-full bg-[#A8284E]" />
            </div>
            <div className="w-48 h-3 rounded-full bg-white border border-[#F2DCE4] shadow-sm" />

            <span className="mt-4 font-hand text-[13.5px] text-[#8B1F3F]">
              {candleLit ? 'make a wish, then tap the flame' : 'tap again to light it'}
            </span>
          </button>

          <div className="space-y-3 max-w-[520px]">
            <h2 className="omh-h2">
              {candleLit ? 'Make a wish before you send theirs.' : 'Wish made. Now make theirs.'}
            </h2>
            <p className="text-[16.5px] text-[#6B4D59] leading-relaxed">
              Build it today, keep the link ready, and send it at midnight. Just ₹149, ready the moment you pay.
            </p>
          </div>

          <Link to="/templates/midnight-birthday-bash" className="omh-cta px-8 py-4 text-[16px]">
            Make a birthday gift — ₹149
            <ArrowRight className="h-4 w-4" />
          </Link>
        </div>
      </section>
    </div>
      </main>
      <Footer />
      <SmoochBotWidget />
    </div>
  );
};
