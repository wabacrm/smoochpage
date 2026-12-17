import { DevicePreview } from '../../components/DevicePreview';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { QRCodeSVG } from 'qrcode.react';
import {
  ArrowLeft,
  ArrowRight,
  Check,
  CheckCircle2,
  Copy,
  ImagePlus,
  RefreshCw,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { ProUpgradeModal } from '../../components/ProUpgradeModal';
import { getFreshIdToken } from '../../lib/api';
import { useAuth } from '../../lib/auth';
import { MohitAuthModal } from '../../mohit/components/MohitAuthModal';
import { authPath, templatePath } from '../../routes';
import type { CardPayload } from '../../types/card';
import { compressImageToDataUrl, generateShortId, saveCardAndBuildShareUrl } from '../../utils/codec';
import { refreshUserEntitlements, useEntitlements } from '../../utils/payment';
import { useTemplateDraft } from '../runtime';
import type { TemplateBuilderProps } from '../types';
import { StarlightExperience } from './StarlightExperience';
import {
  hasDuplicateParagraphs,
  STARLIGHT_CAKES,
  STARLIGHT_DEFAULT_DATA,
  SUGGESTED_AFFIRMATIONS,
  SUGGESTED_LETTERS,
  validateStarlightStep,
  type StarlightData,
  type StarlightPhotoItem,
} from './manifest';
import './starlight.css';

export const StarlightBuilder: React.FC<TemplateBuilderProps> = ({
  manifest,
  productSlug,
  priceInr,
}) => {
  const { user } = useAuth();
  const entitlements = useEntitlements();
  const [draft, setDraft] = useTemplateDraft<StarlightData>(manifest.id, STARLIGHT_DEFAULT_DATA);
  const [step, setStep] = useState<number>(1);
  const [assembling, setAssembling] = useState(false);
  const [assemblyPct, setAssemblyPct] = useState(0);
  const [assembled, setAssembled] = useState(false);
  const [stepError, setStepError] = useState<string | null>(null);
  const [publishing, setPublishing] = useState(false);
  const [publishError, setPublishError] = useState<string | null>(null);
  const [publishedUrl, setPublishedUrl] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [checkoutOpen, setCheckoutOpen] = useState(false);

  const objectUrlsRef = useRef<Set<string>>(new Set());
  const localFilesRef = useRef<Map<string, File>>(new Map());
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    const urls = objectUrlsRef.current;
    return () => {
      urls.forEach((u) => URL.revokeObjectURL(u));
      urls.clear();
    };
  }, []);

  const dupWarning = useMemo(() => hasDuplicateParagraphs(draft.letter), [draft.letter]);

  const uploadSinglePhoto = async (photoId: string, file: File): Promise<string | null> => {
    const token = await getFreshIdToken(false);
    if (!token) {
      // Guest draft preview: compress safely for temporary client draft until user signs in
      const dataUrl = await compressImageToDataUrl(file);
      return dataUrl;
    }

    const form = new FormData();
    form.append('file', file);
    const res = await fetch('/api/media.php?action=upload', {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}` },
      body: form,
    });
    const json = (await res.json().catch(() => null)) as { ok?: boolean; url?: string; error?: string } | null;
    if (!res.ok || !json?.ok || !json.url) {
      throw new Error(json?.error || `Upload failed (${res.status})`);
    }
    localFilesRef.current.delete(photoId);
    return json.url;
  };

  const handleFilesSelected = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    setStepError(null);
    const remaining = 5 - draft.photos.length;
    const picked = Array.from(files).slice(0, Math.max(0, remaining));

    for (const file of picked) {
      if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
        setStepError(`Unsupported file type (${file.name}). Use JPEG, PNG, or WebP.`);
        continue;
      }
      if (file.size > 5 * 1024 * 1024) {
        setStepError(`${file.name} exceeds the 5 MB limit.`);
        continue;
      }

      const id = `ph_${generateShortId()}`;
      const previewUrl = URL.createObjectURL(file);
      objectUrlsRef.current.add(previewUrl);
      localFilesRef.current.set(id, file);

      const newItem: StarlightPhotoItem = {
        id,
        url: '',
        caption: '',
        localPreviewUrl: previewUrl,
        uploading: true,
      };
      setDraft((prev) => ({ ...prev, photos: [...prev.photos, newItem] }));

      try {
        const finalUrl = await uploadSinglePhoto(id, file);
        setDraft((prev) => ({
          ...prev,
          photos: prev.photos.map((p) =>
            p.id === id ? { ...p, url: finalUrl || '', uploading: false, error: undefined } : p
          ),
        }));
      } catch (e) {
        setDraft((prev) => ({
          ...prev,
          photos: prev.photos.map((p) =>
            p.id === id ? { ...p, uploading: false, error: e instanceof Error ? e.message : 'Upload failed' } : p
          ),
        }));
      }
    }
  };

  const retryPhoto = async (photo: StarlightPhotoItem) => {
    const file = localFilesRef.current.get(photo.id);
    if (!file) return;
    setDraft((prev) => ({
      ...prev,
      photos: prev.photos.map((p) => (p.id === photo.id ? { ...p, uploading: true, error: undefined } : p)),
    }));
    try {
      const finalUrl = await uploadSinglePhoto(photo.id, file);
      setDraft((prev) => ({
        ...prev,
        photos: prev.photos.map((p) =>
          p.id === photo.id ? { ...p, url: finalUrl || '', uploading: false, error: undefined } : p
        ),
      }));
    } catch (e) {
      setDraft((prev) => ({
        ...prev,
        photos: prev.photos.map((p) =>
          p.id === photo.id ? { ...p, uploading: false, error: e instanceof Error ? e.message : 'Upload failed' } : p
        ),
      }));
    }
  };

  const removePhoto = (photo: StarlightPhotoItem) => {
    if (photo.localPreviewUrl) {
      URL.revokeObjectURL(photo.localPreviewUrl);
      objectUrlsRef.current.delete(photo.localPreviewUrl);
    }
    localFilesRef.current.delete(photo.id);
    setDraft((prev) => ({ ...prev, photos: prev.photos.filter((p) => p.id !== photo.id) }));
  };

  const runAssembly = () => {
    const err = validateStarlightStep(5, draft);
    if (err) {
      setStepError(err);
      return;
    }
    setStepError(null);
    setAssembling(true);
    setAssemblyPct(30);
    window.setTimeout(() => setAssemblyPct(70), 180);
    window.setTimeout(() => {
      setAssemblyPct(100);
      setAssembling(false);
      setAssembled(true);
    }, 420);
  };

  const finalizePublish = async () => {
    if (publishing) return;
    setPublishError(null);

    if (!user) {
      setAuthModalOpen(true);
      return;
    }

    // Check if template is owned or free before publishing
    const owns =
      priceInr === 0 ||
      (entitlements.owned_templates ?? []).some(
        (t) => t.template_slug === productSlug || t.template_key === manifest.templateKey
      ) ||
      entitlements.is_pro;
    if (!owns) {
      setCheckoutOpen(true);
      return;
    }

    setPublishing(true);
    try {
      // Ensure any guest-mode compressed photos are uploaded to server media if local File exists
      const resolvedPhotos: { url: string; caption: string }[] = [];
      for (const p of draft.photos) {
        let url = p.url;
        const rawFile = localFilesRef.current.get(p.id);
        if (rawFile) {
          url = (await uploadSinglePhoto(p.id, rawFile)) || url;
        }
        if (url && !url.startsWith('blob:')) {
          resolvedPhotos.push({ url, caption: (p.caption || '').slice(0, 60) });
        }
      }

      const payload: CardPayload = {
        k: 'starlight',
        t: draft.recipientName.trim(),
        f: draft.senderName.trim(),
        m: draft.letter.trim(),
        s: 'b',
        i: generateShortId(),
        oc: 'Birthday',
        th: 'midnight',
        lg: 'english',
        starlight: {
          age: draft.age ? Number(draft.age) : null,
          cake: draft.cake,
          balloons: draft.balloons.map((b) => b.trim()) as [string, string, string, string, string],
          photos: resolvedPhotos,
          letter: draft.letter.trim(),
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

  const nextStep = () => {
    const err = validateStarlightStep(step, draft);
    if (err) {
      setStepError(err);
      return;
    }
    setStepError(null);
    if (step < 5) {
      setStep((s) => s + 1);
    } else {
      runAssembly();
    }
  };

  return (
    <div className="sl-builder-shell">
      <header className="sl-builder-header">
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <Link to={templatePath(productSlug)} className="adm2-btn adm2-btn-sm" style={{ textDecoration: 'none', color: '#1f1722' }}>
            <ArrowLeft size={14} /> Back
          </Link>
          <div>
            <div style={{ fontWeight: 700, fontSize: 14 }}>{manifest.name}</div>
            <div style={{ fontSize: 11, color: '#6b5b65' }}>Step {step} of 5 · ₹{priceInr}</div>
          </div>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          {!user && (
            <Link to={authPath({ next: `/create/${productSlug}` })} style={{ fontSize: 12, fontWeight: 600, color: '#8e2f43' }}>
              Sign in to Publish
            </Link>
          )}
        </div>
      </header>

      <div className="sl-builder-split">
        <section className="sl-builder-left" aria-label="Starlight 5-step builder">
          <div className="sl-step-pills">
            {manifest.steps.map((s) => (
              <button
                key={s.id}
                type="button"
                className={`sl-step-pill ${step === s.order ? 'is-active' : ''}`}
                onClick={() => {
                  setStepError(null);
                  setAssembled(false);
                  setStep(s.order);
                }}
              >
                {s.order}. {s.title}
              </button>
            ))}
          </div>

          {stepError && (
            <div style={{ padding: '10px 12px', borderRadius: 10, background: '#fef2f2', color: '#991b1b', fontSize: 13 }}>
              {stepError}
            </div>
          )}

          {publishError && (
            <div style={{ padding: '10px 12px', borderRadius: 10, background: '#fef2f2', color: '#991b1b', fontSize: 13 }}>
              {publishError}
            </div>
          )}

          {publishedUrl ? (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 12, padding: 16, borderRadius: 14, background: '#ecfdf5', border: '1px solid #a7f3d0' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, color: '#065f46', fontWeight: 700 }}>
                <CheckCircle2 size={18} /> Starlight Keepsake Published!
              </div>
              <div style={{ display: 'flex', justifyContent: 'center', padding: 10, background: '#fff', borderRadius: 10 }}>
                <QRCodeSVG value={publishedUrl} size={140} />
              </div>
              <input readOnly className="adm2-input" value={publishedUrl} />
              <div style={{ display: 'flex', gap: 8 }}>
                <button
                  type="button"
                  className="adm2-btn adm2-btn-primary"
                  style={{ flex: 1 }}
                  onClick={() => {
                    void navigator.clipboard.writeText(publishedUrl);
                    setCopied(true);
                    window.setTimeout(() => setCopied(false), 2000);
                  }}
                >
                  {copied ? <Check size={14} /> : <Copy size={14} />} {copied ? 'Copied' : 'Copy Link'}
                </button>
                <a href={publishedUrl} target="_blank" rel="noreferrer" className="adm2-btn">
                  Open Card
                </a>
              </div>
            </div>
          ) : assembling || assembled ? (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 12, padding: 16, borderRadius: 14, background: '#fdf4f7', border: '1px solid #f5d0de' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontWeight: 700, color: '#8e2f43' }}>
                <Sparkles size={18} /> {assembling ? 'Assembling Starlight Keepsake…' : `Ready for ${draft.recipientName}!`}
              </div>
              <div style={{ height: 8, borderRadius: 999, background: '#f3dce5', overflow: 'hidden' }}>
                <div style={{ width: `${assemblyPct}%`, height: '100%', background: '#8e2f43', transition: 'width 0.2s' }} />
              </div>
              <ul style={{ margin: 0, paddingLeft: 18, fontSize: 13, color: '#4a3540', lineHeight: 1.7 }}>
                <li>Star: {draft.recipientName} (from {draft.senderName})</li>
                <li>Cake: {STARLIGHT_CAKES.find((c) => c.id === draft.cake)?.name}</li>
                <li>Balloons: 5 personalized affirmations</li>
                <li>Photos: {draft.photos.length} attached {draft.photos.length === 0 ? '(Scene 6 skipped cleanly)' : ''}</li>
                <li>Letter: {draft.letter.trim().length} characters sealed</li>
              </ul>
              {assembled && (
                <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                  <button type="button" className="adm2-btn" onClick={() => setAssembled(false)}>
                    Edit Steps
                  </button>
                  <button
                    type="button"
                    className="adm2-btn adm2-btn-primary"
                    disabled={publishing}
                    onClick={() => void finalizePublish()}
                  >
                    {publishing ? 'Publishing…' : 'Publish & Get Recipient Link ✨'}
                  </button>
                </div>
              )}
            </div>
          ) : (
            <>
              {step === 1 && (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                  <h2 style={{ margin: 0, fontSize: 18 }}>Step 1 — The Star</h2>
                  <div className="adm2-field">
                    <label>Recipient Name (1–30 chars) *</label>
                    <input
                      className="adm2-input"
                      maxLength={30}
                      value={draft.recipientName}
                      onChange={(e) => setDraft((p) => ({ ...p, recipientName: e.target.value }))}
                      placeholder="e.g. Ananya"
                    />
                  </div>
                  <div className="adm2-field">
                    <label>Your Name (1–30 chars) *</label>
                    <input
                      className="adm2-input"
                      maxLength={30}
                      value={draft.senderName}
                      onChange={(e) => setDraft((p) => ({ ...p, senderName: e.target.value }))}
                      placeholder="e.g. Aarav"
                    />
                  </div>
                  <div className="adm2-field">
                    <label>Turning Age (Optional, 1–120)</label>
                    <input
                      type="number"
                      min={1}
                      max={120}
                      className="adm2-input"
                      value={draft.age ?? ''}
                      onChange={(e) =>
                        setDraft((p) => ({ ...p, age: e.target.value ? Number(e.target.value) : null }))
                      }
                      placeholder="e.g. 24"
                    />
                  </div>
                </div>
              )}

              {step === 2 && (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                  <h2 style={{ margin: 0, fontSize: 18 }}>Step 2 — The Cake</h2>
                  <div className="sl-cake-grid">
                    {STARLIGHT_CAKES.map((c) => (
                      <button
                        key={c.id}
                        type="button"
                        className={`sl-cake-option ${draft.cake === c.id ? 'is-selected' : ''}`}
                        onClick={() => setDraft((p) => ({ ...p, cake: c.id }))}
                      >
                        <span style={{ width: 28, height: 28, borderRadius: 8, background: c.frosting, border: `2px solid ${c.accent}`, flexShrink: 0 }} />
                        <div>
                          <div style={{ fontWeight: 700, fontSize: 14 }}>{c.name}</div>
                          <div style={{ fontSize: 12, color: '#6b5b65' }}>{c.tagline}</div>
                        </div>
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {step === 3 && (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                  <h2 style={{ margin: 0, fontSize: 18 }}>Step 3 — Five Balloon Affirmations</h2>
                  <div className="sl-chip-wrap">
                    {SUGGESTED_AFFIRMATIONS.map((chip) => (
                      <button
                        key={chip}
                        type="button"
                        className="sl-chip"
                        onClick={() => {
                          const emptyIdx = draft.balloons.findIndex((b) => !b.trim());
                          const targetIdx = emptyIdx >= 0 ? emptyIdx : 4;
                          setDraft((p) => {
                            const next = [...p.balloons] as [string, string, string, string, string];
                            next[targetIdx] = chip.slice(0, 50);
                            return { ...p, balloons: next };
                          });
                        }}
                      >
                        + {chip}
                      </button>
                    ))}
                  </div>
                  {draft.balloons.map((val, idx) => (
                    <div key={idx} className="adm2-field">
                      <label style={{ display: 'flex', justifyContent: 'space-between' }}>
                        <span>Balloon #{idx + 1} *</span>
                        <span style={{ color: '#6b5b65' }}>{val.trim().length}/50</span>
                      </label>
                      <input
                        className="adm2-input"
                        maxLength={50}
                        value={val}
                        onChange={(e) =>
                          setDraft((p) => {
                            const next = [...p.balloons] as [string, string, string, string, string];
                            next[idx] = e.target.value;
                            return { ...p, balloons: next };
                          })
                        }
                        placeholder="Write a 2–50 char affirmation"
                      />
                    </div>
                  ))}
                </div>
              )}

              {step === 4 && (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                  <h2 style={{ margin: 0, fontSize: 18 }}>Step 4 — Photos (Optional, 0–5)</h2>
                  <p style={{ margin: 0, fontSize: 12, color: '#6b5b65' }}>
                    JPEG, PNG, or WebP up to 5 MB each. Skip this step if you prefer no gallery.
                  </p>
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    multiple
                    style={{ display: 'none' }}
                    onChange={(e) => {
                      void handleFilesSelected(e.target.files);
                      e.target.value = '';
                    }}
                  />
                  {draft.photos.length < 5 && (
                    <button type="button" className="adm2-btn" onClick={() => fileInputRef.current?.click()}>
                      <ImagePlus size={15} /> Add Photos ({draft.photos.length}/5)
                    </button>
                  )}
                  {draft.photos.map((p) => (
                    <div key={p.id} style={{ display: 'flex', gap: 10, alignItems: 'center', padding: 8, border: '1px solid #eadfd6', borderRadius: 10 }}>
                      <img src={p.localPreviewUrl || p.url} alt="" style={{ width: 52, height: 52, objectFit: 'cover', borderRadius: 8 }} />
                      <div style={{ flex: 1 }}>
                        <input
                          className="adm2-input"
                          maxLength={60}
                          value={p.caption}
                          placeholder="Optional caption (max 60 chars)"
                          onChange={(e) =>
                            setDraft((prev) => ({
                              ...prev,
                              photos: prev.photos.map((x) => (x.id === p.id ? { ...x, caption: e.target.value } : x)),
                            }))
                          }
                        />
                        {p.uploading && <div style={{ fontSize: 11, color: '#8e2f43' }}>Uploading…</div>}
                        {p.error && (
                          <div style={{ fontSize: 11, color: '#dc2626', display: 'flex', gap: 8, alignItems: 'center' }}>
                            <span>{p.error}</span>
                            <button type="button" className="adm2-btn adm2-btn-sm" onClick={() => void retryPhoto(p)}>
                              <RefreshCw size={11} /> Retry
                            </button>
                          </div>
                        )}
                      </div>
                      <button type="button" className="adm2-btn adm2-btn-sm adm2-btn-danger" onClick={() => removePhoto(p)}>
                        <Trash2 size={13} />
                      </button>
                    </div>
                  ))}
                </div>
              )}

              {step === 5 && (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                  <h2 style={{ margin: 0, fontSize: 18 }}>Step 5 — The Letter</h2>
                  <div className="sl-chip-wrap">
                    {SUGGESTED_LETTERS.map((preset, i) => (
                      <button
                        key={i}
                        type="button"
                        className="sl-chip"
                        onClick={() => setDraft((p) => ({ ...p, letter: preset }))}
                      >
                        Use Preset #{i + 1}
                      </button>
                    ))}
                  </div>
                  <div className="adm2-field">
                    <label style={{ display: 'flex', justifyContent: 'space-between' }}>
                      <span>Personal Letter (10–500 chars) *</span>
                      <span style={{ color: '#6b5b65' }}>{draft.letter.trim().length}/500</span>
                    </label>
                    <textarea
                      className="adm2-textarea"
                      rows={6}
                      maxLength={500}
                      value={draft.letter}
                      onChange={(e) => setDraft((p) => ({ ...p, letter: e.target.value }))}
                      placeholder="Write a heartfelt birthday letter…"
                    />
                  </div>
                  {dupWarning && (
                    <div style={{ fontSize: 12, color: '#b45309', background: '#fffbeb', padding: 8, borderRadius: 8 }}>
                      Heads up: your letter contains a repeated paragraph.
                    </div>
                  )}
                </div>
              )}

              <div className="sl-sticky-footer">
                <button
                  type="button"
                  className="adm2-btn"
                  disabled={step === 1}
                  onClick={() => {
                    setStepError(null);
                    setStep((s) => Math.max(1, s - 1));
                  }}
                >
                  Back
                </button>
                <div style={{ display: 'flex', gap: 8 }}>
                  {step === 4 && (
                    <button
                      type="button"
                      className="adm2-btn"
                      onClick={() => {
                        setStepError(null);
                        setStep(5);
                      }}
                    >
                      Skip Photos
                    </button>
                  )}
                  <button type="button" className="adm2-btn adm2-btn-primary" onClick={nextStep}>
                    {step === 5 ? 'Assemble Keepsake' : 'Next'} <ArrowRight size={14} />
                  </button>
                </div>
              </div>
            </>
          )}
        </section>

        <section className="sl-builder-right" aria-label="Live Starlight preview">
          <DevicePreview>
            <StarlightExperience
            manifest={manifest}
            data={draft}
            mode="preview"
            onUnlockCheckout={() => void finalizePublish()}
          />
          </DevicePreview>
        </section>
      </div>

      <MohitAuthModal open={authModalOpen} onClose={() => setAuthModalOpen(false)} />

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
