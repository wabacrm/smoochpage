import React, { useEffect, useRef, useState } from 'react';
import { ArrowLeft, CheckCircle2, Heart, Lock, MailOpen, RotateCcw, Share2, Sparkles, Volume2, VolumeX } from 'lucide-react';
import type { TemplateExperienceProps } from '../types';
import {
  OPENWHEN_DEFAULT_DATA,
  type OpenWhenLetterItem,
  type OpenWhenMusicTrack,
  type OpenWhenThemeId,
} from './manifest';
import './openwhen.css';

export interface OpenWhenExperienceData {
  recipientName: string;
  senderName: string;
  theme: OpenWhenThemeId;
  introNote: string;
  closingNote: string;
  musicTrack: OpenWhenMusicTrack;
  letters: OpenWhenLetterItem[];
}

type OpenWhenStage = 'bundle' | 'board' | 'reading' | 'closing';

function startOpenWhenMusic(track: OpenWhenMusicTrack): () => void {
  if (track === 'silent' || typeof window === 'undefined') return () => {};
  const AudioCtx =
    window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!AudioCtx) return () => {};
  const ctx = new AudioCtx();
  const master = ctx.createGain();
  master.gain.value = 0.04;
  master.connect(ctx.destination);
  const notesMap: Record<Exclude<OpenWhenMusicTrack, 'silent'>, number[]> = {
    'warm-acoustic': [293.66, 369.99, 440.0, 587.33, 440.0, 369.99],
    'soft-piano': [261.63, 329.63, 392.0, 523.25, 392.0, 329.63],
    'rainy-lofi': [220.0, 261.63, 329.63, 392.0, 329.63, 261.63],
  };
  const notes = notesMap[track];
  let i = 0;
  const play = () => {
    if (ctx.state === 'suspended') void ctx.resume().catch(() => {});
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = track === 'warm-acoustic' ? 'triangle' : 'sine';
    osc.frequency.value = notes[i % notes.length];
    i++;
    const now = ctx.currentTime;
    g.gain.setValueAtTime(0.001, now);
    g.gain.exponentialRampToValueAtTime(0.75, now + 0.05);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.72);
    osc.connect(g);
    g.connect(master);
    osc.start(now);
    osc.stop(now + 0.78);
  };
  play();
  const id = window.setInterval(play, 820);
  return () => {
    window.clearInterval(id);
    void ctx.close().catch(() => {});
  };
}

