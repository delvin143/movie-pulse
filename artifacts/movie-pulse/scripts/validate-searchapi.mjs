import { mkdir, writeFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';

// A bounded source investigation, NOT an app provider or background monitor.
// Six baseline or twelve explicitly approved comparison requests at most.
// No automatic retries, purchases, or quota upgrades.
const compare = process.argv.includes('--compare');
const key = process.env.SEARCHAPI_API_KEY;
if (!key) throw new Error('SEARCHAPI_API_KEY is not configured.');
const redact = value => String(value).split(key).join('[REDACTED]');
const output = new URL(`../../../generated-artifacts/searchapi-validation/${compare ? 'comparison/' : ''}`, import.meta.url);
await mkdir(output, { recursive: true });
const startedAt = new Date().toISOString();
const report = {
  provider: 'SearchApi', startedAt, executionLocation: 'Replit Linux environment, not Android',
  query: 'full movie', maxRequests: compare ? 12 : 6, attemptedRequests: 0,
  limitations: [
    'Third-party data acquisition; no Google authorization established.',
    'This does not test physical Android mobile data, WorkManager, reboot, or notifications.',
    'One seed per scope is not validation of all movie languages or movie identity.',
    'Echoed request parameters alone do not prove the underlying source applied them.',
  ],
  results: [],
};
const parameters = [
  ['IN', 'now 1-d'], ['', 'now 1-d'], ['PK', 'now 1-d'],
  ['IN', 'now 4-H'], ['', 'now 4-H'], ['PK', 'now 4-H'],
];
const safe = (value, max = 400) => value == null ? null : redact(value).slice(0, max);
function observation(row) {
  return {
    query: safe(row.query), position: row.position ?? null,
    value: safe(row.value ?? row.values), extractedValue: row.extracted_value ?? null,
    sourceLink: typeof row.link === 'string' && row.link.startsWith('https://trends.google.com/')
      ? safe(row.link, 2000) : null,
  };
}
const requests = parameters.flatMap(([geo, time]) =>
  (compare ? ['youtube', ''] : ['youtube']).map(gprop => ({ geo, time, gprop })));
for (const { geo, time, gprop } of requests) {
  const requested = { engine: 'google_trends', q: 'full movie', gprop, data_type: 'RELATED_QUERIES', geo, time, hl: 'en' };
  const entry = { requested, attemptedAt: new Date().toISOString() };
  const start = Date.now();
  try {
    const url = new URL('https://www.searchapi.io/api/v1/search');
    for (const [name, value] of Object.entries(requested)) url.searchParams.set(name, value);
    report.attemptedRequests++;
    const response = await fetch(url, {
      headers: { Authorization: `Bearer ${key}`, Accept: 'application/json' },
      signal: AbortSignal.timeout(70000), redirect: 'error',
    });
    entry.httpStatus = response.status;
    const body = await response.text();
    let data;
    try { data = JSON.parse(body); }
    catch { entry.error = 'Provider returned a non-JSON response.'; }
    if (data) {
      entry.providerStatus = safe(data.search_metadata?.status);
      entry.providerCreatedAt = safe(data.search_metadata?.created_at);
      entry.providerProcessedAt = safe(data.search_metadata?.processed_at);
      entry.error = safe(data.error ?? (data.errors ? JSON.stringify(data.errors) : null), 1200);
      entry.returnedParameters = Object.fromEntries(
        Object.keys(requested).filter(name => data.search_parameters?.[name] !== undefined)
          .map(name => [name, safe(data.search_parameters[name])]),
      );
      const related = data.related_queries;
      entry.top = Array.isArray(related?.top) ? related.top.map(observation) : [];
      entry.rising = Array.isArray(related?.rising) ? related.rising.map(observation) : [];
      entry.breakoutCount = entry.rising.filter(row => /breakout/i.test(row.value ?? '')).length;
      const links = [...entry.top, ...entry.rising].map(row => row.sourceLink).filter(Boolean);
      entry.sourceLinkPropertyValues = [...new Set(links.map(link => new URL(link).searchParams.get('gprop')))];
      entry.sourceLinkRegions = [...new Set(links.map(link => new URL(link).searchParams.get('geo')))];
      entry.sourceLinkWindows = [...new Set(links.map(link => new URL(link).searchParams.get('date')))];
      entry.outcome = !response.ok || entry.error ? 'error' : entry.top.length || entry.rising.length ? 'returned-related-queries' : 'empty-related-queries';
    } else entry.outcome = 'error';
    if ([401, 403, 402, 429].includes(response.status)) report.stopReason = `Stopped after HTTP ${response.status}; no retries or further trial requests.`;
  } catch (error) {
    entry.outcome = 'error';
    entry.error = safe(error.message, 1000);
  }
  entry.durationMs = Date.now() - start;
  report.results.push(entry);
  await writeFile(new URL('report.json', output), JSON.stringify(report, null, 2));
  console.log(JSON.stringify({
    region: geo || 'WORLD', time, property: gprop || 'web', httpStatus: entry.httpStatus ?? null,
    outcome: entry.outcome, top: entry.top?.length ?? 0, rising: entry.rising?.length ?? 0,
    breakouts: entry.breakoutCount ?? 0, error: entry.error ?? null,
  }));
  if (report.stopReason) break;
}
report.finishedAt = new Date().toISOString();
if (compare) {
  const signature = rows => createHash('sha256').update(JSON.stringify(
    (rows ?? []).map(row => [row.query, row.position, row.value, row.extractedValue]),
  )).digest('hex');
  report.comparisons = parameters.map(([geo, time]) => {
    const youtube = report.results.find(row => row.requested.geo === geo && row.requested.time === time && row.requested.gprop === 'youtube');
    const web = report.results.find(row => row.requested.geo === geo && row.requested.time === time && row.requested.gprop === '');
    const usable = [youtube, web].every(row => row?.outcome === 'returned-related-queries');
    const topMatches = usable ? signature(youtube.top) === signature(web.top) : null;
    const risingMatches = usable ? signature(youtube.rising) === signature(web.rising) : null;
    const youtubeTerms = new Set((youtube?.top ?? []).map(row => row.query?.normalize('NFKC').toLowerCase()));
    const webTerms = new Set((web?.top ?? []).map(row => row.query?.normalize('NFKC').toLowerCase()));
    return {
      region: geo || 'WORLD', time, bothUsable: usable,
      identicalTopRowsAndValues: topMatches, identicalRisingRowsAndValues: risingMatches,
      sharedTopQueryCount: [...youtubeTerms].filter(term => webTerms.has(term)).length,
      onlyYoutubeTopExamples: [...youtubeTerms].filter(term => !webTerms.has(term)).slice(0, 3),
      onlyWebTopExamples: [...webTerms].filter(term => !youtubeTerms.has(term)).slice(0, 3),
      outcome: !usable ? 'inconclusive-error-or-empty' : topMatches && risingMatches
        ? 'identical-returned-datasets-investigate' : 'different-returned-datasets',
    };
  });
  console.log(JSON.stringify({ comparisons: report.comparisons }));
}
await writeFile(new URL('report.json', output), JSON.stringify(report, null, 2));
console.log(JSON.stringify({ requests: report.attemptedRequests, report: `generated-artifacts/searchapi-validation/${compare ? 'comparison/' : ''}report.json`, stopReason: report.stopReason ?? null }));
