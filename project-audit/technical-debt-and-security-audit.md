# SmoochPage 2.0 — Technical Debt & Security Audit

> **Audit Scope**: Cross-cutting review of `src/`, `public/api/`, `project-audit/SMOOCHPAGE_FINAL_DATABASE.sql`, and live Hostinger deployment constraints. No source files were modified during this audit.

---

## 1. Critical & High-Priority Technical Debt

### 1.1 Pricing & Entitlement Mismatch (HIGH)
- **Catalog vs Backend Order Pricing**: `src/mohit/data/catalog.ts` displays product-level prices such as `₹0` (`birthday-special`, `seal-todo-sorry`), `₹25` (`miss-you-closer`), `₹49` (`for-my-princess`, `best-friend-box`, `diwali-lights`), `₹59` (`memory-book`), `₹69` (`sweet-proposal`), and `₹149` (`loveflix`). Meanwhile, `public/api/razorpay-order.php` (`getPlanCatalog()`) bills fixed plans (`pro_card` ₹49, `couple_bundle` ₹149, `lifetime_vip` ₹299).
- **Entitlement Rule Conflict**: `public/api/card.php` (`cardRequiresProEntitlement()`) treats `bday` as requiring Pro entitlement, whereas `src/mohit/data/catalog.ts` markets `birthday-special` (`bday`) as Free (`₹0`).
- **Risk**: Users selecting a "Free" birthday card can hit an unexpected `402 no_credits` error at publish time, or see inconsistent pricing between storefront cards and Razorpay checkout.
- **Remediation**: Consolidate template metadata, pricing, and `is_pro` flags into the MySQL `templates` table so storefront UI, `card.php`, and `razorpay-order.php` read from one authoritative source.

### 1.2 Dual Codebases / Legacy vs Storefront Divergence (HIGH)
- **Dual Editors**: `src/pages/CreatorPage.tsx` (classic studio) and `src/mohit/pages/MohitCreatePage.tsx` (new storefront 3-step studio) exist side by side. Keepsake fields (`CouplePhotoPalette`, `CountdownItem[]`, `VirtualGiftItem[]`, `PromiseItem[]`, `LoveList`, `MemoryItem[]`) are not uniformly supported in `MohitCreatePage.tsx`.
- **Dual Footers & Navigation**: `SiteFooter` and `MohitFooter` maintain separate link sets, and `src/pages/LegalPages.tsx` (`PrivacyPolicyPage`) still contains outdated copy stating card data is stored in browser `localStorage` rather than explaining MySQL + Firebase + private share slugs.
- **Template Parity Gap**: `src/data/templates.ts` defines 11 templates (`sorry`, `miss`, `thanks`, `bday`, `love`, `cheer`, `loveos`, `bestie`, `membook`, `diwali`, `dinner`), while `src/mohit/data/catalog.ts` exposes only 9 products (omitting `thanks` and `cheer`).
- **Remediation**: Retire or alias legacy `CreatorPage` into a single modular Studio, unify the footer component, update `LegalPages.tsx`, and surface all 11 templates (or intentionally archive unused ones in DB).

### 1.3 Client-Side `localStorage` & `#m=` Fragment Dependencies (MEDIUM-HIGH)
- **Partner Replies (`CoupleKeepsakeHub.tsx`)**: Partner replies (`ptrexx_partner_reply_<cardId>`) are currently persisted in `localStorage` and/or `#m=` URL fragments instead of a dedicated MySQL endpoint/table. If the recipient opens the link on one device and the sender checks on another, replies do not sync across devices.
- **Recipient Card State**: Game progress and keepsake interactions are ephemeral client state.
- **Remediation**: Add an authenticated/session-scoped `POST /api/card.php?action=partner_reply` endpoint backed by MySQL so replies sync securely to the sender's dashboard.

