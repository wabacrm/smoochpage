import React from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, ChevronRight, Sparkles } from 'lucide-react';
import { getMohitProduct } from '../data/catalog';
import { useAuth } from '../../lib/auth';
import '../mohit.css';

export const MohitDemoPage: React.FC = () => {
  const { slug } = useParams<{ slug: string }>();
  const navigate = useNavigate();
  const product = getMohitProduct(slug);
  const { user } = useAuth();

  const handleMakeYours = () => {
    const target = `/mohit/create/${product.slug}`;
    if (!user) {
      navigate(`/mohit/start?next=${encodeURIComponent(target)}&back=${encodeURIComponent(`/mohit/demo/${product.slug}`)}`);
    } else {
      navigate(target);
    }
  };

  return (
    <div className="mohit-root" style={{ minHeight: '100vh', display: 'flex', flexDirection: 'column', background: '#FAF6F3' }}>
      {/* Top Demo Banner */}
      <div className="m-demo-banner">
        <Link to={`/mohit/templates/${product.slug}`} className="m-demo-back">
          <ArrowLeft size={15} />
          <span>Back</span>
        </Link>
        <div className="m-demo-pill">
          <Sparkles size={13} />
          <span>THIS IS A LIVE DEMO PREVIEW</span>
        </div>
        <button type="button" className="m-crimson-btn" style={{ height: 34, padding: '0 14px', fontSize: 12.5, flex: 'none' }} onClick={handleMakeYours}>
          Make it Yours ({product.price === 0 ? 'Free' : `₹${product.price}`}) <ChevronRight size={14} />
        </button>
      </div>

      {/* Centered Phone Bezel */}
      <main style={{ flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '18px 14px' }}>
        <div
          className="m-device-frame"
          style={{
            width: '100%',
            maxWidth: 390,
            height: 'calc(100vh - 150px)',
            minHeight: 540,
            maxHeight: 740,
            background: '#fff',
          }}
        >
          <iframe
            src={`/${product.templateKey}/`}
            title={`${product.title} Demo`}
            style={{ width: '100%', height: '100%', border: 'none' }}
          />
        </div>
      </main>

      {/* Bottom Demo CTA Bar */}
      <div className="m-demo-banner bottom">
        <span style={{ fontSize: 12.5, color: 'var(--m-mute)' }}>
          Love <strong>{product.title}</strong>? Customise with your photos &amp; note in 60s.
        </span>
        <button type="button" className="m-crimson-btn" style={{ height: 36, padding: '0 18px', fontSize: 13, flex: 'none' }} onClick={handleMakeYours}>
          Personalise Now →
        </button>
      </div>
    </div>
  );
};
