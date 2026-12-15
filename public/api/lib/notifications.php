<?php
declare(strict_types=1);

/**
 * Customer notification feed, derived read-only from existing owner-scoped records.
 *
 * No new tables and no writes: every event is computed from rows that already belong to the user
 * (orders, cards, gift_sessions, subscriptions). Each event has a stable id, the real event
 * timestamp (unix seconds, UTC) and an internal deep link. Read/unread state is kept per user on
 * the client, keyed by these stable ids.
 *
 * Ownership: every query is filtered by the authenticated user's id. Recipient session rows are
 * only included for cards owned by that user, and never expose recipient identity.
 */

const NOTIFICATIONS_MAX_LIMIT = 50;
const NOTIFICATIONS_DEFAULT_LIMIT = 20;

/**
 * Parses an opaque "before" cursor of the form "<unix seconds>:<event id>".
 * Returns null for missing or malformed cursors.
 *
 * @return array{0:int,1:string}|null
 */
function parseNotificationCursor(?string $cursor): ?array {
    if ($cursor === null || $cursor === '') {
        return null;
    }
    if (preg_match('/^(\d{1,12}):([a-z0-9_:.-]{1,120})$/i', $cursor, $m) !== 1) {
        return null;
    }
    return [(int)$m[1], $m[2]];
}

/** Sort key: newest first, ties broken by id descending so pagination is deterministic. */
function compareNotifications(array $a, array $b): int {
    if ($a['ts'] !== $b['ts']) {
        return $b['ts'] <=> $a['ts'];
    }
    return strcmp($b['id'], $a['id']);
}

function isBeforeCursor(array $event, ?array $cursor): bool {
    if ($cursor === null) {
        return true;
    }
    [$cts, $cid] = $cursor;
    return $event['ts'] < $cts || ($event['ts'] === $cts && strcmp($event['id'], $cid) < 0);
}

function notificationPlanLabel(array $order): string {
    $plan = (string)($order['plan'] ?? '');
    if ($plan === 'template') {
        $slug = (string)($order['template_slug'] ?? '');
        return $slug !== '' ? "template \"{$slug}\"" : 'a template';
    }
    $labels = [
        'creator_starter' => 'Creator Starter',
        'creator_pro' => 'Creator Pro',
        'creator_premium' => 'Creator Premium',
        // Legacy credit plans (historical orders only)
        'pro_card' => 'Keepsake Pro Pass',
        'couple_bundle' => '5-Card Couple Pack',
        'lifetime_vip' => 'Lifetime VIP Studio',
    ];
    return $labels[$plan] ?? ($plan !== '' ? $plan : 'your purchase');
}

function notificationAmount(array $order): string {
    $paise = (int)($order['amount_paise'] ?? 0);
    return $paise > 0 ? ' (₹' . number_format($paise / 100, 0) . ')' : '';
}

function accountOrderLink(string $orderId): string {
    return '/account?tab=payments&order=' . rawurlencode($orderId);
}

/**
 * Builds the user's notification feed.
 *
 * @return array{items: list<array<string,mixed>>, next_cursor: ?string}
 */
