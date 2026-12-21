# SmoochPage 2.0 — Prioritized Product Feature Backlog

> **Priority Scale**:
> - **P0 (Foundation & Trust)**: Resolves pricing/entitlement bugs, unifies data truth, and establishes the scalable scene/studio foundation.
> - **P1 (Core 2.0 Experience)**: Unlocks high-impact visual, audio, and interactive gifting upgrades.
> - **P2 (Growth & Operations)**: Drives conversion, retention automation, and Admin 2.0 scale.
> - **P3 (Differentiators & Delight)**: Advanced personalization, rich media, and viral mechanics.

---

## P0 — Must-Fix & Architectural Foundation

### P0-1: Unified MySQL Catalog, Pricing & Entitlement Source of Truth
- **Description**: Sync all 11 templates into the MySQL `templates` table with canonical slug, pricing (INR), `is_pro` flag, and category metadata. Update `MohitTemplatesPage`, `catalog.ts` consumers, `card.php`, and `razorpay-order.php` to read from this single source.
- **Business Value**: Eliminates `₹0` vs `402 no_credits` checkout contradictions (e.g., `bday`) and enables dynamic pricing without code deploys.
- **User Benefit**: Transparent, predictable pricing from browse to checkout.
- **Dependencies**: Existing `templates` table in `SMOOCHPAGE_FINAL_DATABASE.sql`.
- **Complexity**: Medium (2–3 days).
- **Files Likely Affected**: `public/api/admin.php`, `public/api/card.php`, `public/api/razorpay-order.php`, `src/mohit/data/catalog.ts`, `src/data/templates.ts`.
- **Testing Requirements**: API tests verifying `bday` and every template's `is_pro` flag match Razorpay order amounts; storefront-to-checkout E2E test.

### P0-2: Unify Studio & Port Keepsake Modules into `MohitCreatePage`
- **Description**: Merge `CreatorPage.tsx` capabilities into the 3-step `MohitCreatePage.tsx` (or modularize into shared step components) so Couple Photo Theme, Days Together/Countdowns, Virtual Gifts, Promises, Love Lists, and Memory Galleries are available for all compatible templates. Add debounced draft autosave.
- **Business Value**: Removes duplicate editor maintenance and ensures impulse buyers in the storefront get the full feature set.
- **User Benefit**: Zero lost work on refresh and richer personalization without switching to "Classic Studio".
- **Dependencies**: None.
- **Complexity**: High (4–5 days).
- **Files Likely Affected**: `src/mohit/pages/MohitCreatePage.tsx`, `src/pages/CreatorPage.tsx`, `src/types/card.ts`.
- **Testing Requirements**: Unit tests for payload serialization, autosave debounce, and backward-compatibility with existing `#m=` / DB cards.

### P0-3: Server-Persisted Partner Replies (`PartnerReply`)
- **Description**: Replace `localStorage` (`ptrexx_partner_reply_`) storage in `CoupleKeepsakeHub.tsx` with a MySQL-backed API (`POST /api/card.php?action=partner_reply`) linked to `cards.id` and surfaced in `MohitAnalyticsPage.tsx`.
- **Business Value**: Makes two-way couple keepsakes work reliably across devices, increasing repeat visits and word-of-mouth.
- **User Benefit**: Recipients can reply from their phone and senders immediately see it on their own device.
- **Dependencies**: Database table/column for partner replies.
- **Complexity**: Medium (2 days).
- **Files Likely Affected**: `src/components/CoupleKeepsakeHub.tsx`, `public/api/card.php`, `src/mohit/pages/MohitAnalyticsPage.tsx`.
- **Testing Requirements**: Cross-device reply submission test, XSS sanitization test on reply text, analytics display check.

### P0-4: Legal Copy Alignment & Unlock Rate-Limiting
- **Description**: Update `src/pages/LegalPages.tsx` to accurately reflect MySQL + Firebase storage (removing stale `localStorage`-only claims) and add brute-force throttling on `POST /api/card.php?action=unlock`.
- **Business Value**: Razorpay/compliance accuracy and protection of private PIN-locked couple cards.
- **User Benefit**: Accurate privacy transparency and stronger PIN security.
- **Dependencies**: None.
- **Complexity**: Low (1 day).
- **Files Likely Affected**: `src/pages/LegalPages.tsx`, `public/api/card.php`.
- **Testing Requirements**: Unlock endpoint test confirming 429 throttle after repeated invalid PINs; visual check of legal pages.

---

## P1 — Core Interactive & Experience Upgrades

