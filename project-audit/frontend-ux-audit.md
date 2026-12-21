# SmoochPage 2.0 — Frontend & UX Audit (Every Customer-Facing Route)

Inspected from `src/App.tsx`, `src/mohit/pages/*`, `src/mohit/components/*`, `src/pages/*`.

---

## Route-by-Route Audit

### 1. `/mohit` — Storefront Homepage (`MohitHomePage.tsx`)
- **Current Functionality:** Auto-rotating 3-slide hero carousel, rotating social proof toast, category/explore section, 9-card template grid, FAQ accordion, `MohitNavbar`, `MohitFooter`.
- **UX & Visual Hierarchy:** Clean editorial aesthetic (`#FAF7F5` cream + crimson `#C8385A`). However, the social proof ticker (`SOCIAL_PROOFS`) is hardcoded fake data (`Priya in Mumbai...`), which hurts authenticity as the store scales.
- **Loading/Error States:** Uses `usePageReady(220)` which forces a 220ms skeleton delay on every mount even when data is already in memory—feels slightly artificial on fast connections.
- **Conversion & Missing Features:** No "Continue Draft" banner for signed-in users with unfinished cards; no occasion quick-finder ("Birthday in 2 mins", "Apology", "Long Distance").
- **Recommended Improvements:** Replace fake social-proof array with real anonymized recent creations or verified review highlights; remove artificial 220ms timer; add a "Resume Draft" pill when signed in.

### 2. `/mohit/templates` — Template Marketplace (`MohitTemplatesPage.tsx`)
- **Current Functionality:** Pastel hero with squiggle SVG, live search input, 7 category capsules (`All`, `Birthday`, `Proposal`, `Romance`, `Friendship`, `Festive`, `Sorry & Thanks`), filtered product grid.
- **UX & Conversion Problems:**
  - Only 9 of the 11 templates appear (`thanks` and `cheer` are missing from `MOHIT_PRODUCTS`).
  - No sort options (Price low-to-high, Most Popular, Free First) and no "Free" filter capsule.
  - Uses `usePageReady(200)` artificial delay.
- **Recommended Improvements:** Sync with MySQL `templates` API (`GET /api/templates.php`), add `thanks` and `cheer`, add Free/Price sorting, and show "Unlocked with Pro" badges for VIP/bundle holders.

### 3. `/mohit/templates/:slug` — Template Detail Page (`MohitProductPage.tsx`)
- **Current Functionality:** Product showcase, price/MRP/discount badge, live demo iframe/link, sticky jump nav (`Overview`, `Live Preview`, `Reviews`, `Similar Designs`), `Personalise` CTA (redirects to `/mohit/start` if logged out), share button, and review submission/display.
- **UX & Conversion Problems:**
  - **Price Mismatch:** Displays `₹25`, `₹59`, `₹69`, `₹149`, while `ProUpgradeModal` only offers `₹49`, `₹149`, `₹299`!
  - **Reviews Mixing:** Shows hardcoded `product.reviews` + DB reviews; should prioritize real moderated MySQL reviews.
  - **Mobile Usability:** Embedded live-demo iframe height and jump-nav scroll offset should be tested across iOS Safari (`100dvh`) to avoid double scrollbars.
- **Recommended Improvements:** Display the exact checkout price that `razorpay-order.php` will charge; add a "Watch 15s Preview" interactive preview mode without forcing a full-page `/demo` navigation.

### 4. `/mohit/demo/:slug` — Fullscreen Demo (`MohitDemoPage.tsx`)
- **Current Functionality:** Top demo bar (`Back`, demo pill, `Make Yours` CTA) + `RecipientPage` rendered with sample demo payload.
- **UX Problems:** Users cannot toggle between **Hinglish / English** or **Mobile / Desktop** frame inside the demo, and clicking `Make Yours` while logged out routes through `/mohit/start` without preserving any demo language choice.
- **Recommended Improvements:** Add Hinglish/English toggle + "Use this template" sticky pill.

### 5. `/mohit/create/:slug` — Modern Card Editor (`MohitCreatePage.tsx`)
- **Current Functionality:** 3-step circular stepper (1: Form, 2: Preview, 3: Publish & Share + Email + Feedback), single photo upload with palette extraction, passcode input, `ProUpgradeModal` on paid publish.
- **UX & Functional Problems:**
  - **Missing Keepsake Modules:** Lacks Days Together timer, Countdowns, Multi-photo Polaroid gallery, Virtual Gifts, Proposal Cartoon, Love List, Promises, and Poem Helper (all of which exist in `CreatorPage.tsx`!).
  - **No Draft Autosave:** Refreshing or accidentally closing the tab loses all typed text and uploaded photo.
  - **No Inline Validation on Step 1:** Users can advance to Step 2 with empty names (falls back to `'Aditi'`/`'Rohan'`).
