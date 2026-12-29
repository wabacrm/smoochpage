import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowRight,
  Camera,
  Check,
  Fingerprint,
  Phone,
  PhoneOff,
  RotateCcw,
  Send,
} from 'lucide-react';
import { type SceneCommonProps } from './NewYearScenesPart1';
import { DiscoBall, NeonHearts, OwlMascot, RooftopSkyline } from './NewYearVisuals';
import { playBoom, playChime, playPop, playShutter } from './NewYearAudio';

/* ============================================================
   SCENE 11: TWO CHAT QUESTIONS (CANNED OR FREE REPLIES)
   ============================================================ */
export const SceneChat: React.FC<SceneCommonProps> = ({ data, state, updateState, next, muted }) => {
  const [input, setInput] = useState('');
  const promptIdx = state.chatStep;
  const currentPrompt = data.chatPrompts[promptIdx];

  const sendReply = (text: string) => {
    const clean = text.trim();
    if (!clean || !currentPrompt) return;
    if (!muted) playPop();
    const updated = [
      ...state.chatHistory,
      { sender: 'bot' as const, text: currentPrompt.q },
      { sender: 'user' as const, text: clean },
      { sender: 'bot' as const, text: currentPrompt.botReply },
    ];
    updateState({ chatHistory: updated, chatStep: promptIdx + 1 });
    setInput('');
  };

  return (
    <div className="w-full max-w-[540px] mx-auto space-y-5 text-center">
      <div className="space-y-2">
        <OwlMascot
          mood={currentPrompt ? 'happy' : 'wink'}
          size={62}
          line={currentPrompt ? 'The replies were written before you answered. Good, no?' : 'Shh… hear that? Pick up!'}
        />
        <h2 className="text-[36px] font-extrabold tracking-[-0.04em] text-white">
          Noted. <em className="ny-serif font-normal italic">All of it.</em>
        </h2>
      </div>

      <div className="space-y-3 text-left max-h-[380px] overflow-y-auto px-1">
        {state.chatHistory.map((m, i) => (
          <div key={i} className={`flex ${m.sender === 'user' ? 'justify-end' : 'justify-start'}`}>
            <div
              className={`max-w-[82%] rounded-[20px] px-4 py-2.5 text-[15px] font-medium leading-snug shadow-md ${
                m.sender === 'user' ? 'bg-[#261233] text-white rounded-br-sm' : 'bg-white text-[#261233] rounded-bl-sm'
              }`}
            >
              {m.text}
            </div>
          </div>
        ))}

        {currentPrompt ? (
          <div className="space-y-3 pt-1">
            <div className="inline-block rounded-[20px] rounded-bl-sm bg-white text-[#261233] px-4 py-2.5 text-[15px] font-semibold shadow-md">
              {currentPrompt.q}
            </div>
            <div className="flex flex-wrap gap-2">
              {currentPrompt.chips.map((c) => (
                <button
                  key={c}
                  type="button"
                  onClick={() => sendReply(c)}
                  className="rounded-full bg-white/95 px-3.5 py-2 text-[13px] font-bold text-[#B30844] shadow hover:scale-[1.03] transition-transform cursor-pointer"
                >
                  {c}
                </button>
              ))}
            </div>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                sendReply(input);
              }}
              className="flex gap-2"
            >
              <input
                type="text"
                value={input}
                onChange={(e) => setInput(e.target.value)}
                placeholder="Or type your own..."
                className="flex-1 rounded-full bg-white/95 text-[#261233] px-4 py-2.5 text-[14px] shadow focus:outline-none"
              />
              <button
                type="submit"
                className="h-10 w-10 rounded-full bg-[#261233] text-white flex items-center justify-center shadow cursor-pointer"
                aria-label="Send"
              >
                <Send className="h-4 w-4" />
              </button>
            </form>
            <div className="text-[11.5px] text-white/85">Simulated preview — stored locally only.</div>
          </div>
        ) : (
          <div className="text-center py-2 ny-hand text-[24px] text-white">
            Both saved to our 2027 memory vault!
          </div>
        )}
      </div>

      <button type="button" onClick={next} className="ny-pill-btn">
        <span>Your phone is ringing</span>
        <span className="ny-pill-arrow"><ArrowRight className="h-4 w-4 rotate-90" /></span>
      </button>
    </div>
  );
};

/* ============================================================
   SCENE 12: SIMULATED DECEMBER 2027 PHONE CALL
   ============================================================ */
