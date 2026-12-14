let initialized = false;

declare global {
  interface Window {
    fbq?: (...args: unknown[]) => void;
    _fbq?: unknown;
    gtag?: (...args: unknown[]) => void;
    dataLayer?: unknown[];
    clarity?: (...args: unknown[]) => void;
  }
}

function injectMetaPixel(pixelId: string) {
  if (!pixelId || document.getElementById('rz-meta-pixel')) return;
  const s = document.createElement('script');
  s.id = 'rz-meta-pixel';
  s.textContent = `
    !function(f,b,e,v,n,t,s){if(f.fbq)return;n=f.fbq=function(){n.callMethod?
    n.callMethod.apply(n,arguments):n.queue.push(arguments)};if(!f._fbq)f._fbq=n;
    n.push=n;n.loaded=!0;n.version='2.0';n.queue=[];t=b.createElement(e);t.async=!0;
    t.src=v;s=b.getElementsByTagName(e)[0];s.parentNode.insertBefore(t,s)}(window,
    document,'script','https://connect.facebook.net/en_US/fbevents.js');
    fbq('init', '${pixelId}');
    fbq('track', 'PageView');
  `;
  document.head.appendChild(s);
}

function injectGA4(ga4Id: string) {
  if (!ga4Id || document.getElementById('rz-ga4')) return;
  const ext = document.createElement('script');
  ext.id = 'rz-ga4';
  ext.async = true;
  ext.src = `https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(ga4Id)}`;
  document.head.appendChild(ext);

  const cfg = document.createElement('script');
  cfg.textContent = `
    window.dataLayer = window.dataLayer || [];
    function gtag(){dataLayer.push(arguments);}
    window.gtag = gtag;
    gtag('js', new Date());
    gtag('config', '${ga4Id}');
  `;
  document.head.appendChild(cfg);
}

function injectClarity(clarityId: string) {
  if (!clarityId || document.getElementById('rz-clarity')) return;
  const s = document.createElement('script');
  s.id = 'rz-clarity';
  s.textContent = `
    (function(c,l,a,r,i,t,y){
      c[a]=c[a]||function(){(c[a].q=c[a].q||[]).push(arguments)};
      t=l.createElement(r);t.async=1;t.src="https://www.clarity.ms/tag/"+i;
      y=l.getElementsByTagName(r)[0];y.parentNode.insertBefore(t,y);
    })(window, document, "clarity", "script", "${clarityId}");
  `;
  document.head.appendChild(s);
}

export async function initTracking(): Promise<void> {
  if (initialized || typeof window === 'undefined') return;
  initialized = true;

  try {
    const res = await fetch('/api/admin.php?action=public_settings');
    if (res.ok) {
      const data = await res.json();
      if (data.meta_pixel_id) injectMetaPixel(data.meta_pixel_id);
      if (data.ga4_id) injectGA4(data.ga4_id);
      if (data.clarity_id) injectClarity(data.clarity_id);
      return;
    }
  } catch {
    // Fallback to local admin config when testing locally
  }

  try {
    const raw = localStorage.getItem('ptrexx_admin_config_v1');
    if (raw) {
      const cfg = JSON.parse(raw);
      if (cfg.metaPixelId) injectMetaPixel(cfg.metaPixelId);
      if (cfg.ga4Id) injectGA4(cfg.ga4Id);
      if (cfg.clarityId) injectClarity(cfg.clarityId);
    }
  } catch {
    // ignore
  }
}

export function trackEvent(
  eventName: 'ViewContent' | 'InitiateCheckout' | 'Purchase' | 'Lead' | 'Share',
  params: Record<string, unknown> = {}
): void {
  try {
    if (typeof window.fbq === 'function') {
      window.fbq('track', eventName, params);
    }
    if (typeof window.gtag === 'function') {
      const gaMap: Record<string, string> = {
        ViewContent: 'view_item',
        InitiateCheckout: 'begin_checkout',
        Purchase: 'purchase',
        Lead: 'generate_lead',
        Share: 'share',
      };
      window.gtag('event', gaMap[eventName] || eventName, params);
    }
  } catch {
    // never block UX on analytics
  }
}
