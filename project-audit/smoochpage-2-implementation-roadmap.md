# SmoochPage 2.0 — Master Implementation Roadmap

> **Objective**: Sequence the SmoochPage 2.0 upgrade into low-risk, independently testable modules that preserve all live Phase 1–2E production functionality on Hostinger (`smoochpage.store`).

---

## 1. Module Dependency Map

```
[Module 1: Unified Catalog, Pricing & Legal Alignment]  (P0-1, P0-4)
         │
         ├──────────────────────────────────────┐
         ▼                                      ▼
[Module 2: Unified Studio + Partner Replies]   [Module 5: Event-Driven Email Queue & Cron]
  (P0-2, P0-3, P1-4)                             (P2-1)
         │                                      │
         ├──────────────────┐                   │
         ▼                  ▼                   │
[Module 3: Media Cropper   [Module 4: Scene     │
 & Secure Upload API]       Engine v1 + Audio]  │
  (P1-2)                     (P1-1, P1-3, P2-3) │
         │                  │                   │
         └────────┬─────────┴───────────────────┘
                  ▼
[Module 6: Admin Panel 2.0 — Template Studio, Funnel & Refunds]  (P2-2)
                  │
                  ▼
[Module 7: Per-Template Interactive Customization & Time-Capsules]  (P3-1, P3-2, P3-3)
```

---

## 2. Recommended Implementation Sequence

### Phase 1 — Module 1: Unified Catalog, Pricing & Compliance Foundation *(FIRST MODULE)*
- **Scope**:
  - Populate and read all 11 templates (`sorry`, `miss`, `thanks`, `bday`, `love`, `cheer`, `loveos`, `bestie`, `membook`, `diwali`, `dinner`) from MySQL `templates` as the single source of truth.
  - Resolve `bday` (`birthday-special`) Free vs Pro mismatch between `catalog.ts` and `card.php`.
  - Align `razorpay-order.php` pricing with storefront catalog items.
  - Update `LegalPages.tsx` privacy copy and add unlock PIN rate limiting in `card.php`.
- **Complexity**: **Low–Medium** (3–4 days).
- **Test Checkpoint**:
  - PHP syntax + Phase 2C payment/unlock test suite.
  - Verify `bday` and paid templates enforce identical rules in UI and backend.
  - Confirm existing live cards and orders remain 100% compatible.

### Phase 2 — Module 2: Unified Studio, Autosave & Server-Synced Partner Replies
- **Scope**:
  - Consolidate `CreatorPage.tsx` keepsake features (`CouplePhotoPalette`, `CountdownItem`, `VirtualGiftItem`, `PromiseItem`, `LoveList`, `MemoryItem`) into `MohitCreatePage.tsx`.
  - Add debounced local/server draft autosave.
  - Replace `CoupleKeepsakeHub.tsx` `localStorage` reply storage with MySQL-backed `POST /api/card.php?action=partner_reply` and display replies in `MohitAnalyticsPage.tsx`.
  - Remove artificial `200ms`–`220ms` `usePageReady` delays on static views.
- **Complexity**: **High** (4–6 days).
- **Test Checkpoint**:
  - TypeScript + Vite build + cross-device partner reply integration test.
  - Verify legacy `#m=` links and saved DB cards render identically.

### Phase 3 — Module 3: Image Cropper & Secure Server Media Upload
- **Scope**:
  - Add in-Studio image cropping + client-side WebP/JPEG compression.
  - Implement `public/api/upload.php` (Firebase auth required, MIME magic-byte check, EXIF removal, size limit, non-executable upload directory `.htaccess`).
- **Complexity**: **Medium–High** (3–4 days).
- **Test Checkpoint**:
  - Security tests attempting `.php`/`.svg`/oversized uploads.
  - Verify cropped images render cleanly in Recipient Polaroids and Couple Photo Themes.

