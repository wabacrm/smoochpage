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
import { MyHeroExperience } from './MyHeroExperience';
import {
  MYHERO_DEFAULT_DATA,
  MYHERO_THEME_TOKENS,
  type MyHeroData,
  type MyHeroMedal,
  type MyHeroMusicTrack,
  type MyHeroTheme,
} from './manifest';
import './myhero.css';

export const MyHeroBuilder: React.FC<TemplateBuilderProps> = ({
  manifest,
  productSlug,
  priceInr,
}) => {
  const { user } = useAuth();
  const [searchParams] = useSearchParams();
  const entitlements = useEntitlements();
  const editCardId = searchParams.get('edit');

  const [recipientName, setRecipientName] = useState(MYHERO_DEFAULT_DATA.recipientName);
  const [senderName, setSenderName] = useState(MYHERO_DEFAULT_DATA.senderName);
  const [theme, setTheme] = useState<MyHeroTheme>(MYHERO_DEFAULT_DATA.theme);
  const [awardTitle, setAwardTitle] = useState(MYHERO_DEFAULT_DATA.awardTitle);
  const [awardLine, setAwardLine] = useState(MYHERO_DEFAULT_DATA.awardLine);
  const [medals, setMedals] = useState<MyHeroMedal[]>(MYHERO_DEFAULT_DATA.medals);
  const [skyMessage, setSkyMessage] = useState(MYHERO_DEFAULT_DATA.skyMessage);
  const [letterBody, setLetterBody] = useState(MYHERO_DEFAULT_DATA.letterBody);
  const [musicTrack, setMusicTrack] = useState<MyHeroMusicTrack>(MYHERO_DEFAULT_DATA.musicTrack);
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
        if (cancelled || !res.card?.myhero) return;
        const mh = res.card.myhero;
        setRecipientName(res.card.t || MYHERO_DEFAULT_DATA.recipientName);
        setSenderName(res.card.f || MYHERO_DEFAULT_DATA.senderName);
        setTheme(mh.theme || 'rooftop');
        setAwardTitle(mh.awardTitle || MYHERO_DEFAULT_DATA.awardTitle);
        setAwardLine(mh.awardLine || MYHERO_DEFAULT_DATA.awardLine);
        if (Array.isArray(mh.medals) && mh.medals.length > 0) setMedals(mh.medals);
        setSkyMessage(mh.skyMessage || MYHERO_DEFAULT_DATA.skyMessage);
        setLetterBody(mh.letterBody || MYHERO_DEFAULT_DATA.letterBody);
        setMusicTrack(mh.musicTrack || 'hero-anthem');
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

  const currentData: MyHeroData = {
    recipientName: recipientName.trim() || 'Arjun',
    senderName: senderName.trim() || 'Meera',
    theme,
    awardTitle: awardTitle.trim() || MYHERO_DEFAULT_DATA.awardTitle,
    awardLine: awardLine.trim() || MYHERO_DEFAULT_DATA.awardLine,
    medals,
    skyMessage: skyMessage.trim() || MYHERO_DEFAULT_DATA.skyMessage,
    letterBody: letterBody.trim() || MYHERO_DEFAULT_DATA.letterBody,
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
        k: 'myhero',
        t: currentData.recipientName,
        f: currentData.senderName,
        m: currentData.letterBody.slice(0, 400),
        s: 'b',
        i: generateShortId(),
        oc: 'Love',
        th: 'midnight',
        lg: 'english',
        ...(passcode.trim() ? { pc: passcode.trim() } : {}),
        myhero: {
          theme: currentData.theme,
          awardTitle: currentData.awardTitle,
          awardLine: currentData.awardLine,
          medals: currentData.medals,
          skyMessage: currentData.skyMessage,
          letterBody: currentData.letterBody,
          musicTrack: currentData.musicTrack,
        },
      };
      const res = await saveCardAndBuildShareUrl(payload, editCardId || undefined);
      if (!res.ok || !res.url) {
        setStatusMsg(!res.ok && res.error ? res.error : 'Could not publish My Hero, Always.');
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
          <Link to={templatePath(productSlug)} style={{ fontSize: 13, color: '#B45309', fontWeight: 600 }}>
            ← Back to Product
          </Link>
          <h1 style={{ margin: '4px 0 0', fontSize: 22, fontWeight: 800 }}>
            My Hero, Always Builder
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
            background: '#B45309',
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
            <a href={publishedUrl} target="_blank" rel="noreferrer" style={{ fontWeight: 700, color: '#B45309' }}>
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
            Stage Palette
            <div style={{ display: 'flex', gap: 8, marginTop: 6, flexWrap: 'wrap' }}>
              {(Object.keys(MYHERO_THEME_TOKENS) as MyHeroTheme[]).map((t) => (
                <button
                  key={t}
                  type="button"
                  onClick={() => setTheme(t)}
                  style={{
                    padding: '6px 12px',
                    borderRadius: 999,
                    border: theme === t ? '2px solid #B45309' : '1px solid #CBD5E1',
                    background: theme === t ? '#FEF3C7' : '#fff',
                    fontSize: 12,
                    fontWeight: 600,
                    cursor: 'pointer',
                  }}
                >
                  {MYHERO_THEME_TOKENS[t].label}
                </button>
              ))}
            </div>
          </label>

          <label style={{ fontSize: 13, fontWeight: 700 }}>
            Hero Name (Recipient)
            <input
              value={recipientName}
              onChange={(e) => setRecipientName(e.target.value)}
              maxLength={40}
              style={{ width: '100%', padding: 9, borderRadius: 8, border: '1px solid #CBD5E1', marginTop: 4 }}
            />
          </label>

          <label style={{ fontSize: 13, fontWeight: 700 }}>
            Presented By (Your Name)
            <input
              value={senderName}
              onChange={(e) => setSenderName(e.target.value)}
              maxLength={40}
              style={{ width: '100%', padding: 9, borderRadius: 8, border: '1px solid #CBD5E1', marginTop: 4 }}
            />
          </label>

          <label style={{ fontSize: 13, fontWeight: 700 }}>
            Award Title
            <input
              value={awardTitle}
              onChange={(e) => setAwardTitle(e.target.value)}
              maxLength={60}
              style={{ width: '100%', padding: 9, borderRadius: 8, border: '1px solid #CBD5E1', marginTop: 4 }}
            />
          </label>

          <label style={{ fontSize: 13, fontWeight: 700 }}>
            Drone Skywriting Banner
            <input
              value={skyMessage}
              onChange={(e) => setSkyMessage(e.target.value)}
              maxLength={80}
              style={{ width: '100%', padding: 9, borderRadius: 8, border: '1px solid #CBD5E1', marginTop: 4 }}
            />
          </label>

          {medals.map((md, idx) => (
            <div key={md.id} style={{ padding: 10, borderRadius: 10, background: '#F8FAFC', border: '1px solid #E2E8F0' }}>
              <input
                value={md.title}
                onChange={(e) =>
                  setMedals((prev) =>
                    prev.map((item, i) => (i === idx ? { ...item, title: e.target.value } : item))
                  )
                }
                maxLength={40}
                style={{ width: '100%', padding: 7, borderRadius: 8, border: '1px solid #CBD5E1', marginBottom: 6, fontWeight: 700 }}
              />
              <input
                value={md.detail}
                onChange={(e) =>
                  setMedals((prev) =>
                    prev.map((item, i) => (i === idx ? { ...item, detail: e.target.value } : item))
                  )
                }
                maxLength={140}
                style={{ width: '100%', padding: 7, borderRadius: 8, border: '1px solid #CBD5E1' }}
              />
            </div>
          ))}

          <label style={{ fontSize: 13, fontWeight: 700 }}>
            Tribute Speech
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
            <MyHeroExperience manifest={manifest} data={currentData} mode="preview" />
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
