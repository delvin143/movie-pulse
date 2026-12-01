import React, { useMemo, useState } from 'react';
import { Text, View } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { useColors } from '@/hooks/useColors';
import { REGION_LABEL, fmtDate, usePulse } from '@/context/PulseContext';
import { exportCsv } from '@/services/provider';
import { shareText } from '@/services/device';
import { Body, Button, Card, Empty, F, Screen, SectionLabel, confirm } from '@/components/ui';
import { go } from '@/components/TrendRow';

export default function History() {
  const c = useColors();
  const { data, clearHistory, clearLogs } = usePulse();
  const [msg, setMsg] = useState<string | null>(null);
  const batches = useMemo(() => {
    const m = new Map<string, { id: string; at: string; region: string; range: string; n: number; first: string }>();
    for (const t of data?.trends ?? []) {
      const b = m.get(t.batchId);
      if (b) b.n++;
      else m.set(t.batchId, { id: t.batchId, at: t.collectedAt, region: REGION_LABEL[t.region], range: t.range, n: 1, first: t.id });
    }
    return [...m.values()].sort((a, b) => b.at.localeCompare(a.at));
  }, [data]);

  return (
    <Screen header={false} tab={false}>
      <View style={{ flexDirection: 'row', gap: 10 }}>
        <Button style={{ flex: 1 }} variant="ghost" icon="file-text" label="Export CSV" disabled={!data?.trends.length} onPress={() => data && shareText(exportCsv(data.trends), 'movie-pulse-history.csv').then(() => setMsg('Exported')).catch(() => setMsg('Export failed'))} />
        <Button style={{ flex: 1 }} variant="danger" icon="trash-2" label="Clear" disabled={!data?.trends.length && !data?.logs.length} onPress={() => confirm('Clear history', 'Delete all imported trends and activity logs from this device? Keywords, watchlist and settings stay.', () => { clearHistory(); clearLogs(); setMsg('History cleared'); })} />
      </View>
      {msg ? <Body muted style={{ marginTop: 8, fontSize: 12 }}>{msg}</Body> : null}

      <SectionLabel>Import batches</SectionLabel>
      {batches.length === 0 ? <Empty icon="clock" title="No imports yet" body="Each saved import becomes a batch you can revisit offline." action={<Button small label="Import" icon="download" onPress={() => go('/import')} />} /> : batches.map((b) => (
        <Card key={b.id} style={{ marginBottom: 8, padding: 14 }}>
          <Text style={{ fontFamily: F.s, fontSize: 14.5, color: c.foreground }}>{b.region} · {b.range}</Text>
          <Text style={{ fontFamily: F.r, fontSize: 12.5, color: c.mutedForeground, marginTop: 3 }}>{fmtDate(b.at)} · {b.n} rows</Text>
        </Card>
      ))}

      <SectionLabel>Activity log</SectionLabel>
      {(data?.logs ?? []).map((l) => (
        <View key={l.id} style={{ flexDirection: 'row', gap: 10, paddingVertical: 10, borderBottomWidth: 1, borderColor: c.border }}>
          <Feather name={l.status === 'success' ? 'check' : l.status === 'error' ? 'x' : 'lock'} size={14} color={l.status === 'success' ? c.accent : l.status === 'error' ? c.destructive : c.warning} />
          <View style={{ flex: 1 }}>
            <Text style={{ fontFamily: F.r, fontSize: 13, color: c.secondaryForeground }}>{l.message}</Text>
            <Text style={{ fontFamily: F.r, fontSize: 11.5, color: c.mutedForeground, marginTop: 2 }}>{fmtDate(l.at)} · {l.status} · checked {l.checked} · new {l.discovered}</Text>
          </View>
        </View>
      ))}
      {(data?.logs ?? []).length === 0 ? <Body muted>No activity.</Body> : null}
    </Screen>
  );
}
