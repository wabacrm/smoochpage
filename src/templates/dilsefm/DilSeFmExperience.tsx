import React, { useState } from 'react';
import { Radio, RotateCcw, Sparkles } from 'lucide-react';
import type { TemplateExperienceProps } from '../types';
import {
  DILSEFM_DEFAULT_DATA,
  DILSEFM_THEMES,
  type DilSeFmData,
} from './manifest';
import './dilsefm.css';

export const DilSeFmExperience: React.FC<TemplateExperienceProps> = ({
  data: rawData,
  mode = 'preview',
  onReplay,
}) => {
  const data = {
    ...DILSEFM_DEFAULT_DATA,
    ...(rawData as Partial<DilSeFmData>),
  };

  const themeObj = DILSEFM_THEMES[data.theme] ?? DILSEFM_THEMES.pastel;
  const recipient = data.recipientName || 'Aanya';
  const sender = data.senderName || 'Aarav';
  const rjName = data.rjName || `RJ ${sender}`;
  const stations =
    Array.isArray(data.stations) && data.stations.length >= 3
      ? data.stations
      : DILSEFM_DEFAULT_DATA.stations;

  const [freq, setFreq] = useState<string>('88.0');
  const [tunedFreqs, setTunedFreqs] = useState<string[]>([]);
  const [secretOpen, setSecretOpen] = useState<boolean>(false);

  const activeStation = stations.find((s) => Math.abs(parseFloat(s.freq) - parseFloat(freq)) < 0.25) ?? null;

  const tuneTo = (targetFreq: string) => {
    setSecretOpen(false);
    setFreq(targetFreq);
    setTunedFreqs((prev) => (prev.includes(targetFreq) ? prev : [...prev, targetFreq]));
  };

  const allTuned = stations.every((s) => tunedFreqs.includes(s.freq));

  const resetAll = () => {
    setFreq('88.0');
    setTunedFreqs([]);
    setSecretOpen(false);
    onReplay?.();
  };

  return (
    <div
      className="fm-root"
      style={{
        background: themeObj.bg,
        color: themeObj.isDark ? '#F8FAFC' : '#302A2C',
      }}
      data-testid="dilsefm-experience"
    >
      <div className={`fm-stage ${mode === 'preview' ? 'is-preview' : ''}`}>
        <div style={{ fontSize: 11, fontWeight: 800, letterSpacing: '0.18em', color: themeObj.accent, marginBottom: 6 }}>
          ● DIL SE FM · LIVE
        </div>
        <h1 style={{ fontFamily: 'Cormorant Garamond, Georgia, serif', fontSize: 30, margin: '0 0 12px', lineHeight: 1.15 }}>
          You&rsquo;re tuned in to Dil Se FM, {recipient}
        </h1>

        {/* Retro Pastel FM Radio Illustration */}
        <svg width="176" height="120" viewBox="0 0 220 150" style={{ marginBottom: 14 }} aria-hidden="true">
          <line x1="60" y1="38" x2="178" y2="8" stroke="#FBBF24" strokeWidth="4" strokeLinecap="round" />
          <circle cx="180" cy="8" r="5" fill="#FB7185" />
          <rect x="44" y="24" width="132" height="22" rx="11" fill="none" stroke="#FDE68A" strokeWidth="5" />
          <rect x="26" y="40" width="168" height="92" rx="22" fill="#FDA4AF" stroke="#FB7185" strokeWidth="3" />
          <rect x="36" y="50" width="148" height="72" rx="16" fill="#FFFBEB" />
          <circle cx="78" cy="86" r="26" fill="#FDE68A" opacity="0.55" />
          <line x1="56" y1="74" x2="100" y2="74" stroke="#E11D48" strokeWidth="2.5" opacity="0.35" />
          <line x1="52" y1="86" x2="104" y2="86" stroke="#E11D48" strokeWidth="2.5" opacity="0.35" />
          <line x1="56" y1="98" x2="100" y2="98" stroke="#E11D48" strokeWidth="2.5" opacity="0.35" />
          <text x="78" y="91" textAnchor="middle" fontSize="14">❤️</text>
          <circle cx="148" cy="80" r="20" fill="#FDA4AF" stroke="#FB7185" strokeWidth="2.5" />
          <circle cx="148" cy="80" r="12" fill="#FFFBEB" />
          <circle cx="136" cy="110" r="6" fill="#FBBF24" />
          <circle cx="158" cy="110" r="6" fill="#FBBF24" />
        </svg>

        <div className="fm-tuner-box">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: 12, fontWeight: 700, marginBottom: 8 }}>
            <span style={{ color: '#64748B' }}>FM · MHz</span>
            <span style={{ fontFamily: 'Courier New, monospace', fontSize: 19, color: '#E11D48', fontWeight: 800 }}>
              {secretOpen ? '143.0' : freq}
            </span>
            <span style={{ color: '#64748B' }} data-testid="fm-tuned-count">
              {tunedFreqs.length}/{stations.length} tuned
            </span>
          </div>

          <input
            type="range"
            min="88"
            max="108"
            step="0.1"
            value={secretOpen ? '108' : freq}
            onChange={(e) => {
              const val = Number(e.target.value).toFixed(1);
              setSecretOpen(false);
              setFreq(val);
              const match = stations.find((s) => Math.abs(parseFloat(s.freq) - parseFloat(val)) < 0.25);
              if (match) {
                setTunedFreqs((prev) => (prev.includes(match.freq) ? prev : [...prev, match.freq]));
              }
            }}
            aria-label="FM frequency slider"
            style={{ width: '100%', accentColor: themeObj.accent, marginBottom: 10 }}
          />

          <div style={{ display: 'flex', gap: 6, justifyContent: 'center', flexWrap: 'wrap' }}>
            {stations.map((st, idx) => {
              const isTuned = tunedFreqs.includes(st.freq);
              const isActive = !secretOpen && activeStation?.freq === st.freq;
              return (
                <button
                  key={st.freq}
                  type="button"
                  data-testid={`fm-station-${idx}`}
                  className={`fm-freq-pill ${isActive ? 'is-active' : ''} ${isTuned ? 'is-tuned' : ''}`}
                  onClick={() => tuneTo(st.freq)}
                >
                  {st.freq}
                </button>
              );
            })}
          </div>
        </div>

        <div className="fm-screen" data-testid="fm-screen">
          {secretOpen ? (
            <>
              <div style={{ fontSize: 11, fontWeight: 800, color: '#FDE68A', letterSpacing: '0.1em', marginBottom: 6 }}>
                ✨ SECRET STATION · 143.0 FM · {rjName}
              </div>
              <p style={{ fontSize: 14, lineHeight: 1.55, margin: '0 0 8px', color: '#FFFFFF' }}>
                {data.secretMessage || DILSEFM_DEFAULT_DATA.secretMessage}
              </p>
              <div style={{ fontSize: 12, color: '#FDA4AF', fontWeight: 700 }}>
                Signed off with love, {sender}
              </div>
            </>
          ) : activeStation ? (
            <>
              <div style={{ fontSize: 11, fontWeight: 800, color: '#FDA4AF', letterSpacing: '0.08em', marginBottom: 6 }}>
                📻 {activeStation.label} · {rjName}
              </div>
              <p style={{ fontSize: 14, lineHeight: 1.55, margin: 0, color: '#FFFFFF' }}>
                {activeStation.dedication}
              </p>
            </>
          ) : (
            <>
              <div style={{ fontSize: 11, fontWeight: 800, color: '#F472B6', letterSpacing: '0.1em', marginBottom: 6 }}>
                ... SEARCHING...
              </div>
              <div style={{ fontFamily: 'Courier New, monospace', fontSize: 14, color: '#94A3B8' }}>
                kkhhhsshhh_ (tap a station frequency above)
              </div>
            </>
          )}
        </div>

        <div style={{ display: 'flex', gap: 10, justifyContent: 'center', flexWrap: 'wrap', marginTop: 14 }}>
          {allTuned && !secretOpen && (
            <button
              type="button"
              className="fm-btn"
              data-testid="fm-secret-btn"
              onClick={() => setSecretOpen(true)}
            >
              <Sparkles size={15} /> ✨ Secret station: 143.0
            </button>
          )}
          <button
            type="button"
            className="fm-btn is-ghost"
            data-testid="fm-replay"
            onClick={resetAll}
          >
            <RotateCcw size={14} /> <Radio size={14} /> Reset dial
          </button>
        </div>
      </div>
    </div>
  );
};
