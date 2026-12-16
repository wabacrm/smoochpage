import { useEffect, useRef } from 'react';
import { prefersReducedMotion } from './motion';

const COLORS = ['#f6a5c0', '#ffd479', '#b9a7f5', '#9fdcc8', '#ffb38a', '#ffffff'];


/** Lightweight canvas confetti. Adapts particle count to the device and stops itself. */
export function Confetti({ burst, durationMs = 2600 }: { burst: number; durationMs?: number }) {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    if (!burst || prefersReducedMotion()) return;
    const canvas = ref.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx) return;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const resize = () => {
      canvas.width = canvas.clientWidth * dpr;
      canvas.height = canvas.clientHeight * dpr;
    };
    resize();
    const cores = navigator.hardwareConcurrency || 4;
    const count = Math.min(600, cores <= 4 ? 90 : 170);
    const W = canvas.width;
    const H = canvas.height;
    const parts = Array.from({ length: count }, () => ({
      x: W / 2 + (Math.random() - 0.5) * W * 0.3,
      y: H * 0.45,
      vx: (Math.random() - 0.5) * 14 * dpr,
      vy: (-Math.random() * 13 - 5) * dpr,
      r: (Math.random() * 4 + 3) * dpr,
      rot: Math.random() * Math.PI,
      vr: (Math.random() - 0.5) * 0.3,
      c: COLORS[(Math.random() * COLORS.length) | 0],
      shape: Math.random() < 0.5 ? 0 : 1,
    }));
    const start = performance.now();
    let raf = 0;
    const tick = (t: number) => {
      const age = t - start;
      ctx.clearRect(0, 0, W, H);
      const fade = Math.max(0, 1 - Math.max(0, age - durationMs * 0.6) / (durationMs * 0.4));
      ctx.globalAlpha = fade;
      for (const p of parts) {
        p.vy += 0.32 * dpr;
        p.vx *= 0.99;
        p.x += p.vx;
        p.y += p.vy;
        p.rot += p.vr;
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rot);
        ctx.fillStyle = p.c;
        if (p.shape) ctx.fillRect(-p.r, -p.r / 2, p.r * 2, p.r);
        else {
          ctx.beginPath();
          ctx.arc(0, 0, p.r * 0.7, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      }
      if (age < durationMs) raf = requestAnimationFrame(tick);
      else ctx.clearRect(0, 0, W, H);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [burst, durationMs]);

  return <canvas ref={ref} className="confetti" aria-hidden="true" />;
}
