import { fetchSet, fetchSetParts, RebrickableError } from '@/lib/rebrickable';

import { jsonResponse, rawSet, row } from './fixtures';

const KEY = { key: 'test-key' };
let fetchMock: jest.Mock;

beforeEach(() => {
  jest.useFakeTimers();
  fetchMock = jest.fn();
  globalThis.fetch = fetchMock;
});
afterEach(() => jest.useRealTimers());

/** Runs a call while letting its retry sleeps pass instantly. */
async function settle<T>(p: Promise<T>): Promise<T> {
  const out = p.then(
    (v) => ({ ok: true as const, v }),
    (e: unknown) => ({ ok: false as const, e }),
  );
  await jest.runAllTimersAsync();
  const r = await out;
  if (r.ok) return r.v;
  throw r.e;
}

function kindOf(e: unknown) {
  return e instanceof RebrickableError ? e.kind : e;
}

describe('fetchSet', () => {
  it('sends the key and returns the set', async () => {
    fetchMock.mockResolvedValueOnce(jsonResponse(200, rawSet));
    await expect(settle(fetchSet('42678-1', KEY))).resolves.toEqual(rawSet);
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe('https://rebrickable.com/api/v3/lego/sets/42678-1/');
    expect(init.headers.Authorization).toBe('key test-key');
  });

  it('404 -> not-found, no retry', async () => {
    fetchMock.mockResolvedValue(jsonResponse(404, { detail: 'Not found.' }));
    const e = await settle(fetchSet('1-1', KEY)).catch((x) => x);
    expect(kindOf(e)).toBe('not-found');
    expect(e.retryable).toBe(false);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it.each([401, 403])('%i -> auth, no retry', async (status) => {
    fetchMock.mockResolvedValue(jsonResponse(status, { detail: 'Invalid token.' }));
    const e = await settle(fetchSet('1-1', KEY)).catch((x) => x);
    expect(kindOf(e)).toBe('auth');
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('429 waits as told, then succeeds', async () => {
    fetchMock
      .mockResolvedValueOnce(jsonResponse(429, { detail: 'Request was throttled. Expected available in 2 seconds.' }))
      .mockResolvedValueOnce(jsonResponse(200, rawSet));
    const sleeps: number[] = [];
    const real = globalThis.setTimeout;
    jest.spyOn(globalThis, 'setTimeout').mockImplementation(((fn: () => void, ms?: number) => {
      sleeps.push(ms ?? 0);
      return real(fn, ms);
    }) as typeof setTimeout);
    await expect(settle(fetchSet('42678-1', KEY))).resolves.toEqual(rawSet);
    expect(sleeps).toContain(2000);
  });

  it('429 that keeps coming -> rate-limit after 3 tries', async () => {
    fetchMock.mockResolvedValue(jsonResponse(429, 'Expected available in 1 seconds.'));
    const e = await settle(fetchSet('1-1', KEY)).catch((x) => x);
    expect(kindOf(e)).toBe('rate-limit');
    expect(e.retryable).toBe(true);
    expect(fetchMock).toHaveBeenCalledTimes(3);
  });

  it('429 with a long wait gives up at once instead of freezing the screen', async () => {
    fetchMock.mockResolvedValue(jsonResponse(429, 'Expected available in 3600 seconds.'));
    const e = await settle(fetchSet('1-1', KEY)).catch((x) => x);
    expect(kindOf(e)).toBe('rate-limit');
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('500 retries, then succeeds', async () => {
    fetchMock.mockResolvedValueOnce(jsonResponse(502, 'Bad gateway')).mockResolvedValueOnce(jsonResponse(200, rawSet));
    await expect(settle(fetchSet('42678-1', KEY))).resolves.toEqual(rawSet);
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it('500 that keeps coming -> server', async () => {
    fetchMock.mockResolvedValue(jsonResponse(503, 'down'));
    const e = await settle(fetchSet('1-1', KEY)).catch((x) => x);
    expect(kindOf(e)).toBe('server');
    expect(fetchMock).toHaveBeenCalledTimes(3);
  });

  it('offline -> network after retries', async () => {
    fetchMock.mockRejectedValue(new TypeError('Network request failed'));
    const e = await settle(fetchSet('1-1', KEY)).catch((x) => x);
    expect(kindOf(e)).toBe('network');
    expect(e.message).toMatch(/connection/);
    expect(fetchMock).toHaveBeenCalledTimes(3);
  });

  it('broken JSON -> bad-response', async () => {
    fetchMock.mockResolvedValue(jsonResponse(200, '<html>oops'));
    expect(kindOf(await settle(fetchSet('1-1', KEY)).catch((x) => x))).toBe('bad-response');
  });

  it('a cancel by the caller is passed through, not turned into an error message', async () => {
    const ctrl = new AbortController();
    fetchMock.mockImplementation(() => {
      ctrl.abort();
      return Promise.reject(new DOMException('Aborted', 'AbortError'));
    });
    const e = await settle(fetchSet('1-1', { ...KEY, signal: ctrl.signal })).catch((x) => x);
    expect(e).not.toBeInstanceOf(RebrickableError);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('no key -> no-key, without calling the network', async () => {
    const saved = process.env.EXPO_PUBLIC_REBRICKABLE_API_KEY;
    delete process.env.EXPO_PUBLIC_REBRICKABLE_API_KEY;
    try {
      await expect(fetchSet('1-1')).rejects.toMatchObject({ kind: 'no-key' });
      expect(fetchMock).not.toHaveBeenCalled();
    } finally {
      if (saved !== undefined) process.env.EXPO_PUBLIC_REBRICKABLE_API_KEY = saved;
    }
  });
});

describe('fetchSetParts', () => {
  it('follows every page and asks for minifig parts', async () => {
    fetchMock
      .mockResolvedValueOnce(jsonResponse(200, { count: 3, next: 'https://rebrickable.com/next?page=2', results: [row('a', 4, 1), row('b', 4, 1)] }))
      .mockResolvedValueOnce(jsonResponse(200, { count: 3, next: null, results: [row('c', 4, 1)] }));
    const rows = await settle(fetchSetParts('42678-1', KEY));
    expect(rows.map((r) => r.part.part_num)).toEqual(['a', 'b', 'c']);
    expect(fetchMock.mock.calls[0][0]).toContain('inc_minifig_parts=1');
    expect(fetchMock.mock.calls[1][0]).toBe('https://rebrickable.com/next?page=2');
  });

  it('a reply without results -> bad-response', async () => {
    fetchMock.mockResolvedValue(jsonResponse(200, { detail: 'huh' }));
    expect(kindOf(await settle(fetchSetParts('1-1', KEY)).catch((x) => x))).toBe('bad-response');
  });
});
