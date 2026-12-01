// Offline fixtures only. This suite never contacts a provider or uses real keys.
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import ts from 'typescript';

function moduleUrl(source, imports = {}) {
  let js = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 } }).outputText;
  for (const [from, to] of Object.entries(imports)) js = js
    .replaceAll(`from '${from}'`, `from '${to}'`).replaceAll(`from "${from}"`, `from '${to}'`)
    .replaceAll(`import('${from}')`, `import('${to}')`).replaceAll(`import("${from}")`, `import('${to}')`);
  return `data:text/javascript;base64,${Buffer.from(js).toString('base64')}`;
}
const read = name => fs.readFileSync(new URL(`../services/${name}`, import.meta.url), 'utf8');
const providerUrl = moduleUrl(read('provider.ts'));
const automaticUrl = moduleUrl(read('automatic.ts'), { './provider': providerUrl });
const { parseAutomatic, planCycle, reserveState, emptyMonitor, TRIAL_REQUEST_CAP } = await import(automaticUrl);
const scope = { region: 'IN', range: '24h', seed: 'full movie' };
const at = '2026-12-01T10:00:00.000Z';
function payload(s = scope) {
  return {
    search_parameters: {
      engine: 'google_trends', data_type: 'RELATED_QUERIES', q: s.seed,
      geo: s.region === 'WORLD' ? '' : s.region, gprop: 'youtube',
      time: s.range === '24h' ? 'now 1-d' : 'now 4-H',
    },
    related_queries: {
      top: [{ query: 'Fixture Alpha full movie', value: '100', position: 1, link: 'https://trends.google.com/trends/explore?q=Fixture+Alpha&geo=IN' }],
      rising: [
        { query: 'Fixture Alpha full movie', value: '+550%', extracted_value: 550 },
        { query: 'Fixture Beta full movie', value: 'Breakout', extracted_value: 99999 },
      ],
    },
  };
}
const data = () => ({
  trends: [], watchlist: [], logs: [],
  keywords: [
    { id: 'a', term: 'full movie', priority: 1, enabled: true },
    { id: 'b', term: 'தமிழ் திரைப்படம்', priority: 2, enabled: true },
  ],
  settings: { notifications: false, growthThreshold: 100, regions: ['IN', 'WORLD', 'PK'], retentionDays: 30 },
});
test('cycle separates regions, prioritizes all 24h scopes and rotates multilingual seeds', () => {
  const d = data();
  assert.deepEqual(planCycle(d, 0).map(s => `${s.region}:${s.range}`), ['IN:24h', 'WORLD:24h', 'PK:24h', 'IN:4h', 'WORLD:4h', 'PK:4h']);
  assert.equal(planCycle(d, 1)[0].seed, 'தமிழ் திரைப்படம்');
  d.keywords[0].enabled = false;
  assert.equal(planCycle(d, 2)[0].seed, 'தமிழ் திரைப்படம்');
  d.settings.regions = [];
  assert.throws(() => planCycle(d, 0), /region/);
});
test('parser merges Top/Rising observations without inventing breakout growth or Rising ranks', () => {
  const rows = parseAutomatic(payload(), scope, at, 'fixture-batch');
  assert.equal(rows.length, 2);
  assert.equal(rows[0].score, 100);
  assert.equal(rows[0].growth, 550);
  assert.equal(rows[0].rank, 1);
  assert.equal(rows[0].queryKind, 'top+rising');
  assert.equal(rows[0].confidence, 'provider-reported');
  assert.equal(rows[0].verified, false);
  assert.equal(rows[1].breakout, true);
  assert.equal(rows[1].growth, undefined);
  assert.equal(rows[1].rank, undefined);
  assert.equal(rows[0].providerSourceUrl.includes('gprop'), false);
  assert.equal(new URL(rows[0].sourceUrl).searchParams.get('gprop'), 'youtube');
});
test('parser rejects substituted properties, mismatched scope and missing arrays', () => {
  for (const [key, value] of [['gprop', ''], ['geo', 'PK'], ['time', 'now 4-H'], ['q', 'different'], ['data_type', 'TIMESERIES']]) {
    const p = payload(); p.search_parameters[key] = value;
    assert.throws(() => parseAutomatic(p, scope, at, 'b'), /scope mismatch/);
  }
  assert.throws(() => parseAutomatic({ error: 'fixture error' }, scope, at, 'b'), /reported an error/);
  const p = payload(); delete p.related_queries.rising;
  assert.throws(() => parseAutomatic(p, scope, at, 'b'), /omitted/);
});
test('empty arrays remain empty; generic queries and invalid values never become movie data', () => {
  const p = payload();
  p.related_queries = { top: [{ query: 'full movie', value: '100' }, { query: 'Fixture invalid', value: '999' }], rising: [] };
  assert.deepEqual(parseAutomatic(p, scope, at, 'b'), []);
  p.related_queries = { top: [], rising: [] };
  assert.deepEqual(parseAutomatic(p, scope, at, 'b'), []);
});
test('reservation counts before sending, preserves spent requests and blocks expired/foreign leases', () => {
  const s = { ...emptyMonitor(), leaseToken: 'fixture', leaseUntil: 10000, used: 23 };
  const reserved = reserveState(s, 'fixture', 1000);
  assert.equal(reserved.used, TRIAL_REQUEST_CAP);
  assert.throws(() => reserveState(reserved, 'fixture', 1000), /cap/);
  assert.throws(() => reserveState(s, 'other', 1000), /lease/);
  assert.throws(() => reserveState(s, 'fixture', 10000), /lease/);
  assert.throws(() => reserveState({ ...s, cancelRequested: true }, 'fixture', 1000), /paused/);
});