- **Recommended Improvements:** Unify `CoupleStudioPanel` modules as collapsible accordion sections in Step 1, add `localStorage` + MySQL draft autosave, and add live side-by-side phone preview on desktop.

### 6. `/` — Classic Studio (`CreatorPage.tsx`)
- **Current Functionality:** Full-featured single-page studio with 11 templates, themes, language toggle, `CoupleStudioPanel` (all 12 couple features), live preview, QR modal, and `ProUpgradeModal`.
- **UX Problems:** Very long vertical scroll on mobile; competes with `/mohit` as a second completely different UI/brand entry point.
- **Recommended Improvements:** Keep `/` functional for existing bookmarks, or add a banner/link bridging `/` and `/mohit`, while making `/mohit` the primary polished storefront.

### 7. `/mohit/auth` & `/mohit/start` — Authentication (`MohitAuthPage.tsx`, `MohitAuthModal.tsx`)
- **Current Functionality:** Firebase Email/Password Sign-In, Sign-Up, Google Sign-In popup, Password Reset email, backend `/api/auth-sync.php` sync.
- **UX Problems:** Good clean modal; on mobile in-app browsers (Instagram/WhatsApp WebView), `signInWithPopup` can be blocked—`signInWithRedirect` fallback should be supported for WebViews.
- **Recommended Improvements:** Add `signInWithRedirect` fallback if `auth/popup-blocked` or in-app WebView user agent is detected.

### 8. `/mohit/account` — User Dashboard (`MohitAccountPage.tsx`)
- **Current Functionality:** Profile card (name edit, verified badge, Pro credits badge, 4-stat bar), tabs (`My Gifts`, `Payments`, `Wishlist`, `Refer & Earn`, `Settings`), QR modal.
- **UX & Functional Problems:**
  - `Wishlist` and `Refer & Earn` tabs are mostly static placeholders (referral code `LOVE20` is global, not per-user tracked).
  - No "Edit Card" or "Delete Card" action button on `My Gifts` items even though `card.php` already supports `PUT` and `DELETE`!
  - `history` initializes from `ptrexx_card_history_v1` `localStorage` before server fetch completes.
- **Recommended Improvements:** Wire "Edit" (re-open in editor) and "Delete" (call `DELETE /api/card.php?id=...`) on `My Gifts`, remove `ptrexx_card_history_v1` initialization when signed in, and show credit transaction history.

### 9. `/mohit/analytics/:id` — Card Analytics (`MohitAnalyticsPage.tsx`)
- **Current Functionality:** Displays Opens, Visits, Responses, Last Opened, Timeline, and Session log using `apiRequest('/api/account.php?action=analytics', { auth: true })`.
- **UX Problems:** Clicking `"Renew →"` links to `/pricing` instead of opening checkout/extensions; still falls back to `localStorage` `ptrexx_card_history_v1` for header title if `dbStats` hasn't loaded yet.
- **Recommended Improvements:** Add share/QR quick actions and remove `localStorage` dependency.

### 10. `/:template/*` — Recipient Experience (`RecipientPage.tsx`)
- **Current Functionality:** Fetches card from `card.php` (or decodes `#m=` hash), sets `noindex, nofollow`, records `visit`/`open`/`response`, renders 4 stages (`WaxSealEnvelope` -> Game -> `LetterReveal` -> `CoupleKeepsakeHub` + Ending).
- **UX & Functional Problems:**
  - `CoupleKeepsakeHub` partner replies save to `localStorage` and create `#m=` links instead of saving to MySQL!
  - `WaxSealEnvelope` (`isLocked`) has clean server-side unlock, but `onOpen` records `open` without tracking which game step was completed.
  - No `prefers-reduced-motion` toggle and no floating mute/accessibility bar on all scenes cleanly.
- **Recommended Improvements:** Persist partner replies to MySQL (`POST /api/card.php?action=partner_reply`), add `prefers-reduced-motion` support, and add smooth scene transitions.

### 11. `/about`, `/pricing`, `/privacy-policy`, `/terms`, `/refund-policy`, `/contact` (`LegalPages.tsx`)
- **Current Functionality:** Clean Razorpay-compliant legal/policy pages + Pricing page opening `ProUpgradeModal`.
- **UX Problem:** `PrivacyPolicyPage` mentions cards are stored in browser `localStorage` and `#m=` URLs—this copy is outdated now that authenticated cards are stored in MySQL. `ContactPage` form should route through an authenticated or rate-limited PHP contact endpoint/SMTP instead of client-only toast.
- **Recommended Improvements:** Update Privacy Policy copy for Firebase Auth + MySQL storage; wire Contact form to PHP SMTP + `email_logs`.
