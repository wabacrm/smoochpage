import React, { useEffect, useRef, useState } from 'react';
import type { LanguageMode, SenderPersona } from '../../types/card';
import { PersonaAvatar } from '../Illustrations';
import { sound } from '../../utils/sound';

interface GameProps {
  toName: string;
  fromName: string;
  persona: SenderPersona;
  lang: LanguageMode;
  onComplete: () => void;
}

/* -------------------------------------------------------------------------- */
/* 1. SORRY GAME: Mood Check + 4 Manao Flip Cards + Chai Cup Reveal           */
/* -------------------------------------------------------------------------- */
export const SorryGame: React.FC<GameProps> = ({ toName, fromName, persona, lang, onComplete }) => {
  const [stage, setStage] = useState<'mood' | 'cards' | 'chai'>('mood');
  const [flipped, setFlipped] = useState<number[]>([]);
  const [chaiLifted, setChaiLifted] = useState(false);

  const treats = [
    { icon: '🍫', label: lang === 'hinglish' ? 'Dairy Milk Silk' : 'Favorite Chocolate', msg: '-25% gussa!' },
    { icon: '🥟', label: lang === 'hinglish' ? 'Teekhe Golgappe' : 'Crispy Treats', msg: '-25% gussa!' },
    { icon: '🎵', label: lang === 'hinglish' ? 'Sorry wala gaana' : 'Your fav song', msg: '-25% gussa!' },
    { icon: '🍦', label: lang === 'hinglish' ? 'Double Scoop' : 'Ice Cream Date', msg: '0% gussa! 🤍' },
  ];

  const anger = Math.max(0, 100 - flipped.length * 25);

  if (stage === 'mood') {
    return (
      <div className="game-card">
        <PersonaAvatar persona={persona} mood="sorry" size={88} />
        <h2 className="game-title">
          {lang === 'hinglish' ? 'Sach batao, kitna gussa ho?' : 'Be honest, how mad are you?'}
        </h2>
        <p className="game-sub">
          {lang === 'hinglish' ? `${fromName} ka dil dhak-dhak kar raha hai 🥺` : `${fromName} is nervously waiting 🥺`}
        </p>
        <div className="choice-stack">
          {[
            lang === 'hinglish' ? '😤 Bahut zyada' : '😤 Super mad',
            lang === 'hinglish' ? '😒 Thoda sa' : '😒 A little bit',
            lang === 'hinglish' ? '🙈 Bas acting kar rahe hain' : '🙈 Just pretending',
          ].map((label, idx) => (
            <button
              key={idx}
              type="button"
              className="choice-btn"
              onClick={() => {
                sound.playFlip();
                setStage('cards');
              }}
            >
              {label}
            </button>
          ))}
        </div>
      </div>
    );
  }

  if (stage === 'cards') {
    return (
      <div className="game-card">
        <div className="meter-box">
          <div className="meter-head">
            <span>{lang === 'hinglish' ? 'Gussa-meter 🌡️' : 'Anger-meter 🌡️'}</span>
            <strong>{anger}%</strong>
          </div>
          <div className="meter-track">
            <div className="meter-fill" style={{ width: `${anger}%` }} />
          </div>
        </div>

        <h2 className="game-title">
          {lang === 'hinglish' ? 'Manao Mission 💝' : 'Peace Offering Mission 💝'}
        </h2>
        <p className="game-sub">
          {lang === 'hinglish' ? 'Saare 4 cards palat ke dekho' : 'Tap all 4 cards to melt the anger'}
        </p>

        <div className="flip-grid">
          {treats.map((item, idx) => {
            const isFlipped = flipped.includes(idx);
            return (
              <button
                key={idx}
                type="button"
                className={`flip-card ${isFlipped ? 'flipped' : ''}`}
                onClick={() => {
                  if (isFlipped) return;
                  sound.playFlip();
                  setFlipped((prev) => [...prev, idx]);
                }}
              >
                {!isFlipped ? (
                  <div className="flip-front">
                    <span>❓</span>
                    <small>{lang === 'hinglish' ? 'Tap karo' : 'Tap me'}</small>
                  </div>
                ) : (
                  <div className="flip-back">
                    <span className="flip-emoji">{item.icon}</span>
                    <strong>{item.label}</strong>
                    <small>{item.msg}</small>
                  </div>
                )}
              </button>
            );
          })}
        </div>

        {flipped.length === 4 && (
          <button
            type="button"
            className="btn primary full"
            onClick={() => {
              sound.playTap();
              setStage('chai');
            }}
          >
            {lang === 'hinglish' ? 'Ek cheez aur… ☕' : 'One last thing… ☕'}
          </button>
        )}
      </div>
    );
  }

  return (
    <div className="game-card">
      <h2 className="game-title">
        {lang === 'hinglish' ? 'Chai ka cup utha ke dekho ☕' : 'Lift the cup to peek inside ☕'}
      </h2>
      <p className="game-sub">
        {lang === 'hinglish' ? `${toName}, neeche kuch chhupa hai…` : `${toName}, something is hiding underneath…`}
      </p>

      <div
        className={`chai-table ${chaiLifted ? 'lifted' : ''}`}
        onClick={() => {
          if (chaiLifted) return;
          sound.playWaxBreak();
          setChaiLifted(true);
          window.setTimeout(onComplete, 700);
        }}
        role="button"
        tabIndex={0}
      >
        <div className="hidden-psst">psst… 💌</div>
        <div className="chai-cup">
          <div className="steam">~ ~</div>
          <div className="cup-rim" />
          <div className="cup-body">☕</div>
        </div>
      </div>
      <p className="tap-hint">{lang === 'hinglish' ? '👆 Cup pe tap karo' : '👆 Tap the cup'}</p>
    </div>
  );
};

