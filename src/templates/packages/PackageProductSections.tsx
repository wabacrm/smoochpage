import { DevicePreview } from '../../components/DevicePreview';
import React, { useState } from 'react';
import { Check } from 'lucide-react';
import type { PackageListing } from './types';
import { PackageFrame } from './PackageFrame';

/** Product-card thumbnail for the shared product page hero (replaces the generic mockup for packages). */
export const PackageHeroMedia: React.FC<{ pkg: PackageListing }> = ({ pkg }) => (
  <img
    src={pkg.thumbnail.url}
    alt={pkg.thumbnail.alt}
    width={pkg.thumbnail.width}
    height={pkg.thumbnail.height}
    decoding="async"
    fetchPriority="high"
    data-testid="package-thumbnail"
    style={{ width: '100%', height: 'auto', aspectRatio: `${pkg.thumbnail.width} / ${pkg.thumbnail.height}`, objectFit: 'cover', borderRadius: 18, display: 'block' }}
  />
);

/** Overview, highlights, how it works, what's included and FAQ, all from the approved package listing. */
export const PackageDetails: React.FC<{ pkg: PackageListing; bestFor: string[] }> = ({ pkg, bestFor }) => {
  const s = pkg.sections;
  return (
    <section id="details" className="m-editorial-panel" data-testid="package-details">
      <h2 className="m-editorial-h2">{s.overview_heading || 'What they will experience'}</h2>
      {pkg.description && <p className="m-panel-lead">{pkg.description}</p>}

      {s.highlights.length > 0 && (
        <div className="m-feature-list">
          {s.highlights.map((h) => (
            <div className="m-feature-item" key={h.title}>
              <Check size={17} strokeWidth={1.8} />
              <div>
                <strong>{h.title}</strong>
                <span>{h.description}</span>
              </div>
            </div>
          ))}
        </div>
      )}

      {s.how_it_works.length > 0 && (
        <>
          <div className="m-divider-line" />
          <h3 className="m-sub-cap">How it works</h3>
          <ol className="m-clean-ul" style={{ listStyle: 'none', paddingLeft: 0 }}>
            {s.how_it_works.map((step, i) => (
              <li key={step.title}>
                <span aria-hidden="true" style={{ fontWeight: 700, minWidth: 18 }}>{i + 1}.</span>
                <span>
                  <strong>{step.title}</strong> {step.description}
                </span>
              </li>
            ))}
          </ol>
        </>
      )}

      {s.whats_included.length > 0 && (
        <>
          <div className="m-divider-line" />
          <h3 className="m-sub-cap">Included in this template</h3>
          <ul className="m-clean-ul">
            {s.whats_included.map((item) => (
              <li key={item.title}>
                <Check size={14} strokeWidth={2.2} />
                <span>
                  <strong>{item.title}</strong>
                  {item.description ? ` · ${item.description}` : ''}
                </span>
              </li>
            ))}
          </ul>
        </>
      )}

      {bestFor.length > 0 && (
        <div className="m-bestfor-row">
          <span className="m-bestfor-lbl">Ideal for</span>
          {bestFor.map((b) => (
            <span key={b} className="m-hairline-tag">
              {b}
            </span>
          ))}
        </div>
      )}

      {s.faq.length > 0 && (
        <>
          <div className="m-divider-line" />
          <h3 className="m-sub-cap">Questions</h3>
          <div data-testid="package-faq">
            {s.faq.map((f) => (
              <details key={f.question} style={{ padding: '10px 0', borderBottom: '1px solid rgba(26,10,15,0.08)' }}>
                <summary style={{ cursor: 'pointer', fontWeight: 600 }}>{f.question}</summary>
                <p style={{ margin: '8px 0 0', color: 'var(--m-mute, #6b5960)' }}>{f.answer}</p>
              </details>
            ))}
          </div>
        </>
      )}
    </section>
  );
};

