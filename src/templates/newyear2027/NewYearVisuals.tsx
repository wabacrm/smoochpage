import React from 'react';

export const OwlMascot: React.FC<{
  line?: string;
  mood?: 'happy' | 'wink' | 'shock' | 'love';
  size?: number;
}> = ({ line, mood = 'happy', size = 76 }) => (
  <div className="inline-flex items-end gap-3">
    <div className="ny-owl-bob ny-sticker shrink-0" style={{ width: size, height: size }}>
      <svg viewBox="0 0 120 120" className="w-full h-full drop-shadow-[0_10px_18px_rgba(0,0,0,0.35)]">
        {/* Striped Party Hat */}
        <polygon points="60,2 40,34 80,34" fill="#FF4FA3" />
        <polygon points="52,15 68,15 73,24 47,24" fill="#FFE08A" />
        <circle cx="60" cy="4" r="5" fill="#FFE08A" />
        {/* Ears */}
        <polygon points="34,34 48,40 38,52" fill="#6D4C9F" />
        <polygon points="86,34 72,40 82,52" fill="#6D4C9F" />
        {/* Body */}
        <ellipse cx="60" cy="76" rx="34" ry="36" fill="#7E57B5" />
        {/* Tummy */}
        <ellipse cx="60" cy="86" rx="22" ry="22" fill="#FDE8F2" />
        {/* Tummy feather marks */}
        <path d="M51 82q3 4 6 0M63 82q3 4 6 0M57 90q3 4 6 0" stroke="#D8B4E2" strokeWidth="2.5" fill="none" strokeLinecap="round" />
        {/* Wings */}
        <ellipse cx="26" cy="76" rx="9" ry="18" transform="rotate(14 26 76)" fill="#5E3C8E" />
        <ellipse cx="94" cy="76" rx="9" ry="18" transform="rotate(-14 94 76)" fill="#5E3C8E" />
        {/* Eyes */}
        <circle cx="47" cy="56" r="12" fill="#fff" />
        <circle cx="73" cy="56" r="12" fill="#fff" />
        {mood === 'wink' ? (
          <>
            <circle cx="47" cy="57" r="6" fill="#1E1033" />
            <circle cx="45" cy="55" r="2" fill="#fff" />
            <path d="M66 57q7-6 14 0" stroke="#1E1033" strokeWidth="3.5" fill="none" strokeLinecap="round" />
          </>
        ) : mood === 'love' ? (
          <>
            <text x="47" y="62" textAnchor="middle" fontSize="13">❤️</text>
            <text x="73" y="62" textAnchor="middle" fontSize="13">❤️</text>
          </>
        ) : mood === 'shock' ? (
          <>
            <circle cx="47" cy="56" r="4.5" fill="#1E1033" />
            <circle cx="73" cy="56" r="4.5" fill="#1E1033" />
          </>
        ) : (
          <>
            <circle cx="47" cy="57" r="6" fill="#1E1033" />
            <circle cx="45" cy="55" r="2" fill="#fff" />
            <circle cx="73" cy="57" r="6" fill="#1E1033" />
            <circle cx="71" cy="55" r="2" fill="#fff" />
          </>
        )}
        {/* Rosy cheeks */}
        <ellipse cx="36" cy="66" rx="5" ry="3" fill="#FF8AC4" opacity="0.7" />
        <ellipse cx="84" cy="66" rx="5" ry="3" fill="#FF8AC4" opacity="0.7" />
        {/* Beak */}
        <polygon points="60,61 54,70 66,70" fill="#FFB74D" />
        {/* Feet */}
        <ellipse cx="48" cy="111" rx="7" ry="4" fill="#FFB74D" />
        <ellipse cx="72" cy="111" rx="7" ry="4" fill="#FFB74D" />
      </svg>
    </div>
    {line && (
      <div className="relative rounded-2xl rounded-bl-sm bg-white px-3.5 py-2 text-[13px] font-medium text-[#261233] shadow-lg max-w-[230px] leading-snug text-left">
        {line}
      </div>
    )}
  </div>
);

