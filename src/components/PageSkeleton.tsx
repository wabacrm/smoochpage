import React from 'react';

export type PageSkeletonVariant =
  | 'home'
  | 'catalog'
  | 'product'
  | 'create'
  | 'account'
  | 'demo'
  | 'auth'
  | 'generic';

export const PageSkeleton: React.FC<{ variant?: PageSkeletonVariant }> = ({
  variant = 'home',
}) => {
  if (variant === 'create') {
    return (
      <div className="mohit-root" style={{ background: '#FAF7F5', minHeight: '100vh' }} aria-busy="true" aria-label="Loading creator">
        <div className="m-create-header">
          <div className="m-skeleton" style={{ width: 38, height: 38, borderRadius: 12 }} />
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <div className="m-skeleton" style={{ width: 26, height: 26, borderRadius: '50%' }} />
            <div className="m-skeleton" style={{ width: 18, height: 3 }} />
            <div className="m-skeleton" style={{ width: 26, height: 26, borderRadius: '50%' }} />
            <div className="m-skeleton" style={{ width: 18, height: 3 }} />
            <div className="m-skeleton" style={{ width: 26, height: 26, borderRadius: '50%' }} />
          </div>
          <div className="m-skeleton m-create-title-skel" style={{ width: 72, height: 14, borderRadius: 8 }} />
        </div>
        <main className="m-create-main">
          <div className="m-skeleton" style={{ width: 120, height: 12, marginBottom: 10 }} />
          <div className="m-skeleton" style={{ width: '72%', height: 32, marginBottom: 20 }} />
          <div className="m-gift-card-box" style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
            <div className="m-skeleton" style={{ width: 110, height: 22 }} />
            <div className="m-skeleton" style={{ width: '100%', height: 46, borderRadius: 9999 }} />
            <div className="m-skeleton" style={{ width: '100%', height: 46, borderRadius: 9999 }} />
            <div className="m-skeleton" style={{ width: 146, height: 146, borderRadius: 18 }} />
            <div className="m-skeleton" style={{ width: '100%', height: 84, borderRadius: 16 }} />
          </div>
        </main>
        <div className="m-create-bottom-bar">
          <div className="m-skeleton" style={{ width: '100%', maxWidth: 500, height: 44, borderRadius: 9999 }} />
        </div>
      </div>
    );
  }

  if (variant === 'demo') {
    return (
      <div className="mohit-root" style={{ background: '#FAF6F3', minHeight: '100vh', display: 'flex', flexDirection: 'column' }} aria-busy="true" aria-label="Loading live demo">
        <div className="m-demo-banner">
          <div className="m-skeleton" style={{ width: 64, height: 32, borderRadius: 9999 }} />
          <div className="m-skeleton" style={{ width: 160, height: 26, borderRadius: 9999 }} />
          <div className="m-skeleton" style={{ width: 110, height: 34, borderRadius: 9999 }} />
        </div>
        <div style={{ flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 18 }}>
          <div className="m-skeleton" style={{ width: '100%', maxWidth: 374, height: 580, borderRadius: 36 }} />
        </div>
      </div>
    );
  }

  if (variant === 'account') {
    return (
      <div className="mohit-root" style={{ background: '#FAF7F5', minHeight: '100vh' }} aria-busy="true" aria-label="Loading account">
        <div className="mohit-container" style={{ maxWidth: 560 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 18 }}>
            <div className="m-skeleton" style={{ width: 88, height: 34, borderRadius: 9999 }} />
            <div className="m-skeleton" style={{ width: 108, height: 34, borderRadius: 9999 }} />
          </div>
          <div className="m-gift-card-box" style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 12, marginBottom: 18 }}>
            <div className="m-skeleton" style={{ width: 64, height: 64, borderRadius: '50%' }} />
            <div className="m-skeleton" style={{ width: 160, height: 22 }} />
            <div className="m-skeleton" style={{ width: 200, height: 14 }} />
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 8, width: '100%', marginTop: 8 }}>
              {[0, 1, 2, 3].map((i) => (
                <div key={i} className="m-skeleton" style={{ height: 42, borderRadius: 10 }} />
              ))}
            </div>
          </div>
          <div className="m-skeleton" style={{ height: 40, borderRadius: 12, marginBottom: 16 }} />
          <div className="m-skeleton" style={{ height: 140, borderRadius: 20, marginBottom: 12 }} />
          <div className="m-skeleton" style={{ height: 140, borderRadius: 20 }} />
        </div>
      </div>
    );
  }

  if (variant === 'auth') {
    return (
      <div className="mohit-root" style={{ background: '#FAF7F5', minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 20 }} aria-busy="true" aria-label="Loading sign in">
        <div className="m-gift-card-box" style={{ width: '100%', maxWidth: 420, display: 'flex', flexDirection: 'column', gap: 14 }}>
          <div className="m-skeleton" style={{ width: 48, height: 48, borderRadius: 14, margin: '0 auto' }} />
          <div className="m-skeleton" style={{ width: '70%', height: 26, margin: '0 auto' }} />
          <div className="m-skeleton" style={{ width: '100%', height: 44, borderRadius: 9999 }} />
          <div className="m-skeleton" style={{ width: '100%', height: 44, borderRadius: 9999 }} />
          <div className="m-skeleton" style={{ width: '100%', height: 46, borderRadius: 9999 }} />
        </div>
      </div>
    );
  }

  if (variant === 'generic') {
    return (
      <div className="mohit-root" style={{ background: '#FAF7F5', minHeight: '100vh' }} aria-busy="true" aria-label="Loading page">
        <div className="mohit-container" style={{ maxWidth: 640 }}>
          <div className="m-skeleton" style={{ height: 44, borderRadius: 12, marginBottom: 18 }} />
          <div className="m-skeleton" style={{ height: 120, borderRadius: 20, marginBottom: 14 }} />
          <div className="m-skeleton" style={{ height: 84, borderRadius: 16, marginBottom: 10 }} />
          <div className="m-skeleton" style={{ height: 84, borderRadius: 16 }} />
        </div>
      </div>
    );
  }

  return (
    <div className="mohit-root" aria-busy="true" aria-label="Loading page">
      <div className="mohit-container">
        <div className="m-skeleton" style={{ height: 58, borderRadius: 14, marginBottom: 22 }} />

        {variant === 'product' ? (
          <>
            <div className="m-skeleton" style={{ width: 180, height: 14, marginBottom: 14 }} />
            <div className="m-prod-hero">
              <div className="m-skeleton" style={{ aspectRatio: '4 / 3', borderRadius: 24 }} />
              <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                <div className="m-skeleton" style={{ width: 120, height: 14 }} />
                <div className="m-skeleton" style={{ width: '80%', height: 38 }} />
                <div className="m-skeleton" style={{ width: '50%', height: 18 }} />
                <div className="m-skeleton" style={{ width: '100%', height: 54 }} />
                <div className="m-skeleton" style={{ width: 140, height: 40 }} />
                <div style={{ display: 'flex', gap: 10 }}>
                  <div className="m-skeleton" style={{ flex: 1, height: 46, borderRadius: 9999 }} />
                  <div className="m-skeleton" style={{ width: 130, height: 46, borderRadius: 9999 }} />
                </div>
              </div>
            </div>
            <div className="m-skeleton" style={{ height: 44, borderRadius: 12, marginBottom: 24 }} />
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, minmax(120px, 1fr))', gap: 12, marginBottom: 24, overflow: 'hidden' }}>
              {[0, 1, 2, 3].map((i) => (
                <div key={i} className="m-skeleton" style={{ aspectRatio: '9 / 16', borderRadius: 18 }} />
              ))}
            </div>
            <div className="m-skeleton" style={{ height: 220, borderRadius: 22 }} />
          </>
        ) : (
          <>
            <div className="m-skeleton" style={{ height: variant === 'catalog' ? 190 : 280, borderRadius: 26, marginBottom: 26 }} />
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