### 1.4 Frontend Performance & UX Debt (MEDIUM)
- **Artificial Skeleton Delays**: `MohitHomePage.tsx` (`usePageReady(220)`) and `MohitTemplatesPage.tsx` (`usePageReady(200)`) force artificial loading delays on static/cached views.
- **Base64 / Inline Media Bloat**: Storing uncropped or high-resolution user photos as base64 strings inside `#m=` URLs or JSON payloads inflates `cards.payload_json` and slows mobile rendering.
- **Lint Debt**: Prior runs noted 23 `oxlint` warnings (`set-state-in-effect`, `exhaustive-deps`) across components.
- **Audio / Motion Accessibility**: `src/utils/sound.ts` synthesizes Web Audio API effects (`playTap`, `playWaxBreak`, `playFlip`, `playHeartbeat`, `playCelebration`) without a global persisted `prefers-reduced-motion` / mute preference or ambient music file streaming.

---

## 2. Security Posture Review

### Verified Strong Controls (Phase 2A–2E)
- Firebase ID token verification (`public/api/lib/auth.php` with `firebase/php-jwt`) and server-side RBAC (`requireFirebaseUser()`, `requireAdminUser()`).
- MySQL PDO prepared statements across endpoints; no silent JSON-file fallback for writes.
- Razorpay server-side pricing, signature verification, webhook HMAC validation (fail-closed), and idempotent fulfillment + refund entitlement reconciliation.
- Recipient passcode hashing and server-side unlock (`POST /api/card.php?action=unlock`) preventing private card content exposure before unlock.
- PHPMailer SMTP with `email_logs` and rate limiting; `.htaccess` blocking `/api/config.php`, `/api/db.php`, `/api/lib/`, and `/api/vendor/`.

### Remaining Security & Privacy Hardening Items (2.0 Scope)
1. **Media Upload Validation & Storage**: Moving from client-side data URLs to server-hosted uploads (`POST /api/upload.php`) will require strict MIME magic-byte inspection, image re-encoding (GD/Imagick to strip EXIF/GPS metadata from couple photos), size caps, randomized filenames, and non-executable upload directory `.htaccess` (`php_flag engine off`).
2. **Backend Config Placement**: `.github/workflows/deploy-hostinger.yml` generates `dist/api/config.php` inside `public_html/api/` protected by `.htaccess`. Where Hostinger directory permissions allow, moving secrets one level above `public_html` (via `smoochpage-config.php`) provides defense-in-depth.
3. **Passcode Brute-Force Rate Limiting**: Ensure `POST /api/card.php?action=unlock` enforces per-IP + per-slug exponential backoff or lockout after repeated failed PIN attempts (especially for 4-digit couple PINs).
4. **CSP & Third-Party Scripts**: Tighten `Content-Security-Policy` headers once tracking pixels (Meta Pixel, GA, Clarity) and audio/image CDN origins are finalized.
5. **CSV Formula Injection**: Any Admin 2.0 CSV export must neutralize leading `=`, `+`, `-`, `@`, `\t`, `\r` characters.

---

## 3. Hostinger Shared Hosting Risk Matrix

| Risk | Impact | Mitigation for 2.0 |
| :--- | :--- | :--- |
| **No Persistent Workers / Redis** | Cannot run Node queues or WebSockets. | Use MySQL `email_queue` + Hostinger Cron every 2–5 minutes (`cron-email-worker.php`). |
| **PHP `max_execution_time` & Memory** | Image processing or bulk email bursts can time out. | Resize/compress images client-side (Canvas/WebP) before upload; process cron emails in batches of 15–20. |
| **FTP Deployment Sync Drift** | Stale files left on server if `FTP-Deploy-Action` skips deletes or Composer vendor changes. | Maintain clean `dist/` staging and monitor `health.php` + smoke tests post-deploy. |
| **LiteSpeed WAF / Rate Limits** | Rapid autosave requests from Studio could trigger false-positive 403/429. | Debounce Studio autosave (e.g., 2.5s–3s idle) and batch payload updates. |