### P1-1: Declarative Scene Engine v1 (`ScenePlayer` + Schema)
- **Description**: Build the JSON-driven `ScenePlayer` runtime supporting ordered scenes (Envelope Intro → Typewriter Letter → Interactive Mini-Game/World → Keepsake Hub → Grand Finale), per-scene transitions, reduced-motion fallbacks, and registry mapping to existing 11 mini-games.
- **Business Value**: Enables creating and customizing new templates via configuration rather than hardcoding new React pages.
- **User Benefit**: Smoother, more cinematic transitions and reliable mobile performance.
- **Dependencies**: P0-1, P0-2.
- **Complexity**: High (5–7 days).
- **Files Likely Affected**: New `src/engine/` (`ScenePlayer.tsx`, `sceneSchema.ts`, `sceneRegistry.ts`), `src/pages/RecipientPage.tsx`, `src/components/LetterReveal.tsx`.
- **Testing Requirements**: Snapshot/render tests for all 11 existing templates under Scene Engine v1; `prefers-reduced-motion` accessibility verification.

### P1-2: Client-Side Image Cropper & Secure Server Media Upload
- **Description**: Add an interactive aspect-ratio image cropper/compressor in the Studio paired with `POST /api/upload.php` (magic-byte check, EXIF strip, WebP/JPEG optimization, non-executable storage) instead of bloating `payload_json` with raw base64.
- **Business Value**: Cuts database storage size, speeds up recipient card load times on mobile networks, and prevents broken large `#m=` URLs.
- **User Benefit**: Effortless photo framing for Polaroids and couple backgrounds.
- **Dependencies**: Hostinger writable upload directory with `.htaccess` protection.
- **Complexity**: Medium-High (3–4 days).
- **Files Likely Affected**: Studio upload components, new `public/api/upload.php`, `public/.htaccess`.
- **Testing Requirements**: Reject non-image/SVG/PHP spoofed uploads; verify EXIF stripping and size limits; test cropped preview in recipient view.

### P1-3: Ambient Soundscape & Audio Controller
- **Description**: Upgrade `src/utils/sound.ts` from synth-only cues (`playTap`, `playWaxBreak`, `playFlip`, `playHeartbeat`, `playCelebration`) to support curated royalty-free ambient music loops with user-triggered play/mute controls and persistent audio preferences.
- **Business Value**: Emotional audio dramatically elevates perceived gift quality and shareability.
- **User Benefit**: Recipients can toggle gentle background music alongside interactive sound effects.
- **Dependencies**: Curated static `.mp3`/`.ogg` assets (royalty-free).
- **Complexity**: Medium (2–3 days).
- **Files Likely Affected**: `src/utils/sound.ts`, Studio audio selector, Recipient floating audio pill.
- **Testing Requirements**: Verify autoplay-policy compliance (starts on user envelope tap), mute toggle, and cleanup on route change.

### P1-4: Remove Artificial `usePageReady` Delays & Upgrade True Loading States
- **Description**: Eliminate hardcoded `200ms`–`220ms` `usePageReady` delays on `MohitHomePage` and `MohitTemplatesPage`, reserving skeletons strictly for real network fetches.
- **Business Value**: Improves perceived speed, Core Web Vitals (LCP), and impulse-buy conversion.
- **User Benefit**: Instant page loads without artificial flicker.
- **Dependencies**: None.
- **Complexity**: Low (1 day).
- **Files Likely Affected**: `src/mohit/pages/MohitHomePage.tsx`, `src/mohit/pages/MohitTemplatesPage.tsx`, `src/mohit/components/`.
- **Testing Requirements**: Lighthouse/LCP check and visual verification of async states on Account/Analytics pages.

---

## P2 — Growth, Operations & Automation

### P2-1: Event-Driven Email Queue & Cron Worker
- **Description**: Add `email_queue` + `email_preferences` tables, wire `sendWelcomeEmail()`, `sendOrderConfirmationEmail()`, and `sendPaymentConfirmationEmail()` from `mailer.php` into `auth-sync.php`, `razorpay-verify.php`, and `razorpay-webhook.php`, and deploy `cron-email-worker.php` with one-click unsubscribe.
- **Business Value**: Reliable payment receipts, lower support tickets, and automated draft/countdown retention loops.
- **User Benefit**: Instant receipts, backup card links, and notification when their partner opens a card.
- **Dependencies**: Hostinger Cron Job setup.
- **Complexity**: Medium-High (3–4 days).
- **Files Likely Affected**: `public/api/lib/mailer.php`, `public/api/auth-sync.php`, `public/api/razorpay-verify.php`, `public/api/razorpay-webhook.php`, new `public/api/cron-email-worker.php`, `public/api/email-unsubscribe.php`.
- **Testing Requirements**: Idempotency test (duplicate payment events enqueue 1 email), batch rate-limit test, unsubscribe token verification.

