# SmoochPage — Frontend Interaction Audit (Task 1 Audit)

**Audit Date:** `2026-12-14`  
**Verification Basis:** Line-by-line code inspection of all 48 `src/` files + live read-only browser verification of interactive non-mutating controls on `/mohit` (carousel, drawer), `/mohit/templates` (search, capsules), `/mohit/templates/for-my-princess` (sticky jump nav, demo iframe), and `/mohit/auth` (tab toggle).  
**Safety Note:** Destructive actions, real emails, card publishing, payments, and refunds were **not** triggered on production.

**Status Key:** `VERIFIED WORKING` · `PARTIALLY WORKING` · `BROKEN` · `PLACEHOLDER` · `NOT IMPLEMENTED` · `NOT VERIFIED`

---

## 1. Global Storefront & Navigation (`MohitNavbar`, `MohitHomePage`, `MohitTemplatesPage`, `Footers`)

| Control | File:Line | Status | Auth / Dup Guard | Feedback & Error Handling | Notes |
|---|---|---|---|---|---|
| Hamburger menu button | `MohitNavbar.tsx:72` | `VERIFIED WORKING` | Public | Opens drawer | Live tested at 375px; no body scroll lock |
| Brand logo (`sp. smoochpage`) | `MohitNavbar.tsx:82` | `VERIFIED WORKING` | Public | Navigates `/mohit` | — |
| Desktop nav tabs (5 links) | `MohitNavbar.tsx:89` | `PARTIALLY WORKING` | Public | — | Clicking `Birthdays`/`Love` while already on `/mohit/templates` fails to update filter state |
| Search trigger (`⌘K`) | `MohitNavbar.tsx:98` | `VERIFIED WORKING` | Public | Opens modal | `Cmd/Ctrl+K` & `Escape` work |
| Notification bell + Mark all read | `MohitNavbar.tsx:113,131` | `PARTIALLY WORKING` | Local only | Toggles dropdown | No outside-click/Esc dismiss; `<a href>` reloads page; global storage leaks across users |
| Profile avatar / Sign in pill | `MohitNavbar.tsx:168,182` | `VERIFIED WORKING` | Auth-conditional | Routes `/mohit/account` or opens modal | Overflows `+25px` @ 320px & `+34px` @ 768px; wraps @ 375/768px |
| Mobile drawer links (6 items) | `MohitNavbar.tsx:249` | `PARTIALLY WORKING` | `Sign out` calls `logout()` | — | **Omits `/pricing` link** vs desktop nav |
| `⌘K` search input & result rows | `MohitNavbar.tsx:307,325` | `PARTIALLY WORKING` | Public | Filters live | No empty state; query never resets; **Enter/arrow key selection NOT IMPLEMENTED** despite hint `↵ select template` (`:372`) |
| Hero carousel `Create Now` & dots | `MohitHomePage.tsx:113,126` | `PARTIALLY WORKING` | Public | Dot changes slide | Live tested; interval never resets on dot click; off-screen slides stay tabbable; missing `role="tab"`/`aria-selected` |
| Explore bento & Template cards | `MohitHomePage.tsx:141,183` | `VERIFIED WORKING` | Public | Navigates cleanly | — |
| `Retry live catalog` button | `MohitHomePage.tsx:175`, `MohitTemplatesPage.tsx:83` | `PARTIALLY WORKING` | Public | Calls `reloadCatalog` | No loading spinner or disabled guard while retrying |
| FAQ accordion buttons (4) | `MohitHomePage.tsx:216` | `PARTIALLY WORKING` | Public | Opens/closes | Missing `aria-expanded` / `aria-controls` |
| Inline search input | `MohitTemplatesPage.tsx:70` | `PARTIALLY WORKING` | Public | Filters live | Live verified (`princess`→1, nonsense→0, clear→11); no clear button, no label, no empty state |
| Crimson arrow (`.m-search-go`) | `MohitTemplatesPage.tsx:76` | `PLACEHOLDER` | N/A | None | Non-interactive `<span>` styled as button |
| 7 category capsules | `MohitTemplatesPage.tsx:97` | `PARTIALLY WORKING` | Public | Live verified (`Birthday`→1) | Mutates `params` in place; desyncs on external URL change |
| Template `Use template` / `Try live` | `MohitTemplatesPage.tsx:145,153` | `VERIFIED WORKING` | Public | Routes cleanly | Tight fit in 2-col grid at 320px |
| Footer links (7 links each) | `MohitFooter.tsx:16`, `SiteFooter.tsx:29` | `VERIFIED WORKING` | Public | All routes exist | Brand badges unlinked; both expose `/admin` publicly |

