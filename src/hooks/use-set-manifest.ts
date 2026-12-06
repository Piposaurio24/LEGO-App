import { useCallback, useEffect, useState } from 'react';

import { parseManifest, type SetManifest } from '@/lib/parts';
import { fetchSet, fetchSetParts, RebrickableError } from '@/lib/rebrickable';

type Result =
  | { status: 'ready'; manifest: SetManifest }
  | { status: 'error'; message: string; retryable: boolean };

type State = { status: 'loading' } | Result;

/** Loads a set's parts manifest from Rebrickable. setNum must be normalized ("31058-1"). */
export function useSetManifest(setNum: string) {
  const [attempt, setAttempt] = useState(0);
  // Each result remembers which request it answers; any other request is still loading.
  const [result, setResult] = useState<{ request: string; result: Result } | null>(null);
  const request = `${setNum}#${attempt}`;

  useEffect(() => {
    const ctrl = new AbortController();
    const done = (r: Result) => setResult({ request, result: r });
    Promise.all([fetchSet(setNum, { signal: ctrl.signal }), fetchSetParts(setNum, { signal: ctrl.signal })])
      .then(([set, rows]) => done({ status: 'ready', manifest: parseManifest(set, rows) }))
      .catch((e: unknown) => {
        if (ctrl.signal.aborted) return;
        if (e instanceof RebrickableError) {
          done({ status: 'error', message: e.message, retryable: e.retryable });
        } else {
          done({ status: 'error', message: 'Something went wrong loading this set.', retryable: true });
        }
      });
    return () => ctrl.abort();
  }, [setNum, request]);

  const state: State = result?.request === request ? result.result : { status: 'loading' };
  const retry = useCallback(() => setAttempt((n) => n + 1), []);
  return { state, retry };
}
