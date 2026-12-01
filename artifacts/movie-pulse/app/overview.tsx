import React, { useMemo, useState } from 'react';
import { Text, View } from 'react-native';
import type { TimeRange, Trend } from '@/services/model';
import { usePulse, REGION_LABEL, REGIONS, fmtDate } from '@/context/PulseContext';
import { Body, Card, Empty, F, Screen, Segmented, SectionLabel } from '@/components/ui';
import { useColors } from '@/hooks/useColors';

export default function Overview() {
  const { data } = usePulse();
  const colors = useColors();
  const [range, setRange] = useState<TimeRange>('24h');
  const groups = useMemo(() => {
    const latest = new Map<string, string>();
    for (const t of data?.trends ?? []) {
      if (t.range !== range) continue;
      if ((latest.get(t.region) ?? '') < t.collectedAt) latest.set(t.region, t.collectedAt);
    }
    const byQuery = new Map<string, Trend[]>();
    for (const t of data?.trends ?? []) {
      if (t.range !== range || t.collectedAt !== latest.get(t.region)) continue;
      const key = t.query.normalize('NFKC').trim().toLowerCase();
      const list = byQuery.get(key) ?? [];
      if (!list.some(e => e.region === t.region)) list.push(t);
      byQuery.set(key, list);
    }
    return [...byQuery.values()].filter(group => group.length >= 2);
  }, [data, range]);
  return (
    <Screen header={false} tab={false}>
      <Segmented value={range} options={[{ value: '24h' as TimeRange, label: '24 hours' }, { value: '4h' as TimeRange, label: '4 hours' }]} onChange={setRange} />
      <Card style={{ marginTop: 16 }}><Body>Exact query overlap across your latest regional imports. This is not a verified cross-country movie popularity ranking: film identities, observation times and score scales may differ.</Body></Card>
      <SectionLabel>Appearing in multiple regions</SectionLabel>
      {!groups.length ? <Empty icon="globe" title="No regional overlap yet" body="Import matching YouTube Search snapshots for at least two regions. India, Pakistan and Worldwide remain independent." /> : groups.map(group => (
        <Card key={group[0].query} style={{ marginBottom: 12 }}>
          <Text style={{ fontFamily: F.s, color: colors.foreground, fontSize: 16 }}>{group[0].query}</Text>
          {group.map(t => <View key={t.id} style={{ marginTop: 8 }}><Body muted>{REGION_LABEL[t.region]} · {fmtDate(t.collectedAt)} · {t.breakout ? 'Breakout' : t.growth !== undefined ? `${t.growth}% growth` : `${t.score ?? 'unknown'} relative index`}</Body></View>)}
        </Card>
      ))}
      <SectionLabel>Independent coverage</SectionLabel>
      {REGIONS.map(region => <Body key={region} muted style={{ marginBottom: 8 }}>{REGION_LABEL[region]}: {(data?.trends ?? []).filter(t => t.region === region && t.range === range).length} saved observations</Body>)}
    </Screen>
  );
}
