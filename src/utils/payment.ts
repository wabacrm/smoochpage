import { stage } from './funnel';
import { useEffect, useState } from 'react';
import { apiRequest, ApiError } from '../lib/api';
import { subscribeAuth } from '../lib/auth';
import { trackConfirmedPurchase, trackEvent } from './analytics';

export type PlanId = 'pro_card' | 'couple_bundle' | 'lifetime_vip' | 'template' | 'creator_starter' | 'creator_pro' | 'creator_premium';
export type SubscriptionPlanId = 'creator_starter' | 'creator_pro' | 'creator_premium';

export interface SubscriptionPlanInfo {
  plan_code: SubscriptionPlanId;
  name: string;
  price_inr: number;
  billing_interval: 'monthly';
  discount_percent: number;
  monthly_redemption_limit: number;
  monthly_discount_cap_inr: number | null;
}

export const SUBSCRIPTION_PLANS: Record<SubscriptionPlanId, SubscriptionPlanInfo> = {
  creator_starter: {
    plan_code: 'creator_starter',
    name: 'Creator Starter',
    price_inr: 99,
    billing_interval: 'monthly',
    discount_percent: 15,
    monthly_redemption_limit: 5,
    monthly_discount_cap_inr: null,
  },
  creator_pro: {
    plan_code: 'creator_pro',
    name: 'Creator Pro',
    price_inr: 249,
    billing_interval: 'monthly',
    discount_percent: 20,
    monthly_redemption_limit: 20,
    monthly_discount_cap_inr: null,
  },
  creator_premium: {
    plan_code: 'creator_premium',
    name: 'Creator Premium',
    price_inr: 599,
    billing_interval: 'monthly',
    discount_percent: 25,
    monthly_redemption_limit: 75,
    monthly_discount_cap_inr: null,
  },
};

export interface PlanInfo {
  id: PlanId;
  name: string;
  priceInr: number;
  badge: string;
  credits: number; // -1 for unlimited
  perks: string[];
}

