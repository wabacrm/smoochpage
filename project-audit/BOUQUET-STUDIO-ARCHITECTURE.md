# SmoochPage — Independent 3D Bouquet Studio Architecture & Implementation Plan

## 1. Separation & Route Architecture
3D Bouquet Studio is an independent product experience on SmoochPage. It does **not** use the Template Package Platform (`template_packages.php`, package ZIPs, or fixed-price template checkout).

- `/bouquet` — Dedicated Bouquet Studio landing page (`BouquetLandingPage`) with live 3D showcase, stats (`132` catalog slots / `396` shades / `17` wraps / `13` ribbons target architecture), `"Create My Bouquet"` CTA, and `"Continue my bouquet"` draft resume.
- `/bouquet/create` — Dedicated 3D Bouquet Editor (`BouquetCreatePage`) with desktop left icon rail + customization drawer + 3D stage, and mobile large 3D stage + bottom tabbed drawer.
- `/bouquet/preview/:id` — Private creator preview route (vertical slice placeholder / Phase 2 full recipient-simulation preview).
- `/bouquet/checkout/:id` — Dedicated bouquet checkout route (Phase 3 Razorpay order & verification).
- `/b/:slug` — Dedicated recipient reveal experience (Phase 4 twilight navy reveal, top-down bloom, secret flower notes).
- `src/routes.ts`: `'bouquet'` and `'b'` added to `RESERVED_ROOT_SEGMENTS` so template catch-all routes cannot collide.
- Code splitting: All `/bouquet/*` and `/b/*` routes use `lazyWithRetry()` in `src/App.tsx`, ensuring Three.js / React Three Fiber / Drei **never** load on `/`, `/templates`, `/pricing`, or `/account`.

## 2. Frontend Module Structure (`src/bouquet/`)
- `src/bouquet/types.ts` — Strongly typed `BouquetConfig`, `FlowerInstance` (with persistent unique `instanceId` and `secretMessage`), `WrapLayer`, `HandleConfig`, `RibbonConfig`, `AddonItem`, `StudioSceneId`, `BouquetMessages`, and `BouquetLifecycleState`.
- `src/bouquet/catalog/bouquetCatalog.ts` — Structured catalog metadata separated from 3D geometry/material definitions:
  - Categories: `lotus`, `roses`, `tulips`, `peonies`, `orchids`, `dahlias`, `wildflowers`.
  - Vertical slice implements 14 curated varieties across all 7 categories with 3 shades each (`light`, `medium`, `dark`), plus 5 wrap materials, 4 handle styles, 4 ribbon styles, 6 decorative add-ons, and all 6 studio themes (`Soft Ivory`, `Lavender Dream`, `Midnight Floral`, `Soft Peach`, `Botanical Garden`, `Luxury Neutral`).
  - Documented asset pipeline for scaling to 132 varieties / 396 shades / 17 wraps / 13 ribbons via lazy-loaded compressed `.glb` meshes + fallback procedural geometry.
- `src/bouquet/pricing.ts` — Display-only client pricing calculator (`₹1` per flower/leaf/accent, `₹49` optional custom URL, minimum order rules, integer paise helper). Authoritative pricing is always recomputed in PHP.
- `src/bouquet/ai/bouquetAi.ts` — Provider-independent `BouquetAiService` interface with `DeterministicFloristFallback` (translates natural language prompts such as pastel/romantic/lotus/lavender into validated `BouquetConfig` objects without calling any unapproved paid AI API).
- `src/bouquet/components/BouquetStage3D.tsx` — Real Three.js / `@react-three/fiber` / `@react-three/drei` 3D viewport with:
  - Procedural 3D flower geometries (lotus, rose, tulip, peony, orchid, dahlia, wildflower), stems, concentric layered wrap cones, cylindrical/tapered handle, and 3D bow/ribbon tails.
  - 360-degree `OrbitControls`, zoom, camera presets (`front`, `top`, `angle`), auto-rotate toggle, soft studio lighting & contact shadows, reduced-motion respect, and WebGL error/fallback boundary.
