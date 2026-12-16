import React, { useState } from 'react';
import { FolderHeart, Gift, Lock, Mail, Music, Pause, Play, RotateCcw, Unlock } from 'lucide-react';
import type { TemplateExperienceProps } from '../types';
import {
  LITTLEWORLD_DEFAULT_DATA,
  LITTLEWORLD_THEMES,
  type LittleWorldData,
} from './manifest';
import './littleworld.css';

type AppId = 'memories' | 'letter' | 'song' | 'gift' | 'secret';

export const LittleWorldExperience: React.FC<TemplateExperienceProps> = ({
  data: rawData,
  mode = 'preview',
  onReplay,
}) => {
  const data = {
    ...LITTLEWORLD_DEFAULT_DATA,
    ...(rawData as Partial<LittleWorldData>),
  };

  const themeObj = LITTLEWORLD_THEMES[data.theme] ?? LITTLEWORLD_THEMES.original;
  const recipient = data.recipientName || 'Meera';
  const sender = data.senderName || 'Aarav';
  const memories =
    Array.isArray(data.memories) && data.memories.length > 0
      ? data.memories
      : LITTLEWORLD_DEFAULT_DATA.memories;

  const [entered, setEntered] = useState(false);
  const [noNudge, setNoNudge] = useState(false);
  const [activeApp, setActiveApp] = useState<AppId>('memories');
  const [playing, setPlaying] = useState(false);
  const [giftOpened, setGiftOpened] = useState(false);
  const [secretUnlocked, setSecretUnlocked] = useState(false);

  const resetAll = () => {
    setEntered(false);
    setNoNudge(false);
    setActiveApp('memories');
    setPlaying(false);
    setGiftOpened(false);
    setSecretUnlocked(false);
    onReplay?.();
  };

  return (
    <div
      className="lw-root"
      style={{ background: themeObj.bg }}
      data-testid="littleworld-experience"
    >
      <div className={`lw-stage ${mode === 'preview' ? 'is-preview' : ''}`}>
        {!entered ? (
          <div className="lw-window" style={{ maxWidth: 380, textAlign: 'center' }} data-testid="lw-gate">
            <div className="lw-titlebar">
              <div className="lw-dots">
                <span className="lw-dot" style={{ background: '#9F1239' }} />
                <span className="lw-dot" style={{ background: '#FBBF24' }} />
                <span className="lw-dot" style={{ background: '#FDA4AF' }} />
              </div>
              <span style={{ color: '#64748B', fontSize: 11.5 }}>
                ♡ {data.tagline || LITTLEWORLD_DEFAULT_DATA.tagline}
              </span>
              <span />
            </div>

            <div style={{ padding: '26px 20px 28px' }}>
              <div style={{ fontSize: 46, marginBottom: 8 }} aria-hidden="true">
                💑✨
              </div>
              <div style={{ fontFamily: 'Cormorant Garamond, Georgia, serif', fontStyle: 'italic', fontSize: 15, color: '#64748B' }}>
                hey... I made something for you ♡
              </div>
              <h1 style={{ fontFamily: 'Cormorant Garamond, Georgia, serif', fontSize: 30, margin: '6px 0 18px', color: themeObj.accent }}>
                do you wanna see it?
              </h1>
              {noNudge && (
                <div style={{ fontSize: 12.5, fontWeight: 700, color: '#BE123C', marginBottom: 12 }}>
                  Nice try! You know you want to click YES ♡
                </div>
              )}
              <div style={{ display: 'flex', gap: 10, justifyContent: 'center' }}>
                <button
                  type="button"
                  className="lw-btn"
                  style={{ background: themeObj.accent }}
                  data-testid="lw-yes-btn"
                  onClick={() => setEntered(true)}
                >
                  YES ♡
                </button>
                <button
                  type="button"
                  className="lw-btn is-ghost"
                  onClick={() => setNoNudge(true)}
                >
                  NO
                </button>
              </div>
            </div>
          </div>
        ) : (
          <div style={{ width: '100%' }} data-testid="lw-desktop">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
              <div style={{ fontFamily: 'Cormorant Garamond, Georgia, serif', fontSize: 22, fontWeight: 700, color: themeObj.accent }}>
                {sender} ♡ {recipient}
              </div>
              <button type="button" className="lw-btn is-ghost" style={{ padding: '6px 12px', fontSize: 12 }} data-testid="lw-replay" onClick={resetAll}>
                <RotateCcw size={13} /> Lock
              </button>
            </div>

            <div className="lw-icon-grid">
              <button type="button" data-testid="lw-app-memories" className={`lw-app-icon ${activeApp === 'memories' ? 'is-active' : ''}`} onClick={() => setActiveApp('memories')}>
                <FolderHeart size={22} color={themeObj.accent} />
                <span>our-memories</span>
              </button>
              <button type="button" data-testid="lw-app-letter" className={`lw-app-icon ${activeApp === 'letter' ? 'is-active' : ''}`} onClick={() => setActiveApp('letter')}>
                <Mail size={22} color={themeObj.accent} />
                <span>a-little-letter</span>
              </button>
              <button type="button" data-testid="lw-app-song" className={`lw-app-icon ${activeApp === 'song' ? 'is-active' : ''}`} onClick={() => setActiveApp('song')}>
                <Music size={22} color={themeObj.accent} />
                <span>our-song</span>
              </button>
              <button type="button" data-testid="lw-app-gift" className={`lw-app-icon ${activeApp === 'gift' ? 'is-active' : ''}`} onClick={() => setActiveApp('gift')}>
                <Gift size={22} color={themeObj.accent} />
                <span>one-more-thing</span>
              </button>
              <button type="button" data-testid="lw-app-secret" className={`lw-app-icon ${activeApp === 'secret' ? 'is-active' : ''}`} onClick={() => setActiveApp('secret')}>
                <Lock size={22} color={themeObj.accent} />
                <span>secret</span>
              </button>
            </div>

            <div className="lw-window" data-testid="lw-active-window">
              <div className="lw-titlebar">
                <div className="lw-dots">
                  <span className="lw-dot" style={{ background: '#F43F5E' }} />
                  <span className="lw-dot" style={{ background: '#FBBF24' }} />
                  <span className="lw-dot" style={{ background: '#34D399' }} />
                </div>
                <span>
                  {activeApp === 'memories' && 'our-memories 📁'}
                  {activeApp === 'letter' && 'a-little-letter 💌'}
                  {activeApp === 'song' && 'our-song 🎵'}
                  {activeApp === 'gift' && 'one-more-thing 🎁'}
                  {activeApp === 'secret' && 'secret 🔐'}
                </span>
                <span style={{ fontSize: 11, color: '#94A3B8' }}>v1.0</span>
              </div>

              <div style={{ padding: 18 }}>
                {activeApp === 'memories' && (
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(130px, 1fr))', gap: 10 }}>
                    {memories.map((m, i) => (
                      <div key={m.id || i} style={{ background: '#FFF9FB', border: '1px solid #F3DCE3', borderRadius: 12, padding: 8, textAlign: 'center' }}>
                        <img src={m.photoUrl} alt={m.caption} style={{ width: '100%', aspectRatio: '4 / 3', objectFit: 'cover', borderRadius: 8 }} />
                        <div style={{ fontSize: 11.5, fontWeight: 700, marginTop: 6 }}>{m.caption}</div>
                      </div>
                    ))}
                  </div>
                )}

                {activeApp === 'letter' && (
                  <div style={{ textAlign: 'left' }}>
                    <h3 style={{ fontFamily: 'Cormorant Garamond, Georgia, serif', fontSize: 24, margin: '0 0 8px', color: themeObj.accent }}>
                      {data.letterTitle || LITTLEWORLD_DEFAULT_DATA.letterTitle}
                    </h3>
                    <p style={{ fontSize: 14, lineHeight: 1.65, whiteSpace: 'pre-wrap', margin: '0 0 12px', color: '#334155' }}>
                      {data.letterBody || LITTLEWORLD_DEFAULT_DATA.letterBody}
                    </p>
                    <div style={{ fontWeight: 700, fontSize: 13, color: themeObj.accent }}>
                      Always yours, {sender}
                    </div>
                  </div>
                )}

                {activeApp === 'song' && (
                  <div style={{ textAlign: 'center' }}>
                    <div style={{ fontSize: 40, marginBottom: 6 }}>{playing ? '💿🎶' : '💿'}</div>
                    <div style={{ fontWeight: 800, fontSize: 17 }}>{data.songTitle}</div>
                    <div style={{ fontSize: 12.5, color: '#64748B', marginBottom: 10 }}>{data.songArtist}</div>
                    <button
                      type="button"
                      className="lw-btn"
                      style={{ background: themeObj.accent, marginBottom: 10 }}
                      onClick={() => setPlaying((p) => !p)}
                    >
                      {playing ? <Pause size={15} /> : <Play size={15} />}
                      {playing ? 'Pause' : 'Play Our Song'}
                    </button>
                    <p style={{ fontSize: 13, color: '#475569', margin: 0 }}>{data.songNote}</p>
                  </div>
                )}

                {activeApp === 'gift' && (
                  <div style={{ textAlign: 'center' }}>
                    {!giftOpened ? (
                      <>
                        <div style={{ fontSize: 44, marginBottom: 8 }}>🎁</div>
                        <p style={{ fontSize: 13.5, color: '#64748B', margin: '0 0 12px' }}>
                          One more thing waiting inside...
                        </p>
                        <button type="button" className="lw-btn" style={{ background: themeObj.accent }} data-testid="lw-open-gift" onClick={() => setGiftOpened(true)}>
                          Unwrap Surprise
                        </button>
                      </>
                    ) : (
                      <div style={{ background: '#FFF1F2', borderRadius: 14, padding: 16 }}>
                        <div style={{ fontSize: 28, marginBottom: 6 }}>🎉</div>
                        <div style={{ fontWeight: 800, fontSize: 15, color: themeObj.accent }}>{data.giftSurprise}</div>
                      </div>
                    )}
                  </div>
                )}

                {activeApp === 'secret' && (
                  <div style={{ textAlign: 'center' }}>
                    {!secretUnlocked ? (
                      <>
                        <p style={{ fontSize: 13.5, color: '#64748B', margin: '0 0 12px' }}>{data.secretHint}</p>
                        <button type="button" className="lw-btn" style={{ background: themeObj.accent }} data-testid="lw-unlock-secret" onClick={() => setSecretUnlocked(true)}>
                          <Unlock size={15} /> Reveal Secret ♡
                        </button>
                      </>
                    ) : (
                      <div style={{ background: '#FFF5F8', borderRadius: 14, padding: 16 }}>
                        <p style={{ fontSize: 14.5, lineHeight: 1.6, margin: 0, fontWeight: 600, color: themeObj.accent }}>
                          {data.secretMessage}
                        </p>
                      </div>
                    )}
                  </div>
                )}
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