export const ScenePhoneCall: React.FC<SceneCommonProps> = ({ data, next, muted }) => {
  const [status, setStatus] = useState<'ring' | 'active' | 'ended'>('ring');
  const [secs, setSecs] = useState(0);

  useEffect(() => {
    if (status !== 'active') return;
    const t = setInterval(() => setSecs((s) => s + 1), 1000);
    return () => clearInterval(t);
  }, [status]);

  return (
    <div className="w-full max-w-[380px] mx-auto space-y-4">
      <div className="text-center space-y-2">
        <h2 className="text-[32px] font-extrabold tracking-[-0.03em]">
          {status === 'ring' ? <>Who is <em className="ny-serif font-normal italic">this?</em></> : status === 'active' ? <>Is that <em className="ny-serif font-normal italic">me?</em></> : <>Do not <em className="ny-serif font-normal italic">what?</em></>}
        </h2>
        <OwlMascot
          mood={status === 'active' ? 'wink' : 'happy'}
          size={58}
          line={
            status === 'ring'
              ? 'This number is from next year. You should take it.'
              : status === 'active'
              ? 'Shh. It is you. You look great.'
              : 'It went dead. I am sure it was nothing.'
          }
        />
      </div>
      <div className="rounded-[38px] bg-[#0B1733]/90 border-4 border-white/25 p-7 text-center shadow-2xl min-h-[410px] flex flex-col justify-between">
        <div className="space-y-1">
          <div className="text-[11.5px] font-bold uppercase tracking-[0.18em] text-[#FFE08A]">
            Calling from December 2027
          </div>
          <h3 className="text-[28px] font-bold">{data.recipientName}</h3>
          <p className="text-[14px] text-white/70">
            {status === 'ring' ? 'Incoming voice note…' : status === 'active' ? `Connected · 00:${String(secs).padStart(2, '0')}` : 'Call saved ✨'}
          </p>
        </div>

        <div className="my-5 flex flex-col items-center gap-4">
          <div className={`w-28 h-28 rounded-full overflow-hidden border-4 border-[#FFE08A] ${status === 'ring' ? 'ny-owl-bob' : ''}`}>
            <img src={data.photos[0].url} alt="" className="w-full h-full object-cover" />
          </div>

          {status === 'active' && (
            <div className="rounded-2xl bg-white text-[#261233] p-3.5 text-[13.5px] font-medium leading-relaxed shadow-lg ny-scene-in">
              “{data.senderName} is right here, stealing my food. So nothing has changed.”
            </div>
          )}
        </div>

        <div className="flex items-center justify-center gap-5">
          {status === 'ring' ? (
            <>
              <button
                type="button"
                onClick={() => setStatus('ended')}
                className="h-14 w-14 rounded-full bg-rose-600 text-white flex items-center justify-center cursor-pointer"
                aria-label="Decline"
              >
                <PhoneOff className="h-6 w-6" />
              </button>
              <button
                type="button"
                onClick={() => {
                  if (!muted) playChime();
                  setStatus('active');
                }}
                className="h-14 w-14 rounded-full bg-emerald-500 text-white flex items-center justify-center animate-pulse cursor-pointer"
                aria-label="Answer"
              >
                <Phone className="h-6 w-6" />
              </button>
            </>
          ) : (
            <button
              type="button"
              onClick={next}
              className="inline-flex items-center gap-2 rounded-full bg-[#D40B52] text-white px-7 py-3 text-[15px] font-semibold shadow-lg cursor-pointer"
            >
              Open resolution notebook <ArrowRight className="h-4 w-4" />
            </button>
          )}
        </div>
      </div>
    </div>
  );
};

/* ============================================================
   SCENE 13: CHECKABLE RESOLUTION NOTEBOOK W/ HUMOROUS CORRECTIONS
   ============================================================ */
export const SceneResolutions: React.FC<SceneCommonProps> = ({ data, state, updateState, next, muted }) => {
  const toggle = (id: string) => {
    if (!muted) playPop();
    const exists = state.checkedResolutions.includes(id);
    updateState({
      checkedResolutions: exists
        ? state.checkedResolutions.filter((x) => x !== id)
        : [...state.checkedResolutions, id],
    });
  };

  return (
    <div className="w-full max-w-[520px] mx-auto space-y-5 text-center">
      <h2 className="text-[32px] font-bold tracking-[-0.04em]">2027 Resolution Notebook</h2>

      <div
        className="rounded-[24px] bg-[#FFFDF7] text-[#261233] p-6 shadow-2xl text-left space-y-4"
        style={{ backgroundImage: 'repeating-linear-gradient(transparent, transparent 35px, #F5D6E3 36px)' }}
      >
        {data.resolutions.map((r) => {
          const checked = state.checkedResolutions.includes(r.id);
          return (
            <button
              key={r.id}
              type="button"
              onClick={() => toggle(r.id)}
              className="w-full text-left flex items-start gap-3 py-1 cursor-pointer"
            >
              <span
                className={`mt-1 h-5 w-5 rounded border-2 flex items-center justify-center shrink-0 ${
                  checked ? 'bg-[#D40B52] border-[#D40B52] text-white' : 'border-[#997785] bg-white'
                }`}
              >
                {checked && <Check className="h-3.5 w-3.5" />}
              </span>
              <div>
                <div className={`text-[16px] font-semibold ${checked ? 'line-through opacity-55' : ''}`}>
                  {r.text}
                </div>
                {checked && (
                  <div className="ny-hand text-[19px] text-[#D40B52] ny-scene-in">
                    ↳ {r.correction}
                  </div>
                )}
              </div>
            </button>
          );
        })}
      </div>

      <button
        type="button"
        onClick={next}
        className="inline-flex items-center gap-2 rounded-full bg-[#D40B52] text-white px-7 py-3 text-[15px] font-semibold shadow-lg cursor-pointer"
      >
        See our 12-month 2027 plans <ArrowRight className="h-4 w-4" />
      </button>
    </div>
  );
};

/* ============================================================
   SCENE 14: 12-MONTH PLANS CALENDAR
   ============================================================ */