### Phase 4 — Module 4: Declarative Scene Engine v1, Ambient Audio & Live Preview
- **Scope**:
  - Implement `src/engine/` (`ScenePlayer`, `sceneSchema`, `sceneRegistry`) wrapping the 11 existing interactive experiences without breaking legacy URLs.
  - Add global mute/audio player (`sound.ts` + royalty-free ambient loops) and `prefers-reduced-motion` support.
  - Embed `ScenePlayer` into `MohitProductPage.tsx` Live Preview and add server-rendered OG tags for `/c/:slug`.
- **Complexity**: **High** (5–7 days).
- **Test Checkpoint**:
  - Test all 11 templates in desktop & mobile viewports inside `ScenePlayer`.
  - Verify audio starts only after user gesture and cleans up on navigation.

### Phase 5 — Module 5: Event-Driven Email Queue & Hostinger Cron Worker
- **Scope**:
  - Add `email_queue` + `email_preferences` tables and `public/api/cron-email-worker.php`.
  - Enqueue `sendWelcomeEmail()`, `sendOrderConfirmationEmail()`, and `sendPaymentConfirmationEmail()` cleanly from `auth-sync.php`, `razorpay-verify.php`, and `razorpay-webhook.php`.
  - Add `email-unsubscribe.php` for reminder/activity emails.
- **Complexity**: **Medium–High** (3–4 days).
- **Test Checkpoint**:
  - Webhook idempotency test ensuring zero duplicate receipt emails.
  - Controlled single-batch cron test on Hostinger.

### Phase 6 — Module 6: Admin Panel 2.0 (Template Studio, Funnel Analytics & Refunds)
- **Scope**:
  - Build Visual Template CRUD UI on top of `admin.php?action=save_template`.
  - Add date-filtered revenue/conversion funnel charts, unified Order + Webhook inspector, Razorpay Refund trigger UI, coupon redemption drill-down, and formula-safe CSV exports.
- **Complexity**: **High** (5–6 days).
- **Test Checkpoint**:
  - Phase 2D RBAC tests (confirm non-admin receives HTTP 403 on all new actions) + `admin_audit_logs` verification.

### Phase 7 — Module 7: Per-Template Deep Customization & Time-Capsules
- **Scope**:
  - Parameterize hardcoded mini-game content in `MiniGames.tsx` and `NewWorlds.tsx` (custom treats for `sorry`, custom chapters for `loveflix`/`membook`, custom menu for `dinner`, etc.).
  - Add server-enforced `unlock_at` Time-Capsule delivery and optional AI Poem helper.
- **Complexity**: **High** (5–8 days, deliverable template by template).
- **Test Checkpoint**:
  - Server-time enforcement test for `unlock_at` and fallback checks when optional custom arrays are omitted.

---

## 3. Summary Complexity & Timeline Estimates

| Module | Primary Focus | Estimated Complexity | Target Phase |
| :--- | :--- | :--- | :--- |
| **Module 1** | Unified Catalog, Pricing & Legal Alignment | Low–Medium | Phase 1 *(Start Here)* |
| **Module 2** | Unified Studio & MySQL Partner Replies | High | Phase 2 |
| **Module 3** | Image Cropper & Secure Media Upload | Medium–High | Phase 3 |
| **Module 4** | Declarative Scene Engine, Audio & Previews | High | Phase 4 |
| **Module 5** | Email Queue, Lifecycle Triggers & Cron | Medium–High | Phase 5 |
| **Module 6** | Admin Panel 2.0 & Refund Operations | High | Phase 6 |
| **Module 7** | Deep Template Customization & Time-Capsules | High | Phase 7 |

**Recommended Immediate Next Step**: Approve **Module 1 (Unified Catalog, Pricing & Legal Alignment)** so the storefront catalog, PHP card entitlement checks, and Razorpay server pricing share a single MySQL source of truth before building Scene Engine 2.0 and Studio upgrades on top.
