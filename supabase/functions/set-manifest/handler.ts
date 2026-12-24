// What the set-manifest function does, apart from the Supabase plumbing in index.ts.
// POST { setNum: "42678-1" } -> 200 { set, parts }, or an error status with { error: kind }.
import { fetchSet, fetchSetParts, RebrickableError, type PartRow, type RebrickableErrorKind, type SetRow } from './rebrickable.ts';

export type Payload = { set: SetRow; parts: PartRow[] };
export type SavedRow = { payload: Payload; fetchedAt: string };

export type Deps = {
  rebrickableKey: string | undefined;
  /** The project's publishable keys: the caller must send one of them. */
  publishableKeys: string[];
  load: (setNum: string) => Promise<SavedRow | null>;
  save: (setNum: string, payload: Payload) => Promise<void>;
};

/** Parts lists get small corrections now and then, so ask again after this long. */
const REFRESH_AFTER_MS = 30 * 24 * 60 * 60 * 1000;
/** For the whole Rebrickable visit; must stay below the app's own timeout (src/lib/set-api.ts). */
const TOTAL_TIMEOUT_MS = 20_000;

const SET_NUM = /^[0-9A-Za-z]{3,10}-\d{1,2}$/;

const STATUS: Record<RebrickableErrorKind, number> = {
  'not-found': 404,
  'rate-limit': 429,
  auth: 502, // our Rebrickable key, not the caller's
  server: 502,
  'bad-response': 502,
};

const fail = (status: number, error: string) => Response.json({ error }, { status });

export async function handle(req: Request, deps: Deps): Promise<Response> {
  if (req.method !== 'POST') return fail(405, 'bad-request');
  if (!deps.publishableKeys.includes(req.headers.get('apikey') ?? '')) return fail(401, 'auth');

  const body = (await req.json().catch(() => null)) as { setNum?: unknown } | null;
  const setNum = body?.setNum;
  if (typeof setNum !== 'string' || !SET_NUM.test(setNum)) return fail(400, 'bad-request');

  // The saved copy is a shortcut: if the database fails, Rebrickable can still answer.
  const saved = await deps.load(setNum).catch((e: unknown) => {
    console.error('load failed', e);
    return null;
  });
  if (saved && Date.now() - Date.parse(saved.fetchedAt) < REFRESH_AFTER_MS) return Response.json(saved.payload);

  try {
    if (!deps.rebrickableKey) {
      console.error('The REBRICKABLE_KEY secret is not set');
      throw new RebrickableError('auth');
    }
    const opts = { key: deps.rebrickableKey, signal: AbortSignal.timeout(TOTAL_TIMEOUT_MS) };
    // One after the other: Rebrickable allows about one request per second.
    const set = await fetchSet(setNum, opts);
    const payload: Payload = { set, parts: await fetchSetParts(setNum, opts) };
    await deps.save(setNum, payload).catch((e: unknown) => console.error('save failed', e));
    return Response.json(payload);
  } catch (e) {
    console.error(setNum, e);
    if (saved) return Response.json(saved.payload); // an old list beats no list
    const kind = e instanceof RebrickableError ? e.kind : 'server';
    return fail(STATUS[kind], kind);
  }
}
