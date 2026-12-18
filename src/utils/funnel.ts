import { hasTrackingConsent } from './analytics';

export type Stage = 'view_item' | 'demo_started' | 'create_started' | 'personalization_started'
  | 'preview_started' | 'login_prompt' | 'login_completed' | 'begin_checkout'
  | 'checkout_error' | 'payment_opened' | 'payment_failed' | 'verification_error' | 'checkout_closed'
  | 'published' | 'link_copied';

// First-party totals only. Never send route, form values, identifiers or credentials.
export function stage(event: Stage) {
  if (typeof window === 'undefined' || window.top !== window || !hasTrackingConsent() ||
      !/^\/(templates\/[^/]+|demo\/[^/]+|create\/[^/]+|old)\/?$/.test(window.location.pathname)) return;
  try {
    void fetch('/api/funnel.php', {
      method: 'POST', credentials: 'omit', referrerPolicy: 'no-referrer', keepalive: true,
      headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ event }),
    }).catch(() => undefined);
  } catch {
    // A privacy extension or unavailable transport must never interrupt checkout.
  }
}
