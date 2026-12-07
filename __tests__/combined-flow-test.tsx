import AsyncStorage from '@react-native-async-storage/async-storage';
import { act, fireEvent, renderRouter, screen, testRouter } from 'expo-router/testing-library';

import HomeLayout from '@/app/(home)/_layout';
import CombinedFindScreen from '@/app/(home)/combo/find';
import CombinedScreen from '@/app/(home)/combo/index';
import MySetsScreen from '@/app/(home)/index';
import FindPartScreen from '@/app/(home)/set/[setNum]/find';
import SetScreen from '@/app/(home)/set/[setNum]/index';
import { __resetForTests, loadFound, setFound } from '@/lib/found-store';

import { jsonResponse, rawSet, row } from './fixtures';

const routes = {
  '(home)/_layout': HomeLayout,
  '(home)/index': MySetsScreen,
  '(home)/set/[setNum]/index': SetScreen,
  '(home)/set/[setNum]/find': FindPartScreen,
  '(home)/combo/index': CombinedScreen,
  '(home)/combo/find': CombinedFindScreen,
};

// Van (42678-1): Red Plate 1x2 ×2, Blue Brick 2x4 ×1, Blue Plate 1x1 ×3 = 6
// Dino (31058-1): Red Plate 1x2 ×1, Blue Plate 2x2 ×2 = 3
// Together: 9 pieces, the red 1x2 plate is shared (2 + 1).
const sets: Record<string, { set: typeof rawSet; parts: ReturnType<typeof row>[] }> = {
  '42678-1': {
    set: rawSet,
    parts: [
      row('3023', 4, 2, false, { name: 'Plate 1 x 2' }),
      row('3001', 1, 1, false, { name: 'Brick 2 x 4', part_cat_id: 11 }),
      row('3024', 1, 3, false, { name: 'Plate 1 x 1' }),
    ],
  },
  '31058-1': {
    set: { ...rawSet, set_num: '31058-1', name: 'Mighty Dinosaurs', num_parts: 3 },
    parts: [row('3023', 4, 1, false, { name: 'Plate 1 x 2' }), row('3022', 1, 2, false, { name: 'Plate 2 x 2' })],
  },
};

beforeAll(() => {
  process.env.EXPO_PUBLIC_REBRICKABLE_API_KEY = 'test-key';
});

beforeEach(async () => {
  await AsyncStorage.clear();
  __resetForTests();
  globalThis.fetch = jest.fn((url: string) => {
    const hit = Object.entries(sets).find(([n]) => url.includes(`/sets/${n}/`));
    if (!hit) return Promise.resolve(jsonResponse(404, { detail: 'Not found.' }));
    const [, s] = hit;
    return Promise.resolve(
      url.includes('/parts/') ? jsonResponse(200, { count: s.parts.length, next: null, results: s.parts }) : jsonResponse(200, s.set),
    );
  }) as unknown as typeof fetch;
});

async function openCombined() {
  await renderRouter(routes, { initialUrl: '/combo?sets=42678-1,31058-1' });
  await screen.findByLabelText('0 of 9 pieces found', {}, { timeout: 4000 });
}

/** Waits until SQLite holds these counts for each set (writes happen in the background). */
async function expectSaved(expected: Record<string, Record<string, number>>) {
  let last: unknown;
  for (let i = 0; i < 50; i++) {
    last = Object.fromEntries(await Promise.all(Object.keys(expected).map(async (n) => [n, await loadFound(n)])));
    if (JSON.stringify(last) === JSON.stringify(expected)) return;
    await act(() => new Promise((r) => setTimeout(r, 20)));
  }
  expect(last).toEqual(expected);
}

const plus = (name: string) => fireEvent.press(screen.getByLabelText(`Found one ${name}`));
const minus = (name: string) => fireEvent.press(screen.getByLabelText(`One less ${name}`));

it('shows one list for both sets, with shared parts added up', async () => {
  await openCombined();
  expect(screen.getByText('42678 + 31058')).toBeTruthy();
  expect(screen.getByLabelText('Plate 1 x 2, Red, 0 of 3 found')).toBeTruthy();
  expect(screen.getByText('Needed by: 42678 ×2, 31058 ×1')).toBeTruthy();
  expect(screen.getByText('Needed by: 31058 ×2')).toBeTruthy();
});

