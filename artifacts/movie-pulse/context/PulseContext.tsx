import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { AppState } from 'react-native';
import type { AppData, Keyword, Region, ScanLog, Settings, Trend } from '@/services/model';
import { loadData, mutateData, validateData } from '@/services/store';
import { mergeTrends } from '@/services/provider';
import { notifyImported } from '@/services/device';

type Ctx = {
  data: AppData | null;
  loading: boolean;
  error: string | null;
  reload: () => void;
  monitoringRequested: boolean;
  setMonitoringRequested: (v: boolean) => void;
  importTrends: (incoming: Trend[], note: string) => Promise<number>;
  toggleWatch: (query: string) => void;
  isWatched: (query: string) => boolean;
  addKeyword: (term: string, priority: number) => void;
  updateKeyword: (id: string, patch: Partial<Keyword>) => void;
  removeKeyword: (id: string) => void;
  addLog: (log: Omit<ScanLog, 'id' | 'at'>) => void;
  clearHistory: () => void;
  clearLogs: () => void;
  updateSettings: (patch: Partial<Settings>) => void;
  restore: (data: AppData) => Promise<void>;
};

const PulseContext = createContext<Ctx | null>(null);

export const uid = () => `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
export const norm = (q: string) => q.trim().toLowerCase();

export function PulseProvider({ children }: { children: React.ReactNode }) {
  const [data, setData] = useState<AppData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [monitoringRequested, setMonitoringRequested] = useState(false);
  const dataRef = useRef<AppData | null>(null);
  dataRef.current = data;

  const reload = useCallback(() => {
    setLoading(true);
    setError(null);
    loadData()
      .then((d) => setData(d))
      .catch((e: unknown) => {
        setError(e instanceof Error ? e.message : 'Could not open local storage');
        setData(null);
      })
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    reload();
    const listener = AppState.addEventListener('change', state => { if (state === 'active') reload(); });
    return () => listener.remove();
  }, [reload]);

  const commit = useCallback((fn: (d: AppData) => AppData, strict = false) => {
    const cur = dataRef.current;
    if (!cur) {
      if (strict) return Promise.reject(new Error('Local storage is unavailable. Retry opening storage first.'));
      return Promise.resolve();
    }
    return mutateData(fn).then(next => {
      dataRef.current = next;
      setData(next);
    }).catch((e: unknown) => {
      setError(e instanceof Error ? e.message : 'Save failed');
      if (strict) {
        throw e;
      }
    });
  }, []);

  const addLog = useCallback(
    (log: Omit<ScanLog, 'id' | 'at'>) =>
      commit((d) => ({ ...d, logs: [{ ...log, id: uid(), at: new Date().toISOString() }, ...d.logs].slice(0, 300) })),
    [commit],
  );

  const importTrends = useCallback(
    async (incoming: Trend[], note: string) => {
      const cur = dataRef.current;
      if (!cur) throw new Error('Local storage is unavailable. Retry before importing.');
      const previous = cur.trends;
      const merged = mergeTrends(previous, incoming);
      await commit((d) => ({
        ...d,
        trends: merged,
        logs: [
          {
            id: uid(),
            at: new Date().toISOString(),
            status: 'success' as const,
            message: note,
            checked: incoming.length,
            discovered: Math.max(0, merged.length - previous.length),
          },
          ...d.logs,
        ].slice(0, 300),
      }), true);
      try {
        await notifyImported(incoming, previous, cur.settings);
      } catch (e) {
        addLog({ status: 'error', message: `Import saved, but notification failed: ${e instanceof Error ? e.message : 'Unknown notification error'}`, checked: 0, discovered: 0 });
      }
      return incoming.length;
    },
    [commit, addLog],
  );

  const value = useMemo<Ctx>(
    () => ({
      data,
      loading,
      error,
      reload,
      monitoringRequested,
      setMonitoringRequested,
      importTrends,
      addLog,
      toggleWatch: (q) =>
        commit((d) => {
          const k = norm(q);
          const has = d.watchlist.some((w) => norm(w) === k);
          return { ...d, watchlist: has ? d.watchlist.filter((w) => norm(w) !== k) : [q, ...d.watchlist] };
        }),
      isWatched: (q) => !!data?.watchlist.some((w) => norm(w) === norm(q)),
      addKeyword: (term, priority) =>
        commit((d) => ({ ...d, keywords: [...d.keywords, { id: uid(), term: term.trim(), enabled: true, priority }] })),
      updateKeyword: (id, patch) =>
        commit((d) => ({ ...d, keywords: d.keywords.map((k) => (k.id === id ? { ...k, ...patch } : k)) })),
      removeKeyword: (id) => commit((d) => ({ ...d, keywords: d.keywords.filter((k) => k.id !== id) })),
      clearHistory: () => commit((d) => ({ ...d, trends: [] })),
      clearLogs: () => commit((d) => ({ ...d, logs: [] })),
      updateSettings: (patch) => commit((d) => ({ ...d, settings: { ...d.settings, ...patch } })),
      restore: (next) => commit(() => validateData(next), true),
    }),
    [data, loading, error, reload, monitoringRequested, importTrends, addLog, commit],
  );

  return <PulseContext.Provider value={value}>{children}</PulseContext.Provider>;
}

export function usePulse() {
  const c = useContext(PulseContext);
  if (!c) throw new Error('usePulse must be used within PulseProvider');
  return c;
}

export const REGION_LABEL: Record<Region, string> = { IN: 'India', WORLD: 'Worldwide', PK: 'Pakistan' };
export const REGIONS: Region[] = ['IN', 'WORLD', 'PK'];

export function ago(iso: string) {
  const t = new Date(iso).getTime();
  if (Number.isNaN(t)) return 'unknown time';
  const m = Math.round((Date.now() - t) / 60000);
  if (m < 1) return 'just now';
  if (m < 60) return `${m}m ago`;
  const h = Math.round(m / 60);
  if (h < 48) return `${h}h ago`;
  return `${Math.round(h / 24)}d ago`;
}

export function fmtDate(iso: string) {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleString(undefined, { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
}
