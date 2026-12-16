import { useEffect, useState } from 'react';
import { Builder } from './Builder';
import { Experience } from './Experience';
import type { Payload } from './journey';
import { connectToHost, currentMode, isHosted, loadDemoPayload } from './sdk';

type Boot = { kind: 'loading' } | { kind: 'builder'; draft: Payload | null; hosted: boolean } | { kind: 'experience'; payload: Payload; sample: boolean };

export function App() {
  const mode = currentMode();
  const [boot, setBoot] = useState<Boot>({ kind: 'loading' });

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const hosted = isHosted();
      const init = hosted ? await connectToHost(mode === 'builder' ? 4000 : 3000) : null;
      if (cancelled) return;
      if (mode === 'builder') {
        setBoot({ kind: 'builder', draft: init?.payload ?? null, hosted: hosted && init !== null });
        return;
      }
      // Recipient and preview modes use the host payload; the live demo (no payload) uses synthetic sample data.
      if (init?.payload) {
        setBoot({ kind: 'experience', payload: init.payload, sample: false });
        return;
      }
      const demo = await loadDemoPayload();
      if (!cancelled) setBoot({ kind: 'experience', payload: demo, sample: true });
    })();
    return () => {
      cancelled = true;
    };
  }, [mode]);

  if (boot.kind === 'builder') return <Builder hostedDraft={boot.draft} hosted={boot.hosted} />;
  if (boot.kind === 'experience') return <Experience payload={boot.payload} sample={boot.sample} />;
  return (
    <div className="boot" role="status">
      <div className="boot-candle" aria-hidden="true">
        <span />
      </div>
      <p>Lighting the candles…</p>
    </div>
  );
}