export const OpenWhenExperience: React.FC<TemplateExperienceProps<OpenWhenExperienceData>> = ({
  data,
  mode,
  cardId,
  onShare,
  onReplay,
}) => {
  const recipient = (data.recipientName || 'Aanya').trim();
  const sender = (data.senderName || 'Kabir').trim();
  const theme: OpenWhenThemeId = data.theme || 'kraft';
  const letters = data.letters?.length ? data.letters : OPENWHEN_DEFAULT_DATA.letters;
  const storageKey = cardId && mode === 'published' ? `smooch_ow_opened_${cardId}` : null;

  const [stage, setStage] = useState<OpenWhenStage>('bundle');
  const [openedIds, setOpenedIds] = useState<string[]>(() => {
    if (!storageKey) return [];
    try {
      const raw = localStorage.getItem(storageKey);
      return raw ? (JSON.parse(raw) as string[]) : [];
    } catch {
      return [];
    }
  });
  const [confirmLetter, setConfirmLetter] = useState<OpenWhenLetterItem | null>(null);
  const [activeLetter, setActiveLetter] = useState<OpenWhenLetterItem | null>(null);
  const [replySent, setReplySent] = useState<string | null>(null);
  const [musicOn, setMusicOn] = useState(false);
  const stopMusicRef = useRef<(() => void) | null>(null);

  useEffect(() => {
    return () => {
      stopMusicRef.current?.();
      stopMusicRef.current = null;
    };
  }, []);

  const toggleMusic = (forceStart = false) => {
    if (data.musicTrack === 'silent') return;
    if (musicOn && !forceStart) {
      stopMusicRef.current?.();
      stopMusicRef.current = null;
      setMusicOn(false);
      return;
    }
    if (!stopMusicRef.current) {
      stopMusicRef.current = startOpenWhenMusic(data.musicTrack || 'warm-acoustic');
      setMusicOn(true);
    }
  };

  const markOpened = (id: string) => {
    setOpenedIds((prev) => {
      if (prev.includes(id)) return prev;
      const next = [...prev, id];
      if (storageKey) {
        try {
          localStorage.setItem(storageKey, JSON.stringify(next));
        } catch {
          // ignore
        }
      }
      return next;
    });
  };

  const isDateLocked = (l: OpenWhenLetterItem): boolean => {
    if (!l.unlockDate) return false;
    const today = new Date().toISOString().slice(0, 10);
    return l.unlockDate > today;
  };

  const handleOpenEnvelope = (l: OpenWhenLetterItem) => {
    if (isDateLocked(l)) return;
    if (openedIds.includes(l.id)) {
      setActiveLetter(l);
      setStage('reading');
      return;
    }
    setConfirmLetter(l);
  };

  const confirmBreakSeal = () => {
    if (!confirmLetter) return;
    markOpened(confirmLetter.id);
    setActiveLetter(confirmLetter);
    setConfirmLetter(null);
    setStage('reading');
  };

  const resetBundle = () => {
    setStage('bundle');
    setActiveLetter(null);
    setConfirmLetter(null);
    setReplySent(null);
    onReplay?.();
  };

  const quickReplies = [
    'I read every word',
    `${sender}, I am calling you right now`,
    'I miss you more',
    'Please write me more letters',
  ];

  return (
    <div className={`ow-root theme-${theme}`} data-testid="openwhen-experience">
      <div className={`ow-stage ${mode === 'preview' ? 'is-preview' : ''}`}>
        {stage === 'bundle' && (
          <div style={{ textAlign: 'center', width: '100%' }}>
            <div className="ow-kicker">OPEN WHEN LETTERS</div>
            <h1 className="ow-serif-title">{recipient},</h1>
            <p style={{ fontSize: 14.5, lineHeight: 1.6, maxWidth: 420, margin: '0 auto', opacity: 0.9 }}>
              {letters.length} sealed letters from <strong>{sender}</strong>. One for every kind of day.
            </p>

            <div className="ow-bundle-wrap">
              <div className="ow-ribbon-v" aria-hidden="true" />
              <div className="ow-ribbon-h" aria-hidden="true" />
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 10, fontWeight: 800, letterSpacing: '0.1em' }}>
                <span>OPEN WHEN</span>
                <span>♡ POST</span>
              </div>
              <div className="ow-bow-badge" aria-hidden="true">
                <Heart size={22} fill="#FFFFFF" color="#FFFFFF" />
              </div>
              <div style={{ fontSize: 12.5, fontWeight: 700, textAlign: 'right' }}>For {recipient}</div>
            </div>

            {data.introNote && (
              <p style={{ fontSize: 13.5, maxWidth: 400, margin: '0 auto 18px', opacity: 0.86 }}>
                {data.introNote}
              </p>
            )}

            <button
              type="button"
              className="ow-btn"
              data-testid="ow-untie-ribbon"
              onClick={() => {
                toggleMusic(true);
                setStage('board');
              }}
            >
              <span>Untie the ribbon</span>
            </button>
            <div style={{ fontSize: 12, marginTop: 10, opacity: 0.72 }}>Tied by hand, by {sender}</div>
          </div>
        )}

        {stage === 'board' && (
          <div style={{ width: '100%' }} data-testid="ow-letters-board">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
              <div>
                <div className="ow-kicker">LETTERS FOR {recipient.toUpperCase()}</div>
                <h2 className="ow-serif-title" style={{ fontSize: 28, marginBottom: 2 }}>
                  Choose an envelope
                </h2>
              </div>
              <span style={{ fontSize: 12.5, fontWeight: 700, opacity: 0.85 }}>
                {openedIds.length} / {letters.length} opened
              </span>
            </div>

            <div className="ow-grid">
              {letters.map((l) => {
                const isLocked = isDateLocked(l);
                const isOpened = openedIds.includes(l.id);
                return (
                  <button
                    key={l.id}
                    type="button"
                    className="ow-env-card"
                    disabled={isLocked}
                    data-testid={`ow-envelope-${l.id}`}
                    onClick={() => handleOpenEnvelope(l)}
                  >
                    <div>
                      <span
                        className={`ow-status-chip ${
                          isLocked ? 'is-locked' : isOpened ? 'is-opened' : 'is-sealed'
                        }`}
                      >
                        {isLocked ? (
                          <>
                            <Lock size={11} /> Opens {l.unlockDate}
                          </>
                        ) : isOpened ? (
                          <>
                            <MailOpen size={11} /> Opened
                          </>
                        ) : (
                          <>
                            <Heart size={11} /> Sealed
                          </>
                        )}
                      </span>
                    </div>
                    <div style={{ fontFamily: 'Cormorant Garamond, Georgia, serif', fontSize: 19, fontWeight: 700, lineHeight: 1.25, marginTop: 10 }}>
                      {l.prompt}
                    </div>
                    <div style={{ fontSize: 11, opacity: 0.65, marginTop: 8 }}>— {sender}</div>
                  </button>
                );
              })}
            </div>

            <div style={{ display: 'flex', justifyContent: 'center', gap: 10, flexWrap: 'wrap', marginTop: 8 }}>
              <button
                type="button"
                className="ow-btn"
                data-testid="ow-read-closing"
                onClick={() => setStage('closing')}
              >
                <Sparkles size={15} />
                <span>Read the last note</span>
              </button>
            </div>
          </div>
        )}

        {stage === 'reading' && activeLetter && (
          <div style={{ width: '100%' }} data-testid="ow-letter-view">
            <button
              type="button"
              className="ow-btn is-secondary"
              style={{ marginBottom: 14, minHeight: 38, padding: '8px 14px' }}
              onClick={() => setStage('board')}
            >
              <ArrowLeft size={14} />
              <span>Back to the letters</span>
            </button>

            <div className="ow-paper-sheet">
              <div className="ow-kicker" style={{ marginBottom: 6 }}>
                OPEN WHEN
              </div>
              <h2 className="ow-serif-title" style={{ fontSize: 28, marginBottom: 14 }}>
                {activeLetter.prompt}
              </h2>
              <p style={{ fontSize: 15, lineHeight: 1.75, whiteSpace: 'pre-wrap', margin: '0 0 22px' }}>
                {activeLetter.body}
              </p>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderTop: '1px dashed rgba(128,128,128,0.35)', paddingTop: 14 }}>
                <strong>With love, {sender}</strong>
                <button
                  type="button"
                  className="ow-btn"
                  data-testid="ow-fold-back"
                  onClick={() => setStage('board')}
                >
                  Fold it back
                </button>
              </div>
            </div>
          </div>
        )}

        {stage === 'closing' && (
          <div style={{ width: '100%' }} data-testid="ow-closing-view">
            <div className="ow-paper-sheet" style={{ textAlign: 'center' }}>
              <div className="ow-kicker">THE LAST NOTE</div>
              <h2 className="ow-serif-title" style={{ fontSize: 28 }}>
                Always yours, {recipient}
              </h2>
              <p style={{ fontSize: 15, lineHeight: 1.7, maxWidth: 460, margin: '10px auto 20px', whiteSpace: 'pre-wrap' }}>
                {data.closingNote || OPENWHEN_DEFAULT_DATA.closingNote}
              </p>

              <div style={{ marginBottom: 18 }}>
                <div style={{ fontSize: 12, fontWeight: 800, textTransform: 'uppercase', letterSpacing: '0.08em', marginBottom: 8, opacity: 0.75 }}>
                  Write back to {sender}
                </div>
                <div style={{ display: 'flex', gap: 8, justifyContent: 'center', flexWrap: 'wrap' }}>
                  {quickReplies.map((q) => (
                    <button
                      key={q}
                      type="button"
                      className="ow-btn is-secondary"
                      style={{ minHeight: 38, padding: '8px 14px', fontSize: 12.5 }}
                      onClick={() => setReplySent(q)}
                    >
                      {q}
                    </button>
                  ))}
                </div>
                {replySent && (
                  <div style={{ marginTop: 10, fontSize: 13, fontWeight: 700, color: '#15803D', display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                    <CheckCircle2 size={15} />
                    <span>Note saved for {sender}: “{replySent}”</span>
                  </div>
                )}
              </div>

              <div style={{ display: 'flex', gap: 10, justifyContent: 'center', flexWrap: 'wrap' }}>
                <button type="button" className="ow-btn is-secondary" onClick={() => setStage('board')}>
                  Back to letters
                </button>
                <button type="button" className="ow-btn" onClick={resetBundle}>
                  <RotateCcw size={15} />
                  <span>Replay</span>
                </button>
                {onShare && (
                  <button type="button" className="ow-btn" onClick={onShare}>
                    <Share2 size={15} />
                    <span>Share</span>
                  </button>
                )}
              </div>
            </div>
          </div>
        )}
      </div>

      {confirmLetter && (
        <div className="ow-modal-backdrop" role="dialog" aria-modal="true">
          <div className="ow-modal-card">
            <div style={{ fontSize: 11, fontWeight: 800, letterSpacing: '0.12em', textTransform: 'uppercase', color: '#9F1239' }}>
              BREAK WAX SEAL
            </div>
            <h3 style={{ fontFamily: 'Cormorant Garamond, Georgia, serif', fontSize: 25, margin: '8px 0' }}>
              {confirmLetter.prompt}
            </h3>
            <p style={{ fontSize: 13.5, color: '#4B5563', margin: '0 0 18px' }}>
              Once you break the wax seal, this envelope stays marked as opened. Ready to read it?
            </p>
            <div style={{ display: 'flex', gap: 10, justifyContent: 'center' }}>
              <button type="button" className="ow-btn is-secondary" onClick={() => setConfirmLetter(null)}>
                Not yet
              </button>
              <button type="button" className="ow-btn" data-testid="ow-confirm-open" onClick={confirmBreakSeal}>
                Yes, open it
              </button>
            </div>
          </div>
        </div>
      )}

      {mode === 'published' && data.musicTrack !== 'silent' && (
        <button
          type="button"
          className="ow-music-fab"
          onClick={() => toggleMusic(false)}
          aria-label={musicOn ? 'Mute music' : 'Play music'}
        >
          {musicOn ? <Volume2 size={18} /> : <VolumeX size={18} />}
        </button>
      )}
    </div>
  );
};
