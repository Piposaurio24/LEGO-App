// Everything the app asks our Supabase project: a set with its parts, and which set a barcode is.
// The set-manifest function talks to Rebrickable, so the app never holds the Rebrickable key.
import type { RawPartRow, RawSet } from './parts';

/** Longer than the function's own limit (handler.ts), so its answer has time to arrive. */
const TIMEOUT_MS = 30_000;
const MAX_RETRIES = 2;

export type SetApiErrorKind =
  | 'not-configured' // the app was built without the EXPO_PUBLIC_SUPABASE_ values
  | 'not-found' // no set with that number
  | 'auth' // a key was rejected: ours for Supabase, or the server's for Rebrickable
  | 'rate-limit' // Rebrickable is still throttling us
  | 'server' // the function or Rebrickable is failing
  | 'network' // offline or timed out
  | 'bad-response'; // reply was not what we expected

const RETRYABLE: SetApiErrorKind[] = ['rate-limit', 'server', 'network', 'bad-response'];
/** Kinds the function may name in its { error } body. */
const FROM_SERVER: SetApiErrorKind[] = ['not-found', 'auth', 'rate-limit', 'server', 'bad-response'];

/** The screens show t(`error.${kind}`); the message here is for logs. */
export class SetApiError extends Error {
  readonly kind: SetApiErrorKind;
  readonly status?: number;
  /** Worth offering a "Try again" button. */
  readonly retryable: boolean;

  constructor(kind: SetApiErrorKind, status?: number) {
    super(`Server: ${kind}${status ? ` (${status})` : ''}`);
    this.name = 'SetApiError';
    this.kind = kind;
    this.status = status;
    this.retryable = RETRYABLE.includes(kind);
  }
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

async function post(path: string, payload: object, signal?: AbortSignal): Promise<{ res: Response; body: any }> {
  // Must be written out in full so Expo inlines them at build time.
  const url = process.env.EXPO_PUBLIC_SUPABASE_URL;
  const key = process.env.EXPO_PUBLIC_SUPABASE_KEY;
  if (!url || !key) throw new SetApiError('not-configured');

  let res: Response;
  for (let attempt = 0; ; attempt++) {
    const timeout = AbortSignal.timeout(TIMEOUT_MS);
    try {
      res = await fetch(`${url.replace(/\/+$/, '')}/${path}`, {
        method: 'POST',
        headers: { apikey: key, 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
        signal: signal ? AbortSignal.any([signal, timeout]) : timeout,
      });
      break;
    } catch (e) {
      if (signal?.aborted) throw e; // the caller cancelled: not an error to show
      // Only a dropped connection is retried here; the function does its own retries with Rebrickable.
      if (timeout.aborted || attempt >= MAX_RETRIES) throw new SetApiError('network');
      await sleep(800 * (attempt + 1));
    }
  }

  const body = await res.json().catch((e: unknown) => {
    if (signal?.aborted) throw e;
    return null;
  });
  return { res, body };
}

/** setNum must already be normalized ("31058-1"). */
export async function fetchSetWithParts(
  setNum: string,
  signal?: AbortSignal,
): Promise<{ set: RawSet; parts: RawPartRow[] }> {
  const { res, body } = await post('functions/v1/set-manifest', { setNum }, signal);
  if (res.ok) {
    if (!body?.set || !Array.isArray(body.parts)) throw new SetApiError('bad-response', res.status);
    return body;
  }
  // Trust the body, not the status: Supabase itself answers 404 when the function isn't deployed.
  const kind = FROM_SERVER.find((k) => k === body?.error);
  throw new SetApiError(kind ?? (res.status === 401 ? 'auth' : 'server'), res.status);
}

/**
 * The sets that carry this barcode: usually one, none if we don't know it, several for
 * surprise bags. The barcode must already be normalized (lib/barcodes.ts).
 */
export async function fetchSetsForBarcode(barcode: string, signal?: AbortSignal): Promise<string[]> {
  const { res, body } = await post('rest/v1/rpc/sets_for_barcode', { code: barcode }, signal);
  if (!res.ok) throw new SetApiError(res.status === 401 ? 'auth' : 'server', res.status);
  if (!Array.isArray(body)) throw new SetApiError('bad-response', res.status);
  return body;
}
