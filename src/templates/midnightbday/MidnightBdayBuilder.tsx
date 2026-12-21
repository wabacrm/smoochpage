import { DevicePreview } from '../../components/DevicePreview';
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
import { canPublishTemplate, refreshUserEntitlements, useEntitlements } from '../../utils/payment';
import { useTemplateDraft, useTemplateDraftStatus } from '../runtime';
import type { TemplateBuilderProps } from '../types';
import { MidnightBdayExperience } from './MidnightBdayExperience';
import {
  MIDNIGHTBDAY_DEFAULT_DATA,
  MIDNIGHTBDAY_THEMES,
  validateMidnightBdayStep,
  type MidnightBdayData,
  type MidnightBdayTheme,
} from './manifest';
import './midnightbday.css';

export const MidnightBdayBuilder: React.FC<TemplateBuilderProps> = ({
  manifest,
  productSlug,
  priceInr,
}) => {
  const { user } = useAuth();
  const [searchParams] = useSearchParams();
  const entitlements = useEntitlements();
  const [draft, setDraft, clearDraft] = useTemplateDraft<MidnightBdayData>(manifest.id, MIDNIGHTBDAY_DEFAULT_DATA);
  const draftStatus = useTemplateDraftStatus(manifest.id);
  const [editPending, setEditPending] = useState(searchParams.has('edit'));
  const [openStep, setOpenStep] = useState<number>(1);
  const [previewDevice, setPreviewDevice] = useState<'phone' | 'desktop'>('phone');
  const [previewKey, setPreviewKey] = useState(0);
  const [stepError, setStepError] = useState<string | null>(null);
  const [uploadingIdx, setUploadingIdx] = useState<number | null>(null);

  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [checkoutOpen, setCheckoutOpen] = useState(false);
  const [publishing, setPublishing] = useState(false);
  const publishingRef = React.useRef(false);
  const pendingPublishAfterLogin = React.useRef(false);
  const paidUnlockRef = React.useRef(false);
  const [publishError, setPublishError] = useState<string | null>(null);
  const [publishedUrl, setPublishedUrl] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  const editCardId = searchParams.get('edit');

  useEffect(() => {
    if (!editCardId) return;
    let cancelled = false;
    apiRequest<CardPayload & { card?: CardPayload }>(`/api/card.php?id=${encodeURIComponent(editCardId)}`, {
      auth: true,
    })
      .then((res) => {
        if (cancelled) return;
        const card = res.card ?? res;
        if (!card.midnightbday) throw new Error('Missing card');
        setEditPending(false);
        const mb = card.midnightbday;
        setDraft({
          recipientName: card.t || 'Riya',
          senderName: card.f || 'Aarav',
          age: mb.age || '22',
          theme: mb.theme || 'midnight',
          alarmSubtitle: mb.alarmSubtitle || MIDNIGHTBDAY_DEFAULT_DATA.alarmSubtitle,
          wishes: mb.wishes?.length ? mb.wishes : MIDNIGHTBDAY_DEFAULT_DATA.wishes,
          cakeWishPrompt: mb.cakeWishPrompt || MIDNIGHTBDAY_DEFAULT_DATA.cakeWishPrompt,
          letterTitle: mb.letterTitle || MIDNIGHTBDAY_DEFAULT_DATA.letterTitle,
          letterBody: mb.letterBody || MIDNIGHTBDAY_DEFAULT_DATA.letterBody,
          memories: mb.memories?.length ? mb.memories : MIDNIGHTBDAY_DEFAULT_DATA.memories,
          prizes: mb.prizes?.length ? mb.prizes : MIDNIGHTBDAY_DEFAULT_DATA.prizes,
          finaleNote: mb.finaleNote || MIDNIGHTBDAY_DEFAULT_DATA.finaleNote,
          passcode: '',
          musicTrack: mb.musicTrack || 'midnight-chime',
        });
      })
      .catch(() => {
        if (!cancelled) setStepError('Could not open the original card. Reload to retry before publishing.');
      });
    return () => {
      cancelled = true;
    };
  }, [editCardId, setDraft]);

  const canPublish = canPublishTemplate(entitlements, productSlug, manifest.templateKey, priceInr);

  const handleMemoryPhotoUpload = async (idx: number, file: File | null) => {
    if (!file) return;
    setUploadingIdx(idx);
    setStepError(null);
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
        if (resp.ok && json.ok && json.url) {
          url = json.url;
        }
      }
      if (!url) {
        url = await compressImageToDataUrl(file);
      }
      setDraft((prev) => {
        const next = [...prev.memories];
        next[idx] = { ...next[idx], photoUrl: url };
        return { ...prev, memories: next };
      });
    } catch {
      setStepError('Could not process photo. Try a JPG/PNG/WebP under 5 MB.');
    } finally {
      setUploadingIdx(null);
    }
  };

  const finalizePublish = async (skipClientGate = false) => {
    if (publishingRef.current) return;
    setPublishError(null);
    for (const s of [1, 2, 3]) {
      const err = validateMidnightBdayStep(s, draft);
      if (err) {
        setStepError(err);
        setOpenStep(s);
        return;
      }
    }
    setStepError(null);

    if (!user) {
      pendingPublishAfterLogin.current = true;
      setAuthModalOpen(true);
      return;
    }
    if (!skipClientGate && !paidUnlockRef.current && !canPublish) {
      setCheckoutOpen(true);
      return;
    }

    publishingRef.current = true;
    setPublishing(true);
    try {
      const payload: CardPayload = {
        k: 'midnightbday',
        t: draft.recipientName.trim(),
        f: draft.senderName.trim(),
        m: draft.letterBody.trim(),
        s: 'b',
        i: generateShortId(),
        oc: 'Birthday',
        th: 'midnight',
        lg: 'english',
        ...(draft.passcode.trim() ? { pc: draft.passcode.trim() } : {}),
        midnightbday: {
          age: draft.age.trim(),
          theme: draft.theme,
          alarmSubtitle: draft.alarmSubtitle.trim(),
          wishes: draft.wishes.map((w) => w.trim()).filter(Boolean),
          cakeWishPrompt: draft.cakeWishPrompt.trim(),
          letterTitle: draft.letterTitle.trim(),
          letterBody: draft.letterBody.trim(),
          memories: draft.memories,
          prizes: draft.prizes.map((p) => p.trim()).filter(Boolean),
          finaleNote: draft.finaleNote.trim(),
          musicTrack: draft.musicTrack,
        },
      };

      const res = await saveCardAndBuildShareUrl(payload, editCardId ? { editCardId } : undefined);
      if (!res.ok) {
        if (res.status === 402 || res.code === 'no_credits') {
          paidUnlockRef.current = false;
          setCheckoutOpen(true);
        }
        setPublishError(res.error || 'Could not publish Midnight Birthday Bash.');
        return;
      }
      if (!res.url) {
        setPublishError('Could not publish Midnight Birthday Bash.');
        return;
      }
      setPublishedUrl(res.url);
      if (!editCardId) {
        clearDraft();
      }
      void refreshUserEntitlements();
    } finally {
      publishingRef.current = false;
      setPublishing(false);
    }
  };

  useEffect(() => {
    if (user && pendingPublishAfterLogin.current) {
      pendingPublishAfterLogin.current = false;
      void refreshUserEntitlements().then(() => {
        void finalizePublish();
      });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user]);

  return (
    <div className="mbd-builder" style={{ minHeight: '100dvh', background: '#FAF7F5', color: '#1D223B' }}>
      <header
        style={{
          position: 'sticky',
          top: 0,
          zIndex: 30,
          background: 'rgba(255,255,255,0.94)',
          backdropFilter: 'blur(10px)',
          borderBottom: '1px solid #EDE6EA',
          padding: '12px 18px',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 12,
        }}
      >
        <Link
          to={templatePath(productSlug)}
          style={{ display: 'inline-flex', alignItems: 'center', gap: 6, color: '#1D223B', textDecoration: 'none', fontWeight: 700, fontSize: 13.5 }}
        >
          <ArrowLeft size={16} /> Back
        </Link>
        <div style={{ display: 'grid', justifyItems: 'center', gap: 2 }}>
          <div style={{ fontWeight: 800, fontSize: 15 }}>Midnight Birthday Bash</div>
          {draftStatus.message && (
            <span
              role="status"
              data-testid="draft-save-status"
              data-state={draftStatus.state}
              style={{
                fontSize: 11,
                fontWeight: 600,
                color:
                  draftStatus.state === 'error' || draftStatus.state === 'conflict'
                    ? '#BE123C'
                    : draftStatus.state === 'saved'
                      ? '#15803D'
                      : '#64748B',
              }}
            >
              {draftStatus.message}
            </span>
          )}
        </div>
        <button
          type="button"
          onClick={() => void finalizePublish()}
          disabled={publishing || uploadingIdx !== null || editPending}
          style={{
            background: '#F43F5E',
            color: '#fff',
            border: 'none',
            borderRadius: 999,
            padding: '9px 18px',
            fontWeight: 700,
            fontSize: 13.5,
            cursor: 'pointer',
          }}
        >
          {publishing ? 'Publishing...' : canPublish ? 'Publish Gift' : `Unlock ₹${priceInr}`}
        </button>
      </header>

      <div
        style={{
          maxWidth: 1180,
          margin: '0 auto',
          padding: '20px 16px 48px',
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 320px), 1fr))',
          gap: 24,
          alignItems: 'start',
        }}
      >
        <div style={{ display: 'grid', gap: 14 }}>
          {stepError && (
            <div style={{ background: '#FFF1F2', color: '#BE123C', padding: '10px 14px', borderRadius: 12, fontSize: 13.5, fontWeight: 600 }}>
              {stepError}
            </div>
          )}
          {publishError && (
            <div style={{ background: '#FFF1F2', color: '#BE123C', padding: '10px 14px', borderRadius: 12, fontSize: 13.5, fontWeight: 600 }}>
              {publishError}
            </div>
          )}

          {publishedUrl && (
            <div style={{ background: '#ECFDF5', border: '1px solid #A7F3D0', borderRadius: 16, padding: 16, textAlign: 'center' }}>
              <div style={{ fontWeight: 800, color: '#065F46', marginBottom: 8 }}>Published! Share at 11:59 PM</div>
              <div style={{ display: 'inline-block', padding: 10, background: '#fff', borderRadius: 12, marginBottom: 10 }}>
                <QRCodeSVG value={publishedUrl} size={130} />
              </div>
              <div style={{ display: 'flex', gap: 8, justifyContent: 'center', flexWrap: 'wrap' }}>
                <button
                  type="button"
                  onClick={async () => {
                    try { await navigator.clipboard.writeText(publishedUrl); }
                    catch { setPublishError('Could not copy automatically. Select and copy the link above.'); return; }
                    setPublishError(null);
                    setCopied(true);
                    window.setTimeout(() => setCopied(false), 1800);
                  }}
                  style={{ display: 'inline-flex', alignItems: 'center', gap: 6, padding: '8px 14px', borderRadius: 999, border: 'none', background: '#059669', color: '#fff', fontWeight: 700, cursor: 'pointer' }}
                >
                  {copied ? <Check size={14} /> : <Copy size={14} />}
                  {copied ? 'Copied' : 'Copy Link'}
                </button>
              </div>
            </div>
          )}

          {/* Step 1 */}
          <section style={{ background: '#fff', borderRadius: 18, border: '1px solid #EDE6EA', overflow: 'hidden' }}>
            <button
              type="button"
              onClick={() => setOpenStep(openStep === 1 ? 0 : 1)}
              style={{ width: '100%', padding: '14px 16px', background: 'transparent', border: 'none', display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontWeight: 800, fontSize: 14.5, cursor: 'pointer' }}
            >
              <span>1. Names &amp; Midnight Sky</span>
              {openStep === 1 ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
            </button>
            {openStep === 1 && (
              <div style={{ padding: '0 16px 16px', display: 'grid', gap: 12 }}>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
                  <input
                    type="text"
                    value={draft.recipientName}
                    placeholder="Recipient name"
                    maxLength={40}
                    onChange={(e) => setDraft((p) => ({ ...p, recipientName: e.target.value }))}
                    style={{ padding: '10px 12px', borderRadius: 10, border: '1px solid #CBD5E1', fontSize: 15 }}
                  />
                  <input
                    type="text"
                    value={draft.senderName}
                    placeholder="Your name"
                    maxLength={40}
                    onChange={(e) => setDraft((p) => ({ ...p, senderName: e.target.value }))}
                    style={{ padding: '10px 12px', borderRadius: 10, border: '1px solid #CBD5E1', fontSize: 15 }}
                  />
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: '100px 1fr', gap: 10 }}>
                  <input
                    type="text"
                    value={draft.age}
                    placeholder="Age"
                    maxLength={6}
                    onChange={(e) => setDraft((p) => ({ ...p, age: e.target.value }))}
                    style={{ padding: '10px 12px', borderRadius: 10, border: '1px solid #CBD5E1', fontSize: 15 }}
                  />
                  <input
                    type="text"
                    value={draft.alarmSubtitle}
                    placeholder="Midnight reveal line"
                    maxLength={120}
                    onChange={(e) => setDraft((p) => ({ ...p, alarmSubtitle: e.target.value }))}
                    style={{ padding: '10px 12px', borderRadius: 10, border: '1px solid #CBD5E1', fontSize: 15 }}
                  />
                </div>
                <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                  <label htmlFor="song">Soundtrack</label>
                  <select id="song" value={draft.musicTrack} onChange={e=>setDraft({...draft,musicTrack:e.target.value as MidnightBdayData['musicTrack']})}>
                    <option value="blue">blue — yung kai</option>
                    <option value="midnight-chime">Midnight chime</option>
                    <option value="party-sparkle">Party sparkle</option>
                    <option value="silent">Silent</option>
                  </select>
                </div>
                <div style={{ display:'flex',gap:8,flexWrap:'wrap' }}>
                  {(Object.keys(MIDNIGHTBDAY_THEMES) as MidnightBdayTheme[]).map((k) => {
                    const t = MIDNIGHTBDAY_THEMES[k];
                    return (
                      <button
                        key={k}
                        type="button"
                        onClick={() => setDraft((p) => ({ ...p, theme: k }))}
                        style={{
                          padding: '7px 12px',
                          borderRadius: 999,
                          border: draft.theme === k ? '2px solid #F43F5E' : '1px solid #CBD5E1',
                          background: t.bg,
                          color: t.isDark ? '#fff' : '#1E1B4B',
                          fontSize: 12,
                          fontWeight: 700,
                          cursor: 'pointer',
                        }}
                      >
                        {t.label}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </section>

          {/* Step 2 */}
          <section style={{ background: '#fff', borderRadius: 18, border: '1px solid #EDE6EA', overflow: 'hidden' }}>
            <button
              type="button"
              onClick={() => setOpenStep(openStep === 2 ? 0 : 2)}
              style={{ width: '100%', padding: '14px 16px', background: 'transparent', border: 'none', display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontWeight: 800, fontSize: 14.5, cursor: 'pointer' }}
            >
              <span>2. Balloon Wishes &amp; Letter</span>
              {openStep === 2 ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
            </button>
            {openStep === 2 && (
              <div style={{ padding: '0 16px 16px', display: 'grid', gap: 10 }}>
                <label htmlFor="wish-first">What little thing do they do that makes you smile?</label>
                {draft.wishes.map((w, idx) => (
                  <input
                    key={idx}
                    type="text"
                    id={idx===0?'wish-first':undefined}
                    aria-label={'Wish '+(idx+1)}
                    value={w}
                    maxLength={140}
                    placeholder={`Balloon wish #${idx + 1}`}
                    onChange={(e) => {
                      const next = [...draft.wishes];
                      next[idx] = e.target.value;
                      setDraft((p) => ({ ...p, wishes: next }));
                    }}
                    style={{ padding: '9px 12px', borderRadius: 10, border: '1px solid #CBD5E1', fontSize: 14 }}
                  />
                ))}
                <input
                  type="text"
                  value={draft.letterTitle}
                  placeholder="Letter heading"
                  maxLength={80}
                  onChange={(e) => setDraft((p) => ({ ...p, letterTitle: e.target.value }))}
                  style={{ padding: '10px 12px', borderRadius: 10, border: '1px solid #CBD5E1', fontSize: 15 }}
                />
                <textarea
                  rows={4}
                  value={draft.letterBody}
                  placeholder="Birthday letter"
                  maxLength={1000}
                  onChange={(e) => setDraft((p) => ({ ...p, letterBody: e.target.value }))}
                  style={{ padding: '10px 12px', borderRadius: 10, border: '1px solid #CBD5E1', fontSize: 15 }}
                />
              </div>
            )}
          </section>

          {/* Step 3 */}
          <section style={{ background: '#fff', borderRadius: 18, border: '1px solid #EDE6EA', overflow: 'hidden' }}>
            <button
              type="button"
              onClick={() => setOpenStep(openStep === 3 ? 0 : 3)}
              style={{ width: '100%', padding: '14px 16px', background: 'transparent', border: 'none', display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontWeight: 800, fontSize: 14.5, cursor: 'pointer' }}
            >
              <span>3. Polaroids, Prize Wheel &amp; PIN</span>
              {openStep === 3 ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
            </button>
            {openStep === 3 && (
              <div style={{ padding: '0 16px 16px', display: 'grid', gap: 10 }}>
                <label>What happened just after each photo?</label>
                {draft.memories.map((mem, idx) => (
                  <div key={mem.id || idx} style={{ display: 'grid', gridTemplateColumns: '1fr auto', gap: 8, alignItems: 'center' }}>
                    <input
                      type="text"
                      value={mem.caption}
                      maxLength={60}
                      placeholder={`Memory #${idx + 1} caption`}
                      onChange={(e) => {
                        const next = [...draft.memories];
                        next[idx] = { ...mem, caption: e.target.value };
                        setDraft((p) => ({ ...p, memories: next }));
                      }}
                      style={{ padding: '9px 12px', borderRadius: 10, border: '1px solid #CBD5E1', fontSize: 14 }}
                    />
                    <label style={{ padding: '8px 12px', borderRadius: 10, background: '#F1F5F9', fontSize: 12.5, fontWeight: 700, cursor: 'pointer' }}>
                      {uploadingIdx === idx ? 'Uploading...' : 'Photo'}
                      <input
                        type="file"
                        accept="image/*"
                        style={{ display: 'none' }}
                        onChange={(e) => void handleMemoryPhotoUpload(idx, e.target.files?.[0] ?? null)}
                      />
                    </label>
                  </div>
                ))}

                <label>What would you love to do together this year?</label>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
                  {draft.prizes.map((p, idx) => (
                    <input
                      key={idx}
                      type="text"
                      value={p}
                      maxLength={40}
                      placeholder={`Prize #${idx + 1}`}
                      onChange={(e) => {
                        const next = [...draft.prizes];
                        next[idx] = e.target.value;
                        setDraft((prev) => ({ ...prev, prizes: next }));
                      }}
                      style={{ padding: '8px 10px', borderRadius: 10, border: '1px solid #CBD5E1', fontSize: 14 }}
                    />
                  ))}
                </div>

                <label htmlFor="birthday-ending">A parting thought</label>
                <textarea id="birthday-ending" value={draft.finaleNote} maxLength={240} onChange={e=>setDraft({...draft, finaleNote:e.target.value})}/>
                <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 13, fontWeight: 600 }}>
                  <Lock size={14} /> Optional 4-digit PIN
                  <input
                    type="text"
                    value={draft.passcode}
                    maxLength={12}
                    placeholder="Optional"
                    onChange={(e) => setDraft((p) => ({ ...p, passcode: e.target.value }))}
                    style={{ marginLeft: 'auto', width: 120, padding: '8px 10px', borderRadius: 10, border: '1px solid #CBD5E1', fontSize: 14 }}
                  />
                </label>

                <button
                  type="button"
                  onClick={() => {
                    clearDraft();
                    setPreviewKey((k) => k + 1);
                  }}
                  style={{ display: 'inline-flex', alignItems: 'center', gap: 6, background: 'transparent', border: 'none', color: '#64748B', fontSize: 12.5, cursor: 'pointer', justifySelf: 'start' }}
                >
                  <RotateCcw size={13} /> Reset defaults
                </button>
              </div>
            )}
          </section>
        </div>

        {/* Live Preview */}
        <div className="mbd-live" style={{ position: 'sticky', top: 76 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
            <span style={{ fontSize: 12.5, fontWeight: 700, color: '#64748B', display: 'inline-flex', alignItems: 'center', gap: 5 }}>
              <Sparkles size={14} color="#F43F5E" /> Live Interactive Preview
            </span>
            <div style={{ display: 'flex', gap: 6 }}>
              <button
                type="button"
                onClick={() => setPreviewDevice('phone')}
                style={{ padding: '5px 10px', borderRadius: 8, border: '1px solid #CBD5E1', background: previewDevice === 'phone' ? '#1D223B' : '#fff', color: previewDevice === 'phone' ? '#fff' : '#1D223B', fontSize: 12, fontWeight: 700, cursor: 'pointer' }}
              >
                Phone
              </button>
              <button
                type="button"
                onClick={() => setPreviewDevice('desktop')}
                style={{ padding: '5px 10px', borderRadius: 8, border: '1px solid #CBD5E1', background: previewDevice === 'desktop' ? '#1D223B' : '#fff', color: previewDevice === 'desktop' ? '#fff' : '#1D223B', fontSize: 12, fontWeight: 700, cursor: 'pointer' }}
              >
                Wide
              </button>
            </div>
          </div>

          <DevicePreview device={previewDevice}>
            <MidnightBdayExperience
              key={previewKey}
              manifest={manifest}
              data={draft as unknown as Record<string, unknown>}
              mode="preview"
            />
          </DevicePreview>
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
        open={checkoutOpen}
        onClose={() => setCheckoutOpen(false)}
        onUnlocked={() => {
          paidUnlockRef.current = true;
          void refreshUserEntitlements();
        }}
        onContinue={() => {
          setCheckoutOpen(false);
          void finalizePublish(true);
        }}
        templateSlug={productSlug}
        templateTitle="Midnight Birthday Bash"
        templatePriceInr={priceInr}
      />
    </div>
  );
};
