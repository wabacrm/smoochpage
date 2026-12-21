import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Heart, RotateCcw, Share2, Volume2, VolumeX } from 'lucide-react';
import { triggerHaptic } from '../../creative/haptics';
import { sound } from '../../utils/sound';
import type { TemplateExperienceProps } from '../types';
import {
  BESTIEWORLD_DEFAULT_DATA,
  BESTIEWORLD_THEMES,
  type BestieWorldData,
} from './manifest';
import './bestieworld.css';

type Stage = 'welcome' | 'memories' | 'quiz' | 'jar' | 'hug';

function prefersReducedMotion(): boolean {
  return (
    typeof window !== 'undefined' &&
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches
  );
}

export const BestieWorldExperience: React.FC<TemplateExperienceProps> = ({
  data: rawData,
  mode = 'preview',
  onShare,
  onReplay,
}) => {
  const isDemo = mode !== 'published';
  const raw = (rawData || {}) as Partial<BestieWorldData>;
  const themeObj = BESTIEWORLD_THEMES[raw.theme || 'original'] ?? BESTIEWORLD_THEMES.original;

  const recipient = (raw.recipientName ?? (isDemo ? BESTIEWORLD_DEFAULT_DATA.recipientName : '')).trim();
  const sender = (raw.senderName ?? (isDemo ? BESTIEWORLD_DEFAULT_DATA.senderName : '')).trim();
  const welcomeLine = (raw.welcomeLine ?? (isDemo ? BESTIEWORLD_DEFAULT_DATA.welcomeLine : '')).trim();
  const closingMessage = (raw.closingMessage ?? (isDemo ? BESTIEWORLD_DEFAULT_DATA.closingMessage : '')).trim();

  const memories = useMemo(() => {
    if (Array.isArray(raw.memories) && raw.memories.length > 0) {
      return raw.memories.filter((m) => m && (m.title?.trim() || m.note?.trim()));
    }
    return isDemo ? BESTIEWORLD_DEFAULT_DATA.memories : [];
  }, [raw.memories, isDemo]);

  const quiz = useMemo(() => {
    if (Array.isArray(raw.quiz) && raw.quiz.length > 0) {
      return raw.quiz.filter((q) => q && q.question?.trim() && Array.isArray(q.options) && q.options.length > 0);
    }
    return isDemo ? BESTIEWORLD_DEFAULT_DATA.quiz : [];
  }, [raw.quiz, isDemo]);

  const jarNotes = useMemo(() => {
    if (Array.isArray(raw.jarNotes) && raw.jarNotes.length > 0) {
      return raw.jarNotes.map((n) => String(n || '').trim()).filter(Boolean);
    }
    return isDemo ? BESTIEWORLD_DEFAULT_DATA.jarNotes : [];
  }, [raw.jarNotes, isDemo]);

  const hasMusic = raw.musicTrack !== 'silent';
  const [muted, setMuted] = useState(!hasMusic);

  const [stage, setStage] = useState<Stage>('welcome');
  const [bandTied, setBandTied] = useState(false);
  const [threadHint, setThreadHint] = useState(false);

  const [openStubIdx, setOpenStubIdx] = useState<number | null>(null);
  const [visitedStubs, setVisitedStubs] = useState<number[]>([]);

  const [quizIdx, setQuizIdx] = useState(0);
  const [pickedOption, setPickedOption] = useState<number | null>(null);
  const [quizMisses, setQuizMisses] = useState(0);
  const [revealedAnswer, setRevealedAnswer] = useState(false);
  const [correctCount, setCorrectCount] = useState(0);

  const [jarOpen, setJarOpen] = useState(false);
  const [remainingNoteIdxs, setRemainingNoteIdxs] = useState<number[]>(() =>
    jarNotes.map((_, i) => i)
  );
  const [activeNoteText, setActiveNoteText] = useState<string | null>(null);
  const [noteUnfolded, setNoteUnfolded] = useState(false);
  const [drawnCount, setDrawnCount] = useState(0);

  const [hugCount, setHugCount] = useState(0);
  const [announcement, setAnnouncement] = useState('');

  const knobRef = useRef<HTMLDivElement | null>(null);
  const lineRef = useRef<HTMLDivElement | null>(null);
  const threadDragRef = useRef<{
    pointerId: number | null;
    startX: number;
    dx: number;
    rafId: number;
  }>({ pointerId: null, startX: 0, dx: 0, rafId: 0 });
  const hintTimerRef = useRef<number | null>(null);
  const advanceTimerRef = useRef<number | null>(null);

  useEffect(() => {
    sound.setMuted(muted);
  }, [muted]);

  useEffect(() => {
    setRemainingNoteIdxs(jarNotes.map((_, i) => i));
    setActiveNoteText(null);
    setNoteUnfolded(false);
    setDrawnCount(0);
  }, [jarNotes]);

  useEffect(() => {
    if (stage !== 'welcome' || bandTied || prefersReducedMotion()) {
      setThreadHint(false);
      return;
    }
    hintTimerRef.current = window.setTimeout(() => setThreadHint(true), 2000);
    return () => {
      if (hintTimerRef.current !== null) window.clearTimeout(hintTimerRef.current);
    };
  }, [stage, bandTied]);

  useEffect(() => {
    return () => {
      if (hintTimerRef.current !== null) window.clearTimeout(hintTimerRef.current);
      if (advanceTimerRef.current !== null) window.clearTimeout(advanceTimerRef.current);
      if (threadDragRef.current.rafId) cancelAnimationFrame(threadDragRef.current.rafId);
      sound.stopAmbient();
    };
  }, []);

  const firstAfterWelcome: Stage =
    memories.length > 0 ? 'memories' : quiz.length > 0 ? 'quiz' : jarNotes.length > 0 ? 'jar' : 'hug';

  const stageProgressPct = useMemo(() => {
    if (stage === 'welcome') return bandTied ? 22 : 6;
    if (stage === 'memories') return 42;
    if (stage === 'quiz') return 64;
    if (stage === 'jar') return 84;
    return 100;
  }, [stage, bandTied]);

  const completeBandTie = () => {
    if (bandTied) return;
    setBandTied(true);
    setThreadHint(false);
    if (!muted) sound.playFlip();
    triggerHaptic('pop');
    setAnnouncement('Friendship band tied.');
    advanceTimerRef.current = window.setTimeout(
      () => setStage(firstAfterWelcome),
      prefersReducedMotion() ? 80 : 380
    );
  };

  const handleThreadDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (bandTied || threadDragRef.current.pointerId !== null) return;
    setThreadHint(false);
    threadDragRef.current = { pointerId: e.pointerId, startX: e.clientX, dx: 0, rafId: 0 };
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // ignore
    }
    e.currentTarget.classList.add('is-dragging');
  };

  const handleThreadMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const st = threadDragRef.current;
    if (st.pointerId !== e.pointerId) return;
    st.dx = Math.max(0, Math.min(180, e.clientX - st.startX));
    if (!st.rafId) {
      st.rafId = requestAnimationFrame(() => {
        st.rafId = 0;
        if (knobRef.current) knobRef.current.style.transform = `translateX(${st.dx}px)`;
        if (lineRef.current) lineRef.current.style.width = `${st.dx}px`;
      });
    }
  };

  const finishThreadDrag = (e: React.PointerEvent<HTMLDivElement>, cancelled: boolean) => {
    const st = threadDragRef.current;
    if (st.pointerId !== e.pointerId) return;
    if (st.rafId) cancelAnimationFrame(st.rafId);
    const dx = st.dx;
    st.pointerId = null;
    st.dx = 0;
    st.rafId = 0;
    knobRef.current?.classList.remove('is-dragging');
    if (!cancelled && dx >= 115) {
      completeBandTie();
    } else {
      if (knobRef.current) knobRef.current.style.transform = 'translateX(0px)';
      if (lineRef.current) lineRef.current.style.width = '0px';
    }
  };

  const handleStubToggle = (idx: number) => {
    if (!muted) sound.playTap();
    triggerHaptic('tap');
    setOpenStubIdx((prev) => (prev === idx ? null : idx));
    setVisitedStubs((prev) => (prev.includes(idx) ? prev : [...prev, idx]));
  };

  const currentQ = quiz[quizIdx];

  const handleQuizStamp = (idx: number) => {
    if (!currentQ) return;
    setPickedOption(idx);
    if (idx === currentQ.correctIndex) {
      if (!revealedAnswer && pickedOption !== currentQ.correctIndex) {
        setCorrectCount((c) => c + 1);
      }
      if (!muted) sound.playFlip();
      triggerHaptic('pop');
      setAnnouncement('Stamped right answer.');
    } else {
      setQuizMisses((m) => m + 1);
      if (!muted) sound.playTap();
      triggerHaptic('tap');
      setAnnouncement('Not that one — try again or reveal the answer.');
    }
  };

  const handleNextQuestion = () => {
    setPickedOption(null);
    setQuizMisses(0);
    setRevealedAnswer(false);
    if (quizIdx + 1 < quiz.length) {
      setQuizIdx((i) => i + 1);
    } else {
      setStage(jarNotes.length > 0 ? 'jar' : 'hug');
    }
  };

  const handleDrawNote = () => {
    if (!jarOpen) {
      setJarOpen(true);
      if (!muted) sound.playFlip();
      triggerHaptic('tap');
      setAnnouncement('Jar lid opened.');
      return;
    }
    if (jarNotes.length === 0) return;

    let pool = remainingNoteIdxs;
    if (pool.length === 0) {
      pool = jarNotes.map((_, i) => i);
    }
    const nextIdx = pool[0];
    const nextPool = pool.slice(1);
    setRemainingNoteIdxs(nextPool);
    setActiveNoteText(jarNotes[nextIdx]);
    setNoteUnfolded(false);
    setDrawnCount((d) => Math.min(jarNotes.length, d + 1));
    if (!muted) sound.playTap();
    triggerHaptic('pop');
    setAnnouncement('Folded note drawn. Tap to unfold.');
  };

  const resetAll = () => {
    if (advanceTimerRef.current !== null) window.clearTimeout(advanceTimerRef.current);
    sound.stopAmbient();
    setStage('welcome');
    setBandTied(false);
    setOpenStubIdx(null);
    setVisitedStubs([]);
    setQuizIdx(0);
    setPickedOption(null);
    setQuizMisses(0);
    setRevealedAnswer(false);
    setCorrectCount(0);
    setJarOpen(false);
    setRemainingNoteIdxs(jarNotes.map((_, i) => i));
    setActiveNoteText(null);
    setNoteUnfolded(false);
    setDrawnCount(0);
    setHugCount(0);
    if (knobRef.current) knobRef.current.style.transform = 'translateX(0px)';
    if (lineRef.current) lineRef.current.style.width = '0px';
    onReplay?.();
  };

  return (
    <div
      className="bw-root"
      style={{
        background: themeObj.bg,
        ['--bw-accent' as string]: themeObj.accent,
      }}
      data-testid="bestieworld-experience"
    >
      <div className="bw-sr-only" aria-live="polite">{announcement}</div>

      <div className="bw-topbar">
        {hasMusic && (
          <button
            type="button"
            className="bw-icon-btn"
            aria-label={muted ? 'Unmute sounds' : 'Mute sounds'}
            aria-pressed={muted}
            onClick={() => setMuted((m) => !m)}
          >
            {muted ? <VolumeX size={18} /> : <Volume2 size={18} />}
          </button>
        )}
      </div>

      <div className={`bw-stage ${mode === 'preview' ? 'is-preview' : ''}`}>
        {stage === 'welcome' && (
          <div className="bw-card" data-testid="bw-welcome-stage">
            <div className="bw-ticket-stage">
              <div className="bw-ticket">
                <div className="bw-ticket-hole" aria-hidden="true" />
                <div style={{ fontSize: 10.5, fontWeight: 800, letterSpacing: '0.16em', textTransform: 'uppercase', color: themeObj.accent }}>
                  Desk Drawer · Evidence #01
                </div>
                <h1 className="bw-heading" style={{ fontSize: 34, marginTop: 6 }}>
                  {recipient ? `For ${recipient}` : 'For My Bestie'}
                </h1>
                {welcomeLine && (
                  <p style={{ fontSize: 14, color: '#475569', margin: '8px 0 0', lineHeight: 1.5, overflowWrap: 'anywhere' }}>
                    {welcomeLine}
                  </p>
                )}
                {sender && (
                  <div style={{ fontSize: 12.5, fontWeight: 700, color: themeObj.accent, marginTop: 12 }}>
                    — {sender}
                  </div>
                )}
              </div>

              <div className="bw-thread-track">
                <div ref={lineRef} className="bw-thread-line" style={{ width: bandTied ? 180 : 0 }} />
                <div
                  ref={knobRef}
                  role="button"
                  tabIndex={0}
                  data-haptics="custom"
                  data-testid="bw-thread-knob"
                  aria-label="Pull thread to tie friendship band"
                  className={`bw-thread-knob ${threadHint ? 'is-hinting' : ''}`}
                  onPointerDown={handleThreadDown}
                  onPointerMove={handleThreadMove}
                  onPointerUp={(e) => finishThreadDrag(e, false)}
                  onPointerCancel={(e) => finishThreadDrag(e, true)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      completeBandTie();
                    }
                  }}
                >
                  →
                </div>
                <span className="bw-thread-label">
                  {bandTied ? 'Band tied!' : 'Pull thread to tie band'}
                </span>
              </div>
            </div>

            <button
              type="button"
              className="bw-btn"
              data-testid="bw-enter-btn"
              onClick={completeBandTie}
            >
              Tie band & open drawer
            </button>
          </div>
        )}

        {stage === 'memories' && (
          <div className="bw-card" data-testid="bw-memories-stage">
            <h2 className="bw-heading">Ticket Stubs from Us</h2>
            <p style={{ fontSize: 13, color: '#475569', margin: 0 }}>
              Pull any stub to read the note inside. ({visitedStubs.length}/{memories.length} read)
            </p>

            <div className="bw-stub-stack">
              {memories.map((m, idx) => {
                const isOpen = openStubIdx === idx;
                return (
                  <button
                    key={m.id || idx}
                    type="button"
                    className={`bw-stub ${isOpen ? 'is-open' : ''}`}
                    data-testid={`bw-stub-${idx}`}
                    aria-expanded={isOpen}
                    onClick={() => handleStubToggle(idx)}
                  >
                    {m.date && <div className="bw-stub-date">{m.date}</div>}
                    <div className="bw-stub-title">{m.title}</div>
                    {isOpen && <div className="bw-stub-note">{m.note}</div>}
                  </button>
                );
              })}
            </div>

            <div className="bw-controls">
              <button
                type="button"
                className="bw-btn"
                data-testid="bw-to-quiz"
                onClick={() => setStage(quiz.length > 0 ? 'quiz' : jarNotes.length > 0 ? 'jar' : 'hug')}
              >
                {quiz.length > 0 ? 'Play the Stamp Quiz →' : jarNotes.length > 0 ? 'Open Thank-You Jar →' : 'See Final Note →'}
              </button>
            </div>
          </div>
        )}

        {stage === 'quiz' && currentQ && (
          <div className="bw-card" data-testid="bw-quiz-stage">
            <div style={{ fontSize: 11.5, fontWeight: 800, color: themeObj.accent, marginBottom: 6, textTransform: 'uppercase', letterSpacing: '0.08em' }}>
              Stamp Check {quizIdx + 1} of {quiz.length}
            </div>
            <h2 className="bw-heading" style={{ fontSize: 25, marginBottom: 14 }}>
              {currentQ.question}
            </h2>

            <div style={{ display: 'grid', gap: 8, marginBottom: 12 }}>
              {currentQ.options.map((opt, idx) => {
                const isPicked = pickedOption === idx;
                const isCorrectOpt = idx === currentQ.correctIndex;
                const showAsCorrect = (isPicked && isCorrectOpt) || (revealedAnswer && isCorrectOpt);
                const showAsMiss = isPicked && !isCorrectOpt && !revealedAnswer;
                return (
                  <button
                    key={idx}
                    type="button"
                    data-testid={`bw-opt-${idx}`}
                    className={`bw-quiz-opt ${showAsCorrect ? 'is-correct' : ''} ${showAsMiss ? 'is-miss' : ''}`}
                    onClick={() => handleQuizStamp(idx)}
                  >
                    {opt}
                    {showAsCorrect && <span className="bw-stamp-mark">TRUE</span>}
                    {showAsMiss && <span className="bw-stamp-mark">TRY</span>}
                  </button>
                );
              })}
            </div>

            {pickedOption !== null && pickedOption !== currentQ.correctIndex && !revealedAnswer && (
              <div style={{ fontSize: 13, color: '#92400e', marginBottom: 10 }}>
                Close! Want to stamp another guess, or peek at the answer?
              </div>
            )}

            <div className="bw-controls">
              {quizMisses > 0 && !revealedAnswer && pickedOption !== currentQ.correctIndex && (
                <button
                  type="button"
                  className="bw-btn is-ghost"
                  data-testid="bw-reveal-answer"
                  onClick={() => {
                    setRevealedAnswer(true);
                    setAnnouncement('Answer revealed.');
                  }}
                >
                  Reveal answer
                </button>
              )}
              <button
                type="button"
                className="bw-btn"
                data-testid="bw-next-q"
                onClick={handleNextQuestion}
              >
                {quizIdx + 1 < quiz.length ? 'Next question →' : jarNotes.length > 0 ? 'Open Thank-You Jar →' : 'Final Hug →'}
              </button>
            </div>
          </div>
        )}

        {stage === 'jar' && (
          <div className="bw-card" data-testid="bw-jar-stage">
            {quiz.length > 0 && (
              <div style={{ fontSize: 11.5, fontWeight: 800, color: themeObj.accent, marginBottom: 4, textTransform: 'uppercase', letterSpacing: '0.08em' }}>
                {correctCount}/{quiz.length} Stamps Matched
              </div>
            )}
            <h2 className="bw-heading">The Thank-You Jar</h2>
            <p style={{ fontSize: 13, color: '#475569', margin: '0 0 8px' }}>
              {jarOpen
                ? `Tap the jar to pull a folded note (${drawnCount}/${jarNotes.length} seen).`
                : 'Tap the lid to twist open the jar.'}
            </p>

            <div className="bw-jar-wrap">
              <button
                type="button"
                className={`bw-jar-lid-btn ${jarOpen ? 'is-open' : ''}`}
                data-testid="bw-jar-lid"
                aria-label={jarOpen ? 'Jar lid is open' : 'Open jar lid'}
                onClick={() => {
                  setJarOpen(true);
                  if (!muted) sound.playFlip();
                  triggerHaptic('tap');
                }}
              >
                {jarOpen ? 'Open' : 'Twist Lid'}
              </button>
              <button
                type="button"
                className="bw-jar-body"
                data-testid="bw-jar-btn"
                aria-label="Draw a folded thank-you note from the jar"
                onClick={handleDrawNote}
              >
                <div className="bw-jar-chits" aria-hidden="true">
                  {Array.from({ length: Math.min(6, Math.max(1, remainingNoteIdxs.length)) }).map((_, i) => (
                    <span key={i} className="bw-chit" />
                  ))}
                </div>
                <span style={{ fontSize: 11.5, fontWeight: 800, color: themeObj.accent, marginTop: 6 }}>
                  {jarOpen ? 'Draw a note' : 'Open lid first'}
                </span>
              </button>
            </div>

            {activeNoteText && (
              <div className="bw-note-card" data-testid="bw-jar-note">
                {noteUnfolded ? (
                  <div className="bw-note-text">{activeNoteText}</div>
                ) : (
                  <button
                    type="button"
                    className="bw-note-folded"
                    style={{ width: '100%', background: 'none', border: 'none', padding: 0 }}
                    data-testid="bw-unfold-note"
                    onClick={() => {
                      setNoteUnfolded(true);
                      if (!muted) sound.playFlip();
                      triggerHaptic('tap');
                    }}
                  >
                    <span>Folded note waiting</span>
                    <span style={{ color: themeObj.accent }}>Unfold →</span>
                  </button>
                )}
              </div>
            )}

            <div className="bw-controls">
              {memories.length > 0 && (
                <button type="button" className="bw-btn is-ghost" onClick={() => setStage('memories')}>
                  Revisit stubs
                </button>
              )}
              <button
                type="button"
                className="bw-btn"
                data-testid="bw-to-hug"
                onClick={() => setStage('hug')}
              >
                Final Hug →
              </button>
            </div>
          </div>
        )}

        {stage === 'hug' && (
          <div className="bw-card" data-testid="bw-hug-stage">
            <div style={{ width: 64, height: 12, margin: '0 auto 12px', borderRadius: 999, background: themeObj.accent, opacity: 0.9 }} aria-hidden="true" />
            <Heart size={32} color={themeObj.accent} fill={themeObj.accent} style={{ marginBottom: 8 }} />
            <h2 className="bw-heading" style={{ fontSize: 30 }}>
              {recipient ? `Always here, ${recipient}` : 'Bestie Hug'}
            </h2>
            {closingMessage && (
              <p style={{ fontSize: 14.5, lineHeight: 1.65, color: '#334155', margin: '8px 0 14px', whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }}>
                {closingMessage}
              </p>
            )}
            {sender && (
              <div style={{ fontSize: 13, fontWeight: 700, color: themeObj.accent, marginBottom: 14 }}>
                — {sender}
              </div>
            )}

            <div className="bw-controls">
              <button
                type="button"
                className="bw-btn"
                data-testid="bw-send-hug"
                onClick={() => {
                  setHugCount((c) => c + 1);
                  if (!muted) sound.playWaxBreak();
                  triggerHaptic('heart');
                }}
              >
                Send Hug Back ({hugCount})
              </button>
              {memories.length > 0 && (
                <button type="button" className="bw-btn is-ghost" onClick={() => setStage('memories')}>
                  Revisit stubs
                </button>
              )}
              <button
                type="button"
                className="bw-btn is-ghost"
                data-testid="bw-replay"
                onClick={resetAll}
              >
                <RotateCcw size={14} /> Replay
              </button>
              {onShare && (
                <button type="button" className="bw-btn is-ghost" onClick={onShare}>
                  <Share2 size={14} /> Share
                </button>
              )}
            </div>
          </div>
        )}
      </div>

      {/* Persistent friendship band progress indicator */}
      {bandTied && (
        <div className="bw-band-dock" data-testid="bw-band-dock" aria-label={`Friendship band progress ${stageProgressPct}%`}>
          <div className="bw-band-braid">
            <div className="bw-band-fill" style={{ width: `${stageProgressPct}%` }} />
          </div>
          <span className="bw-band-text">{stageProgressPct}%</span>
        </div>
      )}
    </div>
  );
};
