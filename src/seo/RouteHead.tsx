import React, { useEffect } from 'react';
import { useLocation } from 'react-router-dom';
import { useCatalog } from '../mohit/data/catalog';
import { resolveClientSeoMeta } from './policy';

function upsertMeta(attr: 'name' | 'property', key: string, content: string): void {
  const selector = `meta[${attr}="${key}"]`;
  let el = document.head.querySelector(selector) as HTMLMetaElement | null;
  if (!el) {
    el = document.createElement('meta');
    el.setAttribute(attr, key);
    document.head.appendChild(el);
  }
  el.setAttribute('content', content);
}

/**
 * Synchronizes document title, meta description, robots, canonical,
 * Open Graph, Twitter cards, and JSON-LD on client navigation & popstate.
 */
export const RouteHead: React.FC = () => {
  const { pathname } = useLocation();
  const { products } = useCatalog();

  useEffect(() => {
    const meta = resolveClientSeoMeta(pathname, products);
    document.title = meta.title;
    upsertMeta('name', 'description', meta.description);
    upsertMeta('name', 'robots', meta.robots);

    const existingCanonical = document.head.querySelector('link[rel="canonical"]');
    if (meta.canonical) {
      if (existingCanonical) {
        existingCanonical.setAttribute('href', meta.canonical);
      } else {
        const l = document.createElement('link');
        l.setAttribute('rel', 'canonical');
        l.setAttribute('href', meta.canonical);
        document.head.appendChild(l);
      }
    } else if (existingCanonical) {
      existingCanonical.remove();
    }

    upsertMeta('property', 'og:site_name', 'SmoochPage');
    upsertMeta('property', 'og:type', meta.ogType);
    upsertMeta('property', 'og:title', meta.title);
    upsertMeta('property', 'og:description', meta.description);
    upsertMeta('property', 'og:image', meta.ogImage);
    upsertMeta('property', 'og:image:alt', meta.ogImageAlt);
    if (meta.canonical) {
      upsertMeta('property', 'og:url', meta.canonical);
    }

    upsertMeta('name', 'twitter:card', 'summary_large_image');
    upsertMeta('name', 'twitter:title', meta.title);
    upsertMeta('name', 'twitter:description', meta.description);
    upsertMeta('name', 'twitter:image', meta.ogImage);

    const existingLd = document.getElementById('sp-jsonld');
    if (meta.jsonLd.length > 0) {
      const script = existingLd || document.createElement('script');
      script.id = 'sp-jsonld';
      script.setAttribute('type', 'application/ld+json');
      script.textContent = JSON.stringify(meta.jsonLd.length === 1 ? meta.jsonLd[0] : meta.jsonLd);
      if (!existingLd) document.head.appendChild(script);
    } else if (existingLd) {
      existingLd.remove();
    }
  }, [pathname, products]);

  return null;
};
