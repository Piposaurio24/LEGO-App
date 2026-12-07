/// <reference types="node" />
// Test stand-in for expo-sqlite, backed by Node's real SQLite (node:sqlite),
// so the app's SQL runs for real in Jest. Each open gives a fresh in-memory database.
import { DatabaseSync, type SQLInputValue } from 'node:sqlite';

type Params = SQLInputValue[];

export async function openDatabaseAsync(_name: string) {
  const db = new DatabaseSync(':memory:');
  return {
    execAsync: async (sql: string) => {
      db.exec(sql);
    },
    runAsync: async (sql: string, params: Params = []) => {
      const r = db.prepare(sql).run(...params);
      return { changes: Number(r.changes), lastInsertRowId: Number(r.lastInsertRowid) };
    },
    getAllAsync: async <T>(sql: string, params: Params = []) =>
      db.prepare(sql).all(...params).map((r: object) => ({ ...r }) as T),
    getFirstAsync: async <T>(sql: string, params: Params = []) => {
      const r = db.prepare(sql).get(...params);
      return r ? ({ ...r } as T) : null;
    },
  };
}

export type SQLiteDatabase = Awaited<ReturnType<typeof openDatabaseAsync>>;
