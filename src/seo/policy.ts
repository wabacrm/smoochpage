import type { MohitProduct } from '../mohit/data/catalog';

export const SITE_ORIGIN = 'https://smoochpage.store';
export const SITE_NAME = 'SmoochPage';
export const DEFAULT_OG_IMAGE = `${SITE_ORIGIN}/logo.png`;

export const PRIVATE_ROUTE_PREFIXES = [
  '/account',
  '/analytics',
  '/create',
  '/auth',
  '/start',
  '/notifications',
  '/admin',
  '/partner',
  '/r',
  '/old',
  '/special',
  // Both forward to /special/new-year.
  '/newyear',
  '/new-year-2027',
  '/bouquet/create',
  '/bouquet/preview',
  '/bouquet/checkout',
  '/b',
  '/mohit',
] as const;

export const RECIPIENT_KEY_PREFIXES = [
  'sorry', 'miss', 'thanks', 'bday', 'love', 'cheer',
  'loveos', 'bestie', 'membook', 'diwali', 'dinner',
  'starlight', 'boardexam', 'openwhen', 'photopuzzle',
  'midnightbday', 'bdaycountdown', 'missionmanana', 'bestieworld',
  'dilsefm', 'littleworld', 'ourlittleworld', 'supposedtobehere',
  'makeyourown', 'oursong', 'nightoflights', 'dilsebook',
  'museum3d', 'christmas3d', 'newyear3d', 'dreamybday', 'album3d', 'myhero',
] as const;

export type RouteIndexRule = 'index' | 'noindex' | 'redirect' | '404';

export interface RoutePolicyEntry {
  pattern: string;
  family: 'public' | 'demo' | 'private' | 'recipient' | 'legacy';
  indexable: boolean;
  robots: string;
  sitemapEligible: boolean;
  status: number;
}

export const ROUTE_INVENTORY: RoutePolicyEntry[] = [
  { pattern: '/', family: 'public', indexable: true, robots: 'index, follow', sitemapEligible: true, status: 200 },
  { pattern: '/templates', family: 'public', indexable: true, robots: 'index, follow', sitemapEligible: true, status: 200 },
  { pattern: '/templates/:slug', family: 'public', indexable: true, robots: 'index, follow', sitemapEligible: true, status: 200 },
  { pattern: '/bouquet', family: 'public', indexable: true, robots: 'index, follow', sitemapEligible: true, status: 200 },
  { pattern: '/pricing', family: 'public', indexable: true, robots: 'index, follow', sitemapEligible: true, status: 200 },
  { pattern: '/about', family: 'public', indexable: true, robots: 'index, follow', sitemapEligible: true, status: 200 },
  { pattern: '/contact', family: 'public', indexable: true, robots: 'index, follow', sitemapEligible: true, status: 200 },
  { pattern: '/privacy-policy', family: 'public', indexable: true, robots: 'index, follow', sitemapEligible: true, status: 200 },
  { pattern: '/terms', family: 'public', indexable: true, robots: 'index, follow', sitemapEligible: true, status: 200 },
  { pattern: '/refund-policy', family: 'public', indexable: true, robots: 'index, follow', sitemapEligible: true, status: 200 },
  { pattern: '/demo/:slug', family: 'demo', indexable: false, robots: 'noindex, nofollow', sitemapEligible: false, status: 200 },
  { pattern: '/bouquet/create', family: 'private', indexable: false, robots: 'noindex, nofollow', sitemapEligible: false, status: 200 },
  { pattern: '/bouquet/preview/:id', family: 'private', indexable: false, robots: 'noindex, nofollow', sitemapEligible: false, status: 200 },
  { pattern: '/bouquet/checkout/:id', family: 'private', indexable: false, robots: 'noindex, nofollow', sitemapEligible: false, status: 200 },
  { pattern: '/b/:slug', family: 'recipient', indexable: false, robots: 'noindex, nofollow', sitemapEligible: false, status: 200 },
  { pattern: '/create/:slug', family: 'private', indexable: false, robots: 'noindex, nofollow', sitemapEligible: false, status: 200 },
  { pattern: '/auth', family: 'private', indexable: false, robots: 'noindex, nofollow', sitemapEligible: false, status: 200 },
  { pattern: '/start', family: 'private', indexable: false, robots: 'noindex, nofollow', sitemapEligible: false, status: 200 },
  { pattern: '/account', family: 'private', indexable: false, robots: 'noindex, nofollow', sitemapEligible: false, status: 200 },
  { pattern: '/analytics/:id', family: 'private', indexable: false, robots: 'noindex, nofollow', sitemapEligible: false, status: 200 },
  { pattern: '/notifications', family: 'private', indexable: false, robots: 'noindex, nofollow', sitemapEligible: false, status: 200 },
  { pattern: '/admin', family: 'private', indexable: false, robots: 'noindex, nofollow', sitemapEligible: false, status: 200 },
  { pattern: '/partner', family: 'private', indexable: false, robots: 'noindex, nofollow', sitemapEligible: false, status: 200 },
  { pattern: '/r/*', family: 'private', indexable: false, robots: 'noindex, nofollow', sitemapEligible: false, status: 302 },
  { pattern: '/old', family: 'private', indexable: false, robots: 'noindex, nofollow', sitemapEligible: false, status: 200 },
  { pattern: '/mohit', family: 'legacy', indexable: false, robots: 'noindex, nofollow', sitemapEligible: false, status: 301 },
  { pattern: '/:templateKey/*', family: 'recipient', indexable: false, robots: 'noindex, nofollow', sitemapEligible: false, status: 200 },
];

