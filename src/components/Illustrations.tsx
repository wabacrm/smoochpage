import React from 'react';
import type { SenderPersona, TemplateKey } from '../types/card';

export const TemplateThumbnail: React.FC<{ templateKey: TemplateKey }> = ({ templateKey }) => {
  switch (templateKey) {
    case 'sorry':
      return (
        <svg viewBox="0 0 200 160" className="tpl-svg" aria-hidden="true">
          <defs>
            <linearGradient id="g-sorry" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#FFE8EC" />
              <stop offset="100%" stopColor="#F9CED7" />
            </linearGradient>
          </defs>
          <rect width="200" height="160" fill="url(#g-sorry)" />
          <circle cx="42" cy="34" r="18" fill="#FFF" fillOpacity="0.5" />
          <circle cx="164" cy="128" r="26" fill="#FFF" fillOpacity="0.4" />
          {/* Kraft envelope */}
          <rect x="44" y="46" width="112" height="74" rx="12" fill="#FFFDF9" stroke="#8E2F43" strokeWidth="3.5" />
          <path d="M46 50 L100 92 L154 50" fill="none" stroke="#8E2F43" strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round" />
          {/* Wax seal */}
          <circle cx="100" cy="88" r="16" fill="#C2405C" stroke="#8E2F43" strokeWidth="2.5" />
          <path d="M100 95 C100 95 92 89 92 84 C92 81.5 94 80 96 80 C97.8 80 99.2 81.1 100 82.6 C100.8 81.1 102.2 80 104 80 C106 80 108 81.5 108 84 C108 89 100 95 100 95 Z" fill="#FFF" />
          {/* Band-aid / cute tear */}
          <text x="148" y="42" fontSize="22">🥺</text>
        </svg>
      );
    case 'miss':
      return (
        <svg viewBox="0 0 200 160" className="tpl-svg" aria-hidden="true">
          <defs>
            <linearGradient id="g-miss" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#EFE5FF" />
              <stop offset="100%" stopColor="#DBC6FF" />
            </linearGradient>
          </defs>
          <rect width="200" height="160" fill="url(#g-miss)" />
          <circle cx="152" cy="36" r="16" fill="#FFE082" />
          <circle cx="158" cy="32" r="13" fill="#EFE5FF" />
          {/* Dotted connection */}
          <path d="M52 104 Q100 54 148 104" fill="none" stroke="#7B2CBF" strokeWidth="3" strokeDasharray="6 6" />
          <circle cx="52" cy="104" r="18" fill="#FFFCF7" stroke="#7B2CBF" strokeWidth="3" />
          <circle cx="148" cy="104" r="18" fill="#FFFCF7" stroke="#7B2CBF" strokeWidth="3" />
          <text x="41" y="111" fontSize="20">🫶</text>
          <text x="137" y="111" fontSize="20">🫂</text>
          <text x="90" y="72" fontSize="20">💜</text>
        </svg>
      );
    case 'thanks':
      return (
        <svg viewBox="0 0 200 160" className="tpl-svg" aria-hidden="true">
          <defs>
            <linearGradient id="g-thanks" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#E1F6EF" />
              <stop offset="100%" stopColor="#BFE8DA" />
            </linearGradient>
          </defs>
          <rect width="200" height="160" fill="url(#g-thanks)" />
          {/* Gift box */}
          <rect x="60" y="64" width="80" height="62" rx="10" fill="#FFFCF7" stroke="#2F7D6D" strokeWidth="3.5" />
          <rect x="54" y="52" width="92" height="18" rx="6" fill="#2F7D6D" />
          <rect x="93" y="52" width="14" height="74" fill="#F4A261" />
          {/* Ribbon bow */}
          <path d="M100 52 C85 32 68 42 82 52 Z" fill="#F4A261" stroke="#2F7D6D" strokeWidth="2.5" />
          <path d="M100 52 C115 32 132 42 118 52 Z" fill="#F4A261" stroke="#2F7D6D" strokeWidth="2.5" />
          <text x="148" y="42" fontSize="20">✨</text>
          <text x="34" y="46" fontSize="18">🌻</text>
        </svg>
      );
    case 'bday':
      return (
        <svg viewBox="0 0 200 160" className="tpl-svg" aria-hidden="true">
          <defs>
            <linearGradient id="g-bday" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#FFF0DC" />
              <stop offset="100%" stopColor="#FFD8AD" />
            </linearGradient>
          </defs>
          <rect width="200" height="160" fill="url(#g-bday)" />
          {/* Cake */}
          <rect x="56" y="88" width="88" height="42" rx="10" fill="#FFFCF7" stroke="#C85A17" strokeWidth="3" />
          <path d="M56 96 Q70 108 84 96 Q100 108 116 96 Q130 108 144 96" fill="none" stroke="#E07A22" strokeWidth="4" strokeLinecap="round" />
          {/* Candles */}
          <rect x="78" y="60" width="8" height="28" rx="3" fill="#FF7597" />
          <rect x="96" y="54" width="8" height="34" rx="3" fill="#5E60CE" />
          <rect x="114" y="60" width="8" height="28" rx="3" fill="#2EC4B6" />
          {/* Flames */}
          <ellipse cx="82" cy="52" rx="4.5" ry="7" fill="#FFB703" />
          <ellipse cx="100" cy="46" rx="4.5" ry="7" fill="#FFB703" />
          <ellipse cx="118" cy="52" rx="4.5" ry="7" fill="#FFB703" />
          <text x="30" y="46" fontSize="20">🎉</text>
          <text x="150" y="46" fontSize="20">🎈</text>
        </svg>
      );
    case 'love':
      return (
        <svg viewBox="0 0 200 160" className="tpl-svg" aria-hidden="true">
          <defs>
            <linearGradient id="g-love" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#FFE3EC" />
              <stop offset="100%" stopColor="#FFC2D4" />
            </linearGradient>
          </defs>
          <rect width="200" height="160" fill="url(#g-love)" />
          <path
            d="M100 124 C100 124 46 88 46 58 C46 42 58 32 72 32 C84 32 94 39 100 49 C106 39 116 32 128 32 C142 32 154 42 154 58 C154 88 100 124 100 124 Z"
            fill="#D6336C"
            stroke="#8E2F43"
            strokeWidth="3.5"
          />
          <circle cx="80" cy="54" r="7" fill="#FFF" fillOpacity="0.45" />
          <text x="32" y="40" fontSize="18">✨</text>
          <text x="150" y="128" fontSize="20">💘</text>
        </svg>
      );
    case 'cheer':
      return (
        <svg viewBox="0 0 200 160" className="tpl-svg" aria-hidden="true">
          <defs>
            <linearGradient id="g-cheer" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#E0F4FF" />
              <stop offset="100%" stopColor="#C2E7FF" />
            </linearGradient>
          </defs>
          <rect width="200" height="160" fill="url(#g-cheer)" />
          {/* Sun */}
          <circle cx="100" cy="72" r="28" fill="#FFD166" stroke="#E09F1F" strokeWidth="3" />
          {/* Fluffy clouds */}
          <ellipse cx="64" cy="108" rx="28" ry="16" fill="#FFFFFF" />
          <ellipse cx="86" cy="102" rx="22" ry="18" fill="#FFFFFF" />
          <ellipse cx="130" cy="108" rx="26" ry="16" fill="#FFFFFF" />
          <text x="34" y="42" fontSize="20">🌈</text>
          <text x="148" y="46" fontSize="18">☀️</text>
        </svg>
      );
    case 'loveos':
      return (
        <svg viewBox="0 0 200 160" className="tpl-svg" aria-hidden="true">
          <defs>
            <linearGradient id="g-loveos" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#E6EEFF" />
              <stop offset="100%" stopColor="#C9D8FF" />
            </linearGradient>
          </defs>
          <rect width="200" height="160" fill="url(#g-loveos)" />
          <rect x="46" y="34" width="108" height="76" rx="10" fill="#FFFDF9" stroke="#4C6EF5" strokeWidth="3.5" />
          <rect x="56" y="44" width="88" height="52" rx="5" fill="#1B192B" />
          <rect x="74" y="110" width="52" height="14" rx="4" fill="#BAC8FF" stroke="#4C6EF5" strokeWidth="2.5" />
          <text x="86" y="78" fontSize="24">💖</text>
          <text x="150" y="38" fontSize="18">💾</text>
        </svg>
      );
    case 'bestie':
      return (
        <svg viewBox="0 0 200 160" className="tpl-svg" aria-hidden="true">
          <defs>
            <linearGradient id="g-bestie" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#FFF3BF" />
              <stop offset="100%" stopColor="#FFE066" />
            </linearGradient>
          </defs>
          <rect width="200" height="160" fill="url(#g-bestie)" />
          <rect x="52" y="32" width="96" height="96" rx="14" fill="#FFFDF9" stroke="#E67700" strokeWidth="3.5" />
          <text x="72" y="76" fontSize="26">👯</text>
          <rect x="64" y="92" width="72" height="22" rx="6" fill="#F08C00" />
          <text x="71" y="107" fontSize="10" fontWeight="bold" fill="#FFF">ICONIC 🏆</text>
        </svg>
      );
    case 'membook':
      return (
        <svg viewBox="0 0 200 160" className="tpl-svg" aria-hidden="true">
          <defs>
            <linearGradient id="g-membook" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#F3D9FA" />
              <stop offset="100%" stopColor="#E599F7" />
            </linearGradient>
          </defs>
          <rect width="200" height="160" fill="url(#g-membook)" />
          <rect x="44" y="34" width="56" height="92" rx="6" fill="#FFFDF9" stroke="#9C36B5" strokeWidth="3" />
          <rect x="100" y="34" width="56" height="92" rx="6" fill="#FFFDF9" stroke="#9C36B5" strokeWidth="3" />
          <rect x="54" y="48" width="36" height="36" rx="4" fill="#F8D7EA" />
          <text x="64" y="72" fontSize="18">📸</text>
          <line x1="112" y1="56" x2="144" y2="56" stroke="#9C36B5" strokeWidth="3" strokeLinecap="round" />
          <line x1="112" y1="70" x2="140" y2="70" stroke="#9C36B5" strokeWidth="3" strokeLinecap="round" />
          <text x="118" y="108" fontSize="20">📖</text>
        </svg>
      );
    case 'diwali':
      return (
        <svg viewBox="0 0 200 160" className="tpl-svg" aria-hidden="true">
          <defs>
            <linearGradient id="g-diwali" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#2B1B3D" />
              <stop offset="100%" stopColor="#5A2A4A" />
            </linearGradient>
          </defs>
          <rect width="200" height="160" fill="url(#g-diwali)" />
          <text x="34" y="44" fontSize="22">🎆</text>
          <text x="142" y="44" fontSize="22">✨</text>
          <ellipse cx="100" cy="70" rx="8" ry="14" fill="#FFD166" />
          <path d="M58 92 Q100 126 142 92 Q120 82 100 84 Q80 82 58 92 Z" fill="#E8590C" stroke="#FFD166" strokeWidth="3" />
        </svg>
      );
    case 'dinner':
      return (
        <svg viewBox="0 0 200 160" className="tpl-svg" aria-hidden="true">
          <defs>
            <linearGradient id="g-dinner" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#3B1525" />
              <stop offset="100%" stopColor="#7A2242" />
            </linearGradient>
          </defs>
          <rect width="200" height="160" fill="url(#g-dinner)" />
          <rect x="40" y="102" width="120" height="14" rx="7" fill="#FFF0F3" />
          <rect x="95" y="66" width="10" height="36" rx="3" fill="#FFE082" />
          <ellipse cx="100" cy="58" rx="6" ry="9" fill="#FFB703" />
          <text x="48" y="88" fontSize="24">🌹</text>
          <text x="128" y="88" fontSize="24">🥂</text>
        </svg>
      );
  }
};

