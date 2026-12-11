import React, { useState } from 'react';
import type { SenderPersona, VirtualGiftType } from '../types/card';
import { sound } from '../utils/sound';

export const FloatingDoodlesLayer: React.FC = () => {
  return (
    <div className="doodles-bg-layer" aria-hidden="true">
      {/* Top-left hand-drawn heart */}
      <svg className="doodle d1" viewBox="0 0 48 48" width="38" height="38">
        <path
          d="M24 39 C24 39 8 28 8 17 C8 11 13 8 18 8 C21 8 23 10 24 12 C25 10 27 8 30 8 C35 8 40 11 40 17 C40 28 24 39 24 39 Z"
          fill="none"
          stroke="currentColor"
          strokeWidth="2.5"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>

      {/* Top-right 4-point sparkle star */}
      <svg className="doodle d2" viewBox="0 0 48 48" width="34" height="34">
        <path
          d="M24 6 L28 20 L42 24 L28 28 L24 42 L20 28 L6 24 L20 20 Z"
          fill="none"
          stroke="currentColor"
          strokeWidth="2.4"
          strokeLinejoin="round"
        />
      </svg>

      {/* Mid-left Indian Diya doodle */}
      <svg className="doodle d3" viewBox="0 0 48 48" width="40" height="40">
        <path d="M24 10 Q28 16 24 21 Q20 16 24 10 Z" fill="#FFB703" />
        <path
          d="M10 26 Q24 38 38 26 Q32 22 24 23 Q16 22 10 26 Z"
          fill="none"
          stroke="currentColor"
          strokeWidth="2.4"
          strokeLinejoin="round"
        />
      </svg>

      {/* Mid-right Flower doodle */}
      <svg className="doodle d4" viewBox="0 0 48 48" width="36" height="36">
        <circle cx="24" cy="14" r="5" fill="none" stroke="currentColor" strokeWidth="2.2" />
        <circle cx="33" cy="21" r="5" fill="none" stroke="currentColor" strokeWidth="2.2" />
        <circle cx="30" cy="31" r="5" fill="none" stroke="currentColor" strokeWidth="2.2" />
        <circle cx="18" cy="31" r="5" fill="none" stroke="currentColor" strokeWidth="2.2" />
        <circle cx="15" cy="21" r="5" fill="none" stroke="currentColor" strokeWidth="2.2" />
        <circle cx="24" cy="24" r="3.5" fill="#FFB703" />
      </svg>

      {/* Bottom-left Tiny Kitty doodle */}
      <svg className="doodle d5" viewBox="0 0 48 48" width="38" height="38">
        <path
          d="M12 20 L14 10 L21 15 L27 15 L34 10 L36 20 C38 28 33 36 24 36 C15 36 10 28 12 20 Z"
          fill="none"
          stroke="currentColor"
          strokeWidth="2.3"
          strokeLinejoin="round"
        />
        <circle cx="19" cy="24" r="1.6" fill="currentColor" />
        <circle cx="29" cy="24" r="1.6" fill="currentColor" />
        <path d="M22 28 Q24 30 26 28" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
      </svg>

      {/* Bottom-right Couple Sketch doodle */}
      <svg className="doodle d6" viewBox="0 0 56 48" width="44" height="38">
        <circle cx="18" cy="17" r="7" fill="none" stroke="currentColor" strokeWidth="2.2" />
        <circle cx="38" cy="17" r="7" fill="none" stroke="currentColor" strokeWidth="2.2" />
        <path d="M10 38 C10 29 26 29 26 38" fill="none" stroke="currentColor" strokeWidth="2.2" />
        <path d="M30 38 C30 29 46 29 46 38" fill="none" stroke="currentColor" strokeWidth="2.2" />
        <path d="M25 14 L28 11 L31 14 L28 18 Z" fill="#C2405C" />
      </svg>
    </div>
  );
};