export const PRO_PLANS: Record<'pro_card' | 'couple_bundle' | 'lifetime_vip', PlanInfo> = {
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

export interface PurchaseRecord {
  id: string;
  order_id: string;
  plan: PlanId;
  template_slug?: string | null;
  credits_total: number;
  credits_remaining: number;
  status: string;
  created_at: number;
}

export interface OwnedTemplateRecord {
  template_slug: string;
  template_key: string;
  order_id: string;
  source: string;
  granted_at: number;
}

export interface SubscriptionStatusRecord {
  id: string;
  plan_code: SubscriptionPlanId;
  name: string;
  status: 'active' | 'cancelled' | 'expired' | 'refunded';
  discount_percent: number;
  monthly_redemption_limit: number;
  redemptions_used: number;
  redemptions_remaining: number;
  monthly_discount_cap_paise: number;
  discount_used_paise: number;
  discount_remaining_paise: number;
  cap_configured: boolean;
  cycle_start: number;
  cycle_end: number;
}

export interface DiscountPreview {
  originalPaise: number;
  discountPaise: number;
  finalPaise: number;
  eligible: boolean;
  reason?: 'no_subscription' | 'cap_not_configured' | 'redemptions_exhausted' | 'cap_reached';
}

export function computeSubscriptionDiscountPreview(
  priceInr: number,
  subscription?: SubscriptionStatusRecord | null
): DiscountPreview {
  const originalPaise = Math.max(0, Math.round(priceInr * 100));
  if (originalPaise <= 0 || !subscription || subscription.status !== 'active') {
    return { originalPaise, discountPaise: 0, finalPaise: originalPaise, eligible: false, reason: 'no_subscription' };
  }
  if (!subscription.cap_configured || subscription.monthly_discount_cap_paise <= 0) {
    return { originalPaise, discountPaise: 0, finalPaise: originalPaise, eligible: false, reason: 'cap_not_configured' };
  }
  if (subscription.redemptions_remaining <= 0) {
    return { originalPaise, discountPaise: 0, finalPaise: originalPaise, eligible: false, reason: 'redemptions_exhausted' };
  }
  if (subscription.discount_remaining_paise <= 0) {
    return { originalPaise, discountPaise: 0, finalPaise: originalPaise, eligible: false, reason: 'cap_reached' };
  }
  const rawDiscount = Math.round((originalPaise * subscription.discount_percent) / 100);
  const maxAllowed = Math.max(0, originalPaise - 100);
  const discountPaise = Math.min(rawDiscount, subscription.discount_remaining_paise, maxAllowed);
  return {
    originalPaise,
    discountPaise,
    finalPaise: Math.max(100, originalPaise - discountPaise),
    eligible: discountPaise > 0,
  };
}

export interface UserEntitlements {
  is_pro: boolean;
  has_unlimited: boolean;
  credits_remaining: number; // -1 for unlimited
  active_purchases: PurchaseRecord[];
  owned_templates?: OwnedTemplateRecord[];
  subscription?: SubscriptionStatusRecord | null;
}

export interface ProLicense {
  plan: PlanId;
  orderId: string;
  paymentId: string;
  purchaseId?: string;
  creditsLeft: number;
  purchasedAt: number;
}

const EMPTY_ENTITLEMENTS: UserEntitlements = {
  is_pro: false,
  has_unlimited: false,
  credits_remaining: 0,
  active_purchases: [],
  owned_templates: [],
  subscription: null,
};

// Clear any legacy localStorage payment caches
function purgeLegacyPaymentStorage(): void {
  try {
    localStorage.removeItem('ptrexx_pro_license_v1');
    localStorage.removeItem('ptrexx_payment_history_v1');
  } catch {
    // ignore
  }
}

let cachedEntitlements: UserEntitlements = EMPTY_ENTITLEMENTS;
const entitlementListeners = new Set<(next: UserEntitlements) => void>();
let authWatcherAttached = false;
let checkoutInFlight = false;

function setEntitlements(next: UserEntitlements): void {
  cachedEntitlements = next;
  for (const fn of entitlementListeners) {
    fn(cachedEntitlements);
  }
}

function ensureAuthWatcher(): void {
  if (authWatcherAttached) return;
  authWatcherAttached = true;
  purgeLegacyPaymentStorage();
  subscribeAuth((authState) => {
    if (!authState.user) {
      setEntitlements(EMPTY_ENTITLEMENTS);
    } else {
      void refreshUserEntitlements();
    }
  });
}

export async function refreshUserEntitlements(): Promise<UserEntitlements> {
  purgeLegacyPaymentStorage();
  try {
    const res = await apiRequest<{ ok?: boolean; entitlements?: UserEntitlements }>(
      '/api/account.php?action=summary',
      { auth: true }
    );
    if (res.entitlements) {
      setEntitlements(res.entitlements);
      return res.entitlements;
    }
  } catch {
    // User not signed in or backend unavailable; do not grant access locally
  }
  return cachedEntitlements;
}

export function canPublishTemplate(
  entitlements: UserEntitlements,
  productSlug: string,
  templateKey: string,
  priceInr: number
): boolean {
  if (priceInr <= 0) return true;
  if (
    (entitlements.owned_templates ?? []).some(
      (t) => t.template_slug === productSlug || t.template_key === templateKey
    )
  ) {
    return true;
  }
  return Boolean(entitlements.has_unlimited || entitlements.credits_remaining > 0);
}

export function useEntitlements(): UserEntitlements {
  const [entitlements, setLocal] = useState<UserEntitlements>(() => {
    ensureAuthWatcher();
    return cachedEntitlements;
  });

  useEffect(() => {
    ensureAuthWatcher();
    entitlementListeners.add(setLocal);
    setLocal(cachedEntitlements);
    return () => {
      entitlementListeners.delete(setLocal);
    };
  }, []);

  return entitlements;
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
    const existing = document.querySelector('script[src="https://checkout.razorpay.com/v1/checkout.js"]');
    if (existing) {
      existing.remove();
    }
    const script = document.createElement('script');
    script.src = 'https://checkout.razorpay.com/v1/checkout.js';
    script.async = true;
    let settled = false;
    const finish = (ok: boolean) => {
      if (settled) return;
      settled = true;
      window.clearTimeout(timer);
      if (!ok) script.remove();
      resolve(ok);
    };
    const timer = window.setTimeout(() => finish(false), 12000);
    script.onload = () => finish(true);
    script.onerror = () => finish(false);
    document.body.appendChild(script);
  });
}

interface CheckoutOptions {
  plan: PlanId;
  purchaseType?: 'template' | 'subscription' | 'legacy_plan';
  coupon?: string;
  templateSlug?: string;
  customerName?: string;
  customerEmail?: string;
  customerPhone?: string;
  onSuccess: (license: ProLicense, entitlements: UserEntitlements) => void;
  onCancel?: () => void;
  onError: (msg: string) => void;
}

