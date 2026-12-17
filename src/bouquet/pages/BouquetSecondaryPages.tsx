import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, Check, Copy, Download, Lock, RotateCw, Share2, ShieldCheck, Sparkles, Volume2, VolumeX } from 'lucide-react';
import { apiRequest } from '../../lib/api';
import { useAuth } from '../../lib/auth';
import { bouquetCheckoutPath, bouquetRecipientPath, ROUTES } from '../../routes';
import { trackConfirmedPurchase } from '../../utils/analytics';
import { loadRazorpayScript } from '../../utils/payment';
import { getAddonById, getVarietyById, STATIONERY_PAPERS } from '../catalog/bouquetCatalog';
import { BouquetStage3D, FallingPetals, type CameraPreset } from '../components/BouquetStage3D';
import { calculateBouquetPricing, createDefaultBouquetConfig } from '../pricing';
import type { BouquetConfig, FlowerInstance } from '../types';
import '../bouquet.css';

function loadSessionBouquet(): BouquetConfig {
  try {
    const raw = sessionStorage.getItem('smooch_bouquet_draft_v1');
    if (raw) {
      const parsed = JSON.parse(raw) as BouquetConfig;
      if (parsed && Array.isArray(parsed.flowers) && parsed.flowers.length > 0) {
        return parsed;
      }
    }
  } catch {
    // ignore
  }
  return createDefaultBouquetConfig();
}

