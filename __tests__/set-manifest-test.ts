/** @jest-environment node */
// The server function, and the app's client talking to it.
import { fetchSetWithParts, SetApiError } from '@/lib/set-api';

import { handle, type Deps, type SavedRow } from '../supabase/functions/set-manifest/handler.ts';
import { jsonResponse, rawSet, row } from './fixtures';

const PUBLISHABLE = 'sb_publishable_test';
const parts = [row('3023', 4, 2), row('3001', 1, 1)];
const daysAgo = (n: number) => new Date(Date.now() - n * 86_400_000).toISOString();

let rebrickable: jest.Mock;
let table: Map<string, SavedRow>;
let deps: Deps;

beforeEach(() => {
  jest.spyOn(console, 'error').mockImplementation(() => {});
  table = new Map();
  deps = {
    rebrickableKey: 'secret-key',
    publishableKeys: [PUBLISHABLE],
    load: async (n) => table.get(n) ?? null,
    save: async (n, payload) => void table.set(n, { payload, fetchedAt: new Date().toISOString() }),
  };
  rebrickable = jest.fn(async (url: string) => {
    if (url.endsWith('/sets/42678-1/')) return jsonResponse(200, rawSet);
    if (url.includes('/sets/42678-1/parts/')) return jsonResponse(200, { count: 2, next: null, results: parts });
    return jsonResponse(404, { detail: 'Not found.' });
  });
  globalThis.fetch = rebrickable;
});
afterEach(() => jest.restoreAllMocks());

const ask = (setNum: unknown, apikey = PUBLISHABLE) =>
  handle(
    new Request('https://project.example/functions/v1/set-manifest', {
      method: 'POST',
      headers: { apikey },
      body: JSON.stringify({ setNum }),
    }),
    deps,
  );

describe('the function', () => {
  it('fetches a set once, then answers everyone from the table', async () => {
    const first = await ask('42678-1');
    expect(first.status).toBe(200);
    expect(await first.json()).toEqual({ set: rawSet, parts });
    expect(rebrickable).toHaveBeenCalledTimes(2);

    expect(await (await ask('42678-1')).json()).toEqual({ set: rawSet, parts });
    expect(rebrickable).toHaveBeenCalledTimes(2);
  });

  it('refuses callers without the publishable key', async () => {
    expect((await ask('42678-1', 'nope')).status).toBe(401);
    expect((await ask('42678-1', '')).status).toBe(401);
    expect(rebrickable).not.toHaveBeenCalled();
  });

  it.each(['42678', '../users-1', '42678-1/parts', '', 42678, null])('rejects %p as a set number', async (bad) => {
    expect((await ask(bad)).status).toBe(400);
    expect(rebrickable).not.toHaveBeenCalled();
  });

  it('an unknown set is a 404 and is not saved', async () => {
    const res = await ask('99999-1');
    expect(res.status).toBe(404);
    expect(await res.json()).toEqual({ error: 'not-found' });
    expect(table.size).toBe(0);
  });

  it('refreshes a list after 30 days', async () => {
    table.set('42678-1', { payload: { set: { ...rawSet, name: 'Old' }, parts }, fetchedAt: daysAgo(31) });
    expect((await (await ask('42678-1')).json()).set.name).toBe(rawSet.name);
    expect(table.get('42678-1')?.payload.set.name).toBe(rawSet.name);
  });

  it('gives the old list if refreshing fails', async () => {
    table.set('42678-1', { payload: { set: { ...rawSet, name: 'Old' }, parts }, fetchedAt: daysAgo(31) });
    rebrickable.mockImplementation(async () => jsonResponse(403, 'Invalid token.'));
    const res = await ask('42678-1');
    expect(res.status).toBe(200);
    expect((await res.json()).set.name).toBe('Old');
  });

  it('still answers when the table is unreachable', async () => {
    deps.load = () => Promise.reject(new Error('db down'));
    deps.save = () => Promise.reject(new Error('db down'));
    expect((await ask('42678-1')).status).toBe(200);
  });

  it('a missing or refused Rebrickable key gives a clear error without showing the key', async () => {
    rebrickable.mockImplementation(async () => jsonResponse(401, 'Invalid token secret-key'));
    for (const rebrickableKey of ['secret-key', undefined]) {
      deps.rebrickableKey = rebrickableKey;
      const res = await ask('42678-1');
      expect(res.status).toBe(502);
      expect(await res.text()).toBe('{"error":"auth"}');
    }
  });
});

describe('the app calling it', () => {
  /** Connects the app's fetch to the function; anything else goes to the fake Rebrickable. */
  const connect = () => {
    globalThis.fetch = (async (url: string, init?: RequestInit) => {
      if (!String(url).startsWith('https://project.example/')) return rebrickable(url, init);
      return handle(new Request(url, init), deps);
    }) as typeof fetch;
  };
  const kindOf = (e: unknown) => (e instanceof SetApiError ? e.kind : e);
  const failure = (n = '42678-1', signal?: AbortSignal) => fetchSetWithParts(n, signal).catch((e: unknown) => e);

  it('gets the set and its parts', async () => {
    connect();
    await expect(fetchSetWithParts('42678-1')).resolves.toEqual({ set: rawSet, parts });
  });

  it('an unknown set -> not-found, no retry button', async () => {
    connect();
    const e = await failure('99999-1');
    expect(kindOf(e)).toBe('not-found');
    expect((e as SetApiError).retryable).toBe(false);
  });

  it('Rebrickable throttling for long -> rate-limit, can retry', async () => {
    connect();
    rebrickable.mockImplementation(async () => jsonResponse(429, 'Expected available in 3600 seconds.'));
    const e = await failure();
    expect(kindOf(e)).toBe('rate-limit');
    expect((e as SetApiError).retryable).toBe(true);
  });

  it("Supabase's own 404 (function not deployed) is not taken for an unknown set", async () => {
    globalThis.fetch = jest.fn(async () => jsonResponse(404, { code: 'NOT_FOUND', message: 'Requested function was not found' }));
    expect(kindOf(await failure())).toBe('server');
  });

  it('a wrong publishable key -> auth', async () => {
    deps.publishableKeys = ['another'];
    connect();
    expect(kindOf(await failure())).toBe('auth');
  });

  it('a reply that is not a parts list -> bad-response', async () => {
    globalThis.fetch = jest.fn(async () => jsonResponse(200, '<html>'));
    expect(kindOf(await failure())).toBe('bad-response');
  });

  it('offline -> network after 3 tries', async () => {
    const offline = jest.fn(() => Promise.reject(new TypeError('Network request failed')));
    globalThis.fetch = offline;
    expect(kindOf(await failure())).toBe('network');
    expect(offline).toHaveBeenCalledTimes(3);
  });

  it('a cancel by the caller is passed through', async () => {
    const ctrl = new AbortController();
    globalThis.fetch = jest.fn(() => {
      ctrl.abort();
      return Promise.reject(new DOMException('Aborted', 'AbortError'));
    });
    expect(await failure('42678-1', ctrl.signal)).not.toBeInstanceOf(SetApiError);
  });

  it('no Supabase values -> not-configured, without calling the network', async () => {
    const saved = process.env.EXPO_PUBLIC_SUPABASE_KEY;
    delete process.env.EXPO_PUBLIC_SUPABASE_KEY;
    try {
      expect(kindOf(await failure())).toBe('not-configured');
      expect(rebrickable).not.toHaveBeenCalled();
    } finally {
      process.env.EXPO_PUBLIC_SUPABASE_KEY = saved;
    }
  });
});