/* -------------------------------------------------------------------------- */
/* 2. MISS YOU GAME: Hold / Tap to Pull Closer                                */
/* -------------------------------------------------------------------------- */
export const MissGame: React.FC<GameProps> = ({ toName, fromName, persona, lang, onComplete }) => {
  const [progress, setProgress] = useState(0);
  const holdTimer = useRef<number | null>(null);

  const startHold = () => {
    if (holdTimer.current) return;
    sound.playHeartbeat();
    holdTimer.current = window.setInterval(() => {
      setProgress((prev) => {
        const next = Math.min(100, prev + 5);
        if (next % 25 === 0 && next < 100) sound.playHeartbeat();
        return next;
      });
    }, 60);
  };

  const stopHold = () => {
    if (holdTimer.current) {
      window.clearInterval(holdTimer.current);
      holdTimer.current = null;
    }
  };

  useEffect(() => {
    if (progress >= 100) {
      stopHold();
      sound.playCelebration();
      const t = window.setTimeout(onComplete, 550);
      return () => window.clearTimeout(t);
    }
  }, [progress, onComplete]);

  const kmLeft = Math.round((100 - progress) * 10);

  return (
    <div className="game-card">
      <h2 className="game-title">
        {lang === 'hinglish' ? 'Dabake rakho, paas aao 🫂' : 'Hold to pull us closer 🫂'}
      </h2>
      <p className="game-sub">
        {kmLeft > 0
          ? `${fromName} & ${toName}: ${kmLeft} km apart`
          : lang === 'hinglish'
          ? 'Bilkul paas aa gaye! 💖'
          : 'Right next to each other! 💖'}
      </p>

      <div className="distance-track">
        <div
          className="dist-avatar left"
          style={{ transform: `translateX(${progress * 0.72}px)` }}
        >
          <PersonaAvatar persona={persona} mood="love" size={56} />
        </div>
        <div className="dist-line" />
        <div
          className="dist-avatar right"
          style={{ transform: `translateX(-${progress * 0.72}px)` }}
        >
          <PersonaAvatar persona={persona === 'b' ? 'g' : 'b'} mood="happy" size={56} />
        </div>
      </div>

      <button
        type="button"
        className="hold-heart-btn"
        onMouseDown={startHold}
        onMouseUp={stopHold}
        onMouseLeave={stopHold}
        onTouchStart={startHold}
        onTouchEnd={stopHold}
        onClick={() => setProgress((p) => Math.min(100, p + 15))}
      >
        <span>💜</span>
        <small>{progress}%</small>
      </button>

      <p className="tap-hint">
        {lang === 'hinglish' ? '👆 Heart ko dabake rakho (ya tap karo)' : '👆 Press & hold (or tap) the heart'}
      </p>
    </div>
  );
};