export const BouquetPreviewPage: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const { user } = useAuth();
  const [config, setConfig] = useState<BouquetConfig>(() => loadSessionBouquet());
  const [selectedFlower, setSelectedFlower] = useState<FlowerInstance | null>(null);
  const [cameraPreset, setCameraPreset] = useState<CameraPreset>('angle');
  const [autoRotate, setAutoRotate] = useState(true);
  const [testGateOpen, setTestGateOpen] = useState(false);

  useEffect(() => {
    if (!id || id === 'session' || !user) return;
    let cancelled = false;
    void apiRequest<{ ok?: boolean; bouquet?: { id: string; config: BouquetConfig } }>(
      `/api/bouquet.php?action=get_draft&id=${encodeURIComponent(id)}`,
      { auth: true }
    )
      .then((res) => {
        if (!cancelled && res?.ok && res.bouquet?.config) {
          setConfig({ ...res.bouquet.config, id: res.bouquet.id });
        }
      })
      .catch(() => {
        // Session draft fallback remains active
      });
    return () => {
      cancelled = true;
    };
  }, [id, user]);

  useEffect(() => {
    void loadRazorpayScript();
  }, []);

  const pricing = useMemo(() => calculateBouquetPricing(config), [config]);
  const stationery =
    STATIONERY_PAPERS.find((s) => s.id === config.messages.stationeryId) ?? STATIONERY_PAPERS[0];

  const groupedFlowers = useMemo(() => {
    const map = new Map<string, { name: string; count: number }>();
    for (const f of config.flowers) {
      const v = getVarietyById(f.varietyId);
      const key = f.varietyId;
      const prev = map.get(key);
      if (prev) {
        prev.count += 1;
      } else {
        map.set(key, { name: v?.name || f.varietyId, count: 1 });
      }
    }
    return Array.from(map.values());
  }, [config.flowers]);

  if (testGateOpen) {
    return (
      <div className="bq-twilight">
        <span style={{ fontSize: 11, letterSpacing: '0.16em', textTransform: 'uppercase', color: '#E4A5B5', fontWeight: 700 }}>
          PREVIEW · RECIPIENT REVEAL GATE
        </span>
        <h1>Someone picked every flower with you in mind...</h1>
        <button type="button" className="bq-rose-cta" onClick={() => setTestGateOpen(false)}>
          Open My Surprise ♡
        </button>
      </div>
    );
  }

  return (
    <div className="bq-root" style={{ minHeight: '100vh', display: 'flex', flexDirection: 'column' }}>
      <header className="bq-landing-nav" style={{ width: '100%' }}>
        <Link
          to={`${ROUTES.bouquetCreate}${id && id !== 'session' ? `?id=${encodeURIComponent(id)}` : ''}`}
          className="bq-back-link"
        >
          <ArrowLeft size={15} />
          <span>Back to Editor</span>
        </Link>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          <button type="button" className="bq-back-link" style={{ cursor: 'pointer' }} onClick={() => setTestGateOpen(true)}>
            <Sparkles size={14} />
            <span>Test Reveal Gate</span>
          </button>
          <span className="bq-back-link" style={{ background: '#FEF3C7', color: '#92400E', borderColor: '#FDE68A' }}>
            Preview Mode — Not Yet Published
          </span>
        </div>
      </header>

      <main
        style={{
          maxWidth: 1200,
          width: '100%',
          margin: '0 auto',
          padding: '8px 20px 40px',
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))',
          gap: 20,
          alignItems: 'start',
        }}
      >
        {/* Interactive 3D Preview Stage */}
        <div className="bq-landing-stage-card" style={{ height: 480 }}>
          <div className="bq-hud-top">
            <div className="bq-hud-group">
              {(['front', 'top', 'angle'] as const).map((preset) => (
                <button
                  key={preset}
                  type="button"
                  className={`bq-hud-pill ${cameraPreset === preset ? 'active' : ''}`}
                  onClick={() => setCameraPreset(preset)}
                >
                  {preset[0].toUpperCase() + preset.slice(1)}
                </button>
              ))}
              <button
                type="button"
                className={`bq-hud-pill ${autoRotate ? 'active' : ''}`}
                onClick={() => setAutoRotate((r) => !r)}
              >
                <RotateCw size={13} />
                <span>Spin</span>
              </button>
            </div>
          </div>

          <BouquetStage3D
            config={config}
            cameraPreset={cameraPreset}
            autoRotate={autoRotate}
            selectedInstanceId={selectedFlower?.instanceId ?? null}
            onSelectFlower={(f) => setSelectedFlower(f)}
          />

          {selectedFlower && (
            <div
              style={{
                position: 'absolute',
                bottom: 14,
                left: 14,
                right: 14,
                zIndex: 20,
                background: 'rgba(255,255,255,0.96)',
                padding: '10px 14px',
                borderRadius: 14,
                border: '1px solid rgba(29,34,59,0.12)',
                fontSize: 13,
              }}
            >
              <strong>{getVarietyById(selectedFlower.varietyId)?.name || selectedFlower.varietyId}:</strong>{' '}
              {selectedFlower.secretMessage
                ? selectedFlower.secretMessage
                : 'No secret note attached to this bloom yet.'}
            </div>
          )}
        </div>

        {/* Dedication Card & Itemized Breakdown */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          <div
            style={{
              background: stationery.bgHex,
              border: `1.5px solid ${stationery.borderHex}`,
              borderRadius: 20,
              padding: 20,
              color: stationery.id === 'midnight-gold' ? '#FFFFFF' : '#1D223B',
            }}
          >
            <div style={{ fontSize: 11, fontWeight: 700, letterSpacing: '0.1em', textTransform: 'uppercase', opacity: 0.7 }}>
              Dedication Card · {stationery.name}
            </div>
            <h2 style={{ fontFamily: 'var(--bq-serif)', fontSize: 22, margin: '6px 0 8px' }}>
              {config.messages.recipientName ? `For ${config.messages.recipientName}` : 'For Someone Special'}
            </h2>
            <p style={{ fontSize: 14, lineHeight: 1.6, margin: '0 0 12px', whiteSpace: 'pre-wrap' }}>
              {config.messages.dedication || 'Add a dedication note in the Messages tab of the editor.'}
            </p>
            <div style={{ fontSize: 12.5, fontWeight: 700, opacity: 0.85 }}>
              {config.messages.senderName ? `— With love, ${config.messages.senderName}` : '— From your secret admirer'}
            </div>
          </div>

          <div className="bq-section-block" style={{ marginBottom: 0 }}>
            <h4>Itemized Bouquet ({pricing.totalPieces} pieces · ₹{pricing.totalInr})</h4>
            {groupedFlowers.length === 0 ? (
              <p style={{ fontSize: 12.5, color: '#64667A', margin: 0 }}>No blooms added yet.</p>
            ) : (
              <ul style={{ listStyle: 'none', margin: 0, padding: 0, display: 'flex', flexDirection: 'column', gap: 6, fontSize: 13 }}>
                {groupedFlowers.map((g) => (
                  <li key={g.name} style={{ display: 'flex', justifyContent: 'space-between' }}>
                    <span>{g.name} × {g.count}</span>
                    <strong>₹{g.count}</strong>
                  </li>
                ))}
                {config.addons.map((a) => (
                  <li key={a.addonId} style={{ display: 'flex', justifyContent: 'space-between' }}>
                    <span>{getAddonById(a.addonId)?.name || a.addonId} × {a.quantity}</span>
                    <strong>₹{a.quantity}</strong>
                  </li>
                ))}
              </ul>
            )}
          </div>

          <Link
            to={bouquetCheckoutPath(id || config.id || 'session')}
            className="bq-navy-cta"
            style={{ width: '100%' }}
          >
            <span>Proceed to Checkout · ₹{pricing.totalInr}</span>
          </Link>
        </div>
      </main>
    </div>
  );
};

