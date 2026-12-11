import type { CouplePhotoPalette } from '../types/card';

function rgbToHex(r: number, g: number, b: number): string {
  const clamp = (v: number) => Math.max(0, Math.min(255, Math.round(v)));
  return (
    '#' +
    [clamp(r), clamp(g), clamp(b)]
      .map((x) => x.toString(16).padStart(2, '0'))
      .join('')
  );
}

function mixWithWhite(r: number, g: number, b: number, ratio: number): string {
  return rgbToHex(
    r + (255 - r) * ratio,
    g + (255 - g) * ratio,
    b + (255 - b) * ratio
  );
}

/**
 * Samples pixels from a couple's uploaded photo and derives a warm,
 * readable theme palette (soft background tint, crisp card surface,
 * and rich accent color).
 */
export function extractPaletteFromImage(dataUrl: string): Promise<CouplePhotoPalette> {
  return new Promise((resolve) => {
    const fallback: CouplePhotoPalette = {
      bg: '#F9EEF2',
      card: '#FFFCF9',
      ink: '#2B2320',
      mute: '#665854',
      wine: '#B53855',
      line: '#EAD5DC',
    };

    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onerror = () => resolve(fallback);
    img.onload = () => {
      try {
        const canvas = document.createElement('canvas');
        const size = 28;
        canvas.width = size;
        canvas.height = size;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(fallback);
          return;
        }
        ctx.drawImage(img, 0, 0, size, size);
        const { data } = ctx.getImageData(0, 0, size, size);

        let rSum = 0;
        let gSum = 0;
        let bSum = 0;
        let count = 0;

        // Also track most saturated pixel for accent
        let bestSat = -1;
        let accR = 180;
        let accG = 58;
        let accB = 88;

        for (let i = 0; i < data.length; i += 4) {
          const r = data[i];
          const g = data[i + 1];
          const b = data[i + 2];
          const a = data[i + 3];
          if (a < 128) continue;

          rSum += r;
          gSum += g;
          bSum += b;
          count++;

          const max = Math.max(r, g, b);
          const min = Math.min(r, g, b);
          const sat = max === 0 ? 0 : (max - min) / max;
          const lum = (r + g + b) / 3;
          if (sat > bestSat && lum > 45 && lum < 215) {
            bestSat = sat;
            accR = r;
            accG = g;
            accB = b;
          }
        }

        if (count === 0) {
          resolve(fallback);
          return;
        }

        const avgR = rSum / count;
        const avgG = gSum / count;
        const avgB = bSum / count;

        // Ensure accent is rich enough for buttons & headings
        const accentLum = (accR + accG + accB) / 3;
        const scale = accentLum > 155 ? 0.68 : 0.92;

        resolve({
          bg: mixWithWhite(avgR, avgG, avgB, 0.84),
          card: mixWithWhite(avgR, avgG, avgB, 0.95),
          ink: '#28201E',
          mute: '#625652',
          wine: rgbToHex(accR * scale, accG * scale, accB * scale),
          line: mixWithWhite(avgR, avgG, avgB, 0.68),
        });
      } catch {
        resolve(fallback);
      }
    };
    img.src = dataUrl;
  });
}
