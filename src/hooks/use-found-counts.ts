import { useCallback, useEffect, useRef, useState } from 'react';

import { loadFound, onFoundChange, setFound, type FoundCounts } from '@/lib/found-store';
import type { PartLine } from '@/lib/parts';

/**
 * Found counts for one set. Taps update the screen at once and are written
 * to SQLite in the background; other screens on the same set follow along.
 */
export function useFoundCounts(setNum: string) {
  const [found, setFoundState] = useState<FoundCounts | null>(null);
  // Mirrors `found` so quick taps build on each other, not on a stale render.
  const latest = useRef<FoundCounts>({});
  // While our own write is in flight, its change event must not reload over newer taps.
  const pendingWrites = useRef(0);

  useEffect(() => {
    let live = true;
    const reload = () =>
      loadFound(setNum)
        .then((f) => {
          if (!live || pendingWrites.current > 0) return;
          latest.current = f;
          setFoundState(f);
        })
        .catch(() => live && setFoundState((s) => s ?? {}));
    reload();
    const off = onFoundChange((changed) => changed === setNum && reload());
    return () => {
      live = false;
      off();
    };
  }, [setNum]);

  const setCount = useCallback(
    (line: PartLine, count: number) => {
      const n = Math.max(0, Math.min(line.quantity, count));
      if ((latest.current[line.key] ?? 0) === n) return;
      latest.current = { ...latest.current, [line.key]: n };
      setFoundState(latest.current);
      pendingWrites.current++;
      setFound(setNum, line.key, n)
        .catch(() => {}) // the screen already shows it; a failed write only loses this tap after a restart
        .finally(() => pendingWrites.current--);
    },
    [setNum],
  );

  const add = useCallback(
    (line: PartLine, delta: number) => setCount(line, (latest.current[line.key] ?? 0) + delta),
    [setCount],
  );

  return { found, add, setCount };
}