/**
 * Confirms a paid bouquet. Retries verification on network errors, then falls back to the status
 * endpoint (the Razorpay webhook also fulfils the order server-side). Returns the recipient slug, or
 * null if the payment is not confirmed yet.
 */
async function confirmBouquetPayment(
  resp: { razorpay_order_id: string; razorpay_payment_id: string; razorpay_signature: string },
  bouquetId: string
): Promise<string | null> {
  const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));
  for (let attempt = 0; attempt < 4; attempt++) {
    try {
      const verified = await apiRequest<{ ok: boolean; recipient_slug: string }>(
        '/api/bouquet-checkout.php?action=verify',
        { method: 'POST', auth: true, body: resp }
      );
      if (verified?.ok && verified.recipient_slug) return verified.recipient_slug;
      break;
    } catch (e) {
      // A definite server answer (4xx) will not change on retry; only retry network-level failures.
      const status = (e as { status?: number })?.status;
      if (typeof status === 'number' && status >= 400 && status < 500) break;
      await wait(1500 * (attempt + 1));
    }
  }
  for (let attempt = 0; attempt < 8; attempt++) {
    try {
      const st = await apiRequest<{ payment_status?: string; recipient_slug?: string | null; is_published?: boolean | number }>(
        `/api/bouquet-checkout.php?action=status&id=${encodeURIComponent(bouquetId)}`,
        { auth: true }
      );
      if (st?.payment_status === 'paid' && st.recipient_slug) return st.recipient_slug;
    } catch {
      // keep polling
    }
    await wait(2500);
  }
  return null;
}