export const SceneCalendar: React.FC<SceneCommonProps> = ({ data, next, muted }) => {
  const [selected, setSelected] = useState(0);
  const plan = data.plans[selected];

  return (
    <div className="w-full max-w-[640px] mx-auto space-y-5 text-center">
      <div className="space-y-1 text-[#261233]">
        <div className="ny-hand text-[26px] text-[#B30844]">Is there ANY free month?</div>
        <h2 className="text-[34px] font-extrabold tracking-[-0.04em]">
          <em className="ny-serif font-normal italic">Free in</em> 2027?
        </h2>
      </div>

      <div className="rounded-[26px] bg-white p-4 shadow-2xl border border-[#EFE6F5] space-y-3">
        <div className="text-[24px] font-extrabold text-[#261233]">2027</div>
        <div className="grid grid-cols-3 sm:grid-cols-4 gap-2.5">
          {data.plans.map((p, i) => (
            <button
              key={p.month}
              type="button"
              onClick={() => {
                if (!muted) playPop();
                setSelected(i);
              }}
              className={`relative rounded-2xl p-3 text-center transition-all cursor-pointer border-2 ${
                selected === i
                  ? 'bg-[#FFF3B0] text-[#261233] border-[#E11D48] scale-[1.03] shadow'
                  : 'bg-[#FFF9F5] text-[#261233] border-[#F2E5EE] hover:bg-[#FFE1EE]/50'
              }`}
            >
              <div className="text-[22px]">{p.emoji}</div>
              <div className="text-[12px] font-bold uppercase tracking-wider mt-0.5">{p.month}</div>
              {selected === i && (
                <span className="mt-1 inline-block rotate-[-6deg] rounded border-2 border-[#E11D48] bg-white px-1.5 py-0 text-[9.5px] font-extrabold uppercase tracking-wider text-[#E11D48]">
                  Booked
                </span>
              )}
            </button>
          ))}
        </div>
      </div>

      <div className="ny-card-pastel rounded-[24px] bg-[#D8F5E3] p-5 text-left flex items-center gap-4 ny-scene-in" key={plan.month}>
        <div className="text-[40px]">{plan.emoji}</div>
        <div>
          <div className="text-[11.5px] font-bold uppercase tracking-widest text-[#1B5E3F]">{plan.month} 2027</div>
          <div className="text-[20px] font-bold">{plan.title}</div>
          <div className="text-[14.5px] text-[#274F3B]">{plan.detail}</div>
        </div>
      </div>

      <button
        type="button"
        onClick={next}
        className="inline-flex items-center gap-2 rounded-full bg-[#D40B52] text-white px-7 py-3 text-[15px] font-semibold shadow-lg cursor-pointer"
      >
        Spin the prize wheel <ArrowRight className="h-4 w-4" />
      </button>
    </div>
  );
};

/* ============================================================
   SCENE 15: PRIZE WHEEL (ULTIMATELY AWARDS ALL COUPONS!)
   ============================================================ */