- `src/bouquet/bouquet.css` — Scoped `.bq-*` styles (`#FAF6F0` warm cream, `#1D223B` deep navy rail, `#E495A8` / `#C8385A` rose accents, `16px` mobile inputs, `overflow-x: clip`, zero horizontal scroll).

## 3. Database Design (`project-audit/bouquet-studio-migration.sql`)
**Not executed against production in this milestone** (pending backup & review).
- `bouquet_creations`: `id` (`VARCHAR(32)` PK), `owner_uid` (`VARCHAR(64)`), `user_id` (`VARCHAR(32)`), `recipient_slug` (`VARCHAR(80)` UNIQUE), `sender_name`, `recipient_name`, `dedication_message`, `stationery_id`, `bouquet_json` (`LONGTEXT`), `audio_url`, `pin_hash`, `piece_count`, `price_paise`, `custom_url_paise`, `razorpay_order_id`, `payment_status` (`draft|pending|paid|failed|refunded`), `is_published`, `published_at`, `created_at`, `updated_at`.
- `bouquet_orders`: separate payment ledger (`order_id`, `bouquet_id`, `user_id`, `amount_paise`, `currency`, `status`, `payment_id`, `created_at`, `paid_at`).

## 4. Backend PHP API (`public/api/bouquet.php` & `public/api/lib/bouquet.php`)
- `GET /api/bouquet.php?action=catalog` — Public catalog metadata & display rules.
- `POST /api/bouquet.php?action=price` — Validates catalog IDs & quantities, computes authoritative integer-paise price (`₹1`/piece + `₹49` optional custom URL).
- `POST /api/bouquet.php?action=save_draft` — Authenticated Firebase user creates/updates a draft in `bouquet_creations` (when table exists) with ownership check (`user_id` / `owner_uid`), rejecting `blob:` / unverified URLs.
- `GET /api/bouquet.php?action=get_draft&id=...` — Authenticated owner-only draft retrieval.
- `GET /api/bouquet.php?action=list_drafts` — Authenticated user's saved bouquet drafts.
- **Security**: Prepared statements, `requireFirebaseUser($pdo)`, strict allowlist validation of every variety/shade/wrap/handle/ribbon/addon ID, max character limits (`400` dedication, `200` per flower secret note).

## 5. Asset Production Requirements (Scaling to Full 132 Varieties)
- Format: Draco-compressed `.glb` (`<= 150 KB` per species mesh, `< 2,500` triangles per flower head for smooth 60fps mobile WebGL with 50–100 instances).
- Material pipeline: Shared PBR `MeshStandardMaterial` with vertex/instance color tinting for the 3 shades (`light`, `medium`, `dark`) per variety, eliminating duplicate texture downloads.
- Lazy loading & caching: `useGLTF` with `Suspense` + procedural geometry fallback so missing `.glb` assets never crash the stage.

## 6. Test Strategy & Milestones
- **Milestone 1 (Completed)**:
  - Landing `/bouquet`, Homepage entry card, `/bouquet/create` responsive 3D editor, procedural 3D stage, live piece count & ₹1/piece pricing, `BouquetAiService` interface + fallback, `public/api/bouquet.php` draft & pricing API, PHP & Node tests, and headless Chromium mobile QA.
- **Milestone 2 (Completed — Full 3D Creation & Creator Preview)**:
  - Expanded catalog to **132 varieties** (**396 shades**), **17 wrap materials**, and **13 ribbon styles**, with explicit `assetStatus: 'procedural'` provenance (sculpted `.glb` models remain cleanly documented in Section 5).
  - Synced `public/api/lib/bouquet.php` to validate all 132 cultivar IDs and 17 wrap materials.
  - Added cached procedural 3D geometry module (`src/bouquet/three/flowerGeometries.ts`) for cupped/pointed petals, botanical stem leaves, pleated Korean wrapping cones, and 3D extruded hearts, plus all 8 decorative add-ons, 4 ribbon bow styles, smooth camera preset interpolation, adaptive mobile `dpr={[1, 1.5]}`, and selected-flower highlighting (`instanceId`-bound).
  - Completed `/bouquet/preview/:id` (`BouquetPreviewPage`) with backend/session draft loading, `"Preview Mode — Not Yet Published"` guard, interactive reveal gate tester, 3D bloom secret-note inspection, stationery-styled dedication card, and itemized flower/add-on summary.
