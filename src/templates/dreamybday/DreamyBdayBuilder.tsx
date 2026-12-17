import { DevicePreview } from '../../components/DevicePreview';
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
  type DreamyBdayPhoto,
  type DreamyBdayTheme,
} from './manifest';
import './dreamybday.css';

async function compressPhotoFile(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Could not read image'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('Invalid image'));
      img.onload = () => {
        const maxDim = 640;
        const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
        const w = Math.max(1, Math.round(img.width * scale));
        const h = Math.max(1, Math.round(img.height * scale));
        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d');
        if (!ctx) return reject(new Error('Canvas unavailable'));
        ctx.drawImage(img, 0, 0, w, h);
        resolve(canvas.toDataURL('image/jpeg', 0.8));
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}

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
  const [heroCaption, setHeroCaption] = useState(DREAMYBDAY_DEFAULT_DATA.heroCaption);
  const [unlockPin, setUnlockPin] = useState(DREAMYBDAY_DEFAULT_DATA.unlockPin);
  const [stickyNote1, setStickyNote1] = useState(DREAMYBDAY_DEFAULT_DATA.stickyNote1);
  const [stickyNote2, setStickyNote2] = useState(DREAMYBDAY_DEFAULT_DATA.stickyNote2);
  const [letterBody, setLetterBody] = useState(DREAMYBDAY_DEFAULT_DATA.letterBody);
  const [photos, setPhotos] = useState<DreamyBdayPhoto[]>(DREAMYBDAY_DEFAULT_DATA.photos);
  const [capsulesText, setCapsulesText] = useState(DREAMYBDAY_DEFAULT_DATA.capsules.join('\n'));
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
        if (d.heroCaption) setHeroCaption(d.heroCaption);
        if (d.unlockPin) setUnlockPin(d.unlockPin);
        if (d.stickyNote1) setStickyNote1(d.stickyNote1);
        if (d.stickyNote2) setStickyNote2(d.stickyNote2);
        setLetterBody(d.letterBody || DREAMYBDAY_DEFAULT_DATA.letterBody);
        if (Array.isArray(d.photos) && d.photos.length > 0) setPhotos(d.photos);
        if (Array.isArray(d.capsules) && d.capsules.length > 0) setCapsulesText(d.capsules.join('\n'));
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

  const capsules = capsulesText.split('\n').map((s) => s.trim()).filter(Boolean).slice(0, 6);
  const wishes = wishesText.split('\n').map((s) => s.trim()).filter(Boolean).slice(0, 5);
  const coupons = couponsText.split('\n').map((s) => s.trim()).filter(Boolean).slice(0, 5);

  const currentData: DreamyBdayData = {
    recipientName: recipientName.trim() || 'Anvi',
    senderName: senderName.trim() || 'Anubhav',
    age: age.trim(),
    theme,
    heroCaption: heroCaption.trim() || DREAMYBDAY_DEFAULT_DATA.heroCaption,
    unlockPin: unlockPin.replace(/\D/g, '').slice(0, 4) || '1402',
    stickyNote1: stickyNote1.trim() || DREAMYBDAY_DEFAULT_DATA.stickyNote1,
    stickyNote2: stickyNote2.trim() || DREAMYBDAY_DEFAULT_DATA.stickyNote2,
    letterBody: letterBody.trim() || DREAMYBDAY_DEFAULT_DATA.letterBody,
    photos,
    capsules: capsules.length > 0 ? capsules : DREAMYBDAY_DEFAULT_DATA.capsules,
    wishes: wishes.length > 0 ? wishes : DREAMYBDAY_DEFAULT_DATA.wishes,
    coupons: coupons.length > 0 ? coupons : DREAMYBDAY_DEFAULT_DATA.coupons,
    musicTrack,
  };

  const handlePhotoUpload = async (idx: number, file?: File) => {
    if (!file) return;
    try {
      const dataUrl = await compressPhotoFile(file);
      setPhotos((prev) =>
        prev.map((p, i) => (i === idx ? { ...p, url: dataUrl } : p))
      );
    } catch {
      setStatusMsg('Could not process that image. Please try a JPG/PNG under 5 MB.');
    }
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
          heroCaption: currentData.heroCaption,
          unlockPin: currentData.unlockPin,
          stickyNote1: currentData.stickyNote1,
          stickyNote2: currentData.stickyNote2,
          letterBody: currentData.letterBody,
          photos: currentData.photos,
          capsules: currentData.capsules,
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
            <input value={recipientName} onChange={(e) => setRecipientName(e.target.value)} maxLength={40} style={{ width: '100%', padding: 9, borderRadius: 8, border: '1px solid #FBCFE8', marginTop: 4 }} />
          </label>

          <label style={{ fontSize: 13, fontWeight: 700 }}>
            From (Your Name)
            <input value={senderName} onChange={(e) => setSenderName(e.target.value)} maxLength={40} style={{ width: '100%', padding: 9, borderRadius: 8, border: '1px solid #FBCFE8', marginTop: 4 }} />
          </label>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
            <label style={{ fontSize: 13, fontWeight: 700 }}>
              Age
              <input value={age} onChange={(e) => setAge(e.target.value)} maxLength={10} style={{ width: '100%', padding: 9, borderRadius: 8, border: '1px solid #FBCFE8', marginTop: 4 }} />
            </label>
            <label style={{ fontSize: 13, fontWeight: 700 }}>
              4-Digit Keypad Code
              <input value={unlockPin} onChange={(e) => setUnlockPin(e.target.value)} maxLength={4} style={{ width: '100%', padding: 9, borderRadius: 8, border: '1px solid #FBCFE8', marginTop: 4 }} />
            </label>
          </div>

          <label style={{ fontSize: 13, fontWeight: 700 }}>
            Hero Subtitle
            <input value={heroCaption} onChange={(e) => setHeroCaption(e.target.value)} maxLength={48} style={{ width: '100%', padding: 9, borderRadius: 8, border: '1px solid #FBCFE8', marginTop: 4 }} />
          </label>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
            <label style={{ fontSize: 13, fontWeight: 700 }}>
              Sticky Note 1
              <input value={stickyNote1} onChange={(e) => setStickyNote1(e.target.value)} maxLength={40} style={{ width: '100%', padding: 9, borderRadius: 8, border: '1px solid #FBCFE8', marginTop: 4 }} />
            </label>
            <label style={{ fontSize: 13, fontWeight: 700 }}>
              Sticky Note 2
              <input value={stickyNote2} onChange={(e) => setStickyNote2(e.target.value)} maxLength={40} style={{ width: '100%', padding: 9, borderRadius: 8, border: '1px solid #FBCFE8', marginTop: 4 }} />
            </label>
          </div>

          <label style={{ fontSize: 13, fontWeight: 700 }}>
            Birthday Letter
            <textarea rows={3} value={letterBody} onChange={(e) => setLetterBody(e.target.value)} maxLength={800} style={{ width: '100%', padding: 9, borderRadius: 8, border: '1px solid #FBCFE8', marginTop: 4 }} />
          </label>

          <div style={{ fontSize: 13, fontWeight: 700 }}>
            3D Photo Ring Memories (Upload Photos + Captions)
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8, marginTop: 6 }}>
              {photos.map((ph, idx) => (
                <div key={ph.id} style={{ padding: 10, borderRadius: 10, background: '#FDF2F8', border: '1px solid #FBCFE8', display: 'flex', flexDirection: 'column', gap: 6 }}>
                  <input
                    value={ph.caption}
                    onChange={(e) =>
                      setPhotos((prev) =>
                        prev.map((item, i) => (i === idx ? { ...item, caption: e.target.value } : item))
                      )
                    }
                    maxLength={80}
                    placeholder={`Photo ${idx + 1} caption`}
                    style={{ width: '100%', padding: 7, borderRadius: 8, border: '1px solid #FBCFE8' }}
                  />
                  <input
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    onChange={(e) => void handlePhotoUpload(idx, e.target.files?.[0])}
                    style={{ fontSize: 12 }}
                  />
                </div>
              ))}
            </div>
          </div>

          <label style={{ fontSize: 13, fontWeight: 700 }}>
            Capsule Reasons (one per line)
            <textarea rows={2} value={capsulesText} onChange={(e) => setCapsulesText(e.target.value)} style={{ width: '100%', padding: 9, borderRadius: 8, border: '1px solid #FBCFE8', marginTop: 4 }} />
          </label>

          <label style={{ fontSize: 13, fontWeight: 700 }}>
            Balloon Notes (one per line)
            <textarea rows={2} value={wishesText} onChange={(e) => setWishesText(e.target.value)} style={{ width: '100%', padding: 9, borderRadius: 8, border: '1px solid #FBCFE8', marginTop: 4 }} />
          </label>

          <label style={{ fontSize: 13, fontWeight: 700 }}>
            Gift Coupons (one per line)
            <textarea rows={2} value={couponsText} onChange={(e) => setCouponsText(e.target.value)} style={{ width: '100%', padding: 9, borderRadius: 8, border: '1px solid #FBCFE8', marginTop: 4 }} />
          </label>

          <label style={{ fontSize: 13, fontWeight: 700 }}>
            Optional Link Passcode
            <input value={passcode} onChange={(e) => setPasscode(e.target.value)} maxLength={12} placeholder="Leave blank for open link" style={{ width: '100%', padding: 9, borderRadius: 8, border: '1px solid #FBCFE8', marginTop: 4 }} />
          </label>
        </div>

        <DevicePreview>
            <DreamyBdayExperience manifest={manifest} data={currentData} mode="preview" />
          </DevicePreview>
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
