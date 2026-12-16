import React, { useState } from 'react';
import { Gift, Moon, RotateCcw, Send, Sun, Sunset } from 'lucide-react';
import type { TemplateExperienceProps } from '../types';
import {
  SUPPOSEDTOBEHERE_DEFAULT_DATA,
  SUPPOSEDTOBEHERE_THEMES,
  type SupposedToBeHereData,
} from './manifest';
import './supposedtobehere.css';

type Stage = 'morning' | 'afternoon' | 'evening' | 'night' | 'midnight';

const STAGE_BG: Record<Stage, string> = {
  morning: 'linear-gradient(180deg, #FFFBEB 0%, #FDE68A 55%, #FDBA74 100%)',
  afternoon: 'linear-gradient(180deg, #FFF7ED 0%, #FED7AA 100%)',
  evening: 'linear-gradient(180deg, #FDBA74 0%, #FB7185 55%, #4C1D95 100%)',
  night: 'linear-gradient(180deg, #312E81 0%, #1E1B4B 100%)',
  midnight: 'linear-gradient(180deg, #0F172A 0%, #020617 100%)',
};

export const SupposedToBeHereExperience: React.FC<TemplateExperienceProps> = ({
  data: rawData,
  mode = 'preview',
  onReplay,
}) => {
  const data = {
    ...SUPPOSEDTOBEHERE_DEFAULT_DATA,
    ...(rawData as Partial<SupposedToBeHereData>),
  };

  const themeObj = SUPPOSEDTOBEHERE_THEMES[data.theme] ?? SUPPOSEDTOBEHERE_THEMES.daylight;
  const recipient = data.recipientName || 'Aanya';
  const sender = data.senderName || 'Aarav';
  const drafts =
    Array.isArray(data.unsentDrafts) && data.unsentDrafts.length >= 2
      ? data.unsentDrafts
      : SUPPOSEDTOBEHERE_DEFAULT_DATA.unsentDrafts;
  const wouldHaveTold =
    Array.isArray(data.wouldHaveTold) && data.wouldHaveTold.length > 0
      ? data.wouldHaveTold
      : SUPPOSEDTOBEHERE_DEFAULT_DATA.wouldHaveTold;

  const [stage, setStage] = useState<Stage>('morning');
  const [sentDrafts, setSentDrafts] = useState<number[]>([]);
  const [boxOpened, setBoxOpened] = useState(false);

  const isDark = stage === 'night' || stage === 'midnight';

  const resetAll = () => {
    setStage('morning');
    setSentDrafts([]);
    setBoxOpened(false);
    onReplay?.();
  };

  return (
    <div
      className="sth-root"
      style={{
        background: STAGE_BG[stage],
        color: isDark ? '#F8FAFC' : '#302A2C',
      }}
      data-testid="supposedtobehere-experience"
    >
      <div className={`sth-stage ${mode === 'preview' ? 'is-preview' : ''}`}>
        {stage === 'morning' && (
          <div style={{ maxWidth: 360 }} data-testid="sth-morning-stage">
            <Sun size={36} color="#D97706" style={{ marginBottom: 12 }} />
            <div style={{ fontFamily: 'Cormorant Garamond, Georgia, serif', fontStyle: 'italic', fontSize: 16, opacity: 0.85 }}>
              Today was just another day.
            </div>
            <h1 style={{ fontFamily: 'Cormorant Garamond, Georgia, serif', fontSize: 38, margin: '6px 0 8px', lineHeight: 1.1 }}>
              Except you <span style={{ fontStyle: 'italic', color: themeObj.accent }}>weren&rsquo;t here.</span>
            </h1>
            <p style={{ fontSize: 13.5, opacity: 0.85, margin: '0 0 22px' }}>
              So {sender} decided to show you.
            </p>
            <button
              type="button"
              className="sth-btn"
              style={{ background: themeObj.accent }}
              data-testid="sth-start-btn"
              onClick={() => setStage('afternoon')}
            >
              Start the day →
            </button>
          </div>
        )}

        {stage === 'afternoon' && (
          <div className="sth-card" data-testid="sth-afternoon-stage">
            <div style={{ fontSize: 11.5, fontWeight: 800, color: themeObj.accent, letterSpacing: '0.12em', textTransform: 'uppercase' }}>
              2:14 PM · Unsent Drafts
            </div>
            <h2 style={{ fontFamily: 'Cormorant Garamond, Georgia, serif', fontSize: 28, margin: '4px 0 12px' }}>
              I almost texted you.
            </h2>

            <div style={{ display: 'grid', gap: 10, marginBottom: 16 }}>
              {drafts.map((txt, idx) => {
                const isSent = sentDrafts.includes(idx);
                return (
                  <div
                    key={idx}
                    className={`sth-draft-bubble ${isSent ? 'is-sent' : ''}`}
                    data-testid={`sth-draft-${idx}`}
                  >
                    <div style={{ fontSize: 10.5, fontWeight: 800, opacity: 0.75, marginBottom: 2 }}>
                      {isSent ? 'SENT TO YOU ✓' : 'DRAFT · UNSENT'}
                    </div>
                    {txt}
                  </div>
                );
              })}
            </div>

            {sentDrafts.length < drafts.length ? (
              <button
                type="button"
                className="sth-btn"
                style={{ background: themeObj.accent }}
                data-testid="sth-send-drafts"
                onClick={() => setSentDrafts(drafts.map((_, i) => i))}
              >
                <Send size={14} /> Send it anyway
              </button>
            ) : (
              <button
                type="button"
                className="sth-btn"
                style={{ background: themeObj.accent }}
                data-testid="sth-to-evening"
                onClick={() => setStage('evening')}
              >
                Into the evening →
              </button>
            )}
          </div>
        )}

        {stage === 'evening' && (
          <div className="sth-card" data-testid="sth-evening-stage">
            <Sunset size={26} color="#E11D48" style={{ marginBottom: 4 }} />
            <h2 style={{ fontFamily: 'Cormorant Garamond, Georgia, serif', fontSize: 27, margin: '0 0 12px' }}>
              Things I would have told you
            </h2>
            <div style={{ display: 'grid', gap: 8, marginBottom: 14, textAlign: 'left' }}>
              {wouldHaveTold.map((t, i) => (
                <div key={i} style={{ background: '#FFF1F2', borderRadius: 12, padding: '10px 12px', fontSize: 13.5, color: '#4C0519' }}>
                  &ldquo;{t}&rdquo;
                </div>
              ))}
            </div>
            <div style={{ background: '#F8FAFC', border: '1px solid #E2E8F0', borderRadius: 14, padding: 12, marginBottom: 16 }}>
              <div style={{ fontSize: 11, fontWeight: 800, color: '#64748B', textTransform: 'uppercase', marginBottom: 4 }}>
                If you were here
              </div>
              <div style={{ fontSize: 13.5, color: '#1E293B' }}>{data.ifYouWereHere}</div>
            </div>
            <button
              type="button"
              className="sth-btn"
              style={{ background: '#6D28D9' }}
              data-testid="sth-to-night"
              onClick={() => setStage('night')}
            >
              Imagine this with me →
            </button>
          </div>
        )}

        {stage === 'night' && (
          <div className="sth-card" data-testid="sth-night-stage">
            <Gift size={32} color="#6D28D9" style={{ marginBottom: 6 }} />
            <h2 style={{ fontFamily: 'Cormorant Garamond, Georgia, serif', fontSize: 28, margin: '0 0 8px' }}>
              One last thing.
            </h2>
            {!boxOpened ? (
              <>
                <p style={{ fontSize: 13.5, color: '#64748B', margin: '0 0 16px' }}>
                  {sender} left a keepsake note for you before midnight.
                </p>
                <button
                  type="button"
                  className="sth-btn"
                  style={{ background: '#4F46E5' }}
                  data-testid="sth-open-box"
                  onClick={() => setBoxOpened(true)}
                >
                  Open
                </button>
              </>
            ) : (
              <>
                <p style={{ fontSize: 14, lineHeight: 1.65, color: '#334155', textAlign: 'left', whiteSpace: 'pre-wrap', background: '#EEF2FF', padding: 14, borderRadius: 14, margin: '0 0 16px' }}>
                  {data.keepsakeNote}
                </p>
                <button
                  type="button"
                  className="sth-btn"
                  style={{ background: '#312E81' }}
                  data-testid="sth-to-midnight"
                  onClick={() => setStage('midnight')}
                >
                  Goodnight →
                </button>
              </>
            )}
          </div>
        )}

        {stage === 'midnight' && (
          <div style={{ maxWidth: 360 }} data-testid="sth-midnight-stage">
            <Moon size={36} color="#FDE68A" style={{ marginBottom: 12 }} />
            <h2 style={{ fontFamily: 'Cormorant Garamond, Georgia, serif', fontSize: 34, margin: '0 0 8px' }}>
              Goodnight, {recipient}.
            </h2>
            <p style={{ fontSize: 14, opacity: 0.85, margin: '0 0 20px', lineHeight: 1.6 }}>
              {data.goodnightLine}
            </p>
            <button
              type="button"
              className="sth-btn is-ghost"
              data-testid="sth-replay"
              onClick={resetAll}
            >
              <RotateCcw size={14} /> Live the day again ↺
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
