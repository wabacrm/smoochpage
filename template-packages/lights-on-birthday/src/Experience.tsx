import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore, type CSSProperties, type PointerEvent as RPointerEvent } from 'react';
import { audio } from './audio';
import { Balloon, Bulb, Bunting, Cake, GiftBox, Moon, ShootingStar, Sparkle } from './art';
import { Confetti } from './Confetti';
import { prefersReducedMotion } from './motion';
import { formatBirthday, ordinal, recipientPath, type Payload } from './journey';

interface Props {
  payload: Payload;
  sample?: boolean;
  onExit?: () => void;
}

export function Experience({ payload, sample, onExit }: Props) {
  const path = useMemo(() => recipientPath(payload), [payload]);
  const [index, setIndex] = useState(0);
  const [run, setRun] = useState(0);
  const scene = path[index] ?? 'gift';
  const headingRef = useRef<HTMLDivElement>(null);

  const next = useCallback(() => setIndex((i) => Math.min(i + 1, path.length - 1)), [path.length]);
  const replay = useCallback(() => {
    audio.restart();
    setIndex(0);
    setRun((r) => r + 1);
  }, []);

  useEffect(() => {
    audio.enterScene(scene);
    headingRef.current?.querySelector<HTMLElement>('h1, h2')?.focus({ preventScroll: true });
  }, [scene, run]);

  useEffect(() => () => audio.pauseAll(), []);

  const name = payload.recipientName || 'you';
  return (
    <div className={`stage palette-${payload.palette} scene-${scene}`} data-testid="template-ready" data-scene={scene}>
      <header className="topbar">
        <ol className="dots" aria-label={`Part ${index + 1} of ${path.length}`}>
          {path.map((id, i) => (
            <li key={id} className={i === index ? 'on' : i < index ? 'done' : ''} />
          ))}
        </ol>
        {sample && <span className="sample-badge">Sample</span>}
        <SoundControl />
        {onExit && (
          <button type="button" className="icon-btn" onClick={onExit} aria-label="Close preview">
            ✕
          </button>
        )}
      </header>
      <main className="scene" key={`${scene}-${run}`} ref={headingRef} aria-live="polite">
        {scene === 'gift' && <GiftScene name={name} onDone={next} />}
        {scene === 'darkroom' && <DarkRoomScene onDone={next} />}
        {scene === 'banner' && <BannerScene payload={payload} onDone={next} />}
        {scene === 'cake' && <CakeScene onDone={next} />}
        {scene === 'wish' && <WishScene wishLine={payload.wishLine} onDone={next} />}
        {scene === 'memories' && <MemoriesScene payload={payload} onDone={next} />}
        {scene === 'letter' && <LetterScene payload={payload} onDone={next} />}
        {scene === 'finale' && <FinaleScene payload={payload} onReplay={replay} />}
      </main>
    </div>
  );
}

function useAudioState() {
  return useSyncExternalStore(
    (fn) => audio.subscribe(fn),
    () => `${audio.prefs.music}|${audio.prefs.sfx}|${audio.prefs.volume}|${audio.unlocked}|${audio.failed}`
  );
}

function SoundControl() {
  useAudioState();
  const [open, setOpen] = useState(false);
  const { music, sfx, volume } = audio.prefs;
  const label = !audio.unlocked ? '♪ Sound on tap' : music ? '♪ Playing' : '♪ Music off';
  return (
    <div className="sound">
      <button type="button" className="sound-btn" aria-expanded={open} aria-label="Sound settings" onClick={() => setOpen((o) => !o)}>
        <span aria-hidden="true">{music || sfx ? '🔊' : '🔇'}</span>
        <span className="sound-label">{label}</span>
      </button>
      {open && (
        <div className="sound-panel" role="group" aria-label="Sound settings">
          <label>
            <input type="checkbox" checked={music} onChange={(e) => audio.setPrefs({ music: e.target.checked })} /> Music
          </label>
          <label>
            <input type="checkbox" checked={sfx} onChange={(e) => audio.setPrefs({ sfx: e.target.checked })} /> Sound effects
          </label>
          <label className="vol">
            Volume
            <input type="range" min={0} max={1} step={0.05} value={volume} onChange={(e) => audio.setPrefs({ volume: Number(e.target.value) })} />
          </label>
          {audio.failed && <p className="hint">Sound could not load. Everything still works silently.</p>}
        </div>
      )}
    </div>
  );
}