export const SceneWheel: React.FC<SceneCommonProps> = ({ data, state, updateState, next, celebrate, muted }) => {
  const [rot, setRot] = useState(0);
  const [spinning, setSpinning] = useState(false);

  const spin = () => {
    if (spinning) return;
    setSpinning(true);
    if (!muted) playPop();
    const nextIdx = data.coupons.findIndex((c) => !state.wonCoupons.includes(c.id));
    if (nextIdx >= 0) {
      // Align exact slice center (i*60 + 30 deg) under top pointer (0 deg)
      const sliceOffset = 360 - (nextIdx * 60 + 30);
      setRot((r) => {
        const base = Math.ceil(r / 360) * 360 + 720;
        return base + sliceOffset;
      });
    }
    setTimeout(() => {
      setSpinning(false);
      if (nextIdx >= 0) {
        if (!muted) playChime();
        celebrate();
        updateState({ wonCoupons: [...state.wonCoupons, data.coupons[nextIdx].id] });
      }
    }, 950);
  };

  const allWon = state.wonCoupons.length >= data.coupons.length;

  return (
    <div className="w-full max-w-[600px] mx-auto text-center space-y-5">
      <h2 className="text-[32px] font-bold tracking-[-0.04em]">
        {allWon ? 'Okay fine… you win ALL of them! 👑' : 'Spin for your 2027 coupons'}
      </h2>

      <div className="relative mx-auto w-[256px] h-[256px]">
        <div className="absolute -top-3 left-1/2 -translate-x-1/2 text-[22px] z-20">🔻</div>
        <svg
          viewBox="0 0 260 260"
          className="w-full h-full drop-shadow-2xl transition-transform duration-[950ms] ease-out"
          style={{ transform: `rotate(${rot}deg)` }}
        >
          <circle cx="130" cy="130" r="126" fill="#fff" />
          {[
            { c: '#F59E0B', t: '#261233', label: 'Dinner Date' },
            { c: '#DC2626', t: '#FFFFFF', label: 'Ice Cream' },
            { c: '#FFFDF7', t: '#261233', label: 'No Args' },
            { c: '#F472B6', t: '#261233', label: 'Movie Pick' },
            { c: '#7C3AED', t: '#FFFFFF', label: 'Coffee Drop' },
            { c: '#10B981', t: '#FFFFFF', label: 'Yes Day' },
          ].map((sl, i) => {
            const a1 = ((i * 60 - 90) * Math.PI) / 180;
            const a2 = (((i + 1) * 60 - 90) * Math.PI) / 180;
            const x1 = 130 + 120 * Math.cos(a1);
            const y1 = 130 + 120 * Math.sin(a1);
            const x2 = 130 + 120 * Math.cos(a2);
            const y2 = 130 + 120 * Math.sin(a2);
            const midDeg = i * 60 + 30 - 90;
            return (
              <g key={i}>
                <path d={`M130,130 L${x1},${y1} A120,120 0 0,1 ${x2},${y2} Z`} fill={sl.c} />
                <text
                  x="130"
                  y="130"
                  fill={sl.t}
                  fontSize="10"
                  fontWeight="800"
                  textAnchor="start"
                  dominantBaseline="middle"
                  transform={`rotate(${midDeg} 130 130) translate(34 0)`}
                >
                  {sl.label}
                </text>
              </g>
            );
          })}
          <circle cx="130" cy="130" r="22" fill="#FFE08A" stroke="#261233" strokeWidth="4" />
        </svg>
      </div>

      <div className="flex flex-wrap justify-center gap-2.5">
        {!allWon && (
          <>
            <button
              type="button"
              onClick={spin}
              className="rounded-full bg-[#FFE08A] text-[#261233] px-6 py-2.5 text-[14.5px] font-bold cursor-pointer"
            >
              {spinning ? 'Spinning…' : 'Spin wheel'}
            </button>
            <button
              type="button"
              onClick={() => {
                if (!muted) playChime();
                celebrate();
                updateState({ wonCoupons: data.coupons.map((c) => c.id) });
              }}
              className="rounded-full bg-white/15 border border-white/25 px-5 py-2.5 text-[14px] font-semibold cursor-pointer"
            >
              Claim all 6!
            </button>
          </>
        )}
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
        {data.coupons.map((c) => {
          const won = state.wonCoupons.includes(c.id);
          return (
            <div
              key={c.id}
              className={`rounded-2xl p-3 text-[13px] font-bold transition-all ${
                won ? 'text-[#261233] scale-100 opacity-100 shadow-lg' : 'bg-white/10 text-white/45 opacity-60'
              }`}
              style={won ? { backgroundColor: c.color } : undefined}
            >
              <div className="text-[20px]">{c.emoji}</div>
              <div className="mt-0.5">{won ? c.title : 'Locked coupon'}</div>
            </div>
          );
        })}
      </div>

      <button
        type="button"
        onClick={next}
        className="ny-pill-btn"
      >
        <span>Get that in writing</span>
        <span className="ny-pill-arrow"><ArrowRight className="h-4 w-4" /></span>
      </button>
    </div>
  );
};

/* ============================================================
   SCENE 16: COMIC PAPERWORK WITH THUMBPRINT
   ============================================================ */
export const SceneContract: React.FC<SceneCommonProps> = ({ data, state, updateState, next, celebrate, muted }) => (
  <div className="w-full max-w-[480px] mx-auto space-y-5 text-center">
    <div className="ny-card-pastel rounded-[26px] bg-[#FFF9F2] p-7 text-left space-y-4 border-4 border-dashed border-[#D40B52]/35">
      <div className="text-[11px] font-bold uppercase tracking-[0.18em] text-[#D40B52]">
        Official 2027 Agreement · Form #2027-LOVE
      </div>
      <h2 className="text-[26px] font-extrabold leading-tight">
        The {data.senderName} & {data.recipientName} Pact
      </h2>
      <ul className="space-y-2 text-[14.5px] text-[#4C2A63]">
        <li>✓ Must laugh together at least once a week.</li>
        <li>✓ All 6 prize-wheel coupons are legally valid forever.</li>
        <li>✓ Zero leaving each other on read without a good meme.</li>
      </ul>

      <div className="pt-4 border-t border-[#F5D6E3] flex items-center justify-between gap-4">
        <div className="text-[13px] text-[#644553]">
          Tap to stamp your official thumbprint:
        </div>
        <button
          type="button"
          onClick={() => {
            if (!muted) playChime();
            celebrate();
            updateState({ thumbSigned: true });
          }}
          className={`h-20 w-20 rounded-full border-2 flex items-center justify-center transition-all cursor-pointer ${
            state.thumbSigned
              ? 'bg-[#D40B52] border-[#D40B52] text-white scale-105 shadow-lg'
              : 'bg-white border-dashed border-[#D40B52] text-[#D40B52] hover:bg-[#FFE1EE]'
          }`}
          aria-label="Stamp thumbprint"
        >
          <Fingerprint className="h-11 w-11" />
        </button>
      </div>
    </div>

    <button
      type="button"
      onClick={next}
      className="inline-flex items-center gap-2 rounded-full bg-[#D40B52] text-white px-7 py-3 text-[15px] font-semibold shadow-lg cursor-pointer"
    >
      See the word-mosaic reveal <ArrowRight className="h-4 w-4" />
    </button>
  </div>
);

/* ============================================================
   SCENE 17: CLOSE-UP WORD-MOSAIC PHOTO REVEAL
   ============================================================ */