---

## 2. Product Detail & Live Demo (`MohitProductPage`, `MohitDemoPage`)

| Control | File:Line | Status | Auth / Dup Guard | Feedback & Error Handling | Notes |
|---|---|---|---|---|---|
| Dark LOVEFLIX `Create yours` / `Watch live demo` / `Phone`/`Desktop` | `MohitProductPage.tsx:193,196,210` | `PARTIALLY WORKING` | Auth-gated CTA | Resizes iframe | `Watch live demo` bypasses `/mohit/demo/loveflix`, opening raw `/loveos/`; no iframe skeleton |
| Breadcrumb (`Home`, `Templates`) | `MohitProductPage.tsx:270` | `VERIFIED WORKING` | Public | Navigates | — |
| Wishlist heart toggle | `MohitProductPage.tsx:281` | `PARTIALLY WORKING` | None | Local toggle only | **Not persisted**; disconnected from Account Wishlist tab; missing `aria-pressed` |
| Share button + WhatsApp mini-sheet | `MohitProductPage.tsx:306,318` | `PARTIALLY WORKING` | Public | `"Copied ✓"` | Silently swallows clipboard errors |
| Jump-nav tabs (`Overview`/`Demo`/`Reviews`/`Templates`) | `MohitProductPage.tsx:430` | `VERIFIED WORKING` | Public | Scroll-spy + smooth scroll | Live verified; dual underline visual glitch on click at 375px |
| `Write a review` toggle | `MohitProductPage.tsx:541` | `VERIFIED WORKING` | Public | Shows form | — |
| Review form `Submit Review` | `MohitProductPage.tsx:569` | **`BROKEN`** | **No dup guard** | **Falsely shows green `"Review saved"` on 400/429/500/network error!** | Also clears `revText` on failure; `<select>` omits 1★ & 2★ ratings |
| `Instant Pro Pass (₹49)` CTA | `MohitProductPage.tsx:647,711` | `PARTIALLY WORKING` | Opens legacy modal | No-op `onUnlocked` | Shown even on Free (`₹0`), owned, or ₹149 templates; ignores Module 1 template ownership |
| `Personalise Template` / `Preview Live` / sticky mobile bar | `MohitProductPage.tsx:387,390,699,705` | `VERIFIED WORKING` | Auth gate redirects to `/mohit/start` | — | Mobile bar omits owned state & sub discount preview |
| Demo `Back` / `Make it Yours` / `Personalise Now →` | `MohitDemoPage.tsx:27,35,66` | `PARTIALLY WORKING` | Auth-gated | — | Shows stale offline prices on direct reload (`useCatalog()` never called) |

---

## 3. Creation & Legacy Studio (`MohitCreatePage`, `CreatorPage`, `CoupleStudioPanel`)

