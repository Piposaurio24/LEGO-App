import { useCallback, useEffect, useMemo, useRef, useState } from 'react';

import { combineManifests, combinedFound, lineFound, planFound, type CombinedLine, type CombinedManifest, type FoundBySet } from '@/lib/combined';
import { loadFound, onFoundChange, setFound } from '@/lib/found-store';
import type { PartLine } from '@/lib/parts';
import { RebrickableError, type RebrickableErrorKind } from '@/lib/rebrickable';

import { loadManifest } from './use-set-manifest';

type Result =
  | { status: 'ready'; manifest: CombinedManifest }
  | { status: 'error'; kind: RebrickableErrorKind | 'generic'; retryable: boolean };

/**
 * Loads several sets (cached, or fetched once) and merges them into one list.
 * setNums must be normalized. If any set fails, the whole list shows the error.
 */
export function useCombinedManifest(setNums: string[]) {
  const [attempt, setAttempt] = useState(0);
  const [result, setResult] = useState<{ request: string; result: Result } | null>(null);
  const key = setNums.join(',');
  const request = `${key}#${attempt}`;

  useEffect(() => {
    const ctrl = new AbortController();
    const done = (r: Result) => setResult({ request, result: r });
    const nums = key ? key.split(',') : [];
    if (nums.length === 0) {
      done({ status: 'error', kind: 'not-found', retryable: false });
      return;
    }
    Promise.all(nums.map((n) => loadManifest(n, ctrl.signal)))
      .then((ms) => done({ status: 'ready', manifest: combineManifests(ms) }))
      .catch((e: unknown) => {
        if (ctrl.signal.aborted) return;
        if (e instanceof RebrickableError) done({ status: 'error', kind: e.kind, retryable: e.retryable });
        else done({ status: 'error', kind: 'generic', retryable: true });
      });
    return () => ctrl.abort();
  }, [key, request]);

  const state = result?.request === request ? result.result : ({ status: 'loading' } as const);
  const retry = useCallback(() => setAttempt((n) => n + 1), []);
  return { state, retry };
}

/**
 * Found counts for a merged list. The screen updates at once; each tap is
 * written to the set it belongs to (see planFound), and other screens follow.
 */
export function useCombinedFound(m: CombinedManifest | null) {
  const [bySet, setBySet] = useState<FoundBySet | null>(null);
  const latest = useRef<FoundBySet>({});
  const pendingWrites = useRef(0);
  const key = m?.setNums.join(',') ?? '';

  useEffect(() => {
    if (!key) return;
    const nums = key.split(',');
    let live = true;
    const reload = () =>
      Promise.all(nums.map((n) => loadFound(n)))
        .then((all) => {
          if (!live || pendingWrites.current > 0) return;
          latest.current = Object.fromEntries(nums.map((n, i) => [n, all[i]]));
          setBySet(latest.current);
        })
        .catch(() => live && setBySet((s) => s ?? {}));
    reload();
    const off = onFoundChange((changed) => nums.includes(changed) && reload());
    return () => {
      live = false;
      off();
    };
  }, [key]);

  const lines = useMemo(() => new Map(m?.parts.map((l) => [l.key, l]) ?? []), [m]);

  const setCount = useCallback(
    (line: PartLine, count: number) => {
      const c: CombinedLine | undefined = lines.get(line.key);
      if (!c) return;
      const writes = planFound(c, latest.current, count);
      if (writes.length === 0) return;
      const next = { ...latest.current };
      for (const w of writes) next[w.setNum] = { ...next[w.setNum], [c.key]: w.count };
      latest.current = next;
      setBySet(next);
      for (const w of writes) {
        pendingWrites.current++;
        setFound(w.setNum, c.key, w.count)
          .catch(() => {}) // the screen already shows it; a failed write only loses this tap after a restart
          .finally(() => pendingWrites.current--);
      }
    },
    [lines],
  );

  const add = useCallback(
    (line: PartLine, delta: number) => {
      const c = lines.get(line.key);
      if (c) setCount(c, lineFound(c, latest.current) + delta);
    },
    [lines, setCount],
  );

  const found = useMemo(() => (m && bySet ? combinedFound(m, bySet) : null), [m, bySet]);
  return { found, add, setCount };
}
