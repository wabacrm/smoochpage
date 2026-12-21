# SmoochPage 2.0 — Template-by-Template Audit (All 11 Templates)

Inspected from `src/data/templates.ts`, `src/mohit/data/catalog.ts`, `src/components/games/MiniGames.tsx`, `src/components/games/NewWorlds.tsx`, and `src/pages/RecipientPage.tsx`.

---

## Summary Comparison Table

| # | Key | Catalog Slug | Price (Catalog) | Server `card.php` Gate | Core Mechanic |
| :--- | :--- | :--- | :--- | :--- | :--- |
| 1 | `sorry` | `seal-todo-sorry` | Free (`₹0`) | Free (unless photo/mem/passcode) | Mood check -> 4 flip cards (Gussa-meter 100%->0%) -> Chai cup lift |
| 2 | `miss` | `miss-you-closer` | `₹25` | Free (if no photo/mem/passcode) — **MISMATCH** | Press & hold heart to pull 2 avatars from 1,000 km to 0 km |
| 3 | `thanks` | *Missing in catalog!* | N/A | Free (unless photo/mem/passcode) | 3 gift boxes (middle box #1 always wins) -> Untie ribbon |
| 4 | `bday` | `birthday-special` | Free (`₹0`) | **Gated as Pro in `card.php`!** — **BUG** | Tap 3 emoji candles (or "Blow All") -> Celebration |
| 5 | `love` | `for-my-princess` | `₹49` | Pro | Tap 5 stars (`☆` -> `🌟`) to unlock secret note |
| 6 | `cheer` | *Missing in catalog!* | N/A | Free (unless photo/mem/passcode) | Tap 4 rain clouds (`🌧️` -> `☀️`) for sunshine |
| 7 | `loveos` | `loveflix` | `₹149` | Pro | Catch 3 static hearts -> Retro desktop with 3 clickable files |
| 8 | `bestie` | `best-friend-box` | `₹49` | Free (if no photo/mem/passcode) — **MISMATCH** | "Certified Iconic" stamp -> Static 3-item bucket list |
| 9 | `membook` | `memory-book` | `₹59` | Pro | 3-page tap-to-flip digital scrapbook |
| 10 | `diwali` | `diwali-lights` | `₹49` | Pro | Tap 5 diyas (`✨` -> `🔥`) -> Emoji fireworks banner |
| 11 | `dinner` | `sweet-proposal` | `₹69` | Pro | Light candles button -> "May I Have This Slow Dance?" button |

---

## Individual Template Audits

### 1. `sorry` (`seal-todo-sorry` — Manao Mission)
- **Purpose & Experience:** Apology card with a 3-stage flow: mood selector -> 4 treat flip cards melting a "Gussa-meter" from 100% to 0% -> steaming chai cup lift revealing `"psst… 💌"`, ending in a "MAAF ✓" certificate.
- **Animations & Sound:** CSS card flip, meter width transition, `playFlip()`, `playTap()`, `playWaxBreak()`.
- **Bugs / Weaknesses:** Treats (`Dairy Milk Silk`, `Golgappe`, `Rose`, `Double Scoop`) are hardcoded and cannot be customized by the sender; mood choice doesn't change the next screen's copy.
- **2.0 Upgrade:** Let sender customize the 4 peace-offering cards and react dynamically to the mood selected.

### 2. `miss` (`miss-you-closer` — Long Distance)
- **Purpose & Experience:** Hold-to-connect interaction pulling two `PersonaAvatar` characters from `1,000 km apart` down to `0 km`.
- **Animations & Sound:** `setInterval` (60ms) updating `translateX(${progress * 0.72}px)` + `playHeartbeat()` every 25%.
- **Bugs / Weaknesses:**
  - Fixed `0.72px` multiplier assumes a specific track width; can look cramped on narrow 320px phones.
  - `holdTimer` is not cleaned up on unmount if the user navigates away mid-hold.
  - Distance is hardcoded to `1,000 km` instead of letting sender enter their real city distance!
- **2.0 Upgrade:** Custom city-to-city distance (`"Mumbai ↔ London: 7,190 km"`), haptic vibration (`navigator.vibrate`), and cleanup on unmount.

### 3. `thanks` (Thank You — Missing from `/mohit` Catalog)
- **Purpose & Experience:** Pick 1 of 3 gift boxes to find the Golden Gift (`winningBox = 1` hardcoded) and untie the ribbon.
- **Bugs / Weaknesses:** Not listed in `MOHIT_PRODUCTS` (`src/mohit/data/catalog.ts`), so `/mohit/templates` shoppers never see it! Always puts the winning box in the center (`idx === 1`).
- **2.0 Upgrade:** Add to `MOHIT_PRODUCTS`, randomize or allow custom compliments inside each box, and animate an SVG ribbon untying.

### 4. `bday` (`birthday-special` — Birthday)
- **Purpose & Experience:** 3-candle cake (`🔥`/`💨`) where tapping each candle (or `"Blow All Candles"`) extinguishes them and triggers confetti.
- **Bugs / Weaknesses:** **Critical Entitlement Bug:** `catalog.ts` markets it as **Free (`₹0`)**, but `public/api/card.php` (`cardRequiresProEntitlement()`) treats `'bday'` as requiring a Pro credit (`402 no_credits` when a free user tries to publish!). Also, candles are plain emojis (`🍰🎂🍰`) rather than an illustrated layered cake.
- **2.0 Upgrade:** Fix `bday` free status in `card.php`, upgrade to an SVG animated cake with optional microphone blow-detection (with tap fallback) and custom age/wish count.

### 5. `love` (`for-my-princess` — Constellation Love Note)
- **Purpose & Experience:** Tap 5 star buttons (`☆` -> `🌟`) to light up a constellation and reveal the letter.
- **Bugs / Weaknesses:** Stars are static flex buttons with no actual SVG constellation lines connecting them as you tap!
- **2.0 Upgrade:** Render an interactive SVG night sky where tapping each star draws a glowing golden line to the next star, forming a heart constellation.

### 6. `cheer` (Cheer Up — Missing from `/mohit` Catalog)
- **Purpose & Experience:** Tap 4 rain clouds (`🌧️`) to turn them into suns (`☀️`).
- **Bugs / Weaknesses:** Missing from `MOHIT_PRODUCTS`; very short (4 taps, no custom uplifting affirmations).
- **2.0 Upgrade:** Add to catalog, let sender write 4 custom "reasons to smile" revealed behind each cloud, and animate a rainbow arc when all 4 clear.

### 7. `loveos` (`loveflix` — Signature Edition, `₹149`)
- **Purpose & Experience:** Catch 3 static heart buttons to "boot" a retro mini-desktop with 3 clickable files (`Why_U.txt`, `Our_Story.txt`, `Secret_Note.doc`).
- **Bugs / Weaknesses:**
  - Marketed as `LOVEFLIX` ("retro streaming & desktop universe"), yet `LoveOSGame` has generic OS file icons and static hardcoded previews (`${toName} = My favorite human`), not streaming episode cards or custom sender files!
  - Hearts are stationary buttons rather than floating/animated targets.
- **2.0 Upgrade:** True Netflix-inspired ("LOVEFLIX") episode/season memory cards using the sender's uploaded photos & captions, plus custom desktop sticky notes.

### 8. `bestie` (`best-friend-box` — Friendship)
- **Purpose & Experience:** "CERTIFIED ICONIC 🏆" badge screen -> static 3-item bucket list (`Late-night chai`, `4-shot Photo Booth`, `Road trip`) -> letter.
- **Bugs / Weaknesses:** Bucket list items are hardcoded and not editable by the sender; `card.php` treats `bestie` as free while `catalog.ts` prices it at `₹49`.
- **2.0 Upgrade:** Editable bucket list items where the recipient can actually check off/vote on activities and send their picks back.

### 9. `membook` (`memory-book` — Photo Memory Book)
- **Purpose & Experience:** 3-chapter flip-page scrapbook (`Chapter 1`, `Chapter 2`, `Chapter 3`).
- **Bugs / Weaknesses:** Chapter titles, texts, and emojis are hardcoded—even if the user uploaded Polaroids (`mem`), they don't appear inside the 3 scrapbook chapters (they only appear later in `CoupleKeepsakeHub`)!
- **2.0 Upgrade:** Bind uploaded Polaroid photos & captions directly into the 3D page-flip chapters with tactile paper-turn animation.

### 10. `diwali` (`diwali-lights` — Diwali: Diyas & Fireworks)
- **Purpose & Experience:** Dark festive card where tapping 5 diyas (`✨` -> `🔥`) triggers `"🎆 Shubh Diwali! ✨"`.
- **Bugs / Weaknesses:** Fireworks banner is static emoji text (`🎆 🎇 ✨ 🎇 🎆`), not an animated canvas firework burst.
- **2.0 Upgrade:** Lightweight HTML5 `<canvas>` particle fireworks + glowing radial diya light aura + optional festive sitar/chime chord.

### 11. `dinner` (`sweet-proposal` — Candlelight Dinner & Proposal)
- **Purpose & Experience:** 2-button flow: `"Light the Candles 🕯️"` -> `"May I Have This Slow Dance? 💖"` -> letter.
- **Bugs / Weaknesses:** Minimal interaction (just 2 button clicks); uses `💃 🕺` emojis instead of illustrated romantic scene; marketed as "Sweet Proposal" (`₹69`), yet the proposal cartoon only shows if enabled in `CreatorPage` (and is not even exposed in `MohitCreatePage`!).
- **2.0 Upgrade:** Interactive table setup (light candles, pour drinks, tap bouquet, play romantic melody) + guaranteed Proposal Cartoon finale.

---

## New Extraordinary Template Concepts for SmoochPage 2.0
1. **Boarding Pass / "Ticket to Forever"** — Scratch-off destination, QR boarding pass, countdown to next trip/meeting.
2. **Retro Vinyl / Cassette Mixtape** — Spinning vinyl record with custom tracklist of "our songs" + voice/audio note.
3. **Interactive Scratch-Off Fortune** — Finger/mouse `<canvas>` scratch-off reveal for proposals, gender reveals, or anniversary surprises.
4. **3D Pop-Up Bouquet Builder** — Recipient taps stems to bloom a custom bouquet of roses/sunflowers/marigolds.