/** Ordered real screenshots with captions and alt text. */
export const PackageScreens: React.FC<{ pkg: PackageListing }> = ({ pkg }) => {
  const [open, setOpen] = useState<number | null>(null);
  const shot = open !== null ? pkg.gallery[open] : null;
  return (
    <>
      <div className="m-shots-strip" data-testid="package-gallery">
        {pkg.gallery.map((g, idx) => (
          <button key={g.url} type="button" className="m-shot-card" onClick={() => setOpen(idx)} aria-label={`Open screenshot ${idx + 1}: ${g.caption || g.alt}`}>
            <img
              src={g.url}
              alt={g.alt}
              width={g.width}
              height={g.height}
              loading="lazy"
              decoding="async"
              style={{ width: '100%', height: 'auto', aspectRatio: `${g.width} / ${g.height}`, objectFit: 'cover', borderRadius: 16, display: 'block' }}
            />
            {g.caption && (
              <div className="m-shot-meta">
                <span>{g.caption}</span>
              </div>
            )}
          </button>
        ))}
      </div>
      {shot && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={shot.caption || 'Screenshot'}
          onClick={() => setOpen(null)}
          onKeyDown={(e) => {
            if (e.key === 'Escape') setOpen(null);
            if (e.key === 'ArrowRight') setOpen((i) => (i === null ? i : Math.min(pkg.gallery.length - 1, i + 1)));
            if (e.key === 'ArrowLeft') setOpen((i) => (i === null ? i : Math.max(0, i - 1)));
          }}
          tabIndex={-1}
          ref={(el) => el?.focus()}
          style={{ position: 'fixed', inset: 0, zIndex: 200, background: 'rgba(10,4,8,0.86)', display: 'grid', placeItems: 'center', padding: 20 }}
        >
          <figure style={{ margin: 0, maxWidth: 420, width: '100%' }} onClick={(e) => e.stopPropagation()}>
            <img src={shot.url} alt={shot.alt} style={{ width: '100%', height: 'auto', maxHeight: '80vh', objectFit: 'contain', borderRadius: 16 }} />
            {shot.caption && <figcaption style={{ color: '#fff', textAlign: 'center', marginTop: 10 }}>{shot.caption}</figcaption>}
            <button type="button" className="m-outline-pill" style={{ margin: '12px auto 0', display: 'block', background: '#fff' }} onClick={() => setOpen(null)}>
              Close
            </button>
          </figure>
        </div>
      )}
    </>
  );
};

/** Real recorded demo video with poster, plus the live demo running the package with its synthetic sample data. */
export const PackageDemo: React.FC<{ pkg: PackageListing; title: string }> = ({ pkg, title }) => {
  const [live, setLive] = useState(false);
  const v = pkg.demo_video;
  return (
    <div style={{ display: 'grid', gap: 18 }}>
      {v.url && (
        <figure style={{ margin: 0 }}>
          <video
            controls
            playsInline
            preload="none"
            poster={v.poster || undefined}
            width={v.width}
            height={v.height}
            data-testid="package-demo-video"
            style={{ width: '100%', maxWidth: 360, height: 'auto', aspectRatio: `${v.width} / ${v.height}`, borderRadius: 20, background: '#0b0710', display: 'block' }}
          >
            <source src={v.url} type="video/mp4" />
          </video>
          {v.caption && (
            <figcaption className="m-panel-lead" style={{ marginTop: 8, fontSize: 13 }}>
              {v.caption} ({Math.round(v.duration_seconds)} s{v.has_audio ? ', with sound' : ''})
            </figcaption>
          )}
        </figure>
      )}
      {pkg.live_demo && (
        <div>
          {live ? (
            <DevicePreview>
            <PackageFrame
              entry={pkg.entry}
              templateId={pkg.template_id}
              mode="preview"
              title={`${title} live demo with sample data`}
              payload={null}
              style={{ width: '100%', height: '100%', overflow: 'hidden' }}
            />
            </DevicePreview>
          ) : (
            <button type="button" className="m-outline-pill" onClick={() => setLive(true)} data-testid="package-live-demo">
              Try the live demo (sample data, nothing is saved)
            </button>
          )}
        </div>
      )}
    </div>
  );
};