it('each find is saved to the set that needs it: first set first, and − takes back from the last', async () => {
  await openCombined();
  for (let i = 0; i < 3; i++) await plus('Plate 1 x 2');
  expect(screen.getByLabelText('3 of 9 pieces found')).toBeTruthy();
  await expectSaved({ '42678-1': { '3023:4': 2 }, '31058-1': { '3023:4': 1 } });

  await fireEvent.press(screen.getByText('All')); // the finished line has left the Missing view
  await minus('Plate 1 x 2');
  await expectSaved({ '42678-1': { '3023:4': 2 }, '31058-1': {} });
});

it('pieces found in a set on its own count in the combined list', async () => {
  await setFound('31058-1', '3022:1', 2);
  await setFound('31058-1', '3023:4', 1);
  await renderRouter(routes, { initialUrl: '/combo?sets=42678-1,31058-1' });
  expect(await screen.findByLabelText('3 of 9 pieces found', {}, { timeout: 4000 })).toBeTruthy();

  await plus('Plate 1 x 2');
  await expectSaved({ '42678-1': { '3023:4': 1 }, '31058-1': { '3022:1': 2, '3023:4': 1 } });
});

it("each set's own checklist shows what was found in the combined list", async () => {
  await openCombined();
  await plus('Plate 2 x 2');
  await plus('Plate 2 x 2');
  await expectSaved({ '42678-1': {}, '31058-1': { '3022:1': 2 } });

  await testRouter.push('/set/31058-1');
  expect(await screen.findByLabelText('2 of 3 pieces found')).toBeTruthy();
});

it('Find it works from the combined list and Mark all found fills every set', async () => {
  await openCombined();
  await fireEvent.press(screen.getByLabelText(/^Plate 1 x 2, Red/));
  expect(screen).toHavePathname('/combo/find');
  expect(await screen.findByText('Part 3023 · need 3')).toBeTruthy();
  expect(screen.getByText('Needed by: 42678 ×2, 31058 ×1')).toBeTruthy();

  await fireEvent.press(screen.getByText('Mark all found'));
  expect(screen).toHavePathname('/combo');
  expect(await screen.findByLabelText('3 of 9 pieces found')).toBeTruthy();
  await expectSaved({ '42678-1': { '3023:4': 2 }, '31058-1': { '3023:4': 1 } });
});

describe('picking sets on My sets', () => {
  async function saveBothThenGoHome() {
    await renderRouter(routes, { initialUrl: '/' });
    for (const n of ['42678-1', '31058-1']) {
      await testRouter.push(`/set/${n}`);
      await screen.findByLabelText(/^0 of \d pieces found$/, {}, { timeout: 4000 });
      await testRouter.back();
    }
    return screen.findByText('Sort several sets together');
  }

  it('is not offered with only one saved set', async () => {
    await renderRouter(routes, { initialUrl: '/' });
    await testRouter.push('/set/42678-1');
    await screen.findByLabelText('0 of 6 pieces found', {}, { timeout: 4000 });
    await testRouter.back();
    await screen.findByText('Pet Accessories Van');
    expect(screen.queryByText('Sort several sets together')).toBeNull();
  });

  it('tick two sets and open them together', async () => {
    await fireEvent.press(await saveBothThenGoHome());
    expect(screen.getByText('Tick the sets in your pile')).toBeTruthy();
    const open = () => screen.getByText(/Pick at least 2 sets|Open \d sets together/);
    expect(open().props.children).toBe('Pick at least 2 sets');

    await fireEvent.press(screen.getByText('Pet Accessories Van'));
    expect(open().props.children).toBe('Pick at least 2 sets');
    await fireEvent.press(screen.getByText('Mighty Dinosaurs'));
    expect(screen.getAllByRole('checkbox', { checked: true })).toHaveLength(2);

    await fireEvent.press(screen.getByText('Open 2 sets together'));
    expect(screen).toHavePathname('/combo');
    expect(await screen.findByLabelText('0 of 9 pieces found', {}, { timeout: 4000 })).toBeTruthy();
  });

  it('while picking, tapping a set ticks it instead of opening it, and Cancel stops picking', async () => {
    await fireEvent.press(await saveBothThenGoHome());
    await fireEvent.press(screen.getByText('Mighty Dinosaurs'));
    expect(screen).toHavePathname('/');
    expect(screen.getAllByRole('checkbox', { checked: true })).toHaveLength(1);

    await fireEvent.press(screen.getByText('Cancel'));
    expect(screen.queryByRole('checkbox')).toBeNull();
    expect(screen.getByText('Sort several sets together')).toBeTruthy();
  });
});
