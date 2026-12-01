import React, { useMemo, useState } from 'react';
import { ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { Feather } from '@expo/vector-icons';
import type { Region, TimeRange, Trend } from '@/services/model';
import { useColors } from '@/hooks/useColors';
import { REGION_LABEL, REGIONS, ago, fmtDate, usePulse } from '@/context/PulseContext';
import { Badge, Body, Button, Card, Chip, Empty, F, H, PressScale, PulseMark, Screen, SectionLabel, Segmented, Skeleton } from '@/components/ui';
import { TrendRow, go } from '@/components/TrendRow';

type Ranking = 'all' | 'top' | 'rising' | 'breakout';

export default function Dashboard() {
  const c = useColors();
  const { data, loading, error, reload } = usePulse();
  const [region, setRegion] = useState<Region>('IN');
  const [range, setRange] = useState<TimeRange>('24h');
  const [ranking, setRanking] = useState<Ranking>('all');
  const [lang, setLang] = useState<string>('all');
  const [q, setQ] = useState('');
  const [batch, setBatch] = useState<string | null>(null);

  const scoped = useMemo(() => (data?.trends ?? []).filter((t) => t.region === region && t.range === range), [data, region, range]);

  const batches = useMemo(() => {
    const m = new Map<string, { id: string; at: string; count: number }>();
    for (const t of scoped) {
      const b = m.get(t.batchId);
      if (b) b.count++;
      else m.set(t.batchId, { id: t.batchId, at: t.collectedAt, count: 1 });
    }
    return [...m.values()].sort((a, b) => b.at.localeCompare(a.at));
  }, [scoped]);

  const activeBatch = batches.find((b) => b.id === batch) ?? batches[0];
  const automaticBatch = scoped.some(t => t.batchId === activeBatch?.id && t.confidence === 'provider-reported');
  const languages = useMemo(() => [...new Set(scoped.map((t) => t.language || 'unknown'))], [scoped]);

  const list = useMemo(() => {
    let l: Trend[] = scoped.filter((t) => t.batchId === activeBatch?.id);
    if (ranking === 'top') l = l.filter((t) => t.score != null);
    if (ranking === 'rising') l = l.filter((t) => t.growth != null || t.breakout);
    if (ranking === 'breakout') l = l.filter((t) => t.breakout);
    if (lang !== 'all') l = l.filter((t) => (t.language || 'unknown') === lang);
    if (q.trim()) l = l.filter((t) => t.query.toLowerCase().includes(q.trim().toLowerCase()));
    return [...l].sort((a, b) => (a.rank ?? 1e9) - (b.rank ?? 1e9));
  }, [scoped, activeBatch, ranking, lang, q]);

  const staleHours = range === '4h' ? 4 : 24;
  const stale = activeBatch ? Date.now() - new Date(activeBatch.at).getTime() > staleHours * 3600_000 : false;
  const total = data?.trends.length ?? 0;

  return (
    <Screen eyebrow="Movie Pulse" title="YouTube search signals" right={<PulseMark />}>
      <Segmented
        options={REGIONS.map((r) => ({ value: r, label: REGION_LABEL[r] }))}
        value={region}
        onChange={(v) => { setRegion(v); setBatch(null); }}
      />
      <View style={{ height: 10 }} />
      <Segmented
        options={[{ value: '24h' as TimeRange, label: 'Past 24 hours' }, { value: '4h' as TimeRange, label: 'Past 4 hours' }]}
        value={range}
        onChange={(v) => { setRange(v); setBatch(null); }}
      />
      <Button small variant="ghost" label="Across regions" icon="globe" onPress={() => go('/overview')} style={{ marginTop: 10, alignSelf: 'flex-start' }} />

      <Card tone="amber" style={{ marginTop: 16, flexDirection: 'row', gap: 12, alignItems: 'flex-start' }}>
        <Feather name="lock" size={16} color={c.primary} style={{ marginTop: 2 }} />
        <View style={{ flex: 1 }}>
          <H style={{ fontSize: 14 }}>Trial-capped automatic collection</H>
          <Body muted style={{ fontSize: 12.5, lineHeight: 18, marginTop: 2 }}>
            Configure SearchApi in Monitor on Android. Each cycle checks one rotating seed, with 24-hour results first. Provider data and movie identities are not independently verified. Manual imports remain optional.
          </Body>
        </View>
      </Card>

      {error ? (
        <Card tone="red" style={{ marginTop: 12 }}>
          <Body>Local storage problem: {error}</Body>
          <Button small variant="ghost" label="Retry" icon="refresh-cw" onPress={reload} style={{ marginTop: 10, alignSelf: 'flex-start' }} />
        </Card>
      ) : null}

      {loading ? (
        <View style={{ marginTop: 20 }}><Skeleton /><Skeleton /><Skeleton /></View>
      ) : total === 0 ? (
        <View style={{ marginTop: 22 }}>
          <View style={[st.hero, { borderColor: c.border, backgroundColor: c.card }]}>
            <Text style={[st.heroKicker, { color: c.primary }]}>START HERE</Text>
            <Text style={[st.heroTitle, { color: c.foreground }]}>Collect your first device snapshot.</Text>
            <Body muted style={{ marginTop: 8 }}>
              On Android, save your free SearchApi key in Monitor and run a capped collection. No development server is used for provider requests. Native operation still needs physical-device verification.
            </Body>
            <View style={{ gap: 10, marginTop: 18 }}>
              {['Save your trial key securely on Android', 'Check the 24-request device budget', 'Scan now or explicitly start hourly work'].map((s, i) => (
                <View key={s} style={{ flexDirection: 'row', gap: 12, alignItems: 'center' }}>
                  <View style={[st.step, { borderColor: c.primary }]}><Text style={[st.stepN, { color: c.primary }]}>{i + 1}</Text></View>
                  <Body style={{ flex: 1 }}>{s}</Body>
                </View>
              ))}
            </View>
            <Button label="Configure automatic monitoring" icon="activity" onPress={() => go('/monitor')} style={{ marginTop: 22 }} />
            <Button variant="ghost" label="Read the setup guide" icon="book-open" onPress={() => go('/guide')} style={{ marginTop: 10 }} />
          </View>
        </View>
      ) : (
        <>
          {batches.length === 0 ? (
            <View style={{ marginTop: 22 }}>
              <Empty
                icon="inbox"
                title={`Nothing for ${REGION_LABEL[region]} · ${range}`}
                body="No stored snapshot for this region/window. Select the region in Settings, then collect on Android."
                action={<Button small label="Open Monitor" icon="activity" onPress={() => go('/monitor')} />}
              />
            </View>
          ) : (
            <>
              <SectionLabel right={<Text style={{ fontFamily: F.r, fontSize: 12, color: c.mutedForeground }}>{batches.length} batch{batches.length > 1 ? 'es' : ''}</Text>}>Snapshot</SectionLabel>
              {batches.length > 1 ? (
                <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8, paddingBottom: 10 }}>
                  {batches.map((b) => (
                    <Chip key={b.id} label={`${fmtDate(b.at)} · ${b.count}`} active={b.id === activeBatch?.id} onPress={() => setBatch(b.id)} />
                  ))}
                </ScrollView>
              ) : null}
              {activeBatch ? (
                <View style={[st.meta, { backgroundColor: c.card, borderColor: stale ? 'rgba(233,196,106,0.4)' : c.border }]}>
                  <Feather name={stale ? 'alert-triangle' : 'clock'} size={15} color={stale ? c.warning : c.accent} />
                  <View style={{ flex: 1 }}>
                    <Text style={{ fontFamily: F.m, fontSize: 13, color: c.foreground }}>Collected {fmtDate(activeBatch.at)} · {ago(activeBatch.at)}</Text>
                    <Text style={{ fontFamily: F.r, fontSize: 12, color: stale ? c.warning : c.mutedForeground, marginTop: 2 }}>
                      {stale ? `Stale: older than the ${range} window it describes. Collect a current snapshot.` : automaticBatch ? 'Top ranks only; Rising queries are not assigned a fabricated combined rank.' : 'Ranks are only compared within this batch.'}
                    </Text>
                  </View>
                </View>
              ) : null}

              <View style={[st.search, { backgroundColor: c.muted, borderColor: c.border }]}>
                <Feather name="search" size={16} color={c.mutedForeground} />
                <TextInput value={q} onChangeText={setQ} placeholder="Search queries in this batch" placeholderTextColor={c.mutedForeground} style={[st.input, { color: c.foreground }]} />
                {q ? <PressScale onPress={() => setQ('')}><Feather name="x" size={16} color={c.mutedForeground} /></PressScale> : null}
              </View>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8, paddingVertical: 12 }}>
                {(['all', 'top', 'rising', 'breakout'] as Ranking[]).map((r) => (
                  <Chip key={r} label={r === 'all' ? 'All' : r === 'top' ? 'Top' : r === 'rising' ? 'Rising' : 'Breakout'} active={ranking === r} onPress={() => setRanking(r)} />
                ))}
                <View style={{ width: 1, backgroundColor: c.border, marginHorizontal: 4 }} />
                <Chip label="Any language" icon="globe" active={lang === 'all'} onPress={() => setLang('all')} />
                {languages.map((l) => <Chip key={l} label={l} active={lang === l} onPress={() => setLang(l)} />)}
              </ScrollView>

              {list.length === 0 ? (
                <Empty icon="filter" title="No matches" body="Nothing in this batch matches the current filters." />
              ) : (
                list.map((t, i) => <TrendRow key={t.id} t={t} rank={t.rank ?? (t.confidence === 'user-imported' ? i + 1 : undefined)} />)
              )}
              <View style={{ flexDirection: 'row', gap: 6, marginTop: 10, flexWrap: 'wrap' }}>
                <Badge label={automaticBatch ? 'SearchApi reported' : 'user-imported'} icon="user-check" />
                <Badge label="not independently verified" tone="amber" icon="shield-off" />
              </View>
              <Button variant="ghost" label="Open automatic Monitor" icon="activity" onPress={() => go('/monitor')} style={{ marginTop: 18 }} />
            </>
          )}
        </>
      )}
    </Screen>
  );
}

const st = StyleSheet.create({
  hero: { borderWidth: 1, borderRadius: 20, padding: 22 },
  heroKicker: { fontFamily: F.s, fontSize: 11, letterSpacing: 2 },
  heroTitle: { fontFamily: F.b, fontSize: 24, letterSpacing: -0.7, marginTop: 8, lineHeight: 30 },
  step: { width: 26, height: 26, borderRadius: 13, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  stepN: { fontFamily: F.s, fontSize: 12 },
  meta: { flexDirection: 'row', gap: 10, alignItems: 'flex-start', padding: 12, borderRadius: 12, borderWidth: 1, marginBottom: 12 },
  search: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 14, borderRadius: 12, borderWidth: 1 },
  input: { flex: 1, fontFamily: F.r, fontSize: 14.5, paddingVertical: 12 },
});