export interface PageSeoMeta {
  title: string;
  description: string;
  robots: string;
  canonical: string | null;
  ogType: 'website' | 'product';
  ogImage: string;
  ogImageAlt: string;
  jsonLd: Record<string, unknown>[];
}

export interface StaticPageSeoConfig extends Omit<PageSeoMeta, 'robots' | 'canonical' | 'jsonLd'> {
  path: string;
  priority: string;
  changefreq: string;
  h1: string;
  lead: string;
  ctaHref: string;
  ctaLabel: string;
}

export const STATIC_PAGE_META: Record<string, StaticPageSeoConfig> = {
  '/': {
    path: '/',
    title: 'Personalized Digital Gifts & Interactive Cards | SmoochPage',
    description:
      'Pick a card, try the live demo, then add your own message and photos. Share a birthday surprise, a thank-you, a 3D bouquet, or an apology with one private link.',
    h1: 'Personalized Digital Gifts & Interactive Cards',
    lead: 'Pick an interactive greeting card or 3D bouquet, try the live sample free, add your own message and photos, and share a private link in seconds.',
    ctaHref: '/templates',
    ctaLabel: 'Browse Interactive Templates',
    ogType: 'website',
    ogImage: `${SITE_ORIGIN}/hero-birthday.jpg`,
    ogImageAlt: 'SmoochPage personalized digital greeting cards and interactive gifts',
    priority: '1.0',
    changefreq: 'weekly',
  },
  '/templates': {
    path: '/templates',
    title: 'Interactive Gift Templates & Digital Cards | SmoochPage',
    description:
      'Browse interactive birthday cards, apology missions, 3D photo albums, and love notes. Try any live demo free before personalizing and sharing.',
    h1: 'Interactive Gift Templates',
    lead: 'Explore every SmoochPage greeting card and digital keepsake. Preview any template live before customizing.',
    ctaHref: '/bouquet',
    ctaLabel: 'Or Design a Custom 3D Bouquet',
    ogType: 'website',
    ogImage: `${SITE_ORIGIN}/hero-romance.jpg`,
    ogImageAlt: 'SmoochPage interactive template catalog',
    priority: '0.9',
    changefreq: 'weekly',
  },
  '/bouquet': {
    path: '/bouquet',
    title: '3D Bouquet Studio — Custom Digital Flower Bouquets | SmoochPage',
    description:
      'Arrange a custom 3D flower bouquet with hidden notes inside the blooms, personalized wrapping, and a private reveal link starting at ₹1 per flower.',
    h1: '3D Bouquet Studio',
    lead: 'Arrange a custom 3D flower bouquet, choose wrapping paper and ribbon, hide secret notes inside the blooms, and share a private link.',
    ctaHref: '/bouquet/create',
    ctaLabel: 'Open 3D Bouquet Studio',
    ogType: 'product',
    ogImage: `${SITE_ORIGIN}/hero-romance.jpg`,
    ogImageAlt: 'SmoochPage 3D Bouquet Studio custom digital flower bouquet',
    priority: '0.85',
    changefreq: 'weekly',
  },
  '/pricing': {
    path: '/pricing',
    title: 'Pricing & Creator Memberships | SmoochPage',
    description:
      'Start free with interactive cards, buy individual paid templates once with permanent ownership, or save up to 25% with a monthly Creator membership.',
    h1: 'Pricing & Digital Plans',
    lead: 'Start with free interactive cards, buy individual paid templates once for permanent ownership, or save up to 25% with a Creator membership.',
    ctaHref: '/templates',
    ctaLabel: 'Browse Templates',
    ogType: 'website',
    ogImage: DEFAULT_OG_IMAGE,
    ogImageAlt: 'SmoochPage transparent pricing',
    priority: '0.8',
    changefreq: 'monthly',
  },
  '/about': {
    path: '/about',
    title: 'About SmoochPage Studio | SmoochPage',
    description:
      'Learn how SmoochPage Studio builds mobile-first interactive greeting cards, 3D keepsakes, and private shareable gift experiences.',
    h1: 'About SmoochPage',
    lead: 'SmoochPage Studio builds playful, mobile-first interactive greeting cards, 3D bouquets, and private digital keepsakes.',
    ctaHref: '/templates',
    ctaLabel: 'Explore Templates',
    ogType: 'website',
    ogImage: DEFAULT_OG_IMAGE,
    ogImageAlt: 'About SmoochPage Studio',
    priority: '0.7',
    changefreq: 'monthly',
  },
  '/contact': {
    path: '/contact',
    title: 'Contact Support | SmoochPage',
    description:
      'Need help with a card, payment, or custom gift link? Contact SmoochPage Studio support at support@smoochpage.store.',
    h1: 'Contact Us',
    lead: 'Questions about an order, custom card link, or payment? Reach SmoochPage support at support@smoochpage.store.',
    ctaHref: '/templates',
    ctaLabel: 'Browse Templates',
    ogType: 'website',
    ogImage: DEFAULT_OG_IMAGE,
    ogImageAlt: 'Contact SmoochPage Support',
    priority: '0.7',
    changefreq: 'monthly',
  },
  '/privacy-policy': {
    path: '/privacy-policy',
    title: 'Privacy Policy | SmoochPage',
    description:
      'How SmoochPage handles Firebase Authentication, MySQL card storage, Razorpay payments, passcodes, and search-engine protection for private gift links.',
    h1: 'Privacy Policy',
    lead: 'Details on Firebase Authentication, MySQL storage, Razorpay payment security, and private link protection.',
    ctaHref: '/terms',
    ctaLabel: 'Read Terms & Conditions',
    ogType: 'website',
    ogImage: DEFAULT_OG_IMAGE,
    ogImageAlt: 'SmoochPage Privacy Policy',
    priority: '0.5',
    changefreq: 'yearly',
  },
  '/terms': {
    path: '/terms',
    title: 'Terms & Conditions | SmoochPage',
    description:
      'Terms and conditions governing use of SmoochPage interactive digital greeting cards, 3D bouquets, and Creator memberships.',
    h1: 'Terms & Conditions',
    lead: 'Terms governing purchases, Creator memberships, acceptable content, and intellectual property on SmoochPage.',
    ctaHref: '/refund-policy',
    ctaLabel: 'Read Refund Policy',
    ogType: 'website',
    ogImage: DEFAULT_OG_IMAGE,
    ogImageAlt: 'SmoochPage Terms and Conditions',
    priority: '0.5',
    changefreq: 'yearly',
  },
  '/refund-policy': {
    path: '/refund-policy',
    title: 'Refund & Cancellation Policy | SmoochPage',
    description:
      'Transparent 7-day refund policy for duplicate charges, failed unlocks, or verified technical defects on SmoochPage.',
    h1: 'Refund & Cancellation Policy',
    lead: '7-day refund support for duplicate charges, failed unlocks, or unresolved technical issues.',
    ctaHref: '/contact',
    ctaLabel: 'Contact Support',
    ogType: 'website',
    ogImage: DEFAULT_OG_IMAGE,
    ogImageAlt: 'SmoochPage Refund Policy',
    priority: '0.5',
    changefreq: 'yearly',
  },
};

