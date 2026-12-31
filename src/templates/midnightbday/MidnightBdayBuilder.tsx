import { DevicePreview } from '../../components/DevicePreview';
import React, { useEffect, useState } from 'react';
import { Link, useLocation, useSearchParams } from 'react-router-dom';
import { QRCodeSVG } from 'qrcode.react';
import {
  ArrowLeft,
  ArrowRight,
  Check,
  CheckCircle2,
  Copy,
  Lock,
  Mail,
  Phone,
  RotateCcw,
  ShieldCheck,
  Sparkles,
  Tag,
} from 'lucide-react';
import { apiRequest, getFreshIdToken } from '../../lib/api';
import { useAuth } from '../../lib/auth';
import { templatePath } from '../../routes';
import type { CardPayload } from '../../types/card';
import { compressImageToDataUrl, generateShortId, saveCardAndBuildShareUrl } from '../../utils/codec';
import {
  canPublishTemplate,
  loadRazorpayScript,
  refreshUserEntitlements,
  useEntitlements,
} from '../../utils/payment';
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

declare global {
  interface Window {
    Razorpay?: new (options: Record<string, unknown>) => { open: () => void };
  }
}

const WIZARD_STEPS = [
  { id: 1, title: 'Who is this for?', subtitle: 'Names, age & the midnight reveal line' },
  { id: 2, title: 'Mood & Soundtrack', subtitle: 'Pick the sky vibe and background music' },
  { id: 3, title: 'Balloon Wishes', subtitle: 'Write wishes they will pop to reveal' },
  { id: 4, title: 'Your Birthday Letter', subtitle: 'A heartfelt note for when the clock hits 12' },
  { id: 5, title: 'Memories, Wheel & PIN', subtitle: 'Polaroids, prizes & optional lock PIN' },
];