export const SceneMosaic: React.FC<SceneCommonProps> = ({ data, next }) => {
  const [reveal, setReveal] = useState(25);
  const fav = (data.photos[2] || data.photos[0]).url;
  const wordLine = `${data.recipientName} ♥ 2027 ♥ ${data.senderName} ♥ always ♥ joy ♥ laughs ♥ `.repeat(38);

  return (
    <div className="w-full max-w-[460px] mx-auto text-center space-y-5">
      <h2 className="text-[30px] font-bold tracking-[-0.04em]">Every word makes this picture</h2>

      <div className="relative mx-auto w-full max-w-[360px] aspect-square rounded-[24px] overflow-hidden border-4 border-[#FFE08A] bg-[#160A2B] shadow-2xl">
        <img
          src={fav}
          alt=""
          className="absolute inset-0 w-full h-full object-cover transition-opacity duration-200"
          style={{ opacity: reveal / 100 }}
        />
        <div
          className="absolute inset-0 p-2 text-[10px] leading-[1.08] font-bold uppercase break-words bg-clip-text text-transparent bg-cover bg-center pointer-events-none select-none"
          style={{
            backgroundImage: `url(${fav})`,
            opacity: Math.max(0.15, 1 - reveal / 120),
          }}
        >
          {wordLine}
        </div>
      </div>

      <div className="max-w-[320px] mx-auto space-y-1.5">
        <input
          type="range"
          min={0}
          max={100}
          value={reveal}
          onChange={(e) => setReveal(Number(e.target.value))}
          className="w-full accent-[#FFE08A]"
        />
        <div className="text-[12.5px] text-white/75">Slide to pull back from the words</div>
      </div>

      <button
        type="button"
        onClick={next}
        className="inline-flex items-center gap-2 rounded-full bg-[#D40B52] text-white px-7 py-3 text-[15px] font-semibold shadow-lg cursor-pointer"
      >
        Pop the letter cracker <ArrowRight className="h-4 w-4" />
      </button>
    </div>
  );
};

/* ============================================================
   SCENE 18: PAPER CRACKER & UNFURLING HANDWRITTEN LETTER
   ============================================================ */
export const SceneLetterCracker: React.FC<SceneCommonProps> = ({ data, next, celebrate, muted }) => {
  const [popped, setPopped] = useState(false);

  return (
    <div className="w-full max-w-[520px] mx-auto text-center space-y-5">
      {!popped ? (
        <div className="space-y-6 py-8 text-[#261233]">
          <h2 className="text-[38px] font-extrabold leading-tight tracking-[-0.03em]">
            This one will<br />not <em className="ny-serif font-normal italic">burn</em>
          </h2>
          <OwlMascot line="Pull the paper cracker to unfurl your letter!" />
          <button
            type="button"
            onClick={() => {
              if (!muted) playBoom();
              celebrate();
              setPopped(true);
            }}
            className="text-[96px] hover:scale-110 transition-transform cursor-pointer block mx-auto"
            aria-label="Pop paper cracker"
          >
            🎊
          </button>
          <button
            type="button"
            onClick={() => {
              if (!muted) playBoom();
              celebrate();
              setPopped(true);
            }}
            className="ny-pill-btn"
          >
            <span>Pull the paper out</span>
            <span className="ny-pill-arrow"><ArrowRight className="h-4 w-4" /></span>
          </button>
        </div>
      ) : (
        <div className="ny-card-pastel rounded-[26px] bg-[#FFFDF7] p-7 sm:p-9 text-left space-y-4 ny-scene-in">
          <div className="text-[11.5px] font-bold uppercase tracking-[0.16em] text-[#D40B52]">
            {data.letterTitle}
          </div>
          <p className="ny-hand text-[23px] leading-[1.55] text-[#261233] whitespace-pre-wrap">
            {data.letterBody}
          </p>
          <div className="pt-3 text-right ny-hand text-[26px] text-[#B30844]">
            — {data.senderName}
          </div>
        </div>
      )}

      <button
        type="button"
        onClick={next}
        className="inline-flex items-center gap-2 rounded-full bg-[#D40B52] text-white px-7 py-3 text-[15px] font-semibold shadow-lg cursor-pointer"
      >
        Make 12 grape wishes <ArrowRight className="h-4 w-4" />
      </button>
    </div>
  );
};

/* ============================================================
   SCENE 19: TWELVE TAPPABLE GRAPES (MONTHLY WISHES)
   ============================================================ */
