import React, { useState } from 'react';
import { Disc, KeyRound, MessageCircle, Moon, Pause, Play, RotateCcw } from 'lucide-react';
import type { TemplateExperienceProps } from '../types';
import {
  OURLITTLEWORLD_DEFAULT_DATA,
  OURLITTLEWORLD_THEMES,
  type OurLittleWorldData,
} from './manifest';
import './ourlittleworld.css';

type RoomId = 'moments' | 'chat' | 'soundtrack' | 'secret' | 'afterhours';

export const OurLittleWorldExperience: React.FC<TemplateExperienceProps> = ({
  data: rawData,
  mode = 'preview',
  onReplay,
}) => {
  const data = {
    ...OURLITTLEWORLD_DEFAULT_DATA,
    ...(rawData as Partial<OurLittleWorldData>),
  };

  const themeObj = OURLITTLEWORLD_THEMES[data.theme] ?? OURLITTLEWORLD_THEMES.original;
  const recipient = data.recipientName || 'Meera';
  const sender = data.senderName || 'Aarav';
  const moments =
    Array.isArray(data.moments) && data.moments.length > 0
      ? data.moments
      : OURLITTLEWORLD_DEFAULT_DATA.moments;
  const chats =
    Array.isArray(data.chats) && data.chats.length > 0
      ? data.chats
      : OURLITTLEWORLD_DEFAULT_DATA.chats;

  const [entered, setEntered] = useState(false);
  const [notYetNudge, setNotYetNudge] = useState(false);
  const [room, setRoom] = useState<RoomId>('moments');
  const [playing, setPlaying] = useState(false);
  const [secretOpen, setSecretOpen] = useState(false);

  const resetAll = () => {
    setEntered(false);
    setNotYetNudge(false);
    setRoom('moments');
    setPlaying(false);
    setSecretOpen(false);
    onReplay?.();
  };

  return (
    <div
      className="olw-root"
      style={{ background: themeObj.bg }}
      data-testid="ourlittleworld-experience"
    >
      <div className={`olw-stage ${mode === 'preview' ? 'is-preview' : ''}`}>
        {!entered ? (
          <div className="olw-card" style={{ maxWidth: 380, textAlign: 'center', padding: '26px 20px' }} data-testid="olw-gate">
            <div style={{ fontSize: 11.5, color: '#94A3B8', fontFamily: 'Courier New, monospace', marginBottom: 14 }}>
              our.little.world
            </div>
            <div style={{ fontFamily: 'Cormorant Garamond, Georgia, serif', fontStyle: 'italic', fontSize: 28, color: themeObj.accent, marginBottom: 6 }}>
              hey...
            </div>
            <p style={{ fontSize: 15, margin: '0 0 4px', color: '#302A2C' }}>
              {data.openingLine || OURLITTLEWORLD_DEFAULT_DATA.openingLine}
            </p>
            <h1 style={{ fontFamily: 'Cormorant Garamond, Georgia, serif', fontStyle: 'italic', fontSize: 26, margin: '0 0 18px', color: themeObj.accent }}>
              wanna come in? ♡
            </h1>
            {notYetNudge && (
              <div style={{ fontSize: 12.5, fontWeight: 700, color: '#BE123C', marginBottom: 10 }}>
                Take a peek — {sender} made it just for {recipient} ♡
              </div>
            )}
            <div style={{ display: 'flex', gap: 10, justifyContent: 'center' }}>
              <button
                type="button"
                className="olw-btn"
                style={{ background: themeObj.accent }}
                data-testid="olw-enter-btn"
                onClick={() => setEntered(true)}
              >
                YES, SHOW ME ♡
              </button>
              <button type="button" className="olw-btn is-ghost" onClick={() => setNotYetNudge(true)}>
                NOT YET
              </button>
            </div>
          </div>
        ) : (
          <div style={{ width: '100%' }} data-testid="olw-universe">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
              <div style={{ fontSize: 11.5, fontWeight: 800, letterSpacing: '0.14em', color: themeObj.accent }}>
                OUR LITTLE WORLD · {sender.toUpperCase()} &amp; {recipient.toUpperCase()}
              </div>
              <button type="button" className="olw-btn is-ghost" style={{ padding: '6px 12px', fontSize: 11.5 }} data-testid="olw-replay" onClick={resetAll}>
                <RotateCcw size={12} /> Reset
              </button>
            </div>

            <div className="olw-room-grid">
              <button type="button" data-testid="olw-room-moments" className={`olw-room-btn ${room === 'moments' ? 'is-active' : ''}`} onClick={() => setRoom('moments')}>
                <div style={{ fontWeight: 800, fontSize: 12.5 }}>📷 THE MOMENTS</div>
                <div style={{ fontSize: 11, color: '#64748B' }}>our photos, mostly blurry</div>
              </button>
              <button type="button" data-testid="olw-room-chat" className={`olw-room-btn ${room === 'chat' ? 'is-active' : ''}`} onClick={() => setRoom('chat')}>
                <div style={{ fontWeight: 800, fontSize: 12.5 }}>💬 THE THINGS WE SAY</div>
                <div style={{ fontSize: 11, color: '#64748B' }}>screenshots I never deleted</div>
              </button>
              <button type="button" data-testid="olw-room-soundtrack" className={`olw-room-btn ${room === 'soundtrack' ? 'is-active' : ''}`} onClick={() => setRoom('soundtrack')}>
                <div style={{ fontWeight: 800, fontSize: 12.5 }}>🎧 OUR SOUNDTRACK</div>
                <div style={{ fontSize: 11, color: '#64748B' }}>press play, sit close</div>
              </button>
              <button type="button" data-testid="olw-room-secret" className={`olw-room-btn ${room === 'secret' ? 'is-active' : ''}`} onClick={() => setRoom('secret')}>
                <div style={{ fontWeight: 800, fontSize: 12.5 }}>🗝️ THE SECRET</div>
                <div style={{ fontSize: 11, color: '#64748B' }}>shh… only for you</div>
              </button>
              <button type="button" data-testid="olw-room-afterhours" className={`olw-room-btn ${room === 'afterhours' ? 'is-active' : ''}`} style={{ gridColumn: 'span 2' }} onClick={() => setRoom('afterhours')}>
                <div style={{ fontWeight: 800, fontSize: 12.5 }}>🌙 AFTER HOURS</div>
                <div style={{ fontSize: 11, color: '#64748B' }}>for when it gets quiet</div>
              </button>
            </div>

            <div className="olw-card" data-testid="olw-room-panel">
              {room === 'moments' && (
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(160px, 1fr))', gap: 12 }}>
                  {moments.map((m, i) => (
                    <div key={m.id || i} style={{ background: '#FFF9FB', border: '1px solid #F2DCE2', borderRadius: 14, padding: 10 }}>
                      <img src={m.photoUrl} alt={m.caption} style={{ width: '100%', aspectRatio: '4 / 3', objectFit: 'cover', borderRadius: 10 }} />
                      <div style={{ fontSize: 12.5, fontWeight: 700, marginTop: 6 }}>{m.caption}</div>
                      <div style={{ fontSize: 11, color: '#94A3B8' }}>{m.date}</div>
                    </div>
                  ))}
                </div>
              )}

              {room === 'chat' && (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 12, fontWeight: 700, color: '#64748B', marginBottom: 4 }}>
                    <MessageCircle size={14} /> Saved texts between {sender} &amp; {recipient}
                  </div>
                  {chats.map((c, idx) => (
                    <div key={idx} className={`olw-chat-bubble ${c.who === 'me' ? 'is-me' : 'is-you'}`}>
                      {c.text}
                    </div>
                  ))}
                </div>
              )}

              {room === 'soundtrack' && (
                <div style={{ textAlign: 'center' }}>
                  <div style={{ background: '#1E1B4B', color: '#fff', borderRadius: 16, padding: 18, marginBottom: 12 }}>
                    <Disc size={38} color="#FDA4AF" style={{ marginBottom: 6 }} />
                    <div style={{ fontWeight: 800, fontSize: 16 }}>{data.cassetteTitle}</div>
                    <div style={{ fontSize: 12.5, color: '#CBD5E1', marginTop: 4 }}>{data.cassetteNote}</div>
                  </div>
                  <button type="button" className="olw-btn" style={{ background: themeObj.accent }} onClick={() => setPlaying((p) => !p)}>
                    {playing ? <Pause size={15} /> : <Play size={15} />}
                    {playing ? 'Pause Cassette' : 'Play Cassette'}
                  </button>
                </div>
              )}

              {room === 'secret' && (
                <div style={{ textAlign: 'center' }}>
                  {!secretOpen ? (
                    <>
                      <KeyRound size={28} color={themeObj.accent} style={{ marginBottom: 8 }} />
                      <p style={{ fontSize: 13.5, color: '#64748B', margin: '0 0 12px' }}>
                        A locked note left only for {recipient}.
                      </p>
                      <button type="button" className="olw-btn" style={{ background: themeObj.accent }} data-testid="olw-unlock-secret" onClick={() => setSecretOpen(true)}>
                        Unlock Secret ♡
                      </button>
                    </>
                  ) : (
                    <div style={{ background: '#FFF5F8', borderRadius: 14, padding: 16 }}>
                      <p style={{ fontSize: 14.5, lineHeight: 1.6, margin: 0, fontWeight: 600, color: themeObj.accent }}>
                        {data.secretNote}
                      </p>
                    </div>
                  )}
                </div>
              )}

              {room === 'afterhours' && (
                <div style={{ background: '#171429', color: '#F8FAFC', borderRadius: 14, padding: 18, textAlign: 'left' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 12, fontWeight: 800, color: '#FDE68A', marginBottom: 8 }}>
                    <Moon size={14} /> AFTER HOURS · {sender}
                  </div>
                  <p style={{ fontSize: 14, lineHeight: 1.65, margin: 0, whiteSpace: 'pre-wrap' }}>
                    {data.afterHoursNote}
                  </p>
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
