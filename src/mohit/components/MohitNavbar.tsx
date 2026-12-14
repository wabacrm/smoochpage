import React, { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Search, X } from 'lucide-react';
import { MOHIT_PRODUCTS } from '../data/catalog';
import { MohitAuthModal } from './MohitAuthModal';

export const MohitNavbar: React.FC = () => {
  const navigate = useNavigate();
  const [searchOpen, setSearchOpen] = useState(false);
  const [authOpen, setAuthOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [user, setUser] = useState<{ name: string; email: string } | null>(() => {
    try {
      const raw = localStorage.getItem('mohit_user_v1');
      return raw ? JSON.parse(raw) : null;
    } catch {
      return null;
    }
  });

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setSearchOpen((v) => !v);
      } else if (e.key === 'Escape') {
        setSearchOpen(false);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const results = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return MOHIT_PRODUCTS.slice(0, 6);
    return MOHIT_PRODUCTS.filter((p) =>
      `${p.title} ${p.categoryLabel} ${p.tagline}`.toLowerCase().includes(q)
    );
  }, [query]);

  return (
    <>
      <div className="m-nav-wrap">
        <header className="m-nav">
          <Link to="/mohit" className="m-brand">
            <span className="m-brand-icon">sp.</span>
            <span className="m-brand-word">smoochpage</span>
          </Link>

          <div className="m-nav-right">
            <button
              type="button"
              className="m-search-pill"
              onClick={() => setSearchOpen(true)}
            >
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                <Search size={14} />
                <span className="m-search-text">Search templates…</span>
              </span>
              <span className="m-kbd">⌘K</span>
            </button>

            <Link to="/mohit/templates" className="m-nav-link hide-sm">
              Templates
            </Link>

            {user ? (
              <Link
                to="/mohit/account"
                className="m-signin-pill"
                style={{ display: 'inline-flex', alignItems: 'center', textDecoration: 'none' }}
              >
                {user.name} · Account
              </Link>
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

      {/* Cmd+K Search Modal */}
      {searchOpen && (
        <div className="m-auth-backdrop" onClick={() => setSearchOpen(false)}>
          <div
            className="m-auth-card"
            role="dialog"
            aria-modal="true"
            aria-label="Search templates"
            style={{ maxWidth: 520 }}
            onClick={(e) => e.stopPropagation()}
          >
            <div style={{ padding: '14px 16px', borderBottom: '1px solid rgba(0,0,0,0.08)', display: 'flex', alignItems: 'center', gap: 10 }}>
              <Search size={16} color="#6B555D" />
              <input
                autoFocus
                type="text"
                placeholder="Search birthdays, LOVEFLIX, proposals, Diwali…"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                style={{ flex: 1, border: 'none', background: 'transparent', outline: 'none', fontSize: 14 }}
              />
              <button type="button" className="modal-close" aria-label="Close" onClick={() => setSearchOpen(false)}>
                <X size={15} />
              </button>
            </div>
            <div style={{ padding: 14, maxHeight: 340, overflowY: 'auto' }}>
              <div style={{ fontSize: 11, fontWeight: 700, color: '#9E858E', textTransform: 'uppercase', marginBottom: 8 }}>
                {query.trim() ? `${results.length} ${results.length === 1 ? 'result' : 'results'}` : 'Trending'}
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                {results.map((item) => (
                  <button
                    key={item.slug}
                    type="button"
                    onClick={() => {
                      setSearchOpen(false);
                      navigate(`/mohit/templates/${item.slug}`);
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
                      {item.emoji}
                    </div>
                    <div style={{ flex: 1 }}>
                      <div style={{ fontWeight: 700, fontSize: 13.5 }}>{item.title}</div>
                      <div style={{ fontSize: 11.5, color: '#6B555D' }}>{item.categoryLabel}</div>
                    </div>
                    <div style={{ fontWeight: 700, fontSize: 13, color: '#C8385A' }}>
                      {item.price === 0 ? 'Free' : `₹${item.price}`}
                    </div>
                  </button>
                ))}
              </div>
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
        onSuccess={(u) => setUser(u)}
      />
    </>
  );
};
