# Security findings and residual risks

## Controls implemented
| Threat | Control | Evidence |
|---|---|---|
| ZIP slip / absolute paths / `..` / backslashes / NUL / control chars | Path gate rejects before extraction | PHP suite malicious variants |
| Symlinks, encrypted entries, duplicate paths (case-insensitive) | Rejected from central directory attributes | PHP suite |
| Zip bombs, oversize | ZIP ≤ 60 MB, expanded ≤ 150 MB, ≤ 500 files, per-file and text limits, ratio ≤ 250 | PHP suite |
| Executables / server code | Extension denylist (php, phtml, phar, sh, exe, htaccess, …) + type allowlist + magic-byte checks + no PHP open tags in text | PHP suite |
| Executing uploaded code on the server | Extraction only to private storage; files served as static bytes by `template-files.php`; storage path denied in `.htaccess` | PHP suite, E2E `api/storage denied` |
| Checksum spoofing | `checksums.sha256` verified for every file, but treated as integrity only; trust comes from admin review | Docs + gate |
| Package sets price / activates itself | Commerce fields rejected; import always lands as draft; activation needs admin price/MRP | PHP + E2E |
| Package JS reading credentials / calling privileged APIs | Opaque-origin sandbox, CSP limits fetch/scripts to the package's own runtime path, no cookies or storage | E2E isolation checks |
| Protocol spoofing | Source + origin + protocol + templateId + per-mode type + size checks | E2E + `template_package_frontend_test.mjs` |
| Unauthorised import | Admin role required; fail-closed flag; flag-off returns 403 | E2E 401/403 checks |
| Media IDOR | Media rows owned per user; publish rejects someone else's media URL | E2E forged payload |
| Arbitrary media URLs | Only server-issued `/uploads/tplmedia/<hash>/tm_<id>.webp` accepted | PHP + E2E |
| Image payloads | GD re-encode to WebP (strips metadata/polyglots), ≤ 2048 px | PHP suite |
| Failed upgrade | Validation before any state change; live version untouched | PHP + E2E |
| Preview token tampering | HMAC with server secret, expiry | PHP suite |

## Fixed during acceptance testing
1. Sandbox blocked the package's own form submit (Enter key / Continue) → added `allow-forms` with CSP
   `form-action 'none'` so no submission can leave the frame.
2. Uploaded photo Blobs created inside the opaque-origin frame failed when used directly as the host's fetch body →
   host now copies bytes into its own Blob before upload.
3. Rollback after a disable was logged as `activated` → now logged as `rolled_back`.
4. Any request that looked up a package (including anonymous runtime URLs) created the package tables on first use →
   now only the flag-gated admin import creates them (regression test: 7 checks, no tables after read-only calls).

## Residual risks (accepted, documented)
- **Self-navigation exfiltration:** a sandboxed frame can navigate itself to an external URL carrying data it was
  given (the card payload). CSP cannot block top-level self navigation. Mitigation: admin review of every package,
  the payload is the creator's own card content, no secrets are ever passed in. Revisit if Chrome ships
  `navigate-to`-style controls.
- **Same registrable origin:** by default the runtime is served from the main domain (opaque origin via sandbox).
  A dedicated subdomain (`TEMPLATE_RUNTIME_ORIGIN`) adds defence in depth; if used, add it to the site CSP
  `frame-src`.
- **Templates editor:** an admin can still toggle `is_active` on the catalogue row from the older Templates editor;
  lifecycle state then disagrees. Use the Template Packages section only.
- **Audio preferences** persist for the browser session only (sandbox has no storage).
- **Package `index.html` meta CSP** is ignored where stricter header CSP applies; header CSP is authoritative.
- Static validation is not a malware audit; the admin must review previews before approving.

## Open production verifications (cannot be proven locally)
1. Hostinger passes `PATH_INFO` to `template-files.php` (fallback to `REQUEST_URI` parsing exists).
2. LiteSpeed honours `Header always unset` for Content-Security-Policy / X-Frame-Options inside `<Files>`.
3. Private storage directory is writable outside `public_html`.
4. Cron for `cleanup-template-media.php` is scheduled.
