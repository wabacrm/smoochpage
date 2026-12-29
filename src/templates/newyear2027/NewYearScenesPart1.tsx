import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowRight,
  Heart,
  Sparkles,
  RotateCcw,
  Check,
  Wand2,
  X,
} from 'lucide-react';
import { type NewYear2027Data, type NewYearPhoto, type NewYearRuntimeState } from './types';
import { DiscoBall, OwlMascot, RooftopSkyline } from './NewYearVisuals';
import { playBoom, playChime, playPop, playTone } from './NewYearAudio';

export interface SceneCommonProps {
  data: NewYear2027Data;
  state: NewYearRuntimeState;
  updateState: (patch: Partial<NewYearRuntimeState>) => void;
  next: () => void;
  celebrate: () => void;
  muted: boolean;
}

/* ============================================================
   SCENE 0: FULL-BLEED 3D "HAPPY NEW YEAR 2027" INTRO (Matches f_01.jpg!)
   ============================================================ */
export const SceneIntroSkyline: React.FC<SceneCommonProps> = ({ data, next, celebrate, muted }) => (
  <div className="relative w-full min-h-[calc(100svh-146px)] max-h-[760px] flex flex-col items-center justify-between pt-5 pb-0 text-center overflow-hidden rounded-[28px] border border-white/15 bg-gradient-to-b from-[#170926] via-[#2B1247] to-[#1A0B2B] shadow-2xl">
    {/* Twinkling stars & corner starburst fireworks */}
    <div aria-hidden className="pointer-events-none absolute inset-0">
      {Array.from({ length: 30 }).map((_, i) => (
        <span
          key={i}
          className="absolute rounded-full bg-white ny-twinkle"
          style={{
            left: `${(i * 11.7 + 3) % 97}%`,
            top: `${(i * 7.9 + 2) % 52}%`,
            width: i % 4 === 0 ? 3 : 2,
            height: i % 4 === 0 ? 3 : 2,
            animationDelay: `${(i % 7) * 0.35}s`,
          }}
        />
      ))}
      {/* Floating red heart balloon (right) */}
      <div className="absolute right-6 sm:right-12 top-24 text-[56px] sm:text-[72px] ny-owl-bob drop-shadow-[0_12px_20px_rgba(233,30,99,0.5)]">
        ❤️
      </div>
      {/* Floating yellow smiley balloon (left) */}
      <div className="absolute left-5 sm:left-10 bottom-36 text-[48px] sm:text-[62px] ny-owl-bob drop-shadow-[0_12px_20px_rgba(255,217,61,0.45)]" style={{ animationDelay: '0.8s' }}>
        😊
      </div>
    </div>

    {/* Sender line */}
    <div className="relative z-10 px-4 pt-2">
      <div className="ny-serif italic text-[18px] sm:text-[20px] text-[#FFE08A]/90">
        {data.senderName} made this for
      </div>
      <div className="text-[22px] sm:text-[26px] font-extrabold text-white tracking-[-0.02em]">
        {data.recipientName}
      </div>
    </div>

    {/* Giant Bubbly 3D Extruded "Happy New Year / 2027" */}
    <div className="relative z-10 px-2 my-auto flex flex-col items-center select-none">
      <div className="ny-3d-title font-extrabold text-[clamp(38px,7.5vw,70px)] leading-[1.02] tracking-[-0.02em]">
        Happy New Year
      </div>
      <div className="ny-3d-title font-extrabold text-[clamp(76px,15vw,138px)] leading-[0.88] tracking-[-0.03em] mt-1">
        2027
      </div>
      {/* Subtle wavy reflection */}
      <div
        aria-hidden
        className="w-[240px] sm:w-[380px] h-5 mt-1 rounded-full blur-[6px] opacity-45"
        style={{ background: 'linear-gradient(90deg, transparent, #FFE08A, #FF4FA3, #FFE08A, transparent)' }}
      />
    </div>

    {/* Rooftop Skyline + Owl + White Pill CTA */}
    <div className="relative z-10 w-full mt-2">
      <div className="relative">
        <RooftopSkyline className="max-h-[145px]" />
        <div className="absolute right-[10%] bottom-2 hidden sm:block">
          <OwlMascot mood="happy" size={62} />
        </div>
      </div>
      <div className="bg-[#12061E]/80 backdrop-blur-sm py-3.5 px-4 flex flex-col items-center gap-2">
        <div className="text-[11px] uppercase tracking-[0.14em] text-white/60">Touch anything</div>
        <button
          type="button"
          onClick={() => {
            if (!muted) playChime();
            celebrate();
            next();
          }}
          className="ny-pill-btn"
        >
          <span>Wait, 2026 is still here</span>
          <span className="ny-pill-arrow"><ArrowRight className="h-4 w-4 rotate-90" /></span>
        </button>
      </div>
    </div>
  </div>
);

/* ============================================================
   SCENE 1: PHOTO-MASKED 2026 & SWINGING BALL SMASHES 6 → 7 (f_02/f_03!)
   ============================================================ */
