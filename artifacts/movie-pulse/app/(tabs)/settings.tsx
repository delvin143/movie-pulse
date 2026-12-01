import React, { useState } from 'react';
import { Alert, Platform, Switch, Text, View } from 'react-native';
import { useColors } from '@/hooks/useColors';
import { REGION_LABEL, REGIONS, usePulse } from '@/context/PulseContext';
import { exportCsv } from '@/services/provider';
import { importFile, requestNotifications, shareText } from '@/services/device';
import { validateData } from '@/services/store';
import { Body, Card, Chip, F, PressScale, Row, Screen, SectionLabel } from '@/components/ui';
import { go } from '@/components/TrendRow';

function Stepper({ value, onChange, step, min, max, suffix }: { value: number; onChange: (n: number) => void; step: number; min: number; max: number; suffix: string }) {
  const c = useColors();
  const b = (d: number, l: string) => (
    <PressScale onPress={() => onChange(Math.min(max, Math.max(min, value + d)))} style={{ width: 34, height: 34, borderRadius: 10, backgroundColor: c.secondary, alignItems: 'center', justifyContent: 'center' }}>
      <Text style={{ fontFamily: F.b, fontSize: 16, color: c.primary }}>{l}</Text>
    </PressScale>
  );
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
      {b(-step, '-')}
      <Text style={{ fontFamily: F.s, fontSize: 14, color: c.foreground, minWidth: 56, textAlign: 'center' }}>{value}{suffix}</Text>
      {b(step, '+')}
    </View>
  );
}

export default function SettingsScreen() {
  const c = useColors();
  const { data, updateSettings, restore } = usePulse();
  const [msg, setMsg] = useState<{ tone: 'ok' | 'err'; text: string } | null>(null);
  const s = data?.settings;
  if (!s || !data) return <Screen eyebrow="Preferences" title="Settings"><Body muted>Loading...</Body></Screen>;

  const toggleNotif = async (v: boolean) => {
    if (v) {
      const ok = await requestNotifications().catch(() => false);
      if (!ok) { setMsg({ tone: 'err', text: 'Notification permission not granted (or unavailable on web).' }); return; }
    }
    updateSettings({ notifications: v });
  };

  const doRestore = async () => {
    try {
      const text = await importFile();
      if (!text) return;
      const parsed = validateData(JSON.parse(text));
      if (Platform.OS === 'web') {
        if (!window.confirm('Replace local history, watchlist, keywords and settings with this backup? Export a backup first to keep the current data.')) return;
        await restore(parsed);
        setMsg({ tone: 'ok', text: `Restored ${parsed.trends.length} trends and ${parsed.keywords.length} keywords.` });
        return;
      }
      Alert.alert('Replace local data?', 'This replaces your current history, watchlist, keywords and settings with the selected backup. Export a backup first if you want to keep them.', [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Replace', style: 'destructive', onPress: async () => {
          try {
            await restore(parsed);
            setMsg({ tone: 'ok', text: `Restored ${parsed.trends.length} trends and ${parsed.keywords.length} keywords.` });
          } catch (e) {
            setMsg({ tone: 'err', text: e instanceof Error ? e.message : 'Restore failed' });
          }
        }},
      ]);
    } catch (e) {
      setMsg({ tone: 'err', text: `Restore rejected: ${e instanceof Error ? e.message : 'invalid backup'}. Nothing was changed.` });
    }
  };

  const run = (p: Promise<void>, ok: string) => p.then(() => setMsg({ tone: 'ok', text: ok })).catch((e: unknown) => setMsg({ tone: 'err', text: e instanceof Error ? e.message : 'Failed' }));

  return (
    <Screen eyebrow="Preferences" title="Settings">
      {msg ? <Card tone={msg.tone === 'ok' ? 'teal' : 'red'} style={{ marginBottom: 6 }}><Body style={{ fontSize: 13 }}>{msg.text}</Body></Card> : null}

      <SectionLabel>Import alerts</SectionLabel>
      <Card>
        <Row icon="bell" label="Local trend alerts" sub="Off by default. Automatic candidates: Breakout, threshold growth or Top index ≥75. Also applies to qualifying imports." right={<Switch value={s.notifications} onValueChange={toggleNotif} trackColor={{ true: c.primary, false: c.border }} thumbColor={c.foreground} />} />
        <Row icon="trending-up" label="Growth threshold" sub="Rising rows at or above this, or Breakout" right={<Stepper value={s.growthThreshold} step={50} min={50} max={5000} suffix="%" onChange={(n) => updateSettings({ growthThreshold: n })} />} />
        <View style={{ paddingTop: 12 }}>
          <Text style={{ fontFamily: F.r, fontSize: 12.5, color: c.mutedForeground, marginBottom: 8 }}>Alert regions</Text>
          <View style={{ flexDirection: 'row', gap: 8, flexWrap: 'wrap' }}>
            {REGIONS.map((r) => {
              const on = s.regions.includes(r);
              return <Chip key={r} label={REGION_LABEL[r]} active={on} onPress={() => updateSettings({ regions: on ? s.regions.filter((x) => x !== r) : [...s.regions, r] })} />;
            })}
          </View>
        </View>
        <Row icon="inbox" label="View alert-worthy signals" onPress={() => go('/notifications')} />
      </Card>

      <SectionLabel>Storage</SectionLabel>
      <Card>
        <Row icon="archive" label="Retention" sub="Older imports are pruned on save" right={<Stepper value={s.retentionDays} step={7} min={7} max={365} suffix="d" onChange={(n) => updateSettings({ retentionDays: n })} />} />
        <Row icon="file-text" label="Export trends CSV" sub={`${data.trends.length} rows`} onPress={() => run(shareText(exportCsv(data.trends), 'movie-pulse-trends.csv'), 'CSV exported.')} />
        <Row icon="save" label="Back up everything (JSON)" onPress={() => run(shareText(JSON.stringify(data, null, 2), 'movie-pulse-backup.json'), 'Backup exported.')} />
        <Row icon="upload" label="Restore from backup" sub="Validated before anything is replaced" onPress={doRestore} />
        <Row icon="clock" label="History" onPress={() => go('/history')} />
      </Card>

      <SectionLabel>Learn</SectionLabel>
      <Card>
        <Row icon="smartphone" label="Setup guide" sub="Realme / Android 16 steps and limits" onPress={() => go('/guide')} />
        <Row icon="book-open" label="Methodology" sub="What these numbers do and do not mean" onPress={() => go('/methodology')} />
      </Card>
      <Text style={{ fontFamily: F.r, fontSize: 11.5, color: c.mutedForeground, textAlign: 'center', marginTop: 24 }}>Movie Pulse · on-device · no account · no server</Text>
    </Screen>
  );
}
