import { __resetForTests, clearFound, foundTotals, loadFound, onFoundChange, setFound } from '@/lib/found-store';

beforeEach(() => __resetForTests());

it('starts empty', async () => {
  expect(await loadFound('1-1')).toEqual({});
  expect(await foundTotals()).toEqual({});
});

it('saves, updates and removes counts per set', async () => {
  await setFound('1-1', '3023:4', 2);
  await setFound('1-1', '3001:1', 1);
  await setFound('2-1', '3023:4', 5);
  expect(await loadFound('1-1')).toEqual({ '3023:4': 2, '3001:1': 1 });

  await setFound('1-1', '3023:4', 3); // update, not a second row
  expect(await loadFound('1-1')).toEqual({ '3023:4': 3, '3001:1': 1 });

  await setFound('1-1', '3001:1', 0); // 0 removes
  expect(await loadFound('1-1')).toEqual({ '3023:4': 3 });
  expect(await loadFound('2-1')).toEqual({ '3023:4': 5 });
});

it('never stores negative or fractional counts', async () => {
  await setFound('1-1', 'a', -3);
  await setFound('1-1', 'b', 2.7);
  expect(await loadFound('1-1')).toEqual({ b: 2 });
});

it('totals per set for the saved list', async () => {
  await setFound('1-1', 'a', 2);
  await setFound('1-1', 'b', 3);
  await setFound('2-1', 'a', 1);
  expect(await foundTotals()).toEqual({ '1-1': 5, '2-1': 1 });
});

it('clearFound wipes one set only', async () => {
  await setFound('1-1', 'a', 2);
  await setFound('2-1', 'a', 1);
  await clearFound('1-1');
  expect(await loadFound('1-1')).toEqual({});
  expect(await loadFound('2-1')).toEqual({ a: 1 });
});

it('tells listeners which set changed', async () => {
  const heard: string[] = [];
  const off = onFoundChange((s) => heard.push(s));
  await setFound('1-1', 'a', 1);
  await clearFound('2-1');
  off();
  await setFound('3-1', 'a', 1);
  expect(heard).toEqual(['1-1', '2-1']);
});
