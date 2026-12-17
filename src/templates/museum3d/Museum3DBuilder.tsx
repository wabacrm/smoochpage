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
import { Museum3DExperience } from './Museum3DExperience';
import {
  MUSEUM3D_DEFAULT_DATA,
  MUSEUM3D_THEME_TOKENS,
  type Museum3DData,
  type Museum3DDance,
  type Museum3DFloor,
  type Museum3DMusicTrack,
  type Museum3DTheme,
} from './manifest';
import './museum3d.css';

export const Museum3DBuilder: React.FC<TemplateBuilderProps> = ({
  manifest,
  productSlug,
  priceInr,
}) => {
  const { user } = useAuth();
  const [searchParams] = useSearchParams();
  const entitlements = useEntitlements();
  const editCardId = searchParams.get('edit');

  const [recipientName, setRecipientName] = useState(MUSEUM3D_DEFAULT_DATA.recipientName);
  const [senderName, setSenderName] = useState(MUSEUM3D_DEFAULT_DATA.senderName);
  const [theme, setTheme] = useState<Museum3DTheme>(MUSEUM3D_DEFAULT_DATA.theme);
  const [welcomeLine, setWelcomeLine] = useState(MUSEUM3D_DEFAULT_DATA.welcomeLine);
  const [floors, setFloors] = useState<Museum3DFloor[]>(MUSEUM3D_DEFAULT_DATA.floors);
  const [defaultDance, setDefaultDance] = useState<Museum3DDance>(MUSEUM3D_DEFAULT_DATA.defaultDance);
  const [letterBody, setLetterBody] = useState(MUSEUM3D_DEFAULT_DATA.letterBody);
  const [musicTrack, setMusicTrack] = useState<Museum3DMusicTrack>(MUSEUM3D_DEFAULT_DATA.musicTrack);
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
        if (cancelled || !res.card?.museum3d) return;
        const m = res.card.museum3d;
        setRecipientName(res.card.t || MUSEUM3D_DEFAULT_DATA.recipientName);
        setSenderName(res.card.f || MUSEUM3D_DEFAULT_DATA.senderName);
        setTheme(m.theme || 'ivory');
        setWelcomeLine(m.welcomeLine || MUSEUM3D_DEFAULT_DATA.welcomeLine);
        if (Array.isArray(m.floors) && m.floors.length > 0) setFloors(m.floors);
        setDefaultDance(m.defaultDance || 'sway');
        setLetterBody(m.letterBody || MUSEUM3D_DEFAULT_DATA.letterBody);
        setMusicTrack(m.musicTrack || 'museum-waltz');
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

  const currentData: Museum3DData = {
    recipientName: recipientName.trim() || 'Aanya',
    senderName: senderName.trim() || 'Kabir',
    theme,
    welcomeLine: welcomeLine.trim() || MUSEUM3D_DEFAULT_DATA.welcomeLine,
    floors,
    defaultDance,
    letterBody: letterBody.trim() || MUSEUM3D_DEFAULT_DATA.letterBody,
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
        k: 'museum3d',
        t: currentData.recipientName,
        f: currentData.senderName,
        m: currentData.letterBody.slice(0, 400),
        s: 'b',
        i: generateShortId(),
        oc: 'Love',
        th: 'parchment',
        lg: 'english',
        ...(passcode.trim() ? { pc: passcode.trim() } : {}),
        museum3d: {
          theme: currentData.theme,
          welcomeLine: currentData.welcomeLine,
          floors: currentData.floors,
          defaultDance: currentData.defaultDance,
          letterBody: currentData.letterBody,
          musicTrack: currentData.musicTrack,
        },
      };
      const res = await saveCardAndBuildShareUrl(payload, editCardId || undefined);
      if (!res.ok || !res.url) {
        setStatusMsg(!res.ok && res.error ? res.error : 'Could not publish 3D Museum.');
        return;
      }
      setPublishedUrl(res.url);
      setStatusMsg('Published & ready to share!');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div style={{ minHeight: '100dvh', background: '#FAF7F2', color: '#302A2C', padding: '16px' }}>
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
          <Link to={templatePath(productSlug)} style={{ fontSize: 13, color: '#9F1239', fontWeight: 600 }}>
            ← Back to Product
          </Link>
          <h1 style={{ margin: '4px 0 0', fontSize: 22, fontWeight: 800 }}>3D Museum Builder</h1>
        </div>
        <button
          type="button"
          disabled={saving}
          onClick={() => void handlePublish()}
          style={{
            padding: '9px 18px',
            borderRadius: 10,
            border: 'none',
            background: '#9F1239',
            color: '#fff',
            fontWeight: 700,
            cursor: 'pointer',
          }}
        >
          {saving ? 'Publishing…' : canPublish ? 'Publish & Get Link' : `Publish · ₹${priceInr}`}
        </button>
      </div>

      {statusMsg && (
        <div
          style={{
            maxWidth: 1120,
            margin: '0 auto 14px',
            padding: '10px 14px',
            borderRadius: 10,
            background: '#FEF3C7',
            fontSize: 13,
          }}
        >
          {statusMsg}{' '}
          {publishedUrl && (
            <a href={publishedUrl} target="_blank" rel="noreferrer" style={{ fontWeight: 700, color: '#9F1239' }}>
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
            border: '1px solid #EADBC8',
            display: 'flex',
            flexDirection: 'column',
            gap: 12,
          }}
        >
          <label style={{ fontSize: 13, fontWeight: 700 }}>
            Gallery Palette
            <div style={{ display: 'flex', gap: 8, marginTop: 6, flexWrap: 'wrap' }}>
              {(Object.keys(MUSEUM3D_THEME_TOKENS) as Museum3DTheme[]).map((t) => (
                <button
                  key={t}
                  type="button"
                  onClick={() => setTheme(t)}
                  style={{
                    padding: '6px 12px',
                    borderRadius: 999,
                    border: theme === t ? '2px solid #9F1239' : '1px solid #D6C5B3',
                    background: theme === t ? '#FFF1F2' : '#fff',
                    fontSize: 12,
                    fontWeight: 600,
                    cursor: 'pointer',
                  }}
                >
                  {MUSEUM3D_THEME_TOKENS[t].label}
                </button>
              ))}
            </div>
          </label>

          <label style={{ fontSize: 13, fontWeight: 700 }}>
            Honoree (Recipient)
            <input
              value={recipientName}
              onChange={(e) => setRecipientName(e.target.value)}
              maxLength={40}
              style={{ width: '100%', padding: 9, borderRadius: 8, border: '1px solid #D6C5B3', marginTop: 4 }}
            />
          </label>

          <label style={{ fontSize: 13, fontWeight: 700 }}>
            Curator (Your Name)
            <input
              value={senderName}
              onChange={(e) => setSenderName(e.target.value)}
              maxLength={40}
              style={{ width: '100%', padding: 9, borderRadius: 8, border: '1px solid #D6C5B3', marginTop: 4 }}
            />
          </label>

          <label style={{ fontSize: 13, fontWeight: 700 }}>
            Entrance Plaque
            <input
              value={welcomeLine}
              onChange={(e) => setWelcomeLine(e.target.value)}
              maxLength={160}
              style={{ width: '100%', padding: 9, borderRadius: 8, border: '1px solid #D6C5B3', marginTop: 4 }}
            />
          </label>

          {floors.map((fl, idx) => (
            <div key={fl.id} style={{ padding: 10, borderRadius: 10, background: '#FAF7F2', border: '1px solid #EADBC8' }}>
              <div style={{ fontSize: 12, fontWeight: 700, marginBottom: 4 }}>{fl.label}</div>
              <input
                value={fl.caption}
                onChange={(e) =>
                  setFloors((prev) =>
                    prev.map((item, i) => (i === idx ? { ...item, caption: e.target.value } : item))
                  )
                }
                maxLength={200}
                style={{ width: '100%', padding: 8, borderRadius: 8, border: '1px solid #D6C5B3' }}
              />
            </div>
          ))}

          <label style={{ fontSize: 13, fontWeight: 700 }}>
            Curator’s Final Letter
            <textarea
              rows={3}
              value={letterBody}
              onChange={(e) => setLetterBody(e.target.value)}
              maxLength={800}
              style={{ width: '100%', padding: 9, borderRadius: 8, border: '1px solid #D6C5B3', marginTop: 4 }}
            />
          </label>

          <label style={{ fontSize: 13, fontWeight: 700 }}>
            Optional Passcode
            <input
              value={passcode}
              onChange={(e) => setPasscode(e.target.value)}
              maxLength={12}
              placeholder="Leave blank for open link"
              style={{ width: '100%', padding: 9, borderRadius: 8, border: '1px solid #D6C5B3', marginTop: 4 }}
            />
          </label>
        </div>

        <DevicePreview>
            <Museum3DExperience manifest={manifest} data={currentData} mode="preview" />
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