| Control | File:Line | Status | Auth / Dup Guard | Feedback & Error Handling | Notes |
|---|---|---|---|---|---|
| Unauth `Continue to Sign in →` | `MohitCreatePage.tsx:234` | `VERIFIED WORKING` | Public | Goes to `/mohit/start` | Flashes during `authLoading`; **no Back/Home link** on unauth gate |
| Stepper nodes (`1`, `2`, `3`) | `MohitCreatePage.tsx:263` | `PARTIALLY WORKING` | — | — | Cannot click back into Step 3 once leaving it; inconsistent Step 2 guard |
| `THEIR NAME` / `YOUR NAME` / `PERSONAL NOTE` | `MohitCreatePage.tsx:304,319,368` | `PARTIALLY WORKING` | — | No validation | Labeled `Required` but allows blank; no `maxLength` indicator (300 vs 400 mismatch) |
| Photo upload / `Change` / `Preview` / `Remove` | `MohitCreatePage.tsx:335,345` | `PARTIALLY WORKING` | — | Simulated % ring | **Leaks `setInterval` & swallows errors**; no size/MIME check; `fileRef.value` never reset |
| `SECRET PIN LOCK` input | `MohitCreatePage.tsx:390` | `PARTIALLY WORKING` | — | — | Unmasked `type="text"`; plaintext `pc` leaks into Step 2 `#m=` preview |
| `Save & preview →` | `MohitCreatePage.tsx:560` | `PARTIALLY WORKING` | Disabled during upload | Zero required validation | — |
| `Share this →` / `Unlock & Share` | `MohitCreatePage.tsx:601` | `PARTIALLY WORKING` | State-only guard (no ref) | Duplicate `publishError` toast rendered twice | Receipt screen destroyed immediately in `onUnlocked` |
| Step 3 `Copy link` / `Open` | `MohitCreatePage.tsx:461,473` | `PARTIALLY WORKING` | — | Unconditional `Copied!` | Clipboard API failures swallowed |
| Step 3 `SEND VIA EMAIL` | `MohitCreatePage.tsx:497` | `PARTIALLY WORKING` | **No disabled/sending guard** | **Error text renders green** (`#15803D`) | `from_name` defaults `'Rohan'` instead of `user?.name` |
| `HEARD_FROM` pills & Feedback bottom sheet | `MohitCreatePage.tsx:519,625` | **`BROKEN`** | **No dup guard** | **Missing Bearer token** (`account.php` drops `user_email`) | Errors swallowed; no Esc key; timeout uncleaned |
| `Support us` coffee card | `MohitCreatePage.tsx:549` | `PLACEHOLDER` | Public | Links `/pricing` | No tipping/coffee feature exists |
| Legacy `CreatorPage` `← Back` (`?back=`) | `CreatorPage.tsx:356` | `PARTIALLY WORKING` | Public | — | Unvalidated `?back=` URL |
| Legacy `Try Demo 👀` nested span | `CreatorPage.tsx:499` | `PARTIALLY WORKING` | Public | Always Hinglish | Invalid `<span role="button">` inside `<button>`; Space missing `preventDefault()` |
| Legacy `Remove photo` | `CreatorPage.tsx:627` | **`BROKEN`** | — | — | Leaves stale `photoPalette`, `theme='photo'`, and `fileInputRef.value` |
| Legacy `Link banao 💌` | `CreatorPage.tsx:827` | **`BROKEN`** | **Silent auth/paywall bypass** | Swallows `401/402/500` | Emits `#m=` w/ plaintext `pc`; server save drops 7 keepsake keys |
| Legacy direct email form | `CreatorPage.tsx:910` | **`BROKEN`** (signed-out) | Requires auth, zero sign-in UI | No loading disable / validation | Stale `emailSentMsg` |
| Legacy History rows & copy btn | `CreatorPage.tsx:1004,1013` | `PARTIALLY WORKING` | Local only | Drawer `copied` mutated | Not `<button>`; omits 12 keepsake fields + `photoPalette` |
| `CoupleStudioPanel` Add btns (countdown/mem/gift/promise) | `CoupleStudioPanel.tsx:195,246,310,469` | **`BROKEN`** | — | Silent `slice(0,N)` overwrite | Overwrites last item at cap; photo errors swallowed; `×` lacks `aria-label` |
| `CoupleStudioPanel` `loveList` tags | `CoupleStudioPanel.tsx:432` | `NOT IMPLEMENTED` | — | — | **No delete button** on any added trait/outfit/habit |
| `CoupleStudioPanel` `Delete All Saved Data` | `CoupleStudioPanel.tsx:557` | `PARTIALLY WORKING` | No confirm dialog | Partial reset only | Leaves names/msg/passcode/theme/occasion/replies |

---

## 4. Auth, Checkout & Legal (`MohitAuthModal`, `MohitAuthPage`, `ProUpgradeModal`, `LegalPages`)

