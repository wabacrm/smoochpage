import React, { useEffect, useState } from 'react';
import { Check, Copy, Lock, ShieldCheck, Sparkles, Trash2 } from 'lucide-react';
import type { CardPayload, PartnerReply } from '../types/card';
import { buildSmartShareUrl, generateShortId } from '../utils/codec';
import { sound } from '../utils/sound';
import { ProposalCartoonSVG, VirtualGiftCard } from './Doodles';

interface CoupleKeepsakeHubProps {
  payload: CardPayload;
  onCelebrate: () => void;
}

function getDaysRemaining(dateStr: string): number {
  const target = new Date(dateStr + 'T00:00:00').getTime();
  const now = Date.now();
  return Math.max(0, Math.ceil((target - now) / (1000 * 60 * 60 * 24)));
}

export const CoupleKeepsakeHub: React.FC<CoupleKeepsakeHubProps> = ({ payload, onCelebrate }) => {
  const lang = payload.lg ?? 'hinglish';
  const [nowMs, setNowMs] = useState(Date.now());
  const [proposalAccepted, setProposalAccepted] = useState(false);

  // Partner's Side state
  const storageKey = `ptrexx_partner_reply_${payload.i}`;
  const [partnerThoughts, setPartnerThoughts] = useState(() => {
    if (payload.rep?.thoughts) return payload.rep.thoughts;
    try {
      const saved = localStorage.getItem(storageKey);
      return saved ? (JSON.parse(saved) as PartnerReply).thoughts : '';
    } catch {
      return '';
    }
  });
  const [betterAnswer, setBetterAnswer] = useState(() => {
    if (payload.rep?.betterAnswer) return payload.rep.betterAnswer;
    try {
      const saved = localStorage.getItem(storageKey);
      return saved ? (JSON.parse(saved) as PartnerReply).betterAnswer : '';
    } catch {
      return '';
    }
  });
  const [replyLink, setReplyLink] = useState<string | null>(null);
  const [copiedReply, setCopiedReply] = useState(false);

  useEffect(() => {
    if (!payload.ts) return;
    const timer = window.setInterval(() => setNowMs(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, [payload.ts]);

  const togetherStats = (() => {
    if (!payload.ts) return null;
    const start = new Date(payload.ts + 'T00:00:00').getTime();
    const diff = Math.max(0, nowMs - start);
    const days = Math.floor(diff / (1000 * 60 * 60 * 24));
    const hours = Math.floor((diff / (1000 * 60 * 60)) % 24);
    const mins = Math.floor((diff / (1000 * 60)) % 60);
    const secs = Math.floor((diff / 1000) % 60);
    return { days, hours, mins, secs };
  })();

  const handleSavePartnerSide = async () => {
    const rep: PartnerReply = {
      thoughts: partnerThoughts.trim(),
      betterAnswer: betterAnswer.trim(),
      updatedAt: Date.now(),
    };
    localStorage.setItem(storageKey, JSON.stringify(rep));
    const updatedPayload: CardPayload = { ...payload, i: generateShortId(), rep };
    const url = await buildSmartShareUrl(updatedPayload);
    setReplyLink(url);
    sound.playCelebration();
    onCelebrate();
  };

  const handleCopyReply = async () => {
    if (!replyLink) return;
    try {
      await navigator.clipboard.writeText(replyLink);
      setCopiedReply(true);
      sound.playFlip();
      window.setTimeout(() => setCopiedReply(false), 2000);
    } catch {
      // ignore
    }
  };

  return (
    <div className="keepsake-hub">
      {/* Occasion Badge */}
      {payload.oc && (
        <div className="occasion-ribbon">
          <Sparkles size={13} />
          <span>{payload.oc} Special ✨</span>
        </div>
      )}

      {/* 2. Days Together Timer & Countdowns */}
      {(togetherStats || (payload.cd && payload.cd.length > 0)) && (
        <section className="ks-card">
          <h3 className="ks-title">
            {lang === 'hinglish' ? 'Humara Safar ⏳' : 'Our Time Together ⏳'}
          </h3>
          {togetherStats && (
            <div className="timer-grid">
              <div className="timer-cell">
                <strong>{togetherStats.days}</strong>
                <span>Days</span>
              </div>
              <div className="timer-cell">
                <strong>{togetherStats.hours}</strong>
                <span>Hrs</span>
              </div>
              <div className="timer-cell">
                <strong>{togetherStats.mins}</strong>
                <span>Mins</span>
              </div>
              <div className="timer-cell">
                <strong>{togetherStats.secs}</strong>
                <span>Secs</span>
              </div>
            </div>
          )}
          {payload.cd && payload.cd.length > 0 && (
            <div className="cd-list">
              {payload.cd.map((c, idx) => (
                <div key={idx} className="cd-row">
                  <span>📅 {c.label}</span>
                  <span className="cd-badge">{getDaysRemaining(c.date)} days left</span>
                </div>
              ))}
            </div>
          )}
        </section>
      )}

      {/* Dedicated Song Card */}
      {payload.song && /^https?:\/\//i.test(payload.song) && (
        <section className="ks-card song-card">
          <div className="inline-row">
            <h3 className="ks-title" style={{ margin: 0 }}>
              🎵 {lang === 'hinglish' ? 'Humara Gaana' : 'Our Song'}
            </h3>
            <a
              href={payload.song}
              target="_blank"
              rel="noopener noreferrer"
              className="btn primary"
              style={{ padding: '7px 14px', fontSize: 12 }}
            >
              Play Song ▶
            </a>
          </div>
        </section>
      )}

      {/* 3. Favorite Memories (Gallery or Photo Booth Strip) */}
      {payload.mem && payload.mem.length > 0 && (
        <section className="ks-card">
          <h3 className="ks-title">
            {payload.pb
              ? '📸 Photo Booth Strip'
              : lang === 'hinglish'
              ? 'Favorite Memories 📸'
              : 'Favorite Memories 📸'}
          </h3>
          <div className={payload.pb ? 'photobooth-strip' : 'mem-gallery'}>
            {payload.mem.map((m, idx) => (
              <div key={idx} className="polaroid-mini">
                <img src={m.img} alt={m.caption} />
                <span>{m.caption}</span>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* 4. Virtual Gifts */}
      {payload.gf && payload.gf.length > 0 && (
        <section className="ks-card">
          <h3 className="ks-title">
            {lang === 'hinglish' ? 'Tumhare Virtual Gifts 🎁' : 'Virtual Gifts for You 🎁'}
          </h3>
          <div className="v-gifts-grid">
            {payload.gf.map((g, idx) => (
              <VirtualGiftCard key={idx} type={g.type} note={g.note} />
            ))}
          </div>
        </section>
      )}

      {/* 5. Proposal Section */}
      {payload.pr?.enabled && (
        <section className="ks-card proposal-card">
          <ProposalCartoonSVG persona={payload.s} />
          <p className="proposal-msg">{payload.pr.message}</p>
          {!proposalAccepted ? (
            <button
              type="button"
              className="btn primary full"
              onClick={() => {
                sound.playCelebration();
                setProposalAccepted(true);
                onCelebrate();
              }}
            >
              {lang === 'hinglish' ? 'Haan, Hamesha! 💍💖' : 'Yes, Forever! 💍💖'}
            </button>
          ) : (
            <div className="proposal-accepted-pill">
              💖 {lang === 'hinglish' ? 'Forever Locked In! 💍✨' : 'Forever Locked In! 💍✨'}
            </div>
          )}
        </section>
      )}

      {/* 6. Things I Love About You */}
      {payload.ll &&
        (payload.ll.traits.length > 0 ||
          payload.ll.outfits.length > 0 ||
          payload.ll.habits.length > 0) && (
          <section className="ks-card">
            <h3 className="ks-title">
              {lang === 'hinglish' ? 'Jo Baatein Dil Chhoo Leti Hain 💖' : 'Things I Love About You 💖'}
            </h3>
            <div className="love-sticky-grid">
              {payload.ll.traits.map((t, i) => (
                <span key={`tr-${i}`} className="sticky-note pink">
                  💗 {t}
                </span>
              ))}
              {payload.ll.outfits.map((o, i) => (
                <span key={`of-${i}`} className="sticky-note gold">
                  👗 {o}
                </span>
              ))}
              {payload.ll.habits.map((h, i) => (
                <span key={`hb-${i}`} className="sticky-note mint">
                  ✨ {h}
                </span>
              ))}
            </div>
          </section>
        )}

      {/* 7. Promises with Countdowns */}
      {payload.pm && payload.pm.length > 0 && (
        <section className="ks-card">
          <h3 className="ks-title">
            {lang === 'hinglish' ? 'Mere Waade 🤞' : 'Promises to Keep 🤞'}
          </h3>
          <div className="cd-list">
            {payload.pm.map((pm, idx) => (
              <div key={idx} className="cd-row">
                <span>🤞 {pm.text}</span>
                {pm.targetDate && (
                  <span className="cd-badge">{getDaysRemaining(pm.targetDate)} days</span>
                )}
              </div>
            ))}
          </div>
        </section>
      )}

      {/* 8. Love Poem */}
      {payload.po && (
        <section className="ks-card poem-card">
          <h3 className="ks-title">
            {lang === 'hinglish' ? 'Tumhare Liye Ek Nazm ✍️' : 'A Little Poem for You ✍️'}
          </h3>
          <p className="poem-text">{payload.po}</p>
        </section>
      )}

      {/* 9. Partner's Side of the Page */}
      <section className="ks-card partner-side-card">
        <div className="partner-head">
          <Lock size={14} />
          <h3 className="ks-title" style={{ margin: 0 }}>
            {lang === 'hinglish' ? `${payload.t} ki Side ✍️` : `${payload.t}'s Side of the Page ✍️`}
          </h3>
        </div>
        <p className="ks-sub">
          {lang === 'hinglish'
            ? `${payload.f} ke baare mein apne dil ki baat likho aur private reply bhejo:`
            : `Write your thoughts about ${payload.f} and send a private reply link back:`}
        </p>

        <textarea
          rows={2}
          className="ks-input"
          placeholder={
            lang === 'hinglish'
              ? `${payload.f} ke liye kuch pyara likho...`
              : `Your thoughts about ${payload.f}...`
          }
          value={partnerThoughts}
          onChange={(e) => setPartnerThoughts(e.target.value)}
        />

        <label className="ks-prompt-lbl">
          💌 {payload.pp || 'How can I be better for you?'}
        </label>
        <textarea
          rows={2}
          className="ks-input"
          placeholder={lang === 'hinglish' ? 'Yahan apna jawab likho (private)...' : 'Answer privately here...'}
          value={betterAnswer}
          onChange={(e) => setBetterAnswer(e.target.value)}
        />

        <button type="button" className="btn primary full" onClick={handleSavePartnerSide}>
          {lang === 'hinglish' ? 'Save & Reply Link Banao 💌' : 'Save & Create Reply Link 💌'}
        </button>

        {replyLink && (
          <div className="reply-link-box">
            <span>{lang === 'hinglish' ? 'Ye private reply link wapas bhejo:' : 'Send this private reply link back:'}</span>
            <button type="button" className="btn soft full" onClick={handleCopyReply}>
              {copiedReply ? <Check size={14} /> : <Copy size={14} />}
              <span>{copiedReply ? 'Copied ✓' : 'Copy Reply Link'}</span>
            </button>
          </div>
        )}
      </section>

      {/* 10. Privacy Note */}
      <div className="privacy-footer-note">
        <ShieldCheck size={14} />
        <span>
          {lang === 'hinglish'
            ? 'Private Couple Space · Google se hidden · Kabhi bhi delete karo'
            : 'Private Couple Space · Hidden from Google · Delete anytime'}
        </span>
        <button
          type="button"
          className="inline-del-btn"
          onClick={() => {
            localStorage.removeItem(storageKey);
            setPartnerThoughts('');
            setBetterAnswer('');
            setReplyLink(null);
            sound.playTap();
          }}
          title="Delete my saved reply"
        >
          <Trash2 size={13} />
        </button>
      </div>
    </div>
  );
};
