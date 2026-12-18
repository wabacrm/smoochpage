<?php
declare(strict_types=1);

const FUNNEL_EVENTS = [
    'view_item', 'demo_started', 'create_started', 'personalization_started',
    'preview_started', 'login_prompt', 'login_completed', 'begin_checkout',
    'checkout_error', 'payment_opened', 'payment_failed', 'verification_error', 'checkout_closed',
    'published', 'link_copied'
];

function funnelEvent(array $body): ?string {
    if (array_keys($body) !== ['event'] || !in_array($body['event'], FUNNEL_EVENTS, true)) return null;
    return $body['event'];
}

// Bound storage to 30 UTC days and fixed counters. Lock a separate inode so readers
// see either the last complete snapshot or the new one, even under concurrent traffic.
function funnelCounts(string $path, ?string $event = null): array {
    $lock = fopen($path . '.lock', 'c');
    if (!$lock || !flock($lock, $event === null ? LOCK_SH : LOCK_EX)) throw new RuntimeException('Counter unavailable');
    try {
        $rows = is_file($path) ? json_decode(file_get_contents($path), true, 8, JSON_THROW_ON_ERROR) : [];
        $since = gmdate('Y-m-d', time() - 29 * 86400);
        $rows = array_filter($rows, static fn($day) => $day >= $since, ARRAY_FILTER_USE_KEY);
        if ($event !== null) {
            if (!in_array($event, FUNNEL_EVENTS, true)) throw new InvalidArgumentException('Unknown event');
            $today = gmdate('Y-m-d');
            $rows[$today][$event] = ($rows[$today][$event] ?? 0) + 1;
            if (!file_put_contents($path.'.tmp', json_encode($rows, JSON_THROW_ON_ERROR)) ||
                !rename($path.'.tmp', $path)) throw new RuntimeException('Cannot save counters');
        }
        return $rows;
    } finally {
        fclose($lock);
    }
}
