import { DevicePreview } from '../../components/DevicePreview';
import React, { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, ArrowRight, Sparkles } from 'lucide-react';
import { PageSkeleton } from '../../components/PageSkeleton';
import { triggerNavigationPulse } from '../../components/RouteProgressBar';
import { getMohitProduct, useCatalog } from '../data/catalog';
import { useStage } from '../../utils/useStage';
import '../mohit.css';
import { templatePath, createPath } from '../../routes';
import { PackageFrame } from '../../templates/packages/PackageFrame';
import { TemplateLivePreview } from '../components/TemplateLivePreview';

export const MohitDemoPage: React.FC = () => {
  const { slug } = useParams<{ slug: string }>();
  const navigate = useNavigate();
  const { products, loading: catalogLoading, source: catalogSource } = useCatalog();
  const ready = !catalogLoading || catalogSource !== 'fallback';
  const product = getMohitProduct(slug, products);
  useStage("demo_started", ready && slug === product.slug, product.slug);
  const [creatingNav, setCreatingNav] = useState(false);

  const dsbStudioUrl = (s?: string): string | null => {
    if (s === 'dil-se-book-vol-1') return import.meta.env.DEV ? '/dil-se-book/magazine/vol-1/index.html' : '/dil-se-book/magazine/vol-1/';
    if (s === 'dil-se-book-vol-2') return import.meta.env.DEV ? '/dil-se-book/magazine/vol-2/index.html' : '/dil-se-book/magazine/vol-2/';
    return null;
  };

  const handleMakeYours = () => {
    setCreatingNav(true);
    triggerNavigationPulse();
    const studio = dsbStudioUrl(product.slug);
    if (studio) {
      window.location.assign(studio);
      return;
    }
    const target = createPath(product.slug);
    navigate(target);
  };

  if (!ready) return <PageSkeleton variant="demo" />;

  return (
    <div className="mohit-root m-demo-page" style={{ minHeight: '100dvh', height: '100dvh', display: 'flex', flexDirection: 'column', background: '#FAF6F3', overflow: 'hidden' }}>
      {/* Top Demo Banner */}
      <div className="m-demo-banner">
        <Link to={templatePath(product.slug)} className="m-demo-back">
          <ArrowLeft size={15} />
          <span>Back</span>
        </Link>
        <div className="m-demo-pill">
          <Sparkles size={13} />
          <span>Live demo</span>
        </div>
        <button
          type="button"
          className="m-crimson-btn"
          style={{ height: 34, padding: '0 14px', fontSize: 12.5, flex: 'none', display: 'inline-flex', alignItems: 'center', gap: 5 }}
          onClick={handleMakeYours}
        >
          {creatingNav && <span className="m-btn-spinner" aria-hidden="true" />}
          <span>Create now</span>
          <ArrowRight size={14} />
        </button>
      </div>

      <h1
        style={{
          position: 'absolute',
          width: 1,
          height: 1,
          overflow: 'hidden',
          clip: 'rect(0, 0, 0, 0)',
          whiteSpace: 'nowrap',
        }}
      >
        {product.title} — Live Demo Preview
      </h1>

      {/* Centered Phone Bezel */}
      <main style={{ flex: 1, minHeight: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '10px 14px' }}>
        <DevicePreview fill>
          {product.pkg ? (
            <PackageFrame
              entry={product.pkg.entry}
              templateId={product.pkg.template_id}
              mode="preview"
              title={`${product.title} Demo`}
              payload={null}
              style={{ width: '100%', height: '100%', overflow: 'hidden' }}
            />
          ) : (
            <TemplateLivePreview product={product} title={`${product.title} Demo`} />
          )}
        </DevicePreview>
      </main>

      {/* Bottom Demo CTA Bar */}
      <div className="m-demo-banner bottom">
        <span style={{ fontSize: 12.5, color: 'var(--m-mute)' }}>
          Love <strong>{product.title}</strong>? Customise with your photos &amp; note in 60s.
        </span>
        <button
          type="button"
          className="m-crimson-btn"
          style={{ height: 36, padding: '0 18px', fontSize: 13, flex: 'none', display: 'inline-flex', alignItems: 'center', gap: 6 }}
          onClick={handleMakeYours}
        >
          {creatingNav && <span className="m-btn-spinner" aria-hidden="true" />}
          <span>Make yours</span>
          <ArrowRight size={15} />
        </button>
      </div>
    </div>
  );
};
