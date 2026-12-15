# SmoochPage Template Platform & Starlight Birthday Keepsake Architecture

## 1. Template Platform (`src/templates/`)
- **Typed Manifest (`src/templates/types.ts`):** Defines `TemplateManifest`, `TemplateStepDef`, `TemplateSceneDef`, `TemplateAssetSpec`, and `TemplateRegistryEntry` with lazy-loaded `BuilderComponent` and `ExperienceComponent`.
- **Registry (`src/templates/registry.ts`):** `registerTemplate()`, `getRegisteredTemplate(keyOrSlug)`, `validateTemplateManifest()` (blocks reserved route collisions).
- **Runtime (`src/templates/runtime.tsx`):** `useTemplateDraft()` for per-template `localStorage` draft persistence, and `resolveActiveScenes()` for conditional scene skipping.
- **Builder & Recipient Integration:** `MohitCreatePage.tsx` and `RecipientPage.tsx` delegate automatically to `getRegisteredTemplate()` via `<Suspense>` while keeping all 11 legacy templates untouched.

## 2. Starlight Birthday Keepsake (`src/templates/starlight/`)
- **ID / Slug / Key:** `birthday-starlight-keepsake-v1` / `birthday-starlight-keepsake` / `starlight`.
- **5-Step Builder (`StarlightBuilder.tsx`):** 38/62 desktop split + sticky mobile bar covering The Star, The Cake (Midnight Chocolate, Strawberry Blush, Vanilla Gold), 5 Balloons (8 chips + char counters), 0–5 Photos (JPEG/PNG/WebP <= 5 MB, 60-char captions, Skip), and The Letter (10–500 chars, 2 presets, duplicate-paragraph warning) + Assembly checklist.
- **9-Scene Experience (`StarlightExperience.tsx`):** Cupid's Bow Gate (drag + tap), Kinetic Typography, Procedural Heart Tree, Cake & Candle Wish, 5 Poppable Balloons (locked progression), Fairy-Light Memory Gallery (skipped when 0 photos), Wax-Sealed Letter, Balloon-Suspended Surprise Video, Grand Finale.
- **Missing / Replaceable System Assets:** `/assets/starlight/surprise-video.mp4` (falls back to animated starlight celebration card) and `/assets/starlight/birthday-theme.mp3` (falls back to gesture-unlocked Web Audio birthday chime). No copyrighted reference media is bundled.

## 3. Media Upload & Security (`public/api/media.php`, `public/uploads/.htaccess`)
- Authenticated (`requireFirebaseUser`), `finfo` MIME verification (`image/jpeg`, `image/png`, `image/webp`), <= 5 MB, GD re-encoding (EXIF/GPS stripped, WebP when supported), randomized filename, user-scoped deletion, `.htaccess` blocking script execution.

## 4. Admin Configuration Process
- Commercial fields (`title`, `tagline`, `price_inr`, `is_active`, `sort_order`, `badge`) are managed in Admin Panel 2.0 → Templates (`public/api/admin2.php` + `public/api/lib/catalog.php`).
- Creative code, animations, and scenes live strictly in the repository.

## 5. Future-Template Agent Checklist
1. Create `src/templates/<slug>/manifest.ts`, `<Slug>Builder.tsx`, `<Slug>Experience.tsx`.
2. Register lazy loaders in `src/templates/registry.ts`.
3. Add template key to `src/types/card.ts`, `src/mohit/data/catalog.ts`, `public/api/lib/catalog.php`, `public/api/lib/card_payload.php`, and `RecipientPage.tsx`.
4. Add unit/backend tests and run `tsc`, `lint`, `build`, and PHP tests.

## 6. Phase 7 — Existing 11 Templates Migration Assessment
- **Architecture:** Legacy templates use `MohitCreatePage.tsx` (3-step form) + `MiniGames.tsx` / `NewWorlds.tsx` rendered inside `RecipientPage.tsx` (`envelope -> game -> letter -> ending`).
- **Compatible via Adapter:** `bday`, `sorry`, `thanks`, `cheer`, `miss` (simple 1-photo + short game; can wrap in `TemplateExperienceProps` adapter).
- **Needs Full Redevelopment for 2.0:** `love`, `loveos`, `bestie`, `membook`, `diwali`, `dinner` (multi-section `CoupleKeepsakeHub` / custom scenes; migrate gradually without changing `payload_json` keys so existing published `/c/:id` links never break).
