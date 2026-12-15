# SmoochPage Phase 2.1 — Email Event Inventory

| Event | Rule / Template | Category | Trigger Location | Status |
|---|---|---|---|---|
| `user.registered` | `welcome_on_signup` / `welcome_user` | Transactional | `public/api/auth-sync.php` (`is_new_user`) | PASS |
| `card.published` | `card_published_notice` / `card_published` | Transactional | `public/api/card.php` (after `commit()`) | PASS |
| `order.created` | `order_created_notice` / `order_created` | Transactional | `public/api/lib/payments.php` (`persistOrderWithReservation`, rule default inactive) | PASS |
| `payment.succeeded` | `payment_confirmed` / `payment_succeeded` | Transactional | `public/api/lib/payments.php` (`fulfillPaidOrder`) | PASS |
| `subscription.activated` | `subscription_welcome` / `subscription_activated` | Transactional | `public/api/lib/payments.php` (`fulfillPaidOrder`) | PASS |
| `subscription.expiring` | `subscription_expiring_3d` / `subscription_expiring` | Transactional | `public/cron/process-email-queue.php` (`emailEngineScanSubscriptionLifecycle`, <= 3d) | PASS |
| `subscription.expired` | `subscription_expired_notice` / `subscription_expired` | Transactional | `public/cron/process-email-queue.php` (`emailEngineScanSubscriptionLifecycle`, `cycle_end <= now`) | PASS |
| `payment.failed` | `payment_failed_notice` / `payment_failed` | Transactional | `public/api/razorpay-webhook.php` (`payment.failed`) | PASS |
| `refund.completed` | `refund_confirmed` / `refund_completed` | Transactional | `public/api/lib/payments.php` (`reconcileRefundedPayment`) | PASS |
| `cart.abandoned` | `abandoned_cart_1h` / `abandoned_cart_1h` | Marketing (`+3600s`) | `public/api/lib/payments.php` (`persistOrderWithReservation`, 24h dedup + cross-order conversion cancel + 7d expiry) | PASS |
| `card.share` | `sendCardShareEmail()` | Transactional | `public/api/admin.php?action=send_card_email` | PASS |
| `admin.notification` | `sendAdminNotificationEmail()` | Transactional | `public/api/admin.php?action=send_email` | PASS |
| `user.password_reset_requested` | Firebase Auth | Transactional | Handled natively by Firebase Auth (`sendPasswordResetEmail`) | NOT APPLICABLE |
