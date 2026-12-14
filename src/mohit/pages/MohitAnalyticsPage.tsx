import React, { useMemo } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, ExternalLink } from 'lucide-react';
import { MohitFooter } from '../components/MohitFooter';
import type { SavedCardEntry } from '../../types/card';
import '../mohit.css';

export const MohitAnalyticsPage: React.FC = () => {
  const { id } = useParams<{ id: string }>();

  const entry = useMemo<SavedCardEntry | null>(() => {
    try {
      const raw = localStorage.getItem('ptrexx_card_history_v1');
      const list: SavedCardEntry[] = raw ? JSON.parse(raw) : [];
      return list.find((item) => item.id === id) ?? list[0] ?? null;
    } catch {
      return null;
    }
  }, [id]);

  const createdDate = entry
    ? new Date(entry.createdAt).toLocaleDateString('en-IN', {
        day: '2-digit',
        month: 'short',
        year: 'numeric',
      })
    : '13 Dec 2026';

  return (
    <div className="mohit-root" style={{ background: '#FAF7F5', minHeight: '100vh' }}>
      <div className="mohit-container" style={{ maxWidth: 540 }}>
        {/* Header */}
        <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 18 }}>
          <Link to="/mohit/account" className="m-demo-back">
            <ArrowLeft size={16} />
            <span>Profile</span>
          </Link>
          <strong style={{ fontSize: 16 }}>Analytics</strong>
        </div>

        {/* Gift Header Card */}
        <div className="m-gift-card-box" style={{ padding: 0, overflow: 'hidden', marginBottom: 20 }}>
          <div style={{ height: 110, background: 'linear-gradient(135deg, #FFF0F5, #FFD6E5)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 42 }}>
            🎂
          </div>
          <div style={{ padding: 18 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10 }}>
              <h1 className="m-editorial-h2" style={{ margin: 0, fontSize: 22 }}>
                {entry ? `${entry.payload.t}'s ${entry.payload.k.toUpperCase()}` : "Gift Analytics"}
              </h1>
              <span style={{ background: '#DCFCE7', color: '#15803D', fontSize: 11, fontWeight: 700, padding: '3px 10px', borderRadius: 9999 }}>
                • Active
              </span>
            </div>
            <p style={{ fontSize: 12.5, color: '#B45309', margin: '4px 0 14px' }}>
              Expires in 3 days
            </p>
            <div style={{ display: 'flex', gap: 10, alignItems: 'center' }}>
              {entry && (
                <a
                  href={entry.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="m-text-action"
                  style={{ display: 'inline-flex', alignItems: 'center', gap: 4, textDecoration: 'none' }}
                >
                  Open live site <ExternalLink size={13} />
                </a>
              )}
              <Link
                to="/pricing"
                className="m-outline-pill"
                style={{ height: 32, padding: '0 12px', fontSize: 12, background: '#FFF7ED', borderColor: '#FED7AA', color: '#C2410C' }}
              >
                Renew →
              </Link>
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
            <strong style={{ fontSize: 24, display: 'block', marginTop: 4 }}>0</strong>
          </div>
          <div className="m-gift-card-box" style={{ padding: 14 }}>
            <div style={{ fontSize: 12, color: 'var(--m-mute)' }}>📊 Visits</div>
            <strong style={{ fontSize: 24, display: 'block', marginTop: 4 }}>0</strong>
          </div>
          <div className="m-gift-card-box" style={{ padding: 14 }}>
            <div style={{ fontSize: 12, color: 'var(--m-mute)' }}>💬 Responses</div>
            <strong style={{ fontSize: 24, display: 'block', marginTop: 4 }}>0</strong>
          </div>
          <div className="m-gift-card-box" style={{ padding: 14 }}>
            <div style={{ fontSize: 12, color: 'var(--m-mute)' }}>⏱️ Time spent</div>
            <strong style={{ fontSize: 24, display: 'block', marginTop: 4 }}>—</strong>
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
            ⏳ Not opened yet — share the link!
          </div>
        </div>

        {/* Sessions */}
        <div style={{ fontSize: 15, fontWeight: 700, marginBottom: 10 }}>Sessions</div>
        <div className="m-gift-card-box" style={{ textAlign: 'center', padding: 28, color: 'var(--m-mute)', fontSize: 13 }}>
          <div style={{ fontSize: 24, marginBottom: 6 }}>👀</div>
          No views yet — share the link!
        </div>

        <MohitFooter />
      </div>
    </div>
  );
};
