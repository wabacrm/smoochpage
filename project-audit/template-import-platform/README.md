# Template Package Import Platform — overview

Status (2026-12-15): remaining work committed on branch `feat/template-package-platform` (not pushed, not merged).

**Production note.** The first server-side checkpoint commit `63c450e` (importer, runtime server, admin API) became
part of `main` when later owner commits (`fdeae8a`, `cb30028`) were pushed on top of it, so it is already deployed.
It is fail-closed there: the importer flag is unset (off), every admin action needs an administrator, the catalogue
shows no package blocks, `/api/storage/` and `/api/lib/` return 403 (checked read-only, 2026-12-15). `cb30028` also
carried the compile-time test sign-in hook in `src/lib/api.ts`; production builds strip it (verified: 0 bundles).
One read-only check (`GET /api/template-files.php/tpk_0000000000000000/...` → 410) ran the deployed checkpoint code,
which by design runs `CREATE TABLE IF NOT EXISTS` on first lookup, so the four new package tables very likely now
exist in production, **empty** (not confirmed: no database access was used). No existing table or row was
touched. The branch now changes this so only an administrator import (flag on) can create those tables.

| Document | Contents |
|---|---|
| [architecture.md](architecture.md) | Components, data model, lifecycle, runtime, bridge protocol, commerce integration |
| [security-findings.md](security-findings.md) | Threat model, controls, residual risks, open verifications |
| [test-results.md](test-results.md) | Actual results of every suite and the browser acceptance run |
| [deployment-and-enablement.md](deployment-and-enablement.md) | Backup, deploy, production verification, enablement, rollback |
| [incident-2026-12-16-photo-save.md](incident-2026-12-16-photo-save.md) | Live photo-save failure: root cause, fix, tests |

First real package used as the acceptance fixture: **Lights-On Birthday Surprise** (`lights-on-birthday`),
versions 1.0.0 (original) and 1.0.1 (adds host draft/upload/publish bridge). Nothing about this template is
hard-coded in the application: it is data imported through the Admin panel.