### P2-2: Admin Panel 2.0 — Visual Template Studio, Funnel Analytics & Refund UI
- **Description**: Build UI in `AdminPage.tsx` for `save_template` CRUD, date-filtered revenue/funnel charts, unified order/webhook timeline, Razorpay refund trigger UI, and CSV exports.
- **Business Value**: Empowers non-developer operations to launch seasonal templates, run promos, and process refunds cleanly.
- **User Benefit**: Faster customer support and fresher seasonal template catalog.
- **Dependencies**: P0-1.
- **Complexity**: High (5–6 days).
- **Files Likely Affected**: `src/pages/AdminPage.tsx`, `public/api/admin.php`, `public/api/razorpay-webhook.php`.
- **Testing Requirements**: RBAC 403 checks for non-admins, `admin_audit_logs` verification, CSV formula-injection sanitization test.

### P2-3: Live Interactive Preview Fidelity & WhatsApp Share Optimization
- **Description**: Upgrade Product Detail "Live Preview" to render the actual interactive `ScenePlayer` inside a mobile device frame (with sample data toggle) and generate rich OpenGraph meta tags + formatted WhatsApp share previews for `/c/:slug`.
- **Business Value**: Higher preview-to-checkout conversion and stronger WhatsApp click-through rates.
- **User Benefit**: Senders see the exact recipient experience before buying; recipients get an inviting WhatsApp link preview.
- **Dependencies**: P1-1.
- **Complexity**: Medium (2–3 days).
- **Files Likely Affected**: `src/mohit/pages/MohitProductPage.tsx`, `public/api/card.php` (or OG meta renderer), `.htaccess`.
- **Testing Requirements**: Test WhatsApp/OG scraper response on `/c/:slug` without leaking PIN-locked private text.

---

## P3 — High-Delight Differentiators

### P3-1: Template-Specific Interactive Upgrades (Per Template Audit)
- **Description**: Upgrade hardcoded mini-games in `MiniGames.tsx` and `NewWorlds.tsx` to consume customizable JSON arrays (e.g., custom treats for `sorry`, custom chapters/posters for `loveflix`/`membook`, custom 3-course menu for `dinner`, custom bucket list for `bestie`, custom reasons/memories for `miss`/`thanks`/`cheer`).
- **Business Value**: Transforms templates from static gimmicks into deeply personal keepsakes, justifying premium tiers (`₹149`–`₹299`).
- **User Benefit**: Every slider, scratch card, constellation, and quiz reflects the couple's real inside jokes.
- **Dependencies**: P0-2, P1-1.
- **Complexity**: High (5–8 days, iterative per template).
- **Files Likely Affected**: `src/components/games/MiniGames.tsx`, `src/components/games/NewWorlds.tsx`, `src/types/card.ts`.
- **Testing Requirements**: Verify default fallbacks when optional custom items are empty; mobile touch/drag testing on all 11 experiences.

### P3-2: Scheduled Delivery & Time-Capsule Unlocking
- **Description**: Allow senders to set a future `unlock_at` timestamp (e.g., midnight on a birthday or anniversary) before the envelope opens, paired with an animated countdown screen for early visitors.
- **Business Value**: Increases gifting utility for planned occasions and drives return traffic at the unlock moment.
- **User Benefit**: Perfect midnight surprises without staying awake to hit "Send".
- **Dependencies**: P0-1, P1-1, P2-1.
- **Complexity**: Medium (2–3 days).
- **Files Likely Affected**: `public/api/card.php`, `src/pages/RecipientPage.tsx`, `src/mohit/pages/MohitCreatePage.tsx`.
- **Testing Requirements**: Server-time enforcement test (client clock manipulation must not bypass `unlock_at`).

### P3-3: AI Poem & Caption Helper + Doodle Layer Customizer
- **Description**: Optional server-proxied AI assistant inside the Studio to draft Hinglish/English couple poems from 3–4 keywords, plus selectable hand-drawn SVG doodle packs (`diyas`, `jhumkas`, `hearts`, `stars`).
- **Business Value**: Reduces writer's block in the Studio, boosting card completion rates.
- **User Benefit**: Helps anyone write a heartfelt note in seconds.
- **Dependencies**: Optional API key configuration in `config.php` + rate limiting.
- **Complexity**: Medium (3 days).
- **Files Likely Affected**: New `public/api/ai-assist.php`, Studio poem step, Doodle overlay layer.
- **Testing Requirements**: Rate-limit and prompt-length validation tests; verify zero API key exposure in frontend.
