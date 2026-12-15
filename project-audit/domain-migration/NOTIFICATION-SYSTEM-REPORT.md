# Notification System Report

## Root causes of the reported bugs
1. **"Just now" forever**: notifications were written to `localStorage` (`mohit_notifications_v1`) with a hard-coded `time: 'Just now'` string, never a timestamp.
2. **Clicks land on a generic page**: the stored link was an absolute recipient URL, which the navbar did not accept, so every click fell back to `/mohit/account`.
3. Notifications only existed on the device that published a card, never reflected payments/refunds/recipient activity, and were shared across accounts on the same browser.

## New design (no schema change)
- **Server feed** `GET /api/account.php?action=notifications&limit=&before=` (Firebase auth required). Built by `public/api/lib/notifications.php` from the user's own rows only:
  - Orders: paid (`paid_at`), failed (`created_at`), refunded → `/account?tab=payments&order={id}`. Pending orders are not notified.
  - Cards: published (`created_at`) → `/analytics/{id}`. Deleted cards and their activity are excluded.
  - Recipient activity: `gift_sessions` *open* and *response* events on the user's own active cards → `/analytics/{card}`. Plain visits are not notified.
  - Subscriptions: started, expired/cancelled (copy confirms past purchases and cards are kept). Skipped safely if the table does not exist.
- Each item has a stable id (`order:{id}:paid`, `session:{id}`…), a real unix timestamp, type, title, body and an internal link.
- **Pagination**: newest first, cursor `ts:id`, limit 1–50. Malformed cursors are ignored; the cursor regex rejects injection characters (queries are prepared statements anyway).
- **Relative time**: computed in the browser from the event timestamp, corrected by `server_time` for clock skew: "Just now", "2 minutes ago", "5 hours ago", "2 days ago", "45 days ago", "1 year ago". Absolute date/time shown as a tooltip and on the page (`<time dateTime>`). Re-renders every minute.
- **Read state**: per user per device in `localStorage` key `sp_notif_read_v2:{uid}` as `{readAllBefore, readIds}` (max 500 ids). Unread badge in the navbar (capped "9+"), mark one on click, "Mark all read". Corrupt storage falls back to "all unread". Legacy key is removed.
- **Deep links**: `resolveNotificationLink` only allows `/account`, `/notifications`, `/templates`, `/templates/*`, `/analytics/*`, `/create/*`. Anything else (external, `//`, `javascript:`, admin, recipient links) falls back to `/notifications`.
- **Ownership**: the server filters by the authenticated user id; `/analytics/:id` already enforces card ownership server-side (Wave 3). Account deep link to an order the user does not own shows "This order is not available in your account" instead of someone else's data.
- **UI**: navbar dropdown (loading, error + retry, empty, 5 latest, "View all"), new `/notifications` page (sign-in gate, loading, error, empty, list, "Load older notifications"), responsive down to 320px. Publishing a card triggers an immediate refresh.

## Evidence
- `tests/domain_migration_backend_test.php`: ownership isolation (other user's orders/cards/sessions never appear), real timestamps (45-day-old payment, 10-day-old failure), deep links, pagination across pages of 3 reproduces the full feed exactly, limit cap, deleted-card exclusion, subscription events. 68/68 checks pass.
- `tests/notifications_and_privacy_test.mjs`: relative-time cases including 2 minutes / 2 days / 10 days / 45 days, clock skew, invalid timestamps, link allow-list and fallbacks, unread count, mark one/all, per-user storage, corrupt storage. Pass.
- Browser: `/notifications` signed-out state renders with no overflow at all six widths. Signed-in rendering with real data was **not** browser-tested (needs a Firebase session); covered by unit tests.

## Limitations
- Read state does not sync across devices (would need a table).
- Refund time uses `paid_at`/`created_at` (no `refunded_at` column).