export async function startRazorpayCheckout({
  plan,
  purchaseType,
  coupon,
  templateSlug,
  customerName,
  customerEmail,
  customerPhone,
  onSuccess,
  onCancel,
  onError,
}: CheckoutOptions): Promise<void> {
  if (checkoutInFlight) {
    return;
  }
  checkoutInFlight = true;
  if (templateSlug) stage('begin_checkout');

  try {
    const sdkLoaded = await loadRazorpayScript();
    if (!sdkLoaded) {
      checkoutInFlight = false;
      if (templateSlug) stage('checkout_error');
      onError('Could not load Razorpay Checkout. Please check your internet connection.');
      return;
    }

    let orderData: {
      order_id?: string;
      amount?: number;
      currency?: string;
      key_id?: string;
      label?: string;
    };

    try {
      orderData = await apiRequest('/api/razorpay-order.php', {
        method: 'POST',
        auth: true,
        timeoutMs: 30000,
        body: {
          plan,
          ...(purchaseType ? { purchase_type: purchaseType } : {}),
          ...(coupon ? { coupon } : {}),
          ...(templateSlug ? { template_slug: templateSlug } : {}),
        },
      });
    } catch (err) {
      checkoutInFlight = false;
      if (templateSlug) stage('checkout_error');
      if (err instanceof ApiError && err.status === 401) {
        onError('Please sign in to your account before purchasing.');
      } else {
        onError(err instanceof Error ? err.message : 'Could not create payment order.');
      }
      return;
    }

    if (!orderData.order_id || !orderData.key_id) {
      checkoutInFlight = false;
      if (templateSlug) stage('checkout_error');
      onError('Server returned an incomplete payment order.');
      return;
    }

    const RazorpayCtor = (
      window as unknown as {
        Razorpay: new (opts: Record<string, unknown>) => {
          open: () => void;
          on?: (event: string, cb: (resp: { error?: { description?: string } }) => void) => void;
        };
      }
    ).Razorpay;

    trackEvent('InitiateCheckout', {
      currency: 'INR',
      value: (orderData.amount || 0) / 100,
      plan,
    });

    const rzp = new RazorpayCtor({
      key: orderData.key_id,
      amount: orderData.amount,
      currency: orderData.currency || 'INR',
      name: 'SmoochPage Studio',
      description:
        orderData.label ||
        (plan in PRO_PLANS
          ? PRO_PLANS[plan as keyof typeof PRO_PLANS].name
          : 'SmoochPage Digital Purchase'),
      order_id: orderData.order_id,
      prefill: {
        name: customerName || '',
        email: customerEmail || '',
        contact: customerPhone ? `+91${customerPhone.replace(/\D+/g, '').slice(-10)}` : '',
      },
      theme: {
        color: '#8E2F43',
      },
      modal: {
        ondismiss: () => {
          checkoutInFlight = false;
          if (templateSlug) stage('checkout_closed');
          onCancel?.();
        },
      },
      handler: async (response: {
        razorpay_order_id: string;
        razorpay_payment_id: string;
        razorpay_signature: string;
      }) => {
        try {
          const verifyData = await apiRequest<{
            verified?: boolean;
            order_id: string;
            payment_id: string;
            plan: PlanId;
            purchase_id?: string;
            entitlements?: UserEntitlements;
          }>('/api/razorpay-verify.php', {
            method: 'POST',
            auth: true,
            timeoutMs: 30000,
            body: response,
          });

          if (!verifyData.verified) {
            if (templateSlug) stage('verification_error');
            checkoutInFlight = false;
            onError('Payment verification failed.');
            return;
          }

          const latestEntitlements =
            verifyData.entitlements || (await refreshUserEntitlements());
          setEntitlements(latestEntitlements);

          const license: ProLicense = {
            plan: verifyData.plan || plan,
            orderId: verifyData.order_id,
            paymentId: verifyData.payment_id,
            purchaseId: verifyData.purchase_id,
            creditsLeft: latestEntitlements.credits_remaining,
            purchasedAt: Date.now(),
          };

          void trackConfirmedPurchase({
            transactionId: verifyData.order_id,
            value: (orderData.amount || 0) / 100,
            currency: 'INR',
            contentName: templateSlug || plan,
          });

          checkoutInFlight = false;
          onSuccess(license, latestEntitlements);
        } catch (err) {
          checkoutInFlight = false;
          if (templateSlug) stage('verification_error');
          onError(
            err instanceof Error
              ? err.message
              : 'Network error while verifying payment. Please refresh your account page.'
          );
        }
      },
    });

    if (typeof rzp.on === 'function') {
      rzp.on('payment.failed', (resp) => {
        checkoutInFlight = false;
        if (templateSlug) stage('payment_failed');
        const reason = resp?.error?.description?.trim();
        onError(reason || 'Payment failed. No entitlement was granted — please try again.');
      });
    }

    rzp.open();
    if (templateSlug) stage('payment_opened');
  } catch (err) {
    checkoutInFlight = false;
    if (templateSlug) stage('checkout_error');
    onError(err instanceof Error ? err.message : 'Unable to start checkout.');
  }
}
