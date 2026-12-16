import React, { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { ProUpgradeModal } from '../../components/ProUpgradeModal';
import { apiRequest } from '../../lib/api';
import { useAuth } from '../../lib/auth';
import { MohitAuthModal } from '../../mohit/components/MohitAuthModal';
import { templatePath } from '../../routes';
import type { CardPayload } from '../../types/card';
import { generateShortId, saveCardAndBuildShareUrl } from '../../utils/codec';
import { refreshUserEntitlements, useEntitlements } from '../../utils/payment';
import type { TemplateBuilderProps } from '../types';
import { DreamyBdayExperience } from './DreamyBdayExperience';
import {
  DREAMYBDAY_DEFAULT_DATA,
  DREAMYBDAY_THEME_TOKENS,
  type DreamyBdayData,
  type DreamyBdayMusicTrack,
  type DreamyBdayTheme,
} from './manifest';
import './dreamybday.css';

export const DreamyBdayBuilder: React.FC<TemplateBuilderProps> = ({
  manifest,
  productSlug,
  priceInr,
}) => {
  const { user } = useAuth();
  const [searchParams] = useSearchParams();
  const entitlements = useEntitlements();
  const editCardId = searchParams.get('edit');

  const [recipientName, setRecipientName] = useState(DREAMYBDAY_DEFAULT_DATA.recipientName);
  const [senderName, setSenderName] = useState(DREAMYBDAY_DEFAULT_DATA.senderName);
  const [age, setAge] = useState(DREAMYBDAY_DEFAULT_DATA.age);
  const [theme, setTheme] = useState<DreamyBdayTheme>(DREAMYBDAY_DEFAULT_DATA.theme);
  const [letterBody, setLetterBody] = useState(DREAMYBDAY_DEFAULT_DATA.letterBody);
  const [wishesText, setWishesText] = useState(DREAMYBDAY_DEFAULT_DATA.wishes.join('\n'));
  const [couponsText, setCouponsText] = useState(DREAMYBDAY_DEFAULT_DATA.coupons.join('\n'));
  const [musicTrack, setMusicTrack] = useState<DreamyBdayMusicTrack>(
    DREAMYBDAY_DEFAULT_DATA.musicTrack
  );
  const [passcode, setPasscode] = useState('');
  const [saving, setSaving] = useState(false);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [publishedUrl, setPublishedUrl] = useState<string | null>(null);
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [showUpgrade, setShowUpgrade] = useState(false);

  useEffect(() => {
    if (!editCardId) return;
    let cancelled = false;
    apiRequest<{ ok?: boolean; card?: CardPayload }>(
      `/api/card.php?id=${encodeURIComponent(editCardId)}`,
      { auth: true }
    )
      .then((res) => {
        if (cancelled || !res.card?.dreamybday) return;
        const d = res.card.dreamybday;
        setRecipientName(res.card.t || DREAMYBDAY_DEFAULT_DATA.recipientName);
        setSenderName(res.card.f || DREAMYBDAY_DEFAULT_DATA.senderName);
        setAge(d.age || DREAMYBDAY_DEFAULT_DATA.age);
        setTheme(d.theme || 'blush');
        setLetterBody(d.letterBody || DREAMYBDAY_DEFAULT_DATA.letterBody);
        if (Array.isArray(d.wishes) && d.wishes.length > 0) setWishesText(d.wishes.join('\n'));
        if (Array.isArray(d.coupons) && d.coupons.length > 0) setCouponsText(d.coupons.join('\n'));
        setMusicTrack(d.musicTrack || 'birthday-musicbox');
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [editCardId]);

  const canPublish =
    (entitlements.owned_templates ?? []).some(
      (t) => t.template_slug === productSlug || t.template_key === manifest.templateKey
    ) || entitlements.is_pro;

  const wishes = wishesText
    .split('\n')
    .map((s) => s.trim())
    .filter(Boolean)
    .slice(0, 5);
  const coupons = couponsText
    .split('\n')
    .map((s) => s.trim())
    .filter(Boolean)
    .slice(0, 5);

  const currentData: DreamyBdayData = {
    recipientName: recipientName.trim() || 'Aanya',
    senderName: senderName.trim() || 'Kabir',
    age: age.trim(),
    theme,
    letterBody: letterBody.trim() || DREAMYBDAY_DEFAULT_DATA.letterBody,
    wishes: wishes.length > 0 ? wishes : DREAMYBDAY_DEFAULT_DATA.wishes,
    coupons: coupons.length > 0 ? coupons : DREAMYBDAY_DEFAULT_DATA.coupons,
    musicTrack,
  };

  const handlePublish = async () => {
    setStatusMsg(null);
    if (!user) {
      setAuthModalOpen(true);
      return;
    }
    if (!canPublish) {
      setShowUpgrade(true);
      return;
    }
    setSaving(true);
    try {
      const payload: CardPayload = {
        k: 'dreamybday',
        t: currentData.recipientName,
        f: currentData.senderName,
        m: currentData.letterBody.slice(0, 400),
        s: 'b',
        i: generateShortId(),
        oc: 'Birthday',
        th: 'blush',
        lg: 'english',
        ...(passcode.trim() ? { pc: passcode.trim() } : {}),
        dreamybday: {
          age: currentData.age,
          theme: currentData.theme,
          letterBody: currentData.letterBody,
          wishes: currentData.wishes,
          coupons: currentData.coupons,
          musicTrack: currentData.musicTrack,
        },
      };
      const res = await saveCardAndBuildShareUrl(payload, editCardId || undefined);
      if (!res.ok || !res.url) {
        setStatusMsg(!res.ok && res.error ? res.error : 'Could not publish Dreamy 3D Birthday.');
        return;
      }
      setPublishedUrl(res.url);
      setStatusMsg('Published & ready to share!');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div style={{ minHeight: '100dvh', background: '#FFF7FA', color: '#3B1024', padding: '16px' }}>
      <div
        style={{
          maxWidth: 1120,
          margin: '0 auto 16px',
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          flexWrap: 'wrap',
          gap: 10,
        }}
      >
        <div>
          <Link to={templatePath(productSlug)} style={{ fontSize: 13, color: '#DB2777', fontWeight: 600 }}>
            ← Back to Product
          </Link>
          <h1 style={{ margin: '4px 0 0', fontSize: 22, fontWeight: 800 }}>
            Dreamy 3D Birthday Builder
          </h1>
        </div>
        <button
          type="button"
          disabled={saving}
          onClick={() => void handlePublish()}
          style={{
            padding: '9px 18px',
            borderRadius: 10,
            border: 'none',
            background: '#DB2777',
            color: '#fff',
            fontWeight: 700,
            cursor: 'pointer',
          }}
        >
          {saving ? 'Publishing…' : canPublish ? 'Publish & Get Link' : `Publish · ₹${priceInr}`}
        </button>
      </div>

      {statusMsg && (
        <div style={{ maxWidth: 1120, margin: '0 auto 14px', padding: '10px 14px', borderRadius: 10, background: '#FEF3C7', fontSize: 13 }}>
          {statusMsg}{' '}
          {publishedUrl && (
            <a href={publishedUrl} target="_blank" rel="noreferrer" style={{ fontWeight: 700, color: '#DB2777' }}>
              Open Link →
            </a>
          )}
        </div>
      )}

      <div
        style={{
          maxWidth: 1120,
          margin: '0 auto',
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(310px, 1fr))',
          gap: 20,
          alignItems: 'start',
        }}
      >
        <div
          style={{
            background: '#fff',
            borderRadius: 16,
            padding: 18,
            border: '1px solid #FBCFE8',
            display: 'flex',
            flexDirection: 'column',
            gap: 12,
          }}
        >
          <label style={{ fontSize: 13, fontWeight: 700 }}>
            Birthday Theme
            <div style={{ display: 'flex', gap: 8, marginTop: 6, flexWrap: 'wrap' }}>
              {(Object.keys(DREAMYBDAY_THEME_TOKENS) as DreamyBdayTheme[]).map((t) => (
                <button
                  key={t}
                  type="button"
                  onClick={() => setTheme(t)}
                  style={{
                    padding: '6px 12px',
                    borderRadius: 999,
                    border: theme === t ? '2px solid #DB2777' : '1px solid #FBCFE8',
                    background: theme === t ? '#FDF2F8' : '#fff',
                    fontSize: 12,
                    fontWeight: 600,
                    cursor: 'pointer',
                  }}
                >
                  {DREAMYBDAY_THEME_TOKENS[t].label}
                </button>
              ))}
            </div>
          </label>

          <label style={{ fontSize: 13, fontWeight: 700 }}>
            Birthday Star (Recipient)
            <input
              value={recipientName}
              onChange={(e) => setRecipientName(e.target.value)}
              maxLength={40}
              style={{ width: '100%', padding: 9, borderRadius: 8, border: '1px solid #FBCFE8', marginTop: 4 }}
            />
          </label>

          <label style={{ fontSize: 13, fontWeight: 700 }}>
            From (Your Name)
            <input
              value={senderName}
              onChange={(e) => setSenderName(e.target.value)}
              maxLength={40}
              style={{ width: '100%', padding: 9, borderRadius: 8, border: '1px solid #FBCFE8', marginTop: 4 }}
            />
          </label>

          <label style={{ fontSize: 13, fontWeight: 700 }}>
            Age / Milestone
            <input
              value={age}
              onChange={(e) => setAge(e.target.value)}
              maxLength={10}
              style={{ width: '100%', padding: 9, borderRadius: 8, border: '1px solid #FBCFE8', marginTop: 4 }}
            />
          </label>

          <label style={{ fontSize: 13, fontWeight: 700 }}>
            Birthday Letter
            <textarea
              rows={3}
              value={letterBody}
              onChange={(e) => setLetterBody(e.target.value)}
              maxLength={800}
              style={{ width: '100%', padding: 9, borderRadius: 8, border: '1px solid #FBCFE8', marginTop: 4 }}
            />
          </label>

          <label style={{ fontSize: 13, fontWeight: 700 }}>
            Balloon Notes (one per line)
            <textarea
              rows={3}
              value={wishesText}
              onChange={(e) => setWishesText(e.target.value)}
              style={{ width: '100%', padding: 9, borderRadius: 8, border: '1px solid #FBCFE8', marginTop: 4 }}
            />
          </label>

          <label style={{ fontSize: 13, fontWeight: 700 }}>
            Gift Coupons (one per line)
            <textarea
              rows={3}
              value={couponsText}
              onChange={(e) => setCouponsText(e.target.value)}
              style={{ width: '100%', padding: 9, borderRadius: 8, border: '1px solid #FBCFE8', marginTop: 4 }}
            />
          </label>

          <label style={{ fontSize: 13, fontWeight: 700 }}>
            Optional Passcode
            <input
              value={passcode}
              onChange={(e) => setPasscode(e.target.value)}
              maxLength={12}
              placeholder="Leave blank for open link"
              style={{ width: '100%', padding: 9, borderRadius: 8, border: '1px solid #FBCFE8', marginTop: 4 }}
            />
          </label>
        </div>

        <div style={{ borderRadius: 18, overflow: 'hidden' }}>
          <DreamyBdayExperience manifest={manifest} data={currentData} mode="preview" />
        </div>
      </div>

      <MohitAuthModal
        open={authModalOpen}
        onClose={() => setAuthModalOpen(false)}
        onSuccess={() => {
          setAuthModalOpen(false);
          void refreshUserEntitlements();
        }}
      />
      <ProUpgradeModal
        open={showUpgrade}
        onClose={() => setShowUpgrade(false)}
        onUnlocked={() => {
          setShowUpgrade(false);
          void refreshUserEntitlements();
          void handlePublish();
        }}
        templateSlug={productSlug}
        templateTitle={manifest.name}
      />
    </div>
  );
};
