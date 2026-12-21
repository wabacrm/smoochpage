# SmoochPage — Frontend Responsiveness Audit (Task 1 Audit)

**Audit Date:** `2026-12-14`  
**Live Browser Tool Verification:** **11 routes × ALL 12 requested viewports = 132 route-viewport checks** (0 untested viewports!), supplemented by static CSS audit of [`src/index.css`](file:///Users/rexmedia/Downloads/smoochpage/src/index.css) (3,042 lines, **0 `@media` queries**) and [`src/mohit/mohit.css`](file:///Users/rexmedia/Downloads/smoochpage/src/mohit/mohit.css) (2,474 lines, **13 `@media` queries** at `860, 780, 760×2, 720×3, 640, 600, 580, 560, 520×2`).

> **Measurement Note:** Direct `page.evaluate` is disabled in the browser tool, so horizontal overflow was measured via `body` and visible child element bounding boxes (`box.x + box.width > viewportWidth`) plus visual screenshot verification.

---

## 1. Viewports Verified (12 / 12)

- **Mobile:** `320×640`, `360×740`, `375×812`, `390×844`, `414×896`, `430×932`
- **Tablet:** `768×1024`, `820×1180`, `1024×768`
- **Desktop:** `1280×800`, `1440×900`, `1920×1080`
- **Console / Network Errors Across All 132 Checks:** `0` console errors, `0` HTTP `>= 400` failed requests.

---

## 2. Live Route × Viewport Defect Matrix

| Route | `320px` | `360px` | `375px` | `390px` | `414px` | `430px` | `768px` | `820px` | `1024px` | `1280px` | `1440px` | `1920px` |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| `/` (legacy `CreatorPage`) | **CLIP +100px** (hdr `0`), **+39px** (`Pro`, `Jashn`) | **CLIP +60px** (hdr `0`) | **CLIP +45px** (hdr `0`) | **CLIP +30px** (hdr `0`) | **CLIP +6px** (hdr `0`) | OK | OK | OK | OK | OK | OK | OK |
| `/mohit` | **OVERFLOW +25px** (`Sign in`) | OK | **`Sign in` wraps 2 lines** | OK | OK | OK | **OVERFLOW +34px** (`Sign in`) & wraps 2 lines | OK | OK | OK | OK | OK |
| `/mohit/templates` | **OVERFLOW +25px** (`Sign in`) | OK | OK | OK | OK | OK | **OVERFLOW +34px** (`Sign in`) | OK | OK | OK | OK | OK |
| `/mohit/templates/for-my-princess` | **OVERFLOW +25px** (`Sign in`) | OK | Dual underline on click | OK | OK | OK | **OVERFLOW +34px** (`Sign in`) | OK | OK | OK | OK | OK |
| `/mohit/demo/loveflix` | Blank iframe @ ~950ms (loads after) | OK | OK | OK | OK | OK | OK | OK | OK | OK | OK | OK |
| `/mohit/create/birthday-special` (unauth gate) | OK | OK | OK | OK | OK | OK | OK | OK | OK | OK | OK | OK |
| `/mohit/auth` | OK | OK | OK | OK | OK | OK | OK | OK | OK | OK | OK | OK |
| `/mohit/account` (unauth gate) | OK | OK | OK | OK | OK | OK | OK | OK | OK | OK | OK | OK |
| `/admin` (auth gate) | OK | OK | OK | OK | OK | OK | OK | OK | OK | OK | OK | OK |
| `/pricing` | OK | OK | OK | OK | OK | OK | OK | OK | OK | OK | OK | OK |
| `/nonexistent/test-404` | OK (wrong 404 page) | OK | OK | OK | OK | OK | OK | OK | OK | OK | OK | OK |

*(Note: Authenticated inner views of `/mohit/create/:slug`, `/mohit/account`, `/mohit/analytics/:id`, `/admin` tabs, and individual recipient games were audited statically via CSS rather than live browser because no production login was performed.)*

---

## 3. Confirmed Live Responsive Defects (Mobile First)

1. **[P1] Legacy `/` (`CreatorPage`) header & chip clipping at `320px–414px`**
   - *Evidence:* Outer `body` clips children horizontally so scrollWidth appears `0`, while header History `"0"` button (`x=367, w=53, right=420`) clips **`+100px` @ 320px**, **`+60px` @ 360px**, **`+45px` @ 375px**, **`+30px` @ 390px**, **`+6px` @ 414px**. `"Pro"` pill and `"Jashn"` category chip clip **`+39px` @ 320px**. Decorative heart SVG subtly overlaps `"Ek"` in hero headline on narrow mobile. Fits cleanly only at `>=430px`.
   - *Fix:* Add `flex-wrap: wrap` / compact padding / `@media (max-width: 480px)` rules to legacy header & filter chips (or redirect `/` to `/mohit`).

2. **[P1] Storefront `MohitNavbar` `Sign in` overflow at `320px` (+25px) and `768px` (+34px) + 2-line wrap**
   - *Routes:* `/mohit`, `/mohit/templates`, `/mohit/templates/for-my-princess`.
   - *Evidence:*
     - **`320×640`:** `Sign in` (`x=277, w=67, right=345`) overflows `+25px` right edge (`mohit.css:41-52, 194-215`, `.mohit-root` lacks `overflow-x: hidden`).
     - **`768×1024`:** `Sign in` (`x=741, w=61, right=802`) overflows `+34px` because desktop nav (`Templates`, `Birthdays`, `Love`, `Pricing`, `Help`, search pill, `Sign in`) activates at `768px` before there is enough room.
     - **`375×812` & `768×1024`:** `Sign in` lacks `white-space: nowrap`, wrapping onto 2 lines (`"Sign\nin"`).
   - *Fix:* Raise desktop-nav breakpoint from `760/768px` to `>=900–960px`, add `white-space: nowrap; flex-shrink: 0` on `.m-signin-pill`, and tighten `gap`/logo size at `<=360px`.

3. **[P2] Product sticky jump-nav dual underline glitch at `375×812`**
   - *Route:* `/mohit/templates/for-my-princess`.
   - *Evidence:* Clicking `"Reviews (412)"` showed `"Overview"` retaining the dark active underline while `"Reviews (412)"` showed a pink underline simultaneously.
   - *Fix:* Suppress scroll-spy flicker during programmatic smooth scroll and ensure single active indicator styling.

4. **[P2] `/mohit/demo/loveflix` iframe slow paint @ `320px` + banner wrap**
   - *Evidence:* At `320×640` (~950ms post-`domcontentloaded`), iframe showed blank cream frame (no skeleton); painted cleanly later. Wrapping `.m-demo-banner` eats vertical space while bezel enforces `minHeight: 540px`, forcing page scroll on short phones.

---

## 4. Static CSS Responsive Risks (Inner Authenticated / Recipient Views — Not Live-Tested Signed-In)

| Severity | File:Line | Component / Rule | Risk |
|---|---|---|---|
| **P1** | `MiniGames.tsx:216,223` | `MissGame` avatars | Hardcoded `translateX(±progress*0.72px)` (144px total in 108px gap at 320px) → **36px avatar overlap at 320px**. |
| **P1** | `src/index.css:3001-3005` | `DiwaliGame` `.diya-row` | Lacks `flex-wrap: wrap`; 5 buttons (~280–290px) overflow 244px inner width at 320px and get clipped. |
| **P2** | `src/mohit/mohit.css:1555-1559` | `.m-rform-grid` (review form) | Fixed `1fr 1fr 80px` with no mobile `@media` rule → Name & City squeezed to ~78px at 320px. |
| **P2** | `src/mohit/mohit.css:2407-2418` | `.m-notif-dropdown` | `right: 0; width: 290px` anchored left of avatar → can overflow off left edge at 320px. |
| **P2** | `src/mohit/mohit.css:1068-1085` | `.m-proof-toast` | `position: fixed; bottom: 18px; left: 18px` with no `right`/`max-width`; can overlap `.m-mobile-sticky-bar` (`z-index: 50`). |
| **P2** | `src/mohit/mohit.css:724-732`, `src/index.css:801-808` | `.m-auth-card`, `.modal-card` | No `max-height` or `overflow-y: auto` → clipped modals on short/landscape viewports. |
| **P2** | `src/mohit/mohit.css:2225` | `.m-create-title-tag` | `white-space: nowrap` with no ellipsis → can crowd circular stepper at 320px on long titles. |
| **P2** | `src/index.css:1796,2569,2825-2835` | `AdminPage` `.admin-list-row`, `.diag-grid`, `.inline-add-row` | Lack `flex-wrap`/`min-width: 0`/`overflow-wrap: anywhere` → long IDs/emails/subjects overflow horizontally; 3-col `.diag-grid` rigid on mobile. |
| **P2** | `src/index.css` (all 3,042 lines) | Legacy creator/recipient CSS | **0 `@media` queries**; rigid 3-col `.gift-row` (`:1436`), 4-col `.timer-grid` (`:1997`), 4-col `.how-it-works-strip` (`:2863`). |
| **P2** | `src/mohit/mohit.css:218-243,406-412` | `.m-hero-slide` | Fixed `height: 290px` (`240px` `<=600px`) inside `overflow: hidden` risks vertical clipping when text wraps or user zooms text. |
| **P2** | Multiple | Touch targets `< 44×44px` | `.m-dot` (`7×7`), `.m-circ-node` (`28×28`), `.m-auth-close` (`30×30`), `.modal-close` (`32×32`), `.m-drawer-close`/`.m-search-go` (`34×34`), `.m-stage-heart`/`.m-notif-btn`/`.m-profile-avatar-btn`/mobile `.m-search-pill` (`36×36`). |
