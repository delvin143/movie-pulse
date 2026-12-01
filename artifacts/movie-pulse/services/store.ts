import type { AppData } from './model';
import { readPersisted, writePersisted, updatePersisted } from './persistence';

const seeds = [
  'Full Movie','Movie','New Movie','Latest Movie','Hindi Movie','Hindi Full Movie',
  'Bollywood Movie','Marathi Movie','Marathi Full Movie','Bengali Movie','Bengali Full Movie',
  'Tamil Movie','Tamil Full Movie','Telugu Movie','Telugu Full Movie','Malayalam Movie',
  'Kannada Movie','Gujarati Movie','Punjabi Movie','Bhojpuri Movie','Odia Movie','Pakistani Movie',
  'Urdu Movie','South Indian Movie','Hindi Dubbed Movie','South Movie Hindi Dubbed',
  'Hollywood Movie','Hollywood Movie in Hindi','Korean Movie','New Web Series',
  'Movie Review','Movie Explained','Movie Trailer','Assamese Movie','Japanese Movie','Chinese Movie',
  'हिंदी फिल्म','मराठी चित्रपट','বাংলা সিনেমা','தமிழ் திரைப்படம்','తెలుగు సినిమా',
  'മലയാളം സിനിമ','ಕನ್ನಡ ಚಲನಚಿತ್ರ','ગુજરાતી ફિલ્મ','ਪੰਜਾਬੀ ਫਿਲਮ','اردو فلم',
];
export function initialData(): AppData {
  return {
    trends: [], keywords: seeds.map((term, i) => ({ id: `seed-${i}`, term, enabled: true, priority: i < 6 ? 1 : 2 })),
    watchlist: [], logs: [],
    settings: { notifications: false, growthThreshold: 100, regions: ['IN','WORLD','PK'], retentionDays: 30 },
  };
}
export function validateData(value: unknown): AppData {
  const d = value as AppData;
  if (!d || !Array.isArray(d.trends) || !Array.isArray(d.keywords) ||
    !Array.isArray(d.watchlist) || !Array.isArray(d.logs) || !d.settings) {
    throw new Error('Not a Movie Pulse settings backup.');
  }
  const s = d.settings;
  if (typeof s.notifications !== 'boolean' || !Number.isFinite(s.growthThreshold) || s.growthThreshold < 0 ||
    !Number.isFinite(s.retentionDays) || s.retentionDays < 1 || s.retentionDays > 365 ||
    !Array.isArray(s.regions) || !s.regions.every(r => ['IN','WORLD','PK'].includes(r))) {
    throw new Error('Invalid notification or retention settings.');
  }
  for (const k of d.keywords) {
    if (!k || typeof k.id !== 'string' || typeof k.term !== 'string' || !k.term.trim() ||
      typeof k.enabled !== 'boolean' || !Number.isFinite(k.priority)) throw new Error('Invalid keyword in backup.');
  }
  for (const t of d.trends) {
    if (!t || typeof t.id !== 'string' || typeof t.title !== 'string' || typeof t.query !== 'string' ||
      !['IN','WORLD','PK'].includes(t.region) || !['24h','4h'].includes(t.range) ||
      typeof t.batchId !== 'string' || typeof t.language !== 'string' ||
      !Number.isFinite(Date.parse(t.collectedAt)) || !Number.isFinite(Date.parse(t.firstDetected)) ||
      !['user-imported', 'provider-reported'].includes(t.confidence) || typeof t.verified !== 'boolean' ||
      (t.confidence === 'provider-reported' && (t.provider !== 'searchapi' || t.verified !== false)) ||
      (t.score !== undefined && (!Number.isFinite(t.score) || t.score < 0 || t.score > 100)) ||
      (t.growth !== undefined && !Number.isFinite(t.growth))) throw new Error('Invalid trend in backup.');
    const u = new URL(t.sourceUrl);
    if (u.protocol !== 'https:' || u.hostname !== 'trends.google.com' || u.searchParams.get('gprop') !== 'youtube' ||
      u.searchParams.get('geo') !== (t.region === 'WORLD' ? '' : t.region) ||
      u.searchParams.get('date') !== (t.range === '24h' ? 'now 1-d' : 'now 4-H')) throw new Error('Invalid trend source or scope. YouTube Search provenance is required.');
  }
  if (!d.watchlist.every(id => typeof id === 'string')) throw new Error('Invalid watchlist.');
  for (const l of d.logs) {
    if (!l || typeof l.id !== 'string' || typeof l.message !== 'string' ||
      !Number.isFinite(Date.parse(l.at)) || !['success','error','restricted'].includes(l.status)) throw new Error('Invalid scan history.');
  }
  return d;
}
export async function loadData(): Promise<AppData> {
  const raw = await readPersisted();
  return raw ? validateData(JSON.parse(raw)) : initialData();
}
export function applyRetention(data: AppData): AppData {
  const cutoff = Date.now() - data.settings.retentionDays * 86400000;
  const latest = new Map<string, string>();
  for (const t of data.trends) {
    const scope = `${t.region}:${t.range}`;
    if ((latest.get(scope) ?? '') < t.collectedAt) latest.set(scope, t.collectedAt);
  }
  return {
    ...data,
    // Keep the last successful snapshot in every scope even if stale.
    trends: data.trends.filter(t => Date.parse(t.collectedAt) >= cutoff || latest.get(`${t.region}:${t.range}`) === t.collectedAt),
    logs: data.logs.filter(l => Date.parse(l.at) >= cutoff).slice(0, 300),
  };
}
let writes = Promise.resolve();
export function saveData(data: AppData): Promise<void> {
  const payload = JSON.stringify(applyRetention(validateData(data)));
  const write = writes.catch(() => {}).then(async () => {
    await writePersisted(payload);
  });
  writes = write;
  return write;
}
export async function mutateData(update: (current: AppData) => AppData): Promise<AppData> {
  let next: AppData | undefined;
  await updatePersisted(raw => {
    const current = raw ? validateData(JSON.parse(raw)) : initialData();
    next = applyRetention(validateData(update(current)));
    return JSON.stringify(next);
  });
  if (!next) throw new Error('Local transaction did not commit.');
  return next;
}
