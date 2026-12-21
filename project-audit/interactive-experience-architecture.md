# SmoochPage 2.0 — Interactive Experience Architecture

---

## 1. Current Architecture Limitations
Currently in `src/pages/RecipientPage.tsx`, `src/components/games/MiniGames.tsx`, and `src/components/games/NewWorlds.tsx`:
- Every template's interactive experience is a **hardcoded React component** selected via a `switch (payload.k)` statement.
- Adding template #12 requires code edits across `card.ts`, `templates.ts`, `catalog.ts`, `RecipientPage.tsx`, `MiniGames.tsx`/`NewWorlds.tsx`, and `public/api/card.php`.
- Personalization fields (`t`, `f`, `m`, `mem`, `ll`, `pm`) are mostly disconnected from the mini-game stages themselves—the games use hardcoded text (`"Dairy Milk Silk"`, `"Late-night chai"`).

---

## 2. Recommended SmoochPage 2.0 Scene & Timeline Architecture

Design a **declarative JSON Experience Engine** (`ExperiencePlayer`) that renders any template from a `TemplateManifest` stored in MySQL (`templates.manifest_json`) combined with the creator's `CardPayload` (`cards.payload_json`).

### Core Data Model

```ts
interface TemplateManifest {
  id: string;
  version: number; // enables safe versioning without breaking old links
  themeDefaults: ThemeTokens;
  audio: {
    ambientPreset?: 'romantic_chime' | 'festive_sitar' | 'lofi_warm' | 'none';
    defaultMuted: boolean;
  };
  reducedMotionFallback: 'fade' | 'instant';
  personalizationSchema: FieldDefinition[]; // drives Editor UI dynamically!
  scenes: SceneDefinition[];
}

interface SceneDefinition {
  id: string;
  type: 'envelope' | 'tap_targets' | 'hold_meter' | 'flip_cards' | 'scratch_canvas' | 'story_pages' | 'letter' | 'keepsake_hub' | 'finale';
  title: LocalizedText;
  subtitle?: LocalizedText;
  transition: 'fade' | 'slide_up' | 'page_flip_3d' | 'curtain';
  background: { type: 'gradient' | 'image' | 'particles'; value: string; particles?: 'hearts' | 'stars' | 'petals' | 'fireworks' };
  soundCue?: 'wax_break' | 'flip' | 'heartbeat' | 'celebration' | 'sparkle';
  hotspots?: HotspotDefinition[];
  completionRule: { type: 'all_targets' | 'meter_100' | 'button' | 'passcode'; autoAdvanceMs?: number };
  bindings: Record<string, string>; // e.g. { "items": "{{payload.customItems || defaults}}" }
}
```

### Key Capabilities Enabled Without Code Duplication
1. **Scenes & Timelines:** Templates compose N scenes in sequence (`envelope -> tap_targets -> story_pages -> letter -> keepsake_hub`).
2. **Configurable Animations & Particles:** Shared `<ParticleCanvas>` (confetti, floating hearts, Diwali fireworks, blooming petals) and CSS/WAAPI 3D flip/unfold primitives driven by `transition` + `particles` config—respecting `window.matchMedia('(prefers-reduced-motion: reduce)')` automatically.
3. **Interactive Hotspots:** Declarative `(x%, y%)` or grid hotspots with hit-area >= `44x44px` for mobile tap accessibility, triggering sound cues, popovers, or scene progress.
4. **Unified Audio Layer:** Upgrade `sound.ts` to support Web Audio SFX cues + optional royalty-free ambient loops + user-toggleable mute bar + `AudioContext` unlock on first tap (required by iOS Safari).
5. **Template Versioning (`manifest_version`):** Saving `template_version` on each `cards` row guarantees older recipient links always render identically even when you upgrade a template to v2!
6. **Backward Compatibility:** Keep existing `MiniGames.tsx` / `NewWorlds.tsx` as legacy renderers for existing cards (`version = 1`), and route new manifests (`version >= 2`) through `<ExperiencePlayer />`.