function buildUserNotifications(PDO $pdo, string $userId, ?string $beforeCursor = null, int $limit = NOTIFICATIONS_DEFAULT_LIMIT): array {
    $limit = max(1, min(NOTIFICATIONS_MAX_LIMIT, $limit));
    $cursor = parseNotificationCursor($beforeCursor);
    // Each source is fetched with a bounded window that still guarantees a full page after merging.
    $maxTs = $cursor !== null ? $cursor[0] : PHP_INT_MAX;
    $window = $limit + 1;
    $events = [];

    // Orders: payment success, failure, refund.
    $oStmt = $pdo->prepare(
        'SELECT order_id, plan, template_slug, amount_paise, status, created_at, paid_at
         FROM orders
         WHERE user_id = ? AND status IN (\'paid\', \'failed\', \'refunded\')
           AND COALESCE(paid_at, created_at) <= ?
         ORDER BY COALESCE(paid_at, created_at) DESC
         LIMIT ' . (int)($window * 2)
    );
    $oStmt->execute([$userId, $maxTs]);
    foreach ($oStmt->fetchAll(PDO::FETCH_ASSOC) as $o) {
        $orderId = (string)$o['order_id'];
        $status = (string)$o['status'];
        $ts = (int)($o['paid_at'] ?? 0) ?: (int)$o['created_at'];
        $label = notificationPlanLabel($o);
        if ($status === 'paid') {
            $events[] = [
                'id' => 'order:' . $orderId . ':paid',
                'type' => 'payment_success',
                'title' => 'Payment confirmed',
                'body' => 'Your payment for ' . $label . notificationAmount($o) . ' was successful.',
                'ts' => $ts,
                'link' => accountOrderLink($orderId),
                'resource' => ['kind' => 'order', 'id' => $orderId],
            ];
        } elseif ($status === 'failed') {
            $events[] = [
                'id' => 'order:' . $orderId . ':failed',
                'type' => 'payment_failed',
                'title' => 'Payment not completed',
                'body' => 'Your payment for ' . $label . ' did not go through. No money was taken for this order.',
                'ts' => (int)$o['created_at'],
                'link' => accountOrderLink($orderId),
                'resource' => ['kind' => 'order', 'id' => $orderId],
            ];
        } elseif ($status === 'refunded') {
            $events[] = [
                'id' => 'order:' . $orderId . ':refunded',
                'type' => 'refund',
                'title' => 'Order refunded',
                'body' => 'Your order for ' . $label . notificationAmount($o) . ' was refunded.',
                // orders has no refunded_at column; the latest known order timestamp is used.
                'ts' => $ts,
                'link' => accountOrderLink($orderId),
                'resource' => ['kind' => 'order', 'id' => $orderId],
            ];
        }
    }

    // Cards: published.
    $cStmt = $pdo->prepare(
        'SELECT id, template_key, to_name, created_at
         FROM cards
         WHERE user_id = ? AND is_active = 1 AND created_at <= ?
         ORDER BY created_at DESC
         LIMIT ' . (int)$window
    );
    $cStmt->execute([$userId, $maxTs]);
    foreach ($cStmt->fetchAll(PDO::FETCH_ASSOC) as $c) {
        $cardId = (string)$c['id'];
        $to = trim((string)($c['to_name'] ?? ''));
        $events[] = [
            'id' => 'card:' . $cardId . ':published',
            'type' => 'card_published',
            'title' => 'Card published',
            'body' => $to !== '' ? "Your card for {$to} is live and ready to share." : 'Your card is live and ready to share.',
            'ts' => (int)$c['created_at'],
            'link' => '/analytics/' . rawurlencode($cardId),
            'resource' => ['kind' => 'card', 'id' => $cardId],
        ];
    }

    // Recipient activity on the user's own cards (opens and responses; plain visits are too noisy).
    $sStmt = $pdo->prepare(
        'SELECT s.id, s.card_id, s.event_type, s.created_at, c.to_name
         FROM gift_sessions s
         INNER JOIN cards c ON c.id = s.card_id
         WHERE c.user_id = ? AND c.is_active = 1 AND s.event_type IN (\'open\', \'response\') AND s.created_at <= ?
         ORDER BY s.created_at DESC
         LIMIT ' . (int)$window
    );
    $sStmt->execute([$userId, $maxTs]);
    foreach ($sStmt->fetchAll(PDO::FETCH_ASSOC) as $s) {
        $cardId = (string)$s['card_id'];
        $to = trim((string)($s['to_name'] ?? ''));
        $isResponse = (string)$s['event_type'] === 'response';
        $who = $to !== '' ? $to : 'Your recipient';
        $events[] = [
            'id' => 'session:' . (string)$s['id'],
            'type' => $isResponse ? 'card_response' : 'card_opened',
            'title' => $isResponse ? 'New response to your card' : 'Your card was opened',
            'body' => $isResponse ? "{$who} responded to your card." : "{$who} opened your card.",
            'ts' => (int)$s['created_at'],
            'link' => '/analytics/' . rawurlencode($cardId),
            'resource' => ['kind' => 'card', 'id' => $cardId],
        ];
    }

    // Subscriptions: started (and ended, where the status says so).
    try {
        $subStmt = $pdo->prepare(
            'SELECT id, plan_code, order_id, status, created_at, cycle_end, cancelled_at, updated_at
             FROM subscriptions
             WHERE user_id = ? AND created_at <= ?
             ORDER BY created_at DESC
             LIMIT ' . (int)$window
        );
        $subStmt->execute([$userId, $maxTs]);
        foreach ($subStmt->fetchAll(PDO::FETCH_ASSOC) as $sub) {
            $subId = (string)$sub['id'];
            $planLabel = notificationPlanLabel(['plan' => (string)$sub['plan_code']]);
            $orderId = (string)($sub['order_id'] ?? '');
            $link = $orderId !== '' ? accountOrderLink($orderId) : '/account?tab=payments';
            $events[] = [
                'id' => 'subscription:' . $subId . ':started',
                'type' => 'subscription_started',
                'title' => 'Subscription active',
                'body' => "Your {$planLabel} subscription is active. Your existing purchases and cards are always kept.",
                'ts' => (int)$sub['created_at'],
                'link' => $link,
                'resource' => ['kind' => 'subscription', 'id' => $subId],
            ];
            $status = (string)$sub['status'];
            if (in_array($status, ['expired', 'cancelled'], true)) {
                $endTs = $status === 'cancelled'
                    ? ((int)($sub['cancelled_at'] ?? 0) ?: (int)$sub['updated_at'])
                    : (int)$sub['cycle_end'];
                if ($endTs > 0 && $endTs <= $maxTs) {
                    $events[] = [
                        'id' => 'subscription:' . $subId . ':' . $status,
                        'type' => 'subscription_ended',
                        'title' => $status === 'cancelled' ? 'Subscription cancelled' : 'Subscription ended',
                        'body' => "Your {$planLabel} subscription has ended. Templates you bought and cards you published stay yours.",
                        'ts' => $endTs,
                        'link' => $link,
                        'resource' => ['kind' => 'subscription', 'id' => $subId],
                    ];
                }
            }
        }
    } catch (PDOException $e) {
        // Older databases without the subscriptions table: feed still works without these events.
    }

    $events = array_values(array_filter($events, static fn(array $e): bool => isBeforeCursor($e, $cursor)));
    usort($events, 'compareNotifications');
    $page = array_slice($events, 0, $limit);
    $nextCursor = count($events) > $limit && $page !== []
        ? $page[count($page) - 1]['ts'] . ':' . $page[count($page) - 1]['id']
        : null;

    return ['items' => $page, 'next_cursor' => $nextCursor];
}
