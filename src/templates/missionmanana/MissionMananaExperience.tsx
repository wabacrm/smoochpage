import React, { useState } from 'react';
import { Cloud, Gift, Heart, RotateCcw, Sun } from 'lucide-react';
import type { TemplateExperienceProps } from '../types';
import {
  MISSIONMANANA_DEFAULT_DATA,
  MISSIONMANANA_THEMES,
  type MissionMananaData,
} from './manifest';
import './missionmanana.css';

type Stage = 'door' | 'clouds' | 'coupon' | 'uthak' | 'promises' | 'verdict' | 'accepted';

export const MissionMananaExperience: React.FC<TemplateExperienceProps> = ({
  data: rawData,
  mode = 'preview',
  onReplay,
}) => {
  const data = {
    ...MISSIONMANANA_DEFAULT_DATA,
    ...(rawData as Partial<MissionMananaData>),
  };

  const themeObj = MISSIONMANANA_THEMES[data.theme] ?? MISSIONMANANA_THEMES.plum;
  const recipient = data.recipientName || 'Riya';
  const sender = data.senderName || 'Aarav';
  const promises =
    Array.isArray(data.promises) && data.promises.length >= 2
      ? data.promises
      : MISSIONMANANA_DEFAULT_DATA.promises;

  const [stage, setStage] = useState<Stage>('door');
  const [knocks, setKnocks] = useState(0);
  const [clearedClouds, setClearedClouds] = useState<number[]>([]);
  const [squats, setSquats] = useState(0);
  const [openedPromises, setOpenedPromises] = useState<number[]>([]);
  const [nudge, setNudge] = useState(false);

  const resetAll = () => {
    setStage('door');
    setKnocks(0);
    setClearedClouds([]);
    setSquats(0);
    setOpenedPromises([]);
    setNudge(false);
    onReplay?.();
  };

  return (
    <div
      className="mm-root"
      style={{
        backgroundColor: themeObj.bg,
        color: themeObj.isDark ? '#F8FAFC' : '#1E1B4B',
      }}
      data-testid="missionmanana-experience"
    >
      <div className={`mm-stage ${mode === 'preview' ? 'is-preview' : ''}`}>
        {stage === 'door' && (
          <div style={{ textAlign: 'center' }} data-testid="mm-door-stage">
            <button
              type="button"
              className="mm-door-btn"
              data-testid="mm-door-btn"
              onClick={() => setKnocks((k) => Math.min(3, k + 1))}
            >
              <div
                style={{
                  background: '#FFF',
                  color: '#E11D48',
                  borderRadius: 10,
                  padding: '8px 10px',
                  fontSize: 12,
                  fontWeight: 800,
                  lineHeight: 1.3,
                  border: '2px solid #FB7185',
                }}
              >
                {data.doorSign || MISSIONMANANA_DEFAULT_DATA.doorSign}
              </div>
              <span
                style={{
                  position: 'absolute',
                  right: 14,
                  top: '54%',
                  width: 12,
                  height: 12,
                  borderRadius: '50%',
                  background: '#FBBF24',
                }}
              />
            </button>

            <div
              style={{
                display: 'inline-block',
                background: '#BE185D',
                color: '#fff',
                fontSize: 11,
                fontWeight: 800,
                letterSpacing: '0.2em',
                padding: '4px 18px',
                borderRadius: 6,
                marginBottom: 14,
              }}
            >
              SORRY
            </div>

            <div style={{ fontSize: 12.5, opacity: 0.8 }}>{recipient}, ek minute...</div>
            <h1 style={{ fontFamily: 'Cormorant Garamond, Georgia, serif', fontSize: 32, margin: '4px 0 6px' }}>
              Darwaza toh kholo
            </h1>
            <p style={{ fontSize: 13.5, opacity: 0.85, maxWidth: 300, margin: '0 auto 14px' }}>
              {data.mistakeLine || MISSIONMANANA_DEFAULT_DATA.mistakeLine}
            </p>

            {knocks < 3 ? (
              <div style={{ fontSize: 12, fontWeight: 800, opacity: 0.8 }}>
                Darwaze pe tap karo · {knocks}/3
              </div>
            ) : (
              <button
                type="button"
                className="mm-btn"
                data-testid="mm-enter-btn"
                onClick={() => setStage('clouds')}
              >
                Main hoon, {sender}… sorry! →
              </button>
            )}
          </div>
        )}

        {stage === 'clouds' && (
          <div className="mm-card" data-testid="mm-clouds-stage">
            <h2 style={{ fontFamily: 'Cormorant Garamond, Georgia, serif', fontSize: 27, margin: '0 0 6px' }}>
              Pehle ye gusse ke baadal hatao
            </h2>
            <p style={{ fontSize: 13.5, color: '#64748B', margin: 0 }}>
              Teeno baadal pe tap karke dhoop wapas lao.
            </p>

            <div className="mm-cloud-row">
              {['Gussa 😤', 'Narazgi 🌩️', 'Silent Treatment 🌧️'].map((label, idx) => {
                const isCleared = clearedClouds.includes(idx);
                return (
                  <button
                    key={idx}
                    type="button"
                    data-testid={`mm-cloud-${idx}`}
                    className={`mm-cloud-btn ${isCleared ? 'is-cleared' : ''}`}
                    onClick={() => setClearedClouds((p) => (p.includes(idx) ? p : [...p, idx]))}
                  >
                    {isCleared ? (
                      <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                        <Sun size={14} /> Clear!
                      </span>
                    ) : (
                      <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                        <Cloud size={14} /> {label}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>

            {clearedClouds.length >= 3 && (
              <button
                type="button"
                className="mm-btn"
                data-testid="mm-to-coupon"
                onClick={() => setStage('coupon')}
              >
                Dhoop aa gayi, aage chalo →
              </button>
            )}
          </div>
        )}

        {stage === 'coupon' && (
          <div className="mm-card" data-testid="mm-coupon-stage">
            <Gift size={28} color="#EC4899" style={{ marginBottom: 6 }} />
            <h2 style={{ fontFamily: 'Cormorant Garamond, Georgia, serif', fontSize: 27, margin: '0 0 8px' }}>
              Tumhare liye ek chhota sa inaam
            </h2>
            <div
              style={{
                border: '2px dashed #EC4899',
                background: '#FDF2F8',
                borderRadius: 16,
                padding: 16,
                margin: '12px 0 18px',
              }}
            >
              <div style={{ fontSize: 11, fontWeight: 800, color: '#BE185D', textTransform: 'uppercase', letterSpacing: '0.1em' }}>
                VIP Peace-Offering Coupon
              </div>
              <div style={{ fontSize: 18, fontWeight: 800, color: '#1E1B4B', margin: '6px 0' }}>
                {data.couponTitle || MISSIONMANANA_DEFAULT_DATA.couponTitle}
              </div>
              <div style={{ fontSize: 12.5, color: '#64748B' }}>
                {data.couponNote || MISSIONMANANA_DEFAULT_DATA.couponNote}
              </div>
            </div>
            <button
              type="button"
              className="mm-btn"
              data-testid="mm-to-uthak"
              onClick={() => setStage('uthak')}
            >
              Coupon le liya, aage →
            </button>
          </div>
        )}

        {stage === 'uthak' && (
          <div className="mm-card" data-testid="mm-uthak-stage">
            <div style={{ fontSize: 42, marginBottom: 4 }}>{squats >= 3 ? '🥹🙏' : '🙇‍♂️'}</div>
            <h2 style={{ fontFamily: 'Cormorant Garamond, Georgia, serif', fontSize: 27, margin: '0 0 6px' }}>
              Kaan pakad ke sorry
            </h2>
            <p style={{ fontSize: 13.5, color: '#64748B', margin: '0 0 14px' }}>
              {sender} ko 3 uthak-baithak karwao ({squats}/3).
            </p>

            <div style={{ display: 'flex', gap: 10, justifyContent: 'center', flexWrap: 'wrap' }}>
              <button
                type="button"
                className="mm-btn is-ghost"
                data-testid="mm-squat-btn"
                onClick={() => setSquats((s) => Math.min(3, s + 1))}
              >
                {squats >= 3 ? '3/3 Done! 🙏' : `Uthak-Baithak (${squats}/3)`}
              </button>
              {squats >= 3 && (
                <button
                  type="button"
                  className="mm-btn"
                  data-testid="mm-to-promises"
                  onClick={() => setStage('promises')}
                >
                  Bas bas, aage chalo →
                </button>
              )}
            </div>
          </div>
        )}

        {stage === 'promises' && (
          <div className="mm-card" data-testid="mm-promises-stage">
            <h2 style={{ fontFamily: 'Cormorant Garamond, Georgia, serif', fontSize: 26, margin: '0 0 4px' }}>
              Vaadon ka dabba
            </h2>
            <p style={{ fontSize: 12.5, color: '#64748B', margin: '0 0 10px' }}>
              Har vaade pe tap karke padho:
            </p>

            <div className="mm-promise-list">
              {promises.map((pText, idx) => {
                const isOpen = openedPromises.includes(idx);
                return (
                  <button
                    key={idx}
                    type="button"
                    data-testid={`mm-promise-${idx}`}
                    className={`mm-promise-card ${isOpen ? 'is-open' : ''}`}
                    onClick={() => setOpenedPromises((prev) => (prev.includes(idx) ? prev : [...prev, idx]))}
                  >
                    {isOpen ? `✓ ${pText}` : `Vaada ${idx + 1} · palat ke dekho`}
                  </button>
                );
              })}
            </div>

            <div style={{ background: '#FFF1F2', borderRadius: 14, padding: 14, textAlign: 'left', marginBottom: 16 }}>
              <div style={{ fontSize: 12, fontWeight: 800, color: '#9F1239', marginBottom: 4 }}>
                Maafi Patra · From {sender}
              </div>
              <p style={{ fontSize: 13.5, lineHeight: 1.55, color: '#334155', margin: 0, whiteSpace: 'pre-wrap' }}>
                {data.maafiLetter || MISSIONMANANA_DEFAULT_DATA.maafiLetter}
              </p>
            </div>

            <button
              type="button"
              className="mm-btn"
              data-testid="mm-to-verdict"
              onClick={() => setStage('verdict')}
            >
              Aakhri step →
            </button>
          </div>
        )}

        {stage === 'verdict' && (
          <div className="mm-card" data-testid="mm-verdict-stage">
            <Heart size={30} color="#EC4899" fill="#EC4899" style={{ marginBottom: 8 }} />
            <h2 style={{ fontFamily: 'Cormorant Garamond, Georgia, serif', fontSize: 28, margin: '0 0 12px' }}>
              Faisla tumhare haath mein
            </h2>
            {nudge && (
              <p style={{ fontSize: 13, color: '#BE123C', fontWeight: 700, margin: '0 0 12px' }}>
                Arey ek baar phir soch lo — momos aur sorry dono dil se hain!
              </p>
            )}
            <div style={{ display: 'flex', gap: 10, justifyContent: 'center', flexWrap: 'wrap' }}>
              <button
                type="button"
                className="mm-btn"
                data-testid="mm-forgive-btn"
                onClick={() => setStage('accepted')}
              >
                Maaf kar diya! ❤️
              </button>
              <button
                type="button"
                className="mm-btn is-ghost"
                onClick={() => setNudge(true)}
              >
                Abhi maaf nahi kiya
              </button>
            </div>
          </div>
        )}

        {stage === 'accepted' && (
          <div className="mm-card" data-testid="mm-accepted-stage">
            <div style={{ fontSize: 40, marginBottom: 6 }}>🥹💖</div>
            <h2 style={{ fontFamily: 'Cormorant Garamond, Georgia, serif', fontSize: 30, margin: '0 0 8px' }}>
              Mission Manana Success!
            </h2>
            <p style={{ fontSize: 14, color: '#334155', margin: '0 0 16px' }}>
              Thank you {recipient}! Tumhari smile hi sabse badi maafi hai.
            </p>
            <button
              type="button"
              className="mm-btn is-ghost"
              data-testid="mm-replay"
              onClick={resetAll}
            >
              <RotateCcw size={14} /> Phir se dekho
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
