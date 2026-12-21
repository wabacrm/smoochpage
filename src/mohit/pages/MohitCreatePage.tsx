import { TemplateIcon } from '../components/TemplateIcon';
import { DraftOwner, useTemplateDraft, useTemplateDraftStatus } from '../../templates/runtime';
import { MohitAuthModal } from '../components/MohitAuthModal';
import { stage } from '../../utils/funnel';
import { useStage } from '../../utils/useStage';
import { DevicePreview } from '../../components/DevicePreview';
import React, { Suspense, useRef, useState } from 'react';
import { Link, useLocation, useParams } from 'react-router-dom';
import { QRCodeSVG } from 'qrcode.react';
import {
  ArrowLeft,
  ArrowRight,
  Check,
  Copy,
  Eye,
  ExternalLink,
  ImagePlus,
  Pencil,
  Trash2,
  X,
} from 'lucide-react';
import { PageSkeleton } from '../../components/PageSkeleton';
import { BrandLogo } from '../../components/BrandLogo';
import { triggerNavigationPulse } from '../../components/RouteProgressBar';
import { apiRequest } from '../../lib/api';
import { useAuth } from '../../lib/auth';
import { ProUpgradeModal } from '../../components/ProUpgradeModal';
import { PackageCreate } from '../../templates/packages/PackageCreate';
import { getRegisteredTemplate } from '../../templates/registry';
import { getTemplateByKey } from '../../data/templates';
import type {
  CardPayload,
  CouplePhotoPalette,
  LanguageMode,
  SenderPersona,
} from '../../types/card';
import {
  compressImageToDataUrl,
  generateShortId,
  saveCardAndBuildShareUrl,
} from '../../utils/codec';
import { extractPaletteFromImage } from '../../utils/palette';
import { refreshUserEntitlements, useEntitlements } from '../../utils/payment';
import { getMohitProduct, isRetiredPublicTemplate, useCatalog } from '../data/catalog';
import { RetiredTemplateNotice } from '../components/RetiredTemplateNotice';
import '../mohit.css';
import { requestNotificationsRefresh } from '../../lib/notifications';
import { templatePath } from '../../routes';


const HEARD_FROM = [
  'Instagram ad',
  'Instagram reel / post',
  'A friend',
  'WhatsApp',
  'Google search',
  'YouTube',
  'Somewhere else',
];

export const MohitCreatePage: React.FC = () => {
  const { slug } = useParams<{ slug: string }>();
  const { search } = useLocation();
  const edit = new URLSearchParams(search).get('edit');
  const { initialized, user } = useAuth();
  // Keep the same tree through popup, credential errors and guest sign-in.
  // A logout or account switch must discard the previous owner's editor.
  const owner = user?.id ?? null;
  const [session, setSession] = useState({ owner, revision: 0 });
  if (session.owner !== owner) {
    setSession({ owner, revision: session.revision + (session.owner === null ? 0 : 1) });
  }
  if (isRetiredPublicTemplate(slug) && !edit) {
    return <RetiredTemplateNotice slug={slug} />;
  }
  if (!edit && (slug === 'dil-se-book-vol-1' || slug === 'dil-se-book-vol-2')) {
    const vol = slug === 'dil-se-book-vol-2' ? 'vol-2' : 'vol-1';
    window.location.replace(
      import.meta.env.DEV
        ? `/dil-se-book/magazine/${vol}/index.html`
        : `/dil-se-book/magazine/${vol}/`
    );
    return <PageSkeleton variant="create" />;
  }
  if (!initialized) return <PageSkeleton variant="create" />;
  if (edit && !user) {
    return <div className="mohit-root">
      <MohitAuthModal open onClose={() => window.location.assign(slug ? templatePath(slug) : '/templates')} />
    </div>;
  }
  return <DraftOwner.Provider value={owner === null ? null : String(owner)}>
    <CreatorSession key={JSON.stringify([slug, edit, session.revision])} />
  </DraftOwner.Provider>;
};