export const BouquetCheckoutPage: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const { user } = useAuth();
  const [config, setConfig] = useState<BouquetConfig>(() => loadSessionBouquet());
  const [bouquetId, setBouquetId] = useState<string | null>(id && id !== 'session' ? id : config.id);
  const [publishedSlug, setPublishedSlug] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!id || id === 'session' || !user) return;
    let cancelled = false;
    void apiRequest<{
      ok?: boolean;
      bouquet?: {
        id: string;
        config: BouquetConfig;
        payment_status?: string;
        is_published?: boolean;
        recipient_slug?: string | null;
      };
    }>(`/api/bouquet.php?action=get_draft&id=${encodeURIComponent(id)}`, { auth: true })
      .then((res) => {
        if (cancelled || !res?.ok || !res.bouquet) return;
        setBouquetId(res.bouquet.id);
        if (res.bouquet.config) {
          setConfig({ ...res.bouquet.config, id: res.bouquet.id });
        }
        if (res.bouquet.payment_status === 'paid' && res.bouquet.is_published && res.bouquet.recipient_slug) {
          setPublishedSlug(res.bouquet.recipient_slug);
        }
      })
      .catch(() => {
        // Keep session fallback
      });
    return () => {
      cancelled = true;
    };
  }, [id, user]);

  useEffect(() => {
    void loadRazorpayScript();
  }, []);

  const pricing = useMemo(() => calculateBouquetPricing(config), [config]);
  const [couponInput, setCouponInput] = useState('');
  const [couponBusy, setCouponBusy] = useState(false);
  const [couponMsg, setCouponMsg] = useState<{ text: string; ok: boolean } | null>(null);
  const [appliedCoupon, setAppliedCoupon] = useState<{
    code: string;
    type: 'percent' | 'flat';
    value: number;
  } | null>(null);

  const discountInr = useMemo(() => {
    if (!appliedCoupon || pricing.totalInr <= 0) return 0;
    if (appliedCoupon.type === 'percent') {
      const pct = Math.min(95, Math.max(0, appliedCoupon.value));
      return Math.round((pricing.totalInr * pct) / 100);
    }
    return Math.min(Math.max(0, pricing.totalInr - 1), Math.max(0, appliedCoupon.value));
  }, [appliedCoupon, pricing.totalInr]);

  const finalTotalInr = Math.max(pricing.totalInr > 0 ? 1 : 0, pricing.totalInr - discountInr);

  const handleApplyCoupon = async () => {
    const code = couponInput.trim().toUpperCase();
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
        body: JSON.stringify({ code, amount_inr: pricing.totalInr }),
      });
      const data = await res.json().catch(() => null);
      if (res.ok && data?.valid && data?.coupon) {
        setAppliedCoupon(data.coupon);
        setCouponMsg({ text: `${data.coupon.code} applied!`, ok: true });
      } else {
        setAppliedCoupon(null);
        setCouponMsg({ text: data?.error || 'Invalid or inactive promo code.', ok: false });
      }
    } catch {
      setAppliedCoupon(null);
      setCouponMsg({ text: 'Could not validate promo code. Please try again.', ok: false });
    } finally {
      setCouponBusy(false);
    }
  };

  const handleRemoveCoupon = () => {
    if (busy) return;
    setAppliedCoupon(null);
    setCouponInput('');
    setCouponMsg(null);
  };

  const handlePayAndPublish = async () => {
    if (!user) return;
    if (pricing.totalPieces < 1) {
      setError('Add at least 1 flower or add-on before checkout.');
      return;
    }
    setBusy(true);
    setError(null);
    try {
      let targetId = bouquetId && bouquetId !== 'session' ? bouquetId : config.id;
      if (!targetId || targetId === 'session') {
        const saved = await apiRequest<{ ok?: boolean; id?: string }>('/api/bouquet.php?action=save_draft', {
          method: 'POST',
          auth: true,
          body: { id: null, config },
        });
        if (!saved?.ok || !saved.id) {
          throw new Error('Could not save your bouquet draft before checkout.');
        }
        targetId = saved.id;
        setBouquetId(targetId);
      }

      const order = await apiRequest<{
        ok: boolean;
        order_id: string;
        amount_paise: number;
        currency: string;
        key_id: string;
      }>('/api/bouquet-checkout.php?action=create_order', {
        method: 'POST',
        auth: true,
        body: {
          bouquet_id: targetId,
          ...(appliedCoupon?.code ? { coupon_code: appliedCoupon.code } : {}),
        },
      });

      const sdkOk = await loadRazorpayScript();
      const RazorpayCtor = (
        window as unknown as { Razorpay?: new (opts: Record<string, unknown>) => { open: () => void } }
      ).Razorpay;
      if (!sdkOk || !RazorpayCtor) {
        throw new Error('Could not load Razorpay checkout. Please check your connection and retry.');
      }

      const rzp = new RazorpayCtor({
        key: order.key_id,
        amount: order.amount_paise,
        currency: order.currency,
        name: 'SmoochPage 3D Bouquet Studio',
        description: `${pricing.totalPieces} pieces custom 3D bouquet`,
        order_id: order.order_id,
        prefill: {
          name: user.name || config.messages.senderName || '',
          email: user.email || '',
          contact:
            user.phone && user.phone.replace(/\D+/g, '').length >= 10
              ? `+91${user.phone.replace(/\D+/g, '').slice(-10)}`
              : '',
        },
        theme: { color: '#C8385A' },
        handler: async (resp: {
          razorpay_order_id: string;
          razorpay_payment_id: string;
          razorpay_signature: string;
        }) => {
          setError(null);
          setConfirming(true);
          try {
            const slug = await confirmBouquetPayment(resp, targetId);
            if (slug) {
              void trackConfirmedPurchase({
                transactionId: resp.razorpay_order_id,
                value: finalTotalInr,
                currency: 'INR',
                contentName: '3D Bouquet Studio',
              });
              setPublishedSlug(slug);
            } else {
              setError(
                `Your payment was received (${resp.razorpay_payment_id}) and is still being confirmed. ` +
                  'Your bouquet link will appear in My Bouquets shortly. Please do not pay again.'
              );
            }
          } finally {
            setConfirming(false);
            setBusy(false);
          }
        },
        modal: {
          ondismiss: () => setBusy(false),
        },
      });
      rzp.open();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Checkout could not be started.');
      setBusy(false);
    }
  };

  const shareUrl = publishedSlug ? `${window.location.origin}${bouquetRecipientPath(publishedSlug)}` : '';

  return (
    <div className="bq-root" style={{ padding: '24px 16px', minHeight: '100vh' }}>
      <div style={{ maxWidth: 540, margin: '0 auto', background: '#FFFFFF', borderRadius: 24, padding: 24, border: '1px solid rgba(29,34,59,0.1)' }}>
        <Link
          to={`${ROUTES.bouquetCreate}${bouquetId && bouquetId !== 'session' ? `?id=${encodeURIComponent(bouquetId)}` : ''}`}
          className="bq-back-link"
          style={{ marginBottom: 16 }}
        >
          <ArrowLeft size={15} />
          <span>Back to Bouquet Editor</span>
        </Link>

        <h1 className="bq-drawer-title" style={{ marginTop: 8 }}>Bouquet Checkout</h1>
        <p className="bq-drawer-sub">
          Draft reference: <code>{bouquetId || 'session'}</code>
        </p>

        <div className="bq-section-block">
          <h4>Server-Verified Piece Summary</h4>
          <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 13.5, marginBottom: 6 }}>
            <span>Flowers ({pricing.flowerCount} × ₹1)</span>
            <strong>₹{pricing.flowerCount}</strong>
          </div>
          <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 13.5, marginBottom: 6 }}>
            <span>Greenery &amp; Accents ({pricing.addonCount} × ₹1)</span>
            <strong>₹{pricing.addonCount}</strong>
          </div>
          {pricing.customUrlInr > 0 && (
            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 13.5, marginBottom: 6 }}>
              <span>Custom URL (/b/{config.customSlug})</span>
              <strong>₹{pricing.customUrlInr}</strong>
            </div>
          )}
          {discountInr > 0 && appliedCoupon && (
            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 13.5, marginBottom: 6, color: '#15803D' }}>
              <span>Promo ({appliedCoupon.code})</span>
              <strong>-₹{discountInr}</strong>
            </div>
          )}
          <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 15, paddingTop: 8, borderTop: '1px solid rgba(29,34,59,0.1)' }}>
            <strong>Total Payable</strong>
            <strong>₹{finalTotalInr}</strong>
          </div>
        </div>

        <div className="bq-section-block">
          <h4>Promo / Discount Code</h4>
          <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
            <input
              type="text"
              value={couponInput}
              onChange={(e) => setCouponInput(e.target.value.toUpperCase())}
              placeholder="Enter promo code (e.g. LOVE20)"
              className="bq-input"
              style={{ flex: 1, fontSize: 13 }}
              disabled={busy || Boolean(appliedCoupon)}
              aria-label="Promo code"
            />
            {appliedCoupon ? (
              <button
                type="button"
                className="bq-cat-pill"
                onClick={handleRemoveCoupon}
                disabled={busy}
              >
                Remove
              </button>
            ) : (
              <button
                type="button"
                className="bq-cat-pill"
                onClick={() => void handleApplyCoupon()}
                disabled={busy || couponBusy}
              >
                {couponBusy ? 'Checking…' : 'Apply'}
              </button>
            )}
          </div>
          {couponMsg && (
            <p style={{ margin: '8px 0 0', fontSize: 12.5, fontWeight: 600, color: couponMsg.ok ? '#15803D' : '#DC2626' }}>
              {couponMsg.text}
            </p>
          )}
        </div>

        {error && (
          <div style={{ background: '#FEF2F2', border: '1px solid #FECACA', color: '#991B1B', borderRadius: 12, padding: '10px 12px', fontSize: 13, marginBottom: 12 }}>
            {error}
          </div>
        )}

        {publishedSlug ? (
          <div className="bq-section-block" style={{ background: '#ECFDF5', borderColor: '#A7F3D0' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 14, fontWeight: 700, color: '#065F46', marginBottom: 8 }}>
              <Sparkles size={16} />
              <span>Your 3D Bouquet Is Live!</span>
            </div>
            <p style={{ margin: '0 0 10px', fontSize: 13, color: '#047857' }}>
              Share this private link with {config.messages.recipientName || 'your recipient'}:
            </p>
            <div style={{ display: 'flex', gap: 8, marginBottom: 12 }}>
              <input type="text" readOnly value={shareUrl} className="bq-input" style={{ flex: 1, fontSize: 12.5 }} />
              <button
                type="button"
                className="bq-cat-pill"
                onClick={() => {
                  void navigator.clipboard?.writeText(shareUrl);
                  setCopied(true);
                  setTimeout(() => setCopied(false), 2000);
                }}
              >
                {copied ? <Check size={14} /> : <Copy size={14} />}
              </button>
            </div>
            <Link to={bouquetRecipientPath(publishedSlug)} className="bq-navy-cta" style={{ width: '100%' }}>
              <span>Open Recipient Experience →</span>
            </Link>
          </div>
        ) : !user ? (
          <Link to={ROUTES.auth} className="bq-navy-cta" style={{ width: '100%' }}>
            <span>Sign in to Checkout · ₹{finalTotalInr}</span>
          </Link>
        ) : (
          <button
            type="button"
            className="bq-navy-cta"
            style={{ width: '100%' }}
            disabled={busy || pricing.totalPieces < 1}
            onClick={() => void handlePayAndPublish()}
          >
            <span>{confirming ? 'Confirming your payment…' : busy ? 'Opening Secure Checkout…' : `Pay ₹${finalTotalInr} & Publish Bouquet`}</span>
          </button>
        )}

        <p style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 12, color: '#64667A', margin: '12px 0 0' }}>
          <ShieldCheck size={14} color="#16A34A" />
          <span>Verified by Razorpay HMAC signature &amp; webhook reconciliation.</span>
        </p>
      </div>
    </div>
  );
};

