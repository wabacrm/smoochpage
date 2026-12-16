import React, { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { QRCodeSVG } from 'qrcode.react';
import { ArrowLeft, Check, ChevronDown, ChevronUp, Copy, Lock, RotateCcw, Sparkles } from 'lucide-react';
import { ProUpgradeModal } from '../../components/ProUpgradeModal';
import { apiRequest, getFreshIdToken } from '../../lib/api';
import { useAuth } from '../../lib/auth';
import { MohitAuthModal } from '../../mohit/components/MohitAuthModal';
import { templatePath } from '../../routes';
import type { CardPayload } from '../../types/card';
import { compressImageToDataUrl, generateShortId, saveCardAndBuildShareUrl } from '../../utils/codec';
import { refreshUserEntitlements, useEntitlements } from '../../utils/payment';
import { useTemplateDraft } from '../runtime';
import type { TemplateBuilderProps } from '../types';
import { OurLittleWorldExperience } from './OurLittleWorldExperience';
import {
  OURLITTLEWORLD_DEFAULT_DATA,
  OURLITTLEWORLD_THEMES,
  validateOurLittleWorldStep,
  type OurLittleWorldData,
  type OurLittleWorldTheme,
} from './manifest';
import './ourlittleworld.css';

export const OurLittleWorldBuilder: React.FC<TemplateBuilderProps> = ({
  manifest,
  productSlug,
  priceInr,
}) => {
  const { user } = useAuth();
  const [searchParams] = useSearchParams();
  const entitlements = useEntitlements();
  const [draft, setDraft, clearDraft] = useTemplateDraft<OurLittleWorldData>(manifest.id, OURLITTLEWORLD_DEFAULT_DATA);
  const [openStep, setOpenStep] = useState<number>(1);
  const [previewDevice, setPreviewDevice] = useState<'phone' | 'desktop'>('phone');
  const [previewKey, setPreviewKey] = useState(0);
  const [stepError, setStepError] = useState<string | null>(null);
  const [uploadingIdx, setUploadingIdx] = useState<number | null>(null);

  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [checkoutOpen, setCheckoutOpen] = useState(false);
  const [publishing, setPublishing] = useState(false);
  const [publishError, setPublishError] = useState<string | null>(null);
  const [publishedUrl, setPublishedUrl] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  const editCardId = searchParams.get('edit');

  useEffect(() => {
    if (!editCardId) return;
    let cancelled = false;
    apiRequest<{ ok?: boolean; card?: CardPayload }>(`/api/card.php?id=${encodeURIComponent(editCardId)}`, {
      auth: true,
    })
      .then((res) => {
        if (cancelled || !res.card?.ourlittleworld) return;
        const olw = res.card.ourlittleworld;
        setDraft({
          recipientName: res.card.t || 'Meera',
          senderName: res.card.f || 'Aarav',
          theme: olw.theme || 'original',
          openingLine: olw.openingLine || OURLITTLEWORLD_DEFAULT_DATA.openingLine,
          moments: olw.moments?.length ? olw.moments : OURLITTLEWORLD_DEFAULT_DATA.moments,
          chats: olw.chats?.length ? olw.chats : OURLITTLEWORLD_DEFAULT_DATA.chats,
          cassetteTitle: olw.cassetteTitle || OURLITTLEWORLD_DEFAULT_DATA.cassetteTitle,
          cassetteNote: olw.cassetteNote || OURLITTLEWORLD_DEFAULT_DATA.cassetteNote,
          secretNote: olw.secretNote || OURLITTLEWORLD_DEFAULT_DATA.secretNote,
          afterHoursNote: olw.afterHoursNote || OURLITTLEWORLD_DEFAULT_DATA.afterHoursNote,
          passcode: '',
          musicTrack: olw.musicTrack || 'warm-lofi',
        });
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [editCardId, setDraft]);

  const canPublish =
    (entitlements.owned_templates ?? []).some(
      (t) => t.template_slug === productSlug || t.template_key === manifest.templateKey
    ) || entitlements.is_pro;

  const handlePhotoUpload = async (idx: number, file: File | null) => {
    if (!file) return;
    setUploadingIdx(idx);
    try {
      let url = '';
      if (user) {
        const token = await getFreshIdToken();
        const fd = new FormData();
        fd.append('file', file);
        const resp = await fetch('/api/media.php?action=upload', {
          method: 'POST',
          headers: token ? { Authorization: `Bearer ${token}` } : {},
          body: fd,
        });
        const json = (await resp.json()) as { ok?: boolean; url?: string };
        if (resp.ok && json.ok && json.url) url = json.url;
      }
      if (!url) url = await compressImageToDataUrl(file);
      setDraft((prev) => {
        const next = [...prev.moments];
        next[idx] = { ...next[idx], photoUrl: url };
        return { ...prev, moments: next };
      });
    } catch {
      setStepError('Could not process photo. Try JPG/PNG/WebP under 5 MB.');
    } finally {
      setUploadingIdx(null);
    }
  };

  const finalizePublish = async () => {
    setPublishError(null);
    for (const s of [1, 2, 3]) {
      const err = validateOurLittleWorldStep(s, draft);
      if (err) {
        setStepError(err);
        setOpenStep(s);
        return;
      }
    }
    setStepError(null);

    if (!user) {
      setAuthModalOpen(true);
      return;
    }
    if (!canPublish) {
      setCheckoutOpen(true);
      return;
    }

    setPublishing(true);
    try {
      const payload: CardPayload = {
        k: 'ourlittleworld',
        t: draft.recipientName.trim(),
        f: draft.senderName.trim(),
        m: draft.secretNote.trim(),
        s: 'b',
        i: generateShortId(),
        oc: 'Love',
        th: 'blush',
        lg: 'english',
        ...(draft.passcode.trim() ? { pc: draft.passcode.trim() } : {}),
        ourlittleworld: {
          theme: draft.theme,
          openingLine: draft.openingLine.trim(),
          moments: draft.moments,
          chats: draft.chats,
          cassetteTitle: draft.cassetteTitle.trim(),
          cassetteNote: draft.cassetteNote.trim(),
          secretNote: draft.secretNote.trim(),
          afterHoursNote: draft.afterHoursNote.trim(),
          musicTrack: draft.musicTrack,
        },
      };

      const res = await saveCardAndBuildShareUrl(payload, editCardId || undefined);
      if (!res.ok || !res.url) {
        setPublishError(!res.ok && res.error ? res.error : 'Could not publish Our Little World.');
        return;
      }
      setPublishedUrl(res.url);
    } finally {
      setPublishing(false);
    }
  };

  return (
    <div style={{ minHeight: '100dvh', background: '#FAF7F5', color: '#1D223B' }}>
      <header style={{ position: 'sticky', top: 0, zIndex: 30, background: 'rgba(255,255,255,0.94)', backdropFilter: 'blur(10px)', borderBottom: '1px solid #EDE6EA', padding: '12px 18px', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}>
        <Link to={templatePath(productSlug)} style={{ display: 'inline-flex', alignItems: 'center', gap: 6, color: '#1D223B', textDecoration: 'none', fontWeight: 700, fontSize: 13.5 }}>
          <ArrowLeft size={16} /> Back
        </Link>
        <div style={{ fontWeight: 800, fontSize: 15 }}>Our Little World</div>
        <button type="button" onClick={finalizePublish} disabled={publishing} style={{ background: '#9F1239', color: '#fff', border: 'none', borderRadius: 999, padding: '9px 18px', fontWeight: 700, fontSize: 13.5, cursor: 'pointer' }}>
          {publishing ? 'Publishing...' : canPublish ? 'Publish Gift' : `Unlock ₹${priceInr}`}
        </button>
      </header>

      <div style={{ maxWidth: 1180, margin: '0 auto', padding: '20px 16px 48px', display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))', gap: 24, alignItems: 'start' }}>
        <div style={{ display: 'grid', gap: 14 }}>
          {stepError && <div style={{ background: '#FFF1F2', color: '#BE123C', padding: '10px 14px', borderRadius: 12, fontSize: 13.5, fontWeight: 600 }}>{stepError}</div>}
          {publishError && <div style={{ background: '#FFF1F2', color: '#BE123C', padding: '10px 14px', borderRadius: 12, fontSize: 13.5, fontWeight: 600 }}>{publishError}</div>}

          {publishedUrl && (
            <div style={{ background: '#ECFDF5', border: '1px solid #A7F3D0', borderRadius: 16, padding: 16, textAlign: 'center' }}>
              <div style={{ fontWeight: 800, color: '#065F46', marginBottom: 8 }}>Published! Share Our Little World</div>
              <div style={{ display: 'inline-block', padding: 10, background: '#fff', borderRadius: 12, marginBottom: 10 }}>
                <QRCodeSVG value={publishedUrl} size={130} />
              </div>
              <div>
                <button type="button" onClick={() => { void navigator.clipboard.writeText(publishedUrl); setCopied(true); window.setTimeout(() => setCopied(false), 1800); }} style={{ display: 'inline-flex', alignItems: 'center', gap: 6, padding: '8px 14px', borderRadius: 999, border: 'none', background: '#059669', color: '#fff', fontWeight: 700, cursor: 'pointer' }}>
                  {copied ? <Check size={14} /> : <Copy size={14} />}
                  {copied ? 'Copied' : 'Copy Link'}
                </button>
              </div>
            </div>
          )}

          <section style={{ background: '#fff', borderRadius: 18, border: '1px solid #EDE6EA', overflow: 'hidden' }}>
            <button type="button" onClick={() => setOpenStep(openStep === 1 ? 0 : 1)} style={{ width: '100%', padding: '14px 16px', background: 'transparent', border: 'none', display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontWeight: 800, fontSize: 14.5, cursor: 'pointer' }}>
              <span>1. Names &amp; World Mood</span>
              {openStep === 1 ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
            </button>
            {openStep === 1 && (
              <div style={{ padding: '0 16px 16px', display: 'grid', gap: 12 }}>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
                  <input type="text" value={draft.recipientName} maxLength={40} placeholder="Recipient" onChange={(e) => setDraft((p) => ({ ...p, recipientName: e.target.value }))} style={{ padding: '10px 12px', borderRadius: 10, border: '1px solid #CBD5E1', fontSize: 15 }} />
                  <input type="text" value={draft.senderName} maxLength={40} placeholder="Your name" onChange={(e) => setDraft((p) => ({ ...p, senderName: e.target.value }))} style={{ padding: '10px 12px', borderRadius: 10, border: '1px solid #CBD5E1', fontSize: 15 }} />
                </div>
                <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                  {(Object.keys(OURLITTLEWORLD_THEMES) as OurLittleWorldTheme[]).map((k) => {
                    const t = OURLITTLEWORLD_THEMES[k];
                    return (
                      <button key={k} type="button" onClick={() => setDraft((p) => ({ ...p, theme: k }))} style={{ padding: '7px 12px', borderRadius: 999, border: draft.theme === k ? `2px solid ${t.accent}` : '1px solid #CBD5E1', background: t.bg, color: '#1E1B4B', fontSize: 12, fontWeight: 700, cursor: 'pointer' }}>
                        {t.label}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </section>

          <section style={{ background: '#fff', borderRadius: 18, border: '1px solid #EDE6EA', overflow: 'hidden' }}>
            <button type="button" onClick={() => setOpenStep(openStep === 2 ? 0 : 2)} style={{ width: '100%', padding: '14px 16px', background: 'transparent', border: 'none', display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontWeight: 800, fontSize: 14.5, cursor: 'pointer' }}>
              <span>2. Moments &amp; Simulated Chat</span>
              {openStep === 2 ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
            </button>
            {openStep === 2 && (
              <div style={{ padding: '0 16px 16px', display: 'grid', gap: 10 }}>
                {draft.moments.map((mem, idx) => (
                  <div key={mem.id || idx} style={{ display: 'grid', gridTemplateColumns: '1fr auto', gap: 8, alignItems: 'center' }}>
                    <input type="text" value={mem.caption} maxLength={60} onChange={(e) => { const next = [...draft.moments]; next[idx] = { ...mem, caption: e.target.value }; setDraft((p) => ({ ...p, moments: next })); }} style={{ padding: '9px 12px', borderRadius: 10, border: '1px solid #CBD5E1', fontSize: 14 }} />
                    <label style={{ padding: '8px 12px', borderRadius: 10, background: '#F1F5F9', fontSize: 12.5, fontWeight: 700, cursor: 'pointer' }}>
                      {uploadingIdx === idx ? 'Uploading...' : 'Photo'}
                      <input type="file" accept="image/*" style={{ display: 'none' }} onChange={(e) => void handlePhotoUpload(idx, e.target.files?.[0] ?? null)} />
                    </label>
                  </div>
                ))}
                {draft.chats.map((c, idx) => (
                  <input key={idx} type="text" value={c.text} maxLength={160} placeholder={`Chat #${idx + 1}`} onChange={(e) => { const next = [...draft.chats]; next[idx] = { ...c, text: e.target.value }; setDraft((p) => ({ ...p, chats: next })); }} style={{ padding: '9px 12px', borderRadius: 10, border: '1px solid #CBD5E1', fontSize: 14 }} />
                ))}
              </div>
            )}
          </section>

          <section style={{ background: '#fff', borderRadius: 18, border: '1px solid #EDE6EA', overflow: 'hidden' }}>
            <button type="button" onClick={() => setOpenStep(openStep === 3 ? 0 : 3)} style={{ width: '100%', padding: '14px 16px', background: 'transparent', border: 'none', display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontWeight: 800, fontSize: 14.5, cursor: 'pointer' }}>
              <span>3. Cassette, Secret, After Hours &amp; PIN</span>
              {openStep === 3 ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
            </button>
            {openStep === 3 && (
              <div style={{ padding: '0 16px 16px', display: 'grid', gap: 10 }}>
                <input type="text" value={draft.cassetteTitle} maxLength={60} placeholder="Cassette title" onChange={(e) => setDraft((p) => ({ ...p, cassetteTitle: e.target.value }))} style={{ padding: '9px 12px', borderRadius: 10, border: '1px solid #CBD5E1', fontSize: 14 }} />
                <textarea rows={3} value={draft.secretNote} maxLength={500} placeholder="Secret vault note" onChange={(e) => setDraft((p) => ({ ...p, secretNote: e.target.value }))} style={{ padding: '10px 12px', borderRadius: 10, border: '1px solid #CBD5E1', fontSize: 15 }} />
                <textarea rows={3} value={draft.afterHoursNote} maxLength={500} placeholder="After Hours note" onChange={(e) => setDraft((p) => ({ ...p, afterHoursNote: e.target.value }))} style={{ padding: '10px 12px', borderRadius: 10, border: '1px solid #CBD5E1', fontSize: 15 }} />
                <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 13, fontWeight: 600 }}>
                  <Lock size={14} /> Optional 4-digit PIN
                  <input type="text" value={draft.passcode} maxLength={12} placeholder="Optional" onChange={(e) => setDraft((p) => ({ ...p, passcode: e.target.value }))} style={{ marginLeft: 'auto', width: 120, padding: '8px 10px', borderRadius: 10, border: '1px solid #CBD5E1', fontSize: 14 }} />
                </label>
                <button type="button" onClick={() => { clearDraft(); setPreviewKey((k) => k + 1); }} style={{ display: 'inline-flex', alignItems: 'center', gap: 6, background: 'transparent', border: 'none', color: '#64748B', fontSize: 12.5, cursor: 'pointer', justifySelf: 'start' }}>
                  <RotateCcw size={13} /> Reset defaults
                </button>
              </div>
            )}
          </section>
        </div>

        <div style={{ position: 'sticky', top: 76 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
            <span style={{ fontSize: 12.5, fontWeight: 700, color: '#64748B', display: 'inline-flex', alignItems: 'center', gap: 5 }}>
              <Sparkles size={14} color="#9F1239" /> Live Interactive Preview
            </span>
            <div style={{ display: 'flex', gap: 6 }}>
              <button type="button" onClick={() => setPreviewDevice('phone')} style={{ padding: '5px 10px', borderRadius: 8, border: '1px solid #CBD5E1', background: previewDevice === 'phone' ? '#1D223B' : '#fff', color: previewDevice === 'phone' ? '#fff' : '#1D223B', fontSize: 12, fontWeight: 700, cursor: 'pointer' }}>Phone</button>
              <button type="button" onClick={() => setPreviewDevice('desktop')} style={{ padding: '5px 10px', borderRadius: 8, border: '1px solid #CBD5E1', background: previewDevice === 'desktop' ? '#1D223B' : '#fff', color: previewDevice === 'desktop' ? '#fff' : '#1D223B', fontSize: 12, fontWeight: 700, cursor: 'pointer' }}>Wide</button>
            </div>
          </div>
          <div style={{ width: previewDevice === 'phone' ? 375 : '100%', maxWidth: '100%', height: 640, margin: '0 auto', borderRadius: 24, overflowY: 'auto', overflowX: 'hidden', border: '8px solid #1E1B4B', boxShadow: '0 24px 50px rgba(30, 27, 75, 0.2)' }}>
            <OurLittleWorldExperience key={previewKey} manifest={manifest} data={draft as unknown as Record<string, unknown>} mode="preview" />
          </div>
        </div>
      </div>

      <MohitAuthModal open={authModalOpen} onClose={() => setAuthModalOpen(false)} onSuccess={() => { setAuthModalOpen(false); void refreshUserEntitlements(); }} />
      <ProUpgradeModal open={checkoutOpen} onClose={() => setCheckoutOpen(false)} onUnlocked={() => { setCheckoutOpen(false); void refreshUserEntitlements(); }} templateSlug={productSlug} templateTitle="Our Little World" />
    </div>
  );
};
