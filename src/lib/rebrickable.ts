// Rebrickable API v3 client: fetch a set and its full parts list, with clear errors.
// No React Native imports, so scripts can run it under plain Node.
import type { RawPartRow, RawSet } from './parts';

const BASE = 'https://rebrickable.com/api/v3/lego';
const TIMEOUT_MS = 15_000;
const MAX_RETRIES = 2;

export type RebrickableErrorKind =
  | 'no-key' // the app was built without EXPO_PUBLIC_REBRICKABLE_API_KEY
  | 'not-found' // no set with that number
  | 'auth' // key rejected
  | 'rate-limit' // still throttled after retrying
  | 'server' // Rebrickable is down or erroring
  | 'network' // offline or timed out
  | 'bad-response'; // reply was not what we expected

const MESSAGES: Record<RebrickableErrorKind, string> = {
  'no-key': 'The app has no Rebrickable key. Add it to .env and restart.',
  'not-found': "We couldn't find that set. Check the number on the box.",
  auth: 'Rebrickable refused our key. It may have been reset.',
  'rate-limit': 'Rebrickable is busy. Wait a few seconds and try again.',
  server: 'Rebrickable is having problems. Try again in a minute.',
  network: "Can't reach Rebrickable. Check your connection and try again.",
  'bad-response': 'Rebrickable sent something unexpected. Try again.',
};

export class RebrickableError extends Error {
  readonly kind: RebrickableErrorKind;
  readonly status?: number;
  /** Worth offering a "Try again" button. */
  readonly retryable: boolean;

  constructor(kind: RebrickableErrorKind, status?: number, detail?: string) {
    super(MESSAGES[kind]);
    this.name = 'RebrickableError';
    this.kind = kind;
    this.status = status;
    this.retryable = kind === 'rate-limit' || kind === 'server' || kind === 'network' || kind === 'bad-response';
    if (detail) this.cause = detail;
  }
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** Rebrickable's 429 body says "Request was throttled. Expected available in N seconds." */
function throttleWaitMs(res: Response, body: string): number {
  const header = Number(res.headers.get('Retry-After'));
  if (header > 0) return header * 1000;
  const m = /available in (\d+(?:\.\d+)?) second/.exec(body);
  return m ? Math.ceil(Number(m[1]) * 1000) : 1500;
}

type Options = { key?: string; signal?: AbortSignal };

function resolveKey(key?: string): string {
  // Must be written out in full so Expo inlines it at build time.
  const k = key ?? process.env.EXPO_PUBLIC_REBRICKABLE_API_KEY;
  if (!k) throw new RebrickableError('no-key');
  return k;
}

async function getJson<T>(url: string, key: string, signal?: AbortSignal): Promise<T> {
  for (let attempt = 0; ; attempt++) {
    const timeout = AbortSignal.timeout(TIMEOUT_MS);
    const combined = signal ? AbortSignal.any([signal, timeout]) : timeout;

    let res: Response;
    try {
      res = await fetch(url, {
        headers: { Authorization: `key ${key}`, Accept: 'application/json' },
        signal: combined,
      });
    } catch (e) {
      if (signal?.aborted) throw e; // the caller cancelled: not an error to show
      if (attempt < MAX_RETRIES) {
        await sleep(800 * (attempt + 1));
        continue;
      }
      throw new RebrickableError('network', undefined, String(e));
    }

    if (res.ok) {
      try {
        return (await res.json()) as T;
      } catch (e) {
        throw new RebrickableError('bad-response', res.status, String(e));
      }
    }

    const body = await res.text().catch(() => '');
    if (res.status === 404) throw new RebrickableError('not-found', 404);
    if (res.status === 401 || res.status === 403) throw new RebrickableError('auth', res.status, body);
    if (res.status === 429) {
      const wait = throttleWaitMs(res, body);
      if (attempt < MAX_RETRIES && wait <= 10_000) {
        await sleep(wait);
        continue;
      }
      throw new RebrickableError('rate-limit', 429, body);
    }
    if (res.status >= 500 && attempt < MAX_RETRIES) {
      await sleep(1000 * (attempt + 1));
      continue;
    }
    throw new RebrickableError(res.status >= 500 ? 'server' : 'bad-response', res.status, body);
  }
}

type Page<T> = { count: number; next: string | null; results: T[] };

/** setNum must already be normalized ("31058-1"). */
export async function fetchSet(setNum: string, opts: Options = {}): Promise<RawSet> {
  const key = resolveKey(opts.key);
  return getJson<RawSet>(`${BASE}/sets/${encodeURIComponent(setNum)}/`, key, opts.signal);
}

/**
 * Every part row of a set, following pagination. Minifig parts are included
 * because their pieces come in the same bags.
 */
export async function fetchSetParts(setNum: string, opts: Options = {}): Promise<RawPartRow[]> {
  const key = resolveKey(opts.key);
  const rows: RawPartRow[] = [];
  let url: string | null =
    `${BASE}/sets/${encodeURIComponent(setNum)}/parts/?page_size=1000&inc_minifig_parts=1`;
  while (url) {
    const page: Page<RawPartRow> = await getJson<Page<RawPartRow>>(url, key, opts.signal);
    if (!Array.isArray(page?.results)) throw new RebrickableError('bad-response');
    rows.push(...page.results);
    url = page.next;
  }
  return rows;
}
