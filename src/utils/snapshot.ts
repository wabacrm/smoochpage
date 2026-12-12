import type { CardPayload } from '../types/card';

export function downloadKeepsakePng(payload: CardPayload): void {
  const canvas = document.createElement('canvas');
  canvas.width = 1080;
  canvas.height = 1350;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  // Warm background
  ctx.fillStyle = '#F6F1E8';
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  // Outer frame
  ctx.strokeStyle = '#8E2F43';
  ctx.lineWidth = 10;
  ctx.strokeRect(48, 48, 984, 1254);

  // Card surface
  ctx.fillStyle = '#FFFCF7';
  ctx.fillRect(88, 120, 904, 1080);
  ctx.strokeStyle = '#E7DCCD';
  ctx.lineWidth = 4;
  ctx.strokeRect(88, 120, 904, 1080);

  // Header badge
  ctx.fillStyle = '#8E2F43';
  ctx.font = 'bold 34px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(`💌 ${(payload.oc || payload.k).toUpperCase()} KEEPSAKE`, 540, 210);

  // To / From
  ctx.fillStyle = '#2B2320';
  ctx.font = 'bold 54px sans-serif';
  ctx.fillText(`For ${payload.t}`, 540, 310);

  // Divider
  ctx.strokeStyle = '#E7DCCD';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(240, 360);
  ctx.lineTo(840, 360);
  ctx.stroke();

  // Wrapped message
  ctx.fillStyle = '#2B2320';
  ctx.font = '38px Georgia, serif';
  const words = payload.m.split(/\s+/);
  const lines: string[] = [];
  let current = '';
  for (const w of words) {
    const test = current ? `${current} ${w}` : w;
    if (ctx.measureText(test).width > 740) {
      lines.push(current);
      current = w;
    } else {
      current = test;
    }
  }
  if (current) lines.push(current);

  let y = 460;
  for (const line of lines.slice(0, 10)) {
    ctx.fillText(line, 540, y);
    y += 58;
  }

  // Sign-off
  ctx.fillStyle = '#8E2F43';
  ctx.font = 'bold 42px Georgia, serif';
  ctx.fillText(`— With love, ${payload.f} 🤍`, 540, Math.max(y + 80, 980));

  // Footer watermark
  ctx.fillStyle = '#5E5650';
  ctx.font = '26px sans-serif';
  ctx.fillText('Created on smoochpage.store', 540, 1140);

  const link = document.createElement('a');
  link.download = `smoochpage-${payload.t.toLowerCase().replace(/\s+/g, '-')}.png`;
  link.href = canvas.toDataURL('image/png');
  link.click();
}
