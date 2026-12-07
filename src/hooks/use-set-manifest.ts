import { useCallback, useEffect, useState } from 'react';

import { prefetchSetImages } from '@/lib/offline-images';
import { parseManifest, type SetManifest } from '@/lib/parts';
import { fetchSet, fetchSetParts, RebrickableError, type RebrickableErrorKind } from '@/lib/rebrickable';
import { loadCachedManifest, saveManifest, touchSavedSet } from '@/lib/set-store';

export type Result =
  | { status: 'ready'; manifest: SetManifest }
  /** kind picks the message to show: t(`error.${kind}`). */
  | { status: 'error'; kind: RebrickableErrorKind | 'generic'; retryable: boolean };

type State = { status: 'loading' } | Result;

/** Cached copy if we have one, otherwise fetched from Rebrickable and cached. */
export async function loadManifest(setNum: string, signal: AbortSignal): Promise<SetManifest> {
  const cached = await loadCachedManifest(setNum);
  if (cached) {
    touchSavedSet(setNum).catch(() => {});
    prefetchSetImages(cached); // refresh the picture cache in the background
    return cached;
  }
  const [set, rows] = await Promise.all([fetchSet(setNum, { signal }), fetchSetParts(setNum, { signal })]);
  const manifest = parseManifest(set, rows);
  // A failed save only costs a refetch next time, so don't fail the screen over it.
  await saveManifest(manifest).catch(() => {});
  prefetchSetImages(manifest); // so thumbnails work offline too
  return manifest;
}

/**
 * Loads a set's parts manifest: from the on-device cache if we have it,
 * otherwise from Rebrickable (then cached). setNum must be normalized ("31058-1").
 */
export function useSetManifest(setNum: string) {
  const [attempt, setAttempt] = useState(0);
  // Each result remembers which request it answers; any other request is still loading.
  const [result, setResult] = useState<{ request: string; result: Result } | null>(null);
  const request = `${setNum}#${attempt}`;

  useEffect(() => {
    const ctrl = new AbortController();
    const done = (r: Result) => setResult({ request, result: r });
    loadManifest(setNum, ctrl.signal)
      .then((manifest) => done({ status: 'ready', manifest }))
      .catch((e: unknown) => {
        if (ctrl.signal.aborted) return;
        if (e instanceof RebrickableError) {
          done({ status: 'error', kind: e.kind, retryable: e.retryable });
        } else {
          done({ status: 'error', kind: 'generic', retryable: true });
        }
      });
    return () => ctrl.abort();
  }, [setNum, request]);

  const state: State = result?.request === request ? result.result : { status: 'loading' };
  const retry = useCallback(() => setAttempt((n) => n + 1), []);
  return { state, retry };
}
