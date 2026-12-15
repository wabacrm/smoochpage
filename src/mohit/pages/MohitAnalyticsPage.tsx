import React, { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, ExternalLink } from 'lucide-react';
import { ApiError, apiRequest } from '../../lib/api';
import { useAuth } from '../../lib/auth';
import { MohitFooter } from '../components/MohitFooter';
import '../mohit.css';
import { ROUTES, analyticsPath, authPath } from '../../routes';

interface DbCardStats {
  id: string;
  template_key: string;
  to_name: string;
  from_name: string;
  opens_count: number;
  visits_count: number;
  responses_count: number;
  last_opened_at?: number | null;
  created_at: number;
}

interface DbSession {
  id: string;
  event_type: string;
  created_at: number;
}

export const MohitAnalyticsPage: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { user, loading: authLoading } = useAuth();

  const [dbStats, setDbStats] = useState<DbCardStats | null>(null);
  const [sessions, setSessions] = useState<DbSession[]>([]);
  const [loadingStats, setLoadingStats] = useState(false);
  const [analyticsError, setAnalyticsError] = useState<{ status: number; message: string } | null>(null);

  useEffect(() => {
    if (!id || authLoading) return;
    if (!user) {
      setDbStats(null);
      setSessions([]);
      setAnalyticsError({ status: 401, message: 'Please sign in to view analytics for this gift.' });
      return;
    }

    let cancelled = false;
    setLoadingStats(true);
    setAnalyticsError(null);

    apiRequest<{ ok?: boolean; card?: DbCardStats; sessions?: DbSession[] }>(
      `/api/account.php?action=analytics&id=${encodeURIComponent(id)}`,
      { auth: true }
    )
      .then((d) => {
        if (cancelled) return;
        if (d.card) setDbStats(d.card);
        if (Array.isArray(d.sessions)) setSessions(d.sessions);
      })
      .catch((err) => {
        if (cancelled) return;
        if (err instanceof ApiError) {
          setAnalyticsError({ status: err.status, message: err.message });
        } else {
          setAnalyticsError({ status: 0, message: 'Unable to load analytics right now.' });
        }
      })
      .finally(() => {
        if (!cancelled) setLoadingStats(false);
      });

    return () => {
      cancelled = true;
    };
  }, [id, user, authLoading]);

  const createdDate = dbStats
    ? new Date(dbStats.created_at * 1000).toLocaleDateString('en-IN', {
        day: '2-digit',
        month: 'short',
        year: 'numeric',
      })
    : '—';
  const liveGiftUrl = dbStats ? `${window.location.origin}/${dbStats.template_key}/#c=${dbStats.id}` : null;

  return (
    <div className="mohit-root" style={{ background: '#FAF7F5', minHeight: '100vh' }}>
      <div className="mohit-container" style={{ maxWidth: 540 }}>
        {/* Header */}
        <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 18 }}>
          <Link to={ROUTES.account} className="m-demo-back">
            <ArrowLeft size={16} />
            <span>Profile</span>
          </Link>
          <strong style={{ fontSize: 16 }}>Analytics</strong>
        </div>

        {(authLoading || loadingStats) && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 12, marginBottom: 16 }}>
            <div className="m-skeleton" style={{ height: 140, borderRadius: 20 }} />
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
              <div className="m-skeleton" style={{ height: 74, borderRadius: 16 }} />
              <div className="m-skeleton" style={{ height: 74, borderRadius: 16 }} />
            </div>
          </div>
        )}

        {analyticsError && !loadingStats && (
          <div className="m-gift-card-box" style={{ marginBottom: 16, textAlign: 'center' }}>
            <p style={{ margin: '0 0 10px', fontSize: 13, color: '#DC2626' }}>
              {analyticsError.status === 403
                ? 'Access denied: this gift belongs to another account.'
                : analyticsError.message}
            </p>
            {analyticsError.status === 401 && (
              <button
                type="button"
                className="m-crimson-btn"
                onClick={() => navigate(authPath({ next: analyticsPath(id || '') }))}
              >
                Sign in to View Analytics →
              </button>
            )}
          </div>
        )}

        {/* Gift Header Card */}
        <div className="m-gift-card-box" style={{ padding: 0, overflow: 'hidden', marginBottom: 20 }}>
          <div style={{ height: 110, background: 'linear-gradient(135deg, #FFF0F5, #FFD6E5)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 42 }}>
            🎂
          </div>
          <div style={{ padding: 18 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10 }}>
              <h1 className="m-editorial-h2" style={{ margin: 0, fontSize: 22 }}>
                {dbStats
                  ? `${dbStats.to_name}'s ${dbStats.template_key.toUpperCase()}`
                  : 'Gift Analytics'}
              </h1>
              <span style={{ background: dbStats ? '#DCFCE7' : '#F1F5F9', color: dbStats ? '#15803D' : '#475569', fontSize: 11, fontWeight: 700, padding: '3px 10px', borderRadius: 9999 }}>
                {dbStats ? '• Active' : 'Private'}
              </span>
            </div>
            <p style={{ fontSize: 12.5, color: dbStats ? '#166534' : 'var(--m-mute)', margin: '4px 0 14px' }}>
              {dbStats ? 'Synced with your account · Published permanently' : 'Authorized owner access required'}
            </p>
            <div style={{ display: 'flex', gap: 10, alignItems: 'center', flexWrap: 'wrap' }}>
              {liveGiftUrl && (
                <a
                  href={liveGiftUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="m-text-action"
                  style={{ display: 'inline-flex', alignItems: 'center', gap: 4, textDecoration: 'none' }}
                >
                  Open live site <ExternalLink size={13} />
                </a>
              )}
            </div>
          </div>
        </div>

        {/* Engagement 2x2 Grid */}
        <div style={{ fontSize: 11, fontWeight: 700, letterSpacing: '0.1em', color: 'var(--m-soft)', marginBottom: 10 }}>
          ENGAGEMENT
        </div>
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10, marginBottom: 20 }}>
          <div className="m-gift-card-box" style={{ padding: 14 }}>
            <div style={{ fontSize: 12, color: 'var(--m-mute)' }}>👁️ Opens</div>
            <strong style={{ fontSize: 24, display: 'block', marginTop: 4 }}>{dbStats?.opens_count ?? 0}</strong>
          </div>
          <div className="m-gift-card-box" style={{ padding: 14 }}>
            <div style={{ fontSize: 12, color: 'var(--m-mute)' }}>📊 Visits</div>
            <strong style={{ fontSize: 24, display: 'block', marginTop: 4 }}>{dbStats?.visits_count ?? 0}</strong>
          </div>
          <div className="m-gift-card-box" style={{ padding: 14 }}>
            <div style={{ fontSize: 12, color: 'var(--m-mute)' }}>💬 Responses</div>
            <strong style={{ fontSize: 24, display: 'block', marginTop: 4 }}>{dbStats?.responses_count ?? 0}</strong>
          </div>
          <div className="m-gift-card-box" style={{ padding: 14 }}>
            <div style={{ fontSize: 12, color: 'var(--m-mute)' }}>⏱️ Last Opened</div>
            <strong style={{ fontSize: 15, display: 'block', marginTop: 8 }}>
              {dbStats?.last_opened_at
                ? new Date(dbStats.last_opened_at * 1000).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' })
                : '—'}
            </strong>
          </div>
        </div>

        {/* Timeline */}
        <div className="m-gift-card-box" style={{ marginBottom: 20 }}>
          <strong style={{ display: 'block', fontSize: 15, marginBottom: 12 }}>Timeline</strong>
          <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 13, marginBottom: 10 }}>
            <span>🛍️ Created</span>
            <span style={{ color: 'var(--m-mute)' }}>{createdDate}</span>
          </div>
          <div style={{ fontSize: 13, color: 'var(--m-mute)' }}>
            {dbStats && dbStats.opens_count > 0
              ? `✨ Opened ${dbStats.opens_count} time(s)!`
              : '⏳ Not opened yet — share the link!'}
          </div>
        </div>

        {/* Sessions */}
        <div style={{ fontSize: 15, fontWeight: 700, marginBottom: 10 }}>Sessions</div>
        <div className="m-gift-card-box" style={{ padding: sessions.length ? 16 : 28, color: 'var(--m-mute)', fontSize: 13 }}>
          {sessions.length === 0 ? (
            <div style={{ textAlign: 'center' }}>
              <div style={{ fontSize: 24, marginBottom: 6 }}>👀</div>
              No views yet — share the link!
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              {sessions.map((s) => (
                <div key={s.id} style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12.5, borderBottom: '1px solid var(--m-line)', paddingBottom: 6 }}>
                  <span>Event: <strong>{s.event_type}</strong></span>
                  <span>{new Date(s.created_at * 1000).toLocaleString('en-IN')}</span>
                </div>
              ))}
            </div>
          )}
        </div>

        <MohitFooter />
      </div>
    </div>
  );
};
