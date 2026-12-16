import React, { useEffect, useMemo, useState } from 'react';
import { Eye, HelpCircle, Heart, RotateCcw, Share2, Sparkles } from 'lucide-react';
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

export const PhotoPuzzleExperience: React.FC<TemplateExperienceProps<PhotoPuzzleExperienceData>> = ({
  data,
  mode,
  onShare,
  onReplay,
}) => {
  const recipient = (data.recipientName || 'Aarav').trim();
  const sender = (data.senderName || 'Meera').trim();
  const gridSize: PhotoPuzzleGridSize = [9, 16, 25].includes(data.gridSize) ? data.gridSize : 9;
  const cols = Math.sqrt(gridSize);
  const imgSrc = data.photoUrl && data.photoUrl.trim() ? data.photoUrl : DEFAULT_PUZZLE_ARTWORK_SVG;
  const themeObj = PHOTOPUZZLE_THEMES.find((t) => t.id === data.theme) ?? PHOTOPUZZLE_THEMES[0];

  const [stage, setStage] = useState<PuzzleStage>('gate');
  const [tiles, setTiles] = useState<number[]>(() => makeShuffledTiles(gridSize));
  const [selectedIdx, setSelectedIdx] = useState<number | null>(null);
  const [moves, setMoves] = useState(0);
  const [peeking, setPeeking] = useState(false);
  const [noNudge, setNoNudge] = useState(false);

  useEffect(() => {
    setTiles(makeShuffledTiles(gridSize));
    setSelectedIdx(null);
    setMoves(0);
  }, [gridSize, imgSrc]);

  const correctCount = useMemo(() => tiles.filter((v, i) => v === i).length, [tiles]);
  const isSolved = correctCount === gridSize;

  const handleTileTap = (idx: number) => {
    if (peeking || isSolved) return;
    if (selectedIdx === null) {
      setSelectedIdx(idx);
      return;
    }
    if (selectedIdx === idx) {
      setSelectedIdx(null);
      return;
    }
    setTiles((prev) => {
      const next = [...prev];
      [next[selectedIdx], next[idx]] = [next[idx], next[selectedIdx]];
      if (next.every((v, i) => v === i)) {
        window.setTimeout(() => setStage('story'), 450);
      }
      return next;
    });
    setMoves((m) => m + 1);
    setSelectedIdx(null);
  };

  const handleHint = () => {
    const wrongIdx = tiles.findIndex((v, i) => v !== i);
    if (wrongIdx === -1) return;
    const targetIdx = tiles.indexOf(wrongIdx);
    if (targetIdx === -1) return;
    setTiles((prev) => {
      const next = [...prev];
      [next[wrongIdx], next[targetIdx]] = [next[targetIdx], next[wrongIdx]];
      if (next.every((v, i) => v === i)) {
        window.setTimeout(() => setStage('story'), 450);
      }
      return next;
    });
    setMoves((m) => m + 1);
    setSelectedIdx(null);
  };

  const resetAll = () => {
    setTiles(makeShuffledTiles(gridSize));
    setSelectedIdx(null);
    setMoves(0);
    setNoNudge(false);
    setStage('gate');
    onReplay?.();
  };

  return (
    <div
      className={`pp-root ${themeObj.isDark ? '' : 'is-light'}`}
      style={{ backgroundColor: themeObj.bg, color: themeObj.isDark ? '#F8FAFC' : '#1D223B' }}
      data-testid="photopuzzle-experience"
    >
      <div className={`pp-stage ${mode === 'preview' ? 'is-preview' : ''}`}>
        {stage === 'gate' && (
          <div style={{ textAlign: 'center' }}>
            <div style={{ fontSize: 11, fontWeight: 800, letterSpacing: '0.18em', textTransform: 'uppercase', opacity: 0.78, marginBottom: 18 }}>
              {recipient.toUpperCase()} · ONE PHOTO · UNFINISHED
            </div>

            <button
              type="button"
              className="pp-polaroid-gate"
              data-testid="pp-open-gate"
              onClick={() => setStage('puzzle')}
            >
              <div className="pp-polaroid-window">
                <span aria-hidden="true">🧩</span>
              </div>
              <div style={{ fontFamily: 'Cormorant Garamond, Georgia, serif', fontSize: 19, fontStyle: 'italic', fontWeight: 700 }}>
                someone left this for you
              </div>
            </button>

            <p style={{ fontSize: 13.5, opacity: 0.85, maxWidth: 320, margin: '20px auto 8px' }}>
              {data.introLine || PHOTOPUZZLE_DEFAULT_DATA.introLine}
            </p>
            <div style={{ fontSize: 11.5, fontWeight: 800, letterSpacing: '0.16em', opacity: 0.72 }}>
              TAP POLAROID TO PIECE IT TOGETHER
            </div>
          </div>
        )}

        {stage === 'puzzle' && (
          <div className="pp-puzzle-card" data-testid="pp-puzzle-board">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
              <div>
                <div style={{ fontSize: 11, fontWeight: 800, textTransform: 'uppercase', letterSpacing: '0.1em', color: '#64748B' }}>
                  For {recipient}
                </div>
                <h2 style={{ fontFamily: 'Cormorant Garamond, Georgia, serif', fontSize: 24, margin: 0 }}>
                  Piece our memory together
                </h2>
              </div>
              <span style={{ fontSize: 12, fontWeight: 800, color: '#4338CA', background: '#EEF2FF', padding: '5px 10px', borderRadius: 999 }}>
                {correctCount}/{gridSize}
              </span>
            </div>

            {peeking ? (
              <div style={{ width: '100%', maxWidth: 340, aspectRatio: '1 / 1', margin: '12px auto', borderRadius: 12, overflow: 'hidden' }}>
                <img src={imgSrc} alt="Memory preview" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
              </div>
            ) : (
              <div
                className="pp-grid"
                style={{ gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))` }}
              >
                {tiles.map((tileId, idx) => {
                  const row = Math.floor(tileId / cols);
                  const col = tileId % cols;
                  const posX = cols > 1 ? (col / (cols - 1)) * 100 : 0;
                  const posY = cols > 1 ? (row / (cols - 1)) * 100 : 0;
                  return (
                    <button
                      key={idx}
                      type="button"
                      className={`pp-tile ${selectedIdx === idx ? 'is-selected' : ''} ${tileId === idx ? 'is-correct' : ''}`}
                      data-testid={`pp-tile-${idx}`}
                      onClick={() => handleTileTap(idx)}
                      aria-label={`Puzzle piece ${idx + 1}`}
                      style={{
                        backgroundImage: `url("${imgSrc}")`,
                        backgroundSize: `${cols * 100}% ${cols * 100}%`,
                        backgroundPosition: `${posX}% ${posY}%`,
                      }}
                    />
                  );
                })}
              </div>
            )}

            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: 12, color: '#64748B', marginBottom: 10 }}>
              <span>Tap two tiles to swap · Moves: {moves}</span>
            </div>

            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', justifyContent: 'center' }}>
              <button
                type="button"
                className="pp-btn is-ghost"
                onClick={() => {
                  setPeeking(true);
                  window.setTimeout(() => setPeeking(false), 1800);
                }}
              >
                <Eye size={14} /> Preview it
              </button>
              <button type="button" className="pp-btn is-ghost" data-testid="pp-hint-btn" onClick={handleHint}>
                <HelpCircle size={14} /> Need help?
              </button>
              <button
                type="button"
                className="pp-btn is-ghost"
                onClick={() => {
                  setTiles(makeShuffledTiles(gridSize));
                  setSelectedIdx(null);
                  setMoves(0);
                }}
              >
                <RotateCcw size={14} /> Shuffle
              </button>
            </div>
          </div>
        )}

        {stage === 'story' && (
          <div className="pp-puzzle-card" data-testid="pp-story-reveal">
            <div style={{ width: '100%', aspectRatio: '1 / 1', maxHeight: 300, borderRadius: 14, overflow: 'hidden', marginBottom: 14 }}>
              <img src={imgSrc} alt={data.placeDate || 'Memory'} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
            </div>
            {data.placeDate && (
              <div style={{ fontSize: 11.5, fontWeight: 800, letterSpacing: '0.1em', textTransform: 'uppercase', color: '#4338CA', marginBottom: 4 }}>
                {data.placeDate}
              </div>
            )}
            <h2 style={{ fontFamily: 'Cormorant Garamond, Georgia, serif', fontSize: 26, margin: '0 0 8px' }}>
              You put it back together
            </h2>
            <p style={{ fontSize: 14.5, lineHeight: 1.65, color: '#334155', margin: '0 0 16px', whiteSpace: 'pre-wrap' }}>
              {data.storyNote || PHOTOPUZZLE_DEFAULT_DATA.storyNote}
            </p>
            <button type="button" className="pp-btn" data-testid="pp-to-question" onClick={() => setStage('question')}>
              <Sparkles size={15} />
              <span>There’s one more thing →</span>
            </button>
          </div>
        )}

        {stage === 'question' && (
          <div className="pp-puzzle-card" style={{ textAlign: 'center', padding: '28px 20px' }} data-testid="pp-question-view">
            <Heart size={28} color="#EC4899" fill="#EC4899" style={{ marginBottom: 10 }} />
            <h2 style={{ fontFamily: 'Cormorant Garamond, Georgia, serif', fontSize: 28, margin: '0 0 16px' }}>
              {data.question || PHOTOPUZZLE_DEFAULT_DATA.question}
            </h2>
            {noNudge && (
              <div style={{ fontSize: 13, color: '#BE123C', fontWeight: 700, marginBottom: 12 }}>
                Nice try! That button is just for decoration — try the other one.
              </div>
            )}
            <div style={{ display: 'flex', gap: 10, justifyContent: 'center', flexWrap: 'wrap' }}>
              <button type="button" className="pp-btn" data-testid="pp-yes-btn" onClick={() => setStage('finale')}>
                {data.yesLabel || 'Yes, always!'}
              </button>
              <button type="button" className="pp-btn is-ghost" onClick={() => setNoNudge(true)}>
                {data.noLabel || 'Ask me again'}
              </button>
            </div>
          </div>
        )}

        {stage === 'finale' && (
          <div className="pp-puzzle-card" style={{ textAlign: 'center', padding: '28px 20px' }} data-testid="pp-finale-view">
            <div style={{ fontSize: 34, marginBottom: 8 }}>🎉</div>
            <h2 style={{ fontFamily: 'Cormorant Garamond, Georgia, serif', fontSize: 28, margin: '0 0 8px' }}>
              For {recipient}, from {sender}
            </h2>
            <p style={{ fontSize: 14.5, lineHeight: 1.65, color: '#334155', margin: '0 0 18px' }}>
              {data.finalReply || PHOTOPUZZLE_DEFAULT_DATA.finalReply}
            </p>
            <div style={{ display: 'flex', gap: 10, justifyContent: 'center', flexWrap: 'wrap' }}>
              <button type="button" className="pp-btn" onClick={resetAll}>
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
