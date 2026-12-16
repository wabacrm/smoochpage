import React, { useState } from 'react';
import { Flame, RotateCcw, Sparkles } from 'lucide-react';
import type { TemplateExperienceProps } from '../types';
import {
  NIGHTOFLIGHTS_DEFAULT_DATA,
  NIGHTOFLIGHTS_THEMES,
  type NightOfLightsData,
} from './manifest';
import './nightoflights.css';

type Stage = 'cover' | 'diya' | 'decor' | 'mithai' | 'fireworks' | 'letter';

export const NightOfLightsExperience: React.FC<TemplateExperienceProps> = ({
  data: rawData,
  mode = 'preview',
  onReplay,
}) => {
  const data = {
    ...NIGHTOFLIGHTS_DEFAULT_DATA,
    ...(rawData as Partial<NightOfLightsData>),
  };

  const themeObj = NIGHTOFLIGHTS_THEMES[data.theme] ?? NIGHTOFLIGHTS_THEMES.indigo;
  const recipient = data.recipientName || 'Ananya';
  const sender = data.senderName || 'Aarav';

  const [stage, setStage] = useState<Stage>('cover');
  const [diyasLit, setDiyasLit] = useState(0);
  const [decorated, setDecorated] = useState(false);
  const [sweetPicked, setSweetPicked] = useState<string | null>(null);
  const [fireworkMode, setFireworkMode] = useState<string | null>(null);

  const resetAll = () => {
    setStage('cover');
    setDiyasLit(0);
    setDecorated(false);
    setSweetPicked(null);
    setFireworkMode(null);
    onReplay?.();
  };

  return (
    <div
      className="nol-root"
      style={{ background: themeObj.bg }}
      data-testid="nightoflights-experience"
    >
      <div className={`nol-stage ${mode === 'preview' ? 'is-preview' : ''}`}>
        {stage === 'cover' && (
          <div style={{ maxWidth: 360 }} data-testid="nol-cover-stage">
            <div style={{ fontSize: 12, fontWeight: 700, color: '#FDE68A', marginBottom: 6 }}>
              शुभ दीपावली · Happy Diwali, {recipient}!
            </div>
            <h1 style={{ fontFamily: 'Cormorant Garamond, Georgia, serif', fontSize: 36, margin: '0 0 10px', lineHeight: 1.12 }}>
              Let&rsquo;s Make This Diwali A Little More Special ✨
            </h1>
            <p style={{ fontSize: 13.5, opacity: 0.88, margin: '0 0 22px', lineHeight: 1.55 }}>
              {data.greetingLine || NIGHTOFLIGHTS_DEFAULT_DATA.greetingLine}
            </p>
            <button
              type="button"
              className="nol-btn"
              data-testid="nol-enter-btn"
              onClick={() => setStage('diya')}
            >
              Enter The Celebration ✨
            </button>
          </div>
        )}

        {stage === 'diya' && (
          <div className="nol-card" data-testid="nol-diya-stage">
            <h2 style={{ fontFamily: 'Cormorant Garamond, Georgia, serif', fontSize: 28, margin: '0 0 6px' }}>
              Every Little Light Makes A Difference.
            </h2>
            <p style={{ fontSize: 13.5, color: '#78350F', margin: '0 0 16px' }}>
              Tap to light all 3 diyas ({diyasLit}/3 lit).
            </p>

            <div style={{ display: 'flex', justifyContent: 'center', gap: 18, marginBottom: 18 }}>
              {[1, 2, 3].map((n) => {
                const isLit = diyasLit >= n;
                return (
                  <div
                    key={n}
                    style={{
                      width: 58,
                      height: 58,
                      borderRadius: '50%',
                      background: isLit ? '#FEF3C7' : '#F3F4F6',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      boxShadow: isLit ? '0 0 20px rgba(245, 158, 11, 0.55)' : 'none',
                    }}
                  >
                    <Flame size={28} color={isLit ? '#EA580C' : '#9CA3AF'} fill={isLit ? '#FBBF24' : 'none'} />
                  </div>
                );
              })}
            </div>

            {diyasLit < 3 ? (
              <button
                type="button"
                className="nol-btn"
                data-testid="nol-light-diya"
                onClick={() => setDiyasLit((c) => Math.min(3, c + 1))}
              >
                Light My Diya 🪔
              </button>
            ) : (
              <button
                type="button"
                className="nol-btn"
                data-testid="nol-to-decor"
                onClick={() => setStage('decor')}
              >
                Decorate Diwali Corner →
              </button>
            )}
          </div>
        )}

        {stage === 'decor' && (
          <div className="nol-card" data-testid="nol-decor-stage">
            <h2 style={{ fontFamily: 'Cormorant Garamond, Georgia, serif', fontSize: 27, margin: '0 0 6px' }}>
              Decorate Your Diwali Corner
            </h2>
            <div style={{ fontSize: 40, margin: '12px 0' }}>
              {decorated ? '🌼✨🏮🪔✨🌼' : '🏮 · · · 🪔'}
            </div>
            {!decorated ? (
              <button
                type="button"
                className="nol-btn"
                data-testid="nol-decorate-btn"
                onClick={() => setDecorated(true)}
              >
                Decorate everything ✨
              </button>
            ) : (
              <button
                type="button"
                className="nol-btn"
                data-testid="nol-to-mithai"
                onClick={() => setStage('mithai')}
              >
                Share Some Mithai 🍬 →
              </button>
            )}
          </div>
        )}

        {stage === 'mithai' && (
          <div className="nol-card" data-testid="nol-mithai-stage">
            <h2 style={{ fontFamily: 'Cormorant Garamond, Georgia, serif', fontSize: 27, margin: '0 0 6px' }}>
              Diwali Is Incomplete Without Something Sweet!
            </h2>
            <p style={{ fontSize: 13, color: '#78350F', margin: '0 0 12px' }}>
              {sender} saved {data.favoriteMithai} for you. Pick one:
            </p>
            <div style={{ display: 'flex', gap: 8, justifyContent: 'center', flexWrap: 'wrap', marginBottom: 16 }}>
              {['Kaju Katli', 'Gulab Jamun', 'Motichoor Laddoo'].map((m) => (
                <button
                  key={m}
                  type="button"
                  data-testid={`nol-sweet-${m}`}
                  className={`nol-btn ${sweetPicked === m ? '' : 'is-ghost'}`}
                  onClick={() => setSweetPicked(m)}
                >
                  🍬 {m}
                </button>
              ))}
            </div>
            {sweetPicked && (
              <button
                type="button"
                className="nol-btn"
                data-testid="nol-to-fireworks"
                onClick={() => setStage('fireworks')}
              >
                Let&rsquo;s Light Up The Sky! →
              </button>
            )}
          </div>
        )}

        {stage === 'fireworks' && (
          <div className="nol-card" data-testid="nol-fireworks-stage">
            <h2 style={{ fontFamily: 'Cormorant Garamond, Georgia, serif', fontSize: 27, margin: '0 0 6px' }}>
              Let&rsquo;s Light Up The Sky!
            </h2>
            <div style={{ fontSize: 44, margin: '10px 0' }}>
              {fireworkMode === 'phuljhadi' ? '✨🌟✨' : fireworkMode === 'anar' ? '🎇🔥🎇' : '🌌'}
            </div>
            <div style={{ display: 'flex', gap: 10, justifyContent: 'center', flexWrap: 'wrap', marginBottom: 16 }}>
              <button type="button" className="nol-btn is-ghost" data-testid="nol-phuljhadi" onClick={() => setFireworkMode('phuljhadi')}>
                Phuljhadi ✨
              </button>
              <button type="button" className="nol-btn is-ghost" data-testid="nol-anar" onClick={() => setFireworkMode('anar')}>
                Anar 🎇
              </button>
            </div>
            {fireworkMode && (
              <button
                type="button"
                className="nol-btn"
                data-testid="nol-to-letter"
                onClick={() => setStage('letter')}
              >
                <Sparkles size={15} /> Read Diwali Wish →
              </button>
            )}
          </div>
        )}

        {stage === 'letter' && (
          <div className="nol-card" data-testid="nol-letter-stage">
            <div style={{ fontSize: 11.5, fontWeight: 800, color: '#B45309', letterSpacing: '0.1em', textTransform: 'uppercase' }}>
              A Little Wish From {sender} To {recipient}
            </div>
            <h2 style={{ fontFamily: 'Cormorant Garamond, Georgia, serif', fontSize: 30, margin: '6px 0 10px' }}>
              Happy Diwali! ✨
            </h2>
            <p style={{ fontSize: 14, lineHeight: 1.65, color: '#451A03', textAlign: 'left', whiteSpace: 'pre-wrap', margin: '0 0 18px' }}>
              {data.letterBody || NIGHTOFLIGHTS_DEFAULT_DATA.letterBody}
            </p>
            <button
              type="button"
              className="nol-btn is-ghost"
              data-testid="nol-replay"
              onClick={resetAll}
            >
              <RotateCcw size={14} /> Celebrate Again
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
