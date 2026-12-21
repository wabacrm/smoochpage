# SmoochPage 2.0 — Advanced Editor Audit

Inspected from `src/mohit/pages/MohitCreatePage.tsx`, `src/pages/CreatorPage.tsx`, `src/components/CoupleStudioPanel.tsx`, and `src/utils/codec.ts`.

---

## 1. Current Editor Comparison

| Capability | `CreatorPage.tsx` (`/`) | `MohitCreatePage.tsx` (`/mohit/create/:slug`) | Production Gap |
| :--- | :--- | :--- | :--- |
| **UX Flow** | Single long-scroll studio | Clean 3-step circular stepper (`1 -> 2 -> 3`) | Stepper UX is superior, but missing features |
| **Couple Keepsake Modules** | All 12 modules (Days Together, Countdowns, Multi-photo Polaroids, Virtual Gifts, Proposal Cartoon, Love List, Promises, Poem Helper, Partner Prompt) | Only basic Name, Note, 1 Photo, Passcode | **Major gap:** `/mohit` buyers don't get the rich Keepsake modules! |
| **Text Positioning & Fonts** | Fixed layout, fixed fonts | Fixed layout, fixed fonts | No font pair selector (Serif, Handwritten, Clean Sans) |
| **Image Uploads & Cropping** | Client canvas resize (`compressImageToDataUrl` 220px) into base64 | Client canvas resize (210px) + palette extract | **210px is low-res** on Retina phones; **no cropper**; base64 bloats MySQL `LONGTEXT` |
| **Stickers & Decorations** | Theme-based doodles (`Doodles.tsx`) | None | No custom sticker/badge placement |
| **Undo / Redo** | None | None | Accidental edits cannot be undone |
| **Draft Autosave** | None | None | Page refresh loses all form state & photos |
| **Mobile Live Preview** | Modal preview | Step 2 iframe preview | No instant split-screen preview on desktop |
| **Export** | PNG Keepsake Snapshot (`snapshot.ts`) | QR + Link | No 1080x1920 Instagram Story / Reel cover export |

---

## 2. Recommended Beginner-Friendly Editor 2.0 Architecture

Keep `MohitCreatePage`'s **3-Step Guided Stepper** (it converts much better than a complex Photoshop-like canvas!), and upgrade it with:
1. **Step 1 — Guided Accordion Builder:**
   - **Essentials (Always Open):** To/From names, Occasion, Language (Hinglish/English), Main Message (+ AI Poem/Message Helper), Main Photo with **1:1 / 4:5 interactive cropper** (upgraded to `640px` WebP/JPEG stored via dedicated upload endpoint or compressed <= 250KB).
   - **Visual Style:** Theme preset (`Parchment`, `Blush`, `Midnight`, `Desi Utsav`, `Photo Palette`), Font Pair (`Editorial Serif`, `Handwritten`, `Modern Sans`), Ambient Sound toggle.
   - **Interactive Keepsake Add-ons (Collapsible):** Days Together, Special Countdowns, Multi-Photo Polaroid Gallery (drag-to-reorder!), Virtual Gifts, Promises, Love List, Proposal Cartoon, Secret Passcode + Hint.
2. **Autosave & Undo/Redo:**
   - Debounced autosave (`1.5s`) to `localStorage` draft key (`draft_<slug>`) + MySQL `card_drafts` (or `cards.is_active = 0` draft status) so users never lose work across devices.
   - Lightweight state history stack (`useUndoRedo`, max 20 snapshots) for text/reorder actions.
3. **Desktop Split-Screen / Mobile Step-2 Live Preview:**
   - On desktop (`>= 1024px`), render a sticky live phone frame right beside Step 1 updating in real time; on mobile, keep the clean Step 2 preview + sticky bottom bar.
4. **High-Quality Exports:**
   - Instant link + QR code + WhatsApp share + **Downloadable Keepsake Card PNG** (`1080x1350` / `1080x1920`).