export const MidnightBdayBuilder: React.FC<TemplateBuilderProps> = ({
  manifest,
  productSlug,
  priceInr,
}) => {
  const { user } = useAuth();
  const location = useLocation();
  const [searchParams] = useSearchParams();
  const entitlements = useEntitlements();
  const [draft, setDraft, clearDraft] = useTemplateDraft<MidnightBdayData>(manifest.id, MIDNIGHTBDAY_DEFAULT_DATA);
  const draftStatus = useTemplateDraftStatus(manifest.id);

  const editCardId = searchParams.get('edit');
  const [editPending, setEditPending] = useState(searchParams.has('edit'));

  // Two-phase flow: focused multi-step wizard FIRST, then full generated preview + checkout
  const [viewMode, setViewMode] = useState<'wizard' | 'preview'>(editCardId ? 'preview' : 'wizard');
  const [wizardStep, setWizardStep] = useState<number>(1);
  const [previewDevice, setPreviewDevice] = useState<'phone' | 'desktop'>('phone');
  const [previewKey, setPreviewKey] = useState(0);
  const [stepError, setStepError] = useState<string | null>(null);
  const [uploadingIdx, setUploadingIdx] = useState<number | null>(null);
  const [uploadedMemIndices, setUploadedMemIndices] = useState<number[]>([]);

  // Guest-first checkout state (mandatory email + mobile number)
  const [buyerEmail, setBuyerEmail] = useState('');
  const [buyerPhone, setBuyerPhone] = useState('');
  const [couponInput, setCouponInput] = useState('');
  const [appliedCoupon, setAppliedCoupon] = useState<{ code: string; type: 'percent' | 'flat'; value: number } | null>(null);
  const [couponMsg, setCouponMsg] = useState<{ text: string; ok: boolean } | null>(null);
  const [couponBusy, setCouponBusy] = useState(false);
  const [checkoutBusy, setCheckoutBusy] = useState(false);
  const [checkoutError, setCheckoutError] = useState<string | null>(null);
  const [paidClaim, setPaidClaim] = useState<{
    order_id: string;
    email: string;
    email_sent: boolean;
    claim_url: string;
  } | null>(null);

  // Authenticated publish state (for users who already own or claimed the template)
  const [publishing, setPublishing] = useState(false);
  const publishingRef = React.useRef(false);
  const [publishError, setPublishError] = useState<string | null>(null);
  const [publishedUrl, setPublishedUrl] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  const checkoutRef = React.useRef<HTMLDivElement | null>(null);
  const hydratedClaimRef = React.useRef(false);

  useEffect(() => {
    if (user?.email && !buyerEmail) {
      setBuyerEmail(user.email);
    }
    if (user?.phone && !buyerPhone) {
      setBuyerPhone(user.phone.replace(/\D+/g, '').slice(-10));
    }
  }, [user, buyerEmail, buyerPhone]);

  // Hydrate claimed draft payload when arriving from /claim?token=...
  useEffect(() => {
    if (hydratedClaimRef.current) return;
    const statePayload = (location.state as { claimedPayload?: Record<string, unknown> } | null)?.claimedPayload;
    if (statePayload && typeof statePayload === 'object') {
      hydratedClaimRef.current = true;
      setDraft((prev) => ({
        ...prev,
        ...(statePayload as Partial<MidnightBdayData>),
      }));
      setViewMode('preview');
    }
  }, [location.state, setDraft]);

  useEffect(() => {
    void loadRazorpayScript();
  }, []);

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

  const finalPrice = appliedCoupon
    ? appliedCoupon.type === 'percent'
      ? Math.max(1, Math.round(priceInr * (1 - appliedCoupon.value / 100)))
      : Math.max(1, priceInr - appliedCoupon.value)
    : priceInr;

  const validateCurrentWizardStep = (step: number): string | null => {
    if (step === 1) return validateMidnightBdayStep(1, draft);
    if (step === 3) {
      if (draft.wishes.filter((w) => w.trim()).length < 3) {
        return 'Please add at least 3 balloon wishes.';
      }
    }
    if (step === 4) {
      if (draft.letterBody.trim().length < 5) {
        return 'Please write a short birthday letter (at least 5 characters).';
      }
    }
    if (step === 5) return validateMidnightBdayStep(3, draft);
    return null;
  };

  const handleNextStep = () => {
    const err = validateCurrentWizardStep(wizardStep);
    if (err) {
      setStepError(err);
      return;
    }
    setStepError(null);
    if (wizardStep < WIZARD_STEPS.length) {
      setWizardStep((s) => s + 1);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } else {
      // Submit -> Generate Preview!
      for (const s of [1, 2, 3]) {
        const allErr = validateMidnightBdayStep(s, draft);
        if (allErr) {
          setStepError(allErr);
          return;
        }
      }
      setPreviewKey((k) => k + 1);
      setViewMode('preview');
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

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
        // High-resolution fallback (4x sharper than the default 220px thumbnail)
        url = await compressImageToDataUrl(file, 960, 0.86);
        if (url.length > 420_000) {
          url = await compressImageToDataUrl(file, 760, 0.78);
        }
        if (url.length > 440_000) {
          url = await compressImageToDataUrl(file, 640, 0.72);
        }
      }
      setDraft((prev) => {
        const next = [...prev.memories];
        next[idx] = { ...next[idx], photoUrl: url };
        return { ...prev, memories: next };
      });
      setUploadedMemIndices((prev) => (prev.includes(idx) ? prev : [...prev, idx]));
    } catch {
      setStepError('Could not process photo. Try a JPG/PNG/WebP under 5 MB.');
    } finally {
      setUploadingIdx(null);
    }
  };

  const handleApplyCoupon = async () => {
    if (checkoutBusy || couponBusy) return;
    const code = couponInput.toUpperCase().replace(/[^A-Z0-9_-]/g, '').slice(0, 32);
    if (!code) {
      setCouponMsg({ text: 'Enter a promo code first.', ok: false });
      return;
    }
    setCouponBusy(true);
    setCouponMsg(null);
    try {
      const res = await fetch('/api/admin.php?action=validate_coupon', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ code, amount_inr: priceInr }),
      });
      const data = await res.json().catch(() => null);
      if (res.ok && data?.valid && data?.coupon) {
        setAppliedCoupon(data.coupon);
        setCouponMsg({ text: `${data.coupon.code} applied!`, ok: true });
      } else {
        setAppliedCoupon(null);
        setCouponMsg({ text: data?.error || 'Invalid or inactive coupon code.', ok: false });
      }
    } catch {
      setAppliedCoupon(null);
      setCouponMsg({ text: 'Could not validate coupon.', ok: false });
    } finally {
      setCouponBusy(false);
    }
  };

  const handleGuestBuyNow = async () => {
    if (checkoutBusy) return;
    setCheckoutError(null);

    const email = buyerEmail.trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      setCheckoutError('Please enter a valid email ID — we will send your gift access link there.');
      return;
    }
    const cleanPhone = buyerPhone.replace(/\D+/g, '').slice(-10);
    if (cleanPhone.length !== 10) {
      setCheckoutError('Please enter a valid 10-digit mobile number.');
      return;
    }

    setCheckoutBusy(true);
    try {
      const scriptOk = await loadRazorpayScript();
      if (!scriptOk || !window.Razorpay) {
        setCheckoutError('Could not load Razorpay checkout. Please check your connection and try again.');
        setCheckoutBusy(false);
        return;
      }

      const ctrl = typeof AbortController !== 'undefined' ? new AbortController() : null;
      const tId = ctrl ? window.setTimeout(() => ctrl.abort(), 45000) : null;
      let orderRes: Response;
      try {
        orderRes = await fetch('/api/guest-template-checkout.php?action=create_order', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            email,
            phone: cleanPhone,
            template_slug: productSlug,
            coupon: appliedCoupon?.code || '',
            payload: draft,
          }),
          ...(ctrl ? { signal: ctrl.signal } : {}),
        });
      } finally {
        if (tId !== null) window.clearTimeout(tId);
      }
      const order = (await orderRes.json().catch(() => null)) as {
        claim_id?: string;
        order_id?: string;
        amount?: number;
        currency?: string;
        key_id?: string;
        label?: string;
        error?: string;
      } | null;

      if (!orderRes.ok || !order?.order_id || !order?.key_id || !order?.claim_id) {
        setCheckoutError(order?.error || 'Could not start checkout. Please try again.');
        setCheckoutBusy(false);
        return;
      }

      const claimId = order.claim_id;
      const rzp = new window.Razorpay({
        key: order.key_id,
        amount: order.amount,
        currency: order.currency || 'INR',
        name: 'SmoochPage',
        description: order.label || 'Midnight Birthday Bash',
        order_id: order.order_id,
        prefill: {
          email,
          contact: cleanPhone,
          name: draft.senderName.trim() || undefined,
        },
        readonly: {
          email: true,
          contact: true,
        },
        config: {
          display: {
            blocks: {
              upi: {
                name: 'Pay via UPI / QR',
                instruments: [{ method: 'upi' }],
              },
            },
            sequence: ['block.upi'],
            preferences: {
              show_default_blocks: true,
            },
          },
        },
        theme: { color: '#C8385A' },
        handler: async (response: {
          razorpay_order_id: string;
          razorpay_payment_id: string;
          razorpay_signature: string;
        }) => {
          const confirmPayment = async () => {
            const vCtrl = typeof AbortController !== 'undefined' ? new AbortController() : null;
            const vTimer = vCtrl ? window.setTimeout(() => vCtrl.abort(), 35000) : null;
            try {
              return await fetch('/api/guest-template-checkout.php?action=verify_payment', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                  claim_id: claimId,
                  razorpay_order_id: response.razorpay_order_id,
                  razorpay_payment_id: response.razorpay_payment_id,
                  razorpay_signature: response.razorpay_signature,
                }),
                ...(vCtrl ? { signal: vCtrl.signal } : {}),
              });
            } finally {
              if (vTimer !== null) window.clearTimeout(vTimer);
            }
          };
          try {
            // Asking again with the same receipt never charges twice.
            let vRes: Response | null = null;
            for (const delay of [0, 1400, 3200]) {
              if (delay) await new Promise((resolve) => window.setTimeout(resolve, delay));
              vRes = await confirmPayment().catch(() => null);
              if (vRes && vRes.status < 500) break;
            }
            if (!vRes) throw new Error('offline');
            const vData = (await vRes.json().catch(() => null)) as {
              verified?: boolean;
              order_id?: string;
              email?: string;
              email_sent?: boolean;
              claim_url?: string;
              error?: string;
            } | null;

            if (!vRes.ok || !vData?.verified) {
              setCheckoutError(
                vData?.error || 'Payment verification failed. Please do not pay again if an amount was debited.'
              );
              return;
            }
            setPaidClaim({
              order_id: vData.order_id || order.order_id || '',
              email: vData.email || email,
              email_sent: Boolean(vData.email_sent),
              claim_url: vData.claim_url || '',
            });
            clearDraft();
          } catch {
            setCheckoutError(`Your connection dropped while we confirmed your payment. Please don’t pay again. If it went through, we’ll email your gift link to ${email}. Order ${response.razorpay_order_id}`);
          } finally {
            setCheckoutBusy(false);
          }
        },
        modal: {
          ondismiss: () => {
            setCheckoutBusy(false);
          },
        },
      });
      rzp.open();
    } catch {
      setCheckoutError('Could not connect to payment server. Please try again.');
      setCheckoutBusy(false);
    }
  };

  const finalizePublish = async () => {
    if (publishingRef.current) return;
    setPublishError(null);
    for (const s of [1, 2, 3]) {
      const err = validateMidnightBdayStep(s, draft);
      if (err) {
        setStepError(err);
        setViewMode('wizard');
        return;
      }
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
        setPublishError(res.error || 'Could not publish Midnight Birthday Bash.');
        return;
      }
      if (!res.url) {
        setPublishError('Could not publish Midnight Birthday Bash.');
        return;
      }
      setPublishedUrl(res.url);
      if (!editCardId) clearDraft();
      void refreshUserEntitlements();
    } finally {
      publishingRef.current = false;
      setPublishing(false);
    }
  };

  const activeMeta = WIZARD_STEPS[wizardStep - 1];
  const progressPct = Math.round((wizardStep / WIZARD_STEPS.length) * 100);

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
        {viewMode === 'preview' ? (
          <button
            type="button"
            onClick={() => setViewMode('wizard')}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: 6,
              color: '#1D223B',
              background: 'transparent',
              border: 'none',
              fontWeight: 700,
              fontSize: 13.5,
              cursor: 'pointer',
            }}
          >
            <ArrowLeft size={16} /> Edit Answers
          </button>
        ) : (
          <Link
            to={templatePath(productSlug)}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: 6,
              color: '#1D223B',
              textDecoration: 'none',
              fontWeight: 700,
              fontSize: 13.5,
            }}
          >
            <ArrowLeft size={16} /> Back
          </Link>
        )}

        <div style={{ display: 'grid', justifyItems: 'center', gap: 2 }}>
          <div style={{ fontWeight: 800, fontSize: 15 }}>Midnight Birthday Bash</div>
          {draftStatus.message && (
            <span
              role="status"
              data-testid="draft-save-status"
              style={{
                fontSize: 11,
                fontWeight: 600,
                color: draftStatus.state === 'saved' ? '#15803D' : '#64748B',
              }}
            >
              {draftStatus.message}
            </span>
          )}
        </div>

        {viewMode === 'preview' ? (
          canPublish ? (
            <button
              type="button"
              onClick={() => void finalizePublish()}
              disabled={publishing || editPending}
              style={{
                background: '#C8385A',
                color: '#fff',
                border: 'none',
                borderRadius: 999,
                padding: '9px 18px',
                fontWeight: 700,
                fontSize: 13.5,
                cursor: 'pointer',
              }}
            >
              {publishing ? 'Publishing…' : 'Publish Gift'}
            </button>
          ) : (
            <button
              type="button"
              onClick={() => checkoutRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' })}
              style={{
                background: '#C8385A',
                color: '#fff',
                border: 'none',
                borderRadius: 999,
                padding: '9px 18px',
                fontWeight: 700,
                fontSize: 13.5,
                cursor: 'pointer',
              }}
            >
              Buy Now · ₹{finalPrice}
            </button>
          )
        ) : (
          <span style={{ fontSize: 12.5, fontWeight: 700, color: '#C8385A' }}>
            Step {wizardStep}/{WIZARD_STEPS.length}
          </span>
        )}
      </header>

      {/* ==================== PHASE 1: FOCUSED MULTI-STEP WIZARD ==================== */}
      {viewMode === 'wizard' && (
        <div style={{ maxWidth: 660, margin: '0 auto', padding: '24px 16px 64px' }}>
          <style>{`
            @keyframes mbdStepPop {
              from { opacity: 0; transform: translateY(10px) scale(0.99); }
              to { opacity: 1; transform: translateY(0) scale(1); }
            }
          `}</style>
          {/* Clickable Step Dots & Progress Bar */}
          <div style={{ marginBottom: 22 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12, gap: 6 }}>
              {WIZARD_STEPS.map((st) => {
                const isDone = st.id < wizardStep;
                const isActive = st.id === wizardStep;
                return (
                  <button
                    key={st.id}
                    type="button"
                    onClick={() => {
                      if (st.id <= wizardStep) {
                        setStepError(null);
                        setWizardStep(st.id);
                      }
                    }}
                    style={{
                      flex: 1,
                      display: 'flex',
                      flexDirection: 'column',
                      alignItems: 'center',
                      gap: 5,
                      background: 'transparent',
                      border: 'none',
                      padding: 0,
                      cursor: st.id <= wizardStep ? 'pointer' : 'default',
                    }}
                  >
                    <div
                      style={{
                        width: 30,
                        height: 30,
                        borderRadius: '50%',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        fontSize: 12.5,
                        fontWeight: 800,
                        background: isDone ? '#059669' : isActive ? 'linear-gradient(135deg,#C8385A,#F43F5E)' : '#EFE4E9',
                        color: isDone || isActive ? '#fff' : '#8A727D',
                        boxShadow: isActive ? '0 0 0 4px rgba(200,56,90,0.16)' : 'none',
                        transition: 'all 0.25s ease',
                      }}
                    >
                      {isDone ? <Check size={14} /> : st.id}
                    </div>
                  </button>
                );
              })}
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 7 }}>
              <span style={{ fontSize: 11.5, fontWeight: 800, textTransform: 'uppercase', letterSpacing: '0.07em', color: '#C8385A' }}>
                Step {wizardStep} of {WIZARD_STEPS.length}
              </span>
              <span style={{ fontSize: 12, fontWeight: 700, color: '#64748B' }}>{progressPct}% Complete</span>
            </div>
            <div style={{ width: '100%', height: 7, background: '#EDE1E6', borderRadius: 999, overflow: 'hidden' }}>
              <div
                style={{
                  width: `${progressPct}%`,
                  height: '100%',
                  background: 'linear-gradient(90deg, #C8385A, #F43F5E, #FB7185)',
                  borderRadius: 999,
                  transition: 'width 0.35s ease',
                }}
              />
            </div>
          </div>

          <div
            key={wizardStep}
            style={{
              background: '#fff',
              borderRadius: 24,
              border: '1px solid #F0DCE3',
              boxShadow: '0 20px 54px rgba(200,56,90,0.08)',
              padding: '28px 22px',
              display: 'grid',
              gap: 18,
              animation: 'mbdStepPop 0.28s ease-out',
            }}
          >
            <div>
              <h1 style={{ fontSize: 23, fontWeight: 800, margin: '0 0 4px', color: '#1D223B' }}>{activeMeta.title}</h1>
              <p style={{ fontSize: 13.5, color: '#64748B', margin: 0 }}>{activeMeta.subtitle}</p>
            </div>

            {stepError && (
              <div style={{ background: '#FFF1F2', color: '#BE123C', padding: '10px 14px', borderRadius: 12, fontSize: 13.5, fontWeight: 600 }}>
                {stepError}
              </div>
            )}

            {/* STEP 1 */}
            {wizardStep === 1 && (
              <div style={{ display: 'grid', gap: 14 }}>
                <div
                  style={{
                    background: 'linear-gradient(135deg, #1E164B 0%, #3E1C47 100%)',
                    color: '#fff',
                    borderRadius: 16,
                    padding: '14px 16px',
                    display: 'flex',
                    alignItems: 'center',
                    gap: 12,
                  }}
                >
                  <Sparkles size={20} color="#FDE68A" style={{ flexShrink: 0 }} />
                  <div style={{ fontSize: 13.5, lineHeight: 1.45 }}>
                    Creating a midnight surprise for{' '}
                    <strong style={{ color: '#FDE68A' }}>{draft.recipientName.trim() || 'your person'}</strong>
                    {draft.age.trim() ? ` turning ${draft.age.trim()}` : ''} — from{' '}
                    <strong style={{ color: '#FBCFE8' }}>{draft.senderName.trim() || 'you'}</strong>.
                  </div>
                </div>
                <label style={{ display: 'grid', gap: 6, fontSize: 13, fontWeight: 700 }}>
                  Recipient&apos;s Name
                  <input
                    type="text"
                    value={draft.recipientName}
                    maxLength={40}
                    placeholder="e.g. Riya"
                    onChange={(e) => setDraft((p) => ({ ...p, recipientName: e.target.value }))}
                    style={{ padding: '12px 14px', borderRadius: 12, border: '1px solid #CBD5E1', fontSize: 16 }}
                  />
                </label>
                <label style={{ display: 'grid', gap: 6, fontSize: 13, fontWeight: 700 }}>
                  Your Name
                  <input
                    type="text"
                    value={draft.senderName}
                    maxLength={40}
                    placeholder="e.g. Aarav"
                    onChange={(e) => setDraft((p) => ({ ...p, senderName: e.target.value }))}
                    style={{ padding: '12px 14px', borderRadius: 12, border: '1px solid #CBD5E1', fontSize: 16 }}
                  />
                </label>
                <label style={{ display: 'grid', gap: 6, fontSize: 13, fontWeight: 700 }}>
                  Age They&apos;re Turning
                  <input
                    type="text"
                    value={draft.age}
                    maxLength={6}
                    placeholder="e.g. 22"
                    onChange={(e) => setDraft((p) => ({ ...p, age: e.target.value }))}
                    style={{ padding: '12px 14px', borderRadius: 12, border: '1px solid #CBD5E1', fontSize: 16 }}
                  />
                </label>
                <label style={{ display: 'grid', gap: 6, fontSize: 13, fontWeight: 700 }}>
                  Opening Midnight Reveal Line
                  <input
                    type="text"
                    value={draft.alarmSubtitle}
                    maxLength={120}
                    placeholder="A little magic for your midnight."
                    onChange={(e) => setDraft((p) => ({ ...p, alarmSubtitle: e.target.value }))}
                    style={{ padding: '12px 14px', borderRadius: 12, border: '1px solid #CBD5E1', fontSize: 16 }}
                  />
                </label>
              </div>
            )}

            {/* STEP 2 */}
            {wizardStep === 2 && (
              <div style={{ display: 'grid', gap: 18 }}>
                <div style={{ display: 'grid', gap: 10 }}>
                  <div style={{ fontSize: 13, fontWeight: 700 }}>Choose the Midnight Sky Theme</div>
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
                    {(Object.keys(MIDNIGHTBDAY_THEMES) as MidnightBdayTheme[]).map((k) => {
                      const t = MIDNIGHTBDAY_THEMES[k];
                      const selected = draft.theme === k;
                      return (
                        <button
                          key={k}
                          type="button"
                          onClick={() => setDraft((p) => ({ ...p, theme: k }))}
                          style={{
                            padding: '16px 14px',
                            borderRadius: 14,
                            border: selected ? '3px solid #C8385A' : '1px solid #CBD5E1',
                            background: t.bg,
                            color: t.isDark ? '#fff' : '#1E1B4B',
                            fontSize: 14,
                            fontWeight: 700,
                            cursor: 'pointer',
                            textAlign: 'left',
                          }}
                        >
                          {selected ? '✓ ' : ''}
                          {t.label}
                        </button>
                      );
                    })}
                  </div>
                </div>
                <label style={{ display: 'grid', gap: 6, fontSize: 13, fontWeight: 700 }}>
                  Background Soundtrack
                  <select
                    value={draft.musicTrack}
                    onChange={(e) =>
                      setDraft((p) => ({ ...p, musicTrack: e.target.value as MidnightBdayData['musicTrack'] }))
                    }
                    style={{ padding: '12px 14px', borderRadius: 12, border: '1px solid #CBD5E1', fontSize: 16, background: '#fff' }}
                  >
                    <option value="blue">blue — yung kai</option>
                    <option value="midnight-chime">Midnight chime</option>
                    <option value="party-sparkle">Party sparkle</option>
                    <option value="silent">Silent</option>
                  </select>
                </label>
              </div>
            )}

            {/* STEP 3 */}
            {wizardStep === 3 && (
              <div style={{ display: 'grid', gap: 11 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <p style={{ fontSize: 13, color: '#64748B', margin: 0 }}>
                    They&apos;ll pop each balloon to read your wish.
                  </p>
                  <span style={{ fontSize: 12, fontWeight: 800, color: '#C8385A', background: '#FFF1F5', padding: '3px 10px', borderRadius: 999 }}>
                    {draft.wishes.filter((w) => w.trim()).length} / {draft.wishes.length} added
                  </span>
                </div>
                {draft.wishes.map((w, idx) => {
                  const dotColors = ['#F43F5E', '#FB923C', '#A855F7', '#3B82F6', '#EC4899', '#14B8A6'];
                  return (
                    <div key={idx} style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                      <span
                        style={{
                          width: 28,
                          height: 28,
                          borderRadius: '50%',
                          background: dotColors[idx % dotColors.length],
                          color: '#fff',
                          fontSize: 12,
                          fontWeight: 800,
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          flexShrink: 0,
                        }}
                      >
                        {idx + 1}
                      </span>
                      <input
                        type="text"
                        aria-label={`Wish ${idx + 1}`}
                        value={w}
                        maxLength={140}
                        placeholder={`Balloon wish #${idx + 1}`}
                        onChange={(e) => {
                          const next = [...draft.wishes];
                          next[idx] = e.target.value;
                          setDraft((p) => ({ ...p, wishes: next }));
                        }}
                        style={{ flex: 1, padding: '11px 14px', borderRadius: 12, border: '1px solid #CBD5E1', fontSize: 16 }}
                      />
                    </div>
                  );
                })}
              </div>
            )}

            {/* STEP 4 */}
            {wizardStep === 4 && (
              <div style={{ display: 'grid', gap: 14, background: '#FFFDF8', border: '1px solid #F3E5CF', borderRadius: 18, padding: 16 }}>
                <label style={{ display: 'grid', gap: 6, fontSize: 13, fontWeight: 700, color: '#5A3A2E' }}>
                  Letter Heading
                  <input
                    type="text"
                    value={draft.letterTitle}
                    maxLength={80}
                    placeholder="A midnight note for you"
                    onChange={(e) => setDraft((p) => ({ ...p, letterTitle: e.target.value }))}
                    style={{ padding: '12px 14px', borderRadius: 12, border: '1px solid #E5D1B8', fontSize: 16, background: '#fff' }}
                  />
                </label>
                <label style={{ display: 'grid', gap: 6, fontSize: 13, fontWeight: 700, color: '#5A3A2E' }}>
                  <span style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <span>Your Birthday Letter</span>
                    <span style={{ fontSize: 11.5, fontWeight: 600, color: '#9A7B68' }}>{draft.letterBody.length} / 1000</span>
                  </span>
                  <textarea
                    rows={6}
                    value={draft.letterBody}
                    maxLength={1000}
                    placeholder="Write something they'll want to screenshot and keep forever..."
                    onChange={(e) => setDraft((p) => ({ ...p, letterBody: e.target.value }))}
                    style={{ padding: '12px 14px', borderRadius: 12, border: '1px solid #E5D1B8', fontSize: 16, lineHeight: 1.55, background: '#fff' }}
                  />
                </label>
              </div>
            )}

            {/* STEP 5 */}
            {wizardStep === 5 && (
              <div style={{ display: 'grid', gap: 16 }}>
                <div style={{ fontSize: 13, fontWeight: 800, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <span>3 Polaroid Memories</span>
                  <span style={{ fontSize: 11.5, fontWeight: 600, color: '#64748B' }}>High-res upload · crisp preview</span>
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(170px, 1fr))', gap: 14 }}>
                  {draft.memories.map((mem, idx) => {
                    const isCustomPhoto =
                      uploadedMemIndices.includes(idx) ||
                      (Boolean(mem.photoUrl) && !mem.photoUrl.startsWith('data:image/svg+xml'));
                    return (
                      <div
                        key={mem.id || idx}
                        style={{
                          background: '#fff',
                          border: isCustomPhoto ? '2px solid #10B981' : '1px solid #E2D5DC',
                          borderRadius: 16,
                          padding: '10px 10px 12px',
                          boxShadow: '0 8px 22px rgba(29,34,59,0.06)',
                          display: 'grid',
                          gap: 9,
                        }}
                      >
                        <div
                          style={{
                            position: 'relative',
                            width: '100%',
                            aspectRatio: '4 / 3',
                            borderRadius: 10,
                            overflow: 'hidden',
                            background: '#F8EFF2',
                          }}
                        >
                          {mem.photoUrl ? (
                            <img
                              src={mem.photoUrl}
                              alt={mem.caption || `Memory ${idx + 1}`}
                              style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }}
                            />
                          ) : null}
                          {isCustomPhoto && (
                            <span
                              style={{
                                position: 'absolute',
                                top: 6,
                                left: 6,
                                background: '#059669',
                                color: '#fff',
                                fontSize: 10.5,
                                fontWeight: 800,
                                padding: '3px 8px',
                                borderRadius: 999,
                                display: 'inline-flex',
                                alignItems: 'center',
                                gap: 3,
                              }}
                            >
                              <Check size={11} /> Added
                            </span>
                          )}
                        </div>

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
                          style={{ padding: '8px 10px', borderRadius: 9, border: '1px solid #CBD5E1', fontSize: 13.5 }}
                        />

                        <div style={{ display: 'flex', gap: 6 }}>
                          <label
                            style={{
                              flex: 1,
                              textAlign: 'center',
                              padding: '8px 10px',
                              borderRadius: 9,
                              background: isCustomPhoto ? '#ECFDF5' : '#FFF1F5',
                              color: isCustomPhoto ? '#047857' : '#C8385A',
                              fontSize: 12.5,
                              fontWeight: 700,
                              cursor: 'pointer',
                            }}
                          >
                            {uploadingIdx === idx ? 'Uploading…' : isCustomPhoto ? 'Replace' : 'Upload Photo'}
                            <input
                              type="file"
                              accept="image/jpeg,image/png,image/webp,image/*"
                              style={{ display: 'none' }}
                              onChange={(e) => void handleMemoryPhotoUpload(idx, e.target.files?.[0] ?? null)}
                            />
                          </label>
                          {isCustomPhoto && (
                            <button
                              type="button"
                              onClick={() => {
                                setDraft((prev) => {
                                  const next = [...prev.memories];
                                  next[idx] = {
                                    ...next[idx],
                                    photoUrl: MIDNIGHTBDAY_DEFAULT_DATA.memories[idx]?.photoUrl || '',
                                  };
                                  return { ...prev, memories: next };
                                });
                                setUploadedMemIndices((prev) => prev.filter((x) => x !== idx));
                              }}
                              style={{
                                padding: '8px 10px',
                                borderRadius: 9,
                                border: '1px solid #CBD5E1',
                                background: '#fff',
                                color: '#64748B',
                                fontSize: 12,
                                fontWeight: 700,
                                cursor: 'pointer',
                              }}
                            >
                              Reset
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>

                <div style={{ fontSize: 13, fontWeight: 700, marginTop: 4 }}>Birthday Prize Wheel (at least 4)</div>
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
                      style={{ padding: '10px 12px', borderRadius: 12, border: '1px solid #CBD5E1', fontSize: 16 }}
                    />
                  ))}
                </div>

                <label style={{ display: 'grid', gap: 6, fontSize: 13, fontWeight: 700 }}>
                  Final Fireworks Note
                  <textarea
                    rows={2}
                    value={draft.finaleNote}
                    maxLength={240}
                    onChange={(e) => setDraft((p) => ({ ...p, finaleNote: e.target.value }))}
                    style={{ padding: '10px 12px', borderRadius: 12, border: '1px solid #CBD5E1', fontSize: 16 }}
                  />
                </label>

                <label style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10, fontSize: 13, fontWeight: 700 }}>
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                    <Lock size={14} /> Optional 4-digit Secret PIN
                  </span>
                  <input
                    type="text"
                    value={draft.passcode}
                    maxLength={12}
                    placeholder="Optional"
                    onChange={(e) => setDraft((p) => ({ ...p, passcode: e.target.value }))}
                    style={{ width: 130, padding: '10px 12px', borderRadius: 12, border: '1px solid #CBD5E1', fontSize: 16 }}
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

            {/* Wizard Navigation Buttons */}
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12, marginTop: 6 }}>
              <button
                type="button"
                disabled={wizardStep === 1}
                onClick={() => {
                  setStepError(null);
                  setWizardStep((s) => Math.max(1, s - 1));
                }}
                style={{
                  padding: '12px 20px',
                  borderRadius: 999,
                  border: '1px solid #CBD5E1',
                  background: '#fff',
                  color: wizardStep === 1 ? '#CBD5E1' : '#1D223B',
                  fontWeight: 700,
                  fontSize: 14,
                  cursor: wizardStep === 1 ? 'default' : 'pointer',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 6,
                }}
              >
                <ArrowLeft size={15} /> Back
              </button>

              <button
                type="button"
                onClick={handleNextStep}
                disabled={uploadingIdx !== null}
                style={{
                  padding: '13px 26px',
                  borderRadius: 999,
                  border: 'none',
                  background: 'linear-gradient(135deg, #C8385A, #F43F5E)',
                  color: '#fff',
                  fontWeight: 800,
                  fontSize: 14.5,
                  cursor: 'pointer',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 8,
                  boxShadow: '0 10px 26px rgba(200,56,90,0.28)',
                }}
              >
                {wizardStep < WIZARD_STEPS.length ? (
                  <>
                    Next Step <ArrowRight size={16} />
                  </>
                ) : (
                  <>
                    <Sparkles size={16} /> Submit &amp; Preview Gift
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ==================== PHASE 2: FULL GENERATED PREVIEW & CHECKOUT ==================== */}
      {viewMode === 'preview' && (
        <div style={{ maxWidth: 920, margin: '0 auto', padding: '24px 16px 72px', display: 'grid', gap: 24 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10 }}>
            <div>
              <span style={{ fontSize: 12, fontWeight: 800, color: '#C8385A', textTransform: 'uppercase', letterSpacing: '0.06em', display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                <Sparkles size={13} /> Your Personalized Preview Is Ready
              </span>
              <h2 style={{ margin: '2px 0 0', fontSize: 22, fontWeight: 800 }}>
                For {draft.recipientName || 'Someone Special'}
              </h2>
            </div>
            <div style={{ display: 'flex', gap: 6 }}>
              <button
                type="button"
                onClick={() => setPreviewDevice('phone')}
                style={{
                  padding: '6px 12px',
                  borderRadius: 8,
                  border: '1px solid #CBD5E1',
                  background: previewDevice === 'phone' ? '#1D223B' : '#fff',
                  color: previewDevice === 'phone' ? '#fff' : '#1D223B',
                  fontSize: 12.5,
                  fontWeight: 700,
                  cursor: 'pointer',
                }}
              >
                Phone
              </button>
              <button
                type="button"
                onClick={() => setPreviewDevice('desktop')}
                style={{
                  padding: '6px 12px',
                  borderRadius: 8,
                  border: '1px solid #CBD5E1',
                  background: previewDevice === 'desktop' ? '#1D223B' : '#fff',
                  color: previewDevice === 'desktop' ? '#fff' : '#1D223B',
                  fontSize: 12.5,
                  fontWeight: 700,
                  cursor: 'pointer',
                }}
              >
                Wide
              </button>
            </div>
          </div>

          <div style={{ display: 'flex', justifyContent: 'center' }}>
            <DevicePreview device={previewDevice}>
              <MidnightBdayExperience
                key={previewKey}
                manifest={manifest}
                data={draft as unknown as Record<string, unknown>}
                mode="preview"
              />
            </DevicePreview>
          </div>

          {publishError && (
            <div style={{ background: '#FFF1F2', color: '#BE123C', padding: '12px 16px', borderRadius: 14, fontSize: 13.5, fontWeight: 600 }}>
              {publishError}
            </div>
          )}

          {publishedUrl && (
            <div style={{ background: '#ECFDF5', border: '1px solid #A7F3D0', borderRadius: 20, padding: 22, textAlign: 'center' }}>
              <div style={{ fontWeight: 800, fontSize: 17, color: '#065F46', marginBottom: 10 }}>
                Published! Share at 11:59 PM 🎉
              </div>
              <div style={{ display: 'inline-block', padding: 12, background: '#fff', borderRadius: 14, marginBottom: 12 }}>
                <QRCodeSVG value={publishedUrl} size={140} />
              </div>
              <div style={{ display: 'flex', gap: 10, justifyContent: 'center', flexWrap: 'wrap' }}>
                <button
                  type="button"
                  onClick={async () => {
                    try {
                      await navigator.clipboard.writeText(publishedUrl);
                      setCopied(true);
                      window.setTimeout(() => setCopied(false), 1800);
                    } catch {
                      setPublishError('Could not copy automatically.');
                    }
                  }}
                  style={{ display: 'inline-flex', alignItems: 'center', gap: 6, padding: '10px 18px', borderRadius: 999, border: 'none', background: '#059669', color: '#fff', fontWeight: 700, cursor: 'pointer' }}
                >
                  {copied ? <Check size={15} /> : <Copy size={15} />}
                  {copied ? 'Copied!' : 'Copy Share Link'}
                </button>
              </div>
            </div>
          )}

          {/* Guest Payment & Email Claim Success State */}
          {paidClaim ? (
            <div
              ref={checkoutRef}
              style={{
                background: '#ECFDF5',
                border: '1px solid #A7F3D0',
                borderRadius: 22,
                padding: '28px 22px',
                textAlign: 'center',
                display: 'grid',
                gap: 12,
                justifyItems: 'center',
              }}
            >
              <CheckCircle2 size={44} color="#059669" />
              <h3 style={{ margin: 0, fontSize: 21, fontWeight: 800, color: '#065F46' }}>
                Payment Confirmed! Check Your Email
              </h3>
              <p style={{ margin: 0, maxWidth: 480, fontSize: 14, color: '#065F46', lineHeight: 1.55 }}>
                Order <strong>{paidClaim.order_id}</strong> is unlocked for <strong>{paidClaim.email}</strong>.{' '}
                {paidClaim.email_sent
                  ? 'We sent your private gift access & account link to your email.'
                  : 'Use the button below to accept your gift and link your account right now.'}
              </p>
              {paidClaim.claim_url && (
                <a
                  href={paidClaim.claim_url}
                  style={{
                    background: '#059669',
                    color: '#fff',
                    textDecoration: 'none',
                    fontWeight: 800,
                    fontSize: 14.5,
                    padding: '13px 26px',
                    borderRadius: 999,
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: 8,
                    marginTop: 4,
                  }}
                >
                  Accept &amp; Create Account Now <ArrowRight size={16} />
                </a>
              )}
            </div>
          ) : canPublish ? (
            <div
              ref={checkoutRef}
              style={{
                background: '#fff',
                borderRadius: 22,
                border: '1px solid #EDE1E6',
                padding: '24px 22px',
                textAlign: 'center',
                display: 'grid',
                gap: 12,
                justifyItems: 'center',
              }}
            >
              <h3 style={{ margin: 0, fontSize: 19, fontWeight: 800 }}>Ready to send your surprise?</h3>
              <p style={{ margin: 0, fontSize: 13.5, color: '#64748B' }}>
                This template is unlocked on your account. Publish now to get your shareable link &amp; QR code.
              </p>
              <button
                type="button"
                onClick={() => void finalizePublish()}
                disabled={publishing || editPending}
                style={{
                  background: '#C8385A',
                  color: '#fff',
                  border: 'none',
                  borderRadius: 999,
                  padding: '14px 32px',
                  fontWeight: 800,
                  fontSize: 15,
                  cursor: 'pointer',
                }}
              >
                {publishing ? 'Publishing…' : 'Publish Gift & Get Link'}
              </button>
            </div>
          ) : (
            <div
              ref={checkoutRef}
              style={{
                background: '#fff',
                borderRadius: 22,
                border: '1px solid #F0DCE3',
                boxShadow: '0 20px 52px rgba(200,56,90,0.08)',
                padding: '26px 22px',
                maxWidth: 540,
                width: '100%',
                margin: '0 auto',
                display: 'grid',
                gap: 16,
              }}
            >
              <div>
                <h3 style={{ margin: '0 0 4px', fontSize: 20, fontWeight: 800, color: '#1D223B' }}>
                  Unlock &amp; Send Your Midnight Gift
                </h3>
                <p style={{ margin: 0, fontSize: 13, color: '#64748B', lineHeight: 1.5 }}>
                  No password needed — enter your email ID &amp; mobile number below to pay directly via UPI / QR. After
                  payment, we&apos;ll email your one-click <strong>Access Now</strong> link (or use a 6-digit Email OTP
                  anytime to log in).
                </p>
              </div>

              {checkoutError && (
                <div style={{ background: '#FFF1F2', color: '#BE123C', padding: '10px 14px', borderRadius: 12, fontSize: 13, fontWeight: 600 }}>
                  {checkoutError}
                </div>
              )}

              <label style={{ display: 'grid', gap: 6, fontSize: 13, fontWeight: 700 }}>
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                  <Mail size={14} color="#C8385A" /> Email ID <span style={{ color: '#C8385A' }}>*</span>
                </span>
                <input
                  type="email"
                  required
                  value={buyerEmail}
                  placeholder="you@example.com"
                  onChange={(e) => setBuyerEmail(e.target.value)}
                  style={{ padding: '12px 14px', borderRadius: 12, border: '1px solid #CBD5E1', fontSize: 16 }}
                />
              </label>

              <label style={{ display: 'grid', gap: 6, fontSize: 13, fontWeight: 700 }}>
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                  <Phone size={14} color="#C8385A" /> Mobile Number <span style={{ color: '#C8385A' }}>*</span>
                </span>
                <input
                  type="tel"
                  required
                  inputMode="numeric"
                  maxLength={10}
                  value={buyerPhone}
                  placeholder="10-digit WhatsApp / mobile number"
                  onChange={(e) => setBuyerPhone(e.target.value.replace(/\D+/g, '').slice(0, 10))}
                  style={{ padding: '12px 14px', borderRadius: 12, border: '1px solid #CBD5E1', fontSize: 16 }}
                />
              </label>

              <div style={{ display: 'flex', gap: 8 }}>
                <div style={{ position: 'relative', flex: 1 }}>
                  <Tag size={14} color="#64748B" style={{ position: 'absolute', left: 12, top: '50%', transform: 'translateY(-50%)' }} />
                  <input
                    type="text"
                    value={couponInput}
                    placeholder="Promo code (optional)"
                    onChange={(e) => setCouponInput(e.target.value.toUpperCase())}
                    style={{ width: '100%', padding: '10px 12px 10px 34px', borderRadius: 12, border: '1px solid #CBD5E1', fontSize: 15 }}
                  />
                </div>
                <button
                  type="button"
                  onClick={() => void handleApplyCoupon()}
                  disabled={couponBusy}
                  style={{
                    padding: '10px 16px',
                    borderRadius: 12,
                    border: '1px solid #CBD5E1',
                    background: '#FAF7F5',
                    fontWeight: 700,
                    fontSize: 13,
                    cursor: 'pointer',
                  }}
                >
                  {couponBusy ? '…' : 'Apply'}
                </button>
              </div>
              {couponMsg && (
                <div style={{ fontSize: 12.5, fontWeight: 700, color: couponMsg.ok ? '#059669' : '#BE123C', marginTop: -8 }}>
                  {couponMsg.text}
                </div>
              )}

              <button
                type="button"
                onClick={() => void handleGuestBuyNow()}
                disabled={checkoutBusy}
                style={{
                  width: '100%',
                  background: 'linear-gradient(135deg, #C8385A, #F43F5E)',
                  color: '#fff',
                  border: 'none',
                  borderRadius: 999,
                  padding: '15px 24px',
                  fontWeight: 800,
                  fontSize: 16,
                  cursor: checkoutBusy ? 'wait' : 'pointer',
                  boxShadow: '0 12px 30px rgba(200,56,90,0.3)',
                }}
              >
                {checkoutBusy ? 'Opening Razorpay…' : `Result Buy Now · ₹${finalPrice}`}
              </button>

              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6, fontSize: 12, color: '#64748B' }}>
                <ShieldCheck size={14} color="#059669" />
                Secure Razorpay checkout · One-time payment · Link emailed instantly
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
