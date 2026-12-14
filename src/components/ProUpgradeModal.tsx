import React, { useEffect, useState } from 'react';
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

interface ProUpgradeModalProps {
  open: boolean;
  initialPlan?: PlanId;
  templateSlug?: string;
  templateTitle?: string;
  templatePriceInr?: number;
  onClose: () => void;
  onUnlocked: (license: ProLicense) => void;
}

export const ProUpgradeModal: React.FC<ProUpgradeModalProps> = ({
  open,
  initialPlan = 'pro_card',
  templateSlug,
  templateTitle,
  templatePriceInr,
  onClose,
  onUnlocked,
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
  const [couponMsg, setCouponMsg] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [receipt, setReceipt] = useState<ProLicense | null>(null);

  useEffect(() => {
    if (user) {
      if (!name) setName(user.name || '');
      if (!email) setEmail(user.email || '');
    }
  }, [user, name, email]);

  if (!open) return null;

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

  const handleApplyCoupon = async () => {
    const code = couponInput.trim().toUpperCase();
    if (!code) return;
    setCouponMsg(null);
    try {
      const res = await fetch('/api/admin.php?action=validate_coupon', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ code }),
      });
      const data = await res.json();
      if (res.ok && data.valid && data.coupon) {
        setAppliedCoupon(data.coupon);
        setCouponMsg(`✅ ${data.coupon.code} applied!`);
        sound.playFlip();
      } else {
        setAppliedCoupon(null);
        setCouponMsg('❌ Invalid coupon code');
      }
    } catch {
      setAppliedCoupon(null);
      setCouponMsg('❌ Could not validate coupon');
    }
  };

  const handlePay = async () => {
    if (loading) return;
    if (!user) {
      onClose();
      navigate(`/mohit/auth?next=${encodeURIComponent(window.location.pathname + window.location.search)}`);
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
      customerName: (name || user.name).trim(),
      customerEmail: (email || user.email).trim(),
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
        setError(msg);
      },
    });
  };

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-card pro-checkout-modal" onClick={(e) => e.stopPropagation()}>
        <div className="modal-head">
          <h3>
            <Sparkles size={17} style={{ verticalAlign: 'middle', marginRight: 6 }} />
            {isTemplatePurchase ? `Unlock ${templateTitle || 'Template'}` : 'Unlock SmoochPage Pro'}
          </h3>
          <button type="button" className="modal-close" aria-label="Close" onClick={onClose}>
            <X size={16} />
          </button>
        </div>

        <div className="modal-body">
          {receipt ? (
            <div className="pro-receipt-box">
              <CheckCircle2 size={36} color="#15803D" />
              <h4>Payment Verified! Pro Unlocked 🎉</h4>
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
              <button type="button" className="btn-primary" onClick={onClose}>
                Continue Building Card →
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
                      {subPreview?.eligible && !appliedCoupon ? (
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
                  Sign in with Google or Email first so your Pro credits are saved safely to your account.
                </p>
              )}

              <div className="pro-form-row">
                <input
                  type="text"
                  placeholder="Your name (optional)"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                />
                <input
                  type="email"
                  placeholder="Email for receipt (optional)"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                />
              </div>

              <div className="pro-coupon-row">
                <input
                  type="text"
                  placeholder="Promo code (e.g. LOVE20)"
                  value={couponInput}
                  onChange={(e) => setCouponInput(e.target.value)}
                />
                <button type="button" className="btn-soft" onClick={handleApplyCoupon}>
                  Apply
                </button>
              </div>
              {couponMsg && <p className="pro-coupon-msg">{couponMsg}</p>}

              {error && <p className="pro-error-msg">{error}</p>}

              <button
                type="button"
                className="btn-primary pro-pay-btn"
                disabled={loading}
                onClick={handlePay}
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
};
