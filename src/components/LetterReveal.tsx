import React, { useEffect, useState } from 'react';
import type { LanguageMode, SenderPersona } from '../types/card';
import { PersonaAvatar } from './Illustrations';

interface LetterRevealProps {
  toName: string;
  fromName: string;
  message: string;
  persona: SenderPersona;
  photoDataUrl?: string;
  lang: LanguageMode;
  onContinue: () => void;
  continueLabel?: string;
}

export const LetterReveal: React.FC<LetterRevealProps> = ({
  toName,
  fromName,
  message,
  persona,
  photoDataUrl,
  lang,
  onContinue,
  continueLabel,
}) => {
  const [displayed, setDisplayed] = useState('');
  const [doneTyping, setDoneTyping] = useState(false);

  useEffect(() => {
    setDisplayed('');
    setDoneTyping(false);
    let idx = 0;
    const timer = window.setInterval(() => {
      idx++;
      setDisplayed(message.slice(0, idx));
      if (idx >= message.length) {
        window.clearInterval(timer);
        setDoneTyping(true);
      }
    }, 22);
    return () => window.clearInterval(timer);
  }, [message]);

  return (
    <div className="letter-reveal-wrap">
      <div className="paper-note-card">
        <div className="paper-tape" />
        <div className="paper-header">
          <PersonaAvatar persona={persona} mood="love" size={46} />
          <div>
            <div className="paper-to">
              {lang === 'hinglish' ? `Pyaare ${toName},` : `Dear ${toName},`}
            </div>
            <div className="paper-meta">
              {lang === 'hinglish' ? 'Dil se likha hai 💌' : 'Written with love 💌'}
            </div>
          </div>
        </div>

        {photoDataUrl && (
          <div className="polaroid-frame">
            <img src={photoDataUrl} alt="Attached memory" className="polaroid-img" />
            <span className="polaroid-caption">
              {fromName} & {toName} ✨
            </span>
          </div>
        )}

        <p
          className="paper-handwritten"
          onClick={() => {
            setDisplayed(message);
            setDoneTyping(true);
          }}
        >
          {displayed}
          {!doneTyping && <span className="typing-cursor">|</span>}
        </p>

        <div className="paper-signoff">
          — {fromName} 🤍
        </div>
      </div>

      <button type="button" className="btn primary full" onClick={onContinue}>
        {continueLabel ?? (lang === 'hinglish' ? 'Aage chalo →' : 'Continue →')}
      </button>
    </div>
  );
};
