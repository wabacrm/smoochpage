import React, { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { QRCodeSVG } from 'qrcode.react';
import { ArrowLeft, Check, ChevronDown, ChevronUp, Copy, Lock, Plus, RotateCcw, Sparkles, Trash2 } from 'lucide-react';
import { ProUpgradeModal } from '../../components/ProUpgradeModal';
import { apiRequest } from '../../lib/api';
import { useAuth } from '../../lib/auth';
import { MohitAuthModal } from '../../mohit/components/MohitAuthModal';
import { templatePath } from '../../routes';
import type { CardPayload } from '../../types/card';
import { generateShortId, saveCardAndBuildShareUrl } from '../../utils/codec';
import { refreshUserEntitlements, useEntitlements } from '../../utils/payment';
import { useTemplateDraft } from '../runtime';
import type { TemplateBuilderProps } from '../types';
import { OpenWhenExperience } from './OpenWhenExperience';
import {
  OPENWHEN_DEFAULT_DATA,
  OPENWHEN_MUSIC_TRACKS,
  OPENWHEN_THEMES,
  validateOpenWhenStep,
  type OpenWhenDraftData,
} from './manifest';
import './openwhen.css';

export const OpenWhenBuilder: React.FC<TemplateBuilderProps> = ({
  manifest,
  productSlug,
  priceInr,
}) => {
  const { user } = useAuth();
  const [searchParams] = useSearchParams();
  const entitlements = useEntitlements();
  const [draft, setDraft, clearDraft] = useTemplateDraft<OpenWhenDraftData>(manifest.id, OPENWHEN_DEFAULT_DATA);
  const [openStep, setOpenStep] = useState<number>(1);
  const [previewDevice, setPreviewDevice] = useState<'phone' | 'desktop'>('phone');
  const [previewKey, setPreviewKey] = useState(0);
  const [stepError, setStepError] = useState<string | null>(null);

  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [checkoutOpen, setCheckoutOpen] = useState(false);
  const [publishing, setPublishing] = useState(false);
  const [publishError, setPublishError] = useState<string | null>(null);
  const [publishedUrl, setPublishedUrl] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  const editCardId = searchParams.get('cardId');
  useEffect(() => {
    if (!editCardId) return;
    let cancelled = false;
    void apiRequest<{ ok?: boolean; payload?: CardPayload }>(`/api/card.php?id=${encodeURIComponent(editCardId)}`)
      .then((res) => {
        if (cancelled || !res?.ok || !res.payload?.openwhen) return;
        const ow = res.payload.openwhen;
        setDraft({
          recipientName: res.payload.t || OPENWHEN_DEFAULT_DATA.recipientName,
          senderName: res.payload.f || OPENWHEN_DEFAULT_DATA.senderName,
          theme: ow.theme,
          introNote: ow.introNote,
          closingNote: ow.closingNote,
          passcode: '',
          musicTrack: ow.musicTrack,
          letters: ow.letters,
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

  const addLetter = () => {
    setDraft((prev) => {
      if (prev.letters.length >= 20) return prev;
      return {
        ...prev,
        letters: [
          ...prev.letters,
          {
            id: `ltr_${Date.now().toString(36)}`,
            prompt: 'Open when you need a reminder',
            body: 'No matter how busy life gets, you are always on my mind.',
          },
        ],
      };
    });
  };

  const removeLetter = (idx: number) => {
    setDraft((prev) => {
      if (prev.letters.length <= 3) return prev;
      return { ...prev, letters: prev.letters.filter((_, i) => i !== idx) };
    });
  };

  const finalizePublish = async () => {
    setPublishError(null);
    for (const s of [1, 2, 3]) {
      const err = validateOpenWhenStep(s, draft);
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
        k: 'openwhen',
        t: draft.recipientName.trim(),
        f: draft.senderName.trim(),
        m: draft.introNote.trim() || draft.closingNote.trim(),
        s: 'b',
        i: generateShortId(),
        oc: 'Romance',
        th: draft.theme === 'midnight' ? 'midnight' : draft.theme === 'blush' ? 'blush' : 'parchment',
        lg: 'english',
        ...(draft.passcode.trim() ? { pc: draft.passcode.trim() } : {}),
        openwhen: {
          theme: draft.theme,
          introNote: draft.introNote.trim(),
          closingNote: draft.closingNote.trim(),
          musicTrack: draft.musicTrack,
          letters: draft.letters.map((l) => ({
            id: l.id,
            prompt: l.prompt.trim(),
            body: l.body.trim(),
            ...(l.unlockDate ? { unlockDate: l.unlockDate } : {}),
          })),
        },
      };

      const res = await saveCardAndBuildShareUrl(payload);
      if (!res.ok) {
        if ((res.code as string) === 'template_purchase_required' || res.code === 'no_credits') {
          setCheckoutOpen(true);
          return;
        }
        setPublishError(res.error);
        return;
      }
      setPublishedUrl(res.url);
      void refreshUserEntitlements();
    } finally {
      setPublishing(false);
    }
  };

  return (
    <div style={{ minHeight: '100vh', background: '#FAF6F0', color: '#1D223B', overflowX: 'clip' }} data-testid="openwhen-builder">
      <header
        style={{
          position: 'sticky',
          top: 0,
          zIndex: 20,
          background: 'rgba(255,255,255,0.95)',
          backdropFilter: 'blur(10px)',
          borderBottom: '1px solid rgba(29,34,59,0.1)',
          padding: '12px 16px',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 12,
          flexWrap: 'wrap',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          <Link to={templatePath(productSlug)} style={{ display: 'inline-flex', alignItems: 'center', gap: 6, color: '#1D223B', fontWeight: 700, fontSize: 13.5, textDecoration: 'none' }}>
            <ArrowLeft size={16} />
            <span>Details</span>
          </Link>
          <span style={{ fontFamily: 'Cormorant Garamond, Georgia, serif', fontSize: 20, fontWeight: 700 }}>
            {manifest.name}
          </span>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <button
            type="button"
            onClick={() => {
              clearDraft();
              setPreviewKey((k) => k + 1);
            }}
            style={{ background: 'transparent', border: '1px solid rgba(29,34,59,0.18)', borderRadius: 999, padding: '8px 14px', fontSize: 12.5, fontWeight: 700, cursor: 'pointer' }}
          >
            Reset Defaults
          </button>
          <button
            type="button"
            className="ow-btn"
            disabled={publishing}
            data-testid="ow-publish-btn"
            onClick={() => void finalizePublish()}
          >
            <Sparkles size={15} />
            <span>{publishing ? 'Publishing…' : canPublish ? 'Publish Bundle →' : `Create & Unlock (₹${priceInr}) →`}</span>
          </button>
        </div>
      </header>

      <div
        style={{
          maxWidth: 1320,
          margin: '0 auto',
          padding: '20px 16px 40px',
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))',
          gap: 24,
          alignItems: 'start',
        }}
      >
        <div>
          {stepError && (
            <div style={{ background: '#FEF2F2', border: '1px solid #FECACA', color: '#991B1B', borderRadius: 12, padding: '10px 14px', fontSize: 13, marginBottom: 12 }}>
              {stepError}
            </div>
          )}
          {publishError && (
            <div style={{ background: '#FEF2F2', border: '1px solid #FECACA', color: '#991B1B', borderRadius: 12, padding: '10px 14px', fontSize: 13, marginBottom: 12 }}>
              {publishError}
            </div>
          )}

          {publishedUrl && (
            <div style={{ background: '#ECFDF5', border: '1.5px solid #6EE7B7', borderRadius: 18, padding: 18, marginBottom: 16 }}>
              <div style={{ fontWeight: 800, color: '#065F46', fontSize: 15, marginBottom: 8 }}>
                Your Open When Letters Bundle Is Live!
              </div>
              <div style={{ display: 'flex', gap: 8, marginBottom: 12 }}>
                <input type="text" readOnly value={publishedUrl} style={{ flex: 1, minHeight: 44, padding: '8px 12px', borderRadius: 10, border: '1px solid #D1D5DB', fontSize: 13 }} />
                <button
                  type="button"
                  className="ow-btn"
                  onClick={() => {
                    void navigator.clipboard?.writeText(publishedUrl);
                    setCopied(true);
                    setTimeout(() => setCopied(false), 2000);
                  }}
                >
                  {copied ? <Check size={15} /> : <Copy size={15} />}
                </button>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 16, flexWrap: 'wrap' }}>
                <div style={{ background: '#fff', padding: 8, borderRadius: 10 }}>
                  <QRCodeSVG value={publishedUrl} size={96} />
                </div>
                <a href={publishedUrl} target="_blank" rel="noreferrer" className="ow-btn" style={{ textDecoration: 'none' }}>
                  Open Live Bundle →
                </a>
              </div>
            </div>
          )}

          {/* Step 1 */}
          <div style={{ background: '#fff', border: '1px solid rgba(29,34,59,0.12)', borderRadius: 18, marginBottom: 12, overflow: 'hidden' }}>
            <button type="button" onClick={() => setOpenStep(openStep === 1 ? 0 : 1)} style={{ width: '100%', minHeight: 56, padding: '14px 16px', background: '#fff', border: 'none', display: 'flex', justifyContent: 'space-between', alignItems: 'center', textAlign: 'left', cursor: 'pointer' }}>
              <div>
                <div style={{ fontWeight: 800, fontSize: 15 }}>1. Who &amp; Cover Note</div>
                <div style={{ fontSize: 12.5, color: '#64667A' }}>Recipient, sender, ribbon intro &amp; optional lock</div>
              </div>
              {openStep === 1 ? <ChevronUp size={18} /> : <ChevronDown size={18} />}
            </button>
            {openStep === 1 && (
              <div style={{ padding: '0 16px 16px', display: 'flex', flexDirection: 'column', gap: 10 }}>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
                  <label style={{ fontSize: 12.5, fontWeight: 700 }}>
                    To *
                    <input type="text" maxLength={24} value={draft.recipientName} onChange={(e) => setDraft((p) => ({ ...p, recipientName: e.target.value }))} style={{ width: '100%', minHeight: 44, padding: '8px 12px', borderRadius: 10, border: '1.5px solid rgba(29,34,59,0.16)', fontSize: 16 }} />
                  </label>
                  <label style={{ fontSize: 12.5, fontWeight: 700 }}>
                    From *
                    <input type="text" maxLength={24} value={draft.senderName} onChange={(e) => setDraft((p) => ({ ...p, senderName: e.target.value }))} style={{ width: '100%', minHeight: 44, padding: '8px 12px', borderRadius: 10, border: '1.5px solid rgba(29,34,59,0.16)', fontSize: 16 }} />
                  </label>
                </div>
                <label style={{ fontSize: 12.5, fontWeight: 700 }}>
                  Ribbon bundle intro
                  <textarea rows={3} maxLength={280} value={draft.introNote} onChange={(e) => setDraft((p) => ({ ...p, introNote: e.target.value }))} style={{ width: '100%', padding: '8px 12px', borderRadius: 10, border: '1.5px solid rgba(29,34,59,0.16)', fontSize: 16 }} />
                </label>
                <label style={{ fontSize: 12.5, fontWeight: 700 }}>
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                    <Lock size={13} /> Optional passcode
                  </span>
                  <input type="text" maxLength={20} placeholder="Leave blank for open access" value={draft.passcode} onChange={(e) => setDraft((p) => ({ ...p, passcode: e.target.value }))} style={{ width: '100%', minHeight: 44, padding: '8px 12px', borderRadius: 10, border: '1.5px solid rgba(29,34,59,0.16)', fontSize: 16 }} />
                </label>
                <button type="button" className="ow-btn" onClick={() => setOpenStep(2)}>
                  Continue to Letters →
                </button>
              </div>
            )}
          </div>

          {/* Step 2 */}
          <div style={{ background: '#fff', border: '1px solid rgba(29,34,59,0.12)', borderRadius: 18, marginBottom: 12, overflow: 'hidden' }}>
            <button type="button" onClick={() => setOpenStep(openStep === 2 ? 0 : 2)} style={{ width: '100%', minHeight: 56, padding: '14px 16px', background: '#fff', border: 'none', display: 'flex', justifyContent: 'space-between', alignItems: 'center', textAlign: 'left', cursor: 'pointer' }}>
              <div>
                <div style={{ fontWeight: 800, fontSize: 15 }}>2. Sealed Letters ({draft.letters.length} / 20)</div>
                <div style={{ fontSize: 12.5, color: '#64667A' }}>Write each envelope prompt, letter &amp; optional unlock date</div>
              </div>
              {openStep === 2 ? <ChevronUp size={18} /> : <ChevronDown size={18} />}
            </button>
            {openStep === 2 && (
              <div style={{ padding: '0 16px 16px', display: 'flex', flexDirection: 'column', gap: 12 }}>
                {draft.letters.map((ltr, idx) => (
                  <div key={ltr.id} style={{ padding: 12, borderRadius: 14, border: '1px solid rgba(159,18,57,0.2)', background: '#FFFDF8' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
                      <strong style={{ fontSize: 13 }}>Envelope #{idx + 1}</strong>
                      {draft.letters.length > 3 && (
                        <button type="button" onClick={() => removeLetter(idx)} style={{ background: 'transparent', border: 'none', color: '#BE123C', cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: 4, fontSize: 12, fontWeight: 700 }}>
                          <Trash2 size={14} /> Remove
                        </button>
                      )}
                    </div>
                    <input type="text" maxLength={80} placeholder="e.g. Open when you miss me" value={ltr.prompt} onChange={(e) => setDraft((p) => ({ ...p, letters: p.letters.map((item, i) => (i === idx ? { ...item, prompt: e.target.value } : item)) }))} style={{ width: '100%', minHeight: 42, padding: '8px 10px', borderRadius: 10, border: '1px solid rgba(29,34,59,0.16)', fontSize: 16, marginBottom: 8 }} />
                    <textarea rows={3} maxLength={1200} placeholder="Write the letter inside this envelope..." value={ltr.body} onChange={(e) => setDraft((p) => ({ ...p, letters: p.letters.map((item, i) => (i === idx ? { ...item, body: e.target.value } : item)) }))} style={{ width: '100%', padding: '8px 10px', borderRadius: 10, border: '1px solid rgba(29,34,59,0.16)', fontSize: 16, marginBottom: 8 }} />
                    <label style={{ fontSize: 11.5, fontWeight: 700, color: '#64667A', display: 'flex', alignItems: 'center', gap: 8 }}>
                      <span>Optional unlock date:</span>
                      <input type="date" value={ltr.unlockDate || ''} onChange={(e) => setDraft((p) => ({ ...p, letters: p.letters.map((item, i) => (i === idx ? { ...item, unlockDate: e.target.value || undefined } : item)) }))} style={{ padding: '4px 8px', borderRadius: 8, border: '1px solid rgba(29,34,59,0.16)' }} />
                    </label>
                  </div>
                ))}
                <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
                  {draft.letters.length < 20 && (
                    <button type="button" onClick={addLetter} className="ow-btn is-secondary">
                      <Plus size={15} /> Add Envelope
                    </button>
                  )}
                  <button type="button" className="ow-btn" onClick={() => setOpenStep(3)}>
                    Continue to Stationery &amp; Music →
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* Step 3 */}
          <div style={{ background: '#fff', border: '1px solid rgba(29,34,59,0.12)', borderRadius: 18, marginBottom: 12, overflow: 'hidden' }}>
            <button type="button" onClick={() => setOpenStep(openStep === 3 ? 0 : 3)} style={{ width: '100%', minHeight: 56, padding: '14px 16px', background: '#fff', border: 'none', display: 'flex', justifyContent: 'space-between', alignItems: 'center', textAlign: 'left', cursor: 'pointer' }}>
              <div>
                <div style={{ fontWeight: 800, fontSize: 15 }}>3. Stationery, Music &amp; Closing Note</div>
                <div style={{ fontSize: 12.5, color: '#64667A' }}>Kraft, Blush, or Midnight paper + soundtrack</div>
              </div>
              {openStep === 3 ? <ChevronUp size={18} /> : <ChevronDown size={18} />}
            </button>
            {openStep === 3 && (
              <div style={{ padding: '0 16px 16px', display: 'flex', flexDirection: 'column', gap: 12 }}>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 8 }}>
                  {OPENWHEN_THEMES.map((t) => (
                    <button key={t.id} type="button" onClick={() => setDraft((p) => ({ ...p, theme: t.id }))} style={{ padding: 10, borderRadius: 12, textAlign: 'left', border: draft.theme === t.id ? '2px solid #9F1239' : '1px solid rgba(29,34,59,0.14)', background: '#fff', cursor: 'pointer' }}>
                      <div style={{ width: 22, height: 22, borderRadius: 999, background: t.swatch, border: '1px solid rgba(0,0,0,0.15)', marginBottom: 6 }} />
                      <div style={{ fontWeight: 800, fontSize: 13 }}>{t.label}</div>
                      <div style={{ fontSize: 11, color: '#64667A' }}>{t.subtitle}</div>
                    </button>
                  ))}
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
                  {OPENWHEN_MUSIC_TRACKS.map((tr) => (
                    <button key={tr.id} type="button" onClick={() => setDraft((p) => ({ ...p, musicTrack: tr.id }))} style={{ minHeight: 48, padding: '8px 12px', borderRadius: 12, textAlign: 'left', border: draft.musicTrack === tr.id ? '2px solid #9F1239' : '1px solid rgba(29,34,59,0.14)', background: draft.musicTrack === tr.id ? '#FFF1F5' : '#fff', cursor: 'pointer' }}>
                      <div style={{ fontWeight: 700, fontSize: 13 }}>{tr.label}</div>
                      <div style={{ fontSize: 11.5, color: '#64667A' }}>{tr.desc}</div>
                    </button>
                  ))}
                </div>
                <label style={{ fontSize: 12.5, fontWeight: 700 }}>
                  Closing last note *
                  <textarea rows={3} maxLength={400} value={draft.closingNote} onChange={(e) => setDraft((p) => ({ ...p, closingNote: e.target.value }))} style={{ width: '100%', padding: '8px 12px', borderRadius: 10, border: '1.5px solid rgba(29,34,59,0.16)', fontSize: 16 }} />
                </label>
              </div>
            )}
          </div>
        </div>

        {/* Right Column: Live Interactive Preview */}
        <div>
          <div style={{ display: 'flex', justifyContent: 'center', gap: 10, marginBottom: 12 }}>
            <button type="button" className="ow-btn is-secondary" style={{ minHeight: 38, padding: '6px 14px', background: previewDevice === 'phone' ? '#1D223B' : '#fff', color: previewDevice === 'phone' ? '#fff' : '#1D223B' }} onClick={() => setPreviewDevice('phone')}>
              Phone
            </button>
            <button type="button" className="ow-btn is-secondary" style={{ minHeight: 38, padding: '6px 14px', background: previewDevice === 'desktop' ? '#1D223B' : '#fff', color: previewDevice === 'desktop' ? '#fff' : '#1D223B' }} onClick={() => setPreviewDevice('desktop')}>
              Desktop
            </button>
            <button type="button" className="ow-btn is-secondary" style={{ minHeight: 38, padding: '6px 14px' }} onClick={() => setPreviewKey((k) => k + 1)}>
              <RotateCcw size={13} /> Replay
            </button>
          </div>

          <div
            style={{
              width: '100%',
              maxWidth: previewDevice === 'phone' ? 390 : '100%',
              margin: '0 auto',
              borderRadius: previewDevice === 'phone' ? 34 : 20,
              border: previewDevice === 'phone' ? '8px solid #1D223B' : '2px solid rgba(29,34,59,0.16)',
              overflow: 'hidden',
              maxHeight: 700,
              overflowY: 'auto',
            }}
          >
            <OpenWhenExperience
              key={previewKey}
              manifest={manifest}
              mode="preview"
              data={{
                recipientName: draft.recipientName,
                senderName: draft.senderName,
                theme: draft.theme,
                introNote: draft.introNote,
                closingNote: draft.closingNote,
                musicTrack: draft.musicTrack,
                letters: draft.letters,
              }}
            />
          </div>
        </div>
      </div>

      <MohitAuthModal open={authModalOpen} onClose={() => setAuthModalOpen(false)} onSuccess={() => setAuthModalOpen(false)} />

      <ProUpgradeModal
        open={checkoutOpen}
        templateSlug={productSlug}
        templateTitle={manifest.name}
        templatePriceInr={priceInr}
        onClose={() => setCheckoutOpen(false)}
        onUnlocked={() => {
          void refreshUserEntitlements();
        }}
        onContinue={() => {
          setCheckoutOpen(false);
          void finalizePublish();
        }}
      />
    </div>
  );
};