function Kicker({ children }: { children: string }) {
  return <p className="kicker">{children}</p>;
}

function GiftScene({ name, onDone }: { name: string; onDone: () => void }) {
  const [open, setOpen] = useState(false);
  const go = () => {
    if (open) return;
    audio.unlock('gift');
    audio.play('giftPop');
    setOpen(true);
    setTimeout(onDone, prefersReducedMotion() ? 200 : 1100);
  };
  return (
    <section className="center">
      <Sparkle className="float s1" />
      <Sparkle className="float s2" />
      <Kicker>psst…</Kicker>
      <h1 tabIndex={-1}>
        Something’s wrapped up <em>for you</em>
      </h1>
      <p className="sub">Made just for {name}. Tap to unwrap.</p>
      <button type="button" className="art-btn" onClick={go} aria-label="Unwrap the gift">
        <GiftBox open={open} />
      </button>
      <button type="button" className="cta" onClick={go} data-testid="open-gift">
        Unwrap it
      </button>
      <p className="micro">Best with sound on 🔊</p>
    </section>
  );
}

function DarkRoomScene({ onDone }: { onDone: () => void }) {
  const [on, setOn] = useState(false);
  const flip = () => {
    if (on) return;
    audio.play('switchClick');
    setTimeout(() => audio.play('lightSwell'), 120);
    setOn(true);
    setTimeout(onDone, prefersReducedMotion() ? 300 : 1500);
  };
  return (
    <section className={`center dark ${on ? 'lit' : ''}`}>
      <div className="rays" aria-hidden="true" />
      <div className="stars" aria-hidden="true" />
      <button type="button" className="bulb-btn" onClick={flip} aria-label="Pull the light cord">
        <Bulb on={on} />
      </button>
      <div className="moon-wrap">
        <Moon />
      </div>
      <Kicker>hush…</Kicker>
      <h1 tabIndex={-1}>Why is it so dark in here?</h1>
      <p className="sub">Someone switched the lights off. On purpose.</p>
      <button type="button" className="cta gold" onClick={flip} data-testid="lights-on">
        Switch on the lights
      </button>
    </section>
  );
}

function useTyped(text: string, speedMs = 85) {
  const reduce = prefersReducedMotion();
  const [n, setN] = useState(reduce ? text.length : 0);
  useEffect(() => {
    if (reduce || n >= text.length) return;
    const t = setTimeout(() => setN((x) => x + 1), speedMs);
    return () => clearTimeout(t);
  }, [n, text, speedMs, reduce]);
  return { shown: text.slice(0, n), done: n >= text.length, skip: () => setN(text.length) };
}

const BALLOONS: { color: string; left: string; delay: string; size: number }[] = [
  { color: '#f6a5c0', left: '6%', delay: '0s', size: 58 },
  { color: '#ffd479', left: '18%', delay: '.6s', size: 46 },
  { color: '#b9a7f5', left: '74%', delay: '.3s', size: 54 },
  { color: '#9fdcc8', left: '86%', delay: '.9s', size: 44 },
];

function BannerScene({ payload, onDone }: { payload: Payload; onDone: () => void }) {
  const name = payload.recipientName || 'you';
  const { shown, done, skip } = useTyped(name);
  const date = formatBirthday(payload.birthdayDate);
  return (
    <section className="center banner" onClick={skip}>
      <Bunting />
      {BALLOONS.map((b) => (
        <div key={b.left} className="balloon-wrap" style={{ left: b.left, animationDelay: b.delay, width: b.size } as CSSProperties}>
          <Balloon color={b.color} />
        </div>
      ))}
      <Kicker>guess whose day it is</Kicker>
      <h1 tabIndex={-1} aria-label={`Happy birthday, ${name}`}>
        Happy Birthday,
        <span className="typed" aria-hidden="true">
          {shown}
          <span className="caret" />
        </span>
      </h1>
      {(date || (payload.showAge && payload.age)) && (
        <div className="chips">
          {date && <span className="chip">🎂 {date}</span>}
          {payload.showAge && payload.age ? <span className="chip">Your {ordinal(payload.age)} ✨</span> : null}
        </div>
      )}
      <button type="button" className={`cta ${done ? '' : 'waiting'}`} onClick={onDone} data-testid="banner-next">
        There’s more →
      </button>
    </section>
  );
}

