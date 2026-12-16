import React, { Suspense, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, ArrowRight, Sparkles } from 'lucide-react';
import { PageSkeleton } from '../../components/PageSkeleton';
import { triggerNavigationPulse } from '../../components/RouteProgressBar';
import { usePageReady } from '../../hooks/usePageReady';
import { getMohitProduct, useCatalog } from '../data/catalog';
import { useAuth } from '../../lib/auth';
import '../mohit.css';
import { templatePath, demoPath, createPath, authPath } from '../../routes';
import { PackageFrame } from '../../templates/packages/PackageFrame';
import { getRegisteredTemplate } from '../../templates/registry';
import { BOARDEXAM_DEFAULT_DATA } from '../../templates/boardexam/manifest';

export const MohitDemoPage: React.FC = () => {
  const { slug } = useParams<{ slug: string }>();
  const navigate = useNavigate();
  const { products } = useCatalog();
  const product = getMohitProduct(slug, products);
  const ready = usePageReady(180, product.slug);
  const { user } = useAuth();
  const [iframeLoaded, setIframeLoaded] = useState(false);
  const [creatingNav, setCreatingNav] = useState(false);

  const handleMakeYours = () => {
    setCreatingNav(true);
    triggerNavigationPulse();
    const target = createPath(product.slug);
    if (!user) {
      navigate(authPath({ mode: 'start', next: target, back: demoPath(product.slug) }));
    } else {
      navigate(target);
    }
  };

  if (!ready) return <PageSkeleton variant="demo" />;

  return (
    <div className="mohit-root" style={{ minHeight: '100dvh', height: '100dvh', display: 'flex', flexDirection: 'column', background: '#FAF6F3', overflow: 'hidden' }}>
      {/* Top Demo Banner */}
      <div className="m-demo-banner">
        <Link to={templatePath(product.slug)} className="m-demo-back">
          <ArrowLeft size={15} />
          <span>Back</span>
        </Link>
        <div className="m-demo-pill">
          <Sparkles size={13} />
          <span>THIS IS A LIVE DEMO PREVIEW</span>
        </div>
        <button
          type="button"
          className="m-crimson-btn"
          style={{ height: 34, padding: '0 14px', fontSize: 12.5, flex: 'none', display: 'inline-flex', alignItems: 'center', gap: 5 }}
          onClick={handleMakeYours}
        >
          {creatingNav && <span className="m-btn-spinner" aria-hidden="true" />}
          <span>Create ({product.price === 0 ? 'Free' : `₹${product.price}`})</span>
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
        <div
          className="m-device-frame"
          style={{
            position: 'relative',
            width: '100%',
            maxWidth: 390,
            height: '100%',
            minHeight: 0,
            maxHeight: 680,
            background: '#fff',
          }}
        >
          {product.pkg ? (
            <PackageFrame
              entry={product.pkg.entry}
              templateId={product.pkg.template_id}
              mode="preview"
              title={`${product.title} Demo`}
              payload={null}
              style={{ width: '100%', height: '100%', borderRadius: 24, overflow: 'hidden' }}
            />
          ) : product.templateKey === 'boardexam' ? (
            (() => {
              const reg = getRegisteredTemplate('boardexam');
              return reg ? (
                <div style={{ width: '100%', height: '100%', overflowY: 'auto' }}>
                  <Suspense fallback={<PageSkeleton variant="demo" />}>
                    <reg.ExperienceComponent
                      manifest={reg.manifest}
                      data={BOARDEXAM_DEFAULT_DATA as unknown as Record<string, unknown>}
                      mode="preview"
                    />
                  </Suspense>
                </div>
              ) : null;
            })()
          ) : (
          <>
          {!iframeLoaded && (
            <div
              className="m-skeleton"
              aria-hidden="true"
              style={{ position: 'absolute', inset: 0, borderRadius: 24 }}
            />
          )}
          <iframe
            src={`/${product.templateKey}/`}
            title={`${product.title} Demo`}
            onLoad={() => setIframeLoaded(true)}
            style={{ width: '100%', height: '100%', border: 'none' }}
          />
          </>
          )}
        </div>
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
          <span>Create Now</span>
          <ArrowRight size={15} />
        </button>
      </div>
    </div>
  );
};