- **Milestone 3 (Completed — Commerce, Audio/PIN Security, Recipient Reveal & Admin)**:
  - **Schema (`project-audit/bouquet-studio-migration.sql`)**: Added `audio_mime`, `audio_bytes`, `pin_enabled`, `razorpay_payment_id`, `reconciliation_note` to `bouquet_creations`; `razorpay_signature`, `failure_reason`, `refund_id`, `refunded_at` to `bouquet_orders`; plus `bouquet_unlock_attempts` and `bouquet_webhook_logs`. **Not executed against production**.
  - **Payments & Webhooks (`public/api/lib/bouquet_payments.php`, `public/api/bouquet-checkout.php`, `public/api/bouquet-webhook.php`)**: Server-side integer-paise Razorpay order creation (`action=create_order`), HMAC-SHA256 signature verification (`action=verify`), and webhook reconciliation (`payment.captured`, `order.paid`, `payment.failed`, `refund.processed`) with `bouquet_webhook_logs` event-ID idempotency and transactional locking. Failed payments never publish; refunds automatically unpublish.
  - **Audio Upload (`public/api/bouquet-audio.php`, `public/api/storage/.htaccess`)**: Authenticated upload/delete (`MP3`/`WAV`/`OGG`, `<= 20 MB`, `finfo` + magic-byte validation), stored outside web access under `public/api/storage/bouquet_audio/<sha256_user>/`, streamed via `action=stream` with ownership or scoped unlock-token checks.
  - **PIN Protection (`public/api/lib/bouquet.php`)**: `password_hash` / `password_verify` (never stored in `bouquet_json`), 5-attempt / 15-minute `bouquet_unlock_attempts` rate limit (`429`), and HMAC-SHA256 bouquet-scoped unlock tokens (`bouquetIssueUnlockToken` / `bouquetVerifyUnlockToken`).
  - **Frontend & Admin**: `BouquetCreatePage` (audio upload, PIN lock, custom `/b/:slug`), `BouquetCheckoutPage` (Razorpay checkout + copyable `/b/:slug`), `BouquetRecipientPage` (`/b/:slug` fail-closed 404, PIN gate, twilight reveal + audio playback + 3D secret-note inspection), and `BouquetAdminSection` in `AdminPage.tsx` (`admin2.php?action=bouquets|bouquet_action` with `requireAdminUser` + `recordAdminAuditLog`).
  - **Production Prerequisites (Before Enabling Live Commerce)**:
    1. Take full MySQL backup (`u633762037_db`) before applying `project-audit/bouquet-studio-migration.sql`.
    2. Verify `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, and `RAZORPAY_WEBHOOK_SECRET` are configured in server config, and register `https://smoochpage.store/api/bouquet-webhook.php` in Razorpay Dashboard for `payment.captured`, `order.paid`, `payment.failed`, and `refund.processed`.
    3. Confirm `public/api/storage/` is writable by PHP and blocked from direct HTTP access by `public/api/storage/.htaccess`.

## 7. Milestone 4 Security Audit & Final Launch Runbook
- **Confirmed & Fixed Issues**:
  1. Audio upload field mismatch (`BouquetCreatePage.tsx` now sends `file`, matching `bouquet-audio.php`).
  2. Creator `<audio>` preview playback (`bouquet-audio.php` & `bouquetGetDraft()` issue a 2-hour HMAC-signed `token` scoped to `bouquet_id`, avoiding unauthenticated `401` on `<audio src>`).
  3. Paid/refunded bouquet audio immutability (`bouquet-audio.php` rejects owner upload/delete with `409 already_paid`).
  4. Duplicate-order fulfillment guard (`bouquetFulfillPaidOrder()` flags a second paid order on an already-paid bouquet with `reconciliation_note = 'duplicate_order_paid:<order_id>'` without overwriting the original order/payment).
  5. `bouquetSigningSecret()` empty-string fallback fix (iterates non-empty secrets instead of stopping on `''`).
  6. Admin `delete_audio` path fix and `toggle_publish` unpaid guard (`409 unpaid_bouquet` in `admin2.php`).