const mocks = {
  'react-native': moduleUrl(`export const Platform={OS:'android'};`),
  './device': moduleUrl(`export async function networkStatus(){return {connected:globalThis.__monitorFixture.online};}
    export async function notifyAutomatic(){globalThis.__monitorFixture.notifications++;}`),
  './store': moduleUrl(`export async function loadData(){return globalThis.__monitorFixture.data;}
    export async function mutateData(fn){const h=globalThis.__monitorFixture;h.data=fn(h.data);return h.data;}`),
  './provider': providerUrl, './automatic': automaticUrl,
  './monitor-storage': moduleUrl(`export async function getMonitor(){return globalThis.__monitorFixture.state;}
    export async function updateMonitor(fn){const h=globalThis.__monitorFixture;h.state=fn(h.state);return h.state;}
    export async function readKey(){return globalThis.__monitorFixture.key;}
    export async function hasKey(){return !!globalThis.__monitorFixture.key;}`),
};
const { runMonitoring } = await import(moduleUrl(read('monitor-runner.native.ts'), mocks));
const originalFetch = globalThis.fetch;
function harness() {
  const h = {
    state: { ...emptyMonitor(), enabled: true }, data: data(), online: true,
    key: 'fixture-key-not-a-real-credential', calls: [], notifications: 0,
    httpStatus: 200, onFetch: null,
  };
  globalThis.__monitorFixture = h;
  globalThis.fetch = async url => {
    assert.equal(h.state.used, h.calls.length + h.startingUsed + 1, 'budget must be persisted before request');
    h.calls.push(String(url));
    if (h.onFetch) await h.onFetch();
    const q = new URL(url).searchParams;
    const s = { region: q.get('geo') || 'WORLD', range: q.get('time') === 'now 1-d' ? '24h' : '4h', seed: q.get('q') };
    return { ok: h.httpStatus === 200, status: h.httpStatus, json: async () => payload(s) };
  };
  h.startingUsed = 0;
  return h;
}
after(() => { globalThis.fetch = originalFetch; delete globalThis.__monitorFixture; });
test('runner performs six bounded scopes, writes real responses and keeps user settings', async () => {
  const h = harness();
  h.onFetch = async () => { h.data.settings.growthThreshold = 700; };
  const result = await runMonitoring('foreground');
  assert.match(result, /6 scopes saved/);
  assert.equal(h.calls.length, 6);
  assert.equal(h.state.used, 6);
  assert.equal(h.state.cursor, 1);
  assert.equal(h.data.settings.growthThreshold, 700);
  assert.equal(h.data.trends.length, 12);
  assert.equal(h.data.logs.length, 6);
  assert.ok(h.calls.every(url => new URL(url).searchParams.get('gprop') === 'youtube'));
  assert.equal(h.state.leaseToken, null);
});
test('runner stops at cap, disabling further work without refunding failed requests', async () => {
  const h = harness(); h.state.used = 23; h.startingUsed = 23;
  await runMonitoring('foreground');
  assert.equal(h.calls.length, 1); assert.equal(h.state.used, 24); assert.equal(h.state.enabled, false);
  await assert.rejects(runMonitoring('foreground'), /cap/);
  assert.equal(h.calls.length, 1);
});
test('HTTP quota errors pause immediately and are not retried', async () => {
  const h = harness(); h.httpStatus = 429;
  await assert.rejects(runMonitoring('background'), /0 scopes saved/);
  assert.equal(h.calls.length, 1); assert.equal(h.state.used, 1);
  assert.equal(h.state.enabled, false); assert.equal(h.data.trends.length, 0);
  assert.equal(h.data.logs[0].status, 'error');
});
test('offline or missing-key runs consume nothing', async () => {
  const h = harness(); h.online = false;
  await assert.rejects(runMonitoring('foreground'), /internet/);
  assert.equal(h.state.used, 0); assert.equal(h.calls.length, 0);
  h.online = true; h.key = null;
  await assert.rejects(runMonitoring('foreground'), /key/);
  assert.equal(h.calls.length, 0);
});
test('pause during an in-flight request stops all following scopes', async () => {
  const h = harness();
  h.onFetch = async () => { h.state.enabled = false; h.state.cancelRequested = true; };
  await runMonitoring('foreground');
  assert.equal(h.calls.length, 1); assert.equal(h.state.used, 1);
});
test('two concurrent runs cannot double-spend the trial budget', async () => {
  const h = harness();
  let release;
  const blocked = new Promise(resolve => { release = resolve; });
  h.onFetch = async () => blocked;
  const first = runMonitoring('foreground');
  while (!h.calls.length) await new Promise(resolve => setImmediate(resolve));
  await assert.rejects(runMonitoring('foreground'), /already running/);
  release();
  await first;
  assert.equal(h.calls.length, 6);
});
test('timeouts are counted, errors redact credentials, and existing observations remain', async () => {
  const h = harness();
  h.data.trends = [{ id: 'prior-observation', query: 'Previously saved', region: 'IN', range: '24h', collectedAt: '2026-01-01' }];
  h.onFetch = async () => { throw new Error(`Fixture network failure ${h.key}`); };
  await assert.rejects(runMonitoring('foreground'), /0 scopes saved/);
  assert.equal(h.state.used, 6); assert.equal(h.calls.length, 6);
  assert.equal(h.data.trends[0].id, 'prior-observation');
  assert.ok(h.data.logs.every(log => !log.message.includes(h.key)));
  assert.ok(!h.state.lastError.includes(h.key));
});