export const NeonHearts: React.FC<{ className?: string }> = ({ className = '' }) => (
  <svg viewBox="0 0 220 120" className={className}>
    <path
      d="M78 102 C38 74, 24 44, 46 28 C62 16, 78 28, 78 44 C78 28, 94 16, 110 28 C132 44, 118 74, 78 102 Z"
      fill="none"
      stroke="#FF54B0"
      strokeWidth="5.5"
      strokeLinecap="round"
      strokeLinejoin="round"
      className="ny-heart-pink"
    />
    <path
      d="M132 96 C98 70, 86 42, 106 26 C120 14, 134 26, 134 40 C134 26, 148 14, 162 26 C182 42, 170 70, 132 96 Z"
      fill="none"
      stroke="#FFE29A"
      strokeWidth="5.5"
      strokeLinecap="round"
      strokeLinejoin="round"
      className="ny-heart-gold"
    />
  </svg>
);

export const RooftopSkyline: React.FC<{ className?: string }> = ({ className = '' }) => (
  <svg
    viewBox="0 0 900 220"
    preserveAspectRatio="xMidYMax slice"
    className={`w-full block ${className}`}
  >
    {/* Distant fairy lights string */}
    <path d="M0 95 Q180 140 360 100 T720 82 L900 60" stroke="#FFE08A" strokeWidth="1.6" fill="none" opacity="0.65" />
    {[70, 130, 195, 260, 320, 410, 470, 540, 610, 680, 750, 825].map((x, i) => (
      <circle
        key={x}
        cx={x}
        cy={95 + Math.sin(i * 1.1) * 16}
        r="3.2"
        fill="#FFE08A"
        className="ny-twinkle"
        style={{ animationDelay: `${i * 0.22}s` }}
      />
    ))}

    {/* Left Terrace Building */}
    <rect x="0" y="102" width="160" height="120" fill="#462A5E" />
    <rect x="0" y="96" width="160" height="8" fill="#633D7D" />
    <rect x="28" y="128" width="44" height="58" rx="4" fill="#FFB74D" opacity="0.92" />
    <line x1="50" y1="128" x2="50" y2="186" stroke="#462A5E" strokeWidth="3" />
    <line x1="28" y1="156" x2="72" y2="156" stroke="#462A5E" strokeWidth="3" />
    <rect x="96" y="132" width="38" height="44" rx="4" fill="#FFD17A" opacity="0.72" />
    {/* Bougainvillea clusters */}
    <g fill="#E91E8C" opacity="0.9">
      <circle cx="14" cy="118" r="10" /><circle cx="26" cy="130" r="8" /><circle cx="12" cy="142" r="9" />
      <circle cx="18" cy="160" r="7" /><circle cx="32" cy="176" r="10" /><circle cx="52" cy="180" r="8" />
    </g>

    {/* Mid-Left House */}
    <rect x="160" y="118" width="140" height="104" fill="#5B366B" />
    <rect x="220" y="88" width="52" height="32" fill="#4E2D5E" />
    <rect x="234" y="96" width="22" height="24" rx="3" fill="#FFB74D" opacity="0.88" />
    <rect x="242" y="72" width="26" height="16" rx="4" fill="#2E1B42" />
    {/* Tiny clothesline */}
    <path d="M168 158 Q194 170 220 158" stroke="#E8D8EE" strokeWidth="1.2" fill="none" />
    <rect x="176" y="160" width="12" height="18" rx="1" fill="#F8BBD0" />
    <rect x="196" y="162" width="14" height="16" rx="1" fill="#FFFFFF" opacity="0.85" />

    {/* Center Arch Building */}
    <rect x="300" y="128" width="160" height="94" fill="#7D4F78" />
    <polygon points="292,128 380,98 468,128" fill="#9A668A" />
    <path d="M352 222 V168 A28 24 0 0 1 408 168 V222 Z" fill="#FFB74D" opacity="0.95" />
    <line x1="380" y1="146" x2="380" y2="222" stroke="#5E355A" strokeWidth="3" />
    {/* Couple on roof */}
    <circle cx="422" cy="112" r="5" fill="#2D1B3B" />
    <rect x="417" y="117" width="10" height="12" rx="3" fill="#B78355" />
    <circle cx="436" cy="113" r="4.8" fill="#2D1B3B" />
    <rect x="431" y="118" width="10" height="11" rx="3" fill="#E65D8D" />

    {/* Mid-Right Balcony Building */}
    <rect x="460" y="110" width="175" height="112" fill="#5D376E" />
    <rect x="488" y="124" width="38" height="26" rx="3" fill="#FFB74D" opacity="0.85" />
    <rect x="556" y="142" width="46" height="58" rx="4" fill="#FFC864" opacity="0.92" />
    {/* Glowing Star Lantern */}
    <polygon
      points="612,130 616,142 628,142 618,149 622,161 612,154 602,161 606,149 596,142 608,142"
      fill="#FFE08A"
      className="ny-twinkle"
    />

    {/* Right Tall Rooftop Tower */}
    <rect x="635" y="66" width="265" height="156" fill="#462C63" />
    <rect x="630" y="60" width="270" height="8" fill="#68438A" />
    <rect x="668" y="92" width="54" height="44" rx="4" fill="#FFB74D" opacity="0.92" />
    <rect x="668" y="152" width="54" height="52" rx="4" fill="#FFD17A" opacity="0.86" />
    <rect x="756" y="96" width="46" height="40" rx="4" fill="#FFC864" opacity="0.7" />
    <rect x="756" y="154" width="46" height="46" rx="4" fill="#FFB74D" opacity="0.9" />
    <rect x="832" y="106" width="34" height="32" rx="4" fill="#FFB74D" opacity="0.76" />
    {/* Couple on tall roof */}
    <circle cx="712" cy="48" r="5" fill="#2A173B" />
    <rect x="707" y="53" width="10" height="12" rx="3" fill="#C9A27C" />
    <circle cx="728" cy="49" r="4.8" fill="#2A173B" />
    <rect x="723" y="54" width="10" height="11" rx="3" fill="#FF79B0" />
    {/* Water tank */}
    <rect x="802" y="34" width="36" height="26" rx="5" fill="#261636" />
  </svg>
);

