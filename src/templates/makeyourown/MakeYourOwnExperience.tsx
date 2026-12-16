import React, { useState } from 'react';
import { ArrowLeft, ArrowRight, RotateCcw, Sparkles } from 'lucide-react';
import type { TemplateExperienceProps } from '../types';
import {
  MAKEYOUROWN_DEFAULT_DATA,
  MAKEYOUROWN_THEMES,
  type MakeYourOwnData,
} from './manifest';
import './makeyourown.css';

export const MakeYourOwnExperience: React.FC<TemplateExperienceProps> = ({
  data: rawData,
  mode = 'preview',
  onReplay,
}) => {
  const data = {
    ...MAKEYOUROWN_DEFAULT_DATA,
    ...(rawData as Partial<MakeYourOwnData>),
  };

  const themeObj = MAKEYOUROWN_THEMES[data.theme] ?? MAKEYOUROWN_THEMES.cream;
  const recipient = data.recipientName || 'Aanya';
  const sender = data.senderName || 'Kabir';
  const pages =
    Array.isArray(data.pages) && data.pages.length >= 2
      ? data.pages
      : MAKEYOUROWN_DEFAULT_DATA.pages;

  const [opened, setOpened] = useState(false);
  const [pageIdx, setPageIdx] = useState(0);
  const [scratchedIds, setScratchedIds] = useState<string[]>([]);
  const [answeredYes, setAnsweredYes] = useState(false);
  const [noNudge, setNoNudge] = useState(false);

  const current = pages[pageIdx] ?? pages[0];

  const resetAll = () => {
    setOpened(false);
    setPageIdx(0);
    setScratchedIds([]);
    setAnsweredYes(false);
    setNoNudge(false);
    onReplay?.();
  };

  return (
    <div
      className="myo-root"
      style={{
        backgroundColor: themeObj.bg,
        color: themeObj.isDark ? '#F8FAFC' : '#302A2C',
      }}
      data-testid="makeyourown-experience"
    >
      <div className={`myo-stage ${mode === 'preview' ? 'is-preview' : ''}`}>
        {!opened ? (
          <div data-testid="myo-cover">
            <div style={{ fontFamily: 'Cormorant Garamond, Georgia, serif', fontStyle: 'italic', fontSize: 34, color: themeObj.accent, marginBottom: 10 }}>
              For {recipient}
            </div>
            <button
              type="button"
              className="myo-envelope-btn"
              data-testid="myo-open-btn"
              onClick={() => setOpened(true)}
              aria-label="Tap to open custom envelope"
            >
              <svg width="200" height="132" viewBox="0 0 200 132" aria-hidden="true">
                <rect x="6" y="6" width="188" height="120" rx="10" fill="#FFFDF8" stroke="#302A2C" strokeWidth="3" />
                <polygon points="8,8 100,76 192,8" fill="#F9D5DF" stroke="#302A2C" strokeWidth="3" strokeLinejoin="round" />
                <circle cx="100" cy="76" r="16" fill="#BE5A6A" stroke="#302A2C" strokeWidth="2.5" />
                <text x="100" y="81" textAnchor="middle" fontSize="13" fill="#fff">♥</text>
              </svg>
            </button>
            <p style={{ fontSize: 14, margin: '14px 0 4px', opacity: 0.9 }}>
              {data.coverPrompt || MAKEYOUROWN_DEFAULT_DATA.coverPrompt}
            </p>
            <div style={{ fontFamily: 'Cormorant Garamond, Georgia, serif', fontStyle: 'italic', fontSize: 16, marginBottom: 8 }}>
              from {sender} ♡
            </div>
            <div style={{ fontSize: 11, fontWeight: 800, letterSpacing: '0.18em', opacity: 0.65 }}>
              TAP TO OPEN
            </div>
          </div>
        ) : (
          <div className="myo-card" data-testid="myo-page-card">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: 11.5, fontWeight: 800, color: themeObj.accent, marginBottom: 10 }}>
              <span>{current.sticker} {pageIdx + 1} / {pages.length}</span>
              <button type="button" onClick={resetAll} data-testid="myo-replay" style={{ background: 'transparent', border: 'none', color: '#64748B', cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: 4, fontSize: 11.5, fontWeight: 700 }}>
                <RotateCcw size={12} /> Cover
              </button>
            </div>

            {current.photoUrl && (
              <div style={{ width: '100%', aspectRatio: '16 / 10', borderRadius: 14, overflow: 'hidden', marginBottom: 12 }}>
                <img src={current.photoUrl} alt={current.title} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
              </div>
            )}

            <h2 style={{ fontFamily: 'Cormorant Garamond, Georgia, serif', fontSize: 27, margin: '0 0 10px' }}>
              {current.title}
            </h2>

            {current.kind === 'note' && (
              <p style={{ fontSize: 14.5, lineHeight: 1.65, color: '#334155', margin: '0 0 16px', whiteSpace: 'pre-wrap' }}>
                {current.body}
              </p>
            )}

            {current.kind === 'scratch' && (
              <button
                type="button"
                data-testid={`myo-scratch-${current.id}`}
                className={`myo-scratch-box ${scratchedIds.includes(current.id) ? 'is-revealed' : ''}`}
                onClick={() => setScratchedIds((p) => (p.includes(current.id) ? p : [...p, current.id]))}
              >
                {scratchedIds.includes(current.id) ? current.body : '✨ Tap to scratch & reveal'}
              </button>
            )}

            {current.kind === 'question' && (
              <div style={{ marginBottom: 16 }}>
                <p style={{ fontSize: 14.5, color: '#334155', margin: '0 0 12px' }}>{current.body}</p>
                {answeredYes ? (
                  <div data-testid="myo-yes-result" style={{ background: '#FFF1F2', color: '#BE123C', padding: 12, borderRadius: 12, fontWeight: 800, fontSize: 14 }}>
                    <Sparkles size={15} /> Yay! Made {sender}&rsquo;s whole day! 💖
                  </div>
                ) : (
                  <>
                    {noNudge && <div style={{ fontSize: 12.5, color: '#BE123C', fontWeight: 700, marginBottom: 8 }}>Not allowed! Try YES ♡</div>}
                    <div style={{ display: 'flex', gap: 10, justifyContent: 'center' }}>
                      <button type="button" className="myo-btn" style={{ background: themeObj.accent }} data-testid="myo-yes-btn" onClick={() => setAnsweredYes(true)}>
                        YES ♡
                      </button>
                      <button type="button" className="myo-btn is-ghost" onClick={() => setNoNudge(true)}>
                        No
                      </button>
                    </div>
                  </>
                )}
              </div>
            )}

            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: 8 }}>
              <button
                type="button"
                className="myo-btn is-ghost"
                data-testid="myo-prev"
                disabled={pageIdx === 0}
                onClick={() => setPageIdx((i) => Math.max(0, i - 1))}
              >
                <ArrowLeft size={15} />
              </button>
              <button
                type="button"
                className="myo-btn"
                style={{ background: themeObj.accent }}
                data-testid="myo-next"
                disabled={pageIdx >= pages.length - 1}
                onClick={() => setPageIdx((i) => Math.min(pages.length - 1, i + 1))}
              >
                <ArrowRight size={15} />
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
