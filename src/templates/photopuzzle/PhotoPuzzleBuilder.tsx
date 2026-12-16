import React, { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { QRCodeSVG } from 'qrcode.react';
import { ArrowLeft, Check, ChevronDown, ChevronUp, Copy, ImagePlus, Lock, RotateCcw, Sparkles, Trash2 } from 'lucide-react';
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
import { PhotoPuzzleExperience } from './PhotoPuzzleExperience';
import {
  PHOTOPUZZLE_DEFAULT_DATA,
  PHOTOPUZZLE_THEMES,
  validatePhotoPuzzleStep,
  type PhotoPuzzleDraftData,
  type PhotoPuzzleGridSize,
} from './manifest';
import './photopuzzle.css';

export const PhotoPuzzleBuilder: React.FC<TemplateBuilderProps> = ({
  manifest,
  productSlug,
  priceInr,
}) => {
  const { user } = useAuth();
  const [searchParams] = useSearchParams();
  const entitlements = useEntitlements();
  const [draft, setDraft, clearDraft] = useTemplateDraft<PhotoPuzzleDraftData>(manifest.id, PHOTOPUZZLE_DEFAULT_DATA);
  const [openStep, setOpenStep] = useState<number>(1);
  const [previewDevice, setPreviewDevice] = useState<'phone' | 'desktop'>('phone');
  const [previewKey, setPreviewKey] = useState(0);
  const [stepError, setStepError] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);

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
        if (cancelled || !res?.ok || !res.payload?.photopuzzle) return;
        const pp = res.payload.photopuzzle;
        setDraft({
          recipientName: res.payload.t || PHOTOPUZZLE_DEFAULT_DATA.recipientName,
          senderName: res.payload.f || PHOTOPUZZLE_DEFAULT_DATA.senderName,
          theme: pp.theme,
          gridSize: pp.gridSize,
          photoUrl: pp.photoUrl,
          placeDate: pp.placeDate,
          introLine: pp.introLine,
          storyNote: pp.storyNote,
          question: pp.question,
          yesLabel: pp.yesLabel,
          noLabel: pp.noLabel,
          finalReply: pp.finalReply,
          passcode: '',
          musicTrack: pp.musicTrack,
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

  const handlePhotoUpload = async (file: File | null) => {
    if (!file) return;
    setUploading(true);
    setStepError(null);
    try {
      if (user) {
        const token = await getFreshIdToken();
        const fd = new FormData();
        fd.append('file', file);
        const resp = await fetch('/api/media.php?action=upload', {
          method: 'POST',
          headers: token ? { Authorization: `Bearer ${token}` } : {},
          body: fd,
        });
        const json = (await resp.json()) as { ok?: boolean; url?: string; error?: string };
        if (resp.ok && json.ok && json.url) {
          setDraft((p) => ({ ...p, photoUrl: json.url! }));
          return;
        }
      }
      const dataUrl = await compressImageToDataUrl(file);
      setDraft((p) => ({ ...p, photoUrl: dataUrl }));
    } catch {
      setStepError('Could not process photo. Please try a JPG/PNG/WebP under 5 MB.');
    } finally {
      setUploading(false);
    }
  };

  const finalizePublish = async () => {
    setPublishError(null);
    for (const s of [1, 2, 3]) {
      const err = validatePhotoPuzzleStep(s, draft);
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
        k: 'photopuzzle',
        t: draft.recipientName.trim(),
        f: draft.senderName.trim(),
        m: draft.storyNote.trim(),
        s: 'b',
        i: generateShortId(),
        oc: 'Celebration',
        th: 'midnight',
        lg: 'english',
        ...(draft.passcode.trim() ? { pc: draft.passcode.trim() } : {}),
        photopuzzle: {
          theme: draft.theme,
          gridSize: draft.gridSize,
          photoUrl: draft.photoUrl,
          placeDate: draft.placeDate.trim(),
          introLine: draft.introLine.trim(),
          storyNote: draft.storyNote.trim(),
          question: draft.question.trim(),
          yesLabel: draft.yesLabel.trim() || 'Yes, always!',
          noLabel: draft.noLabel.trim() || 'Ask me again',
          finalReply: draft.finalReply.trim(),
          musicTrack: draft.musicTrack,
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
    <div style={{ minHeight: '100vh', background: '#FAF6F0', color: '#1D223B', overflowX: 'clip' }} data-testid="photopuzzle-builder">
      <header style={{ position: 'sticky', top: 0, zIndex: 20, background: 'rgba(255,255,255,0.95)', backdropFilter: 'blur(10px)', borderBottom: '1px solid rgba(29,34,59,0.1)', padding: '12px 16px', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, flexWrap: 'wrap' }}>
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
          <button type="button" onClick={() => { clearDraft(); setPreviewKey((k) => k + 1); }} style={{ background: 'transparent', border: '1px solid rgba(29,34,59,0.18)', borderRadius: 999, padding: '8px 14px', fontSize: 12.5, fontWeight: 700, cursor: 'pointer' }}>
            Reset Defaults
          </button>
          <button type="button" className="pp-btn" disabled={publishing} data-testid="pp-publish-btn" onClick={() => void finalizePublish()}>
            <Sparkles size={15} />
            <span>{publishing ? 'Publishing…' : canPublish ? 'Publish Puzzle →' : `Create & Unlock (₹${priceInr}) →`}</span>
          </button>
        </div>
      </header>

      <div style={{ maxWidth: 1320, margin: '0 auto', padding: '20px 16px 40px', display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))', gap: 24, alignItems: 'start' }}>
        <div>
          {stepError && <div style={{ background: '#FEF2F2', border: '1px solid #FECACA', color: '#991B1B', borderRadius: 12, padding: '10px 14px', fontSize: 13, marginBottom: 12 }}>{stepError}</div>}
          {publishError && <div style={{ background: '#FEF2F2', border: '1px solid #FECACA', color: '#991B1B', borderRadius: 12, padding: '10px 14px', fontSize: 13, marginBottom: 12 }}>{publishError}</div>}

          {publishedUrl && (
            <div style={{ background: '#ECFDF5', border: '1.5px solid #6EE7B7', borderRadius: 18, padding: 18, marginBottom: 16 }}>
              <div style={{ fontWeight: 800, color: '#065F46', fontSize: 15, marginBottom: 8 }}>Your Photo Puzzle Is Live!</div>
              <div style={{ display: 'flex', gap: 8, marginBottom: 12 }}>
                <input type="text" readOnly value={publishedUrl} style={{ flex: 1, minHeight: 44, padding: '8px 12px', borderRadius: 10, border: '1px solid #D1D5DB', fontSize: 13 }} />
                <button type="button" className="pp-btn" onClick={() => { void navigator.clipboard?.writeText(publishedUrl); setCopied(true); setTimeout(() => setCopied(false), 2000); }}>
                  {copied ? <Check size={15} /> : <Copy size={15} />}
                </button>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 16, flexWrap: 'wrap' }}>
                <div style={{ background: '#fff', padding: 8, borderRadius: 10 }}><QRCodeSVG value={publishedUrl} size={96} /></div>
                <a href={publishedUrl} target="_blank" rel="noreferrer" className="pp-btn" style={{ textDecoration: 'none' }}>Open Live Puzzle →</a>
              </div>
            </div>
          )}

          {/* Step 1 */}
          <div style={{ background: '#fff', border: '1px solid rgba(29,34,59,0.12)', borderRadius: 18, marginBottom: 12, overflow: 'hidden' }}>
            <button type="button" onClick={() => setOpenStep(openStep === 1 ? 0 : 1)} style={{ width: '100%', minHeight: 56, padding: '14px 16px', background: '#fff', border: 'none', display: 'flex', justifyContent: 'space-between', alignItems: 'center', textAlign: 'left', cursor: 'pointer' }}>
              <div>
                <div style={{ fontWeight: 800, fontSize: 15 }}>1. Who &amp; Polaroid Cover</div>
                <div style={{ fontSize: 12.5, color: '#64667A' }}>Names, teaser line &amp; optional passcode</div>
              </div>
              {openStep === 1 ? <ChevronUp size={18} /> : <ChevronDown size={18} />}
            </button>
            {openStep === 1 && (
              <div style={{ padding: '0 16px 16px', display: 'flex', flexDirection: 'column', gap: 10 }}>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
                  <label style={{ fontSize: 12.5, fontWeight: 700 }}>To *<input type="text" maxLength={24} value={draft.recipientName} onChange={(e) => setDraft((p) => ({ ...p, recipientName: e.target.value }))} style={{ width: '100%', minHeight: 44, padding: '8px 12px', borderRadius: 10, border: '1.5px solid rgba(29,34,59,0.16)', fontSize: 16 }} /></label>
                  <label style={{ fontSize: 12.5, fontWeight: 700 }}>From *<input type="text" maxLength={24} value={draft.senderName} onChange={(e) => setDraft((p) => ({ ...p, senderName: e.target.value }))} style={{ width: '100%', minHeight: 44, padding: '8px 12px', borderRadius: 10, border: '1.5px solid rgba(29,34,59,0.16)', fontSize: 16 }} /></label>
                </div>
                <label style={{ fontSize: 12.5, fontWeight: 700 }}>Polaroid teaser<input type="text" maxLength={160} value={draft.introLine} onChange={(e) => setDraft((p) => ({ ...p, introLine: e.target.value }))} style={{ width: '100%', minHeight: 44, padding: '8px 12px', borderRadius: 10, border: '1.5px solid rgba(29,34,59,0.16)', fontSize: 16 }} /></label>
                <label style={{ fontSize: 12.5, fontWeight: 700 }}><span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}><Lock size={13} /> Optional passcode</span><input type="text" maxLength={20} placeholder="Leave blank for open access" value={draft.passcode} onChange={(e) => setDraft((p) => ({ ...p, passcode: e.target.value }))} style={{ width: '100%', minHeight: 44, padding: '8px 12px', borderRadius: 10, border: '1.5px solid rgba(29,34,59,0.16)', fontSize: 16 }} /></label>
                <button type="button" className="pp-btn" onClick={() => setOpenStep(2)}>Continue to Photo &amp; Grid →</button>
              </div>
            )}
          </div>

          {/* Step 2 */}
          <div style={{ background: '#fff', border: '1px solid rgba(29,34,59,0.12)', borderRadius: 18, marginBottom: 12, overflow: 'hidden' }}>
            <button type="button" onClick={() => setOpenStep(openStep === 2 ? 0 : 2)} style={{ width: '100%', minHeight: 56, padding: '14px 16px', background: '#fff', border: 'none', display: 'flex', justifyContent: 'space-between', alignItems: 'center', textAlign: 'left', cursor: 'pointer' }}>
              <div>
                <div style={{ fontWeight: 800, fontSize: 15 }}>2. Photo, Grid Size &amp; Theme</div>
                <div style={{ fontSize: 12.5, color: '#64667A' }}>Upload memory photo, choose 9/16/25 pieces &amp; 7 themes</div>
              </div>
              {openStep === 2 ? <ChevronUp size={18} /> : <ChevronDown size={18} />}
            </button>
            {openStep === 2 && (
              <div style={{ padding: '0 16px 16px', display: 'flex', flexDirection: 'column', gap: 12 }}>
                <div>
                  <div style={{ fontSize: 12.5, fontWeight: 700, marginBottom: 6 }}>Memory Photo (optional — uses golden-hour art if blank)</div>
                  <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
                    <label className="pp-btn is-ghost" style={{ cursor: 'pointer' }}>
                      <ImagePlus size={15} /> {uploading ? 'Uploading…' : 'Upload Photo'}
                      <input type="file" accept="image/jpeg,image/png,image/webp" style={{ display: 'none' }} onChange={(e) => void handlePhotoUpload(e.target.files?.[0] ?? null)} />
                    </label>
                    {draft.photoUrl && (
                      <button type="button" className="pp-btn is-ghost" onClick={() => setDraft((p) => ({ ...p, photoUrl: '' }))}>
                        <Trash2 size={14} /> Use Default Art
                      </button>
                    )}
                  </div>
                </div>
                <div>
                  <div style={{ fontSize: 12.5, fontWeight: 700, marginBottom: 6 }}>Puzzle Pieces</div>
                  <div style={{ display: 'flex', gap: 8 }}>
                    {([9, 16, 25] as PhotoPuzzleGridSize[]).map((sz) => (
                      <button key={sz} type="button" className={`pp-btn ${draft.gridSize === sz ? '' : 'is-ghost'}`} onClick={() => setDraft((p) => ({ ...p, gridSize: sz }))}>
                        {sz} pieces
                      </button>
                    ))}
                  </div>
                </div>
                <div>
                  <div style={{ fontSize: 12.5, fontWeight: 700, marginBottom: 6 }}>Colour Theme</div>
                  <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                    {PHOTOPUZZLE_THEMES.map((t) => (
                      <button key={t.id} type="button" onClick={() => setDraft((p) => ({ ...p, theme: t.id }))} style={{ minHeight: 40, padding: '6px 12px', borderRadius: 999, border: draft.theme === t.id ? '2px solid #4338CA' : '1px solid rgba(29,34,59,0.16)', background: '#fff', display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: 12.5, fontWeight: 700, cursor: 'pointer' }}>
                        <span style={{ width: 14, height: 14, borderRadius: 999, background: t.swatch, border: '1px solid rgba(0,0,0,0.2)' }} />
                        {t.label}
                      </button>
                    ))}
                  </div>
                </div>
                <button type="button" className="pp-btn" onClick={() => setOpenStep(3)}>Continue to Story &amp; Question →</button>
              </div>
            )}
          </div>

          {/* Step 3 */}
          <div style={{ background: '#fff', border: '1px solid rgba(29,34,59,0.12)', borderRadius: 18, marginBottom: 12, overflow: 'hidden' }}>
            <button type="button" onClick={() => setOpenStep(openStep === 3 ? 0 : 3)} style={{ width: '100%', minHeight: 56, padding: '14px 16px', background: '#fff', border: 'none', display: 'flex', justifyContent: 'space-between', alignItems: 'center', textAlign: 'left', cursor: 'pointer' }}>
              <div>
                <div style={{ fontWeight: 800, fontSize: 15 }}>3. Memory Story &amp; Personal Question</div>
                <div style={{ fontSize: 12.5, color: '#64667A' }}>Revealed once the puzzle is solved</div>
              </div>
              {openStep === 3 ? <ChevronUp size={18} /> : <ChevronDown size={18} />}
            </button>
            {openStep === 3 && (
              <div style={{ padding: '0 16px 16px', display: 'flex', flexDirection: 'column', gap: 10 }}>
                <label style={{ fontSize: 12.5, fontWeight: 700 }}>Place &amp; date<input type="text" maxLength={80} value={draft.placeDate} onChange={(e) => setDraft((p) => ({ ...p, placeDate: e.target.value }))} style={{ width: '100%', minHeight: 44, padding: '8px 12px', borderRadius: 10, border: '1.5px solid rgba(29,34,59,0.16)', fontSize: 16 }} /></label>
                <label style={{ fontSize: 12.5, fontWeight: 700 }}>Memory story *<textarea rows={3} maxLength={600} value={draft.storyNote} onChange={(e) => setDraft((p) => ({ ...p, storyNote: e.target.value }))} style={{ width: '100%', padding: '8px 12px', borderRadius: 10, border: '1.5px solid rgba(29,34,59,0.16)', fontSize: 16 }} /></label>
                <label style={{ fontSize: 12.5, fontWeight: 700 }}>Personal question *<input type="text" maxLength={160} value={draft.question} onChange={(e) => setDraft((p) => ({ ...p, question: e.target.value }))} style={{ width: '100%', minHeight: 44, padding: '8px 12px', borderRadius: 10, border: '1.5px solid rgba(29,34,59,0.16)', fontSize: 16 }} /></label>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
                  <label style={{ fontSize: 12.5, fontWeight: 700 }}>Yes button<input type="text" maxLength={40} value={draft.yesLabel} onChange={(e) => setDraft((p) => ({ ...p, yesLabel: e.target.value }))} style={{ width: '100%', minHeight: 44, padding: '8px 12px', borderRadius: 10, border: '1.5px solid rgba(29,34,59,0.16)', fontSize: 16 }} /></label>
                  <label style={{ fontSize: 12.5, fontWeight: 700 }}>Playful No button<input type="text" maxLength={40} value={draft.noLabel} onChange={(e) => setDraft((p) => ({ ...p, noLabel: e.target.value }))} style={{ width: '100%', minHeight: 44, padding: '8px 12px', borderRadius: 10, border: '1.5px solid rgba(29,34,59,0.16)', fontSize: 16 }} /></label>
                </div>
                <label style={{ fontSize: 12.5, fontWeight: 700 }}>Final celebratory message<input type="text" maxLength={160} value={draft.finalReply} onChange={(e) => setDraft((p) => ({ ...p, finalReply: e.target.value }))} style={{ width: '100%', minHeight: 44, padding: '8px 12px', borderRadius: 10, border: '1.5px solid rgba(29,34,59,0.16)', fontSize: 16 }} /></label>
              </div>
            )}
          </div>
        </div>

        {/* Right Column: Live Interactive Preview */}
        <div>
          <div style={{ display: 'flex', justifyContent: 'center', gap: 10, marginBottom: 12 }}>
            <button type="button" className="pp-btn is-ghost" style={{ background: previewDevice === 'phone' ? '#1D223B' : '#fff', color: previewDevice === 'phone' ? '#fff' : '#1D223B' }} onClick={() => setPreviewDevice('phone')}>Phone</button>
            <button type="button" className="pp-btn is-ghost" style={{ background: previewDevice === 'desktop' ? '#1D223B' : '#fff', color: previewDevice === 'desktop' ? '#fff' : '#1D223B' }} onClick={() => setPreviewDevice('desktop')}>Desktop</button>
            <button type="button" className="pp-btn is-ghost" onClick={() => setPreviewKey((k) => k + 1)}><RotateCcw size={13} /> Replay</button>
          </div>
          <div style={{ width: '100%', maxWidth: previewDevice === 'phone' ? 390 : '100%', margin: '0 auto', borderRadius: previewDevice === 'phone' ? 34 : 20, border: previewDevice === 'phone' ? '8px solid #1D223B' : '2px solid rgba(29,34,59,0.16)', overflow: 'hidden', maxHeight: 700, overflowY: 'auto' }}>
            <PhotoPuzzleExperience
              key={previewKey}
              manifest={manifest}
              mode="preview"
              data={{
                recipientName: draft.recipientName,
                senderName: draft.senderName,
                theme: draft.theme,
                gridSize: draft.gridSize,
                photoUrl: draft.photoUrl,
                placeDate: draft.placeDate,
                introLine: draft.introLine,
                storyNote: draft.storyNote,
                question: draft.question,
                yesLabel: draft.yesLabel,
                noLabel: draft.noLabel,
                finalReply: draft.finalReply,
                musicTrack: draft.musicTrack,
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
        onUnlocked={() => { void refreshUserEntitlements(); }}
        onContinue={() => { setCheckoutOpen(false); void finalizePublish(); }}
      />
    </div>
  );
};
