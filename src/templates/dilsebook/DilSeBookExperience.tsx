import React, { useEffect, useState } from 'react';
import { sound } from '../../utils/sound';
import {
  DILSEBOOK_DEFAULT_DATA,
  DILSEBOOK_THEME_TOKENS,
  type DilSeBookData,
} from './manifest';
import type { TemplateManifest } from '../types';
import './dilsebook.css';

interface Props {
  manifest: TemplateManifest;
  data: Partial<DilSeBookData>;
  mode: 'preview' | 'published';
  cardId?: string;
  onShare?: () => void;
}

const PAGE_LABELS = [
  'Cover',
  'Passport',
  'Ticket',
  'Chronicle',
  'Mixtape',
  '2 AM Chats',
  'Kundli',
  'Love Bill',
];

export const DilSeBookExperience: React.FC<Props> = ({ data, mode, onShare }) => {
  const merged: DilSeBookData = {
    ...DILSEBOOK_DEFAULT_DATA,
    ...data,
    songs:
      Array.isArray(data.songs) && data.songs.length > 0
        ? data.songs
        : DILSEBOOK_DEFAULT_DATA.songs,
    chats:
      Array.isArray(data.chats) && data.chats.length > 0
        ? data.chats
        : DILSEBOOK_DEFAULT_DATA.chats,
  };

  const tokens = DILSEBOOK_THEME_TOKENS[merged.theme] ?? DILSEBOOK_THEME_TOKENS.crimson;
  const [page, setPage] = useState(0);
  const [muted, setMuted] = useState(merged.musicTrack === 'silent');
  const [hugCount, setHugCount] = useState(0);

  useEffect(() => {
    sound.setMuted(muted);
    return () => sound.stopAmbient();
  }, [muted]);

  const goPage = (next: number) => {
    const clamped = Math.max(0, Math.min(PAGE_LABELS.length - 1, next));
    setPage(clamped);
    sound.playTap();
  };

  const handleSendHug = () => {
    setHugCount((c) => c + 1);
    sound.playCelebration();
  };

  const styleVars = {
    '--dsb-cover-bg': tokens.coverBg,
    '--dsb-cover-burst': tokens.coverBurst,
    '--dsb-paper-bg': tokens.paperBg,
    '--dsb-ink': tokens.ink,
    '--dsb-accent': tokens.accent,
    '--dsb-gold': tokens.gold,
  } as React.CSSProperties;

  return (
    <div className="dsb-root" data-testid="dilsebook-experience" style={styleVars}>
      <div className="dsb-topbar">
        <span style={{ fontWeight: 700, letterSpacing: '0.06em' }}>
          DIL SE BOOK · VOL. 1 {mode === 'preview' ? '· PREVIEW' : ''}
        </span>
        <div style={{ display: 'flex', gap: 6 }}>
          <button
            type="button"
            className="dsb-pill-btn"
            onClick={() => setMuted((m) => !m)}
          >
            {muted ? '🔇 Muted' : '🔊 Sound'}
          </button>
          {onShare && (
            <button type="button" className="dsb-pill-btn" onClick={onShare}>
              Share
            </button>
          )}
        </div>
      </div>

      <article className="dsb-book-frame" aria-label={`Dil Se Book page ${page + 1}`}>
        <div className="dsb-spiral" aria-hidden="true">
          {Array.from({ length: 14 }).map((_, i) => (
            <span key={i} className="dsb-spiral-dot" />
          ))}
        </div>

        <div className={`dsb-page-body ${page === 0 ? 'dsb-cover-page' : ''}`}>
          {page === 0 && (
            <>
              <div>
                <div className="dsb-kicker">A DIL SE PRODUCTION PRESENTS</div>
                <div style={{ fontSize: 13, marginTop: 6, fontStyle: 'italic', opacity: 0.9 }}>
                  starring
                </div>
                <h1 className="dsb-starring">{merged.recipientName}</h1>
              </div>

              <div className="dsb-arch">
                <div style={{ fontSize: 36, lineHeight: 1 }}>📖❤️</div>
                <div style={{ fontSize: 12, fontWeight: 700, marginTop: 10 }}>
                  Where It All Began
                </div>
                <div style={{ fontSize: 11, opacity: 0.8, marginTop: 4 }}>
                  {merged.originCity} Edition
                </div>
              </div>

              <div>
                <span className="dsb-vol-badge">Vol. 1</span>
                <div style={{ fontSize: 13, marginTop: 8, fontStyle: 'italic' }}>
                  a love story in 12 pages · by {merged.senderName}
                </div>
              </div>
            </>
          )}

          {page === 1 && (
            <>
              <div>
                <div className="dsb-spread-head">
                  <h2 className="dsb-spread-title">Love Passport</h2>
                  <span className="dsb-kicker" style={{ color: tokens.accent }}>PAGE 02</span>
                </div>
                <div className="dsb-passport-card">
                  <div style={{ fontSize: 10, letterSpacing: '0.18em', color: tokens.gold }}>
                    REPUBLIC OF DIL SE · PASSPORT NO. DIL-001
                  </div>
                  <div style={{ fontSize: 19, fontWeight: 800, margin: '8px 0 4px' }}>
                    {merged.recipientName}
                  </div>
                  <div style={{ fontSize: 12, opacity: 0.9 }}>
                    Companion: <strong>{merged.senderName}</strong>
                  </div>
                  <div style={{ fontSize: 12, opacity: 0.9, marginTop: 4 }}>
                    Origin Stamp: <strong>{merged.originCity}</strong>
                  </div>
                  <div
                    style={{
                      marginTop: 12,
                      display: 'inline-block',
                      border: `1.5px solid ${tokens.gold}`,
                      padding: '4px 10px',
                      borderRadius: 6,
                      fontSize: 11,
                      fontWeight: 700,
                      color: tokens.gold,
                    }}
                  >
                    STAMPED · APPROVED FOR FOREVER
                  </div>
                </div>
              </div>
              <div style={{ fontSize: 12, opacity: 0.75, fontStyle: 'italic' }}>
                Valid for unlimited chai dates, midnight walks & inside jokes.
              </div>
            </>
          )}

          {page === 2 && (
            <>
              <div>
                <div className="dsb-spread-head">
                  <h2 className="dsb-spread-title">Dil Se Express</h2>
                  <span className="dsb-kicker" style={{ color: tokens.accent }}>PAGE 04</span>
                </div>
                <div className="dsb-ticket">
                  <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 11, fontWeight: 700 }}>
                    <span>PNR: 1402-LOVE</span>
                    <span>CLASS: 1AC HEART</span>
                  </div>
                  <div style={{ fontSize: 18, fontWeight: 800, margin: '10px 0 4px', color: tokens.accent }}>
                    {merged.originCity} → Forever With {merged.recipientName}
                  </div>
                  <div style={{ fontSize: 12, opacity: 0.85 }}>
                    Passenger: {merged.recipientName} & {merged.senderName}
                  </div>
                  <div style={{ fontSize: 12, opacity: 0.85, marginTop: 4 }}>
                    Coach: B2 · Seat: Side Lower (Window)
                  </div>
                </div>
              </div>
              <div style={{ fontSize: 12, opacity: 0.75, fontStyle: 'italic' }}>
                No cancellations allowed. Return journey: Never.
              </div>
            </>
          )}

          {page === 3 && (
            <>
              <div>
                <div className="dsb-spread-head">
                  <h2 className="dsb-spread-title">The Dil Se Chronicle</h2>
                  <span className="dsb-kicker" style={{ color: tokens.accent }}>PAGE 06</span>
                </div>
                <div className="dsb-newspaper">
                  <div style={{ fontSize: 10, letterSpacing: '0.16em', textTransform: 'uppercase', fontWeight: 700 }}>
                    SPECIAL EDITION · {merged.originCity.toUpperCase()}
                  </div>
                  <h3 style={{ fontSize: 18, lineHeight: 1.25, margin: '8px 0' }}>
                    {merged.headline}
                  </h3>
                  <p style={{ fontSize: 13, lineHeight: 1.55, margin: 0 }}>
                    Witnesses confirm {merged.senderName} still smiles at every message from{' '}
                    {merged.recipientName}. Sources call it “dangerously adorable.”
                  </p>
                </div>
              </div>
              <div style={{ fontSize: 12, opacity: 0.75, fontStyle: 'italic' }}>
                Headline verified by 100% of our late-night memories.
              </div>
            </>
          )}

          {page === 4 && (
            <>
              <div>
                <div className="dsb-spread-head">
                  <h2 className="dsb-spread-title">Side A · Mixtape</h2>
                  <span className="dsb-kicker" style={{ color: tokens.accent }}>PAGE 08</span>
                </div>
                <div className="dsb-cassette">
                  <div style={{ fontSize: 11, letterSpacing: '0.14em', color: tokens.gold, marginBottom: 8 }}>
                    OUR SOUNDTRACK · 90 MIN
                  </div>
                  <ol style={{ paddingLeft: 18, margin: 0, fontSize: 13, lineHeight: 1.7 }}>
                    {merged.songs.map((s, idx) => (
                      <li key={idx}>{s}</li>
                    ))}
                  </ol>
                </div>
              </div>
              <button
                type="button"
                className="dsb-hug-btn"
                onClick={() => {
                  setMuted(false);
                  sound.playTap();
                }}
              >
                ▶ Play Cassette Vibe
              </button>
            </>
          )}

          {page === 5 && (
            <>
              <div>
                <div className="dsb-spread-head">
                  <h2 className="dsb-spread-title">2 AM Chats</h2>
                  <span className="dsb-kicker" style={{ color: tokens.accent }}>PAGE 10</span>
                </div>
                {merged.chats.map((line, idx) => (
                  <div key={idx} className="dsb-chat-bubble">
                    {line}
                  </div>
                ))}
              </div>
              <div style={{ fontSize: 12, opacity: 0.75, fontStyle: 'italic' }}>
                Starred messages we never want to delete.
              </div>
            </>
          )}

          {page === 6 && (
            <>
              <div>
                <div className="dsb-spread-head">
                  <h2 className="dsb-spread-title">Kundli Match</h2>
                  <span className="dsb-kicker" style={{ color: tokens.accent }}>PAGE 11</span>
                </div>
                <div className="dsb-ticket" style={{ textAlign: 'center' }}>
                  <div style={{ fontSize: 32, fontWeight: 900, color: tokens.accent }}>
                    36 / 36
                  </div>
                  <div style={{ fontSize: 12, fontWeight: 700, marginTop: 4 }}>
                    Gunas Matched · Certified Cosmic
                  </div>
                  <p style={{ fontSize: 13, lineHeight: 1.5, marginTop: 10 }}>
                    {merged.recipientName} + {merged.senderName}: 100% compatibility in chai runs,
                    chaotic laughter, and showing up when it matters most.
                  </p>
                </div>
              </div>
              <div style={{ fontSize: 12, opacity: 0.75, fontStyle: 'italic' }}>
                Astrologers refused to charge a fee after seeing this chart.
              </div>
            </>
          )}

          {page === 7 && (
            <>
              <div>
                <div className="dsb-spread-head">
                  <h2 className="dsb-spread-title">Love Bill & Finale</h2>
                  <span className="dsb-kicker" style={{ color: tokens.accent }}>PAGE 12</span>
                </div>
                <div className="dsb-receipt">
                  <div style={{ fontWeight: 700, marginBottom: 6 }}>DIL SE BOOKSHOP · RECEIPT</div>
                  <div>Inside Jokes .............. ∞</div>
                  <div>2 AM Talks ................ ∞</div>
                  <div>Chai & Smiles ............. ∞</div>
                  <div style={{ borderTop: '1px dashed #231214', margin: '8px 0', paddingTop: 6, fontWeight: 700 }}>
                    TOTAL DUE: 1 Tight Hug
                  </div>
                </div>
                <p style={{ fontSize: 13, lineHeight: 1.55, marginTop: 12 }}>
                  “{merged.dedicationNote}”
                </p>
              </div>
              <div>
                <button type="button" className="dsb-hug-btn" onClick={handleSendHug}>
                  {hugCount > 0 ? `🤗 Hug Sent! (${hugCount})` : '🤗 Send a hug back'}
                </button>
              </div>
            </>
          )}
        </div>
      </article>

      <nav className="dsb-nav-bar" aria-label="Magazine page navigation">
        <button
          type="button"
          className="dsb-nav-btn"
          disabled={page === 0}
          onClick={() => goPage(page - 1)}
          aria-label="Previous page"
        >
          ‹
        </button>
        <span style={{ fontSize: 12, fontWeight: 700 }}>
          {PAGE_LABELS[page]} ({page + 1}/{PAGE_LABELS.length})
        </span>
        <button
          type="button"
          className="dsb-nav-btn"
          disabled={page === PAGE_LABELS.length - 1}
          onClick={() => goPage(page + 1)}
          aria-label="Next page"
        >
          ›
        </button>
      </nav>
    </div>
  );
};