- **Pre-Deployment Checklist & Exact Commands**:
  1. **Backup `u633762037_db` (before any SQL or push)**:
     - Via Hostinger phpMyAdmin: select `u633762037_db` → **Export** → **Custom** → Format `SQL`, Structure + Data → save `.sql` locally.
     - Or via Hostinger SSH:
       ```bash
       mysqldump -h localhost -u "$DB_USER" -p"$DB_PASS" --single-transaction --routines --triggers u633762037_db > backup_u633762037_db_$(date +%Y%m%d_%H%M%S).sql
       ```
     - Also archive `public_html` (`tar -czf backup_public_html_$(date +%Y%m%d).tar.gz public_html`).
  2. **Execute & Verify Migration (`u633762037_db`)**:
     - Import `project-audit/bouquet-studio-migration.sql` in phpMyAdmin (4 `CREATE TABLE IF NOT EXISTS` statements; zero existing tables altered).
     - Verify in phpMyAdmin SQL:
       ```sql
       SHOW TABLE STATUS WHERE Name IN ('bouquet_creations','bouquet_orders','bouquet_unlock_attempts','bouquet_webhook_logs');
       ```
       Confirm all 4 exist, `Engine = InnoDB`, `Collation = utf8mb4_unicode_ci`.
  3. **Production Environment Variables (All Already Satisfied by `.github/workflows/deploy-hostinger.yml`)**:
     - `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, `RAZORPAY_WEBHOOK_SECRET`, `DB_HOST`, `DB_NAME`, `DB_USER`, `DB_PASS`, `FIREBASE_PROJECT_ID`, `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, `VITE_FIREBASE_*`, `FTP_*`. No new GitHub Secrets required.
  4. **Storage `.htaccess` Manual Step (Critical)**:
     - `.github/workflows/deploy-hostinger.yml` excludes `api/storage/**` to preserve uploaded audio. Manually create `public_html/api/storage/.htaccess` on Hostinger with the contents of `public/api/storage/.htaccess` (`Require all denied` / `Deny from all`) and ensure `public_html/api/storage/bouquet_audio` is writable (`0750`).
  5. **Commit & Deploy (`main`)**:
     - Stage Bouquet Studio files (exclude `template-packages/lights-on-birthday/tsconfig.tsbuildinfo` and unrelated audit docs if undesired), commit, and push to `main` to trigger `Deploy SmoochPage to Hostinger`.
  6. **Razorpay Webhook Registration**:
     - Razorpay Dashboard → **Account & Settings → Webhooks → Add New Webhook**:
       - URL: `https://smoochpage.store/api/bouquet-webhook.php`
       - Secret: exact value of GitHub Secret `RAZORPAY_WEBHOOK_SECRET`
       - Events: `payment.captured`, `order.paid`, `payment.failed`, `refund.processed`
  7. **Post-Deployment Smoke Tests**:
     - `GET https://smoochpage.store/api/bouquet.php?action=catalog` → `200`, `"ok":true`.
     - `GET https://smoochpage.store/api/bouquet.php?action=recipient&slug=nonexistent` → `404`.
     - `GET https://smoochpage.store/api/storage/.htaccess` → `403`.
     - Existing regressions: `/`, `/templates`, `/old`, `/admin` load cleanly.
     - Controlled live payment + refund test: create a 1-flower bouquet (`₹1` real charge), attach audio + PIN, pay via Razorpay, verify `/b/<slug>` PIN unlock + audio + secret message, then issue full `₹1` refund in Razorpay Dashboard (net financial impact: `₹0` principal + ~`₹0.02` gateway fee) and confirm `refund.processed` webhook unpublishes the bouquet.
  8. **Rollback Procedures**:
     - **App**: `git revert <commit>` and push `main` (or re-run previous `Deploy SmoochPage to Hostinger` workflow).
     - **DB**: If no live orders exist, run `DROP TABLE IF EXISTS bouquet_webhook_logs, bouquet_unlock_attempts, bouquet_orders, bouquet_creations;`; otherwise restore the pre-migration `u633762037_db` dump.
