import AsyncStorage from '@react-native-async-storage/async-storage';

import { parseManifest } from '@/lib/parts';
import { listSavedSets, loadCachedManifest, removeSavedSet, saveManifest, touchSavedSet } from '@/lib/set-store';

import { rawSet, row } from './fixtures';

const manifest = (setNum: string, name = `Set ${setNum}`) =>
  parseManifest({ ...rawSet, set_num: setNum, name }, [row('3023', 4, 2), row('3001', 1, 1)]);

beforeEach(async () => {
  await AsyncStorage.clear();
  jest.useFakeTimers({ doNotFake: ['nextTick', 'setImmediate', 'setTimeout'] });
  jest.setSystemTime(new Date('2026-12-06T10:00:00Z'));
});
afterEach(() => jest.useRealTimers());

const tick = (minutes: number) => jest.setSystemTime(Date.now() + minutes * 60_000);

it('nothing cached at first', async () => {
  expect(await loadCachedManifest('42678-1')).toBeNull();
  expect(await listSavedSets()).toEqual([]);
});

it('a saved manifest comes back the same, and shows in the list', async () => {
  const m = manifest('42678-1', 'Pet Accessories Van');
  await saveManifest(m);
  expect(await loadCachedManifest('42678-1')).toEqual(m);
  expect(await listSavedSets()).toEqual([
    expect.objectContaining({ setNum: '42678-1', name: 'Pet Accessories Van', totalPieces: 3 }),
  ]);
});

it('lists newest opened first, and reopening moves a set to the top', async () => {
  await saveManifest(manifest('1-1'));
  tick(1);
  await saveManifest(manifest('2-1'));
  tick(1);
  await saveManifest(manifest('3-1'));
  expect((await listSavedSets()).map((s) => s.setNum)).toEqual(['3-1', '2-1', '1-1']);

  tick(1);
  await touchSavedSet('1-1');
  expect((await listSavedSets()).map((s) => s.setNum)).toEqual(['1-1', '3-1', '2-1']);
});

it('saving the same set again does not duplicate it', async () => {
  await saveManifest(manifest('1-1'));
  await saveManifest(manifest('1-1'));
  expect(await listSavedSets()).toHaveLength(1);
});

it('remove deletes the manifest and the list entry', async () => {
  await saveManifest(manifest('1-1'));
  await saveManifest(manifest('2-1'));
  await removeSavedSet('1-1');
  expect(await loadCachedManifest('1-1')).toBeNull();
  expect((await listSavedSets()).map((s) => s.setNum)).toEqual(['2-1']);
});

it('touching a set that is not saved does nothing', async () => {
  await touchSavedSet('9-1');
  expect(await listSavedSets()).toEqual([]);
});

it('corrupt storage is treated as empty instead of crashing', async () => {
  await AsyncStorage.setItem('sets:index:v1', '{not json');
  await AsyncStorage.setItem('sets:manifest:v1:1-1', 'garbage');
  expect(await listSavedSets()).toEqual([]);
  expect(await loadCachedManifest('1-1')).toBeNull();
  // and saving still works afterwards
  await saveManifest(manifest('1-1'));
  expect(await listSavedSets()).toHaveLength(1);
});

it('a cached copy from an older app version is ignored, so it gets refetched', async () => {
  await AsyncStorage.setItem('sets:manifest:v1:1-1', JSON.stringify({ schema: 0, manifest: manifest('1-1') }));
  expect(await loadCachedManifest('1-1')).toBeNull();
});
