import React from 'react';
import { Linking, Text, View } from 'react-native';
import { useColors } from '@/hooks/useColors';
import { trendsUrl } from '@/services/provider';
import { Body, Button, Card, F, H, Screen, SectionLabel } from '@/components/ui';
import { go } from '@/components/TrendRow';

const STEPS: [string, string][] = [
  ['Save your key on Android', 'In Monitor, enter a free SearchApi key and tap Save key. It is stored in native secure storage, never embedded in the APK. Browser preview cannot collect or save keys.'],
  ['Review the device cap', 'The device permits 24 total attempts, including errors and timeouts. This is a local test allowance, not your provider account balance. No upgrade or deposit is automatic.'],
  ['Collect a snapshot', 'Scan now checks one enabled seed in selected regions: 24h first, then 4h, up to six requests. Later cycles rotate seeds; this trial does not scan every seed hourly.'],
  ['Register background work', 'Start hourly registers the native Android WorkManager-backed task at a minimum interval of 60 minutes. Android controls actual timing. Pause stops subsequent requests; in-flight work may finish.'],
  ['Enable and verify alerts', 'Grant notification permission, enable alerts and review app battery/background-data settings. Physical-phone screen-off, Wi-Fi/mobile-data and reboot tests are still required.'],
];

const LIMITS = [
  'The official Google Trends API remains restricted. SearchApi is a third-party collector; Google authorization and primary-source accuracy have not been established.',
  'The app calls SearchApi over the phone connection; SearchApi collects from Google on its servers. No CAPTCHA or restriction bypass is implemented by the app.',
  'Realme UI / Android 16 battery restrictions may delay background work. Review Movie Pulse background activity, auto-launch and data settings. Force-stop generally requires reopening; reboot recovery needs physical testing.',
  'Android 13+ asks for notification permission; it is requested only when you switch alerts on.',
  'Values are relative (0-100 within one export) and are not search volumes.',
];

export default function Guide() {
  const c = useColors();
  return (
    <Screen header={false} tab={false}>
      <H style={{ fontSize: 22 }}>Set up a capped Android collection test.</H>
      <SectionLabel>Steps</SectionLabel>
      {STEPS.map(([t, b], i) => (
        <View key={t} style={{ flexDirection: 'row', gap: 14, marginBottom: 16 }}>
          <Text style={{ fontFamily: F.b, fontSize: 22, color: c.primary, width: 26 }}>{i + 1}</Text>
          <View style={{ flex: 1 }}><H style={{ fontSize: 15 }}>{t}</H><Body muted style={{ marginTop: 3, fontSize: 13.5 }}>{b}</Body></View>
        </View>
      ))}
      <Button label="Open Google Trends (YouTube Search)" icon="external-link" onPress={() => Linking.openURL(trendsUrl('full movie', 'IN', '24h'))} />
      <Button variant="ghost" label="Open automatic Monitor" icon="activity" onPress={() => go('/monitor')} style={{ marginTop: 10 }} />
      <Button variant="ghost" label="Optional manual import" icon="download" onPress={() => go('/import')} style={{ marginTop: 10 }} />
      <SectionLabel>Limitations</SectionLabel>
      <Card tone="amber">
        {LIMITS.map((l) => <Body key={l} style={{ fontSize: 13, marginBottom: 8 }}>{'\u2014'} {l}</Body>)}
      </Card>
    </Screen>
  );
}