export const ProposalCartoonSVG: React.FC<{ persona: SenderPersona }> = ({ persona }) => {
  const isBoy = persona === 'b';
  const hair = isBoy ? '#3A2E2B' : '#4A2C2A';
  const outfit = isBoy ? '#5C7AEA' : '#E64980';

  return (
    <svg viewBox="0 0 220 175" className="proposal-svg" aria-hidden="true">
      {/* Soft Halo */}
      <circle cx="110" cy="88" r="72" fill="#FFF0F3" />
      {/* Floating sparkles */}
      <text x="34" y="42" fontSize="18">✨</text>
      <text x="168" y="46" fontSize="18">💖</text>
      <text x="165" y="138" fontSize="16">🌸</text>

      {/* Character Body */}
      <path d="M68 158 C68 122 124 122 124 158" fill={outfit} />
      {!isBoy && <ellipse cx="96" cy="78" rx="30" ry="32" fill={hair} />}
      <circle cx="96" cy="80" r="24" fill="#FFD7BA" />
      {isBoy ? (
        <path d="M72 74 C74 52 118 52 120 74 C110 64 82 64 72 74 Z" fill={hair} />
      ) : (
        <path d="M72 74 C76 52 116 52 120 74 C106 66 86 66 72 74 Z" fill={hair} />
      )}
      {/* Eyes & Smile */}
      <circle cx="88" cy="80" r="3" fill="#2B2320" />
      <circle cx="104" cy="80" r="3" fill="#2B2320" />
      <ellipse cx="82" cy="87" rx="4" ry="2.2" fill="#FF8FA3" fillOpacity="0.65" />
      <ellipse cx="110" cy="87" rx="4" ry="2.2" fill="#FF8FA3" fillOpacity="0.65" />
      <path d="M89 90 Q96 97 103 90" fill="none" stroke="#2B2320" strokeWidth="2.5" strokeLinecap="round" />

      {/* Extended Arm holding Flower Bouquet */}
      <path d="M116 135 Q138 130 148 112" fill="none" stroke="#FFD7BA" strokeWidth="10" strokeLinecap="round" />
      {/* Bouquet Wrap */}
      <polygon points="136,110 168,110 152,142" fill="#F4A261" stroke="#8E2F43" strokeWidth="2" />
      {/* Flowers */}
      <circle cx="144" cy="98" r="10" fill="#E63946" />
      <circle cx="160" cy="98" r="10" fill="#FF7597" />
      <circle cx="152" cy="88" r="10" fill="#FFB703" />
      <circle cx="144" cy="98" r="3" fill="#FFF" />
      <circle cx="160" cy="98" r="3" fill="#FFF" />
      <circle cx="152" cy="88" r="3" fill="#FFF" />
    </svg>
  );
};

export const GIFT_META: Record<VirtualGiftType, { emoji: string; label: string }> = {
  rose: { emoji: '🌹', label: 'Red Rose' },
  mithai: { emoji: '🍬', label: 'Mithai Box' },
  diya: { emoji: '🪔', label: 'Warm Diya' },
  teddy: { emoji: '🧸', label: 'Cuddle Teddy' },
  jhumka: { emoji: '✨', label: 'Jhumkas' },
  chai: { emoji: '☕', label: 'Kulhad Chai' },
};

export const VirtualGiftCard: React.FC<{
  type: VirtualGiftType;
  note: string;
}> = ({ type, note }) => {
  const [opened, setOpened] = useState(false);
  const meta = GIFT_META[type];

  return (
    <button
      type="button"
      className={`v-gift-tile ${opened ? 'sparkled' : ''}`}
      onClick={() => {
        sound.playFlip();
        setOpened((v) => !v);
      }}
    >
      <span className={`v-gift-emoji ${type === 'rose' ? 'bouncing-rose' : ''}`}>
        {meta.emoji}
      </span>
      <strong className="v-gift-name">{meta.label}</strong>
      {opened ? (
        <span className="v-gift-note">✨ {note || 'Just for you!'}</span>
      ) : (
        <span className="v-gift-tap">Tap to open ✨</span>
      )}
    </button>
  );
};