export const SceneGrapes: React.FC<SceneCommonProps> = ({ data, state, updateState, next, celebrate, muted }) => {
  const [lastWish, setLastWish] = useState<string | null>(null);
  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

  const eatGrape = (i: number) => {
    if (!muted) playPop();
    setLastWish(`${months[i]}: ${data.grapeWishes[i]}`);
    if (!state.poppedGrapes.includes(i)) {
      const nextArr = [...state.poppedGrapes, i];
      updateState({ poppedGrapes: nextArr });
      if (nextArr.length === 12) celebrate();
    }
  };

  return (
    <div className="w-full max-w-[540px] mx-auto text-center space-y-5">
      <div className="space-y-1">
        <div className="ny-hand text-[24px] text-[#FFE08A]">Midnight tradition · 12 grapes</div>
        <h2 className="text-[32px] font-bold tracking-[-0.04em]">
          {state.poppedGrapes.length}/12 wishes unlocked
        </h2>
      </div>

      <div className="grid grid-cols-4 gap-3 max-w-[340px] mx-auto py-2">
        {months.map((m, i) => {
          const popped = state.poppedGrapes.includes(i);
          return (
            <button
              key={m}
              type="button"
              onClick={() => eatGrape(i)}
              className={`h-16 rounded-full border-2 font-bold text-[12px] transition-all cursor-pointer flex flex-col items-center justify-center ${
                popped
                  ? 'bg-[#D8F5E3] text-[#1B5E3F] border-white scale-95'
                  : 'bg-gradient-to-br from-[#9333EA] to-[#6B21A8] text-white border-white/30 hover:scale-105 shadow-lg'
              }`}
            >
              <span>{popped ? '✨' : '🍇'}</span>
              <span>{m}</span>
            </button>
          );
        })}
      </div>

      {lastWish && (
        <div className="rounded-2xl bg-white/12 border border-white/20 px-5 py-3 ny-hand text-[24px] text-[#FFE08A] ny-scene-in">
          {lastWish}
        </div>
      )}

      <button
        type="button"
        onClick={next}
        className="inline-flex items-center gap-2 rounded-full bg-[#D40B52] text-white px-7 py-3 text-[15px] font-semibold shadow-lg cursor-pointer"
      >
        Drop the ball for 2027! <ArrowRight className="h-4 w-4" />
      </button>
    </div>
  );
};

/* ============================================================
   SCENE 20: PULL PHOTO BALL → 10-TO-1 COUNTDOWN → FIREWORKS SKY
   ============================================================ */
