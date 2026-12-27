import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useNavigate } from 'react-router-dom';
import { Check, CheckCircle2, Gift, Lock, ShieldCheck, X } from 'lucide-react';
import { updateUserPhone, useAuth } from '../lib/auth';
import {
  computeSubscriptionDiscountPreview,
  loadRazorpayScript,
  PRO_PLANS,
  startRazorpayCheckout,
  SUBSCRIPTION_PLANS,
  useEntitlements,
  type PlanId,
  type ProLicense,
  type SubscriptionPlanId,
  type UserEntitlements,
} from '../utils/payment';
import { sound } from '../utils/sound';
import { authPath } from '../routes';

interface ProUpgradeModalProps {
  open: boolean;
  initialPlan?: PlanId;
  subscriptionPlan?: SubscriptionPlanId | null;
  templateSlug?: string;
  templateTitle?: string;
  templatePriceInr?: number;
  onClose: () => void;
  onUnlocked: (license: ProLicense, entitlements?: UserEntitlements) => void;
  onContinue?: () => void;
}

export const ProUpgradeModal: React.FC<ProUpgradeModalProps> = ({
  open,
  initialPlan = 'pro_card',
  subscriptionPlan = null,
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
  const isSubscriptionPurchase = Boolean(!isTemplatePurchase && subscriptionPlan && subscriptionPlan in SUBSCRIPTION_PLANS);
  const [selectedPlan, setSelectedPlan] = useState<'pro_card' | 'couple_bundle' | 'lifetime_vip'>(
    initialPlan === 'couple_bundle' || initialPlan === 'lifetime_vip' ? initialPlan : 'pro_card'
  );
  const [phone, setPhone] = useState('');
  const [couponInput, setCouponInput] = useState('');
  const [appliedCoupon, setAppliedCoupon] = useState<{ code: string; type: 'percent' | 'flat'; value: number } | null>(null);
  const [couponMsg, setCouponMsg] = useState<{ text: string; ok: boolean } | null>(null);
  const [couponBusy, setCouponBusy] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [receipt, setReceipt] = useState<ProLicense | null>(null);
  const wasOpenRef = useRef(false);

  // Reset transient checkout state cleanly on every fresh open and prefill once per open
  // so users can clear Phone completely without values snapping back.
  useEffect(() => {
    if (open && !wasOpenRef.current) {
      void loadRazorpayScript();
      setSelectedPlan(
        initialPlan === 'couple_bundle' || initialPlan === 'lifetime_vip' ? initialPlan : 'pro_card'
      );
      setPhone((user?.phone || '').replace(/\D+/g, '').slice(-10));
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

  const activeSubPlan = isSubscriptionPurchase && subscriptionPlan ? SUBSCRIPTION_PLANS[subscriptionPlan] : null;
  const basePrice = isTemplatePurchase
    ? (templatePriceInr as number)
    : activeSubPlan
      ? activeSubPlan.price_inr
      : PRO_PLANS[selectedPlan].priceInr;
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

    const cleanPhone = phone.replace(/\D+/g, '').slice(-10);
    if (cleanPhone.length !== 10) {
      setError('Please enter a valid 10-digit phone number.');
      return;
    }

    sound.playTap();
    setLoading(true);
    setError(null);

    if (cleanPhone !== (user.phone || '').replace(/\D+/g, '').slice(-10)) {
      // Non-blocking: never delay opening Razorpay Checkout waiting for profile phone save
      void updateUserPhone(cleanPhone).catch(() => {
        // Ignore profile phone update failures during checkout
      });
    }

    await startRazorpayCheckout({
      plan: isTemplatePurchase ? 'template' : activeSubPlan ? activeSubPlan.plan_code : selectedPlan,
      purchaseType: isTemplatePurchase ? 'template' : activeSubPlan ? 'subscription' : 'legacy_plan',
      coupon: appliedCoupon?.code,
      templateSlug,
      customerName: (user.name || '').trim(),
      customerEmail: (user.email || '').trim(),
      customerPhone: cleanPhone,
      onSuccess: (license, latestEntitlements) => {
        setLoading(false);
        setReceipt(license);
        sound.playCelebration();
        onUnlocked(license, latestEntitlements);
      },
      onCancel: () => {
        setLoading(false);
        setError('Payment was cancelled. No amount was charged — your draft is still saved.');
      },
      onError: (msg) => {
        setLoading(false);
        setError(msg || 'Payment verification failed. Your draft is saved — please do not pay again if an amount was debited.');
      },
    });
  };

  const cleanPhoneDigits = phone.replace(/\D+/g, '').slice(-10);
  const phoneValid = cleanPhoneDigits.length === 10;
  const savings = Math.max(0, Number((basePrice - finalPrice).toFixed(2)));
  const perksList = isTemplatePurchase
    ? [
        `A private ${templateTitle || 'gift'} page you can customise`,
        'Opens on any phone, no app needed',
        'Permanent ownership — stays live forever',
      ]
    : activeSubPlan
      ? [
          `${activeSubPlan.discount_percent}% off individual paid templates`,
          `Up to ${activeSubPlan.monthly_redemption_limit} discounted purchases / month`,
          'Published recipient cards stay live permanently',
        ]
      : PRO_PLANS[selectedPlan].perks;

  const modalContent = (
    <div className="modal-backdrop" onClick={handleRequestClose}>
      <div
        className="modal-card pro-checkout-modal sp-co-modal sp-co-split-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="pro-modal-title"
        aria-busy={loading}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="sp-co-split">
          {/* Left Panel: Gift Summary & Included Benefits */}
          <div className="sp-co-left">
            <div className="sp-co-gift-head">
              <div className="sp-co-gift-icon" aria-hidden="true">
                <Gift size={20} />
              </div>
              <div className="sp-co-gift-titles">
                <span className="sp-co-gift-kicker">
                  {isTemplatePurchase ? 'Your gift' : activeSubPlan ? 'Monthly Membership' : 'SmoochPage Pass'}
                </span>
                <h4 className="sp-co-gift-name">
                  {isTemplatePurchase
                    ? templateTitle || templateSlug
                    : activeSubPlan
                      ? activeSubPlan.name
                      : PRO_PLANS[selectedPlan].name}
                </h4>
              </div>
            </div>

            <div className="sp-co-benefits-card">
              {perksList.map((perk) => (
                <div key={perk} className="sp-co-benefit-row">
                  <span className="sp-co-check-circle" aria-hidden="true">
                    <Check size={12} strokeWidth={3} />
                  </span>
                  <span>{perk}</span>
                </div>
              ))}
            </div>

            {user && (
              <div className="sp-co-account-summary">
                <span className="sp-co-account-label">Account &amp; receipt</span>
                <strong>{user.name}</strong>
                <span>{user.email}</span>
              </div>
            )}
          </div>

          {/* Right Panel: Payment */}
          <div className="sp-co-right">
            <div className="sp-co-right-head">
              <h3 id="pro-modal-title" className="sp-co-pay-heading">
                Payment
              </h3>
              <button
                type="button"
                className="sp-co-close"
                aria-label="Close"
                disabled={loading}
                onClick={handleRequestClose}
              >
                <X size={16} />
              </button>
            </div>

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
                      : activeSubPlan
                        ? `${activeSubPlan.name} (Monthly Membership)`
                        : receipt.plan in PRO_PLANS
                          ? PRO_PLANS[receipt.plan as keyof typeof PRO_PLANS].name
                          : receipt.plan}
                  </strong>
                </p>
                <p className="pro-receipt-id">Payment ID: {receipt.paymentId}</p>
                <button
                  type="button"
                  className="sp-co-pay-btn"
                  onClick={() => (onContinue ? onContinue() : onClose())}
                >
                  {onContinue ? 'Continue →' : 'Done'}
                </button>
              </div>
            ) : (
              <div className="sp-co-right-body">
                {!isTemplatePurchase && !isSubscriptionPurchase && (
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

                <div className="sp-co-price-card">
                  <div className="sp-co-price-top">
                    <span className="sp-co-offer-label">
                      {appliedCoupon
                        ? `Promo ${appliedCoupon.code} applied`
                        : activeSubPlan
                          ? 'Monthly Creator Membership'
                          : subPreview?.eligible
                            ? `${entitlements.subscription?.name} · ${entitlements.subscription?.discount_percent}% off`
                            : 'One-time · Permanent access'}
                    </span>
                    {savings > 0 && (
                      <span className="sp-co-offer-save">
                        <s>₹{basePrice}</s> −₹{savings}
                      </span>
                    )}
                  </div>
                  <div className="sp-co-price-bottom">
                    <span className="sp-co-topay-label">To pay</span>
                    <span className="sp-co-topay-amount">₹{finalPrice}</span>
                  </div>
                  {entitlements.subscription && !appliedCoupon && !subPreview?.eligible && (
                    <div className="sp-co-sub-note">
                      {subPreview?.reason === 'redemptions_exhausted'
                        ? 'Monthly discounted limit reached — catalog price applies.'
                        : subPreview?.reason === 'cap_reached'
                          ? 'Monthly discount cap reached — catalog price applies.'
                          : 'Standard catalog price applies.'}
                    </div>
                  )}
                </div>

                {!user && (
                  <p className="pro-error-msg" style={{ background: '#FFF7ED', color: '#9A3412', borderColor: '#FED7AA' }}>
                    Sign in with Google or Email first so your purchase is saved safely to your account.
                  </p>
                )}

                <label className="sp-co-field">
                  <span>Your phone number</span>
                  <div className={`sp-co-phone-wrap ${phoneValid ? 'valid' : ''}`}>
                    <span className="sp-co-country">+91</span>
                    <input
                      type="tel"
                      inputMode="numeric"
                      autoComplete="tel-national"
                      placeholder="10-digit mobile number"
                      value={phone}
                      disabled={loading}
                      onChange={(e) => setPhone(e.target.value.replace(/\D+/g, '').slice(0, 10))}
                    />
                    {phoneValid && <Check size={16} color="#16A34A" className="sp-co-phone-ok" />}
                  </div>
                </label>

                <form className="sp-co-promo-row" onSubmit={(e) => void handleApplyCoupon(e)}>
                  <input
                    type="text"
                    placeholder="Promo code (optional)"
                    aria-label="Promo code"
                    value={couponInput}
                    disabled={loading || couponBusy}
                    onChange={(e) => setCouponInput(e.target.value.toUpperCase().replace(/[^A-Z0-9_-]/g, '').slice(0, 32))}
                  />
                  <button
                    type="submit"
                    className="sp-co-apply-btn"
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
                  className="sp-co-pay-btn"
                  disabled={loading}
                  onClick={() => void handlePay()}
                >
                  <Lock size={15} />
                  <span>
                    {!user
                      ? 'Sign in to Continue →'
                      : loading
                      ? 'Opening Razorpay…'
                      : `Pay ₹${finalPrice} securely`}
                  </span>
                </button>

                <p className="sp-co-trust">
                  <ShieldCheck size={13} color="#16A34A" />
                  <span>Secure payment · Link in seconds · Permanent access</span>
                </p>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );

  return typeof document !== 'undefined'
    ? createPortal(modalContent, document.body)
    : modalContent;
};
