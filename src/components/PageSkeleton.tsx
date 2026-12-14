import React from 'react';

export const PageSkeleton: React.FC = () => {
  return (
    <div className="mohit-root" style={{ padding: '24px 18px' }}>
      <div style={{ maxWidth: 920, margin: '0 auto', display: 'flex', flexDirection: 'column', gap: 18 }}>
        <div className="m-skeleton" style={{ height: 62, borderRadius: 18 }} />
        <div className="m-skeleton" style={{ height: 260, borderRadius: 26 }} />
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: 14 }}>
          <div className="m-skeleton" style={{ height: 180, borderRadius: 20 }} />
          <div className="m-skeleton" style={{ height: 180, borderRadius: 20 }} />
          <div className="m-skeleton" style={{ height: 180, borderRadius: 20 }} />
          <div className="m-skeleton" style={{ height: 180, borderRadius: 20 }} />
        </div>
      </div>
    </div>
  );
};
