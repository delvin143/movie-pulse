import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import ts from 'typescript';

// Pure provider tests only: no native modules or fabricated release data.
const source = fs.readFileSync(new URL('../services/provider.ts', import.meta.url), 'utf8');
const compiled = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 } }).outputText;
const { parseImport, extractTitle, mergeTrends, trendsUrl, exportCsv, csvRows, manualProvider } =
  await import(`data:text/javascript;base64,${Buffer.from(compiled).toString('base64')}`);
const context = { region: 'IN', range: '24h', kind: 'top', collectedAt: '2026-01-01T12:00:00.000Z', seed: 'Full Movie' };
test('source URLs preserve YouTube property and independent geographies/windows', () => {
  for (const region of ['IN','PK','WORLD']) for (const range of ['4h','24h']) {
    const url = new URL(trendsUrl('Full Movie', region, range));
    assert.equal(url.searchParams.get('gprop'), 'youtube');
    assert.equal(url.searchParams.get('geo'), region === 'WORLD' ? '' : region);
    assert.equal(url.searchParams.get('date'), range === '4h' ? 'now 4-H' : 'now 1-d');
  }
});
test('extracts candidate, excludes generic query, preserves original phrase', () => {
  assert.equal(extractTitle('Test Film Full Movie in Hindi'), 'Test Film');
  assert.equal(extractTitle('Hindi Full Movie'), null);
  const [t] = parseImport('query,value\nTest Film Full Movie in Hindi,78', context);
  assert.equal(t.query, 'Test Film Full Movie in Hindi');
  assert.equal(t.verified, false); assert.equal(t.language, 'Unknown'); assert.equal(t.year, undefined);
});
test('selects requested section of genuine-format related query CSV', () => {
  const text = 'TOP\nquery,value\nTest Alpha full movie,55\nTest Beta full movie,88\nRISING\nquery,value\nTest Gamma full movie,Breakout';
  assert.equal(parseImport(text, context)[0].title, 'Test Beta');
  const rising = parseImport(text, { ...context, kind: 'rising' });
  assert.equal(rising.length, 1); assert.equal(rising[0].breakout, true);
  assert.equal(rising[0].growth, undefined);
});
test('reads BOM, quoted commas, escaped quotes and multiline cells', () => {
  assert.deepEqual(csvRows('\uFEFF"one,two","a""b"\r\n"multi\nline",2'), [['one,two','a"b'],['multi\nline','2']]);
  assert.throws(() => csvRows('"unclosed'), /unclosed/);
});
test('rejects incompatible scores, timeline data, future dates, empty seed', () => {
  assert.throws(() => parseImport('query,value\nTest Film,350%', context), /Top-query/);
  assert.throws(() => parseImport('Time,Full Movie\n2026-01-01T12,67', context), /No specific/);
  assert.throws(() => parseImport('query,value\nTest Film,40', { ...context, collectedAt: '2999-01-01' }), /future/);
  assert.throws(() => parseImport('query,value\nTest Film,40', { ...context, seed: '' }), /seed/);
});
test('duplicate imports are idempotent and different phrases never merge into film identity', () => {
  const first = parseImport('query,value\nTest Film full movie,80\nTest Film review,70', context);
  assert.equal(mergeTrends(first, first).length, 2);
  const second = parseImport('query,value\nTest Film full movie,90', { ...context, collectedAt: '2026-01-02T12:00:00Z' });
  const all = mergeTrends(first, second);
  assert.equal(all.length, 3); assert.equal(all[0].growth, undefined);
  assert.equal(all[0].previousRank, undefined); assert.equal(all[0].firstDetected, context.collectedAt);
});
test('export neutralizes spreadsheet formulas', () => {
  const data = parseImport('query,value\n=Test Film,80', context);
  assert.match(exportCsv(data), /"'=Test Film"/);
});
test('manual provider refuses background collection instead of returning fake results', async () => {
  assert.equal(manualProvider.supportsBackground, false);
  await assert.rejects(manualProvider.collect(context), /third-party Android trial/);
});
