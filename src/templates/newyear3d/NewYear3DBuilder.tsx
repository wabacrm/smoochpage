import { DevicePreview } from '../../components/DevicePreview';
import React, { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { ProUpgradeModal } from '../../components/ProUpgradeModal';
import { apiRequest } from '../../lib/api';
import { useAuth } from '../../lib/auth';
import { GuestCheckout } from './GuestCheckout';
import { templatePath } from '../../routes';
import type { CardPayload } from '../../types/card';
import { generateShortId, saveCardAndBuildShareUrl } from '../../utils/codec';
import { canPublishTemplate, refreshUserEntitlements, useEntitlements } from '../../utils/payment';
import type { TemplateBuilderProps } from '../types';

import {
  NEWYEAR3D_DEFAULT_DATA,
  NEWYEAR3D_THEME_TOKENS,
  type NewYear3DData,
  type NewYear3DMusicTrack,
  type NewYear3DTheme,
} from './manifest';
import './newyear3d.css';

const NewYear3DExperience = React.lazy(() => import('./NewYear3DExperience')
  .then(module => ({ default: module.NewYear3DExperience })));

export const NewYear3DBuilder: React.FC<TemplateBuilderProps> = ({
  manifest,
  productSlug,
  priceInr,
}) => {
  const [panel, setPanel] = useState<'edit' | 'preview'>('edit');
  const [compact, setCompact] = useState(() => window.matchMedia('(max-width: 900px)').matches);
  useEffect(() => {
    const query = window.matchMedia('(max-width: 900px)');
    const update = () => setCompact(query.matches);
    query.addEventListener('change', update);
    return () => query.removeEventListener('change', update);
  }, []);

  const { user } = useAuth();
  const [searchParams] = useSearchParams();
  const entitlements = useEntitlements();
  const editCardId = searchParams.get('edit');

  const [recipientName, setRecipientName] = useState(NEWYEAR3D_DEFAULT_DATA.recipientName);
  const [senderName, setSenderName] = useState(NEWYEAR3D_DEFAULT_DATA.senderName);
  const [year, setYear] = useState(NEWYEAR3D_DEFAULT_DATA.year);
  const [theme, setTheme] = useState<NewYear3DTheme>(NEWYEAR3D_DEFAULT_DATA.theme);
  const [introLine, setIntroLine] = useState(NEWYEAR3D_DEFAULT_DATA.introLine);
  const [memoriesText, setMemoriesText] = useState(NEWYEAR3D_DEFAULT_DATA.memories.join('\n'));
  const [wishPrompt, setWishPrompt] = useState(NEWYEAR3D_DEFAULT_DATA.wishPrompt);
  const [letterBody, setLetterBody] = useState(NEWYEAR3D_DEFAULT_DATA.letterBody);
  const [musicTrack, setMusicTrack] = useState<NewYear3DMusicTrack>(
    NEWYEAR3D_DEFAULT_DATA.musicTrack
  );
  const [passcode, setPasscode] = useState('');
  const [saving, setSaving] = useState(false);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [publishedUrl, setPublishedUrl] = useState<string | null>(null);
  const [guestCard, setGuestCard] = useState<CardPayload | null>(null);
  const [showUpgrade, setShowUpgrade] = useState(false);

  useEffect(() => {
    if (!editCardId) return;
    let cancelled = false;
    apiRequest<{ ok?: boolean; card?: CardPayload }>(
      `/api/card.php?id=${encodeURIComponent(editCardId)}`,
      { auth: true }
    )
      .then((res) => {
        if (cancelled || !res.card?.newyear3d) return;
        const n = res.card.newyear3d;
        setRecipientName(res.card.t || NEWYEAR3D_DEFAULT_DATA.recipientName);
        setSenderName(res.card.f || NEWYEAR3D_DEFAULT_DATA.senderName);
        setYear(n.year || '2027');
        setTheme((n.theme as NewYear3DTheme) || 'midnight');
        setIntroLine(n.introLine || NEWYEAR3D_DEFAULT_DATA.introLine);
        if (Array.isArray(n.memories) && n.memories.length > 0) setMemoriesText(n.memories.join('\n'));
        setWishPrompt(n.wishPrompt || NEWYEAR3D_DEFAULT_DATA.wishPrompt);
        setLetterBody(n.letterBody || NEWYEAR3D_DEFAULT_DATA.letterBody);
        setMusicTrack((n.musicTrack as NewYear3DMusicTrack) || 'celebration');
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [editCardId]);

  const canPublish = canPublishTemplate(entitlements, productSlug, manifest.templateKey, priceInr);
  const memories = memoriesText
    .split('\n')
    .map((s) => s.trim())
    .filter(Boolean)
    .slice(0, 3);

  const currentData: NewYear3DData = {
    recipientName: recipientName.trim() || 'Aanya',
    senderName: senderName.trim() || 'Kabir',
    year: year.trim().slice(0, 4) || '2027',
    theme,
    introLine: introLine.trim() || NEWYEAR3D_DEFAULT_DATA.introLine,
    memories: memories.length > 0 ? memories : NEWYEAR3D_DEFAULT_DATA.memories,
    wishPrompt: wishPrompt.trim() || NEWYEAR3D_DEFAULT_DATA.wishPrompt,
    letterBody: letterBody.trim() || NEWYEAR3D_DEFAULT_DATA.letterBody,
    musicTrack,
  };

  const handlePublish = async (skipClientGate = false) => {
    setStatusMsg(null);
    const payload: CardPayload = {
      k: 'newyear3d',
      t: currentData.recipientName,
      f: currentData.senderName,
      m: currentData.letterBody.slice(0, 400),
      s: 'b',
      i: generateShortId(),
      oc: 'Festive',
      th: 'midnight',
      lg: 'english',
      ...(passcode.trim() ? { pc: passcode.trim() } : {}),
      newyear3d: {
        theme: currentData.theme,
        year: currentData.year,
        introLine: currentData.introLine,
        memories: currentData.memories,
        wishPrompt: currentData.wishPrompt,
        letterBody: currentData.letterBody,
        musicTrack: currentData.musicTrack,
      },
    };
    if (!user) {
      setGuestCard(payload);
      return;
    }
    if (!skipClientGate && !canPublish) {
      setShowUpgrade(true);
      return;
    }
    setSaving(true);
    try {
      const res = await saveCardAndBuildShareUrl(payload, editCardId ? { editCardId } : undefined);
      if (!res.ok || !res.url) {
        setStatusMsg(!res.ok && res.error ? res.error : 'Could not publish right now.');
        return;
      }
      setPublishedUrl(res.url);
      setStatusMsg('Published! Your 3D New Year rooftop link is live.');
      void refreshUserEntitlements();
    } catch (e) {
      setStatusMsg(e instanceof Error ? e.message : 'Could not publish right now.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="ny3d-builder" style={{ maxWidth: 1200, margin: '0 auto', padding: '18px 14px 48px', fontFamily: 'DM Sans, system-ui, sans-serif' }}>
      <div className="ny3d-builder-head" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14, flexWrap: 'wrap', gap: 10 }}>
        <div>
          <Link to={templatePath(productSlug)} style={{ fontSize: 12, color: '#64748b', textDecoration: 'none' }}>
            ← Back to {manifest.name}
          </Link>
          <h1 style={{ margin: '4px 0 0', fontSize: 'clamp(17px, 5vw, 24px)', lineHeight: 1.25, fontWeight: 800 }}>🎆 {manifest.name}</h1>
        </div>
        <button
          type="button"
          onClick={() => { if (publishedUrl && !user) window.open(publishedUrl, '_blank', 'noopener'); else void handlePublish(); }}
          disabled={saving}
          style={{
            background: 'linear-gradient(135deg, #c8385a, #9f1239)',
            color: '#fff',
            border: 'none',
            borderRadius: 999,
            padding: '11px 22px',
            fontSize: 14,
            fontWeight: 700,
            cursor: 'pointer',
          }}
        >
          {saving ? 'Publishing…' : publishedUrl && !user ? 'Open surprise ↗' : canPublish ? 'Publish Gift →' : `Unlock & Publish (₹${priceInr})`}
        </button>
      </div>

      {statusMsg && (
        <div style={{ padding: '10px 14px', borderRadius: 12, background: '#fef9c3', color: '#713f12', marginBottom: 12, fontSize: 13 }}>
          {statusMsg}{' '}
          {publishedUrl && (
            <a href={publishedUrl} target="_blank" rel="noreferrer" style={{ fontWeight: 800, color: '#9f1239' }}>
              Open live link →
            </a>
          )}
        </div>
      )}

      {compact && (
        <div className="ny3d-switch" role="group" aria-label="Builder view">
          <button type="button" aria-pressed={panel === 'edit'} onClick={() => setPanel('edit')}>Edit</button>
          <button type="button" aria-pressed={panel === 'preview'} onClick={() => setPanel('preview')}>Preview</button>
        </div>
      )}
      <div className="ny3d-workspace">
        <div className="ny3d-fields" hidden={compact && panel !== 'edit'}>
          <label style={{ fontSize: 12, fontWeight: 700 }}>
            Recipient Name
            <input value={recipientName} onChange={(e) => setRecipientName(e.target.value)} style={inp} />
          </label>
          <label style={{ fontSize: 12, fontWeight: 700 }}>
            Sender Name
            <input value={senderName} onChange={(e) => setSenderName(e.target.value)} style={inp} />
          </label>
          <label style={{ fontSize: 12, fontWeight: 700 }}>
            Year
            <input value={year} onChange={(e) => setYear(e.target.value)} maxLength={4} style={inp} />
          </label>
          <label style={{ fontSize: 12, fontWeight: 700 }}>
            Theme
            <select value={theme} onChange={(e) => setTheme(e.target.value as NewYear3DTheme)} style={inp}>
              {(Object.keys(NEWYEAR3D_THEME_TOKENS) as NewYear3DTheme[]).map((k) => (
                <option key={k} value={k}>
                  {NEWYEAR3D_THEME_TOKENS[k].label}
                </option>
              ))}
            </select>
          </label>
          <label style={{ fontSize: 12, fontWeight: 700 }}>
            Opening Greeting
            <textarea rows={3} value={introLine} onChange={(e) => setIntroLine(e.target.value)} style={inp} />
          </label>
          <label style={{ fontSize: 12, fontWeight: 700 }}>
            3 Memory Strip Lines (one per line)
            <textarea rows={3} value={memoriesText} onChange={(e) => setMemoriesText(e.target.value)} style={inp} />
          </label>
          <label style={{ fontSize: 12, fontWeight: 700 }}>
            Default Wish Lantern Text
            <textarea rows={3} value={wishPrompt} onChange={(e) => setWishPrompt(e.target.value)} style={inp} />
          </label>
          <label style={{ fontSize: 12, fontWeight: 700 }}>
            New Year Letter
            <textarea rows={4} value={letterBody} onChange={(e) => setLetterBody(e.target.value)} style={inp} />
          </label>
          <label style={{ fontSize: 12, fontWeight: 700 }}>
            Music Mode
            <select value={musicTrack} onChange={(e) => setMusicTrack(e.target.value as NewYear3DMusicTrack)} style={inp}>
              <option value="celebration">Celebration Chimes</option>
              <option value="soft-piano">Soft Piano</option>
              <option value="silent">Silent</option>
            </select>
          </label>
          <label style={{ fontSize: 12, fontWeight: 700 }}>
            Optional Passcode Lock
            <input value={passcode} onChange={(e) => setPasscode(e.target.value)} placeholder="Leave blank for open link" style={inp} />
          </label>
        </div>

        {(!compact || panel === 'preview') && (
          <DevicePreview>
            <React.Suspense fallback={<p role="status">Loading the rooftop…</p>}>
              <NewYear3DExperience manifest={manifest} data={currentData} mode="preview" paused={!!guestCard || showUpgrade} />
            </React.Suspense>
          </DevicePreview>
        )}
      </div>

      {guestCard && (
        <GuestCheckout card={guestCard} price={priceInr} onClose={() => setGuestCard(null)}
          onPublished={(url, email) => {
            setPublishedUrl(url);
            setStatusMsg('Published! Your surprise is saved under ' + email + '.');
            setGuestCard(null);
          }} />
      )}
      <ProUpgradeModal
        open={showUpgrade}
        onClose={() => setShowUpgrade(false)}
        onUnlocked={() => {
          void refreshUserEntitlements();
        }}
        onContinue={() => {
          setShowUpgrade(false);
          void handlePublish(true);
        }}
        templateSlug={productSlug}
        templateTitle={manifest.name}
        templatePriceInr={priceInr}
      />
    </div>
  );
};

const inp: React.CSSProperties = {
  display: 'block',
  width: '100%',
  boxSizing: 'border-box',
  marginTop: 4,
  padding: '9px 11px',
  borderRadius: 10,
  border: '1px solid #cbd5e1',
  fontSize: 16,
  fontWeight: 500,
};