const taskManagerUrl = moduleUrl(`export function isTaskDefined(){return false;}
  export function defineTask(name,task){globalThis.__workerFixtureTask=task;}
  export async function isAvailableAsync(){return true;}
  export async function isTaskRegisteredAsync(){return globalThis.__monitorFixture.registered??false;}`);
const backgroundUrl = moduleUrl(`export const BackgroundTaskStatus={Available:1};
  export const BackgroundTaskResult={Success:1,Failed:2};
  export async function getStatusAsync(){return 1;}
  export async function registerTaskAsync(name,options){globalThis.__monitorFixture.registered=true;globalThis.__monitorFixture.interval=options.minimumInterval;}
  export async function unregisterTaskAsync(){globalThis.__monitorFixture.registered=false;}`);
const worker = await import(moduleUrl(read('background.native.ts'), {
  ...mocks, 'expo-task-manager': taskManagerUrl, 'expo-background-task': backgroundUrl,
  './monitor-runner': moduleUrl(`export async function runMonitoring(){globalThis.__monitorFixture.workerRuns=(globalThis.__monitorFixture.workerRuns??0)+1;}`),
}));
test('native registration uses 60 minutes, survives reconciliation and stops at the persistent cap', async () => {
  const h = harness(); h.state.enabled = false;
  await worker.startMonitoring();
  assert.equal(h.interval, 60); assert.equal(h.registered, true); assert.equal(h.state.enabled, true);
  assert.equal(h.calls.length, 0, 'registration must not consume an API request');
  await worker.reconcileMonitoring(); assert.equal(h.registered, true);
  h.state.used = 24;
  await globalThis.__workerFixtureTask();
  assert.equal(h.state.enabled, false); assert.equal(h.registered, false);
  assert.equal(h.workerRuns, undefined);
});

