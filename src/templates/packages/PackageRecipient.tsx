import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { PackageFrame } from './PackageFrame';

interface RuntimeInfo {
  available: boolean;
  template_id: string;
  entry?: string;
}
type State =
  | { status: 'loading' }
  | { status: 'missing' }
  | { status: 'unavailable' }
  | { status: 'ready'; runtime: RuntimeInfo & { entry: string }; payload: Record<string, unknown>; to: string };

/**
 * Recipient view for a card made with an imported template package. The host fetches the published card,
 * pins the exact package version it was created with, and hands the stored payload to the sandboxed runtime.
 */
export const PackageRecipient: React.FC<{ cardId: string; templateKey: string }> = ({ cardId, templateKey }) => {
  const [state, setState] = useState<State>({ status: 'loading' });

  useEffect(() => {
    let cancelled = false;
    fetch(`/api/card.php?id=${encodeURIComponent(cardId)}`, { cache: 'no-store' })
      .then(async (res) => {
        if (!res.ok) return setState({ status: 'missing' });
        const raw = (await res.json()) as Record<string, unknown>;
        const runtime = raw.pkg_runtime as RuntimeInfo | undefined;
        const payload = raw.d;
        if (cancelled) return;
        if (raw.k !== templateKey || !runtime || !payload || typeof payload !== 'object') return setState({ status: 'missing' });
        if (!runtime.available || typeof runtime.entry !== 'string') return setState({ status: 'unavailable' });
        setState({ status: 'ready', runtime: { ...runtime, entry: runtime.entry }, payload: payload as Record<string, unknown>, to: String(raw.t ?? '') });
      })
      .catch(() => !cancelled && setState({ status: 'missing' }));
    return () => {
      cancelled = true;
    };
  }, [cardId, templateKey]);

  useEffect(() => {
    const robots = document.querySelector('meta[name="robots"]');
    const prev = robots?.getAttribute('content') || 'index, follow';
    robots?.setAttribute('content', 'noindex, nofollow');
    return () => {
      robots?.setAttribute('content', prev);
    };
  }, []);

  if (state.status === 'ready') {
    return (
      <PackageFrame
        entry={state.runtime.entry}
        templateId={state.runtime.template_id}
        mode="recipient"
        title={state.to ? `A surprise for ${state.to}` : 'Your SmoochPage surprise'}
        payload={state.payload}
        style={{ position: 'fixed', inset: 0, width: '100%', height: '100dvh' }}
      />
    );
  }
  return (
    <main style={{ minHeight: '100dvh', display: 'grid', placeItems: 'center', padding: 24, textAlign: 'center', fontFamily: 'system-ui, sans-serif' }}>
      {state.status === 'loading' ? (
        <div role="status"><div className="skeleton-block" style={{ width: "min(80vw,360px)", height: "42dvh", borderRadius: 24 }}/>Opening your surprise…</div>
      ) : (
        <div>
          <h1 style={{ fontSize: 22 }}>{state.status === 'unavailable' ? 'This surprise is resting for a moment' : 'We could not find this surprise'}</h1>
          <p style={{ color: '#6b5960' }}>
            {state.status === 'unavailable' ? 'Please try again a little later.' : 'Check that you opened the full link you were sent.'}
          </p>
          <Link to="/">Go to SmoochPage</Link>
        </div>
      )}
    </main>
  );
};