interface PublicBouquetResponse {
  ok: boolean;
  locked?: boolean;
  id?: string;
  slug?: string;
  config?: BouquetConfig;
  audio_url?: string | null;
  published_at?: number | null;
}

export const BouquetRecipientPage: React.FC = () => {
  const { slug } = useParams<{ slug: string }>();
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);
  const [locked, setLocked] = useState(false);
  const [pin, setPin] = useState('');
  const [pinErr, setPinErr] = useState<string | null>(null);
  const [unlockToken, setUnlockToken] = useState('');
  const [bouquetData, setBouquetData] = useState<{
    id: string;
    slug: string;
    config: BouquetConfig;
    audio_url: string | null;
    published_at: number | null;
  } | null>(null);
  const [opened, setOpened] = useState(false);
  const [cameraPreset, setCameraPreset] = useState<CameraPreset>('top');
  const [selectedFlower, setSelectedFlower] = useState<FlowerInstance | null>(null);
  const [muted, setMuted] = useState(false);
  const [spinning, setSpinning] = useState(true);
  const [replayKey, setReplayKey] = useState(0);
  const [foundNotes, setFoundNotes] = useState<Set<string>>(() => new Set());
  const [toast, setToast] = useState<string | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);

  const loadRecipient = useCallback(
    async (token = unlockToken) => {
      if (!slug) {
        setNotFound(true);
        setLoading(false);
        return;
      }
      setLoading(true);
      setNotFound(false);
      try {
        const qs = new URLSearchParams({ action: 'recipient', slug });
        if (token) qs.set('token', token);
        const res = await apiRequest<PublicBouquetResponse>(`/api/bouquet.php?${qs.toString()}`, {
          auth: false,
        });
        if (res?.locked) {
          setLocked(true);
          setBouquetData(null);
        } else if (res?.ok && res.config && res.id) {
          setLocked(false);
          setBouquetData({
            id: res.id,
            slug: res.slug || slug,
            config: res.config,
            audio_url: res.audio_url ?? null,
            published_at: res.published_at ?? null,
          });
        } else {
          setNotFound(true);
        }
      } catch {
        setNotFound(true);
      } finally {
        setLoading(false);
      }
    },
    [slug, unlockToken]
  );

  useEffect(() => {
    void loadRecipient();
  }, [loadRecipient]);

  const handleUnlock = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!slug || !pin.trim()) return;
    setPinErr(null);
    try {
      const res = await apiRequest<{ ok: boolean; token?: string }>('/api/bouquet.php?action=unlock', {
        method: 'POST',
        auth: false,
        body: { slug, pin: pin.trim() },
      });
      if (res?.ok && res.token) {
        setUnlockToken(res.token);
        await loadRecipient(res.token);
      }
    } catch (err) {
      setPinErr(err instanceof Error ? err.message : 'Incorrect PIN. Please try again.');
    }
  };

  const handleOpenSurprise = () => {
    setOpened(true);
    setTimeout(() => setCameraPreset('front'), 320);
    if (bouquetData?.audio_url && audioRef.current) {
      audioRef.current.volume = 0.7;
      void audioRef.current.play().catch(() => {
        // Autoplay fallback handled by mute/play toggle
      });
    }
  };

  if (loading) {
    return (
      <div className="bq-twilight">
        <div role="status" style={{ width: 'min(88vw, 520px)', textAlign: 'center' }}>
          <div className="skeleton-block" style={{ height: '46dvh', borderRadius: 32 }} />
          <p>Preparing your bouquet…</p>
        </div>
      </div>
    );
  }

  if (notFound) {
    return (
      <div className="bq-twilight">
        <h1>This bouquet link is unavailable</h1>
        <p style={{ color: 'rgba(255,255,255,0.72)', maxWidth: 380, textAlign: 'center', fontSize: 14 }}>
          It may have been unpublished or the address may be incorrect.
        </p>
        <Link to={ROUTES.bouquetCreate} className="bq-rose-cta" style={{ textDecoration: 'none' }}>
          Create Your Own Bouquet →
        </Link>
      </div>
    );
  }

  if (locked) {
    return (
      <div className="bq-twilight">
        <Lock size={28} color="#E4A5B5" style={{ marginBottom: 12 }} />
        <h1>Enter Secret PIN</h1>
        <p style={{ color: 'rgba(255,255,255,0.75)', fontSize: 14, marginBottom: 18 }}>
          This bouquet is privately locked for its recipient.
        </p>
        <form onSubmit={(e) => void handleUnlock(e)} style={{ display: 'flex', flexDirection: 'column', gap: 10, width: '100%', maxWidth: 280 }}>
          <input
            type="password"
            maxLength={12}
            value={pin}
            onChange={(e) => setPin(e.target.value)}
            placeholder="Enter PIN"
            className="bq-input"
            style={{ textAlign: 'center', letterSpacing: '0.2em' }}
          />
          {pinErr && <div style={{ color: '#FCA5A5', fontSize: 12.5, textAlign: 'center' }}>{pinErr}</div>}
          <button type="submit" className="bq-rose-cta">
            Unlock Bouquet
          </button>
        </form>
      </div>
    );
  }

  if (!bouquetData) return null;

  const cfg = bouquetData.config;
  const stationery =
    STATIONERY_PAPERS.find((s) => s.id === cfg.messages.stationeryId) ?? STATIONERY_PAPERS[0];

  if (!opened) {
    return (
      <div className="bq-twilight bq-reveal-intro">
        {bouquetData.audio_url && <audio ref={audioRef} src={bouquetData.audio_url} loop muted={muted} />}
        <FallingPetals color="#f4c2d0" />
        <span style={{ fontSize: 11, letterSpacing: '0.16em', textTransform: 'uppercase', color: '#E4A5B5', fontWeight: 700 }}>
          SMOOCHPAGE · 3D BOUQUET
        </span>
        <h1>
          {cfg.messages.recipientName
            ? `${cfg.messages.recipientName}, someone picked every flower with you in mind...`
            : 'Someone picked every flower with you in mind...'}
        </h1>
        <button type="button" className="bq-rose-cta" onClick={handleOpenSurprise}>
          OPEN MY SURPRISE ♡
        </button>
      </div>
    );
  }

  const noteFlowers = cfg.flowers.filter((f) => f.secretMessage && f.secretMessage.trim() !== '');
  const foundCount = noteFlowers.filter((f) => foundNotes.has(f.instanceId)).length;
  const varietyCounts = Object.entries(
    cfg.flowers.reduce<Record<string, number>>((acc, f) => {
      const name = getVarietyById(f.varietyId)?.name || f.varietyId;
      acc[name] = (acc[name] || 0) + 1;
      return acc;
    }, {})
  ).sort((a, b) => b[1] - a[1]);
  const selectFlower = (f: FlowerInstance | null) => {
    setSelectedFlower(f);
    if (f && f.secretMessage) {
      setFoundNotes((prev) => (prev.has(f.instanceId) ? prev : new Set(prev).add(f.instanceId)));
    }
  };
  const showToast = (msg: string) => {
    setToast(msg);
    window.setTimeout(() => setToast(null), 2200);
  };
  const handleSave = () => {
    const canvas = document.querySelector<HTMLCanvasElement>('.bq-rx-stage canvas');
    if (!canvas) return;
    try {
      const a = document.createElement('a');
      a.href = canvas.toDataURL('image/png');
      a.download = `bouquet-for-${(cfg.messages.recipientName || 'you').toLowerCase().replace(/[^a-z0-9]+/g, '-')}.png`;
      a.click();
      showToast('Picture saved');
    } catch {
      showToast('Could not save the picture on this device');
    }
  };
  const handleShare = async () => {
    const url = window.location.href;
    const nav = navigator as Navigator & { share?: (d: { title?: string; url?: string }) => Promise<void> };
    try {
      if (nav.share) {
        await nav.share({ title: 'A 3D bouquet for you', url });
      } else {
        await navigator.clipboard.writeText(url);
        showToast('Link copied');
      }
    } catch {
      // share sheet dismissed
    }
  };
  const toName = cfg.messages.recipientName?.trim();
  const fromName = cfg.messages.senderName?.trim();

  return (
    <div className="bq-root bq-rx">
      {bouquetData.audio_url && <audio ref={audioRef} src={bouquetData.audio_url} loop muted={muted} />}

      <header className="bq-rx-top">
        <span className="bq-rx-brand">SmoochPage · 3D Bouquet</span>
        <Link to={ROUTES.bouquetCreate} className="bq-rx-make">
          Make one back ♡
        </Link>
      </header>

      <section className="bq-rx-hero" aria-label="Your 3D bouquet">
        <div className="bq-rx-heading">
          <p className="bq-rx-kicker">{fromName ? `From ${fromName}` : 'A bouquet, just for you'}</p>
          <h1 className="bq-rx-title">{toName ? `For ${toName}` : 'For you'}</h1>
        </div>

        <div className="bq-rx-stage">
          <BouquetStage3D
            key={replayKey}
            config={cfg}
            cameraPreset={cameraPreset}
            autoRotate={spinning}
            selectedInstanceId={selectedFlower?.instanceId ?? null}
            onSelectFlower={(f) => selectFlower(f)}
          />

          {selectedFlower && (
            <div className="bq-rx-note" role="dialog" aria-label="Secret note">
              <button type="button" className="bq-rx-note-close" onClick={() => setSelectedFlower(null)} aria-label="Close note">
                ×
              </button>
              <span className="bq-rx-note-kicker">{getVarietyById(selectedFlower.varietyId)?.name || 'A bloom'}</span>
              <p>{selectedFlower.secretMessage || 'Picked especially for this bouquet.'}</p>
            </div>
          )}
        </div>

        <div className="bq-rx-tools" role="toolbar" aria-label="Bouquet view options">
          {(['front', 'angle', 'top'] as CameraPreset[]).map((p) => (
            <button
              key={p}
              type="button"
              className={`bq-rx-tool${cameraPreset === p ? ' is-on' : ''}`}
              onClick={() => setCameraPreset(p)}
            >
              {p === 'front' ? 'Front' : p === 'angle' ? 'Angle' : 'Top'}
            </button>
          ))}
          <button type="button" className={`bq-rx-tool${spinning ? ' is-on' : ''}`} onClick={() => setSpinning((v) => !v)}>
            <RotateCw size={14} /> {spinning ? 'Spinning' : 'Spin'}
          </button>
          <button type="button" className="bq-rx-tool" onClick={() => { setSelectedFlower(null); setReplayKey((k) => k + 1); }}>
            <Sparkles size={14} /> Replay
          </button>
          {bouquetData.audio_url && (
            <button
              type="button"
              className="bq-rx-tool"
              onClick={() => {
                setMuted((m) => !m);
                if (audioRef.current && audioRef.current.paused) {
                  void audioRef.current.play().catch(() => {});
                }
              }}
              aria-label={muted ? 'Unmute music' : 'Mute music'}
            >
              {muted ? <VolumeX size={14} /> : <Volume2 size={14} />} {muted ? 'Music off' : 'Music on'}
            </button>
          )}
          <button type="button" className="bq-rx-tool" onClick={handleSave}>
            <Download size={14} /> Save picture
          </button>
          <button type="button" className="bq-rx-tool" onClick={() => void handleShare()}>
            <Share2 size={14} /> Share
          </button>
        </div>
        <p className="bq-rx-hint">Drag to turn the bouquet. Tap a glowing bloom to open its note.</p>
      </section>

      <section className="bq-rx-body">
        <article
          className="bq-rx-card"
          style={{
            background: stationery.bgHex,
            borderColor: stationery.borderHex,
            color: stationery.id === 'midnight-gold' ? '#FFFFFF' : 'var(--bq-ink)',
          }}
        >
          <span className="bq-rx-card-kicker">Dedication card</span>
          <h2>{toName ? `Dear ${toName},` : 'For you,'}</h2>
          <p className="bq-rx-card-msg">{cfg.messages.dedication || 'Sent with love and gratitude.'}</p>
          <p className="bq-rx-card-sign">{fromName ? `With love, ${fromName}` : 'With love'}</p>
        </article>

        <div className="bq-rx-side">
          {noteFlowers.length > 0 && (
            <div className="bq-rx-panel">
              <div className="bq-rx-panel-head">
                <h3>Secret notes</h3>
                <span className="bq-rx-progress">
                  {foundCount} of {noteFlowers.length} found
                </span>
              </div>
              <div className="bq-rx-bar" aria-hidden="true">
                <span style={{ width: `${(foundCount / noteFlowers.length) * 100}%` }} />
              </div>
              <p className="bq-rx-panel-sub">Some flowers hide a message. Find them in the bouquet, or open one here.</p>
              <div className="bq-rx-chips">
                {noteFlowers.map((f, i) => (
                  <button
                    key={f.instanceId}
                    type="button"
                    className={`bq-rx-chip${foundNotes.has(f.instanceId) ? ' is-found' : ''}`}
                    onClick={() => selectFlower(f)}
                  >
                    {foundNotes.has(f.instanceId) ? '♥' : '✉'} Note {i + 1}
                  </button>
                ))}
              </div>
            </div>
          )}

          <div className="bq-rx-panel">
            <h3>What's in your bouquet</h3>
            <ul className="bq-rx-list">
              {varietyCounts.map(([name, n]) => (
                <li key={name}>
                  <span>{name}</span>
                  <strong>× {n}</strong>
                </li>
              ))}
              {cfg.addons.map((a) => (
                <li key={a.addonId}>
                  <span>{getAddonById(a.addonId)?.name || a.addonId}</span>
                  <strong>× {a.quantity}</strong>
                </li>
              ))}
            </ul>
            <p className="bq-rx-total">{cfg.flowers.length} flowers, picked one at a time.</p>
          </div>

          <Link to={ROUTES.bouquetCreate} className="bq-rx-cta">
            Send a bouquet back ♡
          </Link>
        </div>
      </section>

      {toast && <div className="bq-rx-toast" role="status">{toast}</div>}
    </div>
  );
};
