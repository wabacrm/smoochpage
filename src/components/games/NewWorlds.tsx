import React, { useEffect, useState } from 'react';
import type { LanguageMode, MemoryItem, SenderPersona } from '../../types/card';
import { PersonaAvatar } from '../Illustrations';
import { sound } from '../../utils/sound';

interface WorldProps {
  toName: string;
  fromName: string;
  persona: SenderPersona;
  lang: LanguageMode;
  memories?: MemoryItem[];
  photoDataUrl?: string;
  onComplete: () => void;
}

/* -------------------------------------------------------------------------- */
/* 7. LOVE OS: Catch Hearts -> Retro Mini Desktop                             */
/* -------------------------------------------------------------------------- */
export const LoveOSGame: React.FC<WorldProps> = ({ toName, fromName, persona, lang, onComplete }) => {
  const [hearts, setHearts] = useState([false, false, false]);
  const [openedFiles, setOpenedFiles] = useState<string[]>([]);
  const unlocked = hearts.every(Boolean);

  const files = [
    { id: 'fav', icon: '📁', name: 'Why_U.txt', preview: `${toName} = My favorite human 💖` },
    { id: 'vibe', icon: '🌟', name: 'Our_Story.txt', preview: `${fromName} & ${toName} — Best Duo ✨` },
    { id: 'secret', icon: '💌', name: 'Secret_Note.doc', preview: 'Ready to read the real letter!' },
  ];

  if (!unlocked) {
    return (
      <div className="game-card os-window">
        <div className="os-titlebar">
          <span>💾 LoveOS_Boot.exe</span>
          <span>● ● ●</span>
        </div>
        <h2 className="game-title">
          {lang === 'hinglish' ? '3 Hearts Catch Karo 💖' : 'Catch 3 Hearts to Boot Love OS 💖'}
        </h2>
        <p className="game-sub">
          {hearts.filter(Boolean).length}/3 {lang === 'hinglish' ? 'hearts mile' : 'hearts collected'}
        </p>
        <div className="os-hearts-row">
          {hearts.map((caught, idx) => (
            <button
              key={idx}
              type="button"
              className={`os-heart-btn ${caught ? 'caught' : ''}`}
              onClick={() => {
                if (caught) return;
                sound.playFlip();
                setHearts((p) => p.map((v, i) => (i === idx ? true : v)));
              }}
            >
              {caught ? '💾' : '💖'}
            </button>
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="game-card os-window">
      <div className="os-titlebar">
        <span>🖥️ Love OS Desktop — {toName}</span>
        <span>100% 💖</span>
      </div>
      <PersonaAvatar persona={persona} mood="love" size={50} />
      <p className="game-sub">
        {lang === 'hinglish' ? 'Saare 3 files open karo:' : 'Tap all 3 desktop files to open:'}
      </p>
      <div className="os-desktop-grid">
        {files.map((f) => {
          const isOpen = openedFiles.includes(f.id);
          return (
            <button
              key={f.id}
              type="button"
              className={`os-file-btn ${isOpen ? 'opened' : ''}`}
              onClick={() => {
                sound.playFlip();
                if (!isOpen) setOpenedFiles((p) => [...p, f.id]);
              }}
            >
              <span className="os-file-ico">{f.icon}</span>
              <strong>{f.name}</strong>
              {isOpen && <small>{f.preview}</small>}
            </button>
          );
        })}
      </div>
      {openedFiles.length === files.length && (
        <button
          type="button"
          className="btn primary full"
          onClick={() => {
            sound.playCelebration();
            onComplete();
          }}
        >
          {lang === 'hinglish' ? 'Secret Letter Kholo 💌' : 'Open Secret Letter 💌'}
        </button>
      )}
    </div>
  );
};

/* -------------------------------------------------------------------------- */
/* 8. BEST FRIEND BOX: Certified Iconic + Inside Jokes                        */
/* -------------------------------------------------------------------------- */
export const BestieBoxGame: React.FC<WorldProps> = ({ toName, fromName, persona, lang, onComplete }) => {
  const [stepIdx, setStepIdx] = useState(0);
  const [checked, setChecked] = useState<number[]>([]);
  const bucketItems = [
    lang === 'hinglish' ? '☕ Late-night chai & endless gossip' : '☕ Late-night chai & endless gossip',
    lang === 'hinglish' ? '📸 4-shot Photo Booth madness' : '📸 4-shot Photo Booth madness',
    lang === 'hinglish' ? '✈️ Spontaneous road trip saath mein' : '✈️ Spontaneous road trip together',
  ];

  return (
    <div className="game-card">
      <PersonaAvatar persona={persona} mood="happy" size={76} />
      {stepIdx === 0 ? (
        <>
          <div className="cert-stamp">CERTIFIED ICONIC 🏆</div>
          <h2 className="game-title">
            {`${toName}, Bestie Award! 👯`}
          </h2>
          <p className="game-sub">
            {lang === 'hinglish'
              ? `${fromName} ki taraf se officially sabse best insaan.`
              : `Officially certified iconic by ${fromName}.`}
          </p>
          <button
            type="button"
            className="btn primary full"
            onClick={() => {
              sound.playFlip();
              setStepIdx(1);
            }}
          >
            {lang === 'hinglish' ? 'Bucket List Dekho 🔥' : 'Open Bestie Bucket List 🔥'}
          </button>
        </>
      ) : (
        <>
          <h2 className="game-title">
            {lang === 'hinglish' ? 'Humari Bucket List ✨' : 'Our Bestie Bucket List ✨'}
          </h2>
          <div className="choice-stack">
            {bucketItems.map((label, idx) => {
              const isChecked = checked.includes(idx);
              return (
                <button
                  key={idx}
                  type="button"
                  aria-pressed={isChecked}
                  className="choice-btn"
                  style={{
                    opacity: isChecked ? 0.92 : 1,
                    borderColor: isChecked ? '#15803D' : undefined,
                  }}
                  onClick={() => {
                    sound.playFlip();
                    setChecked((prev) =>
                      prev.includes(idx) ? prev.filter((i) => i !== idx) : [...prev, idx]
                    );
                  }}
                >
                  {isChecked ? '✓ ' : ''}{label}
                </button>
              );
            })}
          </div>
          <button
            type="button"
            className="btn primary full"
            onClick={() => {
              sound.playCelebration();
              onComplete();
            }}
          >
            {lang === 'hinglish' ? 'Real Note Padho 💌' : 'Read the Real Note 💌'}
          </button>
        </>
      )}
    </div>
  );
};

/* -------------------------------------------------------------------------- */
/* 9. MEMORY BOOK: Flip-Page Digital Scrapbook (renders uploaded photos!)     */
/* -------------------------------------------------------------------------- */
export const MemoryBookGame: React.FC<WorldProps> = ({
  toName,
  fromName,
  lang,
  memories,
  photoDataUrl,
  onComplete,
}) => {
  const [page, setPage] = useState(0);
  const photoPages =
    memories && memories.length > 0
      ? memories.map((m, idx) => ({
          title: lang === 'hinglish' ? `Memory #${idx + 1}` : `Memory #${idx + 1}`,
          text: m.caption || (lang === 'hinglish' ? 'Ek khaas yaad ✨' : 'A favorite moment ✨'),
          img: m.img,
          emoji: '📸',
        }))
      : photoDataUrl
        ? [
            {
              title: `${fromName} & ${toName}`,
              text: lang === 'hinglish' ? 'Humari pyari yaad 📸' : 'One of our favorite memories 📸',
              img: photoDataUrl,
              emoji: '📸',
            },
          ]
        : [];

  const pages: { title: string; text: string; emoji: string; img?: string }[] = [
    ...photoPages,
    {
      title: lang === 'hinglish' ? `Chapter 1: ${fromName} & ${toName}` : `Chapter 1: ${fromName} & ${toName}`,
      text: lang === 'hinglish' ? 'Jahan se humari pyari kahani shuru hui ✨' : 'Where our favorite story began ✨',
      emoji: '📖',
    },
    {
      title: lang === 'hinglish' ? 'Chapter 2: Chhoti Khushiyan' : 'Chapter 2: Little Moments',
      text: lang === 'hinglish' ? 'Har hasi, har call, aur har random selfie 📸' : 'Every laugh, call, and random selfie 📸',
      emoji: '🌸',
    },
    {
      title: lang === 'hinglish' ? 'Chapter 3: Aage Ka Safar' : 'Chapter 3: Next Chapters',
      text: lang === 'hinglish' ? 'Abhi toh aur bahut saare pages likhne hain 🤍' : 'So many more pages left to write together 🤍',
      emoji: '💖',
    },
  ];

  const curr = pages[page];

  return (
    <div className="game-card membook-card">
      <div className="membook-page-num">
        {lang === 'hinglish' ? 'Page' : 'Page'} {page + 1} / {pages.length}
      </div>
      {curr.img ? (
        <div className="polaroid-frame" style={{ margin: '10px auto 12px', maxWidth: 240 }}>
          <img src={curr.img} alt={curr.text} className="polaroid-img" />
        </div>
      ) : (
        <div style={{ fontSize: 44 }}>{curr.emoji}</div>
      )}
      <h2 className="game-title">{curr.title}</h2>
      <p className="game-sub">{curr.text}</p>
      <div style={{ display: 'flex', gap: 8 }}>
        {page > 0 && (
          <button
            type="button"
            className="btn soft"
            onClick={() => {
              sound.playFlip();
              setPage((p) => Math.max(0, p - 1));
            }}
          >
            ←
          </button>
        )}
        <button
          type="button"
          className="btn primary full"
          onClick={() => {
            sound.playFlip();
            if (page < pages.length - 1) {
              setPage((p) => p + 1);
            } else {
              onComplete();
            }
          }}
        >
          {page < pages.length - 1
            ? lang === 'hinglish'
              ? 'Agla Page Palto →'
              : 'Flip Next Page →'
            : lang === 'hinglish'
            ? 'Aakhri Khat Kholo 💌'
            : 'Open Final Letter 💌'}
        </button>
      </div>
    </div>
  );
};

/* -------------------------------------------------------------------------- */
/* 10. DIWALI & FESTIVE: Light 5 Diyas -> Fireworks                           */
/* -------------------------------------------------------------------------- */
export const DiwaliGame: React.FC<WorldProps> = ({ lang, onComplete }) => {
  const [lit, setLit] = useState([false, false, false, false, false]);
  const allLit = lit.every(Boolean);

  useEffect(() => {
    if (allLit) {
      sound.playCelebration();
      const t = window.setTimeout(onComplete, 900);
      return () => window.clearTimeout(t);
    }
  }, [allLit, onComplete]);

  return (
    <div className="game-card diwali-night-card">
      <h2 className="game-title" style={{ color: '#FFF3BF' }}>
        {allLit
          ? '🎆 Shubh Diwali! ✨'
          : lang === 'hinglish'
          ? 'Saare 5 Diyas Jalao 🪔'
          : 'Light All 5 Diyas 🪔'}
      </h2>
      <p className="game-sub" style={{ color: '#FFD8A8' }}>
        {lit.filter(Boolean).length}/5 {lang === 'hinglish' ? 'diyas roshan' : 'diyas lit'}
      </p>

      <div className="diya-row">
        {lit.map((isLit, idx) => (
          <button
            key={idx}
            type="button"
            aria-pressed={isLit}
            aria-label={`Diya ${idx + 1} ${isLit ? 'lit' : 'unlit'}`}
            className={`diya-btn ${isLit ? 'lit' : ''}`}
            onClick={() => {
              if (isLit) return;
              sound.playFlip();
              setLit((p) => p.map((v, i) => (i === idx ? true : v)));
            }}
          >
            <span>{isLit ? '🔥' : '✨'}</span>
            <div>🪔</div>
          </button>
        ))}
      </div>
      {allLit && <div className="fireworks-banner">🎆 🎇 ✨ 🎇 🎆</div>}
    </div>
  );
};

/* -------------------------------------------------------------------------- */
/* 11. CANDLELIGHT DINNER: Light Candles, Cake & Slow Dance                   */
/* -------------------------------------------------------------------------- */
export const DinnerGame: React.FC<WorldProps> = ({ toName, lang, onComplete }) => {
  const [stage, setStage] = useState<'candles' | 'dance'>('candles');

  return (
    <div className="game-card dinner-card">
      {stage === 'candles' ? (
        <>
          <div style={{ fontSize: 42 }}>🕯️ 🌹 🥂</div>
          <h2 className="game-title">
            {lang === 'hinglish' ? `${toName} ke liye Table Sajayi Hai` : `Table for Two, ${toName}`}
          </h2>
          <p className="game-sub">
            {lang === 'hinglish'
              ? 'Candles jalao aur dessert serve karo ✨'
              : 'Light the candles & serve the heart cake ✨'}
          </p>
          <button
            type="button"
            className="btn primary full"
            onClick={() => {
              sound.playWaxBreak();
              setStage('dance');
            }}
          >
            {lang === 'hinglish' ? 'Candles Jalao 🕯️' : 'Light the Candles 🕯️'}
          </button>
        </>
      ) : (
        <>
          <div className="slow-dance-emoji">💃 🕺</div>
          <h2 className="game-title">
            {lang === 'hinglish' ? 'Ek Slow Dance? 💖' : 'May I Have This Slow Dance? 💖'}
          </h2>
          <p className="game-sub">
            {lang === 'hinglish' ? 'Ab tumhara special note khulega…' : 'Unlocking your dinner note…'}
          </p>
          <button
            type="button"
            className="btn primary full"
            onClick={() => {
              sound.playCelebration();
              onComplete();
            }}
          >
            {lang === 'hinglish' ? 'Note Padho 💌' : 'Read Dinner Note 💌'}
          </button>
        </>
      )}
    </div>
  );
};
