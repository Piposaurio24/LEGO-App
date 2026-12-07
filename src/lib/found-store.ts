// How many of each part the user has found, per set. Stored in SQLite because
// it changes on every tap; the set manifests themselves live in set-store.
import * as SQLite from 'expo-sqlite';

export type FoundCounts = Record<string, number>; // part line key -> found

const DB_NAME = 'brickfinder.db';
const SCHEMA_VERSION = 1;

async function migrate(db: SQLite.SQLiteDatabase): Promise<SQLite.SQLiteDatabase> {
  const row = await db.getFirstAsync<{ user_version: number }>('PRAGMA user_version');
  let version = row?.user_version ?? 0;
  if (version < 1) {
    await db.execAsync(`
      PRAGMA journal_mode = WAL;
      CREATE TABLE IF NOT EXISTS found (
        set_num  TEXT    NOT NULL,
        part_key TEXT    NOT NULL,
        count    INTEGER NOT NULL CHECK (count > 0),
        PRIMARY KEY (set_num, part_key)
      );
    `);
    version = 1;
  }
  await db.execAsync(`PRAGMA user_version = ${SCHEMA_VERSION}`);
  return db;
}

let dbPromise: Promise<SQLite.SQLiteDatabase> | null = null;

function db(): Promise<SQLite.SQLiteDatabase> {
  dbPromise ??= SQLite.openDatabaseAsync(DB_NAME)
    .then(migrate)
    .catch((e) => {
      dbPromise = null; // let the next call try again
      throw e;
    });
  return dbPromise;
}

// Screens showing the same set stay in step: the find screen marks a part
// found and the checklist behind it updates.
type Listener = (setNum: string) => void;
const listeners = new Set<Listener>();
export function onFoundChange(fn: Listener): () => void {
  listeners.add(fn);
  return () => listeners.delete(fn);
}
const emit = (setNum: string) => listeners.forEach((fn) => fn(setNum));

export async function loadFound(setNum: string): Promise<FoundCounts> {
  const rows = await (await db()).getAllAsync<{ part_key: string; count: number }>(
    'SELECT part_key, count FROM found WHERE set_num = ?',
    [setNum],
  );
  return Object.fromEntries(rows.map((r) => [r.part_key, r.count]));
}

/** Sets the found count for one line; 0 removes it. */
export async function setFound(setNum: string, partKey: string, count: number): Promise<void> {
  const d = await db();
  const n = Math.max(0, Math.floor(count));
  if (n === 0) {
    await d.runAsync('DELETE FROM found WHERE set_num = ? AND part_key = ?', [setNum, partKey]);
  } else {
    await d.runAsync(
      'INSERT INTO found (set_num, part_key, count) VALUES (?, ?, ?) ' +
        'ON CONFLICT (set_num, part_key) DO UPDATE SET count = excluded.count',
      [setNum, partKey, n],
    );
  }
  emit(setNum);
}

export async function clearFound(setNum: string): Promise<void> {
  await (await db()).runAsync('DELETE FROM found WHERE set_num = ?', [setNum]);
  emit(setNum);
}

/** Total pieces found per set, for the saved sets list. */
export async function foundTotals(): Promise<Record<string, number>> {
  const rows = await (await db()).getAllAsync<{ set_num: string; total: number }>(
    'SELECT set_num, SUM(count) AS total FROM found GROUP BY set_num',
  );
  return Object.fromEntries(rows.map((r) => [r.set_num, r.total]));
}

/** For tests only: forget the open connection. */
export function __resetForTests() {
  dbPromise = null;
  listeners.clear();
}
