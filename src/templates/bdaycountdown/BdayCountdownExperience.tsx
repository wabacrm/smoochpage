import React, { useState } from 'react';
import { Cake, Flame, Gift, Mail, RotateCcw, Sparkles } from 'lucide-react';
import type { TemplateExperienceProps } from '../types';
import {
  BDAYCOUNTDOWN_DEFAULT_DATA,
  BDAYCOUNTDOWN_THEMES,
  type BdayCountdownData,
} from './manifest';
import './bdaycountdown.css';

type Stage = 'cover' | 'calendar' | 'finale';

const REVEAL_BADGE: Record<string, string> = {
  gift: '🎁',
  envelope: '💌',
  scratch: '✨',
  balloon: '🎈',
  polaroid: '📸',
};

export const BdayCountdownExperience: React.FC<TemplateExperienceProps> = ({
  data: rawData,
  mode = 'preview',
  onReplay,
}) => {
  const data = {
    ...BDAYCOUNTDOWN_DEFAULT_DATA,
    ...(rawData as Partial<BdayCountdownData>),
  };

  const themeObj = BDAYCOUNTDOWN_THEMES[data.theme] ?? BDAYCOUNTDOWN_THEMES.blush;
  const recipient = data.recipientName || 'Riya';
  const sender = data.senderName || 'Aarav';
  const days =
    Array.isArray(data.days) && data.days.length >= 3
      ? data.days
      : BDAYCOUNTDOWN_DEFAULT_DATA.days;

  const [stage, setStage] = useState<Stage>('cover');
  const [openedDays, setOpenedDays] = useState<number[]>([]);
  const [activeDay, setActiveDay] = useState<number | null>(null);
  const [candlesLit, setCandlesLit] = useState<boolean[]>([true, true, true]);
  const [wishMade, setWishMade] = useState(false);

  const openDay = (dayNum: number) => {
    setOpenedDays((prev) => (prev.includes(dayNum) ? prev : [...prev, dayNum]));
    setActiveDay(dayNum);
  };

  const selectedDayObj = days.find((d) => d.day === activeDay) ?? null;

  const resetAll = () => {
    setStage('cover');
    setOpenedDays([]);
    setActiveDay(null);
    setCandlesLit([true, true, true]);
    setWishMade(false);
    onReplay?.();
  };

  return (
    <div
      className="bc-root"
      style={{
        backgroundColor: themeObj.bg,
        color: themeObj.isDark ? '#F8FAFC' : '#302A2C',
      }}
      data-testid="bdaycountdown-experience"
    >
      <div className={`bc-stage ${mode === 'preview' ? 'is-preview' : ''}`}>
        {stage === 'cover' && (
          <div style={{ textAlign: 'center', maxWidth: 360 }} data-testid="bc-cover-stage">
            <div
              style={{
                width: 96,
                height: 96,
                borderRadius: 24,
                background: 'linear-gradient(135deg, #FB7185 0%, #F59E0B 100%)',
                margin: '0 auto 18px',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                boxShadow: '0 18px 36px rgba(244, 63, 94, 0.25)',
                color: '#fff',
              }}
            >
              <Gift size={44} />
            </div>

            <h1 style={{ fontFamily: 'Cormorant Garamond, Georgia, serif', fontSize: 32, margin: '0 0 8px' }}>
              {recipient}&rsquo;s Birthday Countdown
            </h1>
            <p style={{ fontSize: 14.5, lineHeight: 1.55, opacity: 0.85, margin: '0 0 20px' }}>
              {data.introLine || BDAYCOUNTDOWN_DEFAULT_DATA.introLine}
            </p>
            <button
              type="button"
              className="bc-btn"
              data-testid="bc-open-cover"
              onClick={() => setStage('calendar')}
            >
              Tap to open 🎁
            </button>
          </div>
        )}

        {stage === 'calendar' && (
          <div className="bc-card" data-testid="bc-calendar-stage">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
              <div>
                <div style={{ fontSize: 11, fontWeight: 800, textTransform: 'uppercase', letterSpacing: '0.1em', color: '#E11D48' }}>
                  {data.birthdayDate ? `Countdown to ${data.birthdayDate}` : '7-Day Birthday Calendar'}
                </div>
                <h2 style={{ fontFamily: 'Cormorant Garamond, Georgia, serif', fontSize: 25, margin: 0 }}>
                  {recipient}&rsquo;s Daily Surprises
                </h2>
              </div>
              <span style={{ fontSize: 12, fontWeight: 800, color: '#E11D48', background: '#FFF1F2', padding: '5px 10px', borderRadius: 999 }}>
                {openedDays.length}/{days.length}
              </span>
            </div>

            <div className="bc-day-grid">
              {days.map((item) => {
                const isOpened = openedDays.includes(item.day);
                return (
                  <button
                    key={item.day}
                    type="button"
                    data-testid={`bc-day-${item.day}`}
                    className={`bc-day-tile ${isOpened ? 'is-opened' : ''}`}
                    onClick={() => openDay(item.day)}
                  >
                    <span style={{ fontSize: 20 }}>{REVEAL_BADGE[item.revealType] ?? '🎁'}</span>
                    <span style={{ fontWeight: 800, fontSize: 13 }}>Day {item.day}</span>
                    <span style={{ fontSize: 11, color: '#E11D48', fontWeight: 700 }}>
                      {isOpened ? 'Opened ✓' : 'New surprise!'}
                    </span>
                  </button>
                );
              })}

              <button
                type="button"
                data-testid="bc-to-finale"
                className="bc-day-tile bc-finale-tile"
                onClick={() => setStage('finale')}
              >
                <span style={{ fontSize: 22 }}>🎂</span>
                <span style={{ fontWeight: 800, fontSize: 13.5 }}>Grand Birthday Finale</span>
                <span style={{ fontSize: 11.5, color: '#9F1239', fontWeight: 700 }}>
                  Cake &amp; Candles →
                </span>
              </button>
            </div>

            {selectedDayObj && (
              <div
                data-testid="bc-day-modal"
                style={{
                  background: '#FFF8F6',
                  border: '1px solid #FECDD3',
                  borderRadius: 16,
                  padding: 14,
                  marginTop: 8,
                }}
              >
                <div style={{ fontSize: 12, fontWeight: 800, color: '#E11D48', marginBottom: 4 }}>
                  {selectedDayObj.title}
                </div>
                <p style={{ fontSize: 14, lineHeight: 1.55, margin: 0, color: '#302A2C' }}>
                  {selectedDayObj.message}
                </p>
              </div>
            )}
          </div>
        )}

        {stage === 'finale' && (
          <div className="bc-card" style={{ textAlign: 'center' }} data-testid="bc-finale-stage">
            <div style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: 11.5, fontWeight: 800, color: '#E11D48', textTransform: 'uppercase', letterSpacing: '0.1em' }}>
              <Cake size={15} /> Grand Finale
            </div>
            <h2 style={{ fontFamily: 'Cormorant Garamond, Georgia, serif', fontSize: 30, margin: '6px 0 8px' }}>
              {data.finaleTitle || `Happy Birthday, ${recipient}!`}
            </h2>

            <div style={{ display: 'flex', justifyContent: 'center', gap: 18, margin: '14px 0 6px' }}>
              {candlesLit.map((lit, idx) => (
                <button
                  key={idx}
                  type="button"
                  onClick={() =>
                    setCandlesLit((prev) => {
                      const next = [...prev];
                      next[idx] = !next[idx];
                      return next;
                    })
                  }
                  aria-label={`Candle ${idx + 1}`}
                  style={{ background: 'transparent', border: 'none', cursor: 'pointer', display: 'flex', flexDirection: 'column', alignItems: 'center' }}
                >
                  <Flame size={22} color={lit ? '#F59E0B' : '#CBD5E1'} fill={lit ? '#FBBF24' : 'none'} />
                  <span style={{ width: 10, height: 26, background: '#FDA4AF', borderRadius: 4 }} />
                </button>
              ))}
            </div>

            <div
              style={{
                width: 200,
                height: 68,
                margin: '0 auto 14px',
                borderRadius: '16px 16px 10px 10px',
                background: 'linear-gradient(135deg, #FB7185 0%, #E11D48 100%)',
                color: '#fff',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                fontWeight: 800,
                fontSize: 14.5,
              }}
            >
              Make a wish, {recipient}!
            </div>

            {!wishMade && (
              <div style={{ marginBottom: 14 }}>
                <button
                  type="button"
                  className="bc-btn"
                  data-testid="bc-blow-candles"
                  onClick={() => {
                    setCandlesLit([false, false, false]);
                    setWishMade(true);
                  }}
                >
                  <Sparkles size={15} /> Blow out candles
                </button>
              </div>
            )}

            <div style={{ background: '#FFF8F6', borderRadius: 14, padding: 14, textAlign: 'left', marginBottom: 16 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 12.5, fontWeight: 800, color: '#9F1239', marginBottom: 6 }}>
                <Mail size={14} /> From {sender}
              </div>
              <p style={{ fontSize: 14, lineHeight: 1.6, color: '#334155', margin: 0, whiteSpace: 'pre-wrap' }}>
                {data.finaleLetter || BDAYCOUNTDOWN_DEFAULT_DATA.finaleLetter}
              </p>
            </div>

            <div style={{ display: 'flex', gap: 8, justifyContent: 'center', flexWrap: 'wrap' }}>
              <button type="button" className="bc-btn is-ghost" onClick={() => setStage('calendar')}>
                ← Back to calendar
              </button>
              <button type="button" className="bc-btn is-ghost" data-testid="bc-replay" onClick={resetAll}>
                <RotateCcw size={14} /> Replay
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