const notificationsUrl = moduleUrl(`
  export const AndroidImportance={DEFAULT:3};
  export async function getPermissionsAsync(){return {granted:globalThis.__alertFixture.granted};}
  export async function setNotificationChannelAsync(){}
  export async function scheduleNotificationAsync(value){
    const h=globalThis.__alertFixture;if(h.fail)throw new Error('Fixture delivery failure');
    h.sent.push(value);
  }`);
const alertStoreUrl = moduleUrl(`
  export async function claimAlert(id){const h=globalThis.__alertFixture;if(h.claims.has(id))return false;h.claims.add(id);return true;}
  export async function releaseAlert(id){globalThis.__alertFixture.claims.delete(id);}
`);
const { notifyAutomatic } = await import(moduleUrl(read('device.ts'), {
  'react-native': moduleUrl(`export const Platform={OS:'android'};export const Share={};`),
  'expo-notifications': notificationsUrl, './automatic': automaticUrl, './monitor-storage': alertStoreUrl,
}));
function alerts() {
  const h = { granted: true, fail: false, sent: [], claims: new Set() };
  globalThis.__alertFixture = h;
  return h;
}
test('automatic alerts require permission and opt-in, and bundle/deduplicate qualifying queries', async () => {
  const h = alerts();
  const rows = parseAutomatic(payload(), scope, new Date().toISOString(), 'notify-fixture');
  const settings = { ...data().settings, notifications: true };
  await notifyAutomatic(rows, [], settings);
  assert.equal(h.sent.length, 1);
  assert.equal(h.sent[0].content.data.movieId, rows[0].id);
  await notifyAutomatic(rows, [], settings);
  assert.equal(h.sent.length, 1, 'persistent claims must suppress duplicate alerts');
  h.claims.clear(); h.granted = false;
  await notifyAutomatic(rows, [], settings);
  assert.equal(h.sent.length, 1);
  h.granted = true;
  await notifyAutomatic(rows, [], { ...settings, notifications: false });
  assert.equal(h.sent.length, 1);
  delete globalThis.__alertFixture;
});
test('failed notification scheduling releases claims instead of permanently suppressing the signal', async () => {
  const h = alerts(); h.fail = true;
  const rows = parseAutomatic(payload(), scope, new Date().toISOString(), 'notify-fixture');
  await assert.rejects(notifyAutomatic(rows, [], { ...data().settings, notifications: true }), /delivery failure/);
  assert.equal(h.claims.size, 0);
  delete globalThis.__alertFixture;
});
