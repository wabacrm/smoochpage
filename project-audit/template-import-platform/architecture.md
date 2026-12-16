# Architecture

## Goals
Import a self-contained ZIP (manifest v3, protocol `smoochpage-template/3.0`) through Admin, review it, price it with
the existing commerce rules and activate it — without per-template code in the main app, and without trusting the
package's code.

## Components

| Layer | File(s) | Role |
|---|---|---|
| Validator / importer | `public/api/lib/template_packages.php`, `lib/json_schema.php`, `lib/schemas/template-manifest-v3.schema.json` | 13 gates over the ZIP; quarantined import into private storage; lifecycle |
| Admin API | `public/api/template-packages.php` | status, list, detail, events, upload, approve, reject, set_pricing, activate, rollback, disable (admin only) |
| Runtime file server | `public/api/template-files.php` | Serves package files by version ref with sandbox CSP |
| Customer media | `public/api/template-media.php` | Upload (re-encoded WebP), delete, list; ownership per user |
| Drafts | `public/api/template-drafts.php` | Server-side autosave per user + template |
| Cleanup | `public/cron/cleanup-template-media.php` | Deletes unattached media past retention (30 days) unless referenced by a recent draft, plus files of deleted media |
| Card integration | `card.php`, `templates.php` | Package cards go through existing card create/unlock/entitlement code |
| Host bridge | `src/templates/packages/bridge.ts`, `PackageFrame.tsx` | Sandboxed iframe + validated postMessage protocol |
| Storefront | `PackageProductSections.tsx`, `MohitProductPage.tsx`, `MohitDemoPage.tsx` | Package media/copy rendered inside the **existing** product page; reviews untouched |
| Creator / recipient | `PackageCreate.tsx`, `PackageRecipient.tsx`, `MohitCreatePage.tsx`, `RecipientPage.tsx` | Builder with server draft, uploads, checkout on 402; recipient by share link |
| Admin UI | `src/admin/components/TemplatePackagesSection.tsx` | Upload, report, product/creator/recipient previews, assets & audio, price/MRP, lifecycle, audit |

## Data model (new tables only; `CREATE TABLE IF NOT EXISTS`, run only by the first admin import)
All read paths (catalogue, runtime, cards, drafts, media, cron) check `tplTablesExist()` and behave as "no packages"
when the tables are absent; they never change the schema.
- `template_packages` — one row per imported version (id `tpk_<16hex>`, template_id, slug, version, sha256, status,
  manifest JSON, validation report, storage dir, timestamps, actor).
- `template_package_events` — append-only audit: imported, import_rejected, approved, rejected, pricing_set,
  activated, rolled_back, disabled.
- `template_drafts` — (user_id, template_id) → payload JSON, updated_at.
- `template_media` — server-issued media ids, owner, URL, bytes, dims, card_id once attached, created_at.

Existing tables are read and written only through existing columns: `templates` gets one new **inactive** row per
new package slug (`is_active=0`, `coming_soon=1`, price 0) and the admin sets price/MRP; `cards` stores package cards
with the normal columns; `template_entitlements` / orders are untouched and reused for ownership.

## Lifecycle
`upload → validated (draft) | rejected` → `approved` → (admin sets price ≥ 1 and MRP ≥ price) → `active`.
Activating a newer version retires the current one; rollback re-activates a retired version; disable is a kill switch
(always allowed, even with the flag off). A rejected upload never changes the active version. Same ZIP (sha256) is
idempotent; same version with different bytes, or a lower version than an existing one, is a conflict.

## Storage
Packages extract to private storage outside the web root (`template_storage_dir`, else
`../smoochpage-template-store` next to `public_html`, else `api/storage/templates` with deny-all guards and the path
blocked by `api/.htaccess`). Files are staged, verified, then renamed into place. Package files are only reachable
through `template-files.php`, which maps `<ref>/<relative path>` to a stored file after realpath and symlink checks.

## Runtime and bridge
- URL: `/api/template-files.php/<ref>/<path>`; `<ref>` is `tpk_…` (active or retired versions only) or `~<HMAC token>`
  (admin preview of any non-rejected version, short-lived).
- HTML gets `Content-Security-Policy: sandbox allow-scripts allow-forms; default-src 'none'`, scripts/styles/fonts/connect limited
  to the package's own runtime path, images/media also to `/uploads/tplmedia/`, `frame-src`/`worker-src`/`object-src`
  `'none'`, `form-action 'none'`, `frame-ancestors <host origins>` and no X-Frame-Options; the iframe also has
  `sandbox="allow-scripts allow-forms"`. The document therefore runs in an opaque origin ("null"): no cookies, no
  storage, no same-origin API access, no parent DOM.
- Host accepts a message only if `event.source` is its own iframe, `origin === 'null'`, protocol and templateId match,
  the type is allowed for the mode, payload ≤ 256 KB, uploads are JPEG/PNG/WebP Blobs ≤ 8 MB, deletes reference
  `/uploads/tplmedia/<16hex>/tm_<16hex>.webp`. Rate limits apply to drafts and media.
- Modes: `builder` (init with draft; draft, media-upload/delete, publish-request), `preview`/`recipient` (payload only).

## Commerce and ownership
Publishing a package card calls the existing `POST /api/card.php`. The server validates the payload against the
manifest (field types, enums, limits, media ownership), and the existing `cardRequiresProEntitlement` /
`resolveOrderPricing` / `template_entitlements` logic decides: no ownership → 402 → the existing ProUpgradeModal.
Package-defined prices are ignored (manifest commerce fields are rejected by a gate). No new payment code.

## Recipient
Share URL `/<templateKey>/#c=<id>`. `card.php` attaches `pkg_runtime` (version-pinned runtime URL) so a card keeps
rendering with the version it was created on while that version is active or retired; disable stops rendering.
