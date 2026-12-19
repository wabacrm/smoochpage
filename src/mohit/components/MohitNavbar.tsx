import { TemplateIcon } from './TemplateIcon';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Bell,
  Cake,
  ChevronRight,
  Globe,
  HelpCircle,
  Heart,
  Info,
  LayoutGrid,
  LogOut,
  Menu,
  Search,
  Tag,
  User,
  X,
} from 'lucide-react';
import { useCatalog } from '../data/catalog';
import { logout, useAuth } from '../../lib/auth';
import { BrandLogo } from '../../components/BrandLogo';
import { UserAvatar } from '../../components/UserAvatar';
import { MohitAuthModal } from './MohitAuthModal';
import { formatAbsoluteTime, formatRelativeTime, resolveNotificationLink, useNotifications } from '../../lib/notifications';
import { ROUTES, templatesCategoryPath, templatePath } from '../../routes';

export const MohitNavbar: React.FC = () => {
  const navigate = useNavigate();
  const { products } = useCatalog();
  const [searchOpen, setSearchOpen] = useState(false);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [authOpen, setAuthOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [query, setQuery] = useState('');
  const notifWrapRef = useRef<HTMLDivElement | null>(null);
  const { user, loading: authLoading } = useAuth();
  const notif = useNotifications(user?.id, 10);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setSearchOpen((v) => !v);
      } else if (e.key === 'Escape') {
        setSearchOpen(false);
        setDrawerOpen(false);
        setNotifOpen(false);
      }
    };
    const onPointerDown = (e: MouseEvent) => {
      if (notifOpen && notifWrapRef.current && !notifWrapRef.current.contains(e.target as Node)) {
        setNotifOpen(false);
      }
    };
    window.addEventListener('keydown', onKey);
    document.addEventListener('mousedown', onPointerDown);
    return () => {
      window.removeEventListener('keydown', onKey);
      document.removeEventListener('mousedown', onPointerDown);
    };
  }, [notifOpen]);

  const closeSearch = () => {
    setSearchOpen(false);
    setQuery('');
  };

  const results = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return products.slice(0, 6);
    return products.filter((p) =>
      `${p.title} ${p.categoryLabel} ${p.tagline}`.toLowerCase().includes(q)
    );
  }, [products, query]);

  const handleSignOut = async () => {
    await logout();
    setDrawerOpen(false);
  };

  return (
    <>
      <div className="m-nav-wrap">
        <header className="m-nav">
          {/* Mobile Left: Hamburger Menu */}
          <button
            type="button"
            className="m-hamburger-btn"
            aria-label="Open navigation menu"
            onClick={() => setDrawerOpen(true)}
          >
            <Menu size={21} strokeWidth={1.9} />
          </button>

          {/* Brand (Centered on mobile, Left on desktop) */}
          <Link to={ROUTES.home} className="m-brand">
            <span className="m-brand-icon">
              <BrandLogo alt="" />
            </span>
            <span className="m-brand-word">smoochpage</span>
          </Link>

          {/* Desktop Center Tabs */}
          <nav className="m-desktop-tabs" aria-label="Primary navigation">
            <Link to={ROUTES.templates}>Templates</Link>
            <Link to={templatesCategoryPath('birthday')}>Birthdays</Link>
            <Link to={templatesCategoryPath('romance')}>Love</Link>
            <Link to="/pricing">Pricing</Link>
            <Link to="/contact">Help</Link>
          </nav>

          {/* Right Actions: Search + Profile/Sign-in */}
          <div className="m-nav-right">
            <button
              type="button"
              className="m-search-pill"
              aria-label="Search templates"
              onClick={() => setSearchOpen(true)}
            >
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                <Search size={15} />
                <span className="m-search-text">Search…</span>
              </span>
              <span className="m-kbd">⌘K</span>
            </button>

            {user ? (
              <div ref={notifWrapRef} style={{ display: 'inline-flex', alignItems: 'center', gap: 8, position: 'relative' }}>
                <button
                  type="button"
                  className="m-notif-btn"
                  aria-label="Notifications"
                  onClick={() => setNotifOpen((v) => !v)}
                >
                  <Bell size={16} />
                  {notif.unreadCount > 0 && (
                    <span className="m-notif-badge" aria-label={`${notif.unreadCount} unread`}>
                      {notif.unreadCount > 9 ? '9+' : notif.unreadCount}
                    </span>
                  )}
                </button>

                {notifOpen && (
                  <div className="m-notif-dropdown" role="dialog" aria-label="Notifications">
                    <div className="m-notif-head">
                      <strong>Notifications</strong>
                      <button type="button" onClick={notif.markAllRead} disabled={notif.unreadCount === 0}>
                        Mark all read
                      </button>
                    </div>
                    {notif.loading && notif.items.length === 0 ? (
                      <div className="m-notif-empty">Loading…</div>
                    ) : notif.error && notif.items.length === 0 ? (
                      <div className="m-notif-empty">
                        {notif.error}{' '}
                        <button type="button" className="m-notif-retry" onClick={() => void notif.refresh()}>
                          Retry
                        </button>
                      </div>
                    ) : notif.items.length === 0 ? (
                      <div className="m-notif-empty">No notifications yet</div>
                    ) : (
                      notif.items.slice(0, 5).map((n) => {
                        const unread = notif.isUnread(n);
                        return (
                          <Link
                            key={n.id}
                            to={resolveNotificationLink(n.link)}
                            className={`m-notif-item${unread ? ' unread' : ''}`}
                            onClick={() => {
                              notif.markRead(n.id);
                              setNotifOpen(false);
                            }}
                          >
                            <span className="m-notif-globe">
                              <Globe size={14} />
                            </span>
                            <div style={{ flex: 1, minWidth: 0 }}>
                              <strong>{n.title}</strong>
                              <span title={formatAbsoluteTime(n.ts)}>{formatRelativeTime(n.ts, notif.now())}</span>
                            </div>
                            {unread && <span className="m-notif-dot" aria-label="Unread" />}
                          </Link>
                        );
                      })
                    )}
                    <Link to={ROUTES.notifications} className="m-notif-all" onClick={() => setNotifOpen(false)}>
                      View all notifications
                    </Link>
                  </div>
                )}

                <Link
                  to={ROUTES.account}
                  className="m-profile-avatar-btn"
                  title={`${user.name} — My Account`}
                  aria-label="My Profile"
                >
                  <UserAvatar name={user.name} photoUrl={user.photo_url} className="m-profile-avatar-btn" style={{ border: 'none', width: '100%', height: '100%' }} />
                </Link>
              </div>
            ) : authLoading ? (
              <span className="m-signin-pill" style={{ opacity: 0.6, pointerEvents: 'none' }}>
                ...
              </span>
            ) : (
              <button
                type="button"
                className="m-signin-pill"
                onClick={() => setAuthOpen(true)}
              >
                Sign in
              </button>
            )}
          </div>
        </header>
      </div>

      {/* Mobile Slide-Out Drawer */}
      {drawerOpen && (
        <div className="m-drawer-backdrop" onClick={() => setDrawerOpen(false)}>
          <aside className="m-drawer-panel" onClick={(e) => e.stopPropagation()}>
            <div className="m-drawer-head">
              <Link to={ROUTES.home} className="m-brand" onClick={() => setDrawerOpen(false)}>
                <span className="m-brand-icon">
                  <BrandLogo alt="" />
                </span>
                <span className="m-brand-word">smoochpage</span>
              </Link>
              <button
                type="button"
                className="m-drawer-close"
                aria-label="Close menu"
                onClick={() => setDrawerOpen(false)}
              >
                <X size={17} />
              </button>
            </div>

            {user ? (
              <Link
                to={ROUTES.account}
                className="m-drawer-profile-card"
                onClick={() => setDrawerOpen(false)}
              >
                <UserAvatar name={user.name} photoUrl={user.photo_url} className="m-profile-avatar-btn large" />
                <div style={{ flex: 1 }}>
                  <strong>{user.name}</strong>
                  <span>My surprises &amp; profile</span>
                </div>
                <ChevronRight size={16} color="#9E858E" />
              </Link>
            ) : (
              <button
                type="button"
                className="m-drawer-profile-card"
                onClick={() => {
                  setDrawerOpen(false);
                  setAuthOpen(true);
                }}
              >
                <div className="m-profile-avatar-btn large">
                  <User size={16} />
                </div>
                <div style={{ flex: 1, textAlign: 'left' }}>
                  <strong>Sign in / Sign up</strong>
                  <span>Save drafts &amp; Pro passes</span>
                </div>
                <ChevronRight size={16} color="#9E858E" />
              </button>
            )}

            <div className="m-drawer-nav-list">
              <Link to={ROUTES.templates} className="m-drawer-item" onClick={() => setDrawerOpen(false)}>
                <span className="m-drawer-ico pink"><LayoutGrid size={17} /></span>
                <div>
                  <strong>All templates</strong>
                  <span>Browse every design</span>
                </div>
                <ChevronRight size={15} color="#A1A1AA" />
              </Link>

              <Link to={templatesCategoryPath('birthday')} className="m-drawer-item" onClick={() => setDrawerOpen(false)}>
                <span className="m-drawer-ico amber"><Cake size={17} /></span>
                <div>
                  <strong>Birthdays</strong>
                  <span>Make their day special</span>
                </div>
                <ChevronRight size={15} color="#A1A1AA" />
              </Link>

              <Link to={templatesCategoryPath('romance')} className="m-drawer-item" onClick={() => setDrawerOpen(false)}>
                <span className="m-drawer-ico violet"><Heart size={17} /></span>
                <div>
                  <strong>Love &amp; Proposals</strong>
                  <span>Beautiful surprises to share</span>
                </div>
                <ChevronRight size={15} color="#A1A1AA" />
              </Link>

              <Link to="/pricing" className="m-drawer-item" onClick={() => setDrawerOpen(false)}>
                <span className="m-drawer-ico pink"><Tag size={17} /></span>
                <div>
                  <strong>Pricing</strong>
                  <span>Free &amp; paid templates</span>
                </div>
                <ChevronRight size={15} color="#A1A1AA" />
              </Link>
            </div>

            <div className="m-drawer-footer-links">
              <Link to="/contact" onClick={() => setDrawerOpen(false)}>
                <HelpCircle size={16} /> <span>Help &amp; FAQ</span>
              </Link>
              <Link to="/about" onClick={() => setDrawerOpen(false)}>
                <Info size={16} /> <span>About us</span>
              </Link>
              {user && (
                <button type="button" onClick={handleSignOut}>
                  <LogOut size={16} /> <span>Sign out</span>
                </button>
              )}
            </div>
          </aside>
        </div>
      )}

      {/* Cmd+K Search Modal */}
      {searchOpen && (
        <div className="m-auth-backdrop" onClick={closeSearch}>
          <div
            className="m-auth-card"
            role="dialog"
            aria-modal="true"
            aria-label="Search templates"
            style={{ maxWidth: 520 }}
            onClick={(e) => e.stopPropagation()}
          >
            <form
              style={{ padding: '14px 16px', borderBottom: '1px solid rgba(0,0,0,0.08)', display: 'flex', alignItems: 'center', gap: 10 }}
              onSubmit={(e) => {
                e.preventDefault();
                if (results[0]) {
                  closeSearch();
                  navigate(templatePath(results[0].slug));
                }
              }}
            >
              <Search size={16} color="#6B555D" />
              <input
                autoFocus
                type="text"
                aria-label="Search templates"
                placeholder="Search birthdays, LOVEFLIX, proposals, Diwali…"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                style={{ flex: 1, minWidth: 0, border: 'none', background: 'transparent', outline: 'none', fontSize: 14 }}
              />
              <button type="button" className="modal-close" aria-label="Close" onClick={closeSearch}>
                <X size={15} />
              </button>
            </form>
            <div style={{ padding: 14, maxHeight: 340, overflowY: 'auto' }}>
              <div style={{ fontSize: 11, fontWeight: 700, color: '#9E858E', textTransform: 'uppercase', marginBottom: 8 }}>
                {query.trim() ? `${results.length} ${results.length === 1 ? 'result' : 'results'}` : 'Trending'}
              </div>
              {results.length === 0 ? (
                <div style={{ padding: '24px 12px', textAlign: 'center', fontSize: 13, color: '#6B555D' }}>
                  No templates matched “{query.trim()}”. Try birthday, sorry, proposal, or Diwali.
                </div>
              ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                {results.map((item) => (
                  <button
                    key={item.slug}
                    type="button"
                    onClick={() => {
                      closeSearch();
                      navigate(templatePath(item.slug));
                    }}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: 12,
                      padding: 8,
                      borderRadius: 12,
                      border: '1px solid rgba(0,0,0,0.06)',
                      background: '#fff',
                      cursor: 'pointer',
                      textAlign: 'left',
                    }}
                  >
                    <div
                      style={{
                        width: 44,
                        height: 44,
                        borderRadius: 10,
                        background: item.gradient,
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        fontSize: 20,
                        flexShrink: 0,
                      }}
                    >
                      <TemplateIcon product={item} compact/>
                    </div>
                    <div style={{ flex: 1 }}>
                      <div style={{ fontWeight: 700, fontSize: 13.5 }}>{item.title}</div>
                      <div style={{ fontSize: 11.5, color: '#6B555D' }}>{item.categoryLabel}</div>
                    </div>
                    <div style={{ fontWeight: 700, fontSize: 14, color: '#C8385A', fontFamily: 'var(--m-font-sans)' }}>
                      {item.price === 0 ? 'Free' : `₹${item.price}`}
                    </div>
                  </button>
                ))}
              </div>
              )}
            </div>
            <div style={{ padding: '10px 16px', background: '#F4F4F5', fontSize: 11, color: '#71717A', display: 'flex', justifyContent: 'space-between' }}>
              <span>esc to close</span>
              <span>↵ select template</span>
            </div>
          </div>
        </div>
      )}

      <MohitAuthModal
        open={authOpen}
        onClose={() => setAuthOpen(false)}
      />
    </>
  );
};
