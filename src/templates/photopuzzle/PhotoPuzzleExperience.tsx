import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  Eye,
  Heart,
  HelpCircle,
  RefreshCw,
  RotateCcw,
  Share2,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { triggerHaptic } from '../../creative/haptics';
import { sound } from '../../utils/sound';
import type { TemplateExperienceProps } from '../types';
import {
  DEFAULT_PUZZLE_ARTWORK_SVG,
  PHOTOPUZZLE_DEFAULT_DATA,
  PHOTOPUZZLE_THEMES,
  type PhotoPuzzleGridSize,
  type PhotoPuzzleMusicTrack,
  type PhotoPuzzleThemeId,
} from './manifest';
import './photopuzzle.css';

export interface PhotoPuzzleExperienceData {
  recipientName: string;
  senderName: string;
  theme: PhotoPuzzleThemeId;
  gridSize: PhotoPuzzleGridSize;
  photoUrl: string;
  placeDate: string;
  introLine: string;
  storyNote: string;
  question: string;
  yesLabel: string;
  noLabel: string;
  finalReply: string;
  musicTrack: PhotoPuzzleMusicTrack;
}

type PuzzleStage = 'gate' | 'puzzle' | 'story' | 'question' | 'finale';
type ChoiceOutcome = 'yes' | 'no' | null;

