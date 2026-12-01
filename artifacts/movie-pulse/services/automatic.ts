import type { AppData, Region, TimeRange, Trend } from './model';
import { extractTitle, trendsUrl } from './provider';

export const TRIAL_REQUEST_CAP = 24;
export const TASK_NAME = 'movie-pulse-searchapi-hourly-v1';
export type Scope = { region: Region; range: TimeRange; seed: string };
export interface MonitorState {
  enabled: boolean; used: number; cursor: number;
  cancelRequested?: boolean;
  leaseToken: string | null; leaseUntil: number;
  lastAttempt: string | null; lastSuccess: string | null; lastError: string | null;
}
export const emptyMonitor = (): MonitorState => ({
  enabled: false, used: 0, cursor: 0, leaseToken: null, leaseUntil: 0,
  lastAttempt: null, lastSuccess: null, lastError: null,
});
export function planCycle(data: AppData, cursor: number): Scope[] {
  const seeds = data.keywords.filter(k => k.enabled).sort((a, b) => a.priority - b.priority || a.id.localeCompare(b.id));
  if (!seeds.length) throw new Error('Enable at least one seed keyword.');
  const regions = [...new Set(data.settings.regions)];
  if (!regions.length) throw new Error('Select at least one monitoring region in Settings.');
  const seed = seeds[cursor % seeds.length].term;
  // One rotating seed per cycle: all selected 24-hour scopes before 4-hour ones.
  return (['24h', '4h'] as TimeRange[]).flatMap(range => regions.map(region => ({ region, range, seed })));
}
export function reserveState(state: MonitorState, token: string, now: number): MonitorState {
  if (state.leaseToken !== token || state.leaseUntil <= now) throw new Error('Monitoring lease expired; request blocked.');
  if (state.cancelRequested) throw new Error('Monitoring was paused; request blocked.');
  if (state.used >= TRIAL_REQUEST_CAP) throw new Error('The 24-request device trial cap has been reached.');
  return { ...state, used: state.used + 1, lastAttempt: new Date(now).toISOString() };
}
export function popularKey(t: Trend): string {
  return `${t.region}:${t.range}:${t.query.normalize('NFKC').trim().toLowerCase()}`;
}

type QueryRow = { query?: unknown; position?: unknown; value?: unknown; values?: unknown; extracted_value?: unknown; link?: unknown };
type Payload = {
  error?: unknown; errors?: unknown;
  search_parameters?: Record<string, unknown>;
  related_queries?: { top?: QueryRow[]; rising?: QueryRow[] };
};
export function parseAutomatic(payload: unknown, scope: Scope, at: string, batchId: string): Trend[] {
  if (!payload || typeof payload !== 'object') throw new Error('Provider response is not an object.');
  const body = payload as Payload;
  if (body.error || body.errors) throw new Error('Provider reported an error. No results saved for this scope.');
  const p = body.search_parameters;
  if (p?.engine !== 'google_trends' || p.gprop !== 'youtube' || p.data_type !== 'RELATED_QUERIES' ||
    p.q !== scope.seed || (p.geo ?? '') !== (scope.region === 'WORLD' ? '' : scope.region) ||
    p.time !== (scope.range === '24h' ? 'now 1-d' : 'now 4-H')) {
    throw new Error('Provider scope mismatch: expected YouTube related queries in the requested region/window.');
  }
  if (!body.related_queries || !Array.isArray(body.related_queries.top) || !Array.isArray(body.related_queries.rising)) {
    throw new Error('Provider omitted Top or Rising query arrays; no fabricated replacement was created.');
  }
  const rows = new Map<string, Trend>();
  for (const kind of ['top', 'rising'] as const) {
    for (const row of body.related_queries[kind]!) {
      if (typeof row?.query !== 'string' || row.query.length > 1000) continue;
      const query = row.query.trim();
      const title = extractTitle(query);
      if (!title) continue;
      const displayed = String(row.value ?? row.values ?? '').replace(/,/g, '').trim();
      const breakout = kind === 'rising' && /^breakout$/i.test(displayed);
      const numeric = displayed && !breakout ? Number(displayed.replace(/[%+]/g, '')) : NaN;
      if (!breakout && (!Number.isFinite(numeric) || numeric < 0 || (kind === 'top' && (numeric > 100 || displayed.includes('%'))))) continue;
      const identity = query.normalize('NFKC').toLowerCase();
      const previous = rows.get(identity);
      let providerSourceUrl: string | undefined;
      if (typeof row.link === 'string') {
        try {
          const link = new URL(row.link);
          if (link.protocol === 'https:' && link.hostname === 'trends.google.com') providerSourceUrl = link.toString();
        } catch { /* Omit an invalid untrusted source link, never promote it. */ }
      }
      const trend: Trend = previous ?? {
        id: `${batchId}:${encodeURIComponent(identity)}`, title, query,
        region: scope.region, range: scope.range, language: 'Unknown', searchLanguage: 'Unknown',
        breakout: false, batchId, sourceUrl: trendsUrl(scope.seed, scope.region, scope.range),
        collectedAt: at, firstDetected: at, confidence: 'provider-reported', verified: false,
        provider: 'searchapi', seed: scope.seed,
      };
      if (kind === 'top') { trend.score = numeric; trend.rank = Number.isInteger(row.position) && Number(row.position) > 0 ? Number(row.position) : undefined; }
      else { trend.breakout = breakout; if (!breakout) trend.growth = numeric; }
      trend.queryKind = previous && previous.queryKind !== kind ? 'top+rising' : kind;
      if (providerSourceUrl) trend.providerSourceUrl = providerSourceUrl;
      rows.set(identity, trend);
    }
  }
  // Keep Top order, then remaining Rising rows in the provider's own order.
  // Never manufacture a single popularity rank mixing normalized index and growth.
  return [...rows.values()];
}
