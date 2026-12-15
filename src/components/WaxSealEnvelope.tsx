import React, { useEffect, useRef, useState } from 'react';
import { Eye, EyeOff, Lock } from 'lucide-react';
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
  isLocked?: boolean;
  onVerifyPasscode?: (pin: string) => Promise<{ ok: boolean; error?: string }>;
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
  isLocked,
  onVerifyPasscode,
  onOpen,
}) => {
  const requiresServerUnlock = Boolean(isLocked && onVerifyPasscode);
  const requiresLock = requiresServerUnlock || Boolean(passcode);

  const [breaking, setBreaking] = useState(false);
  const [pinInput, setPinInput] = useState('');
  const [showPin, setShowPin] = useState(false);
  const [pinError, setPinError] = useState<string | null>(null);
  const [verifying, setVerifying] = useState(false);
  const [unlocked, setUnlocked] = useState(!requiresLock);
  const openTimerRef = useRef<number | null>(null);

  useEffect(() => {
    setUnlocked(!(Boolean(isLocked && onVerifyPasscode) || Boolean(passcode)));
  }, [isLocked, onVerifyPasscode, passcode]);

  useEffect(() => {
    return () => {
      if (openTimerRef.current !== null) {
        window.clearTimeout(openTimerRef.current);
      }
    };
  }, []);

  const handleUnlock = async (e: React.FormEvent) => {
    e.preventDefault();
    if (verifying) return;

    const trimmed = pinInput.trim();
    if (!trimmed) {
      sound.playTap();
      setPinError(
        lang === 'hinglish' ? 'Passcode likho pehle 🥺' : 'Please enter the secret passcode.'
      );
      return;
    }

    if (requiresServerUnlock && onVerifyPasscode) {
      setVerifying(true);
      setPinError(null);
      try {
        const result = await onVerifyPasscode(trimmed);
        if (result.ok) {
          sound.playFlip();
          setUnlocked(true);
          setPinError(null);
        } else {
          sound.playTap();
          setPinError(
            result.error ||
              (lang === 'hinglish' ? 'Galat code! Dobara try karo 🥺' : 'Incorrect passcode. Please try again.')
          );
        }
      } catch {
        sound.playTap();
        setPinError('Network error. Please check your connection and try again.');
      } finally {
        setVerifying(false);
      }
      return;
    }

    if (!passcode) {
      setUnlocked(true);
      return;
    }

    if (trimmed.toLowerCase() === passcode.trim().toLowerCase()) {
      sound.playFlip();
      setUnlocked(true);
      setPinError(null);
    } else {
      sound.playTap();
      setPinError(lang === 'hinglish' ? 'Galat code! Dobara try karo 🥺' : 'Not quite! Try again 🥺');
    }
  };

  const handleBreakSeal = () => {
    if (!unlocked || breaking) return;
    sound.playWaxBreak();
    setBreaking(true);
    openTimerRef.current = window.setTimeout(() => {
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
          <div style={{ position: 'relative', width: '100%' }}>
            <input
              type={showPin ? 'text' : 'password'}
              autoComplete="off"
              aria-label={lang === 'hinglish' ? 'Secret passcode' : 'Secret passcode'}
              className={`pin-input ${pinError ? 'error' : ''}`}
              style={{ paddingRight: 40 }}
              placeholder={lang === 'hinglish' ? 'Passcode likho...' : 'Enter secret passcode...'}
              value={pinInput}
              disabled={verifying}
              onChange={(e) => {
                setPinInput(e.target.value);
                setPinError(null);
              }}
            />
            <button
              type="button"
              aria-label={showPin ? 'Hide passcode' : 'Show passcode'}
              onClick={() => setShowPin((v) => !v)}
              style={{
                position: 'absolute',
                right: 10,
                top: '50%',
                transform: 'translateY(-50%)',
                background: 'none',
                border: 'none',
                cursor: 'pointer',
                color: 'var(--mute)',
                padding: 4,
                display: 'inline-flex',
              }}
            >
              {showPin ? <EyeOff size={16} /> : <Eye size={16} />}
            </button>
          </div>
          {pinError && <p className="pin-err-msg" role="alert">{pinError}</p>}
          <button type="submit" className="btn primary full" disabled={verifying}>
            {verifying
              ? lang === 'hinglish'
                ? 'Verify ho raha hai…'
                : 'Verifying…'
              : lang === 'hinglish'
              ? 'Envelope Unlock Karo 🔓'
              : 'Unlock Envelope 🔓'}
          </button>
        </form>
      ) : (
        <div
          className={`kraft-envelope ${breaking ? 'is-breaking' : ''}`}
          onClick={handleBreakSeal}
          role="button"
          tabIndex={0}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              handleBreakSeal();
            }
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
