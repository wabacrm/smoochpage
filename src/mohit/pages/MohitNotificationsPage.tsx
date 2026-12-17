import React from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Bell, CreditCard, Eye, Heart, Home, RotateCcw, Sparkles, XCircle } from 'lucide-react';
import { MohitFooter } from '../components/MohitFooter';
import { PageSkeleton } from '../../components/PageSkeleton';
import { useAuth } from '../../lib/auth';
import {
  formatAbsoluteTime,
  formatRelativeTime,
  resolveNotificationLink,
  useNotifications,
  type AppNotification,
} from '../../lib/notifications';
import { ROUTES, authPath } from '../../routes';
import '../mohit.css';

function iconFor(type: string): React.ReactNode {
  switch (type) {
    case 'payment_success':
      return <CreditCard size={15} />;
    case 'payment_failed':
      return <XCircle size={15} />;
    case 'refund':
      return <RotateCcw size={15} />;
    case 'card_published':
      return <Sparkles size={15} />;
    case 'card_opened':
      return <Eye size={15} />;
    case 'card_response':
      return <Heart size={15} />;
    default:
      return <Bell size={15} />;
  }
}

/** Full notification centre: every event with its real time, read state and a link to its context. */
export const MohitNotificationsPage: React.FC = () => {
  const navigate = useNavigate();
  const { user, loading: authLoading } = useAuth();
  const notif = useNotifications(user?.id, 20);

  if (authLoading) return <PageSkeleton variant="generic" />;

  const open = (n: AppNotification) => {
    notif.markRead(n.id);
  };

  return (
    <div className="mohit-root" style={{ background: '#FAF7F5', minHeight: '100vh' }}>
      <div className="m-notif-page">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 18 }}>
          <Link to={ROUTES.home} className="m-outline-pill" style={{ height: 34, padding: '0 12px', fontSize: 12.5, background: '#fff' }}>
            <Home size={14} style={{ marginRight: 5 }} /> Home
          </Link>
          <Link to={ROUTES.account} className="m-outline-pill" style={{ height: 34, padding: '0 12px', fontSize: 12.5, background: '#fff' }}>
            My account
          </Link>
        </div>

        {authLoading ? (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            <div className="m-skeleton" style={{ height: 80, borderRadius: 16 }} />
            <div className="m-skeleton" style={{ height: 80, borderRadius: 16 }} />
            <div className="m-skeleton" style={{ height: 80, borderRadius: 16 }} />
          </div>
        ) : !user ? (
          <div className="m-gift-card-box" style={{ textAlign: 'center', padding: 32 }}>
            <h1 className="m-editorial-h2">Sign in to see your notifications</h1>
            <button
              type="button"
              className="m-crimson-btn"
              style={{ width: '100%' }}
              onClick={() => navigate(authPath({ next: ROUTES.notifications }))}
            >
              Sign in →
            </button>
          </div>
        ) : (
          <>
            <div className="m-notif-page-head">
              <h1>Notifications</h1>
              <button
                type="button"
                className="m-outline-pill"
                style={{ height: 34, padding: '0 14px', fontSize: 12.5 }}
                onClick={notif.markAllRead}
                disabled={notif.unreadCount === 0}
              >
                Mark all as read{notif.unreadCount > 0 ? ` (${notif.unreadCount})` : ''}
              </button>
            </div>

            {notif.loading && notif.items.length === 0 ? (
              <div className="m-gift-card-box" style={{ textAlign: 'center', padding: 24 }}>
                <div role="status" aria-label="Loading notifications">{[0, 1, 2].map(i => <div key={i} className="m-skeleton" style={{ height: 64, marginBlock: 10 }} />)}</div>
              </div>
            ) : notif.error && notif.items.length === 0 ? (
              <div className="m-gift-card-box" role="alert" style={{ textAlign: 'center', padding: 24 }}>
                <p className="m-panel-lead" style={{ color: '#B91C1C' }}>{notif.error}</p>
                <button type="button" className="m-crimson-btn" onClick={() => void notif.refresh()}>
                  Try again
                </button>
              </div>
            ) : notif.items.length === 0 ? (
              <div className="m-gift-card-box" style={{ textAlign: 'center', padding: 24 }}>
                <p className="m-panel-lead">No notifications yet. Purchases, published cards and card opens will appear here.</p>
                <Link to={ROUTES.templates} className="m-crimson-btn" style={{ display: 'inline-flex', padding: '0 22px' }}>
                  Explore templates
                </Link>
              </div>
            ) : (
              <>
                <ul className="m-notif-list">
                  {notif.items.map((n) => {
                    const unread = notif.isUnread(n);
                    return (
                      <li key={n.id}>
                        <Link
                          to={resolveNotificationLink(n.link)}
                          className={`m-notif-row${unread ? ' unread' : ''}`}
                          onClick={() => open(n)}
                          data-notification-id={n.id}
                        >
                          <span className="m-notif-globe" aria-hidden="true">
                            {iconFor(n.type)}
                          </span>
                          <div className="m-notif-row-main">
                            <strong>{n.title}</strong>
                            <p>{n.body}</p>
                            <time dateTime={new Date(n.ts * 1000).toISOString()} title={formatAbsoluteTime(n.ts)}>
                              {formatRelativeTime(n.ts, notif.now())}
                            </time>
                          </div>
                          {unread && <span className="m-notif-dot" aria-label="Unread" />}
                        </Link>
                      </li>
                    );
                  })}
                </ul>
                {notif.error && <p className="m-panel-lead" role="alert" style={{ color: '#B91C1C' }}>{notif.error}</p>}
                {notif.hasMore && (
                  <div className="m-notif-more">
                    <button
                      type="button"
                      className="m-outline-pill"
                      onClick={() => void notif.loadMore()}
                      disabled={notif.loadingMore}
                    >
                      {notif.loadingMore ? 'Loading…' : 'Load older notifications'}
                    </button>
                  </div>
                )}
              </>
            )}
          </>
        )}
      </div>
      <MohitFooter />
    </div>
  );
};
