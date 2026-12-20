import React from 'react';
import { Link } from 'react-router-dom';
import { Archive, ArrowRight, BookOpen } from 'lucide-react';
import { ROUTES, templatePath } from '../../routes';
import { MohitFooter } from './MohitFooter';
import { MohitNavbar } from './MohitNavbar';

export const RetiredTemplateNotice: React.FC<{ slug?: string }> = ({ slug }) => {
  const isLoveFlix = (slug || '').toLowerCase() === 'loveflix';
  const label = isLoveFlix ? 'LoveFlix' : 'This template';

  return (
    <div className="mohit-root">
      <div className="mohit-container">
        <MohitNavbar />
        <section
          data-testid="retired-template-notice"
          style={{
            maxWidth: 620,
            margin: '36px auto 52px',
            padding: '32px 24px',
            background: '#fffdf8',
            border: '1px solid rgba(139, 58, 74, 0.16)',
            borderRadius: 22,
            textAlign: 'center',
            boxShadow: '0 14px 36px rgba(87, 34, 46, 0.08)',
          }}
        >
          <div
            style={{
              width: 52,
              height: 52,
              margin: '0 auto 14px',
              borderRadius: 999,
              background: '#fdf2f4',
              color: '#8b3a4a',
              display: 'grid',
              placeItems: 'center',
            }}
          >
            <Archive size={24} aria-hidden="true" />
          </div>
          <h1 style={{ fontFamily: 'Cormorant Garamond, Georgia, serif', fontSize: 32, margin: '0 0 10px', color: '#321f25' }}>
            {label} has been retired
          </h1>
          <p style={{ fontSize: 15, lineHeight: 1.65, color: '#6f5058', margin: '0 0 22px' }}>
            {label} is no longer available for new creations or purchases. Any previously published cards,
            recipient links, orders, and receipts remain safe and accessible in your account.
          </p>
          <div style={{ display: 'flex', gap: 10, justifyContent: 'center', flexWrap: 'wrap' }}>
            <Link to={templatePath('3d-photo-album')} className="m-flipbook-cta" data-testid="retired-to-flipbook">
              <BookOpen size={16} /> Create your storybook <ArrowRight size={15} />
            </Link>
            <Link
              to={ROUTES.templates}
              className="m-outline-pill"
              style={{ minHeight: 44, display: 'inline-flex', alignItems: 'center', padding: '0 18px' }}
            >
              Browse active templates
            </Link>
            <Link
              to={ROUTES.account}
              className="m-outline-pill"
              style={{ minHeight: 44, display: 'inline-flex', alignItems: 'center', padding: '0 18px' }}
            >
              View my account
            </Link>
          </div>
        </section>
        <MohitFooter />
      </div>
    </div>
  );
};
