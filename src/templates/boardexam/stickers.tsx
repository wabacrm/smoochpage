import React from 'react';
import type { BoardExamMusicTrack, BoardExamStickerId } from './manifest';

/**
 * Original glossy 3D-style SVG stickers crafted for SmoochPage Girlfriend Board Exam.
 */
export const BoardExamStickerSvg: React.FC<{ id: BoardExamStickerId; size?: number }> = ({ id, size = 54 }) => {
  switch (id) {
    case 'teddy-couple':
      return (
        <svg width={size} height={size} viewBox="0 0 64 64" aria-hidden="true">
          <defs>
            <radialGradient id="be-fur" cx="35%" cy="30%" r="70%">
              <stop offset="0%" stopColor="#F4C79B" />
              <stop offset="100%" stopColor="#B97A4B" />
            </radialGradient>
          </defs>
          <circle cx="15" cy="18" r="7" fill="#B97A4B" />
          <circle cx="33" cy="18" r="7" fill="#B97A4B" />
          <circle cx="24" cy="27" r="13" fill="url(#be-fur)" />
          <circle cx="44" cy="29" r="12" fill="url(#be-fur)" />
          <circle cx="20" cy="25" r="1.8" fill="#1D223B" />
          <circle cx="27" cy="25" r="1.8" fill="#1D223B" />
          <circle cx="41" cy="27" r="1.8" fill="#1D223B" />
          <circle cx="47" cy="27" r="1.8" fill="#1D223B" />
          <path d="M34 49C34 49 21 41 21 33C21 29.5 24 27 27.5 27C30.2 27 32.5 28.8 34 31C35.5 28.8 37.8 27 40.5 27C44 27 47 29.5 47 33C47 41 34 49 34 49Z" fill="#EC4899" stroke="#FFFFFF" strokeWidth="2" />
        </svg>
      );
    case 'strawberry-cake':
      return (
        <svg width={size} height={size} viewBox="0 0 64 64" aria-hidden="true">
          <path d="M16 36H48L43 56H21L16 36Z" fill="#F9A8D4" stroke="#FFFFFF" strokeWidth="2" />
          <path d="M14 34C14 25 22 20 32 20C42 20 50 25 50 34C50 37 46 39 42 37C38 35 35 39 32 39C29 39 26 35 22 37C18 39 14 37 14 34Z" fill="#FFFDF8" stroke="#F472B6" strokeWidth="2" />
          <circle cx="32" cy="17" r="5.5" fill="#E11D48" stroke="#FFFFFF" strokeWidth="1.5" />
          <circle cx="24" cy="29" r="2" fill="#EC4899" />
          <circle cx="38" cy="28" r="2" fill="#F59E0B" />
        </svg>
      );
    case 'heart-gem':
      return (
        <svg width={size} height={size} viewBox="0 0 64 64" aria-hidden="true">
          <defs>
            <linearGradient id="be-gem" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#FB7185" />
              <stop offset="100%" stopColor="#BE123C" />
            </linearGradient>
          </defs>
          <path d="M32 54C32 54 10 40 10 23C10 15.8 15.8 10 23 10C27.4 10 30.8 12.2 32 15.2C33.2 12.2 36.6 10 41 10C48.2 10 54 15.8 54 23C54 40 32 54 32 54Z" fill="url(#be-gem)" stroke="#FFFFFF" strokeWidth="3" />
          <path d="M18 20C18 17 20.5 15 23.5 15" stroke="#FFE4E6" strokeWidth="2.5" strokeLinecap="round" fill="none" />
        </svg>
      );
    case 'ice-cream':
      return (
        <svg width={size} height={size} viewBox="0 0 64 64" aria-hidden="true">
          <path d="M22 33L32 58L42 33H22Z" fill="#FBBF24" stroke="#FFFFFF" strokeWidth="2" />
          <circle cx="25" cy="28" r="9" fill="#FBCFE8" stroke="#FFFFFF" strokeWidth="2" />
          <circle cx="39" cy="28" r="9" fill="#DDD6FE" stroke="#FFFFFF" strokeWidth="2" />
          <circle cx="32" cy="19" r="10" fill="#F472B6" stroke="#FFFFFF" strokeWidth="2" />
          <circle cx="32" cy="10" r="3.5" fill="#E11D48" />
        </svg>
      );
    case 'ribbon-bow':
      return (
        <svg width={size} height={size} viewBox="0 0 64 64" aria-hidden="true">
          <path d="M32 32C22 20 10 20 12 32C14 42 24 38 32 32Z" fill="#EC4899" stroke="#FFFFFF" strokeWidth="2" />
          <path d="M32 32C42 20 54 20 52 32C50 42 40 38 32 32Z" fill="#EC4899" stroke="#FFFFFF" strokeWidth="2" />
          <path d="M28 36L20 52L27 49L32 37Z" fill="#DB2777" />
          <path d="M36 36L44 52L37 49L32 37Z" fill="#DB2777" />
          <circle cx="32" cy="32" r="5" fill="#FBCFE8" stroke="#FFFFFF" strokeWidth="2" />
        </svg>
      );
    case 'love-letter':
      return (
        <svg width={size} height={size} viewBox="0 0 64 64" aria-hidden="true">
          <rect x="10" y="18" width="44" height="30" rx="6" fill="#FFFDF8" stroke="#F472B6" strokeWidth="2.5" />
          <path d="M12 20L32 35L52 20" fill="none" stroke="#F472B6" strokeWidth="2.5" strokeLinecap="round" />
          <circle cx="32" cy="34" r="6" fill="#E11D48" />
        </svg>
      );
  }
};

/**
 * Lightweight gesture-unlocked Web Audio soundtrack & feedback chimes (zero external copyrighted files).
 */
export function startBoardExamMusic(track: BoardExamMusicTrack): () => void {
  if (track === 'silent' || typeof window === 'undefined') {
    return () => {};
  }
  const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!AudioCtx) return () => {};

  const ctx = new AudioCtx();
  const master = ctx.createGain();
  master.gain.value = 0.045;
  master.connect(ctx.destination);

  const scales: Record<Exclude<BoardExamMusicTrack, 'silent'>, number[]> = {
    'romantic-piano': [261.63, 329.63, 392.0, 493.88, 392.0, 329.63],
    'sweet-ukulele': [392.0, 440.0, 493.88, 587.33, 493.88, 440.0],
    'lofi-heartbeat': [220.0, 261.63, 329.63, 293.66, 261.63, 220.0],
  };

  const notes = scales[track];
  let step = 0;
  const playNote = () => {
    if (ctx.state === 'suspended') {
      void ctx.resume().catch(() => {});
    }
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = track === 'sweet-ukulele' ? 'triangle' : 'sine';
    osc.frequency.value = notes[step % notes.length];
    step++;
    const now = ctx.currentTime;
    g.gain.setValueAtTime(0.001, now);
    g.gain.exponentialRampToValueAtTime(0.8, now + 0.04);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.65);
    osc.connect(g);
    g.connect(master);
    osc.start(now);
    osc.stop(now + 0.7);
  };

  playNote();
  const timer = window.setInterval(playNote, 720);
  return () => {
    window.clearInterval(timer);
    void ctx.close().catch(() => {});
  };
}