function makeShuffledTiles(n: number): number[] {
  const arr = Array.from({ length: n }, (_, i) => i);
  for (let i = n - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  if (arr.every((v, idx) => v === idx) && n >= 2) {
    [arr[0], arr[1]] = [arr[1], arr[0]];
  }
  return arr;
}

function prefersReducedMotion(): boolean {
  return (
    typeof window !== 'undefined' &&
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches
  );
}

export const PhotoPuzzleExperience: React.FC<TemplateExperienceProps<PhotoPuzzleExperienceData>> = ({
  data,
  mode,
  onShare,
  onReplay,
}) => {
  const isDemo = mode !== 'published';
  const recipient = (data.recipientName || (isDemo ? PHOTOPUZZLE_DEFAULT_DATA.recipientName : '')).trim();
  const sender = (data.senderName || (isDemo ? PHOTOPUZZLE_DEFAULT_DATA.senderName : '')).trim();
  const introLine = (data.introLine ?? (isDemo ? PHOTOPUZZLE_DEFAULT_DATA.introLine : '')).trim();
  const placeDate = (data.placeDate ?? (isDemo ? PHOTOPUZZLE_DEFAULT_DATA.placeDate : '')).trim();
  const storyNote = (data.storyNote ?? (isDemo ? PHOTOPUZZLE_DEFAULT_DATA.storyNote : '')).trim();
  const question = (data.question ?? (isDemo ? PHOTOPUZZLE_DEFAULT_DATA.question : '')).trim();
  const yesLabel = (data.yesLabel || (isDemo ? PHOTOPUZZLE_DEFAULT_DATA.yesLabel : 'Yes')).trim();
  const noLabel = (data.noLabel || (isDemo ? PHOTOPUZZLE_DEFAULT_DATA.noLabel : 'Maybe later')).trim();
  const finalReply = (data.finalReply ?? (isDemo ? PHOTOPUZZLE_DEFAULT_DATA.finalReply : '')).trim();

  const gridSize: PhotoPuzzleGridSize = [9, 16, 25].includes(data.gridSize) ? data.gridSize : 9;
  const cols = Math.round(Math.sqrt(gridSize));
  const rawPhotoUrl = (data.photoUrl || '').trim();
  const imgSrc = rawPhotoUrl || DEFAULT_PUZZLE_ARTWORK_SVG;
  const themeObj = PHOTOPUZZLE_THEMES.find((t) => t.id === data.theme) ?? PHOTOPUZZLE_THEMES[0];
  const hasMusic = data.musicTrack !== 'silent';

  const [stage, setStage] = useState<PuzzleStage>('gate');
  const [tiles, setTiles] = useState<number[]>(() => makeShuffledTiles(gridSize));
  const [selectedIdx, setSelectedIdx] = useState<number | null>(null);
  const [dropTargetIdx, setDropTargetIdx] = useState<number | null>(null);
  const [moves, setMoves] = useState(0);
  const [misses, setMisses] = useState(0);
  const [showHelpBoost, setShowHelpBoost] = useState(false);

  const [timedPeek, setTimedPeek] = useState(false);
  const [holdPeek, setHoldPeek] = useState(false);
  const peeking = timedPeek || holdPeek;

  const [sleeveHinting, setSleeveHinting] = useState(false);
  const [sleeveExtracted, setSleeveExtracted] = useState(false);
  const [glossTiles, setGlossTiles] = useState<number[]>([]);
  const [printFlipped, setPrintFlipped] = useState(false);
  const [choice, setChoice] = useState<ChoiceOutcome>(null);
  const [announcement, setAnnouncement] = useState('');
  const [muted, setMuted] = useState(!hasMusic);

  const [imgAttempt, setImgAttempt] = useState(0);
  const [imgStatus, setImgStatus] = useState<'loading' | 'loaded' | 'error'>('loading');
  const [naturalRatio, setNaturalRatio] = useState<number>(1);

  const gridRef = useRef<HTMLDivElement | null>(null);
  const tileRefs = useRef<(HTMLButtonElement | null)[]>([]);
  const sleevePullRef = useRef<HTMLDivElement | null>(null);
  const sleeveStateRef = useRef<{
    pointerId: number | null;
    startY: number;
    currentDy: number;
    rafId: number;
  }>({ pointerId: null, startY: 0, currentDy: 0, rafId: 0 });
  const dragStateRef = useRef<{
    pointerId: number | null;
    fromIdx: number | null;
    startX: number;
    startY: number;
    curX: number;
    curY: number;
    moved: boolean;
    rafId: number;
    hoverIdx: number | null;
  }>({
    pointerId: null,
    fromIdx: null,
    startX: 0,
    startY: 0,
    curX: 0,
    curY: 0,
    moved: false,
    rafId: 0,
    hoverIdx: null,
  });

  const justDraggedRef = useRef(false);
  const solveTriggeredRef = useRef(false);
  const solveTimerRef = useRef<number | null>(null);
  const peekTimerRef = useRef<number | null>(null);
  const glossTimerRef = useRef<number | null>(null);
  const sleeveExtractTimerRef = useRef<number | null>(null);
  const hintIdleTimerRef = useRef<number | null>(null);

  const clearTimer = (ref: React.MutableRefObject<number | null>) => {
    if (ref.current !== null) {
      window.clearTimeout(ref.current);
      ref.current = null;
    }
  };

  // Sync mute state cleanly with sound engine & track changes
  useEffect(() => {
    sound.setMuted(muted);
  }, [muted]);

  useEffect(() => {
    return () => {
      clearTimer(solveTimerRef);
      clearTimer(peekTimerRef);
      clearTimer(glossTimerRef);
      clearTimer(sleeveExtractTimerRef);
      clearTimer(hintIdleTimerRef);
      if (dragStateRef.current.rafId) cancelAnimationFrame(dragStateRef.current.rafId);
      if (sleeveStateRef.current.rafId) cancelAnimationFrame(sleeveStateRef.current.rafId);
      sound.stopAmbient();
    };
  }, []);

  // Reset board when configured gridSize or image changes
  useEffect(() => {
    clearTimer(solveTimerRef);
    clearTimer(peekTimerRef);
    clearTimer(glossTimerRef);
    solveTriggeredRef.current = false;
    setTiles(makeShuffledTiles(gridSize));
    setSelectedIdx(null);
    setDropTargetIdx(null);
    setMoves(0);
    setMisses(0);
    setTimedPeek(false);
    setHoldPeek(false);
    setGlossTiles([]);
    setImgStatus('loading');
  }, [gridSize, imgSrc, imgAttempt]);

  // Subtle ~2s rest hint on the sleeve pull before first touch
  useEffect(() => {
    if (stage !== 'gate' || sleeveExtracted) {
      setSleeveHinting(false);
      return;
    }
    if (prefersReducedMotion()) return;
    hintIdleTimerRef.current = window.setTimeout(() => {
      setSleeveHinting(true);
    }, 2000);
    return () => clearTimer(hintIdleTimerRef);
  }, [stage, sleeveExtracted]);

  // Boost accessible help after inactivity (~12s) on the puzzle board
  useEffect(() => {
    if (stage !== 'puzzle' || moves > 0) return;
    const t = window.setTimeout(() => setShowHelpBoost(true), 12000);
    return () => window.clearTimeout(t);
  }, [stage, moves]);

  // End hold-to-peek if tab hides or window loses focus
  useEffect(() => {
    const endPeek = () => setHoldPeek(false);
    const onVisibility = () => {
      if (document.hidden) {
        setHoldPeek(false);
        sound.stopAmbient();
      }
    };
    window.addEventListener('blur', endPeek);
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      window.removeEventListener('blur', endPeek);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, []);

  const correctCount = useMemo(() => tiles.filter((v, i) => v === i).length, [tiles]);
  const isSolved = correctCount === gridSize;

  const ensureAudioReady = useCallback(() => {
    if (!muted && hasMusic) {
      sound.playTap();
    }
  }, [muted, hasMusic]);

  const extractSleeve = useCallback(() => {
    if (sleeveExtracted) return;
    clearTimer(hintIdleTimerRef);
    setSleeveHinting(false);
    setSleeveExtracted(true);
    if (!muted) sound.playFlip();
    triggerHaptic('pop');
    setAnnouncement('Photo removed from sleeve. Puzzle ready.');
    const delay = prefersReducedMotion() ? 60 : 520;
    sleeveExtractTimerRef.current = window.setTimeout(() => {
      setStage('puzzle');
    }, delay);
  }, [sleeveExtracted, muted]);

  const handleSleevePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (sleeveExtracted || sleeveStateRef.current.pointerId !== null) return;
    clearTimer(hintIdleTimerRef);
    setSleeveHinting(false);
    sleeveStateRef.current = {
      pointerId: e.pointerId,
      startY: e.clientY,
      currentDy: 0,
      rafId: 0,
    };
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // ignore
    }
    e.currentTarget.classList.add('is-dragging');
  };

  const handleSleevePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const st = sleeveStateRef.current;
    if (st.pointerId !== e.pointerId) return;
    const rawDy = e.clientY - st.startY;
    // Allow upward slide up to -130px and slight downward resistance
    st.currentDy = Math.max(-130, Math.min(18, rawDy));
    if (!st.rafId) {
      st.rafId = requestAnimationFrame(() => {
        st.rafId = 0;
        const el = sleevePullRef.current;
        if (el) {
          el.style.transform = `translate3d(0, ${st.currentDy}px, 0) rotate(${(-1.5 + Math.abs(st.currentDy) * 0.012).toFixed(2)}deg)`;
        }
      });
    }
  };

  const finishSleeveGesture = (e: React.PointerEvent<HTMLDivElement>, cancelled: boolean) => {
    const st = sleeveStateRef.current;
    if (st.pointerId !== e.pointerId) return;
    if (st.rafId) {
      cancelAnimationFrame(st.rafId);
      st.rafId = 0;
    }
    const el = sleevePullRef.current;
    if (el) {
      el.classList.remove('is-dragging');
      el.style.transform = '';
    }
    const dy = st.currentDy;
    st.pointerId = null;
    st.currentDy = 0;
    if (!cancelled && dy <= -52) {
      extractSleeve();
    }
  };

  // Single swap operation shared by drag-to-swap, tap-two-to-swap, keyboard, and hint
  const performSwap = useCallback(
    (fromIdx: number, toIdx: number) => {
      if (peeking || isSolved || solveTriggeredRef.current || fromIdx === toIdx) return;
      if (fromIdx < 0 || toIdx < 0 || fromIdx >= gridSize || toIdx >= gridSize) return;

      setTiles((prev) => {
        const next = [...prev];
        [next[fromIdx], next[toIdx]] = [next[toIdx], next[fromIdx]];

        const newlyCorrect: number[] = [];
        if (next[fromIdx] === fromIdx && prev[fromIdx] !== fromIdx) newlyCorrect.push(fromIdx);
        if (next[toIdx] === toIdx && prev[toIdx] !== toIdx) newlyCorrect.push(toIdx);

        if (newlyCorrect.length > 0) {
          setGlossTiles(newlyCorrect);
          clearTimer(glossTimerRef);
          glossTimerRef.current = window.setTimeout(() => setGlossTiles([]), 660);
          if (!muted) sound.playFlip();
          triggerHaptic('pop');
        } else {
          if (!muted) sound.playTap();
          triggerHaptic('tap');
        }

        const nowSolved = next.every((v, i) => v === i);
        if (nowSolved && !solveTriggeredRef.current) {
          solveTriggeredRef.current = true;
          triggerHaptic('celebrate');
          if (!muted) sound.playWaxBreak();
          setAnnouncement('Puzzle completed. Revealing the full photograph.');
          clearTimer(solveTimerRef);
          solveTimerRef.current = window.setTimeout(
            () => {
              setStage('story');
            },
            prefersReducedMotion() ? 120 : 850
          );
        } else if (newlyCorrect.length > 0) {
          setAnnouncement(`${newlyCorrect.length} piece locked into place.`);
        }
        return next;
      });
      setMoves((m) => m + 1);
      setSelectedIdx(null);
      setDropTargetIdx(null);
    },
    [gridSize, isSolved, muted, peeking]
  );

  const findTileIndexAtPoint = (clientX: number, clientY: number): number | null => {
    const gridEl = gridRef.current;
    if (!gridEl) return null;
    const rect = gridEl.getBoundingClientRect();
    if (clientX < rect.left || clientX > rect.right || clientY < rect.top || clientY > rect.bottom) {
      return null;
    }
    const relX = (clientX - rect.left) / rect.width;
    const relY = (clientY - rect.top) / rect.height;
    const col = Math.min(cols - 1, Math.max(0, Math.floor(relX * cols)));
    const row = Math.min(cols - 1, Math.max(0, Math.floor(relY * cols)));
    return row * cols + col;
  };

  const handleTilePointerDown = (idx: number, e: React.PointerEvent<HTMLButtonElement>) => {
    if (peeking || isSolved || solveTriggeredRef.current) return;
    if (dragStateRef.current.pointerId !== null) return; // Ignore secondary finger safely
    dragStateRef.current = {
      pointerId: e.pointerId,
      fromIdx: idx,
      startX: e.clientX,
      startY: e.clientY,
      curX: e.clientX,
      curY: e.clientY,
      moved: false,
      rafId: 0,
      hoverIdx: null,
    };
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // ignore
    }
  };

  const handleTilePointerMove = (e: React.PointerEvent<HTMLButtonElement>) => {
    const st = dragStateRef.current;
    if (st.pointerId !== e.pointerId || st.fromIdx === null) return;
    st.curX = e.clientX;
    st.curY = e.clientY;
    const dx = st.curX - st.startX;
    const dy = st.curY - st.startY;
    if (!st.moved && Math.hypot(dx, dy) > 8) {
      st.moved = true;
      const el = tileRefs.current[st.fromIdx];
      el?.classList.add('is-dragging');
    }
    if (!st.moved) return;
    if (!st.rafId) {
      st.rafId = requestAnimationFrame(() => {
        st.rafId = 0;
        if (st.fromIdx === null) return;
        const el = tileRefs.current[st.fromIdx];
        if (el) {
          el.style.transform = `translate3d(${st.curX - st.startX}px, ${st.curY - st.startY}px, 0) scale(1.06)`;
        }
        const hit = findTileIndexAtPoint(st.curX, st.curY);
        const target = hit !== null && hit !== st.fromIdx ? hit : null;
        if (target !== st.hoverIdx) {
          st.hoverIdx = target;
          setDropTargetIdx(target);
        }
      });
    }
  };

  const finishTileDrag = (e: React.PointerEvent<HTMLButtonElement>, cancelled: boolean) => {
    const st = dragStateRef.current;
    if (st.pointerId !== e.pointerId || st.fromIdx === null) return;
    if (st.rafId) {
      cancelAnimationFrame(st.rafId);
      st.rafId = 0;
    }
    const fromIdx = st.fromIdx;
    const wasDrag = st.moved;
    const el = tileRefs.current[fromIdx];
    if (el) {
      el.classList.remove('is-dragging');
      el.style.transform = '';
    }
    const dropIdx = !cancelled && wasDrag ? findTileIndexAtPoint(e.clientX, e.clientY) : null;
    st.pointerId = null;
    st.fromIdx = null;
    st.moved = false;
    st.hoverIdx = null;
    setDropTargetIdx(null);

    if (wasDrag) {
      // Suppress synthetic click after a drag so it never double-fires a tap
      justDraggedRef.current = true;
      window.setTimeout(() => {
        justDraggedRef.current = false;
      }, 60);

      if (!cancelled && dropIdx !== null && dropIdx !== fromIdx) {
        performSwap(fromIdx, dropIdx);
      } else if (!cancelled && (dropIdx === null || dropIdx === fromIdx)) {
        setMisses((m) => {
          const next = m + 1;
          if (next >= 2) setShowHelpBoost(true);
          return next;
        });
      }
    }
  };

  const handleTileClick = (idx: number) => {
    if (justDraggedRef.current || peeking || isSolved || solveTriggeredRef.current) return;
    if (selectedIdx === null) {
      setSelectedIdx(idx);
      if (!muted) sound.playTap();
      return;
    }
    if (selectedIdx === idx) {
      setSelectedIdx(null);
      return;
    }
    performSwap(selectedIdx, idx);
  };

  const handleHint = () => {
    if (peeking || isSolved || solveTriggeredRef.current) return;
    const wrongIdx = tiles.findIndex((v, i) => v !== i);
    if (wrongIdx === -1) return;
    const targetIdx = tiles.indexOf(wrongIdx);
    if (targetIdx === -1) return;
    performSwap(wrongIdx, targetIdx);
  };

  const handleShuffle = () => {
    clearTimer(solveTimerRef);
    clearTimer(peekTimerRef);
    clearTimer(glossTimerRef);
    solveTriggeredRef.current = false;
    setTimedPeek(false);
    setHoldPeek(false);
    setGlossTiles([]);
    setSelectedIdx(null);
    setDropTargetIdx(null);
    setMoves(0);
    setTiles(makeShuffledTiles(gridSize));
    setAnnouncement('Puzzle shuffled.');
  };

  const handleTimedPeek = () => {
    if (isSolved) return;
    clearTimer(peekTimerRef);
    setTimedPeek(true);
    peekTimerRef.current = window.setTimeout(() => setTimedPeek(false), 1800);
  };

  const handleResetAll = () => {
    clearTimer(solveTimerRef);
    clearTimer(peekTimerRef);
    clearTimer(glossTimerRef);
    clearTimer(sleeveExtractTimerRef);
    sound.stopAmbient();
    solveTriggeredRef.current = false;
    setSleeveExtracted(false);
    setSleeveHinting(false);
    setTimedPeek(false);
    setHoldPeek(false);
    setGlossTiles([]);
    setSelectedIdx(null);
    setDropTargetIdx(null);
    setMoves(0);
    setMisses(0);
    setShowHelpBoost(false);
    setPrintFlipped(false);
    setChoice(null);
    setTiles(makeShuffledTiles(gridSize));
    setStage('gate');
    onReplay?.();
  };

  const handleImageLoad = (e: React.SyntheticEvent<HTMLImageElement>) => {
    const img = e.currentTarget;
    if (img.naturalWidth > 0 && img.naturalHeight > 0) {
      setNaturalRatio(img.naturalWidth / img.naturalHeight);
    }
    setImgStatus('loaded');
  };

  const handleImageError = () => {
    setImgStatus('error');
  };

  const safeImgSrc = imgAttempt > 0 && !imgSrc.startsWith('data:')
    ? `${imgSrc}${imgSrc.includes('?') ? '&' : '?'}retry=${imgAttempt}`
    : imgSrc;

  return (
    <div
      className={`pp-root ${themeObj.isDark ? '' : 'is-light'}`}
      style={{ backgroundColor: themeObj.bg, color: themeObj.isDark ? '#F8FAFC' : '#1D223B' }}
      data-testid="photopuzzle-experience"
      data-theme={themeObj.id}
    >
      {/* Preload/probe image to capture natural aspect ratio & detect broken URLs */}
      <img
        key={`${safeImgSrc}-${imgAttempt}`}
        src={safeImgSrc}
        alt=""
        aria-hidden="true"
        onLoad={handleImageLoad}
        onError={handleImageError}
        style={{ position: 'absolute', width: 1, height: 1, opacity: 0, pointerEvents: 'none' }}
      />

      <div className="pp-sr-only" aria-live="polite">
        {announcement}
      </div>

      <div className="pp-topbar">
        {hasMusic && (
          <button
            type="button"
            className="pp-icon-btn"
            aria-label={muted ? 'Unmute sounds' : 'Mute sounds'}
            aria-pressed={muted}
            onClick={() => setMuted((m) => !m)}
            data-testid="pp-mute-btn"
          >
            {muted ? <VolumeX size={18} /> : <Volume2 size={18} />}
          </button>
        )}
      </div>

      <div className={`pp-stage ${mode === 'preview' ? 'is-preview' : ''}`}>
        {stage === 'gate' && (
          <div className="pp-gate-wrap" data-testid="pp-gate-view">
            <div className="pp-eyebrow">
              {recipient ? `${recipient.toUpperCase()} · ` : ''}
              {gridSize} PIECES · UNFINISHED
            </div>

            <div className="pp-sleeve-scene">
              <div className="pp-sleeve-back" aria-hidden="true" />
              <div
                ref={sleevePullRef}
                role="button"
                tabIndex={0}
                data-haptics="custom"
                data-testid="pp-sleeve-pull"
                aria-label="Slide photograph out of the paper sleeve"
                className={`pp-sleeve-pull ${sleeveHinting ? 'is-hinting' : ''} ${sleeveExtracted ? 'is-extracted' : ''}`}
                onPointerDown={handleSleevePointerDown}
                onPointerMove={handleSleevePointerMove}
                onPointerUp={(e) => finishSleeveGesture(e, false)}
                onPointerCancel={(e) => finishSleeveGesture(e, true)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    extractSleeve();
                  }
                }}
              >
                <div className="pp-sleeve-photo">
                  {imgStatus === 'error' ? (
                    <div className="pp-media-error" style={{ fontSize: 11, padding: 8 }}>
                      <AlertCircle size={18} />
                      <span>Photo unavailable</span>
                    </div>
                  ) : (
                    <img src={safeImgSrc} alt="" draggable={false} />
                  )}
                  <div className="pp-sleeve-corner-gloss" />
                </div>
              </div>
              <div className="pp-sleeve-front">
                <div className="pp-sleeve-notch" aria-hidden="true" />
                <span className="pp-sleeve-stamp">
                  {recipient ? `FOR ${recipient.toUpperCase()}` : 'DEVELOPING TRAY'}
                </span>
                <div className="pp-sleeve-caption">
                  {placeDate || 'one memory inside'}
                </div>
              </div>
            </div>

            {introLine && <p className="pp-intro-line">{introLine}</p>}
            <div className="pp-hint-text">Slide the photo upward to begin</div>
            <button
              type="button"
              className="pp-btn"
              data-testid="pp-open-gate"
              onClick={() => {
                ensureAudioReady();
                extractSleeve();
              }}
            >
              Slide photo out
            </button>
          </div>
        )}

        {stage === 'puzzle' && (
          <div className="pp-card" data-testid="pp-puzzle-board">
            <div className="pp-card-head">
              <div>
                {recipient && (
                  <div style={{ fontSize: 11, fontWeight: 800, textTransform: 'uppercase', letterSpacing: '0.1em', color: '#64748B' }}>
                    For {recipient}
                  </div>
                )}
                <h2 className="pp-heading">Piece this memory together</h2>
              </div>
              <span className="pp-progress-pill" data-testid="pp-progress">
                {correctCount}/{gridSize}
              </span>
            </div>

            <div className="pp-board-tray">
              {imgStatus === 'error' ? (
                <div className="pp-media-error" data-testid="pp-media-error">
                  <AlertCircle size={28} color="#be123c" />
                  <div style={{ fontWeight: 700, fontSize: 14 }}>Could not load this photo</div>
                  <div style={{ fontSize: 12.5, color: '#64748B' }}>
                    You can retry loading the image or jump straight to the message.
                  </div>
                  <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', justifyContent: 'center', marginTop: 4 }}>
                    <button
                      type="button"
                      className="pp-btn is-ghost"
                      data-testid="pp-retry-media"
                      onClick={() => setImgAttempt((a) => a + 1)}
                    >
                      <RefreshCw size={14} /> Retry photo
                    </button>
                    <button
                      type="button"
                      className="pp-btn"
                      data-testid="pp-skip-to-story"
                      onClick={() => setStage('story')}
                    >
                      Read message
                    </button>
                  </div>
                </div>
              ) : (
                <>
                  <div
                    ref={gridRef}
                    className={`pp-grid ${isSolved ? 'is-solved' : ''}`}
                    style={{ gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))` }}
                  >
                    {tiles.map((tileId, idx) => {
                      const srcRow = Math.floor(tileId / cols);
                      const srcCol = tileId % cols;
                      const isGloss = glossTiles.includes(idx);
                      return (
                        <button
                          key={idx}
                          ref={(el) => {
                            tileRefs.current[idx] = el;
                          }}
                          type="button"
                          data-haptics="custom"
                          data-testid={`pp-tile-${idx}`}
                          data-tile-id={tileId}
                          data-correct={tileId === idx ? 'true' : 'false'}
                          data-drop-target={dropTargetIdx === idx ? 'true' : 'false'}
                          aria-label={`Slot ${idx + 1}, piece ${tileId + 1}${tileId === idx ? ' (correct)' : ''}`}
                          aria-pressed={selectedIdx === idx}
                          className={[
                            'pp-tile',
                            selectedIdx === idx ? 'is-selected' : '',
                            dropTargetIdx === idx ? 'is-drop-target' : '',
                          ]
                            .filter(Boolean)
                            .join(' ')}
                          onPointerDown={(e) => handleTilePointerDown(idx, e)}
                          onPointerMove={handleTilePointerMove}
                          onPointerUp={(e) => finishTileDrag(e, false)}
                          onPointerCancel={(e) => finishTileDrag(e, true)}
                          onClick={() => handleTileClick(idx)}
                        >
                          <img
                            src={safeImgSrc}
                            alt=""
                            draggable={false}
                            className="pp-tile-img"
                            style={{
                              width: `${cols * 100}%`,
                              height: `${cols * 100}%`,
                              transform: `translate(${-(srcCol * 100) / cols}%, ${-(srcRow * 100) / cols}%)`,
                            }}
                          />
                          {isGloss && <span className="pp-tile-gloss" aria-hidden="true" />}
                        </button>
                      );
                    })}
                  </div>

                  {peeking && (
                    <div className="pp-peek-overlay" data-testid="pp-peek-overlay">
                      <img src={safeImgSrc} alt="Full memory preview" />
                      <div className="pp-peek-badge">
                        {holdPeek ? 'Release to return' : 'Previewing'}
                      </div>
                    </div>
                  )}
                </>
              )}
            </div>

            <div className="pp-meta-row">
              <span>Drag or tap two pieces to swap</span>
              <strong data-testid="pp-moves">Moves: {moves}</strong>
            </div>

            <div className="pp-controls">
              <button
                type="button"
                className="pp-btn is-ghost"
                data-haptics="custom"
                data-testid="pp-hold-peek-btn"
                aria-label="Hold to peek at full image"
                onPointerDown={(e) => {
                  if (isSolved || imgStatus === 'error') return;
                  try {
                    e.currentTarget.setPointerCapture(e.pointerId);
                  } catch {
                    // ignore
                  }
                  setHoldPeek(true);
                }}
                onPointerUp={() => setHoldPeek(false)}
                onPointerCancel={() => setHoldPeek(false)}
                onPointerLeave={() => setHoldPeek(false)}
                onKeyDown={(e) => {
                  if (e.key === ' ' || e.key === 'Enter') {
                    e.preventDefault();
                    setHoldPeek(true);
                  }
                }}
                onKeyUp={() => setHoldPeek(false)}
                onBlur={() => setHoldPeek(false)}
              >
                <Eye size={14} /> Hold to peek
              </button>
              <button
                type="button"
                className="pp-btn is-ghost"
                data-testid="pp-preview-btn"
                onClick={handleTimedPeek}
              >
                Timed peek
              </button>
              <button
                type="button"
                className={`pp-btn is-ghost ${showHelpBoost ? 'is-emphasized' : ''}`}
                data-testid="pp-hint-btn"
                onClick={handleHint}
              >
                <HelpCircle size={14} /> Place one
              </button>
              <button
                type="button"
                className="pp-btn is-ghost"
                data-testid="pp-shuffle-btn"
                onClick={handleShuffle}
              >
                <RotateCcw size={14} /> Shuffle
              </button>
            </div>

            <div style={{ textAlign: 'center', marginTop: 4 }}>
              <button
                type="button"
                className={`pp-link-btn ${showHelpBoost || misses >= 2 ? 'is-urgent' : ''}`}
                data-testid="pp-skip-puzzle"
                onClick={() => setStage('story')}
              >
                {showHelpBoost || misses >= 2 ? 'Skip puzzle & read the message' : 'Read message instead'}
              </button>
            </div>
          </div>
        )}

        {stage === 'story' && (
          <div className="pp-card" data-testid="pp-story-reveal">
            <div className="pp-print-scene">
              <div className={`pp-print-inner ${printFlipped ? 'is-flipped' : ''}`}>
                <div className="pp-print-face pp-print-front">
                  {imgStatus === 'error' ? (
                    <div className="pp-media-error" style={{ minHeight: 190 }}>
                      <AlertCircle size={26} color="#be123c" />
                      <div style={{ fontSize: 13 }}>Image could not be loaded, but the note on the back is ready.</div>
                      <button
                        type="button"
                        className="pp-btn is-ghost"
                        onClick={() => setImgAttempt((a) => a + 1)}
                      >
                        <RefreshCw size={14} /> Retry photo
                      </button>
                    </div>
                  ) : (
                    <div
                      className="pp-full-photo-wrap"
                      style={{
                        aspectRatio: `${Math.min(1.85, Math.max(0.65, naturalRatio))}`,
                      }}
                    >
                      <img src={safeImgSrc} alt={placeDate || 'Completed memory photograph'} />
                    </div>
                  )}
                  {placeDate && <div className="pp-handwriting">{placeDate}</div>}
                </div>

                <div className="pp-print-face pp-print-back" data-testid="pp-story-back">
                  {placeDate && (
                    <div style={{ fontSize: 11, fontWeight: 800, letterSpacing: '0.12em', textTransform: 'uppercase', color: '#4338CA', marginBottom: 8 }}>
                      {placeDate}
                    </div>
                  )}
                  <h2 className="pp-heading" style={{ marginBottom: 10 }}>
                    {sender ? `From ${sender}` : 'Behind this photograph'}
                  </h2>
                  <p className="pp-story-text">{storyNote || 'Thank you for piecing this memory back together.'}</p>
                </div>
              </div>
            </div>

            <div className="pp-controls">
              <button
                type="button"
                className="pp-btn is-ghost"
                data-testid="pp-flip-print"
                onClick={() => {
                  if (!muted) sound.playFlip();
                  triggerHaptic('tap');
                  setPrintFlipped((f) => !f);
                }}
              >
                <RotateCcw size={14} />
                {printFlipped ? 'See photo front' : 'Turn print over'}
              </button>

              {question ? (
                <button
                  type="button"
                  className="pp-btn"
                  data-testid="pp-to-question"
                  onClick={() => setStage('question')}
                >
                  Continue
                </button>
              ) : (
                <button type="button" className="pp-btn" onClick={handleResetAll}>
                  Replay Puzzle
                </button>
              )}
            </div>
          </div>
        )}

        {stage === 'question' && (
          <div className="pp-card" style={{ textAlign: 'center', padding: '28px 20px' }} data-testid="pp-question-view">
            <Heart size={26} color="#BE185D" style={{ marginBottom: 10 }} />
            <h2 className="pp-heading" style={{ fontSize: 27, marginBottom: 18 }}>
              {question}
            </h2>
            <div className="pp-controls">
              <button
                type="button"
                className="pp-btn is-accent"
                data-testid="pp-yes-btn"
                onClick={() => {
                  setChoice('yes');
                  if (!muted) sound.playWaxBreak();
                  triggerHaptic('celebrate');
                  setStage('finale');
                }}
              >
                {yesLabel}
              </button>
              <button
                type="button"
                className="pp-btn is-ghost"
                data-testid="pp-no-btn"
                onClick={() => {
                  setChoice('no');
                  if (!muted) sound.playTap();
                  triggerHaptic('tap');
                  setStage('finale');
                }}
              >
                {noLabel}
              </button>
            </div>
            <div style={{ marginTop: 10 }}>
              <button
                type="button"
                className="pp-link-btn"
                onClick={() => {
                  setPrintFlipped(true);
                  setStage('story');
                }}
              >
                Reread the note
              </button>
            </div>
          </div>
        )}

        {stage === 'finale' && (
          <div className="pp-card" style={{ textAlign: 'center', padding: '28px 20px' }} data-testid="pp-finale-view" data-choice={choice || ''}>
            <h2 className="pp-heading" style={{ fontSize: 27, marginBottom: 10 }}>
              {recipient && sender
                ? `For ${recipient}, from ${sender}`
                : recipient
                  ? `For ${recipient}`
                  : 'Memory kept'}
            </h2>
            <p className="pp-story-text" style={{ marginBottom: 18 }}>
              {choice === 'no'
                ? 'No rush at all. Thanks for taking a moment to look at this memory — you can revisit the note anytime.'
                : finalReply || 'Glad you saw this memory. Keeping it safe right here.'}
            </p>
            <div className="pp-controls">
              <button
                type="button"
                className="pp-btn is-ghost"
                data-testid="pp-reread-btn"
                onClick={() => {
                  setPrintFlipped(true);
                  setStage('story');
                }}
              >
                Reread note
              </button>
              <button type="button" className="pp-btn" data-testid="pp-replay-btn" onClick={handleResetAll}>
                <RotateCcw size={15} /> Replay Puzzle
              </button>
              {onShare && (
                <button type="button" className="pp-btn is-ghost" onClick={onShare}>
                  <Share2 size={15} /> Share
                </button>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
