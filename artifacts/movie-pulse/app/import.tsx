import React, { useMemo, useState } from 'react';
import { Linking, Switch, Text, TextInput, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import type { Region, TimeRange, Trend } from '@/services/model';
import { parseImport, trendsUrl, extractTitle } from '@/services/provider';
import { importFile } from '@/services/device';
import { useColors } from '@/hooks/useColors';
import { REGION_LABEL, REGIONS, usePulse } from '@/context/PulseContext';
import { Badge, Body, Button, Card, Chip, F, Screen, SectionLabel, Segmented } from '@/components/ui';

export default function ImportScreen() {
  const c = useColors();
  const p = useLocalSearchParams<{ region?: string; range?: string }>();
  const { data, importTrends, addLog } = usePulse();
  const seeds = useMemo(() => [...(data?.keywords ?? [])].filter((k) => k.enabled).sort((a, b) => b.priority - a.priority), [data]);
  const [region, setRegion] = useState<Region>(REGIONS.includes(p.region as Region) ? (p.region as Region) : 'IN');
  const [range, setRange] = useState<TimeRange>(p.range === '4h' ? '4h' : '24h');
  const [kind, setKind] = useState<'top' | 'rising'>('top');
  const [seed, setSeed] = useState<string>(seeds[0]?.term ?? 'full movie');
  const [date, setDate] = useState<string>(() => {
    const now = new Date();
    return new Date(now.getTime() - now.getTimezoneOffset() * 60000).toISOString().slice(0, 16).replace('T', ' ');
  });
  const [text, setText] = useState('');
  const [fileName, setFileName] = useState<string | null>(null);
  const [youtube, setYoutube] = useState(false);
  const [preview, setPreview] = useState<Trend[] | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const parsedDate = new Date(date.replace(' ', 'T'));
  const dateErr = Number.isNaN(parsedDate.getTime()) ? 'Use YYYY-MM-DD HH:MM' : parsedDate.getTime() > Date.now() + 60000 ? 'Collection time is in the future' : null;
  const reset = () => { setPreview(null); setErr(null); };

  const pick = async () => {
    try {
      const t = await importFile();
      if (t != null) { setText(t); setFileName('Selected file'); reset(); }
    } catch (e) { setErr(e instanceof Error ? e.message : 'Could not read file'); }
  };

  const doPreview = () => {
    setErr(null);
    if (!youtube) return setErr('Confirm the export used the YouTube Search property.');
    if (dateErr) return setErr(dateErr);
    if (!text.trim()) return setErr('Paste CSV text or pick a file first.');
    try {
      const rows = parseImport(text, { region, range, kind, collectedAt: parsedDate.toISOString(), seed: seed.trim() });
      if (rows.length === 0) { setErr('No query rows found. Export "Related queries" from Google Trends as CSV.'); return; }
      setPreview(rows);
    } catch (e) { setErr(e instanceof Error ? e.message : 'Could not parse this CSV'); }
  };

  const save = async () => {
    if (!preview) return;
    setSaving(true);
    try {
      await importTrends(preview, `Imported ${preview.length} ${kind} rows · ${REGION_LABEL[region]} · ${range} · seed "${seed}"`);
      router.back();
    } catch (e) {
      addLog({ status: 'error', message: e instanceof Error ? e.message : 'Import failed', checked: preview.length, discovered: 0 });
      setErr('Save failed. Nothing was imported.');
    } finally { setSaving(false); }
  };

  const input = { fontFamily: F.r, fontSize: 14, color: c.foreground, backgroundColor: c.muted, borderRadius: 10, borderWidth: 1, borderColor: c.border, paddingHorizontal: 12, paddingVertical: 10 } as const;

  return (
    <Screen header={false} tab={false}>
      <Body muted>Every row here is user-asserted provenance. Movie Pulse does not verify the file came from Google or that a query names a real film.</Body>

      <SectionLabel>1 · Source snapshot</SectionLabel>
      <Segmented options={REGIONS.map((r) => ({ value: r, label: REGION_LABEL[r] }))} value={region} onChange={(v) => { setRegion(v); reset(); }} />
      <View style={{ height: 8 }} />
      <Segmented options={[{ value: '24h' as TimeRange, label: '24 hours' }, { value: '4h' as TimeRange, label: '4 hours' }]} value={range} onChange={(v) => { setRange(v); reset(); }} />
      <View style={{ height: 8 }} />
      <Segmented options={[{ value: 'top' as const, label: 'Top queries' }, { value: 'rising' as const, label: 'Rising queries' }]} value={kind} onChange={(v) => { setKind(v); reset(); }} />

      <Text style={{ fontFamily: F.r, fontSize: 12.5, color: c.mutedForeground, marginTop: 14, marginBottom: 6 }}>Seed keyword you searched</Text>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginBottom: 8 }}>
        {seeds.map((k) => <Chip key={k.id} label={k.term} active={seed === k.term} onPress={() => { setSeed(k.term); reset(); }} />)}
      </View>
      <TextInput value={seed} onChangeText={(v) => { setSeed(v); reset(); }} placeholder="custom seed" placeholderTextColor={c.mutedForeground} style={input} />
      <Text style={{ fontFamily: F.r, fontSize: 12.5, color: c.mutedForeground, marginTop: 12, marginBottom: 6 }}>Collected at (local time)</Text>
      <TextInput value={date} onChangeText={(v) => { setDate(v); reset(); }} style={[input, dateErr ? { borderColor: c.destructive } : null]} />
      {dateErr ? <Text style={{ fontFamily: F.r, fontSize: 12, color: c.destructive, marginTop: 4 }}>{dateErr}</Text> : null}
      <Button small variant="ghost" label="Open this view in Google Trends" icon="external-link" onPress={() => Linking.openURL(trendsUrl(seed || 'full movie', region, range))} style={{ marginTop: 12, alignSelf: 'flex-start' }} />

      <SectionLabel>2 · Data</SectionLabel>
      <Button variant="ghost" label={fileName ? `${fileName} loaded · pick again` : 'Pick CSV file'} icon="file" onPress={pick} />
      <TextInput multiline value={text} onChangeText={(v) => { setText(v); setFileName(null); reset(); }} placeholder={'...or paste the CSV here\n\nTOP\nfull movie hindi,100\n...'} placeholderTextColor={c.mutedForeground} style={[input, { minHeight: 140, marginTop: 10, textAlignVertical: 'top', fontFamily: 'Inter_400Regular', fontSize: 12.5 }]} />

      <SectionLabel>3 · Provenance</SectionLabel>
      <Card tone={youtube ? 'teal' : undefined} style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
        <Body style={{ flex: 1, fontSize: 13 }}>I exported this from Google Trends with the property set to YouTube Search, for the region and window above.</Body>
        <Switch value={youtube} onValueChange={(v) => { setYoutube(v); reset(); }} trackColor={{ true: c.accent, false: c.border }} thumbColor={c.foreground} />
      </Card>

      {err ? <Card tone="red" style={{ marginTop: 12 }}><Body style={{ fontSize: 13 }}>{err}</Body></Card> : null}

      {!preview ? (
        <Button label="Preview rows" icon="eye" onPress={doPreview} style={{ marginTop: 16 }} />
      ) : (
        <>
          <SectionLabel right={<Badge label={`${preview.length} rows`} tone="amber" />}>4 · Confirm preview</SectionLabel>
          {preview.slice(0, 60).map((t, i) => {
            const title = extractTitle(t.query);
            return (
              <View key={t.id + i} style={{ flexDirection: 'row', gap: 10, paddingVertical: 9, borderBottomWidth: 1, borderColor: c.border }}>
                <Text style={{ fontFamily: F.s, fontSize: 12, color: c.mutedForeground, width: 24 }}>{t.rank ?? i + 1}</Text>
                <View style={{ flex: 1 }}>
                  <Text style={{ fontFamily: F.m, fontSize: 14, color: c.foreground }}>{t.query}</Text>
                  <Text style={{ fontFamily: F.r, fontSize: 11.5, color: c.mutedForeground, marginTop: 2 }}>
                    {title ? `Candidate title: ${title}` : 'No title extracted'} · language {t.language || 'unknown'} · year {t.year ?? 'unknown'}
                  </Text>
                </View>
                <Text style={{ fontFamily: F.s, fontSize: 12.5, color: c.primary }}>{t.breakout ? 'Breakout' : t.growth != null ? `+${t.growth}%` : t.score ?? 'n/a'}</Text>
              </View>
            );
          })}
          {preview.length > 60 ? <Body muted style={{ marginTop: 8, fontSize: 12 }}>+{preview.length - 60} more rows</Body> : null}
          <Body muted style={{ fontSize: 12, marginTop: 12 }}>Titles are candidates extracted from query text, not confirmed films. A new batch is created on save.</Body>
          <View style={{ flexDirection: 'row', gap: 10, marginTop: 14 }}>
            <Button style={{ flex: 1 }} variant="ghost" label="Edit" onPress={() => setPreview(null)} />
            <Button style={{ flex: 2 }} label="Save import" icon="check" loading={saving} onPress={save} />
          </View>
        </>
      )}
    </Screen>
  );
}
