import React, { useState } from 'react';
import { Check, CheckCircle2, Lock, ShieldCheck, Sparkles, X } from 'lucide-react';
import {
  PRO_PLANS,
  startRazorpayCheckout,
  type PlanId,
  type ProLicense,
} from '../utils/payment';
import { sound } from '../utils/sound';

interface ProUpgradeModalProps {
  open: boolean;
  initialPlan?: PlanId;
  onClose: () => void;
  onUnlocked: (license: ProLicense) => void;
}

export const ProUpgradeModal: React.FC<ProUpgradeModalProps> = ({
  open,
  initialPlan = 'pro_card',
  onClose,
  onUnlocked,
}) => {
  const [selectedPlan, setSelectedPlan] = useState<PlanId>(initialPlan);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [couponInput, setCouponInput] = useState('');
  const [appliedCoupon, setAppliedCoupon] = useState<{ code: string; type: 'percent' | 'flat'; value: number } | null>(null);
  const [couponMsg, setCouponMsg] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [receipt, setReceipt] = useState<ProLicense | null>(null);

  if (!open) return null;

  const basePrice = PRO_PLANS[selectedPlan].priceInr;
  const finalPrice = appliedCoupon
    ? appliedCoupon.type === 'percent'
      ? Math.max(1, Math.round(basePrice * (1 - appliedCoupon.value / 100)))
      : Math.max(1, basePrice - appliedCoupon.value)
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
      if (code === 'LOVE20') {
        setAppliedCoupon({ code: 'LOVE20', type: 'percent', value: 20 });
        setCouponMsg('✅ LOVE20 applied (20% off)!');
      } else {
        setCouponMsg('❌ Could not validate coupon');
      }
    }
  };

  const handlePay = async () => {
    sound.playTap();
    setLoading(true);
    setError(null);
    await startRazorpayCheckout({
      plan: selectedPlan,
      coupon: appliedCoupon?.code,
      customerName: name.trim(),
      customerEmail: email.trim(),
      onSuccess: (license) => {
        setLoading(false);
        setReceipt(license);
        sound.playCelebration();
        onUnlocked(license);
      },
      onError: (msg) => {
        setLoading(false);
        setError(msg);
      },
    });
    setLoading(false);
  };

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-card pro-checkout-modal" onClick={(e) => e.stopPropagation()}>
        <div className="modal-head">
          <h3>
            <Sparkles size={17} style={{ verticalAlign: 'middle', marginRight: 6 }} />
            Unlock SmoochPage Pro
          </h3>
          <button type="button" className="modal-close" aria-label="Close" onClick={onClose}>
            <X size={18} />
          </button>
        </div>

        {receipt ? (
          <div className="receipt-box">
            <CheckCircle2 size={38} color="#1E6B4B" />
            <h4>Payment Verified! 🎉</h4>
            <p>
              <strong>{PRO_PLANS[receipt.plan].name}</strong> is now active.
            </p>
            <div className="receipt-meta">
              <div>Order ID: <code>{receipt.orderId}</code></div>
              <div>Payment ID: <code>{receipt.paymentId}</code></div>
            </div>
            <button type="button" className="btn primary full" onClick={onClose}>
              Start Creating Pro Cards 💌
            </button>
          </div>
        ) : (
          <>
            <div className="plan-select-list">
              {(Object.keys(PRO_PLANS) as PlanId[]).map((pid) => {
                const p = PRO_PLANS[pid];
                const active = selectedPlan === pid;
                return (
                  <button
                    key={pid}
                    type="button"
                    className={`plan-opt ${active ? 'active' : ''}`}
                    onClick={() => {
                      sound.playTap();
                      setSelectedPlan(pid);
                    }}
                  >
                    <div className="plan-opt-top">
                      <div>
                        <strong>{p.name}</strong>
                        <span className="plan-badge-mini">{p.badge}</span>
                      </div>
                      <div className="plan-price">₹{p.priceInr}</div>
                    </div>
                    <ul className="plan-perks">
                      {p.perks.map((perk, idx) => (
                        <li key={idx}>
                          <Check size={12} /> {perk}
                        </li>
                      ))}
                    </ul>
                  </button>
                );
              })}
            </div>

            <div className="checkout-inputs">
              <input
                type="text"
                placeholder="Your Name (optional)"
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

            <div className="inline-add-row" style={{ marginBottom: 8 }}>
              <input
                type="text"
                placeholder="Promo code (e.g. LOVE20)"
                value={couponInput}
                onChange={(e) => setCouponInput(e.target.value.toUpperCase())}
              />
              <button type="button" className="mini-add-btn wide" onClick={handleApplyCoupon}>
                Apply
              </button>
            </div>
            {couponMsg && <p className="legal-sub" style={{ marginBottom: 8 }}>{couponMsg}</p>}

            {error && <p className="pin-err-msg" style={{ marginBottom: 8 }}>{error}</p>}

            <button
              type="button"
              className="btn primary full big-cta"
              onClick={handlePay}
              disabled={loading}
            >
              <Lock size={15} />
              <span>
                {loading
                  ? 'Opening Razorpay...'
                  : `Pay ₹${finalPrice} via Razorpay`}
              </span>
            </button>

            <div className="rzp-trust-bar">
              <ShieldCheck size={13} />
              <span>Secured by Razorpay · UPI, Cards, NetBanking &amp; Wallets</span>
            </div>
          </>
        )}
      </div>
    </div>
  );
};