export const PersonaAvatar: React.FC<{
  persona: SenderPersona;
  mood?: 'happy' | 'shy' | 'angry' | 'sorry' | 'love';
  size?: number;
}> = ({ persona, mood = 'happy', size = 66 }) => {
  const isBoy = persona === 'b';
  const bg = isBoy ? '#E3F2FD' : '#FCE4EC';
  const hair = isBoy ? '#3A2E2B' : '#4A2C2A';
  const shirt = isBoy ? '#5C7AEA' : '#E64980';

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 80 80"
      className="persona-svg"
      aria-hidden="true"
    >
      <circle cx="40" cy="40" r="38" fill={bg} />
      {/* Shoulders */}
      <path d="M18 76 C18 60 62 60 62 76" fill={shirt} />
      {/* Hair back for girl */}
      {!isBoy && <ellipse cx="40" cy="38" rx="23" ry="24" fill={hair} />}
      {/* Face */}
      <circle cx="40" cy="40" r="18" fill="#FFD7BA" />
      {/* Hair top */}
      {isBoy ? (
        <path d="M22 36 C22 20 58 20 58 36 C54 27 28 27 22 36 Z" fill={hair} />
      ) : (
        <path d="M22 36 C24 20 56 20 58 36 C48 30 32 30 22 36 Z" fill={hair} />
      )}
      {/* Blush */}
      <ellipse cx="29" cy="44" rx="3.5" ry="2" fill="#FF8FA3" fillOpacity="0.65" />
      <ellipse cx="51" cy="44" rx="3.5" ry="2" fill="#FF8FA3" fillOpacity="0.65" />
      {/* Eyes */}
      {mood === 'angry' ? (
        <>
          <path d="M29 36 L35 38" stroke="#2B2320" strokeWidth="2.4" strokeLinecap="round" />
          <path d="M51 36 L45 38" stroke="#2B2320" strokeWidth="2.4" strokeLinecap="round" />
          <circle cx="32" cy="40" r="2.2" fill="#2B2320" />
          <circle cx="48" cy="40" r="2.2" fill="#2B2320" />
        </>
      ) : mood === 'love' ? (
        <>
          <text x="27" y="42" fontSize="9">❤️</text>
          <text x="44" y="42" fontSize="9">❤️</text>
        </>
      ) : (
        <>
          <circle cx="32" cy="39" r="2.4" fill="#2B2320" />
          <circle cx="48" cy="39" r="2.4" fill="#2B2320" />
        </>
      )}
      {/* Mouth */}
      {mood === 'happy' || mood === 'love' ? (
        <path d="M34 47 Q40 53 46 47" fill="none" stroke="#2B2320" strokeWidth="2.2" strokeLinecap="round" />
      ) : mood === 'angry' ? (
        <path d="M35 50 Q40 46 45 50" fill="none" stroke="#2B2320" strokeWidth="2.2" strokeLinecap="round" />
      ) : mood === 'sorry' ? (
        <ellipse cx="40" cy="49" rx="3" ry="2.5" fill="#2B2320" />
      ) : (
        <path d="M36 48 Q40 51 44 48" fill="none" stroke="#2B2320" strokeWidth="2" strokeLinecap="round" />
      )}
    </svg>
  );
};

export const ConfettiBurst: React.FC<{ active: boolean }> = ({ active }) => {
  if (!active) return null;
  const pieces = ['💖', '✨', '🎉', '🌸', '🤍', '🥳', '⭐', '💌', '🎀', '🦋', '💫', '🎊'];
  return (
    <div className="confetti-layer" aria-hidden="true">
      {Array.from({ length: 24 }).map((_, idx) => {
        const left = (idx * 17 + 7) % 94;
        const delay = (idx % 6) * 0.08;
        const duration = 1.8 + (idx % 4) * 0.35;
        return (
          <span
            key={idx}
            className="confetti-piece"
            style={{
              left: `${left}%`,
              animationDelay: `${delay}s`,
              animationDuration: `${duration}s`,
            }}
          >
            {pieces[idx % pieces.length]}
          </span>
        );
      })}
    </div>
  );
};