function CakeScene({ onDone }: { onDone: () => void }) {
  const [cut, setCut] = useState(false);
  const [burst, setBurst] = useState(0);
  const [stroke, setStroke] = useState<{ x0: number; y0: number; x1: number; y1: number } | null>(null);
  const area = useRef<HTMLDivElement>(null);

  const doCut = () => {
    if (cut) return;
    audio.play('cakeSlice');
    setTimeout(() => audio.play('confetti'), 250);
    setCut(true);
    setBurst((b) => b + 1);
    setStroke(null);
  };
  const pt = (e: RPointerEvent) => {
    const r = area.current!.getBoundingClientRect();
    return { x: (e.clientX - r.left) / r.width, y: (e.clientY - r.top) / r.height };
  };
  const onDown = (e: RPointerEvent) => {
    if (cut) return;
    (e.target as Element).setPointerCapture?.(e.pointerId);
    const p = pt(e);
    setStroke({ x0: p.x, y0: p.y, x1: p.x, y1: p.y });
  };
  const onMove = (e: RPointerEvent) => {
    if (!stroke || cut) return;
    const p = pt(e);
    setStroke({ ...stroke, x1: p.x, y1: p.y });
    if (p.y - stroke.y0 > 0.42 && Math.abs(p.x - stroke.x0) < 0.3) doCut();
  };
  return (
    <section className="center cake-scene">
      <Confetti burst={burst} />
      <Kicker>cake o’clock</Kicker>
      <h1 tabIndex={-1}>{cut ? 'Perfect slice!' : 'Make the first cut'}</h1>
      <p className="sub">{cut ? 'The first piece is always the best one.' : 'Drag down through the cake, top to bottom.'}</p>
      <div
        className="cake-area"
        ref={area}
        onPointerDown={onDown}
        onPointerMove={onMove}
        onPointerUp={() => setStroke(null)}
        onPointerCancel={() => setStroke(null)}
        data-testid="cake-area"
      >
        <Cake cut={cut} lit={[true, true, true]} />
        {!cut && <div className="guide" aria-hidden="true" />}
        {stroke && (
          <svg className="knife-line" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
            <line x1={stroke.x0 * 100} y1={stroke.y0 * 100} x2={stroke.x1 * 100} y2={stroke.y1 * 100} />
          </svg>
        )}
      </div>
      {cut ? (
        <button type="button" className="cta" onClick={onDone} data-testid="cake-next">
          Time for candles →
        </button>
      ) : (
        <button type="button" className="cta ghost" onClick={doCut} data-testid="cut-cake">
          Cut it for me
        </button>
      )}
    </section>
  );
}

function WishScene({ wishLine, onDone }: { wishLine: string; onDone: () => void }) {
  const [lit, setLit] = useState([true, true, true]);
  const [phase, setPhase] = useState<'candles' | 'eyes' | 'sent'>('candles');
  const allOut = lit.every((l) => !l);
  const blow = (i: number) => {
    if (!lit[i]) return;
    audio.play('candlePuff');
    const nextLit = lit.map((l, j) => (j === i ? false : l));
    setLit(nextLit);
    if (nextLit.every((l) => !l)) setTimeout(() => setPhase('eyes'), 900);
  };
  const blowAll = () => {
    audio.play('candlePuff');
    setLit([false, false, false]);
    setTimeout(() => setPhase('eyes'), 900);
  };
  const wished = () => {
    audio.play('wishChime');
    setPhase('sent');
  };
  return (
    <section className={`center wish-scene phase-${phase}`}>
      {phase === 'candles' && (
        <>
          <Kicker>almost there</Kicker>
          <h1 tabIndex={-1}>Blow out the candles</h1>
          <p className="sub">Tap each little flame.</p>
          <div className="cake-area small">
            <Cake cut lit={lit} onCandle={blow} />
          </div>
          {!allOut && (
            <button type="button" className="cta ghost" onClick={blowAll} data-testid="blow-all">
              Blow them all out
            </button>
          )}
        </>
      )}
      {phase === 'eyes' && (
        <>
          <div className="breath" aria-hidden="true" />
          <Kicker>one more thing</Kicker>
          <h1 tabIndex={-1}>Close your eyes…</h1>
          <p className="sub">…and make a wish for the year ahead.</p>
          <button type="button" className="cta" onClick={wished} data-testid="made-wish">
            I made my wish
          </button>
        </>
      )}
      {phase === 'sent' && (
        <>
          <ShootingStar />
          <Kicker>whoosh</Kicker>
          <h1 tabIndex={-1}>Your wish is on its way</h1>
          <p className="sub">{wishLine || 'Somewhere, a star just said yes.'}</p>
          <button type="button" className="cta" onClick={onDone} data-testid="wish-next">
            Continue →
          </button>
        </>
      )}
    </section>
  );
}

