// Rebrickable API v3 client: fetch a set and its full parts list, with clear errors.
// Runs on the server only (the key must never reach the app). Plain TypeScript with
// no Deno or npm imports, so Jest and the scripts can run it too.

const BASE = 'https://rebrickable.com/api/v3/lego';
const TIMEOUT_MS = 10_000;
const MAX_RETRIES = 2;
const MAX_WAIT_MS = 5_000;

/** The fields the app reads from GET /lego/sets/{set_num}/ */
export type SetRow = {
  set_num: string;
  name: string;
  year: number;
  num_parts: number;
  set_img_url: string | null;
};

/** The fields the app reads from one row of GET /lego/sets/{set_num}/parts/ */
export type PartRow = {
  id: number;
  quantity: number;
  is_spare: boolean;
  element_id: string | null;
  part: { part_num: string; name: string; part_cat_id: number; part_img_url: string | null };
  color: { id: number; name: string; rgb: string; is_trans: boolean };
};

export type RebrickableErrorKind =
  | 'not-found' // no set with that number
  | 'auth' // key rejected
  | 'rate-limit' // still throttled after retrying
  | 'server' // Rebrickable is down, unreachable or erroring
  | 'bad-response'; // reply was not what we expected

export class RebrickableError extends Error {
  readonly kind: RebrickableErrorKind;
  readonly status?: number;

  constructor(kind: RebrickableErrorKind, status?: number, detail?: string) {
    super(`Rebrickable: ${kind}${status ? ` (${status})` : ''}${detail ? `: ${detail.slice(0, 200)}` : ''}`);
    this.name = 'RebrickableError';
    this.kind = kind;
    this.status = status;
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

type Options = { key: string; signal?: AbortSignal };

async function getJson<T>(url: string, { key, signal }: Options): Promise<T> {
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
      if (!signal?.aborted && attempt < MAX_RETRIES) {
        await sleep(800 * (attempt + 1));
        continue;
      }
      throw new RebrickableError('server', undefined, String(e));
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
      if (attempt < MAX_RETRIES && wait <= MAX_WAIT_MS) {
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
export async function fetchSet(setNum: string, opts: Options): Promise<SetRow> {
  const s = await getJson<SetRow>(`${BASE}/sets/${encodeURIComponent(setNum)}/`, opts);
  if (typeof s?.set_num !== 'string') throw new RebrickableError('bad-response');
  // Copy only what the app reads, so the saved row and the reply stay small.
  return { set_num: s.set_num, name: s.name, year: s.year, num_parts: s.num_parts, set_img_url: s.set_img_url };
}

/**
 * Every part row of a set, following pagination. Minifig parts are included
 * because their pieces come in the same bags.
 */
export async function fetchSetParts(setNum: string, opts: Options): Promise<PartRow[]> {
  const rows: PartRow[] = [];
  let url: string | null = `${BASE}/sets/${encodeURIComponent(setNum)}/parts/?page_size=1000&inc_minifig_parts=1`;
  while (url) {
    const page: Page<PartRow> = await getJson<Page<PartRow>>(url, opts);
    if (!Array.isArray(page?.results)) throw new RebrickableError('bad-response');
    for (const { id, quantity, is_spare, element_id, part: p, color: c } of page.results) {
      rows.push({
        id,
        quantity,
        is_spare,
        element_id,
        part: { part_num: p.part_num, name: p.name, part_cat_id: p.part_cat_id, part_img_url: p.part_img_url },
        color: { id: c.id, name: c.name, rgb: c.rgb, is_trans: c.is_trans },
      });
    }
    url = page.next;
  }
  return rows;
}
