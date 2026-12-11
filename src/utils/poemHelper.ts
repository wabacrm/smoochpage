import type { LanguageMode } from '../types/card';

/**
 * Generates a warm, personalized 4-line love poem from user keywords
 * in Hinglish or English.
 */
export function draftLovePoem(
  keywordsRaw: string,
  toName: string,
  fromName: string,
  lang: LanguageMode
): string {
  const words = keywordsRaw
    .split(/[,\s]+/)
    .map((w) => w.trim())
    .filter(Boolean);

  const w1 = words[0] || (lang === 'hinglish' ? 'muskaan' : 'smile');
  const w2 = words[1] || (lang === 'hinglish' ? 'chaand' : 'moonlight');
  const w3 = words[2] || (lang === 'hinglish' ? 'chai' : 'forever');

  const to = toName.trim() || 'Boo Boo';
  const from = fromName.trim() || 'Buggu';

  if (lang === 'hinglish') {
    return [
      `Teri ${w1} mein jaise koi naya savera hai,`,
      `Jaise ${w2} ke saath aasmaan bhi sunehra hai.`,
      `Har ${w3} aur har pal bas tera hi intezaar rahe,`,
      `${to}, meri har dua mein bas tera hi chehra hai — ${from} 🤍`,
    ].join('\n');
  }

  return [
    `In your ${w1}, I found my favorite place to stay,`,
    `Soft as ${w2} turning night into day.`,
    `Through every ${w3} and quiet little dream we share,`,
    `${to}, my heart is always yours, everywhere — ${from} 🤍`,
  ].join('\n');
}
