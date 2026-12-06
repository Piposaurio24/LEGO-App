// On-device cache of set manifests, so a set is fetched once and then opens offline.
// Kept behind this small module so the storage can move to SQLite later
// (board card "Save state (SQLite)") without touching the screens.
import AsyncStorage from '@react-native-async-storage/async-storage';

import type { SetManifest } from './parts';

/** Bump when SetManifest's shape changes: older cached copies are then refetched. */
const SCHEMA = 1;
const INDEX_KEY = 'sets:index:v1';
const setKey = (setNum: string) => `sets:manifest:v1:${setNum}`;

export type SavedSet = {
  setNum: string;
  name: string;
  year: number;
  imageUrl: string | null;
  totalPieces: number;
  /** ISO time the set was last opened; the list shows newest first. */
  openedAt: string;
};

type Stored = { schema: number; manifest: SetManifest };

async function readIndex(): Promise<SavedSet[]> {
  try {
    const raw = await AsyncStorage.getItem(INDEX_KEY);
    const list = raw ? (JSON.parse(raw) as SavedSet[]) : [];
    return Array.isArray(list) ? list : [];
  } catch {
    return []; // a corrupt index should never block the app
  }
}

export async function listSavedSets(): Promise<SavedSet[]> {
  const list = await readIndex();
  return list.sort((a, b) => b.openedAt.localeCompare(a.openedAt));
}

export async function loadCachedManifest(setNum: string): Promise<SetManifest | null> {
  try {
    const raw = await AsyncStorage.getItem(setKey(setNum));
    if (!raw) return null;
    const stored = JSON.parse(raw) as Stored;
    return stored.schema === SCHEMA ? stored.manifest : null;
  } catch {
    return null;
  }
}

/** Saves the manifest and puts the set at the top of the saved list. */
export async function saveManifest(m: SetManifest): Promise<void> {
  const entry: SavedSet = {
    setNum: m.setNum,
    name: m.name,
    year: m.year,
    imageUrl: m.imageUrl,
    totalPieces: m.totalPieces,
    openedAt: new Date().toISOString(),
  };
  const others = (await readIndex()).filter((s) => s.setNum !== m.setNum);
  await AsyncStorage.multiSet([
    [setKey(m.setNum), JSON.stringify({ schema: SCHEMA, manifest: m } satisfies Stored)],
    [INDEX_KEY, JSON.stringify([entry, ...others])],
  ]);
}

/** Moves a cached set to the top of the list when it is opened again. */
export async function touchSavedSet(setNum: string): Promise<void> {
  const list = await readIndex();
  const hit = list.find((s) => s.setNum === setNum);
  if (!hit) return;
  hit.openedAt = new Date().toISOString();
  await AsyncStorage.setItem(INDEX_KEY, JSON.stringify(list));
}

export async function removeSavedSet(setNum: string): Promise<void> {
  const list = (await readIndex()).filter((s) => s.setNum !== setNum);
  await AsyncStorage.multiRemove([setKey(setNum)]);
  await AsyncStorage.setItem(INDEX_KEY, JSON.stringify(list));
}