export const DiscoBall: React.FC<{
  photos: string[];
  size?: number;
  onClick?: () => void;
  className?: string;
}> = ({ photos, size = 148, onClick, className = '' }) => {
  const tiles = Array.from({ length: 16 }, (_, i) => photos[i % photos.length]);
  return (
    <button
      type="button"
      onClick={onClick}
      className={`relative rounded-full overflow-hidden border-4 border-[#FFE08A] shadow-[0_0_40px_rgba(255,224,138,0.45)] cursor-pointer focus:outline-none ${className}`}
      style={{ width: size, height: size }}
      aria-label="Photo disco ball"
    >
      <div className="grid grid-cols-4 grid-rows-4 w-full h-full">
        {tiles.map((src, i) => (
          <img
            key={i}
            src={src}
            alt=""
            className="w-full h-full object-cover border border-[#FFE08A]/70"
          />
        ))}
      </div>
      {/* Specular disco shine */}
      <div
        aria-hidden
        className="absolute inset-0 ny-disco-spin pointer-events-none"
        style={{
          background:
            'radial-gradient(circle at 30% 25%, rgba(255,255,255,0.58) 0%, transparent 45%), linear-gradient(120deg, transparent 20%, rgba(255,224,138,0.34) 48%, transparent 72%)',
        }}
      />
    </button>
  );
};

export const ConfettiBurst: React.FC<{ trigger: number }> = ({ trigger }) => {
  if (trigger <= 0) return null;
  const colors = ['#FF4FA3', '#FFE08A', '#7CE8B5', '#C084FC', '#FF8A65', '#FFFFFF'];
  return (
    <div key={trigger} aria-hidden className="pointer-events-none fixed inset-0 z-[80] overflow-hidden">
      {Array.from({ length: 34 }).map((_, i) => (
        <span
          key={i}
          className="absolute top-0 block rounded-sm ny-confetti"
          style={
            {
              left: `${(i * 3.1 + 4) % 96}%`,
              width: 7 + (i % 5),
              height: 11 + (i % 6),
              backgroundColor: colors[i % colors.length],
              '--cx': `${(i % 2 === 0 ? 1 : -1) * (25 + (i % 6) * 18)}px`,
              animationDelay: `${(i % 8) * 0.05}s`,
            } as React.CSSProperties
          }
        />
      ))}
    </div>
  );
};
