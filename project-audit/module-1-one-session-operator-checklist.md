# SmoochPage — Module 1 One-Session Operator Verification Checklist

**Environment:** Production `https://smoochpage.store` — **Razorpay TEST MODE ONLY**  
**Protected Order (NEVER refund, delete, or alter):** Original ₹25 **Miss You Closer** (`miss-you-closer` / key `miss`) Test Mode purchase, its entitlement, its published card, and its recipient link.  
**SQL Companion:** [`project-audit/module-1-one-session-verification.sql`](file:///Users/rexmedia/Downloads/smoochpage/project-audit/module-1-one-session-verification.sql)  
**Evidence Sheet:** [`project-audit/module-1-one-session-evidence.md`](file:///Users/rexmedia/Downloads/smoochpage/project-audit/module-1-one-session-evidence.md)

> **Resume Tip:** Every section below has a checkpoint checkbox and independent placeholders. You can pause after any step and pick up right where you stopped without losing context. Record **only** non-PII IDs (`order_...`, `pay_...`, `rfnd_...`, event IDs), HTTP statuses, and row counts — **never** paste API keys, secrets, Firebase tokens, emails, UIDs, or full recipient URLs.

---

## Global Safety Rules (Read Once Before Starting)

- Confirm Razorpay Dashboard top bar shows **`Test Mode`** (amber/orange banner) before every Dashboard step.
- **Do NOT** switch to Live Mode.
- **Do NOT** modify `monthly_discount_cap_inr` (all 3 subscription plans must remain `NULL`).
- **Do NOT** click Refund/Cancel on the original ₹25 `miss-you-closer` order or delete its card.
- **Do NOT** edit rows manually in phpMyAdmin or construct fake webhooks.
- Use **separate** Test Mode orders for Failed Payment (Step 2B) and Refund (Step 2C). *(Partial refund testing requires a **separate 3rd** paid Test Mode order — Step 2D is optional.)*

---

## Part 1 — phpMyAdmin Baseline Snapshot (`Before` Replay / Tests)

- [ ] **1.1** Open **Hostinger hPanel → Databases → phpMyAdmin → `u633762037_db` → SQL tab**.
- [ ] **1.2** Copy **Sections 1 and 2** from [`module-1-one-session-verification.sql`](file:///Users/rexmedia/Downloads/smoochpage/project-audit/module-1-one-session-verification.sql), replace `<ORDER_ID_MISS_25>` with the original ₹25 `order_...` ID, and click **Go**.
- [ ] **1.3** Record in `module-1-one-session-evidence.md`:
  - Baseline table counts (`templates`, `subscription_plans`, `orders`, `template_entitlements`, `payment_webhook_logs`, `payment_reconciliations`, `subscriptions`, `cards`).
  - `subscription_plans` caps (confirm all 3 are `NULL`).
  - `orders.status` ENUM (`has_reconciliation_required = 1`).
  - Legacy orders (`order_UBtbNPMNMXmIoU`, `order_UBtZEgxtrPPPFG`) intact.
  - Original ₹25 order: `status`, `amount_paise` (`2500`), `template_slug` (`miss-you-closer`), `payment_id`, `entitlement_row_count` (`1`), webhook log count & distinct `event_id` count, `cards` row (`entitlement_source`, `is_active = 1`), and `0` rows in `purchases`, `credit_transactions`, `subscriptions`, `payment_reconciliations`.
- **DO NOT:** click Edit, Delete, Drop, or Empty on any table.

**Checkpoint 1:** `[ ] Baseline snapshot recorded.`

---

## Part 2 — Razorpay Dashboard & Separate Test Mode Orders

> Keep **Razorpay Dashboard** toggled to **`Test Mode`** throughout.

### Step 2A — Duplicate Webhook Replay (Uses Original ₹25 Order Safely)
- [ ] **2A.1** Go to **Razorpay Dashboard (Test Mode) → Account & Settings → Webhooks → `https://smoochpage.store/api/razorpay-webhook.php` → Deliveries / Logs**.
- [ ] **2A.2** Locate one genuine successful delivery for the original ₹25 order (`payment.captured` delivery `UByqbKityasSS1` **or** `order.paid` delivery `UByqbbMC1gHAW4`).
- [ ] **2A.3** If the Dashboard offers a **Retry / Replay / Resend** button, trigger it **once**.
  - *Note:* Check whether the replayed delivery kept the **same** `event_id` (tests true same-event-ID duplicate protection) or generated a **new** `event_id` (tests repeat-fulfillment safety across distinct events).
  - If no Retry/Replay button exists in Test Mode for a `200` delivery, mark `NOT TESTED — Dashboard does not expose manual replay for HTTP 200 deliveries` and move on to Step 2B.
- [ ] **2A.4** Record: original delivery ID, replayed delivery ID, whether `event_id` matched or changed, HTTP status (expect `200`), and re-run **Section 2** of the SQL script to confirm `orders.status` is still `paid`, `entitlement_row_count` is still `1`, and webhook log rows match expectations.
- **DO NOT:** click Refund, delete the webhook, or edit the webhook URL/secret.

**Checkpoint 2A:** `[ ] Duplicate replay completed or marked unavailable.`

### Step 2B — Genuine Failed Payment (Separate New Test Order)
- [ ] **2B.1** In an incognito browser signed into **Test Account A**, open a paid template you do **not** already own (e.g. `https://smoochpage.store/mohit/create/best-friend-box` or `diwali-lights`, ₹49 — *do not use `miss-you-closer` if Account A already owns it, because `resolveOrderPricing()` returns `409 already_owned`*).
- [ ] **2B.2** Leave **coupon blank**. Click Publish/Share → Pay, confirming **Test Mode** badge and server-calculated price in DevTools → Network (`POST /api/razorpay-order.php` → save the new `order_...` as `<ORDER_ID_FAILED>`).
- [ ] **2B.3** Inside the Razorpay Test Mode modal, trigger an **official Razorpay payment failure** (e.g., UPI ID `failure@razorpay` or the Test Mode Failure button shown on Razorpay's simulated bank/Netbanking page — use only official Test Mode options shown by Razorpay).
- [ ] **2B.4** Record `<ORDER_ID_FAILED>`, confirm modal/UI does **not** unlock the template or publish a card, and confirm in **Razorpay Dashboard (Test Mode) → Webhooks** that `payment.failed` delivered with HTTP `200`.
- [ ] **2B.5** Run a quick retry check on the same checkout page: confirm retrying checkout opens cleanly without error (you can dismiss/cancel the retry modal after confirming it loads).
- **DO NOT:** simulate a failure via curl or modify the database.

**Checkpoint 2B:** `[ ] Failed payment order <ORDER_ID_FAILED> completed.`

### Step 2C — Full Refund Test (Separate New Paid Test Order)
- [ ] **2C.1** In **Test Account A**, open a paid template you do **not** own (e.g., `https://smoochpage.store/mohit/create/best-friend-box`, or retry the template from Step 2B — this creates a fresh `order_...` ID).
- [ ] **2C.2** Complete the **Test Mode** payment with an official success method (e.g. UPI `success@razorpay`). Save the new `order_...` as `<ORDER_ID_REFUND>` and `pay_...` ID. Allow the card to publish (if desired) and note its card link privately so you can verify it **stays accessible after refund** (do **not** paste the URL into reports!).
- [ ] **2C.3** Confirm `POST /api/razorpay-verify.php` returns `200` and `/mohit/account` shows `<ORDER_ID_REFUND>` as `paid`.
- [ ] **2C.4** Open **Razorpay Dashboard (Test Mode) → Transactions → Payments → select `<PAYMENT_ID_REFUND>`** *(triple-check it is **NOT** the original ₹25 `miss-you-closer` payment!)*.
- [ ] **2C.5** Click **Issue Refund → Full Refund** (Normal speed). Record the `rfnd_...` ID.
- [ ] **2C.6** In **Razorpay Dashboard (Test Mode) → Webhooks**, confirm `refund.processed` delivered with HTTP **`200`**.
- [ ] **2C.7** *(Optional duplicate refund webhook check)* If Dashboard exposes Replay on the `refund.processed` delivery, trigger it **once** and confirm HTTP `200` with zero errors or duplicate accounting changes.
- [ ] **2C.8** Open the card's recipient link from Step 2C.2 in an **incognito window** (no login) and confirm the card **still opens normally** after refund.
- **DO NOT:** refund the original ₹25 `miss-you-closer` payment!

**Checkpoint 2C:** `[ ] Full refund test order <ORDER_ID_REFUND> completed.`

### Step 2D — Optional Partial Refund Test (Requires a Separate 3rd Paid Order)
> Partial refund testing **cannot** reuse `<ORDER_ID_REFUND>` (already fully refunded) and **must NOT** touch the original ₹25 order.
- [ ] **2D.1** Only if you want live partial-refund evidence too: create one more Test Mode paid template order (`<ORDER_ID_PARTIAL>`), then in Razorpay Dashboard → **Issue Refund → Partial** (e.g., ₹10 on a ₹49 order).
- [ ] **2D.2** Confirm `refund.processed` delivered HTTP `200`, and verify via SQL Section 4 that `<ORDER_ID_PARTIAL>` remains `paid` and its `template_entitlements.status` remains `active` (per documented partial-refund policy). Otherwise mark `NOT TESTED — skipped optional 3rd order` in the evidence sheet (already covered by automated `module1_monetisation_test.php`).

**Checkpoint 2D:** `[ ] Partial refund completed OR marked optional/skipped.`

---

## Part 3 — Browser Checks (Ownership, Recipient Link & Subscription Fail-Closed)

### Step 3A — Account A (Original Buyer)
- [ ] Signed into **Test Account A**, open `https://smoochpage.store/mohit/account`.
- [ ] Confirm original ₹25 `miss-you-closer` order shows `paid` and its published card appears with edit/analytics actions.
- [ ] Confirm `<ORDER_ID_FAILED>` is **not** marked `paid`, and `<ORDER_ID_REFUND>` shows `refunded` (or note actual UI label if shown as `refunded`).

### Step 3B — Account B (Cross-User Isolation)
- [ ] Open a **separate incognito window** and sign into **Test Account B** (a second dedicated non-customer test account, different from Account A).
- [ ] Open `https://smoochpage.store/mohit/account`: confirm **none** of Account A's orders, `miss-you-closer` entitlement, or published cards appear.
- [ ] Navigate to `https://smoochpage.store/mohit/analytics/<CARD_ID_MISS_25>` while signed in as Account B: confirm access is **denied** (`403` in DevTools → Network, error state shown, zero private data exposed).
- [ ] Open `https://smoochpage.store/mohit/create/miss-you-closer` as Account B: confirm Account B is prompted to pay ₹25 (does **not** inherit Account A's entitlement).

### Step 3C — Recipient Link (No Login)
- [ ] In a **signed-out incognito window**, open the original ₹25 `miss-you-closer` recipient link.
- [ ] Confirm it opens and renders interactively without requiring login *(do **not** paste the recipient URL into any report)*.

### Step 3D — Subscription Fail-Closed Check (No UI Checkout Button Exposed Yet)
- Because `MohitAccountPage.tsx` does not yet render a subscription checkout button, test the live backend guard safely while signed into **Account A** with **DevTools → Network** open:
  1. Refresh `/mohit/account` and click any `/api/account.php?action=summary` request in Network → copy **only** its `Authorization` header value locally inside your clipboard *(never paste it into chat or files!)*.
  2. In **DevTools → Console**, run (replacing `<LOCAL_BEARER_HEADER>` locally in your own tab — clear console afterward):
     ```js
     fetch('/api/razorpay-order.php', {
       method: 'POST',
       headers: { 'Content-Type': 'application/json', 'Authorization': '<LOCAL_BEARER_HEADER>' },
       body: JSON.stringify({ plan: 'creator_starter', purchase_type: 'subscription' })
     }).then(async r => console.log({ status: r.status, body: await r.json() }));
     ```
  3. **Expected output:** `{ status: 400, body: { ok: false, error: '...', code: 'subscription_cap_not_configured' } }`.
  4. Record **only** the HTTP status and `code` string.
- **DO NOT:** configure caps, create a subscription, or paste the `Authorization` header anywhere.

**Checkpoint 3:** `[ ] Account A, Account B, Recipient, and Subscription checks recorded.`

---

## Part 4 — Final phpMyAdmin Snapshot (`After` All Actions)

- [ ] Run **Sections 2, 3, 4, and 5** of [`module-1-one-session-verification.sql`](file:///Users/rexmedia/Downloads/smoochpage/project-audit/module-1-one-session-verification.sql) with `<ORDER_ID_MISS_25>`, `<ORDER_ID_FAILED>`, `<ORDER_ID_REFUND>` (and optional `<ORDER_ID_PARTIAL>`).
- [ ] Confirm **Section 5** duplicate/integrity checks all return **0 rows**.
- [ ] Copy only non-PII IDs, statuses, and counts into [`module-1-one-session-evidence.md`](file:///Users/rexmedia/Downloads/smoochpage/project-audit/module-1-one-session-evidence.md) and send it back so `MODULE-1-FINAL-PRODUCTION-SIGNOFF.md` can be finalized in one update.
- **DO NOT:** delete any test records yet (keep until cleanup is explicitly authorized).
