# SmoochPage Phase 2 — Email Event Inventory

| Event | Rule / Template | Category | Trigger Location | Status |
|---|---|---|---|---|
| `user.registered` | `welcome_on_signup` / `welcome_user` | Transactional | `public/api/auth-sync.php` (`is_new_user`) | Connected |
| `card.published` | `card_published_notice` / `card_published` | Transactional | `public/api/card.php` (after `commit()`) | Connected |
| `payment.succeeded` | `payment_confirmed` / `payment_succeeded` | Transactional | `public/api/lib/payments.php` (`fulfillPaidOrder`) | Connected |
| `subscription.activated` | `subscription_welcome` / `subscription_activated` | Transactional | `public/api/lib/payments.php` (`fulfillPaidOrder`) | Connected |
| `payment.failed` | `payment_failed_notice` / `payment_failed` | Transactional | `public/api/razorpay-webhook.php` (`payment.failed`) | Connected |
| `refund.completed` | `refund_confirmed` / `refund_completed` | Transactional | `public/api/lib/payments.php` (`reconcileRefundedPayment`) | Connected |
| `cart.abandoned` | `abandoned_cart_1h` / `abandoned_cart_1h` | Marketing (`+3600s`) | `public/api/lib/payments.php` (`persistOrderWithReservation`), auto-cancelled on pay/fail/refund | Connected |
| `card.share` | `sendCardShareEmail()` | Transactional | `public/api/admin.php?action=send_card_email` | Pre-existing |
| `admin.notification` | `sendAdminNotificationEmail()` | Transactional | `public/api/admin.php?action=send_email` | Pre-existing |
| `user.password_reset_requested` | Firebase Auth / `sendPasswordResetNoticeEmail()` | Transactional | Handled natively by Firebase Auth (`sendPasswordResetEmail`) | Delegated to Firebase |
