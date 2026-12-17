# SmoochPage Automatic SEO Publishing Workflow

## 1. Architecture Overview

- **Authoritative Publication Policy:** [src/seo/policy.ts](file:///Users/rexmedia/Downloads/smoochpage/src/seo/policy.ts) defines public static routes, non-indexable demos, private routes, recipient key prefixes, and `STATIC_PAGE_META`.
- **Build-Time Generation (`npm run build`):** [scripts/seo-build.mjs](file:///Users/rexmedia/Downloads/smoochpage/scripts/seo-build.mjs) imports `src/seo/policy.ts` and `public/api/lib/catalog.php` defaults to generate `dist/seo-manifest.json` and `dist/robots.txt`, removing any static `dist/sitemap.xml` so Hostinger Apache/LiteSpeed always routes `/sitemap.xml` to `/seo-sitemap.php`.
- **Runtime PHP Renderer & Sitemap:** [public/seo-render.php](file:///Users/rexmedia/Downloads/smoochpage/public/seo-render.php) and [public/seo-sitemap.php](file:///Users/rexmedia/Downloads/smoochpage/public/seo-sitemap.php) share [public/api/lib/seo.php](file:///Users/rexmedia/Downloads/smoochpage/public/api/lib/seo.php) to emit SSR HTML, JSON-LD, `X-Robots-Tag: noindex, nofollow`, `301` redirects, `404`/`410` statuses, and the live MySQL-backed XML sitemap.

## 2. Routine Publishing Workflows

1. **Homepage & Static Pages (Code-Managed):**
   - Update page metadata in `STATIC_PAGE_META` inside `src/seo/policy.ts`.
   - `npm run build` regenerates `dist/seo-manifest.json` and `dist/robots.txt` automatically during Hostinger deployment.
2. **Admin-Managed Templates (Live Without Rebuild):**
   - Saving/publishing/editing/withdrawing a template via `public/api/admin.php?action=save_template` updates `templates.updated_at` in MySQL, purges withdrawn slugs from `seo-catalog-snapshot.json` (`seoPurgeSnapshotWithdrawal`), increments `seo-cache.json` (`seoInvalidateCatalogCache`), and queues eligible public URLs to IndexNow off the critical path when `indexnow_key` is configured.
   - **Maximum propagation time:** `Cache-Control: public, max-age=60, must-revalidate` with an `ETag` keyed to `seo-cache.json` guarantees live updates appear within **60 seconds** (or immediately on revalidation).
3. **Catalog Outage & Empty Catalog Handling:**
   - A valid `0`-row MySQL result (`source === 'db'`) returns an empty catalog without republishing bundled defaults.
   - On a DB outage, `seoLoadCatalogState()` serves `seo-catalog-snapshot.json` (max TTL 900s, excluding confirmed withdrawals). If expired or missing (`source === 'unavailable'`), catalog endpoints (`/sitemap.xml`, `/templates`, `/templates/:slug`) return `503 Service Unavailable` (`Retry-After: 300`, `noindex`) while independent public pages (`/`, `/bouquet`, `/about`, `/pricing`, `/contact`, legal pages) remain `200 OK`.

## 3. Plugging In a Future Blog / CMS

A future blog or CMS reuses the exact same pipeline without manual `robots.txt` or `sitemap.xml` edits:
1. Pass published article records (`slug`, `title`, `description`, `is_published`, `updated_at`) into `seoBuildSitemapXml($manifest, $templates, $updatedMap, $articles)` and `seoResolvePagePayload(..., ['articles' => $articles])`.
2. Published articles automatically receive `/blog` listing links, `/blog/:slug` SSR HTML with `Article` JSON-LD and self-canonical URLs, and `<lastmod>` entries in `/sitemap.xml`.
3. Publishing/updating/unpublishing an article calls `seoInvalidateCatalogCache(SEO_SITE_ORIGIN . '/blog/' . rawurlencode($slug), $cfg)`.
