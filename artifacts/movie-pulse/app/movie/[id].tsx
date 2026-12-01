import React, { useMemo, useState } from 'react';
import { Linking, Text, View } from 'react-native';
import { useLocalSearchParams } from 'expo-router';
import { useColors } from '@/hooks/useColors';
import { REGION_LABEL, fmtDate, norm, usePulse } from '@/context/PulseContext';
import { extractTitle, trendsUrl } from '@/services/provider';
import { copyText, shareText } from '@/services/device';
import { Badge, Body, Button, Card, Empty, F, Row, Screen, SectionLabel } from '@/components/ui';

export default function MovieDetail() {
  const c = useColors();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { data, toggleWatch, isWatched } = usePulse();
  const [note, setNote] = useState<string | null>(null);
  const t = data?.trends.find((x) => x.id === decodeURIComponent(String(id)));
  const history = useMemo(() => (t ? (data?.trends ?? []).filter((x) => norm(x.query) === norm(t.query)).sort((a, b) => a.collectedAt.localeCompare(b.collectedAt)) : []), [data, t]);

  if (!data) return <Screen header={false} tab={false}><Body muted>Loading...</Body></Screen>;
  if (!t) return <Screen header={false} tab={false}><Empty icon="search" title="Not found" body="This record is no longer stored. It may have been cleared or pruned by retention." /></Screen>;

  const title = extractTitle(t.query);
  const watched = isWatched(t.query);
  const scored = history.filter((h) => h.score != null && h.range === t.range && h.region === t.region);
  const automatic = t.confidence === 'provider-reported';
  const summary = `${title ?? t.query}\nQuery: ${t.query}\n${REGION_LABEL[t.region]} · ${t.range} · ${t.breakout ? 'Breakout' : t.growth != null ? `+${t.growth}%` : `index ${t.score ?? 'n/a'}`}\nCollected ${fmtDate(t.collectedAt)} (${automatic ? 'SearchApi-reported' : 'user-imported'} Google Trends YouTube Search; not independently verified)\n${t.sourceUrl}`;

  return (
    <Screen header={false} tab={false}>
      <View style={{ flexDirection: 'row', gap: 6, flexWrap: 'wrap' }}>
        <Badge label={title ? 'Candidate title' : 'Unparsed query'} tone="muted" icon="help-circle" />
        <Badge label={automatic ? 'SearchApi reported' : 'user-imported'} tone="amber" />
        {t.breakout ? <Badge label="Breakout" tone="amber" icon="zap" /> : null}
      </View>
      <Text style={{ fontFamily: F.b, fontSize: 28, letterSpacing: -0.8, color: c.foreground, marginTop: 12 }}>{title ?? t.query}</Text>
      <Body muted style={{ marginTop: 4 }}>Search query: “{t.query}”</Body>

      <View style={{ flexDirection: 'row', gap: 10, marginTop: 18 }}>
        <Card style={{ flex: 1 }}><Text style={{ fontFamily: F.r, fontSize: 11.5, color: c.mutedForeground }}>Rank in batch</Text><Text style={{ fontFamily: F.b, fontSize: 24, color: c.primary }}>{t.rank ?? 'n/a'}</Text></Card>
        <Card style={{ flex: 1 }}><Text style={{ fontFamily: F.r, fontSize: 11.5, color: c.mutedForeground }}>{t.growth != null ? 'Growth' : 'Relative index'}</Text><Text style={{ fontFamily: F.b, fontSize: 24, color: c.foreground }}>{t.breakout ? 'Breakout' : t.growth != null ? `+${t.growth}%` : t.score ?? 'n/a'}</Text></Card>
      </View>

      <View style={{ flexDirection: 'row', gap: 10, marginTop: 14 }}>
        <Button style={{ flex: 1 }} variant={watched ? 'teal' : 'primary'} icon="eye" label={watched ? 'Watching' : 'Watch'} onPress={() => toggleWatch(t.query)} />
        <Button style={{ flex: 1 }} variant="ghost" icon="copy" label="Copy query" onPress={() => copyText(t.query).then(() => setNote('Query copied')).catch(() => setNote('Copy failed'))} />
        <Button style={{ flex: 1 }} variant="ghost" icon="share-2" label="Share" onPress={() => shareText(summary, 'movie-pulse-signal.txt').catch(() => setNote('Share failed'))} />
      </View>
      {note ? <Body muted style={{ fontSize: 12, marginTop: 6 }}>{note}</Body> : null}

      <SectionLabel>Metadata</SectionLabel>
      <Card>
        <Row icon="map-pin" label={REGION_LABEL[t.region]} sub={`Window: past ${t.range === '4h' ? '4 hours' : '24 hours'}`} />
        <Row icon="type" label={`Language: ${t.language || 'unknown'}`} sub={`Search language: ${t.searchLanguage || 'unknown'}`} />
        <Row icon="calendar" label={`Year: ${t.year ?? 'unknown'}`} sub="No external film identity verification is configured" />
        <Row icon="clock" label={`Collected ${fmtDate(t.collectedAt)}`} sub={`First stored observation ${fmtDate(t.firstDetected)}`} />
        <Row icon="shield-off" label={`Confidence: ${t.confidence}`} sub={automatic ? 'Third-party provider data; not independently matched to Google or a film database' : 'Not verified against any API or film database'} />
        {t.seed ? <Row icon="hash" label={`Discovery seed: ${t.seed}`} sub={`Query list: ${t.queryKind ?? 'unknown'}`} /> : null}
      </Card>

      <SectionLabel>Sources</SectionLabel>
      <Card>
        <Row icon="trending-up" label="Google Trends (YouTube Search)" sub="Opens the same region and window" onPress={() => Linking.openURL(trendsUrl(t.query, t.region, t.range))} />
        {t.sourceUrl ? <Row icon="link" label={automatic ? 'Reconstructed scope exploration link' : 'Recorded source URL'} sub={automatic ? 'Seed, region, window and YouTube property included. This link is not independent verification of the provider response.' : t.sourceUrl} onPress={() => Linking.openURL(t.sourceUrl)} /> : null}
        {t.providerSourceUrl ? <Row icon="alert-triangle" label="Original provider link (may omit YouTube)" sub={t.providerSourceUrl} /> : null}
        <Row icon="youtube" label="Search on YouTube" onPress={() => Linking.openURL(`https://www.youtube.com/results?search_query=${encodeURIComponent(t.query)}`)} />
      </Card>

      <SectionLabel>Stored query observations</SectionLabel>
      {scored.length >= 2 ? (
        <Card style={{ marginBottom: 10 }}>
          <Body muted>No combined history chart: these exports have independent normalization. Comparing their scores as a continuous trend would be misleading.</Body>
        </Card>
      ) : null}
      <SectionLabel>Content opportunity</SectionLabel>
      <Card><Body>{t.breakout || (t.growth ?? 0) >= 100 ? 'Worth investigating: the query has a reported rising signal. Verify the film identity and source before selecting a topic.' : 'Insufficient comparable data to estimate an opportunity.'}</Body><Body muted style={{ marginTop: 8 }}>Analytical recommendation only, not an official YouTube metric.</Body></Card>
      {history.map((h) => (
        <View key={h.id} style={{ flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 9, borderBottomWidth: 1, borderColor: c.border }}>
          <Text style={{ fontFamily: F.r, fontSize: 13, color: h.id === t.id ? c.primary : c.secondaryForeground }}>{fmtDate(h.collectedAt)} · {REGION_LABEL[h.region]} · {h.range}</Text>
          <Text style={{ fontFamily: F.s, fontSize: 13, color: c.foreground }}>#{h.rank ?? '-'} · {h.breakout ? 'Breakout' : h.growth != null ? `+${h.growth}%` : h.score ?? 'n/a'}</Text>
        </View>
      ))}
      {history.length < 2 ? <Body muted style={{ fontSize: 12.5, marginTop: 8 }}>Only one stored observation contains this query, so there is no history to chart.</Body> : null}
    </Screen>
  );
}
