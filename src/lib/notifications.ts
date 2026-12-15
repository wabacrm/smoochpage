import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { apiRequest } from './api';
import { safeInternalPath } from '../utils/url';
import { ROUTES } from '../routes';

/**
 * Customer notifications.
 *
 * Events come from the server (`/api/account.php?action=notifications`), derived from the user's own
 * orders, cards, recipient activity and subscriptions, each with its real event timestamp.
 * Read/unread state is stored per signed-in user on this device (no schema change), keyed by the
 * server's stable event ids, with a "read everything up to" watermark for mark-all-as-read.
 */

export type NotificationType =
  | 'payment_success'
  | 'payment_failed'
  | 'refund'
  | 'card_published'
  | 'card_opened'
  | 'card_response'
  | 'subscription_started'
  | 'subscription_ended';

export interface AppNotification {
  id: string;
  type: NotificationType | string;
  title: string;
  body: string;
  /** Event time, unix seconds (UTC). */
  ts: number;
  link: string;
  resource?: { kind: string; id: string };
}

interface FeedResponse {
  items: AppNotification[];
  next_cursor: string | null;
  server_time?: number;
}

export interface ReadState {
  readAllBefore: number;
  readIds: string[];
}

const LEGACY_LOCAL_KEY = 'mohit_notifications_v1';
const READ_STATE_PREFIX = 'sp_notif_read_v2:';
const MAX_READ_IDS = 500;
export const NOTIFICATIONS_REFRESH_EVENT = 'sp:notifications-refresh';

/** Destinations a notification is allowed to open. Anything else falls back to the notification centre. */
const ALLOWED_LINK_EXACT = ['/account', '/notifications', '/templates'];
const ALLOWED_LINK_PREFIXES = ['/analytics/', '/create/', '/templates/'];

// ---------------------------------------------------------------------------
// Pure helpers (unit-tested)
// ---------------------------------------------------------------------------

/**
 * Human relative time from an event timestamp (unix seconds) and the current time (ms).
 * Examples: "Just now", "2 minutes ago", "1 hour ago", "2 days ago", "45 days ago", "1 year ago".
 * Future timestamps (clock skew) are shown as "Just now".
 */
export function formatRelativeTime(tsSeconds: number, nowMs: number = Date.now()): string {
  if (!Number.isFinite(tsSeconds) || tsSeconds <= 0) return '';
  const diffSec = Math.floor(nowMs / 1000 - tsSeconds);
  if (diffSec < 45) return 'Just now';
  const plural = (n: number, unit: string) => `${n} ${unit}${n === 1 ? '' : 's'} ago`;
  const minutes = Math.round(diffSec / 60);
  if (minutes < 60) return plural(Math.max(1, minutes), 'minute');
  const hours = Math.floor(diffSec / 3600);
  if (hours < 24) return plural(hours, 'hour');
  const days = Math.floor(diffSec / 86400);
  if (days < 365) return plural(days, 'day');
  return plural(Math.floor(days / 365), 'year');
}

