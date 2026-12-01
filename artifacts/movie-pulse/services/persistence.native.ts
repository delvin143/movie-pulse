import { openDatabaseAsync, type SQLiteDatabase } from 'expo-sqlite';
let databasePromise: Promise<SQLiteDatabase> | null = null;
async function database() {
  if (!databasePromise) databasePromise = (async () => {
    const db = await openDatabaseAsync('movie-pulse.db');
    await db.execAsync('PRAGMA journal_mode=WAL; CREATE TABLE IF NOT EXISTS app_state (id INTEGER PRIMARY KEY CHECK(id=1), payload TEXT NOT NULL);');
    return db;
  })();
  return databasePromise;
}
export async function readPersisted(): Promise<string | null> {
  const row = await (await database()).getFirstAsync<{ payload: string }>('SELECT payload FROM app_state WHERE id=1');
  return row?.payload ?? null;
}
export async function writePersisted(payload: string): Promise<void> {
  await (await database()).runAsync('INSERT INTO app_state(id,payload) VALUES(1,?) ON CONFLICT(id) DO UPDATE SET payload=excluded.payload', payload);
}
