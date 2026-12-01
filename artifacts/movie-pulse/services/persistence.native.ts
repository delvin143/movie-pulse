import { openDatabaseAsync, type SQLiteDatabase } from 'expo-sqlite';
let databasePromise: Promise<SQLiteDatabase> | null = null;
async function database() {
  if (!databasePromise) databasePromise = (async () => {
    const db = await openDatabaseAsync('movie-pulse.db');
    await db.execAsync('PRAGMA journal_mode=WAL; PRAGMA busy_timeout=5000; CREATE TABLE IF NOT EXISTS app_state (id INTEGER PRIMARY KEY CHECK(id=1), payload TEXT NOT NULL);');
    return db;
  })();
  return databasePromise;
}
export async function readPersisted(): Promise<string | null> {
  const row = await (await database()).getFirstAsync<{ payload: string }>('SELECT payload FROM app_state WHERE id=1');
  return row?.payload ?? null;
}
export async function writePersisted(payload: string): Promise<void> {
  await updatePersisted(() => payload);
}
// Read-modify-write in one transaction prevents foreground settings and headless
// collection from overwriting each other's newer data.
let pending: Promise<unknown> = Promise.resolve();
export function updatePersisted(update: (payload: string | null) => string): Promise<void> {
  const work = pending.catch(() => {}).then(async () => {
    await (await database()).withExclusiveTransactionAsync(async tx => {
      const row = await tx.getFirstAsync<{ payload: string }>('SELECT payload FROM app_state WHERE id=1');
      const payload = update(row?.payload ?? null);
      await tx.runAsync('INSERT INTO app_state(id,payload) VALUES(1,?) ON CONFLICT(id) DO UPDATE SET payload=excluded.payload', payload);
    });
  });
  pending = work;
  return work;
}
