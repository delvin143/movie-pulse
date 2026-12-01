import { Platform } from 'react-native';
import { networkStatus, notifyAutomatic } from './device';
import { loadData, mutateData } from './store';
import { mergeTrends } from './provider';
import { parseAutomatic, planCycle, reserveState, TRIAL_REQUEST_CAP } from './automatic';
import { getMonitor, readKey, updateMonitor } from './monitor-storage';

const uid = () => `${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}`;
export async function runMonitoring(origin: 'foreground' | 'background'): Promise<string> {
  if (Platform.OS !== 'android') throw new Error('This monitoring trial is Android-only.');
  const state = await getMonitor();
  if (origin === 'background' && !state.enabled) return 'Monitoring is paused.';
  if (state.used >= TRIAL_REQUEST_CAP) throw new Error('The 24-request device trial cap has been reached. No paid upgrade will occur.');
  const key = await readKey();
  if (!key) throw new Error('Save your SearchApi trial key on this Android device first.');
  if (!(await networkStatus()).connected) throw new Error('No usable internet connection. No request was reserved.');
  const token = uid();
  await updateMonitor(s => {
    if (s.leaseToken && s.leaseUntil > Date.now()) throw new Error('A collection cycle is already running.');
    if (origin === 'background' && !s.enabled) throw new Error('Monitoring was paused.');
    return { ...s, leaseToken: token, leaseUntil: Date.now() + 300000, lastError: null, cancelRequested: false };
  });
  let completed = 0;
  let failed = 0;
  let saved = 0;
  const redact = (error: unknown) => (error instanceof Error ? error.message : 'Collection failed').split(key).join('[REDACTED]').slice(0, 600);
  try {
    const initial = await loadData();
    const current = await getMonitor();
    const scopes = planCycle(initial, current.cursor);
    const cycle = uid();
    for (const scope of scopes) {
      const before = await getMonitor();
      if (before.leaseToken !== token || before.cancelRequested || (origin === 'background' && !before.enabled)) break;
      if (before.used >= TRIAL_REQUEST_CAP) {
        await updateMonitor(s => ({ ...s, enabled: false, lastError: 'Device trial request cap reached.' }));
        break;
      }
      let reserved = false;
      try {
        if (!(await networkStatus()).connected) throw new Error('Connection lost. Waiting until a later cycle; no retry loop.');
        // Persist consumption BEFORE any network attempt. Timeouts/errors are
        // counted conservatively; process death cannot refund or bypass the cap.
        await updateMonitor(s => reserveState(s, token, Date.now()));
        reserved = true;
        const controller = new AbortController();
        const timer = setTimeout(() => controller.abort(), 25000);
        let response: Response;
        let body: unknown;
        try {
          const query = new URLSearchParams({
            engine: 'google_trends', data_type: 'RELATED_QUERIES', q: scope.seed,
            gprop: 'youtube', time: scope.range === '24h' ? 'now 1-d' : 'now 4-H',
            geo: scope.region === 'WORLD' ? '' : scope.region,
          });
          response = await fetch(`https://www.searchapi.io/api/v1/search?${query}`, {
            headers: { Authorization: `Bearer ${key}`, Accept: 'application/json' },
            signal: controller.signal, redirect: 'error',
          });
          if (!response.ok) {
            // Never log the untrusted body or credentials.
            if ([401, 402, 403, 429].includes(response.status)) {
              await updateMonitor(s => ({ ...s, enabled: false }));
            }
            throw new Error(`Provider HTTP ${response.status}. ${[401, 402, 403, 429].includes(response.status) ? 'Monitoring paused; check access/quota. No paid upgrade.' : 'No automatic retry.'}`);
          }
          body = await response.json();
        } finally { clearTimeout(timer); }
        const at = new Date().toISOString();
        const incoming = parseAutomatic(body, scope, at, `searchapi-${cycle}-${scope.region}-${scope.range}`);
        let previous: import('./model').Trend[] = [];
        await mutateData(d => {
          previous = d.trends;
          return {
            ...d, trends: mergeTrends(d.trends, incoming),
            logs: [{
              id: uid(), at, status: 'success' as const, checked: 1, discovered: incoming.length,
              message: `SearchApi ${origin}: ${scope.region} ${scope.range} · seed "${scope.seed}" · ${incoming.length} candidate queries. Provider-reported YouTube data; film identity unverified.`,
            }, ...d.logs].slice(0, 300),
          };
        });
        completed++;
        saved += incoming.length;
        await updateMonitor(s => ({ ...s, lastSuccess: at }));
        try {
          // Read current notification choices, not those cached at cycle start.
          await notifyAutomatic(incoming, previous, (await loadData()).settings);
        } catch (error) {
          await mutateData(d => ({
            ...d, logs: [{ id: uid(), at, status: 'error' as const, checked: 0, discovered: 0,
              message: `Results saved; notification failed: ${redact(error)}` }, ...d.logs].slice(0, 300),
          }));
        }
      } catch (error) {
        failed++;
        const message = redact(error);
        await updateMonitor(s => ({ ...s, lastError: message }));
        await mutateData(d => ({
          ...d, logs: [{
            id: uid(), at: new Date().toISOString(), status: 'error' as const, checked: reserved ? 1 : 0, discovered: 0,
            message: `SearchApi ${origin}: ${scope.region} ${scope.range} · ${message}`,
          }, ...d.logs].slice(0, 300),
        }));
        const after = await getMonitor();
        if (!reserved || (!after.enabled && origin === 'background') || /HTTP (401|402|403|429)/.test(message)) break;
      }
    }
    await updateMonitor(s => ({
      ...s, cursor: s.cursor + 1, enabled: s.used >= TRIAL_REQUEST_CAP ? false : s.enabled,
    }));
    const result = `${completed} scopes saved, ${failed} failed; ${saved} candidate queries. No retries.`;
    if (!completed && failed) throw new Error(result);
    return result;
  } catch (error) {
    await updateMonitor(s => ({ ...s, lastError: redact(error) }));
    throw new Error(redact(error));
  } finally {
    await updateMonitor(s => s.leaseToken === token ? { ...s, leaseToken: null, leaseUntil: 0 } : s);
  }
}