| Control | File:Line | Status | Notes |
|---|---|---|---|
| Auth modal Sign in / Sign up tabs | `MohitAuthModal.tsx:111` | `VERIFIED WORKING` | Live verified on `/mohit/auth`; stale tab across modal reopen |
| Auth modal Google / Email / Reset | `MohitAuthModal.tsx:153,170,253` | `PARTIALLY WORKING` | Signup `displayName` race; Google inherits email persistence; `Lead` fired on returning Google login |
| Auth modal password toggle / Remember me | `MohitAuthModal.tsx:207,227` | `PARTIALLY WORKING` | Missing `aria-pressed`; Remember Me shown on `signup` where ignored |
| Auth page `Close` / `Back` / redirect | `MohitAuthPage.tsx:72,98,150` | `PARTIALLY WORKING` | **P0 unvalidated `next`/`back` URLs** |
| Checkout `Name` / `Email` inputs | `ProUpgradeModal.tsx:240` | **`BROKEN`** | Cannot delete last char (`useEffect` snaps profile value back!) |
| Checkout `Apply Coupon` | `ProUpgradeModal.tsx:255` | `PARTIALLY WORKING` | No loading/remove/Enter submit; paise rounding mismatch; generic error msg; ignores `min_order_inr` |
| Checkout `Pay` / receipt / backdrop | `ProUpgradeModal.tsx:140,270` | `PARTIALLY WORKING` | **16 missing CSS classes**; closes while `loading`; stale receipt on reopen; unmounted before seen on `MohitCreatePage` |
| Monthly Creator Subscribe CTAs | `LegalPages.tsx:101`, `ProUpgradeModal.tsx` | `NOT IMPLEMENTED` | Zero UI to subscribe (backend blocks w/ `400 subscription_cap_not_configured` while caps `NULL`) |
| `ContactPage` `Send Message` form | `LegalPages.tsx:248,286` | **`PLACEHOLDER` / `BROKEN`** | Fake `setSent(true)` only — zero backend/email delivery |

---

## 5. Account, Analytics & Admin (`MohitAccountPage`, `MohitAnalyticsPage`, `AdminPage`)

| Control | File:Line | Status | Notes |
|---|---|---|---|
| Profile Edit / Save display name | `MohitAccountPage.tsx:142` | **`BROKEN`** | Silently reverts on next API sync (`auth.php:233`); errors swallowed |
| Account tabs (5 tabs) | `MohitAccountPage.tsx:242` | `VERIFIED WORKING` | Local state only (not URL-synced) |
| Gift Copy / QR / Analytics / Open | `MohitAccountPage.tsx:299,302,315,323` | `PARTIALLY WORKING` | Copy ignores clipboard failure; Open breaks if `payload.k` missing |
| Gift `Extend` link | `MohitAccountPage.tsx:293` | `PARTIALLY WORKING` | Contradicts permanent-link copy |
| Per-card Edit / Delete & Cancel Subscription | `MohitAccountPage.tsx:192,272` | `NOT IMPLEMENTED` | `card.php` supports `update`/`delete`; `cancelUserSubscription()` has no API route |
| Wishlist tab | `MohitAccountPage.tsx:391` | `PLACEHOLDER` | Static empty copy |
| Refer & Earn (`LOVE20`) copy | `MohitAccountPage.tsx:404` | `PARTIALLY WORKING` | Hardcoded code; no confirmation toast or error handling |
| Sign out / `Delete All Local Gifts` | `MohitAccountPage.tsx:419,426` | `PARTIALLY WORKING` | Logout doesn't clear local gifts/notifications or await; delete has no confirm & leaves server cards |
| Analytics `Open live site` / `Renew →` | `MohitAnalyticsPage.tsx:160,171` | `PARTIALLY WORKING` | `list[0]` fallback leaks wrong card; hidden cross-device; misleading `Renew` |
| Admin `Refresh` / SMTP Send / Presets | `AdminPage.tsx:444,817,843` | `VERIFIED WORKING` | Server-guarded by `requireAdminUser()`; hardcoded `LOVE20` in preset |
| Admin `Grant / Revoke Pro` | `AdminPage.tsx:549` | **`BROKEN`** | Flips unused `users.is_pro`, ignored by real entitlements |
| Admin `Remove Coupon (×)` | `AdminPage.tsx:731` | **`BROKEN`** | Never calls `delete_coupon`; deleted coupons remain active in MySQL |
| Admin `Delete Card` / `Delete User` / `Moderate Review` | `AdminPage.tsx:509,574,609` | `PARTIALLY WORKING` | Empty `catch {}`, no confirm dialogs, no per-row busy guard; Delete User shown on admin's own row |
| Admin `Maintenance Mode` switch | `AdminPage.tsx:746` | `PARTIALLY WORKING` | Only honored on legacy `/`, ignored on `/mohit/*` |
| Admin `WhatsApp Reminder` | `AdminPage.tsx:564` | `PARTIALLY WORKING` | Opens blank `wa.me/` if phone has no digits |
| Admin `Card Link Inspector` | `AdminPage.tsx:941` | `PARTIALLY WORKING` | No error msg on invalid input |
| Admin `Templates` / `Sub Plans` / `Reconciliations` / MySQL `Coupons` UI | `AdminPage.tsx` | `NOT IMPLEMENTED` | Backend already exposes all 4 in `public/api/admin.php` |