const CreatorSession: React.FC = () => {
  const { slug } = useParams<{ slug: string }>();
  const { products, loading: catalogLoading, source: catalogSource } = useCatalog();
  const ready = !catalogLoading || catalogSource !== 'fallback';
  const product = getMohitProduct(slug, products);
  React.useEffect(() => {
    if (!ready || slug !== product.slug || product.pkg) return;
    const changed = (e: Event) => {
      if (!(e.target instanceof HTMLElement) || e.target.closest('[role="dialog"],.sp-viewport')) return;
      stage('personalization_started');
      document.removeEventListener('input', changed);
    };
    document.addEventListener('input', changed);
    return () => document.removeEventListener('input', changed);
  }, [ready, slug, product.slug, product.pkg]);
  const tpl = getTemplateByKey(product.templateKey);
  const [draftIframeLoaded, setDraftIframeLoaded] = useState(false);

  type GenericDraft = {
    lang: LanguageMode;
    persona: SenderPersona;
    toName: string;
    fromName: string;
    message: string;
    photoDataUrl?: string;
    photoPalette?: CouplePhotoPalette;
  };
  const emptyGenericDraft = React.useMemo<GenericDraft>(
    () => ({
      lang: 'hinglish',
      persona: 'b',
      toName: '',
      fromName: '',
      message: '',
    }),
    []
  );
  const classicDraftId = `classic:${product.templateKey}`;
  const [classicDraft, setClassicDraft, clearClassicDraft] = useTemplateDraft<GenericDraft>(
    classicDraftId,
    emptyGenericDraft
  );
  const draftStatus = useTemplateDraftStatus(classicDraftId);

  const [step, setStep] = useState<1 | 2 | 3>(1);
  const lang = classicDraft.lang;
  const persona = classicDraft.persona;
  const toName = classicDraft.toName;
  const fromName = classicDraft.fromName;
  const message = classicDraft.message;
  const photoDataUrl = classicDraft.photoDataUrl;
  const photoPalette = classicDraft.photoPalette;

  const setLang = (v: LanguageMode) => setClassicDraft((p) => ({ ...p, lang: v }));
  const setPersona = (v: SenderPersona) => setClassicDraft((p) => ({ ...p, persona: v }));
  const setToName = (v: string) => setClassicDraft((p) => ({ ...p, toName: v }));
  const setFromName = (v: string) => setClassicDraft((p) => ({ ...p, fromName: v }));
  const setMessage = (v: string) => setClassicDraft((p) => ({ ...p, message: v }));
  const setPhotoDataUrl = (v: string | undefined) => setClassicDraft((p) => ({ ...p, photoDataUrl: v }));
  const setPhotoPalette = (v: CouplePhotoPalette | undefined) => setClassicDraft((p) => ({ ...p, photoPalette: v }));

  // Passcode is strictly kept in memory and never persisted to drafts.
  const [passcode, setPasscode] = useState('');

  // Photo Upload state
  const [preparingPhoto, setPreparingPhoto] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [stepError, setStepError] = useState<string | null>(null);
  const [previewLightbox, setPreviewLightbox] = useState(false);

  // Checkout & Live Publish
  const entitlements = useEntitlements();
  const [checkoutOpen, setCheckoutOpen] = useState(false);
  const [publishing, setPublishing] = useState(false);
  const publishingRef = useRef(false);
  const pendingPublishAfterLogin = useRef(false);
  const [paidUnlocked, setPaidUnlocked] = useState(false);
  const [publishError, setPublishError] = useState<string | null>(null);
  const [publishedUrl, setPublishedUrl] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  // Live Screen Extras (Feedback Sheet, Email, Attribution)
  const [feedbackOpen, setFeedbackOpen] = useState(false);
  const [feedbackScore, setFeedbackScore] = useState<number | null>(null);
  const [feedbackDone, setFeedbackDone] = useState(false);
  const [recipientEmail, setRecipientEmail] = useState('');
  const [sendingEmail, setSendingEmail] = useState(false);
  const [emailStatus, setEmailStatus] = useState<{ text: string; ok: boolean } | null>(null);
  const [heardSource, setHeardSource] = useState<string | null>(null);

  const fileRef = useRef<HTMLInputElement | null>(null);

  const { user } = useAuth();
  const [initialSender] = useState(user?.name);
  const [loginOpen, setLoginOpen] = useState(false);
  useStage('create_started', ready && product.slug === slug, slug);
  useStage('preview_started', step === 2, slug);

  const buildPayload = (): CardPayload => ({
    k: product.templateKey,
    oc: product.categoryLabel,
    t: toName.trim() || 'Aditi',
    f: fromName.trim() || initialSender || 'A friend',
    m: message.trim() || tpl.presets[lang][0],
    s: persona,
    i: generateShortId(),
    th: photoDataUrl ? 'photo' : 'parchment',
    ...(photoPalette ? { pal: photoPalette } : {}),
    lg: lang,
    ...(photoDataUrl ? { p: photoDataUrl } : {}),
    ...(passcode.trim() ? { pc: passcode.trim() } : {}),
  });

  const handlePhotoChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadError(null);
    const ALLOWED_TYPES = ['image/jpeg', 'image/png', 'image/webp'];
    if (!ALLOWED_TYPES.includes(file.type.toLowerCase())) {
      setUploadError('Please select a valid JPG, PNG, or WebP photo.');
      e.target.value = '';
      return;
    }
    if (file.size > 8 * 1024 * 1024) {
      setUploadError('Photo is too large. Please pick an image under 8 MB.');
      e.target.value = '';
      return;
    }
    const input = e.currentTarget;
    setPreparingPhoto(true);
    try {
      const url = await compressImageToDataUrl(file, 210, 0.56);
      const pal = await extractPaletteFromImage(url);
      setClassicDraft((p) => ({ ...p, photoDataUrl: url, photoPalette: pal }));
    } catch {
      setUploadError('Could not process that photo. Please try another image.');
    } finally {
      setPreparingPhoto(false);
      input.value = '';
    }
  };

  const finalizePublish = async (skipClientGate = false) => {
    if (!user) {
      pendingPublishAfterLogin.current = true;
      setLoginOpen(true);
      return;
    }
    if (publishingRef.current) return;
    publishingRef.current = true;
    setPublishing(true);
    setPublishError(null);

    try {
      const payload = buildPayload();
      const res = await saveCardAndBuildShareUrl(payload);

      if (!res.ok) {
        setPublishError(res.error);
        if (res.code === 'no_credits' || (res.code as string) === 'template_purchase_required') {
          setPaidUnlocked(false);
          setCheckoutOpen(true);
        }
        return;
      }

      if (res.source === 'server') {
        void refreshUserEntitlements();
        clearClassicDraft();
      }

      const url = res.url;
      setPublishedUrl(url);
      setStep(3);
      setFeedbackOpen(true);

      // The published card now exists server-side: refresh the notification feed (real timestamp, deep link).
      requestNotificationsRefresh();
    } finally {
      publishingRef.current = false;
      setPublishing(false);
    }
    void skipClientGate;
  };

  const isPaidTemplate = Boolean(product.isPro ?? product.price > 0);
  const ownsCurrentTemplate = Boolean(
    entitlements.owned_templates?.some(
      (t) => t.template_slug === product.slug || t.template_key === product.templateKey
    )
  );
  const hasPublishEntitlement =
    !isPaidTemplate ||
    paidUnlocked ||
    ownsCurrentTemplate ||
    entitlements.has_unlimited ||
    entitlements.credits_remaining > 0;

  const handleSharePublish = () => {
    if (!user) {
      pendingPublishAfterLogin.current = true;
      setLoginOpen(true);
      return;
    }
    if (!hasPublishEntitlement) {
      setCheckoutOpen(true);
      return;
    }
    void finalizePublish();
  };

  React.useEffect(() => {
    if (user && pendingPublishAfterLogin.current) {
      pendingPublishAfterLogin.current = false;
      void refreshUserEntitlements().then((latest) => {
        const owns = Boolean(
          latest.owned_templates?.some(
            (t) => t.template_slug === product.slug || t.template_key === product.templateKey
          )
        );
        const entitled =
          !isPaidTemplate || owns || latest.has_unlimited || latest.credits_remaining > 0;
        if (!entitled) {
          setCheckoutOpen(true);
          return;
        }
        void finalizePublish(true);
      });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user]);

  const handleSendEmail = async (e: React.FormEvent) => {
    e.preventDefault();
    if (sendingEmail || !publishedUrl || !recipientEmail.trim()) return;
    setSendingEmail(true);
    setEmailStatus({ text: 'Sending...', ok: true });
    try {
      await apiRequest('/api/admin.php?action=send_card_email', {
        method: 'POST',
        auth: true,
        body: {
          to_email: recipientEmail.trim(),
          to_name: toName.trim() || 'Someone Special',
          from_name: fromName.trim() || user?.name || 'A friend',
          card_url: publishedUrl,
        },
      });
      setEmailStatus({ text: 'Sent to their inbox!', ok: true });
      setRecipientEmail('');
    } catch (err) {
      setEmailStatus({
        text: err instanceof Error ? err.message : 'Could not send email right now.',
        ok: false,
      });
    } finally {
      setSendingEmail(false);
    }
  };

  if (!ready) return <PageSkeleton variant="create" />;

  if (slug !== product.slug) return <p>Template unavailable. <Link to="/templates">Browse templates</Link></p>;

  if (product.pkg) {
    return <PackageCreate product={product} />;
  }

  const registeredTemplate = getRegisteredTemplate(product.templateKey);
  if (registeredTemplate) {
    return (
      <Suspense fallback={<PageSkeleton variant="create" />}>
        <registeredTemplate.BuilderComponent
          manifest={registeredTemplate.manifest}
          productSlug={product.slug}
          priceInr={product.price}
        />
      </Suspense>
    );
  }

  return (
    <div className="mohit-root m-create-root">
      {/* Sticky Responsive Top Stepper Header */}
      <header className="m-create-header">
        <div className="m-create-header-left">
          <Link
            to={templatePath(product.slug)}
            className="m-create-back-btn"
            aria-label={`Back to ${product.title}`}
            onClick={() => triggerNavigationPulse()}
          >
            <ArrowLeft size={16} />
          </Link>
          <Link to={templatePath(product.slug)} className="m-brand-icon" style={{ width: 30, height: 30, textDecoration: 'none', flexShrink: 0 }} aria-label={`Back to ${product.title}`}>
            <BrandLogo alt="" />
          </Link>
        </div>

        <div className="m-circ-stepper" role="navigation" aria-label="Creation steps">
          {[1, 2, 3].map((n, idx) => (
            <React.Fragment key={n}>
              <button
                type="button"
                className={`m-circ-node ${step === n ? 'active' : step > n ? 'done' : ''}`}
                aria-current={step === n ? 'step' : undefined}
                aria-label={`Step ${n}`}
                onClick={() => {
                  if (n <= step || (n === 2 && (toName || fromName))) {
                    if (n === 2) setDraftIframeLoaded(false);
                    setStep(n as 1 | 2 | 3);
                  }
                }}
              >
                {step > n ? '✓' : n}
              </button>
              {idx < 2 && <span className={`m-circ-line ${step > n ? 'done' : ''}`} />}
            </React.Fragment>
          ))}
        </div>

        <span className="m-create-title-tag">
          {product.title} <TemplateIcon product={product} compact/>
        </span>
      </header>
      {draftStatus.message && step < 3 && (
        <div
          role="status"
          data-testid="draft-save-status"
          data-state={draftStatus.state}
          style={{
            textAlign: 'center',
            fontSize: 11.5,
            fontWeight: 600,
            padding: '5px 12px',
            color:
              draftStatus.state === 'error' || draftStatus.state === 'conflict'
                ? '#BE123C'
                : draftStatus.state === 'saved'
                  ? '#15803D'
                  : 'var(--m-mute)',
            background:
              draftStatus.state === 'error' || draftStatus.state === 'conflict'
                ? '#FFF1F2'
                : 'transparent',
          }}
        >
          {draftStatus.message}
        </div>
      )}

      <main className="m-create-main">
        {/* STEP 1: THE GIFT FORM */}
        {step === 1 && (
          <>
            <div style={{ fontSize: 11, fontWeight: 700, letterSpacing: '0.1em', color: 'var(--m-mute)', textTransform: 'uppercase' }}>
              {product.title} <TemplateIcon product={product} compact/>
            </div>
            <h1 className="m-editorial-h1" style={{ fontSize: 30, margin: '4px 0 18px' }}>
              Personalise your gift
            </h1>

            <div className="m-gift-card-box">
              <h2 className="m-editorial-h2" style={{ fontSize: 21, paddingBottom: 12, borderBottom: '1px solid var(--m-line)', marginBottom: 16 }}>
                The Gift
              </h2>

              <div className="m-field-blk">
                <div className="m-field-top">
                  <label>THEIR NAME</label>
                  <span className="m-req-pill">Required</span>
                </div>
                <span className="m-field-help">Used throughout the gift</span>
                <input
                  type="text"
                  className="m-pill-input"
                  placeholder="e.g. Aditi"
                  value={toName}
                  onChange={(e) => setToName(e.target.value)}
                />
              </div>

              <div className="m-field-blk">
                <div className="m-field-top">
                  <label>YOUR NAME</label>
                  <span className="m-req-pill">Required</span>
                </div>
                <span className="m-field-help">Signs the note and card</span>
                <input
                  type="text"
                  className="m-pill-input"
                  placeholder="e.g. Rohan"
                  value={fromName}
                  onChange={(e) => setFromName(e.target.value)}
                />
              </div>

              <div className="m-field-blk">
                <div className="m-field-top">
                  <label>THEIR PHOTO</label>
                  <span className="m-req-pill">Optional</span>
                </div>
                <span className="m-field-help">Shown throughout the gift</span>

                <input ref={fileRef} type="file" accept="image/jpeg,image/png,image/webp" hidden onChange={handlePhotoChange} />

                {preparingPhoto ? (
                  <div className="m-upload-square">
                    <span role="status">Preparing photo…</span>
                  </div>
                ) : photoDataUrl ? (
                  <div>
                    <img src={photoDataUrl} alt="Uploaded" className="m-uploaded-preview-img" />
                    <div style={{ display: 'flex', gap: 8, marginTop: 10, flexWrap: 'wrap' }}>
                      <button type="button" className="m-outline-pill" style={{ height: 34, padding: '0 12px', fontSize: 12 }} onClick={() => fileRef.current?.click()}>
                        <Pencil size={13} style={{ marginRight: 5 }} /> Change
                      </button>
                      <button type="button" className="m-outline-pill" style={{ height: 34, padding: '0 12px', fontSize: 12 }} onClick={() => setPreviewLightbox(true)}>
                        <Eye size={13} style={{ marginRight: 5 }} /> Preview
                      </button>
                      <button type="button" className="m-outline-pill" style={{ height: 34, padding: '0 12px', fontSize: 12, color: '#DC2626' }} onClick={() => { setPhotoDataUrl(undefined); setPhotoPalette(undefined); }}>
                        <Trash2 size={13} style={{ marginRight: 5 }} /> Remove
                      </button>
                    </div>
                  </div>
                ) : (
                  <button type="button" className="m-upload-square" onClick={() => fileRef.current?.click()}>
                    <ImagePlus size={22} color="#9E858E" />
                    <span>Upload</span>
                  </button>
                )}
              </div>

              <div className="m-field-blk">
                <div className="m-field-top">
                  <label>PERSONAL NOTE</label>
                </div>
                <textarea
                  rows={3}
                  className="m-auth-input"
                  style={{ height: 'auto', padding: 12, borderRadius: 16 }}
                  placeholder={tpl.presets[lang][0]}
                  value={message}
                  onChange={(e) => setMessage(e.target.value)}
                />
                <div style={{ display: 'flex', gap: 6, marginTop: 8, flexWrap: 'wrap' }}>
                  <button type="button" className="m-outline-pill" style={{ height: 28, padding: '0 10px', fontSize: 11 }} onClick={() => setLang(lang === 'hinglish' ? 'english' : 'hinglish')}>
                    Mode: {lang === 'hinglish' ? 'Hinglish' : 'English'}
                  </button>
                  <button type="button" className="m-outline-pill" style={{ height: 28, padding: '0 10px', fontSize: 11 }} onClick={() => setPersona(persona === 'b' ? 'g' : 'b')}>
                    Sender: {persona === 'b' ? 'Boy 👦' : 'Girl 👧'}
                  </button>
                </div>
              </div>

              <div className="m-field-blk" style={{ marginBottom: 0 }}>
                <div className="m-field-top">
                  <label>SECRET PIN LOCK</label>
                </div>
                <input
                  type="text"
                  className="m-pill-input"
                  placeholder="Optional 4-digit PIN (e.g. 1402)"
                  value={passcode}
                  onChange={(e) => setPasscode(e.target.value)}
                />
              </div>
            </div>
          </>
        )}

        {/* STEP 2: DRAFT PREVIEW IN IPHONE BEZEL */}
        {step === 2 && (
          <div style={{ textAlign: 'center' }}>
            <div className="m-draft-pill">
              🎁 Free preview · Publish to get your link
            </div>
            <DevicePreview>
              {!draftIframeLoaded && (
                <div className="m-skeleton" style={{ position: 'absolute', inset: 0, borderRadius: 0 }} />
              )}
              <iframe
                ref={frame => { if (frame) Object.assign(frame, { giftPreview: buildPayload() }); }}
                src={`/${product.templateKey}/#preview`}
                title="Draft Gift Preview"
                onLoad={() => setDraftIframeLoaded(true)}
                style={{ width: '100%', height: '100%', border: 'none' }}
              />
            </DevicePreview>
          </div>
        )}

        {/* STEP 3: YOUR GIFT IS LIVE! */}
        {step === 3 && publishedUrl && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
            <div style={{ textAlign: 'center' }}>
              <div style={{ fontSize: 32 }}>🎈 🎉 🎈</div>
              <h1 className="m-editorial-h1" style={{ fontSize: 30, margin: '6px 0 4px' }}>
                Your gift is live!
              </h1>
              <p style={{ margin: 0, fontSize: 13.5, color: 'var(--m-mute)' }}>
                Share it with {toName || 'someone special'}
              </p>
            </div>

            <div className="m-gift-card-box">
              <div style={{ background: '#FAF7F5', border: '1px solid var(--m-line)', borderRadius: 14, padding: '12px 14px', fontSize: 13, wordBreak: 'break-all', marginBottom: 12 }}>
                {publishedUrl}
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
                <button
                  type="button"
                  className="m-crimson-btn"
                  onClick={async () => {
                    if (!navigator.clipboard?.writeText) return;
                    try {
                      await navigator.clipboard.writeText(publishedUrl);
                      stage('link_copied');
                      setCopied(true);
                      window.setTimeout(() => setCopied(false), 1800);
                    } catch {
                      setCopied(false);
                    }
                  }}
                >
                  {copied ? <Check size={15} style={{ marginRight: 6 }} /> : <Copy size={15} style={{ marginRight: 6 }} />}
                  {copied ? 'Copied!' : 'Copy link'}
                </button>
                <a href={publishedUrl} target="_blank" rel="noopener noreferrer" className="m-outline-pill">
                  <ExternalLink size={15} style={{ marginRight: 6 }} /> Open
                </a>
              </div>
            </div>

            {/* QR Code Card */}
            <div className="m-gift-card-box" style={{ textAlign: 'center' }}>
              <div style={{ fontSize: 11, fontWeight: 700, letterSpacing: '0.1em', color: 'var(--m-soft)', marginBottom: 10 }}>
                QR CODE
              </div>
              <div style={{ display: 'inline-block', padding: 12, background: '#fff', borderRadius: 14, border: '1px solid var(--m-line)' }}>
                <QRCodeSVG value={publishedUrl} size={150} />
              </div>
            </div>

            {/* Send Via Email */}
            <div className="m-gift-card-box">
              <div style={{ fontSize: 11, fontWeight: 700, letterSpacing: '0.1em', color: 'var(--m-soft)', marginBottom: 4 }}>
                SEND VIA EMAIL
              </div>
              <p style={{ fontSize: 12.5, color: 'var(--m-mute)', margin: '0 0 10px' }}>
                Send the link straight to their inbox — no app needed.
              </p>
              <form onSubmit={handleSendEmail} className="m-step3-email-form">
                <input
                  type="email"
                  required
                  className="m-auth-input"
                  placeholder="recipient@email.com"
                  value={recipientEmail}
                  onChange={(e) => setRecipientEmail(e.target.value)}
                />
                <button type="submit" className="m-crimson-btn" disabled={sendingEmail} style={{ flex: 'none', padding: '0 18px' }}>
                  {sendingEmail ? 'Sending…' : 'Send'}
                </button>
              </form>
              {emailStatus && (
                <p
                  role={emailStatus.ok ? 'status' : 'alert'}
                  style={{ fontSize: 12, color: emailStatus.ok ? '#15803D' : '#B91C1C', margin: '8px 0 0' }}
                >
                  {emailStatus.text}
                </p>
              )}
            </div>

            {/* Where did you hear about us? */}
            <div className="m-gift-card-box">
              <strong style={{ display: 'block', fontSize: 14, marginBottom: 10 }}>
                Quick one: where did you hear about us?
              </strong>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                {HEARD_FROM.map((src) => (
                  <button
                    key={src}
                    type="button"
                    className={`m-capsule ${heardSource === src ? 'active' : ''}`}
                    aria-pressed={heardSource === src}
                    style={{ fontSize: 12, padding: '6px 12px' }}
                    onClick={() => {
                      setHeardSource(src);
                      apiRequest('/api/account.php?action=feedback', {
                        method: 'POST',
                        auth: true,
                        body: { email: user?.email, heard_from: src },
                      }).catch(() => {});
                    }}
                  >
                    {src}
                  </button>
                ))}
              </div>
            </div>

            {/* Support / Coffee Card */}
            <div className="m-gift-card-box m-coffee-card" style={{ background: 'linear-gradient(135deg, #FFF9F7, #FFF0F3)' }}>
              <div>
                <strong style={{ fontSize: 16 }}>Buy the developer a coffee? ☕</strong>
                <p style={{ fontSize: 12, color: 'var(--m-mute)', margin: '4px 0 0' }}>
                  Your support helps us keep crafting new interactive worlds.
                </p>
              </div>
              <Link to="/pricing" className="m-signin-pill" style={{ display: 'inline-flex', alignItems: 'center', textDecoration: 'none', flexShrink: 0 }}>
                Support us
              </Link>
            </div>
          </div>
        )}
      </main>

      {/* Sticky Bottom Action Bar (Steps 1 & 2) with inline non-overlapping errors */}
      {step === 1 && (
        <div className="m-create-bottom-bar">
          {(uploadError || stepError) && (
            <div role="alert" className="m-create-error-inline">
              {uploadError || stepError}
            </div>
          )}
          <div className="m-create-bar-actions">
            <button
              type="button"
              className="m-crimson-btn"
              style={{ width: '100%', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: 6 }}
              disabled={preparingPhoto}
              onClick={() => {
                if (!toName.trim()) {
                  setStepError('Please enter their name before previewing.');
                  return;
                }
                setStepError(null);
                setDraftIframeLoaded(false);
                setStep(2);
              }}
            >
              {preparingPhoto ? (
                <>
                  <span className="m-btn-spinner" aria-hidden="true" />
                  <span>Preparing photo…</span>
                </>
              ) : (
                <>
                  <span>Preview free</span>
                  <ArrowRight size={15} />
                </>
              )}
            </button>
          </div>
        </div>
      )}

      {step === 2 && (
        <div className="m-create-bottom-bar">
          {publishError && (
            <div role="alert" className="m-create-error-inline">
              {publishError}
            </div>
          )}
          <div className="m-create-bar-actions" style={{ justifyContent: 'space-between' }}>
            <button type="button" className="m-outline-pill" style={{ flexShrink: 0 }} onClick={() => setStep(1)}>
              ← Edit
            </button>
            <button
              type="button"
              className="m-crimson-btn"
              style={{ flex: 1, display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: 6, padding: '0 18px' }}
              onClick={handleSharePublish}
              disabled={publishing}
            >
              {publishing ? (
                <>
                  <span className="m-btn-spinner" aria-hidden="true" />
                  <span>Publishing…</span>
                </>
              ) : hasPublishEntitlement ? (
                <>
                  <span>Share this</span>
                  <ArrowRight size={15} />
                </>
              ) : (
                <>
                  <span>Unlock &amp; Share (₹{product.price})</span>
                  <ArrowRight size={15} />
                </>
              )}
            </button>
          </div>
        </div>
      )}

      {/* Photo Lightbox Modal */}
      {previewLightbox && photoDataUrl && (
        <div className="m-auth-backdrop" onClick={() => setPreviewLightbox(false)}>
          <div className="m-auth-card" style={{ maxWidth: 360, padding: 16, textAlign: 'center' }} onClick={(e) => e.stopPropagation()}>
            <img src={photoDataUrl} alt="Full preview" style={{ width: '100%', borderRadius: 14 }} />
            <button type="button" className="m-outline-pill" style={{ marginTop: 12, width: '100%' }} onClick={() => setPreviewLightbox(false)}>
              Close
            </button>
          </div>
        </div>
      )}

      {/* Feedback Bottom Sheet on Step 3 */}
      {feedbackOpen && (
        <div className="m-auth-backdrop" style={{ alignItems: 'flex-end', padding: 0 }} onClick={() => setFeedbackOpen(false)}>
          <div className="m-feedback-sheet" onClick={(e) => e.stopPropagation()}>
            <button type="button" className="m-auth-close" aria-label="Close" onClick={() => setFeedbackOpen(false)}>
              <X size={16} />
            </button>
            <div style={{ width: 38, height: 4, borderRadius: 9999, background: '#E5E7EB', margin: '0 auto 14px' }} />
            <h3 style={{ margin: '0 0 4px', fontSize: 18 }}>How was creating your gift?</h3>
            <p style={{ margin: '0 0 18px', fontSize: 13, color: 'var(--m-mute)' }}>
              Your feedback helps us improve SmoochPage
            </p>
            <div style={{ display: 'flex', justifyContent: 'center', gap: 14, marginBottom: 16 }}>
              {['😞', '🙁', '😐', '🙂', '😍'].map((em, idx) => (
                <button
                  key={idx}
                  type="button"
                  onClick={() => setFeedbackScore(idx + 1)}
                  style={{
                    fontSize: 28,
                    background: feedbackScore === idx + 1 ? '#FFF0F3' : 'transparent',
                    border: feedbackScore === idx + 1 ? '2px solid #C8385A' : '2px solid transparent',
                    borderRadius: '50%',
                    width: 46,
                    height: 46,
                    cursor: 'pointer',
                  }}
                >
                  {em}
                </button>
              ))}
            </div>
            {feedbackDone ? (
              <div style={{ color: '#15803D', fontWeight: 600, fontSize: 13.5, marginBottom: 8 }}>
                Thank you for your feedback! 💖
              </div>
            ) : (
              <button
                type="button"
                className="m-crimson-btn"
                style={{ width: '100%', opacity: feedbackScore ? 1 : 0.45 }}
                disabled={!feedbackScore}
                onClick={() => {
                  setFeedbackDone(true);
                  apiRequest('/api/account.php?action=feedback', {
                    method: 'POST',
                    auth: true,
                    body: { email: user?.email, score: feedbackScore },
                  }).catch(() => {});
                  window.setTimeout(() => setFeedbackOpen(false), 750);
                }}
              >
                Submit feedback
              </button>
            )}
            <button
              type="button"
              style={{ background: 'none', border: 'none', color: 'var(--m-mute)', fontSize: 12.5, marginTop: 10, cursor: 'pointer' }}
              onClick={() => setFeedbackOpen(false)}
            >
              Not now
            </button>
          </div>
        </div>
      )}

      <MohitAuthModal open={loginOpen} onClose={() => setLoginOpen(false)} />
      <ProUpgradeModal
        open={checkoutOpen}
        templateSlug={product.slug}
        templateTitle={product.title}
        templatePriceInr={product.price}
        onClose={() => setCheckoutOpen(false)}
        onUnlocked={() => {
          void refreshUserEntitlements();
        }}
        onContinue={() => {
          setPaidUnlocked(true);
          setCheckoutOpen(false);
          void finalizePublish(true);
        }}
      />
    </div>
  );
};