export const SceneCountdownFireworks: React.FC<SceneCommonProps> = ({ data, next, celebrate, muted }) => {
  const [phase, setPhase] = useState<'pull' | 'count' | 'sky'>('pull');
  const [count, setCount] = useState(10);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const photos = data.photos.map((p) => p.url);
  const sparksRef = useRef<{ x: number; y: number; vx: number; vy: number; color: string; life: number }[]>([]);

  useEffect(() => {
    if (phase !== 'count') return;
    if (count <= 0) {
      if (!muted) playBoom();
      celebrate();
      setPhase('sky');
      return;
    }
    const t = setTimeout(() => {
      if (!muted) playPop();
      setCount((c) => c - 1);
    }, 520);
    return () => clearTimeout(t);
  }, [phase, count, muted, celebrate]);

  useEffect(() => {
    if (phase !== 'sky') return;
    const c = canvasRef.current;
    if (!c) return;
    const ctx = c.getContext('2d');
    if (!ctx) return;
    const w = (c.width = c.offsetWidth || 640);
    const h = (c.height = c.offsetHeight || 420);

    const spawn = (x: number, y: number) => {
      const palette = ['#FFE08A', '#FF4FA3', '#7CE8B5', '#FFFFFF', '#FFB74D'];
      const col = palette[Math.floor(Math.random() * palette.length)];
      for (let i = 0; i < 26; i++) {
        const ang = (i / 26) * Math.PI * 2;
        const spd = 1.5 + Math.random() * 3.2;
        sparksRef.current.push({ x, y, vx: Math.cos(ang) * spd, vy: Math.sin(ang) * spd, color: col, life: 1 });
      }
    };

    spawn(w * 0.28, h * 0.28);
    spawn(w * 0.72, h * 0.25);

    let raf = 0;
    let tick = 0;
    const loop = () => {
      tick++;
      ctx.clearRect(0, 0, w, h);
      if (tick % 60 === 0) spawn(w * (0.2 + Math.random() * 0.6), h * (0.18 + Math.random() * 0.35));
      const arr = sparksRef.current;
      for (let i = arr.length - 1; i >= 0; i--) {
        const s = arr[i];
        s.x += s.vx;
        s.y += s.vy;
        s.vy += 0.04;
        s.life -= 0.018;
        if (s.life <= 0) {
          arr.splice(i, 1);
          continue;
        }
        ctx.globalAlpha = s.life;
        ctx.fillStyle = s.color;
        ctx.beginPath();
        ctx.arc(s.x, s.y, 2.8, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [phase]);

  const launchAt = (e: React.MouseEvent<HTMLDivElement>) => {
    if (phase !== 'sky' || !canvasRef.current) return;
    if (!muted) playBoom();
    const r = canvasRef.current.getBoundingClientRect();
    const x = ((e.clientX - r.left) / r.width) * canvasRef.current.width;
    const y = ((e.clientY - r.top) / r.height) * canvasRef.current.height;
    const palette = ['#FFE08A', '#FF4FA3', '#7CE8B5', '#FFFFFF'];
    const col = palette[Math.floor(Math.random() * palette.length)];
    for (let i = 0; i < 24; i++) {
      const ang = (i / 24) * Math.PI * 2;
      const spd = 1.6 + Math.random() * 3.0;
      sparksRef.current.push({ x, y, vx: Math.cos(ang) * spd, vy: Math.sin(ang) * spd, color: col, life: 1 });
    }
  };

  return (
    <div
      onClick={launchAt}
      className="relative w-full min-h-[70vh] rounded-[28px] overflow-hidden border border-white/15 bg-gradient-to-b from-[#15082A] via-[#2B144D] to-[#1A0D32] flex flex-col items-center justify-between pt-10 pb-0 text-center shadow-2xl cursor-pointer"
    >
      {phase === 'sky' && (
        <canvas ref={canvasRef} className="pointer-events-none absolute inset-0 w-full h-full" />
      )}

      {phase === 'pull' && (
        <div className="relative z-10 flex flex-col items-center space-y-6 my-auto px-4">
          <div className="ny-hand text-[26px] text-[#FFE08A]">It’s almost midnight…</div>
          <DiscoBall photos={photos} size={146} onClick={() => setPhase('count')} />
          <button
            type="button"
            onClick={() => setPhase('count')}
            className="rounded-full bg-[#FFE08A] text-[#261233] px-7 py-3 text-[16px] font-bold shadow-xl cursor-pointer"
          >
            ↓ Pull the photo ball down!
          </button>
        </div>
      )}

      {phase === 'count' && (
        <div className="relative z-10 my-auto flex flex-col items-center space-y-4">
          <div
            className="font-extrabold text-[clamp(110px,28vw,190px)] leading-none bg-clip-text text-transparent bg-cover bg-center"
            style={{
              backgroundImage: `url(${photos[count % photos.length]})`,
              WebkitTextStroke: '3px #FFE08A',
            }}
          >
            {count}
          </div>
          <div className="ny-hand text-[26px] text-[#FFE08A]">seconds to 2027!</div>
        </div>
      )}

      {phase === 'sky' && (
        <div className="relative z-10 px-4 flex flex-col items-center space-y-3 my-auto">
          <div className="text-[13px] font-bold uppercase tracking-[0.22em] text-[#FFE08A]">
            HAPPY NEW YEAR 2027
          </div>
          <h1 className="ny-sparkler-name text-[clamp(44px,11vw,84px)] font-extrabold leading-none uppercase">
            {data.recipientName}
          </h1>
          <NeonHearts className="w-[180px]" />
          <p className="text-[13.5px] text-white/75">Tap anywhere in the sky to launch fireworks! 🎆</p>
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              next();
            }}
            className="mt-2 inline-flex items-center gap-2 rounded-full bg-[#D40B52] text-white px-7 py-3 text-[15px] font-semibold shadow-lg cursor-pointer"
          >
            Release reply lantern <ArrowRight className="h-4 w-4" />
          </button>
        </div>
      )}

      <RooftopSkyline className="relative z-10 mt-6" />
    </div>
  );
};

/* ============================================================
   SCENE 21: SENDER CREDIT & REPLY LANTERN
   ============================================================ */
export const SceneLantern: React.FC<SceneCommonProps> = ({ data, state, updateState, next, celebrate, muted }) => (
  <div className="w-full max-w-[480px] mx-auto text-center space-y-6">
    <div className="space-y-1">
      <div className="ny-hand text-[26px] text-[#FFE08A]">Made with love by {data.senderName}</div>
      <h2 className="text-[32px] font-bold tracking-[-0.04em]">Send a wish lantern back</h2>
    </div>

    <div className="relative min-h-[210px] flex flex-col items-center justify-center">
      <div className={state.replyLanternSent ? 'ny-lantern-up' : 'ny-owl-bob'}>
        <div className="w-28 h-36 rounded-t-[48px] rounded-b-[16px] bg-gradient-to-b from-[#FFE08A] via-[#FFB74D] to-[#F97316] shadow-[0_0_50px_rgba(255,183,77,0.75)] flex items-center justify-center p-3 text-[#261233] font-bold text-[12px] leading-snug">
          {state.replyLanternText.trim() || `Happy 2027, ${data.senderName}!`}
        </div>
      </div>
      {state.replyLanternSent && (
        <div className="ny-hand text-[26px] text-[#FFE08A] mt-3 ny-scene-in">
          Floating into the 2027 stars ✨ (saved locally)
        </div>
      )}
    </div>

    {!state.replyLanternSent ? (
      <div className="space-y-3">
        <input
          type="text"
          maxLength={60}
          value={state.replyLanternText}
          onChange={(e) => updateState({ replyLanternText: e.target.value })}
          placeholder={`Write a tiny reply for ${data.senderName}...`}
          className="w-full rounded-full border border-white/25 bg-white/10 px-5 py-3 text-[15px] text-white placeholder:text-white/55 focus:border-[#FFE08A] focus:outline-none"
        />
        <button
          type="button"
          onClick={() => {
            if (!muted) playChime();
            celebrate();
            updateState({ replyLanternSent: true });
          }}
          className="rounded-full bg-[#FFE08A] text-[#261233] px-7 py-3 text-[15.5px] font-bold shadow cursor-pointer"
        >
          Release lantern 🏮
        </button>
      </div>
    ) : null}

    <button
      type="button"
      onClick={next}
      className="inline-flex items-center gap-2 rounded-full bg-[#D40B52] text-white px-7 py-3 text-[15px] font-semibold shadow-lg cursor-pointer"
    >
      Final Polaroid camera <ArrowRight className="h-4 w-4" />
    </button>
  </div>
);

/* ============================================================
   SCENE 22: CAMERA + SHAKEABLE DEVELOPING POLAROID + SPARKLER BACK
   ============================================================ */
export const SceneCameraFinale: React.FC<SceneCommonProps> = ({ data, state, updateState, muted }) => {
  const [shot, setShot] = useState(false);
  const [flash, setFlash] = useState(false);
  const [developed, setDeveloped] = useState(25);
  const [flipped, setFlipped] = useState(false);
  const [shaking, setShaking] = useState(false);
  const photo = data.photos[state.cameraPhotoIdx] || data.photos[0];

  const takePhoto = () => {
    if (!muted) playShutter();
    setFlash(true);
    setShot(true);
    setDeveloped(18);
    setFlipped(false);
    setTimeout(() => setFlash(false), 500);
  };

  const shakeToDevelop = () => {
    if (!muted) playPop();
    setShaking(true);
    setDeveloped((d) => Math.min(100, d + 30));
    setTimeout(() => setShaking(false), 450);
  };

  return (
    <div className="relative w-full max-w-[520px] mx-auto text-center space-y-6">
      {flash && <div className="fixed inset-0 bg-white z-[100] pointer-events-none ny-flash" />}

      <div className="space-y-2 text-[#261233]">
        <h2 className="text-[36px] sm:text-[42px] font-extrabold tracking-[-0.04em]">
          Morning, <em className="ny-serif font-normal italic">2027</em>
        </h2>
        <OwlMascot
          size={58}
          mood={developed >= 100 ? 'love' : 'happy'}
          line={
            !shot
              ? 'First photo of the year. Pick a good one, then press the red button.'
              : developed < 100
              ? 'Tap to shake & develop!'
              : 'Developed with love!'
          }
        />
      </div>

      {!shot ? (
        <div className="space-y-5">
          <div className="flex justify-center gap-2 overflow-x-auto pb-1">
            {data.photos.slice(0, 5).map((p, i) => (
              <button
                key={p.id}
                type="button"
                onClick={() => updateState({ cameraPhotoIdx: i })}
                className={`h-16 w-16 rounded-xl overflow-hidden border-2 shrink-0 cursor-pointer ${
                  state.cameraPhotoIdx === i ? 'border-[#FFE08A] scale-105' : 'border-white/25 opacity-70'
                }`}
              >
                <img src={p.url} alt="" className="w-full h-full object-cover" />
              </button>
            ))}
          </div>
          <button
            type="button"
            onClick={takePhoto}
            className="inline-flex items-center gap-2 rounded-full bg-[#E11D48] hover:bg-[#BE123C] text-white px-8 py-3.5 text-[16px] font-bold shadow-xl cursor-pointer transition-colors"
          >
            <Camera className="h-5 w-5" /> Take Photo!
          </button>
        </div>
      ) : (
        <div className="space-y-5">
          <div className={`ny-flip-scene mx-auto w-[300px] h-[360px] ${shaking ? 'ny-shake' : ''}`}>
            <div className={`ny-flip-card w-full h-full ${flipped ? 'is-flipped' : ''}`}>
              {/* Front: Developing Photo */}
              <div className="ny-flip-face absolute inset-0 rounded-[18px] bg-[#FFF9F2] p-4 pb-6 shadow-2xl flex flex-col justify-between text-[#261233]">
                <div className="relative flex-1 rounded-[10px] overflow-hidden bg-[#1E1033]">
                  <img
                    src={photo.url}
                    alt={photo.title}
                    className="w-full h-full object-cover transition-all duration-500"
                    style={{
                      opacity: developed / 100,
                      filter: `blur(${Math.max(0, (100 - developed) / 14)}px)`,
                    }}
                  />
                </div>
                <div className="pt-3 ny-hand text-[22px] leading-tight">
                  {data.senderName} + {data.recipientName} · 2027
                </div>
              </div>

              {/* Back: Saved Sparkler Drawing from Scene 10 */}
              <div className="ny-flip-face ny-flip-back absolute inset-0 rounded-[18px] bg-[#FFF9F2] p-4 pb-6 shadow-2xl flex flex-col justify-between text-[#261233]">
                <div className="flex-1 rounded-[10px] overflow-hidden bg-[#180B2E] flex items-center justify-center">
                  {state.sparklerDataUrl ? (
                    <img src={state.sparklerDataUrl} alt="Saved sparkler drawing" className="w-full h-full object-contain" />
                  ) : (
                    <span className="ny-hand text-[22px] text-[#FFE08A] px-4">
                      Write something in the Sparkler scene to see it here!
                    </span>
                  )}
                </div>
                <div className="pt-3 ny-hand text-[20px] text-[#B30844]">
                  Back of Polaroid · Sparkler night
                </div>
              </div>
            </div>
          </div>

          <div className="flex flex-wrap justify-center gap-2.5">
            {developed < 100 && (
              <button
                type="button"
                onClick={shakeToDevelop}
                className="rounded-full bg-[#FFE08A] text-[#261233] px-5 py-2.5 text-[14px] font-bold cursor-pointer"
              >
                Shake to develop ({developed}%)
              </button>
            )}
            <button
              type="button"
              onClick={() => setFlipped((f) => !f)}
              className="rounded-full bg-white/15 border border-white/25 px-5 py-2.5 text-[14px] font-semibold cursor-pointer"
            >
              Flip to {flipped ? 'photo' : 'sparkler back'}
            </button>
            <button
              type="button"
              onClick={() => setShot(false)}
              className="inline-flex items-center gap-1.5 rounded-full bg-white/15 border border-white/25 px-5 py-2.5 text-[14px] font-semibold cursor-pointer"
            >
              <RotateCcw className="h-4 w-4" /> Retake
            </button>
          </div>

          <p className="ny-hand text-[26px] text-[#FFE08A] pt-2">{data.closingNote}</p>
        </div>
      )}
    </div>
  );
};
