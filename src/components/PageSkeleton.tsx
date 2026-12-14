import React from 'react';

export const PageSkeleton: React.FC<{ variant?: 'home' | 'catalog' | 'product' }> = ({
  variant = 'home',
}) => {
  return (
    <div className="mohit-root">
      <div className="mohit-container">
        <div className="m-skeleton" style={{ height: 58, borderRadius: 14, marginBottom: 22 }} />

        {variant === 'product' ? (
          <>
            <div className="m-prod-hero">
              <div className="m-skeleton" style={{ aspectRatio: '4 / 3', borderRadius: 24 }} />
              <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                <div className="m-skeleton" style={{ width: 120, height: 14 }} />
                <div className="m-skeleton" style={{ width: '80%', height: 38 }} />
                <div className="m-skeleton" style={{ width: '50%', height: 18 }} />
                <div className="m-skeleton" style={{ width: '100%', height: 54 }} />
                <div className="m-skeleton" style={{ width: 140, height: 40 }} />
                <div style={{ display: 'flex', gap: 10 }}>
                  <div className="m-skeleton" style={{ flex: 1, height: 44, borderRadius: 9999 }} />
                  <div className="m-skeleton" style={{ width: 130, height: 44, borderRadius: 9999 }} />
                </div>
              </div>
            </div>
            <div className="m-skeleton" style={{ height: 44, borderRadius: 12, marginBottom: 24 }} />
            <div className="m-skeleton" style={{ height: 240, borderRadius: 22 }} />
          </>
        ) : (
          <>
            <div className="m-skeleton" style={{ height: variant === 'catalog' ? 210 : 280, borderRadius: 26, marginBottom: 26 }} />
            <div className="m-tpl-grid">
              {Array.from({ length: 8 }).map((_, i) => (
                <div key={i} style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                  <div className="m-skeleton" style={{ aspectRatio: '5 / 3', borderRadius: 18 }} />
                  <div className="m-skeleton" style={{ width: '45%', height: 12 }} />
                  <div className="m-skeleton" style={{ width: '80%', height: 16 }} />
                  <div className="m-skeleton" style={{ width: '55%', height: 16 }} />
                </div>
              ))}
            </div>
          </>
        )}
      </div>
    </div>
  );
};
