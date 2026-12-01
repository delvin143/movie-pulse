import { openDatabaseAsync, type SQLiteDatabase } from 'expo-sqlite';
import * as SecureStore from 'expo-secure-store';
import { emptyMonitor, type MonitorState } from './automatic';

let dbPromise: Promise<SQLiteDatabase> | undefined;
function database() {
  return dbPromise ??= (async () => {
    const db = await openDatabaseAsync('movie-pulse-monitor.db');
    await db.execAsync(`PRAGMA journal_mode=WAL; PRAGMA busy_timeout=5000;
      CREATE TABLE IF NOT EXISTS monitor_state (id INTEGER PRIMARY KEY CHECK(id=1), payload TEXT NOT NULL);
      CREATE TABLE IF NOT EXISTS alert_claims (identity TEXT PRIMARY KEY, claimed_at INTEGER NOT NULL);`);
    return db;
  })();
}
let queue: Promise<unknown> = Promise.resolve();
export function updateMonitor(update: (s: MonitorState) => MonitorState): Promise<MonitorState> {
  const work = queue.catch(() => {}).then(async () => {
    let next: MonitorState | undefined;
    await (await database()).withExclusiveTransactionAsync(async tx => {
      const row = await tx.getFirstAsync<{ payload: string }>('SELECT payload FROM monitor_state WHERE id=1');
      const state: MonitorState = row ? JSON.parse(row.payload) : emptyMonitor();
      // A corrupt ledger must never silently reset the spent-request counter.
      if (!Number.isInteger(state.used) || state.used < 0 || !Number.isInteger(state.cursor) || state.cursor < 0 ||
        typeof state.enabled !== 'boolean' || !Number.isFinite(state.leaseUntil)) throw new Error('Monitoring ledger is corrupt; collection is blocked.');
      next = update(state);
      await tx.runAsync('INSERT INTO monitor_state(id,payload) VALUES(1,?) ON CONFLICT(id) DO UPDATE SET payload=excluded.payload', JSON.stringify(next));
    });
    return next!;
  });
  queue = work;
  return work;
}
export async function getMonitor(): Promise<MonitorState> {
  // Share the same serialization/validation path as request reservations.
  return updateMonitor(s => s);
}
const KEY = 'movie-pulse.searchapi.key';
export async function readKey(): Promise<string | null> { return SecureStore.getItemAsync(KEY); }
export async function hasKey(): Promise<boolean> { return !!(await readKey()); }
export async function saveKey(value: string): Promise<void> {
  const key = value.trim();
  if (key.length < 10 || key.length > 512 || /\s/.test(key)) throw new Error('Enter a valid SearchApi key without spaces.');
  const state = await getMonitor();
  if (state.enabled || state.leaseUntil > Date.now()) throw new Error('Pause monitoring and wait for any active cycle before changing the key.');
  await SecureStore.setItemAsync(KEY, key, { requireAuthentication: false });
}
export async function deleteKey(): Promise<void> {
  const state = await getMonitor();
  if (state.enabled || state.leaseUntil > Date.now()) throw new Error('Pause monitoring and wait for any active cycle before removing the key.');
  await SecureStore.deleteItemAsync(KEY);
}
export async function claimAlert(identity: string, now: number): Promise<boolean> {
  const work = queue.catch(() => {}).then(async () => {
    const db = await database();
    let claimed = false;
    await db.withExclusiveTransactionAsync(async tx => {
      await tx.runAsync('DELETE FROM alert_claims WHERE claimed_at < ?', now - 86400000);
      const result = await tx.runAsync('INSERT OR IGNORE INTO alert_claims(identity,claimed_at) VALUES(?,?)', identity, now);
      claimed = result.changes > 0;
    });
    return claimed;
  });
  queue = work;
  return work;
}
export async function releaseAlert(identity: string): Promise<void> {
  const work = queue.catch(() => {}).then(async () => {
    await (await database()).runAsync('DELETE FROM alert_claims WHERE identity=?', identity);
  });
  queue = work;
  return work;
}