/** Absolute, timezone-aware label for tooltips and the detail list (viewer's local timezone). */
export function formatAbsoluteTime(tsSeconds: number, locale = 'en-IN'): string {
  if (!Number.isFinite(tsSeconds) || tsSeconds <= 0) return '';
  return new Date(tsSeconds * 1000).toLocaleString(locale, {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

/** Validates a notification destination; unsafe or unknown targets open the notification centre. */
export function resolveNotificationLink(link: unknown): string {
  if (typeof link !== 'string') return ROUTES.notifications;
  const safe = safeInternalPath(link, ROUTES.notifications);
  const path = safe.split(/[?#]/, 1)[0];
  const ok =
    ALLOWED_LINK_EXACT.includes(path) ||
    ALLOWED_LINK_PREFIXES.some((p) => path.startsWith(p) && path.length > p.length);
  return ok ? safe : ROUTES.notifications;
}

export function isUnread(item: Pick<AppNotification, 'id' | 'ts'>, state: ReadState): boolean {
  if (item.ts <= state.readAllBefore) return false;
  return !state.readIds.includes(item.id);
}

export function countUnread(items: Pick<AppNotification, 'id' | 'ts'>[], state: ReadState): number {
  return items.reduce((n, i) => n + (isUnread(i, state) ? 1 : 0), 0);
}

export function withRead(state: ReadState, id: string): ReadState {
  if (state.readIds.includes(id)) return state;
  return { ...state, readIds: [id, ...state.readIds].slice(0, MAX_READ_IDS) };
}

export function withAllRead(state: ReadState, items: Pick<AppNotification, 'ts'>[], nowSec: number): ReadState {
  const newest = items.reduce((m, i) => Math.max(m, i.ts), 0);
  return { readAllBefore: Math.max(state.readAllBefore, newest, nowSec), readIds: [] };
}

// ---------------------------------------------------------------------------
// Per-user read state (device-local)
// ---------------------------------------------------------------------------

const EMPTY_STATE: ReadState = { readAllBefore: 0, readIds: [] };

export function loadReadState(userId: string): ReadState {
  try {
    const raw = localStorage.getItem(READ_STATE_PREFIX + userId);
    if (!raw) return EMPTY_STATE;
    const parsed = JSON.parse(raw) as Partial<ReadState>;
    return {
      readAllBefore: typeof parsed.readAllBefore === 'number' ? parsed.readAllBefore : 0,
      readIds: Array.isArray(parsed.readIds) ? parsed.readIds.filter((x): x is string => typeof x === 'string').slice(0, MAX_READ_IDS) : [],
    };
  } catch {
    return EMPTY_STATE;
  }
}

function saveReadState(userId: string, state: ReadState): void {
  try {
    localStorage.setItem(READ_STATE_PREFIX + userId, JSON.stringify(state));
  } catch {
    // storage full or disabled: state stays in memory for this session
  }
}

/** Ask every mounted notification view to refetch (e.g. after publishing a card). */
export function requestNotificationsRefresh(): void {
  try {
    window.dispatchEvent(new Event(NOTIFICATIONS_REFRESH_EVENT));
  } catch {
    // ignore
  }
}

// ---------------------------------------------------------------------------
// Hook
// ---------------------------------------------------------------------------

export function useNotifications(userId: string | null | undefined, pageSize = 20) {
  const [items, setItems] = useState<AppNotification[]>([]);
  const [nextCursor, setNextCursor] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [readState, setReadState] = useState<ReadState>(() => (userId ? loadReadState(userId) : EMPTY_STATE));
  const [owner, setOwner] = useState<string | null | undefined>(userId);
  if (owner !== userId) {
    // Signed-in user changed: drop the previous user's feed immediately (never show it to someone else).
    setOwner(userId);
    setItems([]);
    setNextCursor(null);
    setError(null);
    setReadState(userId ? loadReadState(userId) : EMPTY_STATE);
  }
  const [clockOffsetMs, setClockOffsetMs] = useState(0);
  const reqId = useRef(0);

  const fetchPage = useCallback(
    async (before: string | null): Promise<FeedResponse> => {
      const qs = new URLSearchParams({ action: 'notifications', limit: String(pageSize) });
      if (before) qs.set('before', before);
      return apiRequest<FeedResponse>(`/api/account.php?${qs.toString()}`, { auth: true });
    },
    [pageSize]
  );

  const refresh = useCallback(async () => {
    if (!userId) return;
    const id = ++reqId.current;
    setLoading(true);
    setError(null);
    try {
      const res = await fetchPage(null);
      if (id !== reqId.current) return;
      setItems(Array.isArray(res.items) ? res.items : []);
      setNextCursor(res.next_cursor ?? null);
      if (typeof res.server_time === 'number') setClockOffsetMs(res.server_time * 1000 - Date.now());
    } catch {
      if (id === reqId.current) setError('Could not load notifications. Please try again.');
    } finally {
      if (id === reqId.current) setLoading(false);
    }
  }, [fetchPage, userId]);

  const loadMore = useCallback(async () => {
    if (!userId || !nextCursor || loadingMore) return;
    setLoadingMore(true);
    try {
      const res = await fetchPage(nextCursor);
      setItems((prev) => {
        const seen = new Set(prev.map((p) => p.id));
        return [...prev, ...(res.items || []).filter((i) => !seen.has(i.id))];
      });
      setNextCursor(res.next_cursor ?? null);
    } catch {
      setError('Could not load older notifications.');
    } finally {
      setLoadingMore(false);
    }
  }, [fetchPage, loadingMore, nextCursor, userId]);

  useEffect(() => {
    // Invalidate in-flight requests from a previous user.
    reqId.current++;
    if (!userId) return;
    try {
      // Retire the old device-global, timestamp-less notification list.
      localStorage.removeItem(LEGACY_LOCAL_KEY);
    } catch {
      // ignore
    }
    void refresh();
    const onRefresh = () => void refresh();
    window.addEventListener(NOTIFICATIONS_REFRESH_EVENT, onRefresh);
    return () => window.removeEventListener(NOTIFICATIONS_REFRESH_EVENT, onRefresh);
  }, [userId, refresh]);

  const markRead = useCallback(
    (id: string) => {
      if (!userId) return;
      setReadState((prev) => {
        const next = withRead(prev, id);
        saveReadState(userId, next);
        return next;
      });
    },
    [userId]
  );

  const markAllRead = useCallback(() => {
    if (!userId) return;
    setReadState((prev) => {
      const next = withAllRead(prev, items, Math.floor((Date.now() + clockOffsetMs) / 1000));
      saveReadState(userId, next);
      return next;
    });
  }, [clockOffsetMs, items, userId]);

  const unreadCount = useMemo(() => countUnread(items, readState), [items, readState]);
  const now = useCallback(() => Date.now() + clockOffsetMs, [clockOffsetMs]);

  return {
    items,
    loading,
    loadingMore,
    error,
    hasMore: Boolean(nextCursor),
    unreadCount,
    isUnread: (n: AppNotification) => isUnread(n, readState),
    markRead,
    markAllRead,
    refresh,
    loadMore,
    now,
  };
}