/* -------------------------------------------------------------------------- */
/* 3. THANK YOU GAME: Find the Gift & Untie Ribbon                            */
/* -------------------------------------------------------------------------- */
export const ThanksGame: React.FC<GameProps> = ({ fromName, lang, onComplete }) => {
  const [opened, setOpened] = useState<number[]>([]);
  const winningBox = 1; // Middle box has the golden ribbon
  const found = opened.includes(winningBox);

  const boxCompliments = [
    lang === 'hinglish' ? '✨ Tumhari kindness kamaal hai!' : '✨ Your kindness is unmatched!',
    lang === 'hinglish' ? '🌟 Golden Gift Mil Gaya!' : '🌟 Found the Golden Gift!',
    lang === 'hinglish' ? '🌻 Hamesha saath dene ke liye shukriya!' : '🌻 Always grateful for you!',
  ];

  return (
    <div className="game-card">
      <h2 className="game-title">
        {lang === 'hinglish' ? 'Gift dhundho, ribbon kholo 🎁' : 'Find the gift, untie the ribbon 🎁'}
      </h2>
      <p className="game-sub">
        {lang === 'hinglish'
          ? `${fromName} ne inme se ek box mein special note rakha hai`
          : `${fromName} hid your special note inside one of these boxes`}
      </p>

      <div className="gift-row">
        {[0, 1, 2].map((idx) => {
          const isOpen = opened.includes(idx);
          return (
            <button
              key={idx}
              type="button"
              className={`gift-box-btn ${isOpen ? 'opened' : ''} ${isOpen && idx === winningBox ? 'winner' : ''}`}
              onClick={() => {
                if (isOpen) return;
                sound.playFlip();
                setOpened((prev) => [...prev, idx]);
              }}
            >
              <span className="gift-emoji">{isOpen ? (idx === winningBox ? '🌟' : '🌸') : '🎁'}</span>
              <small>{isOpen ? boxCompliments[idx] : `Box #${idx + 1}`}</small>
            </button>
          );
        })}
      </div>

      {found && (
        <button
          type="button"
          className="btn primary full"
          onClick={() => {
            sound.playWaxBreak();
            onComplete();
          }}
        >
          {lang === 'hinglish' ? 'Ribbon Kholo 🎀' : 'Untie Ribbon 🎀'}
        </button>
      )}
    </div>
  );
};