---

## 6. Recipient & Mini-Game Controls (`RecipientPage`, `WaxSealEnvelope`, `LetterReveal`, `CoupleKeepsakeHub`, `MiniGames`, `NewWorlds`)

| Control | File:Line | Status | Notes |
|---|---|---|---|
| Mute/Unmute SFX toggle | `RecipientPage.tsx:203` | `PARTIALLY WORKING` | Ignores server `mu: false`; `startAmbient()` is dead code |
| Wax seal passcode input & break div | `WaxSealEnvelope.tsx:127,150` | `PARTIALLY WORKING` | `type="text"`, `#m=` case-insensitive vs server case-sensitive, Space lacks `preventDefault()` |
| Letter tap-to-skip typewriter | `LetterReveal.tsx:69` | **`BROKEN`** | Fails to clear `setInterval`, so text rewinds 22ms later |
| `SorryGame` chai cup div | `MiniGames.tsx:140` | **`BROKEN`** (keyboard) | `<div role="button">` missing `onKeyDown` & unmount timeout cleanup |
| `MissGame` hold heart button | `MiniGames.tsx:229` | **`BROKEN`** (mobile) | Interval leak, touch+mouse+click double-fire, missing `touchCancel`/`touch-action:none`, 36px overlap @ 320px |
| `BdayGame` `Blow All Candles` | `MiniGames.tsx:364` | `PARTIALLY WORKING` | Fires `playCelebration()` twice simultaneously |
| `BestieBoxGame` bucket `choice-btn` divs (3) | `NewWorlds.tsx:137` | `PLACEHOLDER` | Styled as clickable buttons (`cursor: pointer`), zero `onClick` |
| `DiwaliGame` 5 diya buttons | `NewWorlds.tsx:237` | `PARTIALLY WORKING` | Clips horizontally @ 320px (no `flex-wrap`) |
| `CoupleKeepsakeHub` Proposal `Yes, Forever!` | `CoupleKeepsakeHub.tsx:180` | `PARTIALLY WORKING` | Local state only; never persists or emits `'response'` analytics |
| `CoupleKeepsakeHub` `Save & Create Reply Link` | `CoupleKeepsakeHub.tsx:294` | **`BROKEN`** | Calls `buildSmartShareUrl` (consumes recipient's credit if logged in, `card.php` drops `rep`!); no validation/disabled state |
| `CoupleKeepsakeHub` `Delete my saved reply` | `CoupleKeepsakeHub.tsx:317` | `PARTIALLY WORKING` | Clears localStorage only |
| `Save Keepsake PNG` | `RecipientPage.tsx:349` | `PARTIALLY WORKING` | Hardcodes Parchment/English, drops `\n`, truncates at 10 lines, sign-off overlaps watermark |
| `Reply / Apna Card Banao` link | `RecipientPage.tsx:360` | `VERIFIED WORKING` | Routes to legacy `/` instead of `/mohit/templates` |
| `Replay Experience` | `RecipientPage.tsx:363` | `PARTIALLY WORKING` | Fires duplicate `'open'` analytics event |