export function normalizePathname(pathname: string): string {
  const clean = (pathname || '/').split(/[?#]/, 1)[0] || '/';
  if (clean.length > 1) return clean.replace(/\/+$/, '') || '/';
  return '/';
}

export function buildProductSeoMeta(product: MohitProduct): PageSeoMeta {
  const url = `${SITE_ORIGIN}/templates/${encodeURIComponent(product.slug)}`;
  const ogImage =
    product.screenshots && product.screenshots.length > 0
      ? `${SITE_ORIGIN}${product.screenshots[0].src}`
      : product.category === 'birthday'
        ? `${SITE_ORIGIN}/hero-birthday.jpg`
        : product.category === 'festive'
          ? `${SITE_ORIGIN}/hero-festive.jpg`
          : `${SITE_ORIGIN}/hero-romance.jpg`;

  const description = `${product.tagline} Preview the live sample free, customize names and messages, and share via private link${product.price === 0 ? ' for free.' : ` for ₹${product.price} (one-time).`}`;

  const jsonLd: Record<string, unknown>[] = [
    {
      '@context': 'https://schema.org',
      '@type': 'BreadcrumbList',
      itemListElement: [
        { '@type': 'ListItem', position: 1, name: 'Home', item: `${SITE_ORIGIN}/` },
        { '@type': 'ListItem', position: 2, name: 'Templates', item: `${SITE_ORIGIN}/templates` },
        { '@type': 'ListItem', position: 3, name: product.title, item: url },
      ],
    },
    {
      '@context': 'https://schema.org',
      '@type': 'Product',
      name: product.title,
      description: product.tagline,
      image: ogImage,
      brand: { '@type': 'Brand', name: SITE_NAME },
      category: product.categoryLabel,
      offers: {
        '@type': 'Offer',
        url,
        priceCurrency: 'INR',
        price: String(product.price),
        availability: product.comingSoon
          ? 'https://schema.org/PreOrder'
          : 'https://schema.org/InStock',
      },
    },
  ];

  return {
    title: `${product.title} — Interactive ${product.category === 'birthday' ? 'Birthday Card' : 'Digital Gift'} | ${SITE_NAME}`,
    description: description.slice(0, 160),
    robots: product.comingSoon ? 'noindex, nofollow' : 'index, follow',
    canonical: product.comingSoon ? null : url,
    ogType: 'product',
    ogImage,
    ogImageAlt: `${product.title} interactive digital card preview`,
    jsonLd,
  };
}

export function resolveClientSeoMeta(
  pathname: string,
  products: MohitProduct[]
): PageSeoMeta {
  const clean = normalizePathname(pathname);

  if (STATIC_PAGE_META[clean]) {
    const base = STATIC_PAGE_META[clean];
    const url = `${SITE_ORIGIN}${base.path}`;
    const jsonLd: Record<string, unknown>[] = [];
    if (clean === '/') {
      jsonLd.push(
        {
          '@context': 'https://schema.org',
          '@type': 'WebSite',
          name: SITE_NAME,
          url: `${SITE_ORIGIN}/`,
          potentialAction: {
            '@type': 'SearchAction',
            target: `${SITE_ORIGIN}/templates?q={search_term_string}`,
            'query-input': 'required name=search_term_string',
          },
        },
        {
          '@context': 'https://schema.org',
          '@type': 'Organization',
          name: 'SmoochPage Studio',
          url: `${SITE_ORIGIN}/`,
          logo: `${SITE_ORIGIN}/logo.png`,
          email: 'support@smoochpage.store',
        }
      );
    } else {
      jsonLd.push({
        '@context': 'https://schema.org',
        '@type': 'BreadcrumbList',
        itemListElement: [
          { '@type': 'ListItem', position: 1, name: 'Home', item: `${SITE_ORIGIN}/` },
          { '@type': 'ListItem', position: 2, name: base.title.split(' | ')[0], item: url },
        ],
      });
    }
    return {
      title: base.title,
      description: base.description,
      robots: 'index, follow',
      canonical: url,
      ogType: base.ogType,
      ogImage: base.ogImage,
      ogImageAlt: base.ogImageAlt,
      jsonLd,
    };
  }

  if (clean.startsWith('/templates/')) {
    const slug = decodeURIComponent(clean.slice('/templates/'.length));
    const match = products.find((p) => p.slug === slug);
    if (match) {
      return buildProductSeoMeta(match);
    }
    return {
      title: `Template Not Found | ${SITE_NAME}`,
      description: 'This template could not be found. Browse all interactive gift templates on SmoochPage.',
      robots: 'noindex, nofollow',
      canonical: null,
      ogType: 'website',
      ogImage: DEFAULT_OG_IMAGE,
      ogImageAlt: SITE_NAME,
      jsonLd: [],
    };
  }

  if (clean.startsWith('/demo/')) {
    const slug = decodeURIComponent(clean.slice('/demo/'.length));
    const match = products.find((p) => p.slug === slug);
    return {
      title: match ? `${match.title} Live Demo | ${SITE_NAME}` : `Interactive Demo | ${SITE_NAME}`,
      description: match
        ? `Try the live interactive preview of ${match.title} on SmoochPage.`
        : 'Interactive card preview on SmoochPage.',
      robots: 'noindex, nofollow',
      canonical: null,
      ogType: 'website',
      ogImage: DEFAULT_OG_IMAGE,
      ogImageAlt: SITE_NAME,
      jsonLd: [],
    };
  }

  const lower = clean.toLowerCase();
  const firstSeg = lower.replace(/^\//, '').split('/')[0] || '';
  const isPrivate = PRIVATE_ROUTE_PREFIXES.some(
    (prefix) => lower === prefix || lower.startsWith(`${prefix}/`)
  );
  const dynamicKeys = products.map((p) => (p.templateKey || '').toLowerCase()).filter(Boolean);
  const isRecipient =
    RECIPIENT_KEY_PREFIXES.includes(firstSeg as (typeof RECIPIENT_KEY_PREFIXES)[number]) ||
    dynamicKeys.includes(firstSeg);

  if (isPrivate || isRecipient) {
    const specialTitles: Record<string, string> = {
      '/special': 'Special Gifts', '/special/art': 'Art Gifts', '/special/island': 'Birthday Island', '/special/create/island': 'Create a Birthday Island',
      '/special/new-year': 'Happy New Year 2027', '/special/create/new-year': 'Make a New Year 2027 Gift',
      '/special/pay': 'Pay for Your Gift', '/special/sorry': 'Maan Jao', '/special/create/sorry': 'Create a Rooftop Apology', '/special/thank-you': 'A Thank You Khat for You',
      '/special/create/thank-you': 'Write a Thank You Khat', '/special/rose-for-her': 'Rose for Her', '/special/your-eyes': 'Your Eyes',
      '/special/love-photo': 'I Love You', '/special/best-friend': 'My Bestie', '/special/photo-mosaic': 'It’s Always You', '/special/love-video': 'Love Video',
    };
    return {
      title: specialTitles[lower] ? `${specialTitles[lower]} | ${SITE_NAME}`
        : `${SITE_NAME} — Private Interactive Greeting Card`,
      description: 'Private interactive gift experience on SmoochPage.',
      robots: 'noindex, nofollow',
      canonical: null,
      ogType: 'website',
      ogImage: DEFAULT_OG_IMAGE,
      ogImageAlt: SITE_NAME,
      jsonLd: [],
    };
  }

  return {
    title: `Page Not Found | ${SITE_NAME}`,
    description: 'The requested page could not be found on SmoochPage.',
    robots: 'noindex, nofollow',
    canonical: null,
    ogType: 'website',
    ogImage: DEFAULT_OG_IMAGE,
    ogImageAlt: SITE_NAME,
    jsonLd: [],
  };
}
