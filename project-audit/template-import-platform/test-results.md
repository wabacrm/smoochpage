# Test results (2026-12-15, local, actual runs; updated 2026-12-16 after the photo-save fix: PHP 160/160, browser 73/73, see incident doc)

## Summary
| Suite | Result |
|---|---|
| `tests/template_package_platform_test.php` (with real 1.0.1 ZIP; also run with 1.0.0) | **140 passed, 0 failed** |
| `tests/template_package_frontend_test.mjs` (bridge validation, sandbox, bundle guards) | **7 passed, 0 failed** |
| Browser acceptance `tests/e2e/template-packages/run.sh` (Chrome, fresh DB/site) | **64 passed, 0 failed** |
| Existing PHP suites (13) | all pass: 30, 68, 20, 32, 25, 34, 16, 24, 10, 11, 18, 56, 28 |
| Existing node suites (14 files) | all pass (0 failures) |
| `tsc -b` | clean |
| `oxlint src` | 0 errors (warnings only) |
| Skill validator on 1.0.1 ZIP | 6/6 gates PASS |
| Production build without `VITE_E2E_AUTH` | 0 bundles contain the test sign-in hook |
| Flag off (`template_import_enabled=false`) | status reports disabled; admin upload → 403 |

The generator's own 37/37 package tests are evidence about the package only; the platform results above are the
integration evidence.

## PHP platform suite coverage
About 27 malicious ZIP variants (traversal, absolute, backslash, NUL, symlink, duplicates, encrypted, zip bomb,
oversize archive/expanded/file count/file, executables, `.htaccess`, PHP tags, bad magic bytes), checksum mismatch and
missing entries, manifest schema errors, commerce fields, identity/version rules, entrypoint and asset references,
image dimensions, MP4 duration, audio contract, journey graph (unreachable, dead ends, uncovered branches), network
policy; lifecycle (idempotent re-import, version conflicts, downgrade, failed upgrade keeps live version, retire,
rollback, disable kill switch); preview token tampering; runtime traversal/symlink/CSP headers; payload validation and
media ownership; cleanup; listing mapping (9 gallery images, 38.5 s video, 8 SFX); flag off by default.

## Browser acceptance run (environment)
Production-like local copy: the real SPA built with a compile-time test sign-in flag, PHP built-in server with a router
that reproduces the production `.htaccess` headers and deny rules, SQLite database, RS256 test tokens verified by the
real Firebase verification code against a local key cache. No real payment: ownership was simulated by inserting one
`template_entitlements` row (the same row a verified purchase creates).

| # | Check | Result |
|---|---|---|
| 1 | unauthorized import (customer) is refused | PASS |
| 2 | anonymous import is refused | PASS |
| 3 | 1.0.0 import succeeds into a draft with all gates passing | PASS |
| 4 | imported package is in validated (draft) state, not active | PASS |
| 5 | catalogue row created inactive | PASS |
| 6 | thumbnail is 1500x900 | PASS |
| 7 | 9 gallery screenshots load at 900x1500 | PASS |
| 8 | demo video loads with 38.5 s duration | PASS |
| 9 | demo poster set | PASS |
| 10 | music and all 8 SFX resolve (10 audio files, audio/mpeg) | PASS |
| 11 | admin product-page preview renders thumbnail, details and gallery | PASS |
| 12 | 1.0.1 imports as a new draft version | PASS |
| 13 | re-uploading the same ZIP is idempotent | PASS |
| 14 | activation is refused until admin sets price and MRP | PASS |
| 15 | MRP lower than price is refused | PASS |
| 16 | admin activation publishes 1.0.0 at ₹99 / MRP ₹199 | PASS |
| 17 | failed upgrade (tampered 1.0.2) is rejected | PASS |
| 18 | failed upgrade leaves the published version active | PASS |
| 19 | admin recipient preview uses the current creator draft | PASS |
| 20 | 1.0.1 activation retires 1.0.0 | PASS |
| 21 | product page shows 9 real screenshots with alt text and captions | PASS |
| 22 | product page demo video + poster come from the package | PASS |
| 23 | product page renders package FAQ and sections | PASS |
| 24 | reviews stay native (no approved reviews → empty state, no fabricated ratings) | PASS |
| 25 | product page shows admin price ₹99 | PASS |
| 26 | live demo runs with synthetic sample data | PASS |
| 27 | package runs in an opaque origin | PASS |
| 28 | package cannot read cookies, storage or the parent page | PASS |
| 29 | package cannot call SmoochPage APIs or external hosts (CSP) | PASS |
| 30 | builder validation blocks empty required fields | PASS |
| 31 | photo uploads go through host storage (host media URLs) | PASS |
| 32 | uploads recorded with ownership | PASS |
| 33 | autosave persists the draft on the server | PASS |
| 34 | draft resumes after reload | PASS |
| 35 | resumed draft keeps host photos | PASS |
| 36 | spoofed/invalid protocol messages are ignored (no API calls) | PASS |
| 37 | publishing without ownership opens the existing checkout (402) | PASS |
| 38 | no card created without ownership | PASS |
| 39 | owner can publish; share link issued by host | PASS |
| 40 | card stored through existing cards table with ownership source | PASS |
| 41 | published photos attached to the card (kept by retention) | PASS |
| 42 | draft cleared after publish | PASS |
| 43 | server rejects another customer's photo / unowned template | PASS |
| 44 | server validates publish payload against the manifest | PASS |
| 45 | server validates draft requests | PASS |
| 46 | recipient receives the published payload | PASS |
| 47 | banner shows date and age from payload | PASS |
| 48 | memories scene shows the host-stored photo | PASS |
| 49 | all 8 recipient scenes play in order | PASS |
| 50 | no horizontal overflow on 390px mobile | PASS |
| 51 | second card (no photos, straight) publishes | PASS |
| 52 | reduced motion is honoured inside the sandbox | PASS |
| 53 | darkroom scene omitted for "straight to the party"; keyboard activation works | PASS |
| 54 | memories scene omitted when no photos | PASS |
| 55 | disable works | PASS |
| 56 | disabled version stops rendering (kill switch) | PASS |
| 57 | disabled version files are no longer served | PASS |
| 58 | rollback re-activates 1.0.0 | PASS |
| 59 | catalogue lists the rolled-back version | PASS |
| 60 | audit log records the full lifecycle | PASS |
| 61 | runtime HTML served with sandbox CSP and frame-ancestors, without site X-Frame-Options | PASS |
| 62 | runtime path traversal refused | PASS |
| 63 | api/storage denied over HTTP | PASS |
| 64 | no unexpected console errors | PASS |

## Not tested
- Real Hostinger/LiteSpeed behaviour (PATH_INFO, header unsets) — see deployment steps.
- iOS Safari audio unlock and Safari sandbox quirks (Chrome only locally).
- Real Razorpay checkout completion (test mode untouched; entitlement simulated).