function MemoriesScene({ payload, onDone }: { payload: Payload; onDone: () => void }) {
  const [order, setOrder] = useState(() => payload.photos.map((_, i) => i));
  const [seen, setSeen] = useState(1);
  const total = payload.photos.length;
  const flip = () => {
    audio.play('polaroid');
    setOrder((o) => [...o.slice(1), o[0]]);
    setSeen((s) => Math.min(total, s + 1));
  };
  const top = order[0];
  return (
    <section className="center memories">
      <Kicker>remember these?</Kicker>
      <h1 tabIndex={-1}>A few favourite moments</h1>
      <div className="stack" aria-live="polite">
        {[...order].reverse().map((idx, k, arr) => {
          const depth = arr.length - 1 - k;
          const ph = payload.photos[idx];
          const rot = [-4, 5, -7, 3, 8, -2][idx % 6];
          return (
            <figure
              key={idx}
              className={`polaroid ${depth === 0 ? 'top' : ''}`}
              style={{ '--rot': `${rot}deg`, '--depth': depth } as CSSProperties}
              onClick={depth === 0 && total > 1 ? flip : undefined}
              aria-hidden={depth !== 0}
            >
              <img src={ph.src} alt={ph.caption || `Memory ${idx + 1}`} draggable={false} loading={depth < 2 ? 'eager' : 'lazy'} />
              <figcaption>{ph.caption}</figcaption>
            </figure>
          );
        })}
      </div>
      <p className="micro">
        Photo {top + 1} of {total}
      </p>
      <div className="row">
        {total > 1 && (
          <button type="button" className="cta ghost" onClick={flip} data-testid="next-photo">
            Next photo
          </button>
        )}
        <button type="button" className={`cta ${seen >= Math.min(total, 2) ? '' : 'waiting'}`} onClick={onDone} data-testid="memories-next">
          Read your letter 💌
        </button>
      </div>
    </section>
  );
}

function LetterScene({ payload, onDone }: { payload: Payload; onDone: () => void }) {
  const paragraphs = (payload.letter || 'Happy birthday.').split(/\n\s*\n|\n/).map((p) => p.trim()).filter(Boolean);
  return (
    <section className="letter-scene">
      <article className="paper">
        <Kicker>a letter, just for you</Kicker>
        <h1 tabIndex={-1}>
          Dear <em>{payload.recipientName || 'you'}</em>,
        </h1>
        <div className="letter-body">
          {paragraphs.map((p, i) => (
            <p key={i} style={{ '--i': i } as CSSProperties} className={i === 0 ? 'dropcap' : ''}>
              {p}
            </p>
          ))}
        </div>
        <p className="signoff">
          {payload.signoff || 'with love,'}
          <span className="sig">{payload.senderName || 'me'}</span>
        </p>
      </article>
      <button type="button" className="cta" onClick={onDone} data-testid="letter-next">
        One last thing →
      </button>
    </section>
  );
}

function FinaleScene({ payload, onReplay }: { payload: Payload; onReplay: () => void }) {
  const [burst, setBurst] = useState(0);
  useEffect(() => {
    const t = setTimeout(() => {
      setBurst(1);
      audio.play('confetti');
    }, 250);
    return () => clearTimeout(t);
  }, []);
  return (
    <section className="center finale">
      <Confetti burst={burst} durationMs={3400} />
      <Sparkle className="float s1" />
      <Sparkle className="float s2" />
      <Sparkle className="float s3" />
      <Kicker>and that’s a wrap</Kicker>
      <h1 tabIndex={-1}>
        Happy birthday, <em>{payload.recipientName || 'you'}</em>!
      </h1>
      <p className="sub big">{payload.finaleLine || 'Today is all yours. Enjoy every minute.'}</p>
      <p className="from">— {payload.senderName || 'me'}</p>
      <button type="button" className="cta ghost" onClick={onReplay} data-testid="replay">
        ↺ Replay the surprise
      </button>
    </section>
  );
}
