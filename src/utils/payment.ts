import { trackEvent } from './analytics';

export type PlanId = 'pro_card' | 'couple_bundle' | 'lifetime_vip';

export interface PlanInfo {
  id: PlanId;
  name: string;
  priceInr: number;
  badge: string;
  credits: number; // -1 for unlimited
  perks: string[];
}

export const PRO_PLANS: Record<PlanId, PlanInfo> = {
  pro_card: {
    id: 'pro_card',
    name: 'Keepsake Pro Pass',
    priceInr: 49,
    badge: 'Single Card',
    credits: 1,
    perks: [
      'Couple Photo custom color theme',
      'Multi-photo Polaroid memory gallery',
      'Proposal Cartoon + Secret PIN Lock',
    ],
  },
  couple_bundle: {
    id: 'couple_bundle',
    name: '5-Card Couple Pack',
    priceInr: 149,
    badge: 'Best Value · Save 40%',
    credits: 5,
    perks: [
      '5 Pro Keepsake passes (₹29/card)',
      'Valid for Anniversary, Bday, Sorry & more',
      'Priority short-link storage',
    ],
  },
  lifetime_vip: {
    id: 'lifetime_vip',
    name: 'Lifetime VIP Studio',
    priceInr: 299,
    badge: 'Unlimited',
    credits: -1,
    perks: [
      'Unlimited Pro cards & memories',
      'All future themes & mini-games unlocked',
      'VIP support on support@smoochpage.store',
    ],
  },
};

export interface ProLicense {
  plan: PlanId;
  orderId: string;
  paymentId: string;
  proToken: string;
  creditsLeft: number; // -1 for unlimited
  purchasedAt: number;
}

const LICENSE_KEY = 'ptrexx_pro_license_v1';

export function getProLicense(): ProLicense | null {
  try {
    const raw = localStorage.getItem(LICENSE_KEY);
    return raw ? (JSON.parse(raw) as ProLicense) : null;
  } catch {
    return null;
  }
}

export function saveProLicense(license: ProLicense): void {
  localStorage.setItem(LICENSE_KEY, JSON.stringify(license));
}

export function clearProLicense(): void {
  localStorage.removeItem(LICENSE_KEY);
}

export function loadRazorpayScript(): Promise<boolean> {
  return new Promise((resolve) => {
    if (typeof window === 'undefined') {
      resolve(false);
      return;
    }
    if ((window as unknown as { Razorpay?: unknown }).Razorpay) {
      resolve(true);
      return;
    }
    const script = document.createElement('script');
    script.src = 'https://checkout.razorpay.com/v1/checkout.js';
    script.async = true;
    script.onload = () => resolve(true);
    script.onerror = () => resolve(false);
    document.body.appendChild(script);
  });
}

interface CheckoutOptions {
  plan: PlanId;
  coupon?: string;
  customerName?: string;
  customerEmail?: string;
  onSuccess: (license: ProLicense) => void;
  onError: (msg: string) => void;
}

export async function startRazorpayCheckout({
  plan,
  coupon,
  customerName,
  customerEmail,
  onSuccess,
  onError,
}: CheckoutOptions): Promise<void> {
  const sdkLoaded = await loadRazorpayScript();
  if (!sdkLoaded) {
    onError('Could not load Razorpay Checkout. Please check your internet connection.');
    return;
  }

  let orderData: {
    order_id?: string;
    amount?: number;
    currency?: string;
    key_id?: string;
    label?: string;
    error?: string;
  };

  let activeEmail = customerEmail || '';
  if (!activeEmail) {
    try {
      const uRaw = localStorage.getItem('mohit_user_v1');
      if (uRaw) activeEmail = JSON.parse(uRaw).email || '';
    } catch {
      // ignore
    }
  }

  try {
    const res = await fetch('/api/razorpay-order.php', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ plan, user_email: activeEmail, ...(coupon ? { coupon } : {}) }),
    });
    orderData = await res.json();
    if (!res.ok || !orderData.order_id || !orderData.key_id) {
      onError(orderData.error || 'Server could not create payment order. Make sure Razorpay keys are configured.');
      return;
    }
  } catch {
    onError('Payment endpoint unreachable. Please test on live smoochpage.store or PHP server.');
    return;
  }

  const RazorpayCtor = (window as unknown as { Razorpay: new (opts: Record<string, unknown>) => { open: () => void } }).Razorpay;

  trackEvent('InitiateCheckout', {
    currency: 'INR',
    value: (orderData.amount || 4900) / 100,
    plan,
  });

  const rzp = new RazorpayCtor({
    key: orderData.key_id,
    amount: orderData.amount,
    currency: orderData.currency || 'INR',
    name: 'SmoochPage Studio',
    description: orderData.label || PRO_PLANS[plan].name,
    order_id: orderData.order_id,
    prefill: {
      name: customerName || '',
      email: customerEmail || '',
    },
    theme: {
      color: '#8E2F43',
    },
    handler: async (response: {
      razorpay_order_id: string;
      razorpay_payment_id: string;
      razorpay_signature: string;
    }) => {
      try {
        const verifyRes = await fetch('/api/razorpay-verify.php', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(response),
        });
        const verifyData = await verifyRes.json();
        if (!verifyRes.ok || !verifyData.verified) {
          onError(verifyData.error || 'Payment signature verification failed.');
          return;
        }
        const license: ProLicense = {
          plan,
          orderId: verifyData.order_id,
          paymentId: verifyData.payment_id,
          proToken: verifyData.pro_token,
          creditsLeft: PRO_PLANS[plan].credits,
          purchasedAt: Date.now(),
        };
        saveProLicense(license);
        try {
          const histRaw = localStorage.getItem('ptrexx_payment_history_v1');
          const hist = histRaw ? JSON.parse(histRaw) : [];
          hist.unshift({
            order_id: verifyData.order_id,
            payment_id: verifyData.payment_id,
            plan,
            amount_paise: orderData.amount || 4900,
            currency: 'INR',
            status: 'paid',
            created_at: Math.floor(Date.now() / 1000),
          });
          localStorage.setItem('ptrexx_payment_history_v1', JSON.stringify(hist.slice(0, 30)));
        } catch {
          // ignore
        }
        trackEvent('Purchase', {
          currency: 'INR',
          value: (orderData.amount || 4900) / 100,
          transaction_id: verifyData.payment_id,
          plan,
        });
        onSuccess(license);
      } catch {
        onError('Network error while verifying payment.');
      }
    },
  });

  rzp.open();
}
