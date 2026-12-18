import { useEffect, useRef } from 'react';
import { stage, type Stage } from './funnel';

export function useStage(event: Stage, active: boolean, key?: string) {
  const last = useRef<string | null>(null);
  useEffect(() => {
    const id = event + ':' + key;
    if (active && last.current !== id) stage(event);
    last.current = active ? id : null;
  }, [active, event, key]);
}
