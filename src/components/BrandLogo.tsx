import React from 'react';

interface BrandLogoProps {
  /** Pixel size for standalone usage (omit when sized by `.m-brand-icon` CSS). */
  size?: number;
  /** Accessible alt text; pass empty string when paired with visible "smoochpage" text. */
  alt?: string;
  className?: string;
  style?: React.CSSProperties;
}

/**
 * Renders the SmoochPage envelope logo with strict containment so it
 * scales cleanly without overflowing or distorting across viewports.
 */
export const BrandLogo: React.FC<BrandLogoProps> = ({
  size,
  alt = '',
  className = '',
  style,
}) => {
  const dimensionStyle: React.CSSProperties = size
    ? { width: size, height: size, ...style }
    : { ...style };

  return (
    <img
      src="/logo-small.webp"
      alt={alt}
      width={size ?? 34}
      height={size ?? 34}
      draggable={false}
      decoding="async"
      className={`m-brand-logo-img${className ? ` ${className}` : ''}`}
      style={dimensionStyle}
    />
  );
};
