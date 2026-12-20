import fs from 'node:fs';
import path from 'node:path';
import { execSync } from 'node:child_process';
import {
  SITE_ORIGIN,
  STATIC_PAGE_META,
  PRIVATE_ROUTE_PREFIXES,
  RECIPIENT_KEY_PREFIXES,
} from '../src/seo/policy.ts';

const root = path.resolve(import.meta.dirname, '..');
const distDir = path.join(root, 'dist');

if (!fs.existsSync(path.join(distDir, 'index.html'))) {
  throw new Error('dist/index.html missing — run vite build before seo-build.mjs');
}

const indexHtml = fs.readFileSync(path.join(distDir, 'index.html'), 'utf8');
const headTags = [];
for (const m of indexHtml.matchAll(/<link\b[^>]*>|<script\b[^>]*src="\/assets\/[^"]+"[^>]*><\/script>/gi)) {
  headTags.push(m[0]);
}

// Load canonical templates via PHP so single-source pricing & catalog stay in sync
const phpJson = execSync(
  `php -r 'require "${root}/public/api/lib/catalog.php"; echo json_encode(getCanonicalTemplateCatalogDefaults());'`,
  { encoding: 'utf8' }
);
const templates = JSON.parse(phpJson);

const staticPages = Object.fromEntries(
  Object.entries(STATIC_PAGE_META).map(([p, meta]) => [
    p,
    {
      title: meta.title,
      description: meta.description,
      h1: meta.h1,
      lead: meta.lead,
      ogType: meta.ogType,
      ogImage: meta.ogImage,
      ogImageAlt: meta.ogImageAlt,
      ctaHref: meta.ctaHref,
      ctaLabel: meta.ctaLabel,
      priority: meta.priority,
      changefreq: meta.changefreq,
    },
  ])
);

const recipientKeys = [
  ...RECIPIENT_KEY_PREFIXES,
  ...templates.map((t) => String(t.template_key || '').toLowerCase()).filter(Boolean),
];

// Exclude /b and /mohit from privatePrefixes in robots.txt? No: privatePrefixes is for noindex,
// while robots.txt must NOT disallow /b/ so crawlers can read X-Robots-Tag: noindex, nofollow.
const privatePrefixes = PRIVATE_ROUTE_PREFIXES.filter((p) => p !== '/mohit');

const manifest = {
  generatedAt: new Date().toISOString(),
  headTagsHtml: headTags.join('\n    '),
  staticPages,
  privatePrefixes,
  recipientKeys: [...new Set(recipientKeys)],
  templates: templates
    .filter((t) => String(t.slug || '').toLowerCase() !== 'loveflix')
    .map((t) => ({
    slug: t.slug,
    template_key: t.template_key,
    title: t.title,
    category: t.category,
    tagline: t.tagline,
    price_inr: t.price_inr,
    coming_soon: Boolean(t.coming_soon),
    is_active: t.is_active !== false,
    highlights: t.highlights || [],
  })),
};

fs.writeFileSync(path.join(distDir, 'seo-manifest.json'), JSON.stringify(manifest, null, 2));

// Robots.txt: never disallow /b/ or /demo/ so crawlers can read X-Robots-Tag: noindex, nofollow
const robotsDisallow = [
  '/api/',
  ...PRIVATE_ROUTE_PREFIXES.filter((p) => p !== '/b'),
];
const robotsTxt = [
  'User-agent: *',
  'Allow: /',
  'Allow: /assets/',
  'Allow: /screenshots/',
  ...robotsDisallow.map((p) => `Disallow: ${p}`),
  '',
  `Sitemap: ${SITE_ORIGIN}/sitemap.xml`,
  '',
].join('\n');

fs.writeFileSync(path.join(distDir, 'robots.txt'), robotsTxt);
fs.writeFileSync(path.join(root, 'public/robots.txt'), robotsTxt);

// Ensure no static sitemap.xml exists in dist/ so Apache/LiteSpeed always routes /sitemap.xml -> /seo-sitemap.php
const staleDistSitemap = path.join(distDir, 'sitemap.xml');
if (fs.existsSync(staleDistSitemap)) {
  fs.unlinkSync(staleDistSitemap);
}

// Validate sitemap invariants at build time
let staticCount = Object.keys(staticPages).length;
let activeTemplateCount = manifest.templates.filter((t) => t.is_active && !t.coming_soon && t.slug).length;
if (staticCount < 5 || activeTemplateCount < 1) {
  throw new Error(`SEO build validation failed: staticPages=${staticCount}, activeTemplates=${activeTemplateCount}`);
}

console.log(
  `SEO build generated: ${manifest.templates.length} templates in manifest, ${staticCount} static pages, robots.txt written (dynamic /seo-sitemap.php serves /sitemap.xml).`
);
