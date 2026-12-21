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
import { canPublishTemplate, refreshUserEntitlements, useEntitlements } from '../../utils/payment';
import type { TemplateBuilderProps } from '../types';
import { Christmas3DExperience } from './Christmas3DExperience';
import {
  CHRISTMAS3D_DEFAULT_DATA,
  CHRISTMAS3D_THEME_TOKENS,
  type Christmas3DData,
  type Christmas3DMusicTrack,
  type Christmas3DTheme,
} from './manifest';
import './christmas3d.css';

export const Christmas3DBuilder: React.FC<TemplateBuilderProps> = ({
  manifest,
  productSlug,
  priceInr,
}) => {
  const { user } = useAuth();
  const [searchParams] = useSearchParams();
  const entitlements = useEntitlements();
  const editCardId = searchParams.get('edit');

  const [recipientName, setRecipientName] = useState(CHRISTMAS3D_DEFAULT_DATA.recipientName);
  const [senderName, setSenderName] = useState(CHRISTMAS3D_DEFAULT_DATA.senderName);
  const [theme, setTheme] = useState<Christmas3DTheme>(CHRISTMAS3D_DEFAULT_DATA.theme);
  const [introLine, setIntroLine] = useState(CHRISTMAS3D_DEFAULT_DATA.introLine);
  const [stopsText, setStopsText] = useState(CHRISTMAS3D_DEFAULT_DATA.stops.join('\n'));
  const [letterBody, setLetterBody] = useState(CHRISTMAS3D_DEFAULT_DATA.letterBody);
  const [musicTrack, setMusicTrack] = useState<Christmas3DMusicTrack>(
    CHRISTMAS3D_DEFAULT_DATA.musicTrack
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
        if (cancelled || !res.card?.christmas3d) return;
        const c = res.card.christmas3d;
        setRecipientName(res.card.t || CHRISTMAS3D_DEFAULT_DATA.recipientName);
        setSenderName(res.card.f || CHRISTMAS3D_DEFAULT_DATA.senderName);
        setTheme(c.theme || 'snowfall');
        setIntroLine(c.introLine || CHRISTMAS3D_DEFAULT_DATA.introLine);
        if (Array.isArray(c.stops) && c.stops.length > 0) setStopsText(c.stops.join('\n'));
        setLetterBody(c.letterBody || CHRISTMAS3D_DEFAULT_DATA.letterBody);
        setMusicTrack(c.musicTrack || 'jingle-bells');
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [editCardId]);

  const canPublish = canPublishTemplate(entitlements, productSlug, manifest.templateKey, priceInr);

  const stops = stopsText
    .split('\n')
    .map((s) => s.trim())
    .filter(Boolean)
    .slice(0, 4);

  const currentData: Christmas3DData = {
    recipientName: recipientName.trim() || 'Aanya',
    senderName: senderName.trim() || 'Kabir',
    theme,
    introLine: introLine.trim() || CHRISTMAS3D_DEFAULT_DATA.introLine,
    stops: stops.length > 0 ? stops : CHRISTMAS3D_DEFAULT_DATA.stops,
    letterBody: letterBody.trim() || CHRISTMAS3D_DEFAULT_DATA.letterBody,
    musicTrack,
  };

  const handlePublish = async (skipClientGate = false) => {
    setStatusMsg(null);
    if (!user) {
      setAuthModalOpen(true);
      return;
    }
    if (!skipClientGate && !canPublish) {
      setShowUpgrade(true);
      return;
    }
    setSaving(true);
    try {
      const cardId = editCardId || undefined;
      const payload: CardPayload = {
        k: 'christmas3d',
        t: currentData.recipientName,
        f: currentData.senderName,
        m: currentData.letterBody.slice(0, 400),
        s: 'b',
        i: generateShortId(),
        oc: 'Festive',
        th: 'midnight',
        lg: 'english',
        ...(passcode.trim() ? { pc: passcode.trim() } : {}),
        christmas3d: {
          theme: currentData.theme,
          introLine: currentData.introLine,
          stops: currentData.stops,
          letterBody: currentData.letterBody,
          musicTrack: currentData.musicTrack,
        },
      };
      const res = await saveCardAndBuildShareUrl(payload, cardId ? { editCardId: cardId } : undefined);
      if (!res.ok || !res.url) {
        setStatusMsg(!res.ok && res.error ? res.error : 'Could not publish Christmas Wonderland.');
        return;
      }
      setPublishedUrl(res.url);
      setStatusMsg('Published & ready to share!');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div style={{ minHeight: '100dvh', background: '#F8FAFC', color: '#0F172A', padding: '16px' }}>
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
          <Link to={templatePath(productSlug)} style={{ fontSize: 13, color: '#DC2626', fontWeight: 600 }}>
            ← Back to Product
          </Link>
          <h1 style={{ margin: '4px 0 0', fontSize: 22, fontWeight: 800 }}>
            Christmas Wonderland 3D Builder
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
            background: '#DC2626',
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
            <a href={publishedUrl} target="_blank" rel="noreferrer" style={{ fontWeight: 700, color: '#DC2626' }}>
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
            border: '1px solid #E2E8F0',
            display: 'flex',
            flexDirection: 'column',
            gap: 12,
          }}
        >
          <label style={{ fontSize: 13, fontWeight: 700 }}>
            Wonderland Theme
            <div style={{ display: 'flex', gap: 8, marginTop: 6, flexWrap: 'wrap' }}>
              {(Object.keys(CHRISTMAS3D_THEME_TOKENS) as Christmas3DTheme[]).map((t) => (
                <button
                  key={t}
                  type="button"
                  onClick={() => setTheme(t)}
                  style={{
                    padding: '6px 12px',
                    borderRadius: 999,
                    border: theme === t ? '2px solid #DC2626' : '1px solid #CBD5E1',
                    background: theme === t ? '#FEF2F2' : '#fff',
                    fontSize: 12,
                    fontWeight: 600,
                    cursor: 'pointer',
                  }}
                >
                  {CHRISTMAS3D_THEME_TOKENS[t].label}
                </button>
              ))}
            </div>
          </label>

          <label style={{ fontSize: 13, fontWeight: 700 }}>
            Recipient Name
            <input
              value={recipientName}
              onChange={(e) => setRecipientName(e.target.value)}
              maxLength={40}
              style={{ width: '100%', padding: 9, borderRadius: 8, border: '1px solid #CBD5E1', marginTop: 4 }}
            />
          </label>

          <label style={{ fontSize: 13, fontWeight: 700 }}>
            Sender Name
            <input
              value={senderName}
              onChange={(e) => setSenderName(e.target.value)}
              maxLength={40}
              style={{ width: '100%', padding: 9, borderRadius: 8, border: '1px solid #CBD5E1', marginTop: 4 }}
            />
          </label>

          <label style={{ fontSize: 13, fontWeight: 700 }}>
            Intro Greeting
            <input
              value={introLine}
              onChange={(e) => setIntroLine(e.target.value)}
              maxLength={160}
              style={{ width: '100%', padding: 9, borderRadius: 8, border: '1px solid #CBD5E1', marginTop: 4 }}
            />
          </label>

          <label style={{ fontSize: 13, fontWeight: 700 }}>
            Train Stops (up to 4, one per line)
            <textarea
              rows={3}
              value={stopsText}
              onChange={(e) => setStopsText(e.target.value)}
              style={{ width: '100%', padding: 9, borderRadius: 8, border: '1px solid #CBD5E1', marginTop: 4 }}
            />
          </label>

          <label style={{ fontSize: 13, fontWeight: 700 }}>
            Christmas Letter
            <textarea
              rows={3}
              value={letterBody}
              onChange={(e) => setLetterBody(e.target.value)}
              maxLength={800}
              style={{ width: '100%', padding: 9, borderRadius: 8, border: '1px solid #CBD5E1', marginTop: 4 }}
            />
          </label>

          <label style={{ fontSize: 13, fontWeight: 700 }}>
            Optional Passcode
            <input
              value={passcode}
              onChange={(e) => setPasscode(e.target.value)}
              maxLength={12}
              placeholder="Leave blank for open link"
              style={{ width: '100%', padding: 9, borderRadius: 8, border: '1px solid #CBD5E1', marginTop: 4 }}
            />
          </label>
        </div>

        <DevicePreview>
            <Christmas3DExperience manifest={manifest} data={currentData} mode="preview" />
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