/* -------------------------------------------------------------------------- */
/* 4. BIRTHDAY GAME: Blow Out 3 Candles                                       */
/* -------------------------------------------------------------------------- */
export const BdayGame: React.FC<GameProps> = ({ toName, lang, onComplete }) => {
  const [lit, setLit] = useState([true, true, true]);
  const allOut = lit.every((v) => !v);

  const blowCandle = (idx: number) => {
    if (!lit[idx]) return;
    sound.playFlip();
    setLit((prev) => prev.map((v, i) => (i === idx ? false : v)));
  };

  useEffect(() => {
    if (allOut) {
      sound.playCelebration();
      const t = window.setTimeout(onComplete, 700);
      return () => window.clearTimeout(t);
    }
  }, [allOut, onComplete]);

  return (
    <div className="game-card">
      <h2 className="game-title">
        {lang === 'hinglish' ? `Wish maango, ${toName}! 🎂` : `Make a wish, ${toName}! 🎂`}
      </h2>
      <p className="game-sub">
        {lang === 'hinglish' ? 'Teeno candles pe tap karke bujhao' : 'Tap all 3 candles to blow them out'}
      </p>

      <div className="cake-stage">
        <div className="candles-row">
          {lit.map((isLit, idx) => (
            <button
              key={idx}
              type="button"
              className="candle-btn"
              onClick={() => blowCandle(idx)}
              aria-label={`Candle ${idx + 1}`}
            >
              <span className={`flame ${isLit ? 'lit' : 'out'}`}>{isLit ? '🔥' : '💨'}</span>
              <div className="candle-stick" />
            </button>
          ))}
        </div>
        <div className="cake-base">🍰🎂🍰</div>
      </div>

      <button
        type="button"
        className="btn soft full"
        onClick={() => {
          sound.playCelebration();
          setLit([false, false, false]);
        }}
      >
        {lang === 'hinglish' ? 'Ek saath Phoonk Maaro 💨' : 'Blow All Candles 💨'}
      </button>
    </div>
  );
};

/* -------------------------------------------------------------------------- */
/* 5. LOVE NOTE GAME: Connect 5 Constellation Stars                           */
/* -------------------------------------------------------------------------- */
export const LoveGame: React.FC<GameProps> = ({ lang, onComplete }) => {
  const [stars, setStars] = useState([false, false, false, false, false]);
  const count = stars.filter(Boolean).length;

  const tapStar = (idx: number) => {
    if (stars[idx]) return;
    sound.playFlip();
    setStars((prev) => prev.map((v, i) => (i === idx ? true : v)));
  };

  useEffect(() => {
    if (count === 5) {
      sound.playCelebration();
      const t = window.setTimeout(onComplete, 650);
      return () => window.clearTimeout(t);
    }
  }, [count, onComplete]);

  return (
    <div className="game-card">
      <h2 className="game-title">
        {lang === 'hinglish' ? 'Taare jodo, dil kholo ✨' : 'Light up all 5 stars ✨'}
      </h2>
      <p className="game-sub">{count}/5 {lang === 'hinglish' ? 'taare roshan hue' : 'stars lit'}</p>

      <div className="star-sky">
        {stars.map((isOn, idx) => (
          <button
            key={idx}
            type="button"
            className={`star-node ${isOn ? 'lit' : ''}`}
            onClick={() => tapStar(idx)}
          >
            {isOn ? '🌟' : '☆'}
          </button>
        ))}
      </div>
    </div>
  );
};

/* -------------------------------------------------------------------------- */
/* 6. CHEER UP GAME: Pop Rain Clouds to Reveal Sunshine                       */
/* -------------------------------------------------------------------------- */
export const CheerGame: React.FC<GameProps> = ({ lang, onComplete }) => {
  const [popped, setPopped] = useState([false, false, false, false]);
  const count = popped.filter(Boolean).length;

  useEffect(() => {
    if (count === 4) {
      sound.playCelebration();
      const t = window.setTimeout(onComplete, 650);
      return () => window.clearTimeout(t);
    }
  }, [count, onComplete]);

  return (
    <div className="game-card">
      <h2 className="game-title">
        {lang === 'hinglish' ? 'Clouds hatao, sunshine lao 🌈' : 'Pop the clouds for sunshine 🌈'}
      </h2>
      <p className="game-sub">
        {lang === 'hinglish' ? 'Har baadal pe tap karo' : 'Tap every rain cloud away'}
      </p>

      <div className="cloud-grid">
        {popped.map((isPopped, idx) => (
          <button
            key={idx}
            type="button"
            className={`cloud-btn ${isPopped ? 'popped' : ''}`}
            onClick={() => {
              if (isPopped) return;
              sound.playFlip();
              setPopped((prev) => prev.map((v, i) => (i === idx ? true : v)));
            }}
          >
            {isPopped ? '☀️' : '🌧️'}
          </button>
        ))}
      </div>
    </div>
  );
};
