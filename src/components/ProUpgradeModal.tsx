import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useNavigate } from 'react-router-dom';
import { Check, CheckCircle2, Lock, ShieldCheck, Sparkles, X } from 'lucide-react';
import { useAuth } from '../lib/auth';
import {
  computeSubscriptionDiscountPreview,
  PRO_PLANS,
  startRazorpayCheckout,
  useEntitlements,
  type PlanId,
  type ProLicense,
} from '../utils/payment';
import { sound } from '../utils/sound';
import { authPath } from '../routes';

interface ProUpgradeModalProps {
  open: boolean;
  initialPlan?: PlanId;
  templateSlug?: string;
  templateTitle?: string;
  templatePriceInr?: number;
  onClose: () => void;
  onUnlocked: (license: ProLicense) => void;
  onContinue?: () => void;
}

export const ProUpgradeModal: React.FC<ProUpgradeModalProps> = ({
  open,
  initialPlan = 'pro_card',
  templateSlug,
  templateTitle,
  templatePriceInr,
  onClose,
  onUnlocked,
  onContinue,
}) => {
  const navigate = useNavigate();
  const { user } = useAuth();
  const entitlements = useEntitlements();
  const isTemplatePurchase = Boolean(templateSlug && templatePriceInr && templatePriceInr > 0);
  const [selectedPlan, setSelectedPlan] = useState<'pro_card' | 'couple_bundle' | 'lifetime_vip'>(
    initialPlan === 'couple_bundle' || initialPlan === 'lifetime_vip' ? initialPlan : 'pro_card'
  );
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [couponInput, setCouponInput] = useState('');
  const [appliedCoupon, setAppliedCoupon] = useState<{ code: string; type: 'percent' | 'flat'; value: number } | null>(null);
  const [couponMsg, setCouponMsg] = useState<{ text: string; ok: boolean } | null>(null);
  const [couponBusy, setCouponBusy] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [receipt, setReceipt] = useState<ProLicense | null>(null);
  const wasOpenRef = useRef(false);

  // Reset transient checkout state cleanly on every fresh open and prefill once per open
  // so users can clear Name/Email completely without values snapping back.
  useEffect(() => {
    if (open && !wasOpenRef.current) {
      setSelectedPlan(
        initialPlan === 'couple_bundle' || initialPlan === 'lifetime_vip' ? initialPlan : 'pro_card'
      );
      setName(user?.name || '');
      setEmail(user?.email || '');
      setCouponInput('');
      setAppliedCoupon(null);
      setCouponMsg(null);
      setCouponBusy(false);
      setLoading(false);
      setError(null);
      setReceipt(null);
    }
    wasOpenRef.current = open;
  }, [open, initialPlan, user]);

  // Escape key closes modal unless payment is actively processing
  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !loading) {
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, loading, onClose]);

  if (!open) return null;

  const handleRequestClose = () => {
    if (loading) return;
    onClose();
  };

  const basePrice = isTemplatePurchase ? (templatePriceInr as number) : PRO_PLANS[selectedPlan].priceInr;
  const subPreview = isTemplatePurchase
    ? computeSubscriptionDiscountPreview(basePrice, entitlements.subscription)
    : null;
  const finalPrice = appliedCoupon
    ? appliedCoupon.type === 'percent'
      ? Math.max(1, Math.round(basePrice * (1 - appliedCoupon.value / 100)))
      : Math.max(1, basePrice - appliedCoupon.value)
    : subPreview && subPreview.eligible
      ? Number((subPreview.finalPaise / 100).toFixed(2))
      : basePrice;

  const handleApplyCoupon = async (e?: React.FormEvent) => {
    e?.preventDefault();
    if (loading || couponBusy) return;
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
        body: JSON.stringify({ code, amount_inr: basePrice }),
      });
      const data = await res.json().catch(() => null);
      if (res.ok && data?.valid && data?.coupon) {
        setAppliedCoupon(data.coupon);
        setCouponMsg({ text: `${data.coupon.code} applied!`, ok: true });
        sound.playFlip();
      } else {
        setAppliedCoupon(null);
        setCouponMsg({ text: data?.error || 'Invalid or inactive coupon code.', ok: false });
      }
    } catch {
      setAppliedCoupon(null);
      setCouponMsg({ text: 'Could not validate coupon. Please try again.', ok: false });
    } finally {
      setCouponBusy(false);
    }
  };

  const handleRemoveCoupon = () => {
    if (loading) return;
    setAppliedCoupon(null);
    setCouponInput('');
    setCouponMsg(null);
  };

  const handlePay = async () => {
    if (loading) return;
    if (!user) {
      onClose();
      navigate(authPath({ next: window.location.pathname + window.location.search }));
      return;
    }

    sound.playTap();
    setLoading(true);
    setError(null);

    await startRazorpayCheckout({
      plan: isTemplatePurchase ? 'template' : selectedPlan,
      purchaseType: isTemplatePurchase ? 'template' : 'legacy_plan',
      coupon: appliedCoupon?.code,
      templateSlug,
      customerName: name.trim(),
      customerEmail: email.trim(),
      onSuccess: (license) => {
        setLoading(false);
        setReceipt(license);
        sound.playCelebration();
        onUnlocked(license);
      },
      onCancel: () => {
        setLoading(false);
        setError('Payment was cancelled. No amount was charged.');
      },
      onError: (msg) => {
        setLoading(false);
        setError(msg || 'Payment verification failed. Please contact support if charged.');
      },
    });
  };

  const modalContent = (
    <div className="modal-backdrop" onClick={handleRequestClose}>
      <div
        className="modal-card pro-checkout-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="pro-modal-title"
        aria-busy={loading}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="modal-head">
          <h3 id="pro-modal-title">
            <Sparkles size={17} style={{ verticalAlign: 'middle', marginRight: 6 }} />
            {isTemplatePurchase ? `Unlock ${templateTitle || 'Template'}` : 'Unlock SmoochPage Pro'}
          </h3>
          <button
            type="button"
            className="modal-close"
            aria-label="Close"
            disabled={loading}
            onClick={handleRequestClose}
          >
            <X size={16} />
          </button>
        </div>

        <div className="modal-body">
          {receipt ? (
            <div className="pro-receipt-box">
              <CheckCircle2 size={36} color="#15803D" />
              <h4>
                {isTemplatePurchase
                  ? 'Payment Verified! Template Unlocked'
                  : 'Payment Verified! Pro Unlocked'}
              </h4>
              <p>
                Unlocked:{' '}
                <strong>
                  {isTemplatePurchase
                    ? `${templateTitle || templateSlug} (Permanent Ownership)`
                    : receipt.plan in PRO_PLANS
                      ? PRO_PLANS[receipt.plan as keyof typeof PRO_PLANS].name
                      : receipt.plan}
                </strong>
              </p>
              <p className="pro-receipt-id">Payment ID: {receipt.paymentId}</p>
              <button
                type="button"
                className="btn-primary"
                onClick={() => (onContinue ? onContinue() : onClose())}
              >
                {onContinue ? 'Continue →' : 'Done'}
              </button>
            </div>
          ) : (
            <>
              {isTemplatePurchase ? (
                <div className="pro-plan-grid" style={{ gridTemplateColumns: '1fr' }}>
                  <div className="pro-plan-card active" style={{ textAlign: 'left', cursor: 'default' }}>
                    <span className="pro-plan-badge">Permanent Ownership · Never Expires</span>
                    <strong>{templateTitle || templateSlug}</strong>
                    <span className="pro-plan-price">
                      {(subPreview?.eligible && !appliedCoupon) || appliedCoupon ? (
                        <>
                          <s style={{ opacity: 0.55, marginRight: 6, fontSize: 13 }}>₹{basePrice}</s>
                          ₹{finalPrice}
                        </>
                      ) : (
                        <>₹{basePrice}</>
                      )}
                    </span>
                    {entitlements.subscription && (
                      <div style={{ fontSize: 12, marginTop: 6, color: '#64748B' }}>
                        {appliedCoupon
                          ? `Promotional coupon applied (cannot stack with ${entitlements.subscription.name} discount).`
                          : subPreview?.eligible
                            ? `${entitlements.subscription.name}: ${entitlements.subscription.discount_percent}% off (${entitlements.subscription.redemptions_remaining} redemptions left)`
                            : subPreview?.reason === 'redemptions_exhausted'
                              ? 'Monthly discounted-purchase limit reached — normal catalog price applies.'
                              : subPreview?.reason === 'cap_reached'
                                ? 'Monthly maximum discount cap reached — normal catalog price applies.'
                                : 'Normal catalog price applies.'}
                      </div>
                    )}
                  </div>
                </div>
              ) : (
                <div className="pro-plan-grid">
                  {(['pro_card', 'couple_bundle', 'lifetime_vip'] as const).map((planId) => {
                    const p = PRO_PLANS[planId];
                    const active = selectedPlan === planId;
                    return (
                      <button
                        key={planId}
                        type="button"
                        className={`pro-plan-card ${active ? 'active' : ''}`}
                        disabled={loading}
                        onClick={() => setSelectedPlan(planId)}
                      >
                        <span className="pro-plan-badge">{p.badge}</span>
                        <strong>{p.name}</strong>
                        <span className="pro-plan-price">₹{p.priceInr}</span>
                      </button>
                    );
                  })}
                </div>
              )}

              <ul className="pro-perks-list">
                {(isTemplatePurchase
                  ? [
                      'One-time payment — no recurring subscription required',
                      'Permanent ownership of this template on your account',
                      'Published recipient links stay live permanently',
                    ]
                  : PRO_PLANS[selectedPlan].perks
                ).map((perk) => (
                  <li key={perk}>
                    <Check size={14} color="#8E2F43" />
                    <span>{perk}</span>
                  </li>
                ))}
              </ul>

              {!user && (
                <p className="pro-error-msg" style={{ background: '#FFF7ED', color: '#9A3412', borderColor: '#FED7AA' }}>
                  Sign in with Google or Email first so your purchase is saved safely to your account.
                </p>
              )}

              <div className="pro-form-row">
                <input
                  type="text"
                  placeholder="Your name (optional)"
                  aria-label="Your name"
                  value={name}
                  disabled={loading}
                  onChange={(e) => setName(e.target.value)}
                />
                <input
                  type="email"
                  placeholder="Receipt email (optional)"
                  aria-label="Email for receipt"
                  value={email}
                  disabled={loading}
                  onChange={(e) => setEmail(e.target.value)}
                />
              </div>

              <form className="pro-coupon-row" onSubmit={(e) => void handleApplyCoupon(e)}>
                <input
                  type="text"
                  placeholder="Promo code (e.g. LOVE20)"
                  aria-label="Promo code"
                  value={couponInput}
                  disabled={loading || couponBusy}
                  onChange={(e) => setCouponInput(e.target.value.toUpperCase().replace(/[^A-Z0-9_-]/g, '').slice(0, 32))}
                />
                <button
                  type="submit"
                  className="btn-soft"
                  disabled={loading || couponBusy || !couponInput.trim()}
                >
                  {couponBusy ? 'Checking…' : 'Apply'}
                </button>
              </form>
              {couponMsg && (
                <div className={`pro-coupon-msg ${couponMsg.ok ? 'ok' : 'err'}`} role="status">
                  <span>{couponMsg.text}</span>
                  {appliedCoupon && (
                    <button
                      type="button"
                      className="pro-coupon-remove"
                      disabled={loading}
                      onClick={handleRemoveCoupon}
                      aria-label={`Remove coupon ${appliedCoupon.code}`}
                    >
                      <X size={11} /> Remove
                    </button>
                  )}
                </div>
              )}

              {error && (
                <p className="pro-error-msg" role="alert">
                  {error}
                </p>
              )}

              <button
                type="button"
                className="btn-primary pro-pay-btn"
                disabled={loading}
                onClick={() => void handlePay()}
              >
                <Lock size={15} />
                <span>
                  {!user
                    ? 'Sign in to Continue →'
                    : loading
                    ? 'Processing Payment…'
                    : `Pay ₹${finalPrice} via UPI / Card (Razorpay)`}
                </span>
              </button>

              <p className="pro-trust-line">
                <ShieldCheck size={13} />
                <span>100% Secure Razorpay Checkout · Instant UPI, GPay, PhonePe &amp; Cards</span>
              </p>
            </>
          )}
        </div>
      </div>
    </div>
  );

  return typeof document !== 'undefined'
    ? createPortal(modalContent, document.body)
    : modalContent;
};
