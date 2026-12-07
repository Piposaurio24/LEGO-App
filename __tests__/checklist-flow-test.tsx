import AsyncStorage from '@react-native-async-storage/async-storage';
import { act, fireEvent, renderRouter, screen, testRouter } from 'expo-router/testing-library';

import HomeLayout from '@/app/(home)/_layout';
import MySetsScreen from '@/app/(home)/index';
import FindPartScreen from '@/app/(home)/set/[setNum]/find';
import SetScreen from '@/app/(home)/set/[setNum]/index';
import { __resetForTests, loadFound } from '@/lib/found-store';

import { jsonResponse, rawSet, row } from './fixtures';

const routes = {
  '(home)/_layout': HomeLayout,
  '(home)/index': MySetsScreen,
  '(home)/set/[setNum]/index': SetScreen,
  '(home)/set/[setNum]/find': FindPartScreen,
};

// Red: 2 plates. Blue: 1 brick, 3 plates. 6 pieces in all.
const parts = [
  row('3023', 4, 2, false, { part_cat_id: 14, name: 'Plate 1 x 2' }),
  row('3001', 1, 1, false, { part_cat_id: 11, name: 'Brick 2 x 4' }),
  row('3024', 1, 3, false, { part_cat_id: 14, name: 'Plate 1 x 1' }),
];

beforeAll(() => {
  process.env.EXPO_PUBLIC_REBRICKABLE_API_KEY = 'test-key';
});

beforeEach(async () => {
  await AsyncStorage.clear();
  __resetForTests();
  globalThis.fetch = jest.fn((url: string) =>
    Promise.resolve(
      url.includes('/parts/')
        ? jsonResponse(200, { count: 3, next: null, results: parts })
        : jsonResponse(200, rawSet),
    ),
  ) as unknown as typeof fetch;
});

async function openChecklist() {
  await renderRouter(routes, { initialUrl: '/set/42678-1' });
  await screen.findByLabelText('0 of 6 pieces found', {}, { timeout: 4000 });
}

/** Waits until SQLite holds these counts (writes happen in the background). */
async function expectSaved(expected: Record<string, number>) {
  let last: unknown;
  for (let i = 0; i < 50; i++) {
    last = await loadFound('42678-1');
    if (JSON.stringify(last) === JSON.stringify(expected)) return;
    await act(() => new Promise((r) => setTimeout(r, 20)));
  }
  expect(last).toEqual(expected);
}

const row1x2 = () => screen.getByLabelText(/^Plate 1 x 2, Red/);

it('+ counts a piece, updates the progress, and − takes it back', async () => {
  await openChecklist();
  await fireEvent.press(screen.getByLabelText('Found one Plate 1 x 2'));
  expect(row1x2().props.accessibilityLabel).toBe('Plate 1 x 2, Red, 1 of 2 found');
  expect(screen.getByLabelText('1 of 6 pieces found')).toBeTruthy();

  await fireEvent.press(screen.getByLabelText('One less Plate 1 x 2'));
  expect(screen.getByLabelText('0 of 6 pieces found')).toBeTruthy();
});

it('a finished line leaves the Missing view and is still under All', async () => {
  await openChecklist();
  await fireEvent.press(screen.getByLabelText('Found one Brick 2 x 4'));
  expect(screen.queryByLabelText(/^Brick 2 x 4/)).toBeNull();

  await fireEvent.press(screen.getByText('All'));
  expect(screen.getByLabelText('Brick 2 x 4, Blue, 1 of 1 found')).toBeTruthy();
  // and + is disabled once the line is complete
  expect(screen.getByLabelText('Found one Brick 2 x 4').props.accessibilityState).toMatchObject({ disabled: true });
});

it('counts are saved to SQLite', async () => {
  await openChecklist();
  await fireEvent.press(screen.getByLabelText('Found one Plate 1 x 1'));
  await fireEvent.press(screen.getByLabelText('Found one Plate 1 x 1'));
  await expectSaved({ '3024:1': 2 });
});

it('colour chips filter the list', async () => {
  await openChecklist();
  await fireEvent.press(screen.getByText('Red 2'));
  expect(screen.getByLabelText(/^Plate 1 x 2, Red/)).toBeTruthy();
  expect(screen.queryByLabelText(/^Plate 1 x 1, Blue/)).toBeNull();

  await fireEvent.press(screen.getByText('All colours'));
  expect(screen.getByLabelText(/^Plate 1 x 1, Blue/)).toBeTruthy();
});

it('sorts by colour or by part type', async () => {
  await openChecklist();
  // By colour: one "Blue" section title plus the colour name on each of the 2 blue rows
  expect(screen.getAllByText('Blue')).toHaveLength(3);
  expect(screen.queryByText('Plates')).toBeNull();

  await fireEvent.press(screen.getByText('By type'));
  expect(screen.getByText('Plates')).toBeTruthy();
  expect(screen.getByText('Bricks')).toBeTruthy();
  expect(screen.getAllByText('Blue')).toHaveLength(2); // the section title is gone
});

it('finding everything shows the finished message', async () => {
  await openChecklist();
  await fireEvent.press(screen.getByLabelText('Found one Brick 2 x 4'));
  for (let i = 0; i < 2; i++) await fireEvent.press(screen.getByLabelText('Found one Plate 1 x 2'));
  for (let i = 0; i < 3; i++) await fireEvent.press(screen.getByLabelText('Found one Plate 1 x 1'));
  expect(screen.getByLabelText('6 of 6 pieces found')).toBeTruthy();
  expect(screen.getByText(/Every piece found/)).toBeTruthy();
});

it('tapping a part opens Find it; Mark all found updates the checklist behind it', async () => {
  await openChecklist();
  await fireEvent.press(screen.getByLabelText(/^Plate 1 x 1, Blue/));
  expect(screen).toHavePathname('/set/42678-1/find');
  expect(await screen.findByText(/Camera finder/)).toBeTruthy();
  expect(screen.getByText('Part 3024 · need 3')).toBeTruthy();

  await fireEvent.press(screen.getByText('Mark all found'));
  expect(screen).toHavePathname('/set/42678-1');
  expect(await screen.findByLabelText('3 of 6 pieces found')).toBeTruthy();
});

it('My sets shows how far along each set is', async () => {
  await renderRouter(routes, { initialUrl: '/' });
  await testRouter.push('/set/42678-1');
  await screen.findByLabelText('0 of 6 pieces found', {}, { timeout: 4000 });
  await fireEvent.press(screen.getByLabelText('Found one Plate 1 x 2'));
  await expectSaved({ '3023:4': 1 });

  await testRouter.back();
  expect(await screen.findByText(/1 \/ 6 found/)).toBeTruthy();
});

it('progress survives closing and reopening the app', async () => {
  await openChecklist();
  await fireEvent.press(screen.getByLabelText('Found one Plate 1 x 2'));
  await expectSaved({ '3023:4': 1 });
  screen.unmount();

  // fresh render, same database (not reset)
  await renderRouter(routes, { initialUrl: '/set/42678-1' });
  expect(await screen.findByLabelText('1 of 6 pieces found')).toBeTruthy();
});
