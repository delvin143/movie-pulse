import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import ts from 'typescript';

const adapter = 'let data=null; export async function readPersisted(){return data;} export async function writePersisted(payload){data=payload;} export async function updatePersisted(fn){data=fn(data);}';
const adapterUrl = `data:text/javascript;base64,${Buffer.from(adapter).toString('base64')}`;
const source = fs.readFileSync(new URL('../services/store.ts', import.meta.url), 'utf8');
const compiled = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 } }).outputText;
const { initialData, validateData, saveData, loadData, applyRetention, mutateData } = await import(
  `data:text/javascript;base64,${Buffer.from(compiled.replace(/from ['"]\.\/persistence['"]/, `from '${adapterUrl}'`)).toString('base64')}`
);
test('defaults contain no fabricated trends and notifications are off', () => {
  const d = initialData();
  assert.equal(d.trends.length, 0); assert.equal(d.settings.notifications, false);
  assert.equal(d.settings.retentionDays, 30);
  assert.ok(d.keywords.some(k => k.term === 'اردو فلم'));
});
test('rejects invalid backups before save', () => {
  assert.throws(() => validateData({ trends: [] }), /backup/);
  assert.throws(() => validateData({ ...initialData(), settings: { ...initialData().settings, regions: ['US'] } }), /settings/);
});
test('save-load roundtrip uses persistence adapter and preserves watchlist/settings', async () => {
  const d = initialData(); d.watchlist.push('Test query'); d.settings.growthThreshold = 250;
  await saveData(d);
  assert.deepEqual(await loadData(), d);
});
test('retention keeps last successful stale snapshot per region and window', () => {
  const old = '2020-01-01T00:00:00Z'; const older = '2019-01-01T00:00:00Z';
  const d = initialData();
  d.trends = [
    { id: 'old', region: 'IN', range: '24h', collectedAt: old },
    { id: 'older', region: 'IN', range: '24h', collectedAt: older },
    { id: 'pk', region: 'PK', range: '4h', collectedAt: older },
  ];
  assert.deepEqual(applyRetention(d).trends.map(t => t.id), ['old','pk']);
});
test('backup rejects Google Web Search substituted for YouTube Search', () => {
  const d = initialData();
  d.trends = [{
    id: 'test', title: 'Test Film', query: 'Test Film full movie', region: 'IN', range: '24h',
    language: 'Unknown', searchLanguage: 'Unknown', breakout: false, batchId: 'test',
    sourceUrl: 'https://trends.google.com/trends/explore?date=now%201-d&geo=IN&gprop=web',
    collectedAt: '2026-01-01', firstDetected: '2026-01-01', confidence: 'user-imported', verified: false,
  }];
  assert.throws(() => validateData(d), /YouTube Search provenance/);
});
test('atomic mutations preserve independent foreground and collector changes', async () => {
  await saveData(initialData());
  await Promise.all([
    mutateData(d => ({ ...d, watchlist: [...d.watchlist, 'Fixture watched query'] })),
    mutateData(d => ({ ...d, settings: { ...d.settings, growthThreshold: 999 } })),
  ]);
  const d = await loadData();
  assert.deepEqual(d.watchlist, ['Fixture watched query']);
  assert.equal(d.settings.growthThreshold, 999);
});
test('provider observations survive backup roundtrip without claiming verification', async () => {
  const d = initialData();
  d.trends = [{
    id: 'provider-fixture', title: 'Fixture Alpha', query: 'Fixture Alpha full movie',
    region: 'IN', range: '24h', language: 'Unknown', searchLanguage: 'Unknown',
    score: 100, growth: 550, breakout: false, batchId: 'fixture',
    sourceUrl: 'https://trends.google.com/trends/explore?geo=IN&date=now+1-d&gprop=youtube',
    providerSourceUrl: 'https://trends.google.com/trends/explore?q=Fixture',
    confidence: 'provider-reported', provider: 'searchapi', verified: false,
    collectedAt: '2026-12-01T10:00:00Z', firstDetected: '2026-12-01T10:00:00Z',
  }];
  await saveData(d);
  assert.equal((await loadData()).trends[0].confidence, 'provider-reported');
  d.trends[0].verified = true;
  assert.throws(() => validateData(d), /Invalid trend/);
});
