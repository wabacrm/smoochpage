import { useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Sparkles } from 'lucide-react';
import { ROUTES, createPath, demoPath } from '../../routes';

export function MidnightHomeHero() {
  const [name, setName] = useState('Riya');
  const [offset, setOffset] = useState({ x: 0, y: 0 });
  const [dragging, setDragging] = useState(false);
  const [pulled, setPulled] = useState(false);
  const dragStart = useRef({ x: 0, y: 0 });
  const recipient = name.trim().slice(0, 24) || 'Someone special';

  return (
    <section className="m-midnight-hero" aria-labelledby="m-midnight-title">
      <div className="m-midnight-copy">
        <span className="m-hero-eyebrow">MIDNIGHT BIRTHDAY BASH</span>
        <h1 id="m-midnight-title">Make their birthday feel like <em>their moment.</em></h1>
        <label className="m-midnight-name" htmlFor="m-midnight-recipient">Who’s it for?</label>
        <input id="m-midnight-recipient" type="text" maxLength={24} value={name} onChange={(event) => setName(event.target.value)} placeholder="Their name" />
        <p>Put their name on the gift. They’ll pull the bow, make a wish, revisit your memories and find a letter in your words.</p>
        <div className="m-midnight-actions">
          <Link className="m-midnight-primary" to={createPath('midnight-birthday-bash')}>Make their surprise <ArrowRight size={18} /></Link>
          <Link className="m-midnight-secondary" to={ROUTES.templates}>Explore all templates</Link>
        </div>
        <span className="m-midnight-caption">Personalize and preview before you publish.</span>
      </div>
      <div className="m-midnight-showcase">
        <div className="m-midnight-tag-area">
          <span className="m-midnight-pin" aria-hidden="true" />
          <svg className="m-midnight-string" viewBox="0 0 260 150" preserveAspectRatio="none" aria-hidden="true"><path d={`M130 0 Q ${130 + offset.x * .32} ${65 + Math.abs(offset.y) * .12} ${130 + offset.x} ${145 + offset.y * .15}`} /></svg>
          <div
            className={`m-midnight-tag ${dragging ? 'is-dragging' : ''}`}
            style={{ transform: `translate(${offset.x}px, ${offset.y}px) rotate(${offset.x * .07 - 5}deg)` }}
            role="button"
            tabIndex={0}
            aria-label="Pull the birthday gift tag"
            onPointerDown={(event) => { dragStart.current = { x: event.clientX, y: event.clientY }; event.currentTarget.setPointerCapture(event.pointerId); setDragging(true); }}
            onPointerMove={(event) => { if (dragging) setOffset({ x: Math.max(-75, Math.min(75, event.clientX - dragStart.current.x)), y: Math.max(-12, Math.min(80, event.clientY - dragStart.current.y)) }); }}
            onPointerUp={(event) => { event.currentTarget.releasePointerCapture(event.pointerId); setDragging(false); setOffset({ x: 0, y: 0 }); setPulled(true); }}
            onPointerCancel={() => { setDragging(false); setOffset({ x: 0, y: 0 }); }}
            onKeyDown={(event) => { if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); setPulled(true); } }}
          >
            <span className="m-midnight-tag-hole" />
            <small>FOR</small>
            <strong>{recipient}</strong>
            <span>with love, from you</span>
          </div>
          <span className="m-midnight-pull-hint">{pulled ? 'A little magic, just for them ✨' : 'Pull the tag ✨'}</span>
        </div>
        <Link className="m-midnight-phone" to={demoPath('midnight-birthday-bash')} aria-label="Try the Midnight Birthday Bash preview">
          <div className="m-midnight-phone-screen">
            <img src="/screenshots/midnight-birthday-bash/scene-1.webp" alt="Midnight Birthday Bash recipient experience with the surprise bow" />
          </div>
          <span className="m-midnight-phone-cta"><Sparkles size={15} /> Try the surprise</span>
        </Link>
      </div>
    </section>
  );
}
