import React from 'react';
import { Linking, Text, View } from 'react-native';
import { useColors } from '@/hooks/useColors';
import { trendsUrl } from '@/services/provider';
import { Body, Button, Card, F, H, Screen, SectionLabel } from '@/components/ui';
import { go } from '@/components/TrendRow';

const STEPS: [string, string][] = [
  ['Open the Trends view', 'Tap the button below. It opens Google Trends with property YouTube Search, region India, past 24 hours, seed "full movie".'],
  ['Request desktop site', 'In Chrome on your Realme phone, menu then Desktop site. The CSV download icon on Related queries only appears in the desktop layout.'],
  ['Export Related queries', 'Scroll to Related queries. Switch between Top and Rising, then tap the download arrow. The CSV lands in Downloads.'],
  ['Import into Movie Pulse', 'Pulse tab, Import Trends CSV. Pick the file, set the same region, window, seed and Top/Rising, confirm YouTube Search, preview, save.'],
  ['Repeat per view', 'Pakistan, Worldwide and the 4-hour window are separate exports. Each becomes its own batch; ranks are never mixed across batches.'],
];

const LIMITS = [
  'No automatic collection: Google offers no authorized free API for YouTube Search related queries, and the official Trends API alpha is restricted and daily-or-coarser.',
  'Movie Pulse does not scrape, bypass CAPTCHAs or rate limits, or run background jobs.',
  'Realme UI / Android 16 battery optimisation would throttle background work anyway. If alerts are enabled, set Movie Pulse battery use to Unrestricted so the post-import notification shows promptly.',
  'Android 13+ asks for notification permission; it is requested only when you switch alerts on.',
  'Values are relative (0-100 within one export) and are not search volumes.',
];

export default function Guide() {
  const c = useColors();
  return (
    <Screen header={false} tab={false}>
      <H style={{ fontSize: 22 }}>Five minutes from Trends to a defensible list.</H>
      <SectionLabel>Steps</SectionLabel>
      {STEPS.map(([t, b], i) => (
        <View key={t} style={{ flexDirection: 'row', gap: 14, marginBottom: 16 }}>
          <Text style={{ fontFamily: F.b, fontSize: 22, color: c.primary, width: 26 }}>{i + 1}</Text>
          <View style={{ flex: 1 }}><H style={{ fontSize: 15 }}>{t}</H><Body muted style={{ marginTop: 3, fontSize: 13.5 }}>{b}</Body></View>
        </View>
      ))}
      <Button label="Open Google Trends (YouTube Search)" icon="external-link" onPress={() => Linking.openURL(trendsUrl('full movie', 'IN', '24h'))} />
      <Button variant="ghost" label="Go to import" icon="download" onPress={() => go('/import')} style={{ marginTop: 10 }} />
      <SectionLabel>Limitations</SectionLabel>
      <Card tone="amber">
        {LIMITS.map((l) => <Body key={l} style={{ fontSize: 13, marginBottom: 8 }}>{'\u2014'} {l}</Body>)}
      </Card>
    </Screen>
  );
}
