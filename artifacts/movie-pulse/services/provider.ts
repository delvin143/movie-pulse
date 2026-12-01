import type { Region, TimeRange, Trend } from './model';

export const SOURCE_LIMITATION = 'SearchApi automatic collection is a capped third-party Android trial, not Google-authorized or independently verified data. Manual imports remain optional and user-asserted. Movie identities are unverified. Opening Trends is not an automated scan.';
export interface ImportContext {
  region: Region; range: TimeRange; kind: 'top' | 'rising'; collectedAt: string; seed: string;
}
export interface TrendProvider {
  readonly id: string;
  readonly supportsBackground: boolean;
  collect(context: ImportContext): Promise<Trend[]>;
}
export const manualProvider: TrendProvider = {
  id: 'google-trends-manual', supportsBackground: false,
  async collect() { throw new Error(SOURCE_LIMITATION); },
};
export function trendsUrl(query: string, region: Region, range: TimeRange): string {
  return `https://trends.google.com/trends/explore?date=${encodeURIComponent(range === '24h' ? 'now 1-d' : 'now 4-H')}&geo=${region === 'WORLD' ? '' : region}&q=${encodeURIComponent(query)}&gprop=youtube`;
}
/** Conservative candidate extraction. Never treat the result as a verified film identity. */
export function extractTitle(query: string): string | null {
  const title = query.normalize('NFKC')
    .replace(/\b(?:full\s+movie|new\s+movie|latest\s+movie|movie\s+review|movie\s+explained|movie\s+trailer|full\s+film|hindi\s+dubbed|dubbed\s+in\s+hindi)\b/gi, ' ')
    .replace(/\b(?:in\s+)?(?:hindi|english|tamil|telugu|marathi|bengali|malayalam|kannada|urdu)\s*$/gi, '')
    .replace(/\b(?:movie|review|trailer|explained|full|hd|4k|download|watch|online)\b/gi, ' ')
    .replace(/(?:फुल मूवी|हिंदी में|पूर्ण चित्रपट|সম্পূর্ণ সিনেমা|முழு திரைப்படம்|పూర్తి సినిమా)/g, ' ')
    .replace(/[|:–—_-]+/g, ' ').replace(/\s+/g, ' ').trim();
  if (title.length < 2 || /^(?:new|latest|hindi|bollywood|hollywood|south|south indian|web series|new web series|pakistani|urdu|korean|japanese|chinese|gujarati|punjabi|bhojpuri|odia|assamese|international|\d+)$/i.test(title)) return null;
  return title;
}
/** RFC4180-style CSV reader including quoted commas/newlines and escaped quotes. */
export function csvRows(text: string): string[][] {
  const rows: string[][] = []; let row: string[] = []; let cell = ''; let quoted = false;
  text = text.replace(/^\uFEFF/, '');
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (c === '"') {
      if (quoted && text[i + 1] === '"') { cell += '"'; i++; } else quoted = !quoted;
    } else if (c === ',' && !quoted) { row.push(cell.trim()); cell = ''; }
    else if ((c === '\n' || c === '\r') && !quoted) {
      if (c === '\r' && text[i + 1] === '\n') i++;
      row.push(cell.trim()); if (row.some(Boolean)) rows.push(row); row = []; cell = '';
    } else cell += c;
  }
  if (quoted) throw new Error('CSV contains an unclosed quoted field.');
  row.push(cell.trim()); if (row.some(Boolean)) rows.push(row);
  return rows;
}
function stableHash(value: string): string {
  let hash = 2166136261;
  for (let i = 0; i < value.length; i++) hash = Math.imul(hash ^ value.charCodeAt(i), 16777619);
  return (hash >>> 0).toString(36);
}
export function parseImport(text: string, context: ImportContext): Trend[] {
  if (text.length > 5_000_000) throw new Error('Import is larger than 5 MB. Split the file first.');
  if (!context.seed.trim()) throw new Error('Enter the Google Trends seed query.');
  const date = Date.parse(context.collectedAt);
  if (!Number.isFinite(date) || date > Date.now() + 300000) throw new Error('Enter a valid collection date, not in the future.');
  if (!['IN','PK','WORLD'].includes(context.region) || !['24h','4h'].includes(context.range)) throw new Error('Unsupported region or time range.');
  const rows = csvRows(text);
  if (rows.some(row => /^(?:time|day|hour|date)$/i.test(row[0]))) {
    throw new Error('No specific query rows: this appears to be interest-over-time data. Export Related queries instead.');
  }
  let mode = context.kind; let sawSections = false; let selectedSection = false;
  const batchId = `${context.region}-${context.range}-${context.kind}-${stableHash(context.seed.trim().toLowerCase())}-${new Date(date).toISOString()}`;
  const result: Trend[] = [];
  const seen = new Set<string>();
  for (const row of rows) {
    const first = row[0].toLowerCase();
    if (first === 'top' || first === 'rising') {
      sawSections = true; mode = first; selectedSection = mode === context.kind; continue;
    }
    if (sawSections && !selectedSection) continue;
    if (row.length < 2 || /^(?:query|search term|topic|category|country|region|time|day|hour|date)/i.test(first)) continue;
    // Trends exports may include Query,Value or rank,Query,Value.
    const offset = /^\d+$/.test(row[0]) && row.length >= 3 ? 1 : 0;
    const query = row[offset].trim(); const raw = (row[offset + 1] ?? '').replace(/,/g, '').trim();
    if (/^\d{4}[-/]\d{2}[-/]\d{2}/.test(query)) continue;
    const breakout = /^breakout$/i.test(raw);
    const numeric = Number(raw.replace(/[%+]/g, ''));
    if (!breakout && (!raw || !Number.isFinite(numeric))) continue;
    const title = extractTitle(query); if (!title) continue;
    if (mode === 'top' && (breakout || numeric < 0 || numeric > 100 || raw.includes('%'))) throw new Error('Top-query scores must be relative values from 0 to 100. Select Rising for growth percentages or Breakout.');
    const key = query.normalize('NFKC').toLowerCase();
    if (seen.has(key)) continue; seen.add(key);
    result.push({
      id: `${batchId}-${stableHash(key)}`, title, query, region: context.region, range: context.range,
      language: 'Unknown', searchLanguage: 'Unknown', breakout, batchId,
      sourceUrl: trendsUrl(context.seed, context.region, context.range),
      collectedAt: new Date(date).toISOString(), firstDetected: new Date(date).toISOString(),
      confidence: 'user-imported', verified: false,
      ...(mode === 'top' ? { score: numeric } : breakout ? {} : { growth: numeric }),
    });
  }
  if (!result.length) throw new Error('No specific movie candidates found. Import the Related queries CSV (Top or Rising), not interest-over-time data. Keep the original query and value columns.');
  const ranked = result.sort((a, b) => Number(b.breakout) - Number(a.breakout) || (b.score ?? b.growth ?? -Infinity) - (a.score ?? a.growth ?? -Infinity));
  return ranked.map((t, index) => ({ ...t, rank: index + 1 }));
}
export function mergeTrends(existing: Trend[], incoming: Trend[]): Trend[] {
  // Only exact query identity in the same region/range is used for observation history.
  // This is deliberately NOT an assertion that two phrases identify the same film.
  const added = incoming.filter(t => !existing.some(e => e.id === t.id)).map(t => {
    const earlier = existing.filter(e => e.query.normalize('NFKC').toLowerCase() === t.query.normalize('NFKC').toLowerCase() &&
      e.region === t.region && e.range === t.range && e.collectedAt < t.collectedAt)
      .sort((a, b) => b.collectedAt.localeCompare(a.collectedAt));
    return { ...t, firstDetected: earlier.at(-1)?.firstDetected ?? t.firstDetected };
  });
  // Scores are independently normalized; no fabricated growth or previous rank is inferred.
  return [...existing, ...added].sort((a, b) => b.collectedAt.localeCompare(a.collectedAt));
}
export function exportCsv(trends: Trend[]): string {
  const fields: (keyof Trend)[] = ['title','query','region','range','language','searchLanguage','year','score','growth','breakout','rank','previousRank','batchId','collectedAt','firstDetected','sourceUrl','confidence','verified'];
  const escape = (value: unknown) => {
    let s = value === undefined ? '' : String(value);
    if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`;
    return `"${s.replace(/"/g, '""')}"`;
  };
  return [fields.join(','), ...trends.map(t => fields.map(f => escape(t[f])).join(','))].join('\r\n');
}