export const SceneYearSmash: React.FC<SceneCommonProps> = ({ data, next, celebrate, muted }) => {
  const [smashed, setSmashed] = useState(false);
  const [shaking, setShaking] = useState(false);
  const photos = data.photos.map((p) => p.url);

  const handleSmash = () => {
    if (smashed) return;
    if (!muted) playBoom();
    setShaking(true);
    setTimeout(() => {
      setSmashed(true);
      setShaking(false);
      celebrate();
    }, 260);
  };

  return (
    <div
      className={`relative w-full min-h-[calc(100svh-160px)] rounded-[28px] overflow-hidden border border-white/15 bg-gradient-to-b from-[#170926] via-[#2B1247] to-[#1A0B2B] text-center flex flex-col justify-between shadow-2xl ${
        shaking ? 'ny-shake' : ''
      }`}
    >
      {/* Hanging golden beaded cord + photo disco ball positioned over digits */}
      <div className="relative z-10 flex-1 flex flex-col items-center justify-center px-2 pt-6 pb-2">
        <div className={`mb-[-42px] relative z-20 flex flex-col items-center ${smashed ? '' : 'ny-swing'}`}>
          <div className="w-[3px] h-14 bg-[#FFE08A]/90" />
          <DiscoBall photos={photos} size={112} onClick={handleSmash} />
        </div>

        {/* Full-width edge-to-edge photo-masked 202 + white 6 / orange-gold 7 */}
        <div className="relative z-10 w-full flex items-center justify-center font-extrabold text-[clamp(108px,23vw,210px)] leading-[0.88] tracking-[-0.04em] select-none">
          <span
            className="bg-clip-text text-transparent bg-cover bg-center drop-shadow-[0_14px_30px_rgba(255,255,255,0.2)]"
            style={{
              backgroundImage: `url(${photos[0]})`,
              WebkitTextStroke: '5px #FFFFFF',
            }}
          >
            202
          </span>
          {smashed ? (
            <span
              className="inline-block bg-clip-text text-transparent transition-transform duration-500 scale-105"
              style={{
                backgroundImage: 'linear-gradient(180deg, #FFE066 0%, #FF9F1C 55%, #FF6B35 100%)',
                WebkitTextStroke: '5px #FFFFFF',
              }}
            >
              7
            </span>
          ) : (
            <span
              className="inline-block bg-clip-text text-transparent bg-cover bg-center rotate-[-3deg]"
              style={{
                backgroundImage: `url(${photos[2]})`,
                WebkitTextStroke: '5px #FFFFFF',
              }}
            >
              6
            </span>
          )}
        </div>
      </div>

      {/* Detailed rooftop skyline + taped note + Owl + CTA */}
      <div className="relative z-10 w-full mt-2">
        <div className="relative">
          <RooftopSkyline className="max-h-[155px]" />
          <div className="hidden sm:block absolute right-5 bottom-3 z-20">
            <OwlMascot
              mood={smashed ? 'shock' : 'happy'}
              size={66}
              line={smashed ? 'I WAS SLEEPING THERE!!' : undefined}
            />
          </div>
          {!smashed && (
            <div className="absolute left-1/2 -translate-x-1/2 bottom-2 z-20 rounded-md bg-[#FFF5D6] text-[#261233] px-4 py-2 shadow-xl rotate-[-2deg] border border-[#EED89B] whitespace-nowrap">
              <span aria-hidden className="absolute -top-2 left-1/2 -translate-x-1/2 w-12 h-3.5 bg-[#FFD966]/80 rounded-sm" />
              <div className="ny-hand text-[19px] leading-tight">
                <span className="text-[#D40B52]">{data.recipientName}</span>, do not touch the ball. — {data.senderName}
              </div>
            </div>
          )}
        </div>

        <div className="bg-[#12061E]/85 backdrop-blur-sm py-3.5 px-4 flex flex-col items-center gap-2">
          {smashed && (
            <div className="text-[24px] font-extrabold text-white">
              Happy 2027, {data.recipientName}
            </div>
          )}
          {!smashed ? (
            <button type="button" onClick={handleSmash} className="ny-pill-btn">
              <span>Tap ball to smash the 6!</span>
              <span className="ny-pill-arrow">💥</span>
            </button>
          ) : (
            <button type="button" onClick={next} className="ny-pill-btn">
              <span>Spin our 2026</span>
              <span className="ny-pill-arrow"><ArrowRight className="h-4 w-4 rotate-90" /></span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
};

/* ============================================================
   SCENE 2: 2026 WRAPPED SWIPE STORY + COMIC ERROR RECEIPT
   ============================================================ */
export const SceneWrapped: React.FC<SceneCommonProps> = ({ data, next, muted }) => {
  const [idx, setIdx] = useState(0);
  const stat = data.wrappedStats[idx];
  const isLast = idx >= data.wrappedStats.length - 1;

  const advance = () => {
    if (!muted) playPop();
    if (isLast) next();
    else setIdx((i) => i + 1);
  };

  return (
    <div className="w-full max-w-[440px] mx-auto space-y-5 text-center">
      {/* Progress segments */}
      <div className="flex gap-1.5 px-2">
        {data.wrappedStats.map((_, i) => (
          <div key={i} className="h-1.5 flex-1 rounded-full bg-white/20 overflow-hidden">
            <div className={`h-full bg-[#FFE08A] transition-all duration-300 ${i <= idx ? 'w-full' : 'w-0'}`} />
          </div>
        ))}
      </div>

      <button
        type="button"
        onClick={advance}
        className="w-full text-left rounded-[28px] p-7 min-h-[400px] flex flex-col justify-between transition-transform active:scale-[0.98] cursor-pointer relative overflow-hidden shadow-2xl"
        style={{
          backgroundColor: isLast ? '#FFFDF8' : stat.color,
          color:
            isLast || ['#FFD6E7', '#FFE5CC', '#D8F5E3', '#E9DDFF', '#FFF3C4'].includes(stat.color.toUpperCase())
              ? '#261233'
              : '#FFFFFF',
          transform: isLast ? 'rotate(-1.2deg)' : idx % 2 === 0 ? 'rotate(-1.5deg)' : 'rotate(1.5deg)',
        }}
      >
        {/* Story avatar header */}
        <div className="flex items-center justify-between text-[12px]">
          <div className="flex items-center gap-2.5">
            <img src={data.photos[0].url} alt="" className="w-8 h-8 rounded-full object-cover border-2 border-white/80" />
            <div>
              <div className="font-bold leading-none">your.2026</div>
              <div className="opacity-75 text-[11px]">with {data.senderName.toLowerCase()}</div>
            </div>
          </div>
          <span className="font-semibold opacity-75">Tap →</span>
        </div>

        {isLast ? (
          <div className="py-4 space-y-2 text-[#261233]">
            <div className="text-center font-extrabold text-[34px] leading-none">2026</div>
            <div className="text-center text-[12px] text-[#644553] mb-3">One year, used by {data.recipientName}</div>
            <div className="border-t border-b border-dashed border-[#E5D5E0] py-3 space-y-1.5 text-[13.5px]">
              <div className="flex justify-between"><span>days, all of them</span><strong>365</strong></div>
              <div className="flex justify-between"><span>cups of chai together</span><strong>214</strong></div>
              <div className="flex justify-between"><span>times you said &ldquo;five minutes&rdquo;</span><strong>38</strong></div>
              <div className="flex justify-between"><span>fights. You won seven.</span><strong>6</strong></div>
              <div className="flex justify-between text-[#D40B52]"><span>times {data.senderName} thought of you</span><strong>ERROR</strong></div>
            </div>
            <div className="text-center ny-hand text-[26px] text-[#6D28D9] pt-1">Total: worth it</div>
          </div>
        ) : (
          <div className="py-4 space-y-3">
            <div className="font-extrabold text-[76px] leading-none tracking-[-0.04em]">{stat.value}</div>
            <div className="text-[19px] font-semibold leading-snug max-w-[260px]">{stat.label}</div>
            <div className="overflow-hidden rounded-[22px] border-4 border-white shadow-lg mt-2 h-40">
              <img src={data.photos[idx % data.photos.length].url} alt="" className="w-full h-full object-cover" />
            </div>
          </div>
        )}
      </button>

      <div className="flex justify-center">
        <button type="button" onClick={advance} className="ny-pill-btn">
          <span>{isLast ? 'Show me the whole year' : 'Next card'}</span>
          <span className="ny-pill-arrow"><ArrowRight className="h-4 w-4" /></span>
        </button>
      </div>
    </div>
  );
};

/* ============================================================
   SCENE 3: 12-MONTH DOTTED-PATH TIMELINE + STORY OVERLAY & LIKES
   ============================================================ */
export const SceneTimeline: React.FC<SceneCommonProps> = ({ data, state, updateState, next, muted }) => {
  const [openPhoto, setOpenPhoto] = useState<NewYearPhoto | null>(null);

  const toggleLike = (month: string) => {
    if (!muted) playPop();
    const exists = state.likedMonths.includes(month);
    updateState({
      likedMonths: exists
        ? state.likedMonths.filter((m) => m !== month)
        : [...state.likedMonths, month],
    });
  };

  const MONTH_NAMES = [
    'January', 'February', 'March', 'April', 'May', 'June',
    'July', 'August', 'September', 'October', 'November', 'December',
  ];
  const BAND_COLORS = ['#E3EAFF', '#FDEFC9', '#FFE4EC', '#DCFCE7', '#F3E8FF', '#FFE8D6'];

  return (
    <div className="w-full max-w-[780px] mx-auto space-y-6">
      <div className="text-center space-y-1 text-[#261233]">
        <div className="ny-hand text-[26px] text-[#B30844]">Jan → Dec 2026</div>
        <h2 className="text-[34px] sm:text-[42px] font-extrabold tracking-[-0.04em]">
          Our 12-month journey
        </h2>
        <p className="text-[#5E416E] text-[14.5px] font-medium">Scroll each pastel chapter & tap any photo to read its story.</p>
      </div>

      <div className="relative max-h-[58vh] overflow-y-auto rounded-[28px] shadow-xl">
        <div aria-hidden className="ny-dotted-path absolute left-1/2 -translate-x-1/2 top-0 bottom-0 w-2 opacity-80 z-10 pointer-events-none" />
        {data.photos.map((p, idx) => {
          const liked = state.likedMonths.includes(p.month);
          const left = idx % 2 === 0;
          const band = BAND_COLORS[idx % BAND_COLORS.length];
          return (
            <div
              key={p.id}
              className="relative px-4 sm:px-8 py-8 flex flex-col items-center gap-4"
              style={{ backgroundColor: band }}
            >
              {/* Oversized Month Heading matching recording */}
              <div className="relative z-20 flex flex-col items-center">
                <span className="rounded-full bg-[#261233] text-white px-3 py-0.5 text-[10.5px] font-bold uppercase tracking-widest mb-1">
                  1 memory
                </span>
                <h3 className="text-[clamp(42px,8vw,64px)] font-extrabold leading-[0.95] tracking-[-0.05em] text-[#261233]">
                  {MONTH_NAMES[idx] || p.month}
                </h3>
              </div>

              {/* Alternating Instagram-style social photo card */}
              <div className={`relative z-20 w-full flex ${left ? 'justify-start' : 'justify-end'}`}>
                <div
                  className={`w-[92%] sm:w-[58%] rounded-[22px] bg-white text-[#261233] p-3.5 shadow-xl border border-black/5 transition-transform hover:-translate-y-1 ${
                    left ? 'rotate-[-1.4deg]' : 'rotate-[1.4deg]'
                  }`}
                >
                  {/* Social avatar header */}
                  <div className="flex items-center gap-2.5 mb-2.5 px-1">
                    <img src={data.photos[0].url} alt="" className="w-7 h-7 rounded-full object-cover border border-[#F5D6E3]" />
                    <div className="text-left">
                      <div className="text-[13px] font-bold leading-none">{data.senderName}</div>
                      <div className="text-[10.5px] text-emerald-600 font-semibold">Active now</div>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => setOpenPhoto(p)}
                    className="block w-full text-left cursor-pointer"
                  >
                    <img src={p.url} alt={p.title} className="w-full h-44 object-cover rounded-[14px] mb-2.5" />
                  </button>

                  {/* Action row */}
                  <div className="flex items-center justify-between px-1 mb-1">
                    <button
                      type="button"
                      onClick={() => toggleLike(p.month)}
                      className={`inline-flex items-center gap-1 text-[13px] font-bold cursor-pointer ${
                        liked ? 'text-[#D40B52]' : 'text-[#261233]'
                      }`}
                    >
                      <Heart className={`h-4 w-4 ${liked ? 'fill-[#D40B52]' : ''}`} />
                      {p.likes + (liked ? 1 : 0)}
                    </button>
                    <span className="text-[11.5px] text-[#997785] font-medium">
                      Liked by <strong>{data.senderName.toLowerCase()}</strong>
                    </span>
                    <button
                      type="button"
                      onClick={() => setOpenPhoto(p)}
                      className="text-[12px] font-bold text-[#D40B52] cursor-pointer"
                    >
                      Story →
                    </button>
                  </div>
                  <div className="px-1 text-left">
                    <div className="font-bold text-[15px] leading-snug">{p.title}</div>
                    <div className="ny-hand text-[17px] text-[#644553]">{p.caption}</div>
                  </div>
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {openPhoto && (
        <div
          className="fixed inset-0 z-[90] flex items-center justify-center bg-black/70 backdrop-blur-sm p-5"
          onClick={() => setOpenPhoto(null)}
        >
          <div
            className="relative max-w-[420px] w-full rounded-[26px] bg-[#FFF9F2] text-[#261233] p-5 shadow-2xl ny-scene-in"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              onClick={() => setOpenPhoto(null)}
              className="absolute top-3 right-3 h-8 w-8 rounded-full bg-white shadow flex items-center justify-center cursor-pointer"
            >
              <X className="h-4 w-4" />
            </button>
            <img src={openPhoto.url} alt={openPhoto.title} className="w-full h-56 object-cover rounded-[18px] mb-4" />
            <div className="text-[12px] font-bold uppercase tracking-widest text-[#D40B52]">{openPhoto.date}, 2026</div>
            <h3 className="text-[24px] font-bold mt-1">{openPhoto.title}</h3>
            <p className="mt-2 text-[15px] leading-relaxed text-[#5E416E]">{openPhoto.story}</p>
          </div>
        </div>
      )}

      <div className="text-center">
        <button
          type="button"
          onClick={next}
          className="inline-flex items-center gap-2 rounded-full bg-[#D40B52] text-white px-7 py-3 text-[15.5px] font-semibold shadow-lg cursor-pointer"
        >
          Next: You or Me quiz <ArrowRight className="h-4 w-4" />
        </button>
      </div>
    </div>
  );
};

/* ============================================================
   SCENE 4: 5-QUESTION YOU-OR-ME COMPARISON QUIZ
   ============================================================ */
export const SceneQuiz: React.FC<SceneCommonProps> = ({ data, state, updateState, next, celebrate, muted }) => {
  const [qIdx, setQIdx] = useState(0);
  const q = data.quiz[qIdx];
  const pick = state.quizPicks[q.id];
  const done = Object.keys(state.quizPicks).length >= data.quiz.length;

  const choose = (val: 'you' | 'me' | 'both') => {
    if (!muted) playPop();
    updateState({ quizPicks: { ...state.quizPicks, [q.id]: val } });
  };

  return (
    <div className="w-full max-w-[500px] mx-auto space-y-5 text-center">
      <OwlMascot
        mood={pick ? 'wink' : 'happy'}
        line={pick ? q.note : `Question ${qIdx + 1} of ${data.quiz.length} — be honest!`}
      />

      <div className="ny-card-pastel rounded-[28px] bg-[#FFE5CC] p-7 space-y-6">
        <div className="text-[12px] font-bold uppercase tracking-[0.14em] text-[#7A3F20]">
          You or Me · {qIdx + 1}/{data.quiz.length}
        </div>
        <h2 className="text-[26px] sm:text-[30px] font-bold leading-tight">{q.question}</h2>

        <div className="grid grid-cols-2 gap-3.5">
          {(
            [
              { id: 'you', label: 'Me', img: data.photos[0].url, isOwl: false },
              { id: 'me', label: data.senderName, img: '', isOwl: true },
            ] as const
          ).map((opt) => {
            const active = pick === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                onClick={() => choose(opt.id)}
                className={`relative rounded-[22px] p-4 flex flex-col items-center gap-2 transition-all cursor-pointer border-2 ${
                  active
                    ? 'bg-[#7C3AED] text-white border-[#FFE08A] scale-[1.03] shadow-lg'
                    : 'bg-white text-[#261233] border-transparent hover:border-[#FFE08A]'
                }`}
              >
                {opt.isOwl ? (
                  <div className="w-20 h-20 rounded-full bg-[#FFE1EE] flex items-center justify-center overflow-hidden">
                    <OwlMascot size={62} mood={active ? 'wink' : 'happy'} />
                  </div>
                ) : (
                  <img src={opt.img} alt="" className="w-20 h-20 rounded-full object-cover border-2 border-[#F5D6E3]" />
                )}
                <span className="font-bold text-[16px]">{opt.label}</span>
                {pick && opt.id === q.answer && (
                  <span className="absolute -bottom-2.5 rotate-[-3deg] rounded-full bg-[#FFE08A] px-2.5 py-0.5 text-[10.5px] font-extrabold text-[#261233] shadow whitespace-nowrap">
                    {data.senderName} said this
                  </span>
                )}
              </button>
            );
          })}
        </div>

        {pick && (
          <div className="rounded-2xl bg-white/90 p-3.5 text-[14px] text-[#261233] ny-scene-in relative">
            <span className="inline-block -mt-6 mb-1 rotate-[-3deg] rounded-full bg-[#FFE08A] px-3 py-0.5 text-[11.5px] font-bold text-[#261233] shadow">
              {data.senderName} said this
            </span>
            <div>
              <strong>Official verdict:</strong>{' '}
              {q.answer === 'you' ? data.recipientName : q.answer === 'me' ? data.senderName : 'Both of us'} — {q.note}
            </div>
          </div>
        )}
      </div>

      <div className="flex flex-col items-center gap-2">
        <div className="flex items-center justify-center gap-3">
          {qIdx < data.quiz.length - 1 ? (
            <button
              type="button"
              onClick={() => setQIdx((i) => i + 1)}
              className="ny-pill-btn"
            >
              <span>Next question</span>
              <span className="ny-pill-arrow"><ArrowRight className="h-4 w-4" /></span>
            </button>
          ) : (
            <button
              type="button"
              onClick={() => {
                if (done) celebrate();
                next();
              }}
              className="ny-pill-btn"
            >
              <span>Reveal favorite photo</span>
              <span className="ny-pill-arrow"><ArrowRight className="h-4 w-4" /></span>
            </button>
          )}
        </div>
        <button
          type="button"
          onClick={() => {
            const allPicks: Record<string, 'you' | 'me' | 'both'> = {};
            data.quiz.forEach((item) => { allPicks[item.id] = item.answer; });
            updateState({ quizPicks: allPicks });
            celebrate();
            next();
          }}
          className="text-[12.5px] font-medium text-white/85 underline underline-offset-4 hover:text-white cursor-pointer"
        >
          Do it for me
        </button>
      </div>
    </div>
  );
};

/* ============================================================
   SCENE 5: BLOW AWAY PARTICLES TO REVEAL FAVORITE PHOTO
   ============================================================ */
export const SceneBlowReveal: React.FC<SceneCommonProps> = ({ data, next, celebrate, muted }) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [cleared, setCleared] = useState(false);
  const fav = data.photos[data.favoritePhotoIndex] || data.photos[0];

  useEffect(() => {
    const c = canvasRef.current;
    if (!c) return;
    const ctx = c.getContext('2d');
    if (!ctx) return;
    const w = (c.width = 360);
    const h = (c.height = 420);
    const g = ctx.createLinearGradient(0, 0, w, h);
    g.addColorStop(0, '#4C1D95');
    g.addColorStop(1, '#BE185D');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
    for (let i = 0; i < 65; i++) {
      ctx.fillStyle = i % 2 === 0 ? 'rgba(255,224,138,0.85)' : 'rgba(255,255,255,0.75)';
      ctx.beginPath();
      ctx.arc((i * 59) % w, (i * 83) % h, 4 + (i % 5) * 2, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = '#FFFFFF';
    ctx.font = 'bold 20px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('Swipe or blow away ✨', w / 2, h / 2);
  }, []);

  const scratch = (clientX: number, clientY: number) => {
    const c = canvasRef.current;
    if (!c || cleared) return;
    const ctx = c.getContext('2d');
    if (!ctx) return;
    const r = c.getBoundingClientRect();
    const x = ((clientX - r.left) / r.width) * c.width;
    const y = ((clientY - r.top) / r.height) * c.height;
    ctx.globalCompositeOperation = 'destination-out';
    ctx.beginPath();
    ctx.arc(x, y, 36, 0, Math.PI * 2);
    ctx.fill();
  };

  const blowAll = () => {
    if (!muted) playChime();
    setCleared(true);
    celebrate();
  };

  return (
    <div className="w-full max-w-[420px] mx-auto text-center space-y-5">
      <OwlMascot
        mood={cleared ? 'love' : 'happy'}
        line={cleared ? 'Still my favorite photo of the entire year!' : 'Swipe over the sparkles to blow them away!'}
      />

      <div className="relative mx-auto w-full max-w-[360px] aspect-[6/7] rounded-[26px] overflow-hidden border-4 border-[#FFE08A] shadow-2xl bg-[#FFF9F2] select-none touch-none">
        <img src={fav.url} alt={fav.title} className="absolute inset-0 w-full h-full object-cover" />
        <div className="absolute inset-x-3 bottom-3 rounded-2xl bg-white/90 text-[#261233] p-3 shadow">
          <div className="font-bold text-[15px]">{fav.title}</div>
          <div className="ny-hand text-[17px] text-[#644553]">{fav.caption}</div>
        </div>
        {!cleared && (
          <canvas
            ref={canvasRef}
            onPointerMove={(e) => {
              if (e.buttons === 1 || e.pointerType === 'touch') scratch(e.clientX, e.clientY);
            }}
            onPointerDown={(e) => scratch(e.clientX, e.clientY)}
            className="absolute inset-0 w-full h-full cursor-crosshair"
          />
        )}
      </div>

      <div className="flex flex-wrap items-center justify-center gap-3">
        {!cleared && (
          <button
            type="button"
            onClick={blowAll}
            className="inline-flex items-center gap-2 rounded-full bg-[#FFE08A] text-[#261233] px-6 py-2.5 text-[14.5px] font-bold shadow cursor-pointer"
          >
            <Wand2 className="h-4 w-4" /> Blow them all away
          </button>
        )}
        <button
          type="button"
          onClick={next}
          className="inline-flex items-center gap-2 rounded-full bg-[#D40B52] text-white px-7 py-3 text-[15px] font-semibold shadow-lg cursor-pointer"
        >
          Open the 3 awards <ArrowRight className="h-4 w-4" />
        </button>
      </div>
    </div>
  );
};

/* ============================================================
   SCENE 6: THREE FLIP-OPEN AWARDS ENVELOPES
   ============================================================ */
export const SceneAwards: React.FC<SceneCommonProps> = ({ data, state, updateState, next, celebrate, muted }) => {
  const open = (id: string) => {
    if (state.openedAwards.includes(id)) return;
    if (!muted) playChime();
    celebrate();
    updateState({ openedAwards: [...state.openedAwards, id] });
  };

  return (
    <div className="w-full max-w-[780px] mx-auto text-center space-y-6">
      <div className="space-y-2">
        <div className="ny-hand text-[24px] text-[#FFE08A]">Official 2026 Ceremony</div>
        <h2 className="text-[32px] sm:text-[40px] font-bold tracking-[-0.04em]">
          Three golden envelopes
        </h2>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-5">
        {data.awards.map((a) => {
          const isOpen = state.openedAwards.includes(a.id);
          return (
            <div key={a.id} className="ny-flip-scene h-[240px]">
              <button
                type="button"
                onClick={() => open(a.id)}
                className={`ny-flip-card w-full h-full cursor-pointer text-left ${isOpen ? 'is-flipped' : ''}`}
              >
                <div className="ny-flip-face absolute inset-0 rounded-[24px] bg-gradient-to-br from-[#FDE68A] to-[#F59E0B] text-[#261233] p-6 flex flex-col items-center justify-center text-center shadow-xl border-2 border-white/60">
                  <div className="text-[42px] mb-2">✉️</div>
                  <div className="font-bold text-[16px]">Tap to open</div>
                  <div className="text-[12px] opacity-75 mt-1">2026 Award Seal</div>
                </div>
                <div
                  className="ny-flip-face ny-flip-back absolute inset-0 rounded-[24px] text-[#261233] p-5 flex flex-col justify-between shadow-xl border-2 border-white"
                  style={{ backgroundColor: a.color }}
                >
                  <div className="text-[34px]">{a.emoji}</div>
                  <div>
                    <div className="text-[11px] font-bold uppercase tracking-widest opacity-65">Winner: {data.recipientName}</div>
                    <h3 className="font-bold text-[19px] leading-snug mt-0.5">{a.title}</h3>
                    <p className="text-[13.5px] opacity-80 mt-1.5 leading-snug">{a.reason}</p>
                  </div>
                </div>
              </button>
            </div>
          );
        })}
      </div>

      <button
        type="button"
        onClick={next}
        className="inline-flex items-center gap-2 rounded-full bg-[#D40B52] text-white px-7 py-3 text-[15.5px] font-semibold shadow-lg cursor-pointer"
      >
        Spin our vinyl record <ArrowRight className="h-4 w-4" />
      </button>
    </div>
  );
};

/* ============================================================
   SCENE 7: VINYL RECORD PLAYER (TONEARM + TRACK CYCLE + SIDE B)
   ============================================================ */
export const SceneVinyl: React.FC<SceneCommonProps> = ({ data, next, muted }) => {
  const [playing, setPlaying] = useState(false);
  const [trackIdx, setTrackIdx] = useState(0);
  const [sideB, setSideB] = useState(false);
  const tracks = data.photos.slice(0, 6);
  const track = tracks[trackIdx];

  const spinNext = () => {
    if (!muted) playTone(440 + trackIdx * 60, 0.14, 0.05, 'triangle');
    setPlaying(true);
    setTrackIdx((i) => (i + 1) % tracks.length);
  };

  return (
    <div className="w-full max-w-[560px] mx-auto text-center space-y-6">
      <h2 className="text-[32px] font-bold tracking-[-0.04em]">
        {sideB ? 'Side B · Unrecorded 2027' : 'Side A · Our 2026 Tracks'}
      </h2>

      <div className="mx-auto max-w-[360px] rounded-[28px] bg-[#FDE6BE] text-[#261233] p-6 shadow-2xl space-y-5">
        <div className="relative mx-auto w-[240px] h-[240px] flex items-center justify-center">
          {/* Tonearm with magenta stylus tip matching recording */}
          <div
            className={`absolute -top-2 right-1 w-24 h-2.5 bg-white border border-black/10 rounded-full origin-right transition-transform duration-500 z-20 shadow-md flex items-center ${
              playing && !sideB ? 'rotate-[26deg]' : 'rotate-[-8deg]'
            }`}
          >
            <span className="h-4 w-5 rounded bg-[#E91E63] -ml-1 shadow-sm" />
          </div>
          <div
            className={`w-[228px] h-[228px] rounded-full border-4 border-[#FFE08A]/50 flex items-center justify-center shadow-xl ${
              playing && !sideB ? 'ny-vinyl-spin' : ''
            }`}
            style={{
              background: sideB
                ? 'repeating-radial-gradient(circle, #2a1845 0 8px, #1b0e30 8px 14px)'
                : 'repeating-radial-gradient(circle, #18141c 0 7px, #2b2333 7px 12px)',
            }}
          >
            <div className="w-24 h-24 rounded-full overflow-hidden border-4 border-[#FFE08A] bg-[#FFE1EE] flex items-center justify-center">
              {sideB ? (
                <div className="text-[#261233] font-bold text-[12px] px-2">Side B<br />2027<br />Blank</div>
              ) : (
                <img src={track.url} alt={track.title} className="w-full h-full object-cover" />
              )}
            </div>
          </div>
        </div>

        {/* Now Playing bar with live equalizer matching recording */}
        <div className="rounded-2xl bg-white/85 px-4 py-3 flex items-center gap-3 text-left shadow-sm">
          <div className="flex items-end gap-[3px] h-5 shrink-0">
            {[0, 0.2, 0.4, 0.1].map((d, i) => (
              <span
                key={i}
                className={`w-[4px] h-full rounded-full bg-[#D40B52] ${playing && !sideB ? 'ny-eq-bar' : 'scale-y-50'}`}
                style={{ animationDelay: `${d}s` }}
              />
            ))}
          </div>
          <div className="min-w-0 flex-1">
            {sideB ? (
              <p className="ny-hand text-[20px] text-[#B30844] leading-none">Ready to record 2027 ✨</p>
            ) : (
              <>
                <div className="font-bold text-[14.5px] truncate">{track.title}</div>
                <div className="text-[12px] text-[#644553]">{track.date}</div>
              </>
            )}
          </div>
        </div>
      </div>

      <div className="inline-flex rounded-full bg-white/15 border border-white/20 px-4 py-1 text-[12.5px] font-semibold">
        {sideB ? 'Side B · 2027' : `Song ${trackIdx + 1} of ${tracks.length}`}
      </div>

      <div className="flex flex-wrap items-center justify-center gap-2.5">
        {!sideB && (
          <button
            type="button"
            onClick={() => {
              if (!muted) playPop();
              setPlaying((p) => !p);
            }}
            className="rounded-full bg-[#FFE08A] text-[#261233] px-5 py-2.5 text-[14px] font-bold cursor-pointer"
          >
            {playing ? 'Pause arm' : 'Drop tonearm'}
          </button>
        )}
        {!sideB && (
          <button
            type="button"
            onClick={spinNext}
            className="rounded-full bg-white/15 border border-white/25 px-5 py-2.5 text-[14px] font-semibold cursor-pointer"
          >
            Scratch / Next track
          </button>
        )}
        <button
          type="button"
          onClick={() => setSideB((b) => !b)}
          className="rounded-full bg-white/15 border border-white/25 px-5 py-2.5 text-[14px] font-semibold cursor-pointer"
        >
          Flip to {sideB ? 'Side A' : 'Side B'}
        </button>
      </div>

      <div>
        <button
          type="button"
          onClick={next}
          className="inline-flex items-center gap-2 rounded-full bg-[#D40B52] text-white px-7 py-3 text-[15.5px] font-semibold shadow-lg cursor-pointer"
        >
          Leave bad habits behind <ArrowRight className="h-4 w-4" />
        </button>
      </div>
    </div>
  );
};

/* ============================================================
   SCENE 8: FIRECRACKER CROSS-OUT CHAIN
   ============================================================ */
export const SceneFirecracker: React.FC<SceneCommonProps> = ({ data, state, updateState, next, celebrate, muted }) => {
  const ignite = () => {
    if (!muted) playBoom();
    celebrate();
    data.habitsToCross.forEach((_, idx) => {
      setTimeout(() => {
        if (!muted) playPop();
        updateState({
          crossedHabits: Array.from({ length: idx + 1 }, (_, k) => k),
        });
      }, idx * 240);
    });
  };

  const allCrossed = state.crossedHabits.length >= data.habitsToCross.length;

  return (
    <div className="w-full max-w-[540px] mx-auto text-center space-y-6">
      <h2 className="text-[32px] font-bold tracking-[-0.04em]">Light a firecracker on 2026 stress</h2>
      <div className="flex justify-center gap-4">
        {['🧨', '🎆', 'Spark!'].map((label, i) => (
          <button
            key={i}
            type="button"
            onClick={ignite}
            className="rounded-2xl bg-[#FF4FA3]/20 border border-[#FF4FA3]/50 px-5 py-3 text-[24px] hover:scale-110 transition-transform cursor-pointer"
          >
            {label === 'Spark!' ? '✨' : label}
          </button>
        ))}
      </div>

      <div className="ny-card-pastel rounded-[26px] bg-[#FFF9F2] p-6 space-y-3 text-left">
        {data.habitsToCross.map((h, i) => {
          const crossed = state.crossedHabits.includes(i);
          return (
            <div key={i} className="relative text-[17px] font-semibold py-1.5 px-2">
              <span className={crossed ? 'opacity-45' : ''}>{h}</span>
              {crossed && <span className="ny-strike-line" />}
            </div>
          );
        })}
      </div>

      <div className="flex justify-center gap-3">
        {!allCrossed && (
          <button
            type="button"
            onClick={ignite}
            className="rounded-full bg-[#FFE08A] text-[#261233] px-6 py-2.5 text-[14.5px] font-bold cursor-pointer"
          >
            Light them all!
          </button>
        )}
        <button
          type="button"
          onClick={next}
          className="inline-flex items-center gap-2 rounded-full bg-[#D40B52] text-white px-7 py-3 text-[15px] font-semibold shadow-lg cursor-pointer"
        >
          Play 3×3 puzzle <ArrowRight className="h-4 w-4" />
        </button>
      </div>
    </div>
  );
};

/* ============================================================
   SCENE 9: 3x3 SWAP PUZZLE WITH AUTO-SOLVE
   ============================================================ */
export const ScenePuzzle: React.FC<SceneCommonProps> = ({ data, next, celebrate, muted }) => {
  const solved = [0, 1, 2, 3, 4, 5, 6, 7, 8];
  const [tiles, setTiles] = useState([0, 2, 1, 4, 3, 5, 6, 8, 7]);
  const [selected, setSelected] = useState<number | null>(null);
  const photo = (data.photos[1] || data.photos[0]).url;
  const isSolved = tiles.every((v, i) => v === i);

  const tapTile = (pos: number) => {
    if (isSolved) return;
    if (selected === null) {
      setSelected(pos);
      return;
    }
    const nextTiles = [...tiles];
    [nextTiles[selected], nextTiles[pos]] = [nextTiles[pos], nextTiles[selected]];
    setTiles(nextTiles);
    setSelected(null);
    if (!muted) playPop();
    if (nextTiles.every((v, i) => v === i)) {
      if (!muted) playChime();
      celebrate();
    }
  };

  return (
    <div className="w-full max-w-[440px] mx-auto text-center space-y-5">
      <h2 className="text-[30px] font-bold tracking-[-0.04em]">
        {isSolved ? 'Perfect match! 🎉' : 'Swap the tiles back together'}
      </h2>

      <div className="mx-auto w-[288px] h-[288px] grid grid-cols-3 gap-1.5 rounded-[20px] bg-white/15 p-2 shadow-2xl">
        {tiles.map((tileVal, pos) => {
          const row = Math.floor(tileVal / 3);
          const col = tileVal % 3;
          return (
            <button
              key={pos}
              type="button"
              onClick={() => tapTile(pos)}
              className={`rounded-lg overflow-hidden border-2 transition-transform cursor-pointer ${
                selected === pos ? 'border-[#FFE08A] scale-95' : 'border-white/40'
              }`}
              style={{
                backgroundImage: `url(${photo})`,
                backgroundSize: '300% 300%',
                backgroundPosition: `${col * 50}% ${row * 50}%`,
              }}
            />
          );
        })}
      </div>

      <div className="flex justify-center gap-3">
        {!isSolved && (
          <button
            type="button"
            onClick={() => {
              setTiles(solved);
              if (!muted) playChime();
              celebrate();
            }}
            className="rounded-full bg-[#FFE08A] text-[#261233] px-5 py-2.5 text-[14px] font-bold cursor-pointer"
          >
            Auto-solve
          </button>
        )}
        <button
          type="button"
          onClick={next}
          className="inline-flex items-center gap-2 rounded-full bg-[#D40B52] text-white px-7 py-3 text-[15px] font-semibold shadow-lg cursor-pointer"
        >
          Draw with a sparkler <ArrowRight className="h-4 w-4" />
        </button>
      </div>
    </div>
  );
};

/* ============================================================
   SCENE 10: SPARKLER WRITING / DRAWING → SAVED POLAROID
   ============================================================ */
export const SceneSparklerDraw: React.FC<SceneCommonProps> = ({ data, updateState, next, muted }) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const drawingRef = useRef(false);
  const [saved, setSaved] = useState(false);
  const [hasDrawn, setHasDrawn] = useState(false);

  const initBg = () => {
    const c = canvasRef.current;
    if (!c) return;
    const ctx = c.getContext('2d');
    if (!ctx) return;
    ctx.fillStyle = '#180B2E';
    ctx.fillRect(0, 0, c.width, c.height);
    setHasDrawn(false);
  };

  useEffect(() => {
    initBg();
  }, []);

  const sparkAt = (clientX: number, clientY: number) => {
    const c = canvasRef.current;
    if (!c) return;
    const ctx = c.getContext('2d');
    if (!ctx) return;
    const r = c.getBoundingClientRect();
    const x = ((clientX - r.left) / r.width) * c.width;
    const y = ((clientY - r.top) / r.height) * c.height;

    const grad = ctx.createRadialGradient(x, y, 1, x, y, 16);
    grad.addColorStop(0, '#FFFFFF');
    grad.addColorStop(0.35, '#FFE08A');
    grad.addColorStop(1, 'rgba(255,143,58,0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(x, y, 16, 0, Math.PI * 2);
    ctx.fill();

    // Little sparks
    for (let i = 0; i < 4; i++) {
      const ang = Math.random() * Math.PI * 2;
      const dist = 6 + Math.random() * 14;
      ctx.fillStyle = i % 2 === 0 ? '#FFE08A' : '#FF79B0';
      ctx.fillRect(x + Math.cos(ang) * dist, y + Math.sin(ang) * dist, 2.5, 2.5);
    }
  };

  const savePolaroid = () => {
    const c = canvasRef.current;
    if (!c) return;
    if (!muted) playChime();
    updateState({ sparklerDataUrl: c.toDataURL('image/png') });
    setSaved(true);
  };

  return (
    <div className="w-full max-w-[440px] mx-auto text-center space-y-5">
      <div className="space-y-1">
        <div className="ny-hand text-[24px] text-[#FFE08A]">saved onto the back of your final Polaroid</div>
        <h2 className="text-[30px] font-bold tracking-[-0.04em]">Write with a sparkler</h2>
      </div>

      <div className="rounded-[24px] bg-[#FFF9F2] p-3 pb-5 shadow-2xl">
        <div className="relative rounded-[14px] overflow-hidden">
          <canvas
            ref={canvasRef}
            width={360}
            height={280}
            onPointerDown={(e) => {
              drawingRef.current = true;
              setHasDrawn(true);
              sparkAt(e.clientX, e.clientY);
            }}
            onPointerMove={(e) => {
              if (drawingRef.current) sparkAt(e.clientX, e.clientY);
            }}
            onPointerUp={() => { drawingRef.current = false; }}
            onPointerLeave={() => { drawingRef.current = false; }}
            className="w-full cursor-crosshair touch-none block"
          />
          {!hasDrawn && (
            <div className="pointer-events-none absolute inset-0 flex items-center justify-center text-[18px] font-bold text-[#FFE08A]/40">
              Write 2027 or draw a heart ✨
            </div>
          )}
        </div>
        <div className="ny-hand text-[20px] text-[#261233] mt-2">
          {data.senderName} + {data.recipientName} · sparkler night
        </div>
      </div>

      <div className="flex flex-wrap justify-center gap-2.5">
        <button
          type="button"
          onClick={() => {
            setSaved(false);
            initBg();
          }}
          className="inline-flex items-center gap-1.5 rounded-full bg-white/15 border border-white/25 px-4 py-2.5 text-[14px] font-semibold cursor-pointer"
        >
          <RotateCcw className="h-4 w-4" /> Clear
        </button>
        <button
          type="button"
          onClick={savePolaroid}
          className="inline-flex items-center gap-1.5 rounded-full bg-[#FFE08A] text-[#261233] px-5 py-2.5 text-[14px] font-bold cursor-pointer"
        >
          {saved ? <><Check className="h-4 w-4" /> Saved!</> : <><Sparkles className="h-4 w-4" /> Save Polaroid</>}
        </button>
        <button
          type="button"
          onClick={() => {
            if (!saved && canvasRef.current) {
              updateState({ sparklerDataUrl: canvasRef.current.toDataURL('image/png') });
            }
            next();
          }}
          className="inline-flex items-center gap-2 rounded-full bg-[#D40B52] text-white px-7 py-3 text-[15px] font-semibold shadow-lg cursor-pointer"
        >
          Continue <ArrowRight className="h-4 w-4" />
        </button>
      </div>
    </div>
  );
};
