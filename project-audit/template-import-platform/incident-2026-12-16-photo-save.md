# Incident 2026-12-16: "photos[0].src must be an image uploaded through SmoochPage" / "Could not save draft"

## Symptom
On production, the Lights-On Birthday Surprise creator worked up to step 7 (Review). The status line showed
"Could not save draft", and pressing "Looks perfect, continue" returned the server error above.

## Investigation (what was checked)
- Public catalogue (read-only) shows the active package is **1.0.0** (`tpk_bae823e20c827313`), not 1.0.1.
- The 1.0.0 bundle (inspected from the exact ZIP) adds photos as `URL.createObjectURL(file)`, so
  `photos[].src` is a **`blob:` URL** that exists only inside that browser tab. It never sends
  `media-upload-request` and never sends `draft`. It saves drafts to `localStorage`, which throws inside the
  opaque-origin sandbox, so the status line shows "Could not save draft".
- On Review, 1.0.0 posts `publish-request` with the blob URLs. `card.php` → `tplCardFromRequest` →
  `tplValidatePayload` correctly refuses `blob:` values (`image-upload` must be a server-issued
  `/uploads/tplmedia/...` URL owned by the user).
- 1.0.1 (built in the same project) uploads each photo through the host (`template-media.php`) and autosaves
  through the host (`template-drafts.php`). The browser acceptance run passes with 1.0.1, including upload,
  autosave, resume, publish and recipient.

## Root cause
1. The 1.0.0 package predates the host bridge: it is not compatible with the hosted runtime (no host uploads, no host
   drafts). So the src is a temporary blob preview, not an uploaded image, a package asset, or a mapping bug.
2. Platform gap: the importer accepted a builder package that cannot upload or autosave through the host. Nothing
   stopped an incompatible version from being approved and activated.

Backend validation behaved correctly and was **not** weakened.

## Changes
- `public/api/lib/template_packages.php`
  - New gate 14 `host_bridge`: a package with a builder mode must implement host autosave (`draft-saved`) and host
    publish (`publish-request`). If it declares `image-upload` fields, it must also upload through the host
    (`media-upload-request`). The 1.0.0 ZIP now fails import with a clear message.
  - Package-owned images: `tplIsPackageImageAsset()` accepts only a relative path such as
    `demo/photos/01-sunset.webp` that names an image (webp/png/jpeg by stored MIME) inside the entrypoint folder of
    **this exact package version**. It is checked against the stored, checksum-verified file index; no scheme,
    absolute path, dot segment, backslash or non-image is allowed. The value is stored as-is; the recipient runtime
    is pinned to the same version, so it resolves through `template-files.php`.
  - `tplValidatePayload(..., ?array $pkg)` uses that context. Without a package context, or with a package from
    another template, package references are refused (fail closed). Uploaded images keep the existing
    ownership check (same user, same template, not deleted).
- `public/api/template-drafts.php`: passes the package to validation (draft save/resume).
- `tests/template_package_platform_test.php`: valid package image; valid upload; external URL; 10 forged
  package references; another template's package; another user's upload; missing image; mixed uploads and
  package images; draft mode; legacy 1.0.0 rejected (`TPL_LEGACY_ZIP`); synthetic legacy builder rejected.
- `tests/e2e/template-packages/*`: the legacy 1.0.0 upload is refused. Upgrade and rollback now use 1.0.1 → re-versioned
  1.0.2 (`reversion.py`). Adds: publish a package-image card; forged references (traversal, missing,
  absolute, external, non-image) → 400; draft save and resume with a package image; recipient renders the package
  image from the pinned version.

## Test evidence (2026-12-16, local)
- PHP platform suite: **160 passed, 0 failed** (with 1.0.1 ZIP and legacy 1.0.0 regression).
- Browser acceptance: **73 passed, 0 failed**.
- All 14 PHP suites and 15 node suites pass. `tsc -b` clean, `oxlint` 0 errors, production build OK (no test hook).

## Production fix (requires owner action after deploy)
Deploying changes the platform but does not change the live package. In Admin → Template Packages:
upload `lights-on-birthday-1.0.1.zip` → Approve → Activate. Activation keeps the current price/MRP (₹179) and retires
1.0.0. No database edits are needed. No migration is needed, so no backup is required for this change. The
existing tables and columns are unchanged.

## Residual risks
- Customers who started a draft on 1.0.0 had nothing saved on the server (1.0.0 never sent drafts), so they must add
  their photos again.
- `host_bridge` is a static conformance check (message names in the bundle). It is not proof of behaviour.
  Admin preview of the creator journey before activation remains required.
