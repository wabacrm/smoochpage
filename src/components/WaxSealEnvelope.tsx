import React, { useState } from 'react';
import { Lock } from 'lucide-react';
import type { LanguageMode } from '../types/card';
import { sound } from '../utils/sound';

interface WaxSealEnvelopeProps {
  toName: string;
  fromName: string;
  headline: string;
  subline: string;
  lang: LanguageMode;
  passcode?: string;
  passcodeHint?: string;
  onOpen: () => void;
}

export const WaxSealEnvelope: React.FC<WaxSealEnvelopeProps> = ({
  toName,
  fromName,
  headline,
  subline,
  lang,
  passcode,
  passcodeHint,
  onOpen,
}) => {
  const [breaking, setBreaking] = useState(false);
  const [pinInput, setPinInput] = useState('');
  const [pinError, setPinError] = useState(false);
  const [unlocked, setUnlocked] = useState(!passcode);

  const handleUnlock = (e: React.FormEvent) => {
    e.preventDefault();
    if (!passcode) {
      setUnlocked(true);
      return;
    }
    if (pinInput.trim().toLowerCase() === passcode.trim().toLowerCase()) {
      sound.playFlip();
      setUnlocked(true);
      setPinError(false);
    } else {
      sound.playTap();
      setPinError(true);
    }
  };

  const handleBreakSeal = () => {
    if (!unlocked || breaking) return;
    sound.playWaxBreak();
    setBreaking(true);
    window.setTimeout(() => {
      onOpen();
    }, 650);
  };

  return (
    <div className="env-stage">
      <div className="env-to-pill">
        {lang === 'hinglish' ? `${toName} ke liye ✨` : `For ${toName} ✨`}
      </div>
      <h1 className="env-headline">{headline}</h1>
      <p className="env-subline">
        <strong>{fromName}</strong> {subline}
      </p>

      {!unlocked ? (
        <form className="pin-lock-card" onSubmit={handleUnlock}>
          <div className="pin-lock-icon">
            <Lock size={22} />
          </div>
          <h3>{lang === 'hinglish' ? 'Secret Lock 🔐' : 'Secret Passcode 🔐'}</h3>
          {passcodeHint && (
            <p className="pin-hint">
              {lang === 'hinglish' ? 'Hint:' : 'Hint:'} <em>{passcodeHint}</em>
            </p>
          )}
          <input
            type="text"
            className={`pin-input ${pinError ? 'error' : ''}`}
            placeholder={lang === 'hinglish' ? 'Passcode likho...' : 'Enter secret passcode...'}
            value={pinInput}
            onChange={(e) => {
              setPinInput(e.target.value);
              setPinError(false);
            }}
          />
          {pinError && (
            <p className="pin-err-msg">
              {lang === 'hinglish' ? 'Galat code! Dobara try karo 🥺' : 'Not quite! Try again 🥺'}
            </p>
          )}
          <button type="submit" className="btn primary full">
            {lang === 'hinglish' ? 'Envelope Unlock Karo 🔓' : 'Unlock Envelope 🔓'}
          </button>
        </form>
      ) : (
        <div
          className={`kraft-envelope ${breaking ? 'is-breaking' : ''}`}
          onClick={handleBreakSeal}
          role="button"
          tabIndex={0}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') handleBreakSeal();
          }}
        >
          <div className="env-flap" />
          <div className="env-body">
            <div className="env-stamp">POST 💌</div>
            <div className="env-address">
              <span>To: {toName}</span>
              <span>From: {fromName}</span>
            </div>
          </div>
          <div className="wax-seal">
            <span className="wax-heart">❤</span>
          </div>
        </div>
      )}

      {unlocked && (
        <p className="tap-hint">
          {lang === 'hinglish' ? '👆 Seal pe tap karo kholne ke liye' : '👆 Tap the wax seal to open'}
        </p>
      )}
    </div>
  );
};
